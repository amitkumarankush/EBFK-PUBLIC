import { randomBytes, createHash, scrypt as derive, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { OAuth2Client } from 'google-auth-library';

const scrypt = promisify(derive);
const google = new OAuth2Client();
const tokenHash = value => createHash('sha256').update(value).digest('hex');
const text = (value, max) => typeof value === 'string' ? value.trim().slice(0,max) : '';
const failure = (status, message) => Object.assign(new Error(message),{status});
let pending;
export async function communityStore() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw failure(503,'MongoDB is not configured.');
  pending ??= (async () => {
    const {MongoClient,ObjectId} = await import('mongodb');
    const client = new MongoClient(uri,{serverSelectionTimeoutMS:5000,maxPoolSize:30,maxConnecting:2,waitQueueTimeoutMS:5000});
    try {
      await client.connect();
      const db = client.db(process.env.MONGODB_DATABASE || 'ebfk_public');
      await Promise.all([
        db.collection('accounts').createIndex({email:1},{unique:true}),
        db.collection('accounts').createIndex({googleSubject:1},{unique:true,sparse:true}),
        db.collection('sessions').createIndex({expiresAt:1},{expireAfterSeconds:0}),
        db.collection('opinions').createIndex({cityKey:1,_id:-1}),
        db.collection('comments').createIndex({opinionId:1,_id:1}),
        db.collection('notifications').createIndex({accountId:1,_id:-1}),
        db.collection('opinionActions').createIndex({opinionId:1,kind:1,accountId:1},{unique:true}),
        db.collection('pollVotes').createIndex({pollId:1,accountId:1},{unique:true}),
        db.collection('confirmations').createIndex({reportId:1,accountId:1},{unique:true})
      ]);
      return {db,ObjectId};
    } catch (error) { await client.close(); throw error; }
  })().catch(error => { pending=undefined; throw error; });
  return pending;
}

export async function readBody(req, limit = 32 * 1024 * 1024) {
  if (!/^application\/json(?:;|$)/i.test(req.headers['content-type'] ?? '')) throw failure(415,'Expected JSON.');
  const chunks=[];
  let bytes=0;
  for await (const chunk of req) {
    bytes+=chunk.length;
    if (bytes>limit) throw failure(413,'Request is too large.');
    chunks.push(chunk);
  }
  try {
    const value=JSON.parse(Buffer.concat(chunks));
    if (value && typeof value==='object' && !Array.isArray(value)) return value;
  } catch {}
  throw failure(400,'Invalid JSON.');
}

function publicAccount(account) {
  const {name,email,city,state,photo}=account;
  return {name,email,city,state,...photo && {photo}};
}

export async function accountForRequest(req, db) {
  const cookie=(req.headers.cookie??'').match(/(?:^|;\s*)ebfk_session=([a-f0-9]{64})(?:;|$)/)?.[1];
  if (!cookie) return null;
  const session=await db.collection('sessions').findOne({_id:tokenHash(cookie),expiresAt:{$gt:new Date()}});
  return session ? db.collection('accounts').findOne({_id:session.accountId}) : null;
}

export async function recordMergeNotification(req, reportId) {
  if (!/(?:^|;\s*)ebfk_session=/.test(req.headers.cookie ?? '')) return;
  const {db}=await communityStore();
  const account=await accountForRequest(req,db);
  if (account) await db.collection('notifications').insertOne({
    accountId:account._id, type:'report-merged', reportId,
    message:'Your report was merged into a verified community issue.',
    read:false, createdAt:Date.now()
  });
}

