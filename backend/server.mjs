import { getReportStore } from './reports-mongo.mjs';
import { describeDatabaseFailure } from './database-health.mjs';
import { handleCommunity, recordMergeNotification, accountForRequest, communityStore, readBody } from './community-mongo.mjs';
import { createHash, randomUUID } from 'node:crypto';
import { assessReportRisk } from './report-risk.mjs';
import { attachmentGps, verifyReportLocation } from './report-verification.mjs';
import { hasSyntheticImageIndicators } from './report-vision.mjs';
import { createServer } from 'node:http';
import { createReadStream, readFileSync } from 'node:fs';
import { stat } from 'node:fs/promises';
import { dirname, extname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../frontend');

function loadLocalEnvFiles() {
  const repoRoot = resolve(root, '..');
  const candidateFiles = [
    resolve(repoRoot, '.env'),
    resolve(repoRoot, '.env.local'),
    resolve(repoRoot, '.env.production'),
    resolve(repoRoot, '.vnv'),
    resolve(repoRoot, 'backend/.env'),
    resolve(repoRoot, 'backend/.vnv'),
    '/etc/secrets/.env',
    '/etc/secrets/.env.local',
    '/etc/secrets/.vnv'
  ];
  for (const filePath of candidateFiles) {
    try {
      const content = readFileSync(filePath, 'utf8');
      for (const rawLine of content.split(/\r?\n/)) {
        const line = rawLine.trim();
        if (!line || line.startsWith('#')) continue;
        const clean = line.startsWith('export ') ? line.slice(7).trim() : line;
        const eq = clean.indexOf('=');
        if (eq <= 0) continue;
        const key = clean.slice(0, eq).trim();
        if (!key || (process.env[key] !== undefined && process.env[key] !== '')) continue;
        let val = clean.slice(eq + 1).trim();
        if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
          val = val.slice(1, -1);
        }
        process.env[key] = val;
      }
    } catch {}
  }
}
loadLocalEnvFiles();
const streams = new Set();
const rateWindows = new Map();
let nextRateSweep = 0;
function permitsRequest(req, path) {
  const limit = ['/api/reports','/api/photo-location'].includes(path) ? 12 : path.startsWith('/api/community/account/') ? 20 : 60;
  const now = Date.now();
  if (now >= nextRateSweep) {
    for (const [key,window] of rateWindows) if (window.end <= now) rateWindows.delete(key);
    nextRateSweep = now + 60000;
  }
  const key = req.socket.remoteAddress + ':' + limit;
  let window = rateWindows.get(key);
  if (!window) {
    window = {end:now + 60000,count:0};
    rateWindows.set(key,window);
  }
  return ++window.count <= limit;
}
function reportVisitor(req) {
  return (req.headers.cookie ?? '').match(/(?:^|; )ebfk_visitor=([a-f0-9-]{36})(?:;|$)/)?.[1] ?? '';
}
const deepSeek = {apiKey:process.env.DEEPSEEK_API_KEY?.trim(), model:process.env.REPORT_AI_MODEL?.trim() || 'deepseek-flash'};
const aiConfig = process.env.REPORT_AI_ENABLED === '1' && deepSeek.apiKey ? deepSeek : null;
let processingRisk = false;

function notifyReportChange() {
  for (const stream of streams) stream.write('event: reports\ndata: updated\n\n');
}

async function processPendingRisk() {
  if (!aiConfig || processingRisk) return;
  processingRisk = true;
  try {
    const store = await getReportStore();
    for (let index = 0; index < 10; index++) {
      const report = await store.claimRisk();
      if (!report) break;
      let result;
      const inputKey = createHash('sha256').update(JSON.stringify([
        2, aiConfig.model, report.category,
        report.evidence.map(({type,hash,url})=>[type,hash || url])
      ])).digest('hex');
      const previous = report.riskAssessment;
      if (previous.inputKey === inputKey) {
        await store.deferRisk(report);
        continue;
      }
      try {
        result = await assessReportRisk(report.category, await store.riskPhotos(report), aiConfig);
      } catch {
        console.error('DeepSeek risk assessment failed. A retry is scheduled.');
      }
      if (await store.saveRisk(report,result,inputKey) && result) notifyReportChange();
      if (!result) break;
    }
  } finally {
    processingRisk = false;
  }
}
const mediaTypes = new Set(['image/jpeg','image/png','image/webp','image/gif','video/mp4','video/webm','video/quicktime']);
const types = {'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.jpg':'image/jpeg','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml'};
const json = (res, status, value) => res.writeHead(status, {'Content-Type':'application/json', 'Cache-Control':'no-store'}).end(JSON.stringify(value));

