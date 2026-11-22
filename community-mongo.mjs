import { randomBytes, createHash, scrypt as derive, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const scrypt = promisify(derive);
const tokenHash = value => createHash('sha256').update(value).digest('hex');
const text = (value, max) => typeof value === 'string' ? value.trim().slice(0,max) : '';
const failure = (status, message) => Object.assign(new Error(message),{status});
let pending;
export async function communityStore() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw failure(503,'MongoDB is not configured.');
  pending ??= (async () => {
    const {MongoClient,ObjectId} = await import('mongodb');
    const client = new MongoClient(uri,{serverSelectionTimeoutMS:5000});
    try {
      await client.connect();
      const db = client.db(process.env.MONGODB_DATABASE || 'ebfk_public');
      await Promise.all([
        db.collection('accounts').createIndex({email:1},{unique:true}),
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

async function readBody(req) {
  if (!/^application\/json(?:;|$)/i.test(req.headers['content-type'] ?? '')) throw failure(415,'Expected JSON.');
  const chunks=[];
  let bytes=0;
  for await (const chunk of req) {
    bytes+=chunk.length;
    if (bytes>16384) throw failure(413,'Request is too large.');
    chunks.push(chunk);
  }
  try {
    const value=JSON.parse(Buffer.concat(chunks));
    if (value && typeof value==='object' && !Array.isArray(value)) return value;
  } catch {}
  throw failure(400,'Invalid JSON.');
}

function publicAccount(account) {
  const {name,email,city,state}=account;
  return {name,email,city,state};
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
    accountId:account._id, type:'report-merged', reportId, createdAt:Date.now()
  });
}

export async function handleCommunity(req,res,url,json,notify,reportExists) {
  if (!url.pathname.startsWith('/api/community/')) return false;
  try {
    const {db,ObjectId}=await communityStore();
    const collection=name=>db.collection(name);
    const parts=url.pathname.slice('/api/community/'.length).split('/');
    const [resource,id,nested]=parts;
    const method=req.method;
    const cookie=(req.headers.cookie??'').match(/(?:^|;\s*)ebfk_session=([a-f0-9]{64})(?:;|$)/)?.[1];
    const secure=req.socket.encrypted || process.env.COMMUNITY_SECURE_COOKIE==='1' ? '; Secure' : '';
    const send=(status,value)=>{json(res,status,value);return true;};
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
      if (method==='GET' && !id) {
        const user=await account();
        return send(200,{account:user ? publicAccount(user) : null});
      }
      if (method==='POST' && id==='logout') {
        if (cookie) await collection('sessions').deleteOne({_id:tokenHash(cookie)});
        res.setHeader('Set-Cookie','ebfk_session=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0'+secure);
        return send(200,{});
      }
      if (method==='POST' && ['signup','login'].includes(id)) {
        const body=await readBody(req);
        const email=text(body.email,254).toLowerCase();
        const password=typeof body.password==='string' ? body.password : '';
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length<8 || password.length>128) throw failure(400,'Enter a valid email and password.');
        if (id==='signup') {
          const name=text(body.name,100),city=text(body.city,100),state=text(body.state,100);
          if (!name || !city || !state) throw failure(400,'Name, city and state are required.');
          const salt=randomBytes(16).toString('hex');
          const hash=(await scrypt(password,salt,64)).toString('hex');
          try { await collection('accounts').insertOne({email,name,city,state,salt,hash,createdAt:new Date()}); }
          catch (error) {if(error.code===11000) throw failure(409,'This email already has an account.'); throw error;}
          return send(201,{});
        }
        const user=await collection('accounts').findOne({email});
        const calculated=await scrypt(password,user?.salt ?? 'account-not-found',64);
        if (!user || !timingSafeEqual(calculated,Buffer.from(user.hash,'hex'))) throw failure(401,'The email or password is incorrect.');
        const token=randomBytes(32).toString('hex');
        await collection('sessions').insertOne({_id:tokenHash(token),accountId:user._id,expiresAt:new Date(Date.now()+86400000)});
        res.setHeader('Set-Cookie','ebfk_session='+token+'; Path=/; HttpOnly; SameSite=Strict; Max-Age=86400'+secure);
        return send(200,{account:publicAccount(user)});
      }
    }
    if (resource==='opinions' && method==='GET' && !id) {
      const city=text(url.searchParams.get('city'),100).toLowerCase();
      const before=url.searchParams.get('before');
      const query={deleted:{$ne:true},...city && {cityKey:city},...before && {_id:{$lt:objectId(before)}}};
      const rows=await collection('opinions').find(query,{projection:{accountId:0,cityKey:0}}).sort({_id:-1}).limit(11).toArray();
      return send(200,{items:rows.slice(0,10),next:rows.length>10 ? rows[9]._id : null});
    }
    if (resource==='opinions' && method==='POST' && !id) {
      const user=await requireAccount(),body=await readBody(req);
      const title=text(body.title,100),description=text(body.description,600);
      if (!title || !description) throw failure(400,'Title and description required.');
      const record={title,description,author:user.name,city:user.city,cityKey:user.city.toLowerCase(),state:user.state,accountId:user._id,createdAt:Date.now()};
      if (Number.isSafeInteger(body.reportId) && body.reportId>0) {
        if (!await reportExists(body.reportId)) throw failure(404,'Linked report unavailable.');
        record.reportId=body.reportId;
      }
      const inserted=await collection('opinions').insertOne(record);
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
      }
      const edited=await collection('opinions').updateOne(filter,{$set:changes});
      if (!edited.matchedCount) throw failure(404,'Opinion unavailable.');
      notify();
      return send(200,{});
    }
    if (resource==='opinions' && ['support','bookmark','flag'].includes(nested) && parts.length===3 && ['GET','POST'].includes(method)) {
      const opinionId=objectId(id);
      if (!await collection('opinions').findOne({_id:opinionId,deleted:{$ne:true}})) throw failure(404,'Opinion unavailable.');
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
      if (active) await collection('opinionActions').updateOne(filter,{$setOnInsert:{...filter,createdAt:Date.now()}},{upsert:true});
      else await collection('opinionActions').deleteOne(filter);
      if (nested==='support') notify();
      return send(200,{active,...nested==='support' && {
        count:await collection('opinionActions').countDocuments({opinionId,kind:'support'})
      }});
    }
    if (resource==='opinions' && nested==='comments' && parts.length===3) {
      const opinionId=objectId(id);
      if (!await collection('opinions').findOne({_id:opinionId,deleted:{$ne:true}})) throw failure(404,'Opinion unavailable.');
      if (method==='GET') {
        const after=url.searchParams.get('after');
        const query={opinionId,...after && {_id:{$gt:objectId(after)}}};
        const rows=await collection('comments').find(query,{projection:{accountId:0}}).sort({_id:1}).limit(21).toArray();
        return send(200,{items:rows.slice(0,20),next:rows.length>20 ? rows[19]._id : null});
      }
      if (method==='POST') {
        const user=await requireAccount(),body=await readBody(req),message=text(body.message,600);
        if (!message) throw failure(400,'Comment text required.');
        const parentId=body.parentId ? objectId(body.parentId) : null;
        if (parentId && !(await collection('comments').findOne({_id:parentId,opinionId}))) throw failure(404,'Parent comment unavailable.');
        const result=await collection('comments').insertOne({opinionId,parentId,message,author:user.name,accountId:user._id,createdAt:Date.now()});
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
      const rows=await collection('notifications')
        .find({accountId:user._id,...before && {_id:{$lt:objectId(before)}}},{projection:{accountId:0}})
        .sort({_id:-1}).limit(21).toArray();
      return send(200,{items:rows.slice(0,20),next:rows.length>20 ? rows[19]._id : null});
    }
    if (resource==='confirmations' && !id && ['GET','POST'].includes(method)) {
      const reportId=method==='POST' ? (await readBody(req)).reportId : Number(url.searchParams.get('reportId'));
      if (!Number.isSafeInteger(reportId) || reportId<1) throw failure(400,'Invalid report.');
      if (!await reportExists(reportId)) throw failure(404,'Report unavailable.');
      if (method==='GET') {
        const user=await account();
        const confirmed=user && await collection('confirmations').findOne({reportId,accountId:user._id});
        return send(200,{confirmed:Boolean(confirmed)});
      }
      const user=await requireAccount();
      try {
        await collection('confirmations').insertOne({reportId,accountId:user._id,createdAt:Date.now()});
      } catch (error) {
        if (error.code===11000) return send(200,{confirmed:true,alreadyConfirmed:true});
        throw error;
      }
      notify();
      return send(201,{confirmed:true});
    }
    return send(404,{error:'Community route unavailable.'});
  } catch (error) {
    if (!error.status) console.error('Community database operation failed.', error.name, error.code ?? '', error.stack?.split('\n')[1]);
    json(res,error.status || 503,{error:error.status ? error.message : 'Community storage unavailable.'});
    return true;
  }
}