export async function handleCommunity(req,res,url,json,notify,reportExists,confirmationLocation) {
  if (!url.pathname.startsWith('/api/community/')) return false;
  try {
    const parts=url.pathname.slice('/api/community/'.length).split('/');
    const [resource,id,nested]=parts;
    const method=req.method;
    const cookie=(req.headers.cookie??'').match(/(?:^|;\s*)ebfk_session=([a-f0-9]{64})(?:;|$)/)?.[1];
    const secure=req.socket.encrypted || process.env.COMMUNITY_SECURE_COOKIE==='1' ? '; Secure' : '';
    const send=(status,value)=>{json(res,status,value);return true;};
    const googleClientId = process.env.GOOGLE_CLIENT_ID?.trim();
    if (resource==='account' && !id && !nested && method==='GET' && !cookie) {
      return send(200,{account:null});
    }
    if (resource==='account' && !nested && method==='GET' && id==='google-config') {
      if (!googleClientId) return send(503,{error:'Google sign-in is not configured on this server.'});
      const nonce=randomBytes(32).toString('hex');
      res.setHeader('Set-Cookie','ebfk_google_nonce='+nonce+'; Path=/api/community/account; HttpOnly; SameSite=Strict; Max-Age=300'+secure);
      return send(200,{clientId:googleClientId,nonce});
    }
    const {db,ObjectId}=await communityStore();
    const collection=name=>db.collection(name);
    const objectId=value=>{
      if (!/^[a-f0-9]{24}$/i.test(value??'')) throw failure(400,'Invalid identifier.');
      return new ObjectId(value);
    };
    const account=()=>accountForRequest(req,db);
    const requireAccount=async()=>{
      const user=await account();
      if (!user) throw failure(401,'Sign in to continue.');
      return user;
    };
    if (resource==='account' && !nested) {
      if (method==='POST' && id==='google') {
        if (!googleClientId) return send(503,{error:'Google sign-in is not configured on this server.'});
        const {credential}=await readBody(req);
        const nonce=(req.headers.cookie??'').match(/(?:^|;\s*)ebfk_google_nonce=([a-f0-9]{64})(?:;|$)/)?.[1];
        if (!nonce || typeof credential!=='string') throw failure(401,'Restart Google sign-in.');
        let identity;
        try {
          identity=(await google.verifyIdToken({idToken:credential,audience:googleClientId})).getPayload();
        } catch {
          throw failure(401,'Google identity could not be verified.');
        }
        if (identity?.nonce!==nonce || !identity.sub || !identity.email || identity.email_verified!==true) {
          throw failure(401,'Google identity could not be verified.');
        }
        const photo = typeof identity.picture === 'string' ? identity.picture : '';
        const accounts=collection('accounts');
        const filter={googleSubject:identity.sub};
        let user=await accounts.findOne(filter);
        if (!user) {
          try {
            user=await accounts.findOneAndUpdate(filter,{
              $setOnInsert: {
                googleSubject:identity.sub,
                email:identity.email.toLowerCase(),
                createdAt:new Date()
              },
              $set: {
                name:text(identity.name,100) || 'Community member',
                photo,
                city:'',
                state:''
              }
            },{upsert:true,returnDocument:'after'});
          } catch (error) {
            if (error.code!==11000) throw error;
            user=await accounts.findOne(filter);
            if (!user) throw failure(409,'This email is already linked to a different account.');
          }
        } else if (photo && user.photo !== photo) {
          await accounts.updateOne(filter, {$set:{photo}});
          user.photo = photo;
        }
        const token=randomBytes(32).toString('hex');
        await collection('sessions').insertOne({_id:tokenHash(token),accountId:user._id,expiresAt:new Date(Date.now()+86400000)});
        if (cookie) await collection('sessions').deleteOne({_id:tokenHash(cookie)});
        res.setHeader('Set-Cookie',[
          'ebfk_session='+token+'; Path=/; HttpOnly; SameSite=Strict; Max-Age=86400'+secure,
          'ebfk_google_nonce=; Path=/api/community/account; HttpOnly; SameSite=Strict; Max-Age=0'+secure
        ]);
        return send(200,{account:publicAccount(user)});
      }
      if (method==='GET' && !id) {
        const user=await account();
        return send(200,{account:user ? publicAccount(user) : null});
      }
      if (method==='POST' && id==='logout') {
        if (cookie) await collection('sessions').deleteOne({_id:tokenHash(cookie)});
        res.setHeader('Set-Cookie','ebfk_session=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0'+secure);
        return send(200,{});
      }
      if (method==='POST' && id==='profile') {
        const user=await requireAccount(),body=await readBody(req);
        const city=text(body.city,100),state=text(body.state,100);
        const name=text(body.name,100) || user.name;
        const photo=typeof body.photo === 'string' && body.photo.trim() ? body.photo.trim() : user.photo;
        if (!city || !state) throw failure(400,'City and state are required.');
        const updates = { city, state, name, ...(photo ? {photo} : {}) };
        await collection('accounts').updateOne({_id:user._id},{$set:updates});
        return send(200,{account:publicAccount({...user,...updates})});
      }
      if (method==='POST' && id==='login') {
        const body=await readBody(req);
        const email=text(body.email,254).toLowerCase();
        const password=typeof body.password==='string' ? body.password : '';
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length<8 || password.length>128) throw failure(400,'Enter a valid email and password.');
        const user=await collection('accounts').findOne({email});
        const calculated=await scrypt(password,user?.salt ?? 'account-not-found',64);
        if (!/^[a-f0-9]{128}$/.test(user?.hash ?? '') || !timingSafeEqual(calculated,Buffer.from(user.hash,'hex'))) throw failure(401,'The email or password is incorrect.');
        const token=randomBytes(32).toString('hex');
        await collection('sessions').insertOne({_id:tokenHash(token),accountId:user._id,expiresAt:new Date(Date.now()+86400000)});
        res.setHeader('Set-Cookie','ebfk_session='+token+'; Path=/; HttpOnly; SameSite=Strict; Max-Age=86400'+secure);
        return send(200,{account:publicAccount(user)});
      }
    }
    if (resource==='opinions' && method==='GET' && !id) {
      const city=text(url.searchParams.get('city'),100).toLowerCase();
      const before=url.searchParams.get('before');
      const requested=url.searchParams.get('opinion');
      const query={deleted:{$ne:true},...city && {cityKey:city},
        ...(requested ? {_id:objectId(requested)} : before ? {_id:{$lt:objectId(before)}} : {})};
      const [rows,viewer]=await Promise.all([
        collection('opinions').find(query,{projection:{cityKey:0}}).sort({_id:-1}).limit(11).toArray(),
        account()
      ]);
      const page=rows.slice(0,10);
      const accountIds=page.map(row=>row.accountId).filter(Boolean);
      const opinionIds=page.map(row=>row._id);
      const reportIds=[...new Set(page.map(row=>row.reportId).filter(Number.isSafeInteger))];
      const [profiles,commentCounts,actions,reports]=await Promise.all([
        accountIds.length ? collection('accounts').find({_id:{$in:accountIds}},{projection:{photo:1}}).toArray() : [],
        page.length ? collection('comments').aggregate([
          {$match:{opinionId:{$in:opinionIds}}},
          {$group:{_id:'$opinionId',count:{$sum:1}}}
        ]).toArray() : [],
        page.length ? collection('opinionActions').aggregate([
          {$match:{opinionId:{$in:opinionIds},$or:[{kind:'support'},...viewer ? [{kind:'bookmark',accountId:viewer._id}] : []]}},
          {$group:{_id:{opinionId:'$opinionId',kind:'$kind'},count:{$sum:1},
            active:{$max:{$eq:['$accountId',viewer?._id ?? null]}}}}
        ]).toArray() : [],
        reportIds.length ? collection('reports').find(
          {_id:{$in:reportIds},deleted:{$ne:true},visibility:{$ne:'private'}},
          {projection:{category:1,'evidence.type':1,'evidence.url':1}}
        ).toArray() : []
      ]);
      const photos=new Map(profiles.map(profile=>[String(profile._id),profile.photo]));
      const discussions=new Map(commentCounts.map(row=>[String(row._id),row.count]));
      const engagement=new Map(actions.map(row=>[String(row._id.opinionId)+':'+row._id.kind,row]));
      const linkedReports=new Map(reports.map(report=>[report._id,report]));
      const items=page.map(({accountId,...opinion})=>{
        const photo=photos.get(String(accountId));
        const support=engagement.get(String(opinion._id)+':support');
        const bookmark=engagement.get(String(opinion._id)+':bookmark');
        const report=linkedReports.get(opinion.reportId);
        const baseLinked = (report?.evidence ?? []).filter(media=>media.type?.startsWith('image/') && /^\/api\/media\/\d+$/.test(media.url)).map(media=>media.url);
        const linkedPhotos = opinion.customImageRemoved ? [] : opinion.customImage ? [opinion.customImage] : baseLinked;
        return {...opinion,canManage:Boolean(viewer && accountId?.equals(viewer._id)),commentCount:discussions.get(String(opinion._id)) ?? 0,
          supports:support?.count ?? 0, supported:Boolean(viewer && support?.active), saved:Boolean(bookmark?.active),
          reportCategory:report?.category,
          image:opinion.customImageRemoved ? '' : (opinion.customImage || ''),
          linkedPhotos,
          authorAvatar:typeof photo==='string' && photo.startsWith('https://') ? photo : ''};
      });
      return send(200,{items,next:rows.length>10 ? page.at(-1)._id : null});
    }
    if (resource==='opinions' && method==='POST' && !id) {
      const user=await requireAccount(),body=await readBody(req);
      if (!user.city?.trim() || !user.state?.trim()) throw failure(400,'Please complete your profile (city and state) before sharing an opinion.');
      const title=text(body.title,100),description=text(body.description,600);
      if (!title || !description) throw failure(400,'Title and description required.');
      const record={title,description,author:user.name,city:user.city.trim(),cityKey:user.city.trim().toLowerCase(),state:user.state.trim(),accountId:user._id,createdAt:Date.now()};
      const category=text(body.category,80);
      if (category) record.category=category;
      if (Array.isArray(body.tags)) {
        record.tags=[...new Set(body.tags.map(tag=>text(tag,35)).filter(Boolean))].slice(0,8);
      }
      if (Number.isSafeInteger(body.reportId) && body.reportId>0) {
        if (!await reportExists(body.reportId)) throw failure(404,'Linked report unavailable.');
        record.reportId=body.reportId;
      }
      const inserted=await collection('opinions').insertOne(record);
      if (record.reportId) {
        try {
          const linkedReport = await confirmationLocation(record.reportId);
          if (linkedReport?.accountId && !linkedReport.accountId.equals(user._id)) {
            await collection('notifications').insertOne({
              accountId: linkedReport.accountId,
              type: 'report-comment',
              actorName: user.name || 'Someone',
              reportId: record.reportId,
              opinionId: String(inserted.insertedId),
              title: linkedReport.title || record.title,
              message: `${user.name || 'Someone'} shared an opinion on your report "${linkedReport.title || 'Civic Issue'}"`,
              read: false,
              createdAt: Date.now()
            });
          }
        } catch {}
      }
      notify();
      return send(201,{id:inserted.insertedId});
    }
    if (resource==='opinions' && id && !nested && ['PATCH','DELETE'].includes(method)) {
      const user=await requireAccount();
      const filter={_id:objectId(id),accountId:user._id,deleted:{$ne:true}};
      let changes={deleted:true};
      if (method==='PATCH') {
        const body=await readBody(req);
        const title=text(body.title,100),description=text(body.description,600);
        if (!title || !description) throw failure(400,'Title and description required.');
        changes={title,description,updatedAt:Date.now()};
        const category=text(body.category,80);
        if (category) changes.category=category;
        const locationVal=text(body.location,100);
        if (locationVal) changes.location=locationVal;
        if (Array.isArray(body.tags)) {
          changes.tags=[...new Set(body.tags.map(tag=>text(tag,35)).filter(Boolean))].slice(0,8);
        }
        if (typeof body.image==='string' && body.image.startsWith('data:image/')) {
          const store = await (await import('./reports-mongo.mjs')).getReportStore();
          const savedUrl = store?.saveMediaDataUrl ? await store.saveMediaDataUrl(body.image) : '';
          if (savedUrl) {
            changes.customImage = savedUrl;
            changes.customImageRemoved = false;
          }
        } else if (body.imageRemoved === true) {
          changes.customImage = '';
          changes.customImageRemoved = true;
        }
      }
      const edited=await collection('opinions').updateOne(filter,{$set:changes});
      if (!edited.matchedCount) throw failure(404,'Opinion unavailable.');
      notify();
      return send(200,{
        ok:true,
        ...(changes.customImage !== undefined && {image:changes.customImage}),
        ...(changes.customImageRemoved !== undefined && {imageRemoved:changes.customImageRemoved})
      });
    }
    if (resource==='opinions' && ['support','bookmark','flag'].includes(nested) && parts.length===3 && ['GET','POST'].includes(method)) {
      const opinionId=objectId(id);
      const opinion=await collection('opinions').findOne({_id:opinionId,deleted:{$ne:true}});
      if (!opinion) throw failure(404,'Opinion unavailable.');
      if (method==='GET') {
        const user=await account();
        const active=user && await collection('opinionActions').findOne({opinionId,kind:nested,accountId:user._id});
        return send(200,{active:Boolean(active),...nested==='support' && {
          count:await collection('opinionActions').countDocuments({opinionId,kind:'support'})
        }});
      }
      const user=await requireAccount(),body=await readBody(req);
      const filter={opinionId,kind:nested,accountId:user._id};
      const active=nested==='flag' || body.active===true;
      let newlyAdded=false;
      if (active) {
        const resUpsert=await collection('opinionActions').updateOne(filter,{$setOnInsert:{...filter,createdAt:Date.now()}},{upsert:true});
        newlyAdded=resUpsert.upsertedCount>0;
      } else {
        await collection('opinionActions').deleteOne(filter);
      }
      if (nested==='support' && newlyAdded && opinion.accountId && !opinion.accountId.equals(user._id)) {
        try {
          await collection('notifications').insertOne({
            accountId: opinion.accountId,
            type: 'opinion-support',
            actorName: user.name || 'Someone',
            opinionId: String(opinionId),
            title: opinion.title || 'Your opinion',
            message: `${user.name || 'Someone'} liked your opinion "${opinion.title || 'Opinion'}"`,
            read: false,
            createdAt: Date.now()
          });
        } catch {}
      }
      if (nested==='support') notify();
      return send(200,{active,...nested==='support' && {
        count:await collection('opinionActions').countDocuments({opinionId,kind:'support'})
      }});
    }
    if (resource==='opinions' && nested==='comments' && parts.length===3) {
      const opinionId=objectId(id);
      const opinion=await collection('opinions').findOne({_id:opinionId,deleted:{$ne:true}});
      if (!opinion) throw failure(404,'Opinion unavailable.');
      if (method==='GET') {
        const after=url.searchParams.get('after');
        const query={opinionId,...after && {_id:{$gt:objectId(after)}}};
        const rows=await collection('comments').find(query,{projection:{accountId:0}}).sort({_id:1}).limit(21).toArray();
        return send(200,{items:rows.slice(0,20),next:rows.length>20 ? rows[19]._id : null});
      }
      if (method==='POST') {
        const user=await requireAccount(),body=await readBody(req),message=text(body.message,600);
        if (!user.city?.trim() || !user.state?.trim()) throw failure(400,'Please complete your profile (city and state) before commenting.');
        if (!message) throw failure(400,'Comment text required.');
        const parentId=body.parentId ? objectId(body.parentId) : null;
        const parentComment = parentId ? await collection('comments').findOne({_id:parentId,opinionId}) : null;
        if (parentId && !parentComment) throw failure(404,'Parent comment unavailable.');
        const result=await collection('comments').insertOne({opinionId,parentId,message,author:user.name,accountId:user._id,createdAt:Date.now()});
        try {
          const snippet = message.slice(0, 60) + (message.length > 60 ? '...' : '');
          if (opinion.accountId && !opinion.accountId.equals(user._id)) {
            await collection('notifications').insertOne({
              accountId: opinion.accountId,
              type: 'opinion-comment',
              actorName: user.name || 'Someone',
              opinionId: String(opinionId),
              title: opinion.title || 'Your opinion',
              message: `${user.name || 'Someone'} commented on your opinion "${opinion.title || 'Opinion'}": "${snippet}"`,
              read: false,
              createdAt: Date.now()
            });
          }
          if (parentComment?.accountId && !parentComment.accountId.equals(user._id) &&
              (!opinion.accountId || !parentComment.accountId.equals(opinion.accountId))) {
            await collection('notifications').insertOne({
              accountId: parentComment.accountId,
              type: 'comment-reply',
              actorName: user.name || 'Someone',
              opinionId: String(opinionId),
              title: opinion.title || 'Discussion reply',
              message: `${user.name || 'Someone'} replied to your comment: "${snippet}"`,
              read: false,
              createdAt: Date.now()
            });
          }
          if (opinion.reportId) {
            const linkedReport = await confirmationLocation(opinion.reportId);
            if (linkedReport?.accountId && !linkedReport.accountId.equals(user._id) &&
                (!opinion.accountId || !linkedReport.accountId.equals(opinion.accountId))) {
              await collection('notifications').insertOne({
                accountId: linkedReport.accountId,
                type: 'report-comment',
                actorName: user.name || 'Someone',
                reportId: opinion.reportId,
                opinionId: String(opinionId),
                title: linkedReport.title || opinion.title,
                message: `${user.name || 'Someone'} commented on "${linkedReport.title || 'your report'}": "${snippet}"`,
                read: false,
                createdAt: Date.now()
              });
            }
          }
        } catch {}
        notify();
        return send(201,{id:result.insertedId});
      }
    }
    if (resource==='suggestions' && method==='POST' && !id) {
      const user=await requireAccount(),body=await readBody(req),message=text(body.message,500);
      if (!message) throw failure(400,'Suggestion text required.');
      const result=await collection('suggestions').insertOne({message,accountId:user._id,createdAt:Date.now()});
      return send(201,{id:result.insertedId});
    }
    if (resource==='polls' && !id && method==='GET') {
      const before=url.searchParams.get('before');
      const query=before ? {_id:{$lt:objectId(before)}} : {};
      const rows=await collection('polls').find(query,{projection:{accountId:0}}).sort({_id:-1}).limit(11).toArray();
      const page=rows.slice(0,10);
      const user=await account();
      const ids=page.map(row=>row._id);
      const [counts,voted] = await Promise.all([
        collection('pollVotes').aggregate([{$match:{pollId:{$in:ids}}},{$group:{_id:{pollId:'$pollId',option:'$option'},count:{$sum:1}}}]).toArray(),
        user ? collection('pollVotes').find({pollId:{$in:ids},accountId:user._id}).toArray() : []
      ]);
      const items=page.map(poll=>({...poll,
        counts:poll.options.map((_,option)=>counts.find(row=>row._id.pollId.equals(poll._id)&&row._id.option===option)?.count || 0),
        selectedOption:voted.find(row=>row.pollId.equals(poll._id))?.option ?? null
      }));
      return send(200,{items,next:rows.length>10 ? rows[9]._id : null});
    }
    if (resource==='polls' && !id && method==='POST') {
      const user=await requireAccount(),body=await readBody(req);
      const title=text(body.title,150);
      const options=Array.isArray(body.options) ? [...new Set(body.options.map(option=>text(option,100)).filter(Boolean))] : [];
      if (!title || options.length<2 || options.length>6) throw failure(400,'Enter a title and two to six different options.');
      const result=await collection('polls').insertOne({title,options,author:user.name,city:user.city,state:user.state,accountId:user._id,createdAt:Date.now()});
      notify();
      return send(201,{id:result.insertedId});
    }
    if (resource==='polls' && nested==='vote' && parts.length===3 && method==='POST') {
      const user=await requireAccount(),body=await readBody(req),pollId=objectId(id);
      const poll=await collection('polls').findOne({_id:pollId});
      if (!poll) throw failure(404,'Poll unavailable.');
      if (!Number.isInteger(body.option) || body.option<0 || body.option>=poll.options.length) throw failure(400,'Invalid poll option.');
      try {
        await collection('pollVotes').insertOne({pollId,accountId:user._id,option:body.option,createdAt:Date.now()});
      } catch (error) {
        if (error.code===11000) throw failure(409,'You already voted in this poll.');
        throw error;
      }
      const results=await collection('pollVotes').aggregate([{$match:{pollId}},{$group:{_id:'$option',count:{$sum:1}}}]).toArray();
      notify();
      return send(201,{counts:poll.options.map((_,index)=>results.find(result=>result._id===index)?.count || 0)});
    }
    if (resource==='notifications' && method==='GET' && !id) {
      const user=await requireAccount();
      const before=url.searchParams.get('before');
      const [rows, unreadCount]=await Promise.all([
        collection('notifications')
          .find({accountId:user._id,...before && {_id:{$lt:objectId(before)}}},{projection:{accountId:0}})
          .sort({_id:-1}).limit(31).toArray(),
        collection('notifications').countDocuments({accountId:user._id,read:false})
      ]);
      return send(200,{items:rows.slice(0,30),next:rows.length>30 ? rows[29]._id : null,unreadCount});
    }
    if (resource==='notifications' && id==='read' && !nested && method==='POST') {
      const user=await requireAccount();
      await collection('notifications').updateMany({accountId:user._id,read:{$ne:true}},{$set:{read:true}});
      return send(200,{ok:true});
    }
    if (resource==='notifications' && parts.length===3 && nested==='response' && method==='POST') {
      const user=await requireAccount();
      const notifId=objectId(id);
      const notif=await collection('notifications').findOne({_id:notifId,accountId:user._id});
      if (!notif) throw failure(404,'Notification unavailable.');
      const body=await readBody(req);
      const decision=body.decision;
      if (!['verified','disputed'].includes(decision)) throw failure(400,'Invalid decision.');

      const updateData={
        resolutionStatus: decision,
        respondedAt: Date.now(),
        read: true
      };

      const store = await (await import('./reports-mongo.mjs')).getReportStore();

      if (decision==='disputed') {
        const remarks=text(body.remarks,500);
        if (!remarks) throw failure(400,'Please provide remarks explaining why the issue is not resolved.');
        if (!body.proofPhoto) throw failure(400,'Proof photo is required when disputing a resolution.');
        updateData.disputeRemarks=remarks;
        let savedPhotoUrl = '';
        try {
          if (store?.saveMediaDataUrl) savedPhotoUrl = await store.saveMediaDataUrl(body.proofPhoto);
        } catch {}
        updateData.disputePhoto = savedPhotoUrl || body.proofPhoto;
      }

      await collection('notifications').updateOne({_id:notifId},{$set:updateData});

      if (notif.reportId) {
        try {
          if (store?.recordResolutionResponse) {
            const reportDoc = await store.recordResolutionResponse(notif.reportId, {
              accountId: user._id,
              userName: user.name,
              decision,
              disputeRemarks: updateData.disputeRemarks || null,
              disputePhoto: updateData.disputePhoto || null,
              respondedAt: updateData.respondedAt
            });
            if (decision==='disputed') {
              await collection('notifications').updateMany(
                {reportId:notif.reportId, type:'issue-resolved-verify', resolutionStatus:'pending', _id:{$ne:notifId}},
                {$set:{resolutionStatus:'reopened'}}
              );
              if (reportDoc?.accountId && !reportDoc.accountId.equals(user._id)) {
                await collection('notifications').insertOne({
                  accountId: reportDoc.accountId,
                  type: 'resolution-disputed',
                  actorName: user.name || 'Someone',
                  reportId: notif.reportId,
                  title: reportDoc.title || notif.reportTitle || 'Your report',
                  message: `${user.name || 'A community member'} disputed your resolution for "${reportDoc.title || notif.reportTitle || 'this issue'}" with proof. The issue has been reopened.`,
                  disputeRemarks: updateData.disputeRemarks,
                  disputePhoto: updateData.disputePhoto,
                  read: false,
                  createdAt: Date.now()
                });
              }
            } else if (reportDoc?.accountId && !reportDoc.accountId.equals(user._id)) {
              await collection('notifications').insertOne({
                accountId: reportDoc.accountId,
                type: 'resolution-verified',
                actorName: user.name || 'Someone',
                reportId: notif.reportId,
                title: reportDoc.title || notif.reportTitle || 'Your report',
                message: `${user.name || 'A community member'} confirmed your resolution for "${reportDoc.title || notif.reportTitle || 'this issue'}".`,
                read: false,
                createdAt: Date.now()
              });
            }
          }
        } catch (e) {
          console.error('Failed to record resolution response on report:', e);
        }
      }

      notify();
      return send(200,{ok:true,status:decision,reopened:decision==='disputed'});
    }
    if (resource==='confirmations' && !id && ['GET','POST'].includes(method)) {
      const reportId=method==='POST' ? (await readBody(req)).reportId : Number(url.searchParams.get('reportId'));
      if (!Number.isSafeInteger(reportId) || reportId<1) throw failure(400,'Invalid report.');
      if (method==='GET') {
        if (!await reportExists(reportId)) throw failure(404,'Report unavailable.');
        const user=await account();
        const confirmed=user && await collection('confirmations').findOne({reportId,accountId:user._id,local:true});
        return send(200,{confirmed:Boolean(confirmed)});
      }
      const user=await requireAccount();
      const report=await confirmationLocation(reportId);
      if (!report) throw failure(404,'Report unavailable.');
      if (report.accountId?.equals(user._id) || report.reporter?.email === user.email) {
        throw failure(403,'You cannot confirm your own report.');
      }
      const locationKey = value => value?.trim().toLowerCase() || '';
      if (!locationKey(report.city) || !locationKey(report.state) ||
          locationKey(report.city) !== locationKey(user.city) || locationKey(report.state) !== locationKey(user.state)) {
        throw failure(403,'Only accounts with the same city and state in their profile can confirm this report.');
      }
      const confirmations=collection('confirmations');
      let newlyConfirmed=false;
      try {
        const confRes = await confirmations.updateOne({reportId,accountId:user._id},
          {$set:{local:true},$setOnInsert:{createdAt:Date.now()}},{upsert:true});
        newlyConfirmed = confRes.upsertedCount > 0;
      } catch (error) {
        if (error.code!==11000) throw error;
      }
      if (newlyConfirmed && report.accountId && !report.accountId.equals(user._id)) {
        try {
          await collection('notifications').insertOne({
            accountId: report.accountId,
            type: 'report-confirm',
            actorName: user.name || 'Someone',
            reportId,
            title: report.title || 'Your report',
            message: `${user.name || 'Someone'} confirmed your report "${report.title || 'Civic Issue'}"`,
            read: false,
            createdAt: Date.now()
          });
        } catch {}
      }
      notify();
      const communityConfirmations=await confirmations.countDocuments({reportId,local:true});
      return send(200,{confirmed:true,communityConfirmations});
    }
    return send(404,{error:'Community route unavailable.'});
  } catch (error) {
    if (!error.status) console.error('Community database operation failed.', error.name, error.code ?? '', error.stack?.split('\n')[1]);
    json(res,error.status || 503,{error:error.status ? error.message : 'Community storage unavailable.'});
    return true;
  }
}