async function saveReport(req, res) {
  let account;
  try {
    const {db} = await communityStore();
    account = await accountForRequest(req, db);
  } catch {
    return json(res, 503, {error:'Community database unavailable.'});
  }
  if (!account) return json(res, 401, {error:'Sign in to submit a report.'});
  if (!account.city?.trim() || !account.state?.trim()) {
    return json(res, 400, {error:'Please set your city and state in your profile before submitting a report.'});
  }
  let size = 0;
  const chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 72 * 1024 * 1024) return json(res, 413, {error:'Report is too large.'});
    chunks.push(chunk);
  }
  let input;
  try { input = JSON.parse(Buffer.concat(chunks)); } catch { return json(res, 400, {error:'Invalid report.'}); }
  if (!input || typeof input !== 'object') return json(res, 400, {error:'Invalid report.'});
  const record = {};
  for (const [field, limit] of Object.entries({title:200,description:5000,location:300,city:100,state:100,category:100,categoryDetail:100})) {
    record[field] = typeof input[field] === 'string' ? input[field].trim().slice(0,limit) : '';
  }
  if (!record.title || !record.description || !record.location || !record.category) return json(res, 400, {error:'Missing report details.'});
  if (!record.city) record.city = account.city.trim();
  if (!record.state) record.state = account.state.trim();
  record.reporter = { name: account.name, email: account.email };
  record.accountId = account._id;
  const {lat,lon} = input.coordinates ?? {};
  record.coordinates = Number.isFinite(lat) && Math.abs(lat)<=90 && Number.isFinite(lon) && Math.abs(lon)<=180 ? {lat,lon} : null;
  record.createdAt = Date.now();
  if (!Array.isArray(input.evidence) || !input.evidence.length || input.evidence.length > 10) return json(res, 400, {error:'Add between one and ten attachments.'});
  let total = 0;
  const files = [];
  for(const file of input.evidence) {
    if (!file || !mediaTypes.has(file.type) || typeof file.data !== 'string') return json(res, 400, {error:'Unsupported attachment.'});
    const content = Buffer.from(file.data,'base64');
    total += content.length;
    if (!content.length || total > 50 * 1024 * 1024) return json(res, 413, {error:'Attachments exceed 50 MB.'});
    files.push({type:file.type,content});
  }
  for (const file of files) file.hash = createHash('sha256').update(file.content).digest('hex');
  if (deepSeek.apiKey) {
    if (files.some(file => !file.type.startsWith('image/'))) {
      return json(res,422,{error:'This report requires original photos. Video provenance is not supported.'});
    }
    if (files.some(file => file.content.length > 32 * 1024 * 1024)) {
      return json(res,422,{error:'Each photo must be 32 MB or smaller for screening.'});
    }
    try {
      const uniquePhotos = new Map(files.map(file=>[file.hash,file]));
      const signal = AbortSignal.timeout(18000);
      for (const file of uniquePhotos.values()) {
        if (await hasSyntheticImageIndicators(file,{...deepSeek,signal})) {
          return json(res,422,{error:'This photo appears to be AI-generated. Please upload a real photo.'});
        }
      }
    } catch {
      return json(res,503,{error:'Photo checks did not complete. Try again before publishing.'});
    }
  }
  record.verification = verifyReportLocation(record.coordinates, files);
  record.risk = 'Unrated';
  record.riskAssessment = {status:aiConfig ? 'pending' : 'review'};
  const store = await getReportStore();
  const result = await store.save(record,files,Boolean(aiConfig));
  if (result.merged) {
    await recordMergeNotification(req,result.id).catch(() => console.error('Merge notification could not be saved.'));
  }
  notifyReportChange();
  processPendingRisk().catch(() => console.error('Report assessment queue failed.'));
  return json(res,201,{...result,...!result.merged && {verification:record.verification}});
}

export async function handleRequest(req,res) {
  res.setHeader('X-Content-Type-Options','nosniff');
  try {
    const url = new URL(req.url,'http://localhost');
    const path = url.pathname;
    if (path.startsWith('/api/') && ['POST','PATCH','DELETE'].includes(req.method) && !permitsRequest(req,path)) {
      res.setHeader('Retry-After','60');
      return json(res,429,{error:'Too many requests. Try again in a minute.'});
    }
    if (req.method === 'GET' && path === '/api/health') {
      try {
        const store = await getReportStore();
        await store.ping();
        return json(res,200,{status:'ready'});
      } catch (error) {
        const reason = describeDatabaseFailure(error);
        console.error('Database health check failed:',reason);
        return json(res,503,{status:'unavailable',reason});
      }
    }
    if (req.method === 'GET' && path === '/api/maps-config') {
      const explicitCandidates = [
        process.env.GOOGLE_MAPS_API_KEY,
        process.env.GOOGLE_MAPS_KEY,
        process.env.GOOGLE_MAP_API_KEY,
        process.env.GOOGLE_MAP_KEY,
        process.env.GMAPS_API_KEY,
        process.env.GMAPS_KEY,
        process.env.MAPS_API_KEY,
        process.env.MAP_API_KEY,
        process.env.GOOGLE_API_KEY,
        process.env.VITE_GOOGLE_MAPS_API_KEY,
        process.env.PUBLIC_GOOGLE_MAPS_API_KEY,
        process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY,
        process.env.REACT_APP_GOOGLE_MAPS_API_KEY
      ];
      const scannedCandidates = Object.entries(process.env)
        .filter(([k, v]) =>
          /(?:MAP|GOOGLE)/i.test(k) &&
          !/(?:GEMINI|GENAI|DEEPSEEK|CLIENT_ID|CLIENT_SECRET|OAUTH)/i.test(k) &&
          /^AIza[0-9A-Za-z_-]{20,}$/.test(String(v || '').trim())
        )
        .map(([, v]) => v);
      const allCandidates = [...explicitCandidates, ...scannedCandidates]
        .map(v => (v ?? '').trim())
        .filter(Boolean);
      const validKey = allCandidates.find(v => !/^GOCSPX-/i.test(v) && !/\.apps\.googleusercontent\.com$/i.test(v)) || '';
      const mapId = (process.env.GOOGLE_MAPS_MAP_ID || process.env.GOOGLE_MAP_ID || '').trim();
      const photorealistic = process.env.GOOGLE_MAPS_3D === '1' || process.env.GOOGLE_MAPS_PHOTOREALISTIC === '1';
      const hasOAuth = Boolean(process.env.GOOGLE_CLIENT_ID || process.env.GOOGLE_CLIENT_SECRET);
      return json(res, 200, {
        enabled: Boolean(validKey),
        apiKey: validKey,
        mapId,
        photorealistic,
        reason: validKey ? 'ok' : (hasOAuth ? 'missing-maps-api-key' : 'unconfigured')
      });
    }
    if (req.method === 'POST' && path === '/api/photo-location') {
      const rawType = (req.headers['content-type'] || '').split(';')[0].trim().toLowerCase();
      const mediaType = rawType === 'image/jpg' ? 'image/jpeg' : rawType;
      if (!['image/jpeg', 'video/mp4', 'video/quicktime'].includes(mediaType)) {
        return json(res,415,{error:'Choose a JPEG photo or MP4/MOV video to check its GPS metadata.'});
      }
      const chunks = [];
      let bytes = 0;
      for await (const chunk of req) {
        bytes += chunk.length;
        if (bytes > 50 * 1024 * 1024) return json(res,413,{error:'Photo exceeds 50 MB.'});
        chunks.push(chunk);
      }
      const photo = {type:mediaType,content:Buffer.concat(chunks)};
      const lat = Number(url.searchParams.get('lat'));
      const lon = Number(url.searchParams.get('lon'));
      const coordinates = url.searchParams.has('lat') && url.searchParams.has('lon') &&
        Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180 ? {lat,lon} : null;
      return json(res,200,{gps:attachmentGps(photo) ?? null,verification:verifyReportLocation(coordinates,[photo])});
    }
    if (await handleCommunity(req,res,url,json,notifyReportChange,
      async id => (await getReportStore()).exists(id),
      async id => (await getReportStore()).confirmationLocation(id))) return;
    if (req.method === 'POST' && path === '/api/reports') {
      if (!/^application\/json(?:;|$)/i.test(req.headers['content-type'] ?? '')) return json(res,415,{error:'Expected JSON.'});
      return await saveReport(req,res);
    }
    const likeRoute = path.match(/^\/api\/reports\/(\d+)\/like$/);
    if (req.method === 'POST' && likeRoute) {
      if (req.headers['x-ebfk-action'] !== 'like') return json(res,403,{error:'Invalid action.'});
      const {db} = await communityStore();
      const account = await accountForRequest(req, db);
      if (!account) return json(res, 401, {error: 'Sign in to like this report.'});
      const id = Number(likeRoute[1]);
      const store = await getReportStore();
      const report = await store.toggleLike(id, String(account._id), account);
      if (!report) return json(res,404,{error:'Report unavailable.'});
      notifyReportChange();
      return json(res,200,report);
    }
    const reportRoute = path.match(/^\/api\/reports\/(\d+)$/);
    if (reportRoute && ['PATCH','DELETE'].includes(req.method)) {
      const {db} = await communityStore();
      const account = await accountForRequest(req,db);
      if (!account) return json(res,401,{error:'Sign in to manage your report.'});
      const id = Number(reportRoute[1]);
      const store = await getReportStore();
      if (req.method === 'PATCH') {
        const body = await readBody(req);
        const title = typeof body.title === 'string' ? body.title.trim() : '';
        const description = typeof body.description === 'string' ? body.description.trim() : '';
        if (!title || title.length > 200 || !description || description.length > 5000) {
          return json(res,400,{error:'Enter a title and description within the field limits.'});
        }
        const updated = await store.manageFull(id, account._id, {
          title,
          description,
          category: body.category,
          location: body.location,
          city: body.city,
          state: body.state,
          keptEvidenceUrls: body.keptEvidenceUrls,
          newPhotos: body.newPhotos
        }, String(account._id), req);
        if (!updated) return json(res,404,{error:'Report unavailable.'});
        notifyReportChange();
        return json(res,200,{ok:true,report:updated});
      }
      const fromProfile = req.headers['x-ebfk-source'] === 'profile';
      if (!await store.manage(id, account._id, {deleted:true,deletedAt:Date.now()}, {profileOnlyResolved: fromProfile})) {
        return json(res,404,{error:'Report unavailable.'});
      }
      notifyReportChange();
      return json(res,200,{ok:true});
    }
    const flagReportRoute = path.match(/^\/api\/reports\/(\d+)\/flag$/);
    if (req.method === 'POST' && flagReportRoute) {
      const {db} = await communityStore();
      const account = await accountForRequest(req, db);
      if (!account) return json(res, 401, {error: 'Sign in to report this post.'});
      const id = Number(flagReportRoute[1]);
      const store = await getReportStore();
      const loc = await store.confirmationLocation(id);
      if (!loc) return json(res, 404, {error: 'Report unavailable.'});
      if (loc.accountId?.equals(account._id)) return json(res, 403, {error: 'You cannot report your own post.'});
      const body = await readBody(req);
      const reason = typeof body.reason === 'string' ? body.reason.trim().slice(0, 200) : 'Inappropriate content';
      await db.collection('reportFlags').updateOne(
        {reportId: id, accountId: account._id},
        {$set: {reason: reason || 'Inappropriate content', updatedAt: Date.now()}, $setOnInsert: {createdAt: Date.now()}},
        {upsert: true}
      );
      return json(res, 200, {ok: true});
    }
    const resolveRoute = path.match(/^\/api\/reports\/(\d+)\/resolve$/);
    if (req.method === 'POST' && resolveRoute) {
      const {db} = await communityStore();
      const account = await accountForRequest(req, db);
      if (!account) return json(res, 401, {error: 'Sign in to resolve your report.'});
      const id = Number(resolveRoute[1]);
      const body = await readBody(req);
      if (!body || typeof body !== 'object') return json(res, 400, {error: 'Invalid resolution payload.'});

      let afterPhotoFile = null;
      if (body.afterPhoto && typeof body.afterPhoto.data === 'string') {
        const content = Buffer.from(body.afterPhoto.data, 'base64');
        if (content.length > 15 * 1024 * 1024) return json(res, 413, {error: 'Proof photo exceeds 15 MB.'});
        afterPhotoFile = {
          type: body.afterPhoto.type || 'image/jpeg',
          content,
          hash: createHash('sha256').update(content).digest('hex')
        };
      } else if (typeof body.afterImage === 'string' && body.afterImage.startsWith('data:image/')) {
        const match = body.afterImage.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/);
        if (match) {
          const content = Buffer.from(match[2], 'base64');
          if (content.length <= 15 * 1024 * 1024) {
            afterPhotoFile = {
              type: match[1],
              content,
              hash: createHash('sha256').update(content).digest('hex')
            };
          }
        }
      }

      const store = await getReportStore();
      const updated = await store.resolveReport(id, account._id, body, afterPhotoFile);
      if (!updated) return json(res, 404, {error: 'Report unavailable or not owned by you.'});

      // Notify all community members who confirmed this report
      try {
        const confirmations = await db.collection('confirmations').find({reportId: id, local: true}).toArray();
        const notifTime = Date.now();
        for (const conf of confirmations) {
          if (conf.accountId && !conf.accountId.equals(account._id)) {
            await db.collection('notifications').insertOne({
              accountId: conf.accountId,
              type: 'issue-resolved-verify',
              actorName: account.name || 'Reporter',
              reportId: id,
              reportTitle: updated.title,
              title: updated.title,
              message: `"${updated.title}" was marked as resolved by ${updated.resolvedData?.solvedBy || 'Local Authority'}. Did this actually get fixed?`,
              solvedBy: updated.resolvedData?.solvedBy || 'Local Authority',
              afterImage: updated.resolvedData?.afterImage || '',
              beforeImage: updated.evidence?.[0]?.url || '',
              location: [updated.location, updated.city].filter(Boolean).join(', '),
              remarks: updated.resolvedData?.remarks || '',
              createdAt: notifTime,
              read: false,
              resolutionStatus: 'pending'
            });
          }
        }
      } catch (err) {
        console.error('Failed to dispatch resolution verification notifications:', err);
      }

      notifyReportChange();
      return json(res, 200, {ok: true, status: 'resolved', report: updated});
    }
    if (req.method !== 'GET') return json(res,405,{error:'Method unavailable.'});
    if (path === '/api/resolved-feed') {
      const params = new URL(req.url, 'http://localhost').searchParams;
      const city = params.get('city') || '';
      const category = params.get('category') || '';
      const timeframe = params.get('timeframe') || '';
      const store = await getReportStore();
      const items = await store.resolvedFeed({
        city,
        category,
        timeframe,
        visitor: reportVisitor(req),
        req
      });
      return json(res, 200, { items });
    }
    if (path === '/api/user/me/activity') {
      const {db} = await communityStore();
      const account = await accountForRequest(req, db);
      if (!account) return json(res, 401, {error: 'Sign in to view your activity.'});
      const store = await getReportStore();
      const activity = await store.userActivity(account._id, reportVisitor(req), req);
      return json(res, 200, {
        user: {
          id: String(account._id),
          name: account.name || 'Citizen User',
          email: account.email || '',
          photo: account.photo || '',
          city: account.city || '',
          state: account.state || ''
        },
        ...activity
      });
    }
    if (reportRoute) {
      const report = await (await getReportStore()).get(Number(reportRoute[1]),reportVisitor(req),req);
      return report ? json(res,200,report) : json(res,404,{error:'Report unavailable.'});
    }
    if (path === '/api/city-topics') {
      const params = new URL(req.url,'http://localhost').searchParams;
      const city=(params.get('city') || '').trim().slice(0,100);
      const state=(params.get('state') || '').trim().slice(0,100);
      if (!city || !state) return json(res,400,{error:'City and state required.'});
      return json(res,200,await (await getReportStore()).topics(city,state,reportVisitor(req)));
    }
    if (path === '/api/feed') {
      const params = new URL(req.url,'http://localhost').searchParams;
      const cursor = params.get('before') ?? '';
      const match = cursor.match(/^([0-4]):([01]):([1-9]\d{0,14})$/);
      if (cursor && !match) return json(res,400,{error:'Invalid feed cursor.'});
      const risk = match ? Number(match[1]) : 5;
      const verified = match ? Number(match[2]) : 0;
      const id = match ? Number(match[3]) : 0;
      return json(res,200,await (await getReportStore()).feed(risk,verified,id,reportVisitor(req),req));
    }
    if (path === '/api/reports') return json(res,200,await (await getReportStore()).all(reportVisitor(req)));
    if (path === '/api/ranking/reports') {
      return json(res,200,await (await getReportStore()).activeRanking(reportVisitor(req)));
    }
    if (path === '/api/ranking/resolved') {
      return json(res,200,await (await getReportStore()).resolvedRanking(reportVisitor(req)));
    }
    if (path === '/api/events') {
      res.writeHead(200,{'Content-Type':'text/event-stream','Cache-Control':'no-cache','Connection':'keep-alive'});
      res.write(': connected\n\n');
      streams.add(res);
      const heartbeat = setInterval(()=>res.write(': heartbeat\n\n'),15000);
      res.on('close',()=>{clearInterval(heartbeat);streams.delete(res);});
      return;
    }
    const media = path.match(/^\/api\/media\/(\d+)$/);
    if (media) {
      const file=await (await getReportStore()).media(Number(media[1]));
      if (!file) return json(res,404,{error:'Attachment unavailable.'});
      if (file.url) return res.writeHead(302,{'Location':file.url,'Cache-Control':'public, max-age=300'}).end();
      const headers={'Content-Type':file.type,'Content-Length':file.length,'Cache-Control':'public, max-age=86400','Accept-Ranges':'bytes'};
      let options;
      let status=200;
      if (req.headers.range) {
        const range=req.headers.range.match(/^bytes=(\d*)-(\d*)$/);
        const start=range?.[1] ? Number(range[1]) : Math.max(0,file.length-Number(range?.[2]));
        const end=range?.[1] && range[2] ? Math.min(file.length,Number(range[2])+1) : file.length;
        if (!range || (!range[1]&&!range[2]) || !Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start>=end) {
          return res.writeHead(416,{'Content-Range':'bytes */'+file.length}).end();
        }
        options={start,end};
        status=206;
        headers['Content-Length']=end-start;
        headers['Content-Range']='bytes '+start+'-'+(end-1)+'/'+file.length;
      }
      res.writeHead(status,headers);
      const download=file.open(options);
      res.on('close',()=>download.destroy());
      download.on('error',()=>res.destroy()).pipe(res);
      return;
    }
    const file=path==='/'?'index.html':path.slice(1);
    if (!/^(?:[a-z-]+\.html|(?:css|js|assets\/images)\/[a-z0-9.-]+)$/i.test(file)) return json(res,404,{error:'Not found.'});
    const source=resolve(root,file);
    const info=await stat(source).catch(()=>null);
    if (!info?.isFile() || !types[extname(file)]) return json(res,404,{error:'Not found.'});
    res.writeHead(200,{'Content-Type':types[extname(file)],'Content-Length':info.size});
    createReadStream(source).on('error',()=>res.destroy()).pipe(res);
  } catch (error) {
    if (!error.status) console.error('Report database or server operation failed.');
    if (!res.headersSent) json(res,error.status || 503,{error:error.status ? error.message : 'The operation failed.'});
    else res.destroy();
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const server = createServer(handleRequest);
  processPendingRisk().catch(() => console.error('Report assessment queue failed.'));
  if (aiConfig) {
    setInterval(() => {
      processPendingRisk().catch(() => console.error('Report assessment queue failed.'));
    }, 60000).unref();
  }
  const host = process.env.BIND_ADDRESS || (process.env.RENDER === 'true' ? '0.0.0.0' : '127.0.0.1');
  server.listen(Number(process.env.PORT || 8080), host, () => {
    console.log('EBFK-PUBLIC listening on',host,'port',server.address().port);
  });
}
