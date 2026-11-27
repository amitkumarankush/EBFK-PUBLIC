import { Readable } from 'node:stream';
import { randomUUID } from 'node:crypto';
import { pipeline } from 'node:stream/promises';
import { GridFSBucket } from 'mongodb';
import { accountForRequest, communityStore } from './community-mongo.mjs';
import { cloudinaryStorage } from './cloudinary-media.mjs';

const key = value => value?.trim().toLowerCase() || '';
const riskLevels = ['Unrated','Low','Medium','High','Critical'];
const day = 86400000;
const rankingWindow = 10 * day;
const visibleReport = {deleted:{$ne:true}};
let connecting;

export function getReportStore() {
  connecting ??= communityStore().then(async ({db}) => {
    const reports = db.collection('reports');
    const likes = db.collection('reportLikes');
    const counters = db.collection('counters');
    const photoAssets = db.collection('reportPhotoAssets');
    const cloud = cloudinaryStorage();
    const bucket = new GridFSBucket(db,{bucketName:'reportMedia'});
    await Promise.all([
      reports.createIndex({riskLevel:-1,verified:-1,_id:-1}),
      reports.createIndex({cityKey:1,stateKey:1,riskLevel:-1,likeCount:-1,_id:-1}),
      reports.createIndex({category:1,'coordinates.lat':1}),
      reports.createIndex({'riskAssessment.status':1,_id:1}),
      reports.createIndex({createdAt:-1}),
      likes.createIndex({reportId:1,visitor:1},{unique:true})
    ]);
    const allocate = async name => (await counters.findOneAndUpdate(
      {_id:name},{$inc:{value:1}},{upsert:true,returnDocument:'after'}
    )).value;
    let writer = Promise.resolve();
    function serialize(operation) {
      const job = writer.then(operation);
      writer = job.catch(() => {});
      return job;
    }
    async function saveMediaFile(photoFile) {
      if (!photoFile?.content) return '';
      const mediaId = await allocate('media');
      if (cloud && photoFile.type?.startsWith('image/')) {
        try {
          const photo = await cloud.upload(photoFile);
          await photoAssets.insertOne({_id:mediaId, ...photo});
          return '/api/media/' + mediaId;
        } catch (e) {
          console.error('Cloudinary media upload fallback to GridFS:', e);
        }
      }
      await pipeline(
        Readable.from([photoFile.content]),
        bucket.openUploadStreamWithId(mediaId, String(mediaId), {metadata:{type:photoFile.type || 'image/jpeg'}})
      );
      return '/api/media/' + mediaId;
    }
    function publicReport(record, visitor, author) {
      const {_id, accountId, reporter, cityKey, stateKey, verified, riskLevel, ...rest} = record;
      if (author || reporter) {
        rest.reporter = {name:author?.name || reporter?.name};
        if (typeof author?.photo === 'string' && author.photo.startsWith('https://')) {
          rest.reporter.photo = author.photo;
        }
      }
      rest.evidence = rest.evidence.map(({type,url})=>({type,url}));
      if (rest.riskAssessment) {
        const {status,reason,assessedAt,score} = rest.riskAssessment;
        rest.riskAssessment = {status,reason,assessedAt,score};
      }
      rest.liked = Boolean(visitor && visitor.has(_id));
      return {id:_id,...rest};
    }
    async function expose(rows, visitor, req, includeAuthors = Boolean(req)) {
      const reportIds = rows.map(row=>row._id);
      const viewer = req && rows.length ? accountForRequest(req,db) : Promise.resolve(null);
      const confirmedIds = viewer.then(account => account
          ? db.collection('confirmations').distinct('reportId',{accountId:account._id,local:true,reportId:{$in:reportIds}})
          : []);
      const ids = visitor && rows.length
        ? likes.distinct('reportId',{visitor,reportId:{$in:reportIds}})
        : [];
      const communityCounts = req && rows.length
        ? db.collection('confirmations').aggregate([
          {$match:{reportId:{$in:reportIds},local:true}},
          {$group:{_id:'$reportId',count:{$sum:1}}}
        ]).toArray()
        : [];
      const authorIds = includeAuthors ? rows.flatMap(row => row.accountId ? [row.accountId] : []) : [];
      const authors = authorIds.length
        ? db.collection('accounts').find({_id:{$in:authorIds}}, {projection:{name:1,photo:1}}).toArray()
        : [];
      const [liked,confirmed,counts,account,profiles] = await Promise.all([ids,confirmedIds,communityCounts,viewer,authors]);
      const likedSet = new Set(liked);
      const confirmedSet = new Set(confirmed);
      const countsByReport = new Map(counts.map(({_id,count})=>[_id,count]));
      const authorsById = new Map(profiles.map(profile => [String(profile._id),profile]));
      return rows.map(row=>({
        ...publicReport(row,likedSet,authorsById.get(String(row.accountId))),
        ...(req && {canManage:Boolean(account && row.accountId?.equals(account._id)),confirmed:confirmedSet.has(row._id),communityConfirmations:countsByReport.get(row._id) ?? 0})
      }));
    }
    return {
      async ping() { await db.command({ping:1}); },
      async exists(id) { return Boolean(await reports.findOne({_id:id,...visibleReport},{projection:{_id:1}})); },
      async manage(id, accountId, changes, { profileOnlyResolved = false } = {}) {
        return serialize(async () => {
          const existing = await reports.findOne({_id:id, accountId, ...visibleReport}, {projection:{status:1}});
          if (!existing) return false;
          if (existing.status === 'resolved' && !profileOnlyResolved) {
            const err = new Error('Resolved reports can only be deleted from your own profile.');
            err.status = 403;
            throw err;
          }
          const result = await reports.updateOne({_id:id,accountId,...visibleReport},{$set:changes});
          return Boolean(result.matchedCount);
        });
      },
      async manageFull(id, accountId, payload, visitor, req) {
        return serialize(async () => {
          const existing = await reports.findOne({_id:id, accountId, ...visibleReport});
          if (!existing) return null;
          const updates = {
            title: payload.title,
            description: payload.description,
            updatedAt: Date.now()
          };
          if (typeof payload.category === 'string' && payload.category.trim()) {
            updates.category = payload.category.trim().slice(0, 80);
          }
          if (typeof payload.location === 'string') {
            updates.location = payload.location.trim().slice(0, 120);
          }
          if (typeof payload.city === 'string' && payload.city.trim()) {
            updates.city = payload.city.trim().slice(0, 100);
            updates.cityKey = key(updates.city);
          }
          if (typeof payload.state === 'string' && payload.state.trim()) {
            updates.state = payload.state.trim().slice(0, 100);
            updates.stateKey = key(updates.state);
          }
          if (Array.isArray(payload.keptEvidenceUrls) || Array.isArray(payload.newPhotos)) {
            const allowedUrls = new Set(Array.isArray(payload.keptEvidenceUrls) ? payload.keptEvidenceUrls : []);
            const nextEvidence = (existing.evidence || []).filter(item => allowedUrls.has(item.url));
            const newPhotos = Array.isArray(payload.newPhotos) ? payload.newPhotos.slice(0, 6) : [];
            for (const photo of newPhotos) {
              if (!photo || typeof photo.data !== 'string' || !['image/jpeg','image/png','image/webp'].includes(photo.type)) continue;
              const content = Buffer.from(photo.data, 'base64');
              if (!content.length || content.length > 15 * 1024 * 1024) continue;
              const url = await saveMediaFile({ type: photo.type, content });
              if (url) nextEvidence.push({ type: photo.type, url });
            }
            if (nextEvidence.length === 0) {
              const err = new Error('Please keep or upload at least one photo for your report.');
              err.status = 400;
              throw err;
            }
            updates.evidence = nextEvidence;
          }
          await reports.updateOne({_id:id, accountId}, {$set: updates});
          const updatedRow = await reports.findOne({_id:id});
          return updatedRow ? (await expose([updatedRow], visitor, req, true))[0] : null;
        });
      },
      async confirmationLocation(id) {
        return reports.findOne({_id:id,...visibleReport},{projection:{title:1,city:1,state:1,accountId:1,'reporter.email':1}});
      },
      async get(id,visitor,req) {
        const report=await reports.findOne({_id:id,...visibleReport});
        return report ? (await expose([report],visitor,req))[0] : null;
      },
      async all(visitor) { return expose(await reports.find(visibleReport).sort({_id:-1}).toArray(),visitor); },
      async activeRanking(visitor) {
        const rows = await reports.find(
          {...visibleReport,status:{$ne:'resolved'},visibility:{$ne:'private'}},
          {projection:{'reporter.email':0}}
        ).sort({createdAt:-1}).toArray();
        return expose(rows,visitor,undefined,true);
      },
      async resolvedRanking(visitor) {
        const rows = await reports.find(
          {...visibleReport,status:'resolved',visibility:{$ne:'private'}},
          {projection:{'reporter.email':0}}
        ).sort({riskLevel:-1,'resolvedData.resolvedAt':-1,_id:-1}).toArray();
        return expose(rows,visitor,undefined,true);
      },
      async feed(risk,verified,id,visitor,req) {
        const pageSize=3;
        const after=id ? {$or:[
          {riskLevel:{$lt:risk}},{riskLevel:risk,verified:{$lt:verified}},
          {riskLevel:risk,verified,_id:{$lt:id}}
        ]} : {};
        const rows=await reports.find({...visibleReport,...after,status:{$ne:'resolved'}}).sort({riskLevel:-1,verified:-1,_id:-1}).limit(pageSize+1).toArray();
        const page=rows.slice(0,pageSize), last=page.at(-1);
        return {items:await expose(page,visitor,req),next:rows.length>pageSize ? [last.riskLevel,last.verified,last._id].join(':') : null};
      },
      async topics(city,state,visitor) {
        const rows=await reports.find({...visibleReport,status:{$ne:'resolved'},cityKey:key(city),stateKey:key(state)})
          .sort({riskLevel:-1,likeCount:-1,_id:-1}).limit(10).toArray();
        return expose(rows,visitor);
      },
      async resolveReport(id, accountId, resolutionData, afterPhotoFile) {
        return serialize(async () => {
          const report = await reports.findOne({_id:id, ...visibleReport});
          if (!report) return null;
          if (accountId && report.accountId && !report.accountId.equals(accountId)) {
            const err = new Error('Only the original reporter can mark this issue as resolved.');
            err.status = 403;
            throw err;
          }
          let afterImageUrl = resolutionData.afterImage || '';
          if (afterPhotoFile && afterPhotoFile.content) {
            afterImageUrl = await saveMediaFile(afterPhotoFile);
          }
          const rawResolvedAt = Number(resolutionData.resolvedAt);
          let resolvedAt = Number.isFinite(rawResolvedAt) && rawResolvedAt > 0 ? rawResolvedAt : Date.now();
          const reportedTs = Number(report.createdAt);
          const resolvedDate = typeof resolutionData.resolvedDate === 'string' ? resolutionData.resolvedDate.trim() : '';
          if (Number.isFinite(reportedTs) && reportedTs > 0) {
            if (/^\d{4}-\d{2}-\d{2}$/.test(resolvedDate)) {
              const tzOffset = Number(resolutionData.tzOffsetMinutes);
              const offsetMs = Number.isFinite(tzOffset) && Math.abs(tzOffset) <= 840 ? tzOffset * 60000 : 0;
              const reportedDay = new Date(reportedTs - offsetMs).toISOString().slice(0, 10);
              if (resolvedDate < reportedDay) {
                const err = new Error('Resolution date cannot be earlier than when the issue was reported.');
                err.status = 400;
                throw err;
              }
              if (resolvedAt < reportedTs && resolvedDate === reportedDay) {
                resolvedAt = reportedTs;
              }
            } else if (resolvedAt < reportedTs - day) {
              const err = new Error('Resolution date cannot be earlier than when the issue was reported.');
              err.status = 400;
              throw err;
            }
          }
          const resolvedData = {
            afterImage: afterImageUrl,
            solvedBy: resolutionData.solvedBy?.trim() || 'Authorities',
            resolvedAt,
            remarks: resolutionData.remarks?.trim() || ''
          };
          const update = {
            $set: {
              status: 'resolved',
              resolvedData,
              updatedAt: Date.now()
            },
            $unset: { disputedResolution: '' }
          };
          await reports.updateOne({_id:id}, update);
          const updatedRow = await reports.findOne({_id:id});
          return updatedRow ? (await expose([updatedRow], undefined, undefined, true))[0] : null;
        });
      },
      async saveMediaDataUrl(dataUrl) {
        if (typeof dataUrl !== 'string') return '';
        const match = dataUrl.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/);
        if (!match) return '';
        const content = Buffer.from(match[2], 'base64');
        if (!content.length || content.length > 15 * 1024 * 1024) return '';
        return saveMediaFile({ type: match[1], content });
      },
      async recordResolutionResponse(reportId, response) {
        return serialize(async () => {
          const existing = await reports.findOne(
            {_id:reportId},
            {projection:{_id:1, title:1, accountId:1, resolvedData:1}}
          );
          if (!existing) return null;
          if (response.decision === 'disputed') {
            const setFields = {
              status: 'open',
              updatedAt: Date.now(),
              disputedResolution: {
                disputedBy: response.userName || 'Community member',
                remarks: response.disputeRemarks || '',
                proofPhoto: response.disputePhoto || '',
                disputedAt: response.respondedAt || Date.now()
              }
            };
            if (existing.resolvedData) {
              setFields.lastResolvedData = existing.resolvedData;
            }
            await reports.updateOne(
              {_id:reportId},
              {
                $set: setFields,
                $unset: { resolvedData: '' },
                $push: { resolutionResponses: response },
                $inc: { resolutionDisputeCount: 1 }
              }
            );
          } else {
            await reports.updateOne(
              {_id:reportId},
              {
                $push: { resolutionResponses: response },
                $inc: { resolutionVerifiedCount: 1 }
              }
            );
          }
          return existing;
        });
      },
      async resolvedFeed({ city, category, timeframe, visitor, req } = {}) {
        const filter = {
          ...visibleReport,
          status: 'resolved'
        };
        if (city && city.trim().toLowerCase() !== 'all' && city.trim().toLowerCase() !== 'all cities') {
          filter.cityKey = key(city);
        }
        if (category && category.trim().toLowerCase() !== 'all' && category.trim().toLowerCase() !== 'all categories') {
          filter.category = new RegExp('^' + category.trim() + '$', 'i');
        }
        const now = Date.now();
        if (timeframe === 'this-week') {
          filter['resolvedData.resolvedAt'] = { $gte: now - 7 * day };
        } else if (timeframe === 'this-month') {
          filter['resolvedData.resolvedAt'] = { $gte: now - 30 * day };
        }
        const rows = await reports.find(filter).sort({'resolvedData.resolvedAt': -1, _id: -1}).limit(60).toArray();
        return expose(rows, visitor, req, true);
      },
      async userActivity(accountId, visitor, req) {
        const [activeRows, resolvedRows, opinionsRows] = await Promise.all([
          reports.find({ ...visibleReport, accountId, status: { $ne: 'resolved' } }).sort({ _id: -1 }).toArray(),
          reports.find({ ...visibleReport, accountId, status: 'resolved' }).sort({ 'resolvedData.resolvedAt': -1, _id: -1 }).toArray(),
          db.collection('opinions').find({ accountId, deleted: { $ne: true } }).sort({ _id: -1 }).toArray()
        ]);
        const [activeExposed, resolvedExposed] = await Promise.all([
          expose(activeRows, visitor, req, true),
          expose(resolvedRows, visitor, req, true)
        ]);
        const opinions = opinionsRows.map(op => ({
          id: String(op._id),
          title: op.title || '',
          content: op.content || '',
          category: op.category || '',
          location: op.location || '',
          city: op.city || '',
          tags: op.tags || [],
          supportsCount: op.supportsCount || 0,
          commentsCount: op.commentsCount || 0,
          createdAt: op.createdAt ? new Date(op.createdAt).getTime() : Date.now(),
          author: op.author || 'Citizen Contributor',
          authorAvatar: op.authorAvatar || ''
        }));
        return {
          reports: activeExposed,
          resolved: resolvedExposed,
          opinions,
          stats: {
            totalReports: activeRows.length + resolvedRows.length,
            opinionsShared: opinionsRows.length,
            issuesResolved: resolvedRows.length
          }
        };
      },
      async toggleLike(id, visitor, actorAccount = null) {
        return serialize(async()=>{
          const existingReport = await reports.findOne({_id:id,...visibleReport},{projection:{_id:1,accountId:1,title:1}});
          if (!existingReport) return null;
          const filter={reportId:id,visitor};
          const removed=await likes.deleteOne(filter);
          if (!removed.deletedCount) await likes.updateOne(filter,{$setOnInsert:filter},{upsert:true});
          const likeCount=await likes.countDocuments({reportId:id});
          const row=await reports.findOneAndUpdate({_id:id},{$set:{likeCount}},{returnDocument:'after'});
          if (!removed.deletedCount && actorAccount && existingReport.accountId && !existingReport.accountId.equals(actorAccount._id)) {
            try {
              await db.collection('notifications').insertOne({
                accountId: existingReport.accountId,
                type: 'report-like',
                actorName: actorAccount.name || 'Someone',
                reportId: id,
                title: existingReport.title || 'Your report',
                message: `${actorAccount.name || 'Someone'} liked your report "${existingReport.title || 'Civic Issue'}"`,
                read: false,
                createdAt: Date.now()
              });
            } catch (e) {
              console.error('Failed to insert report-like notification:', e);
            }
          }
          const liked = !removed.deletedCount;
          return publicReport(row, liked ? new Set([id]) : new Set());
        });
      },
      async media(id) {
        const photo=await photoAssets.findOne({_id:id});
        if (photo) return photo;
        const file=await bucket.find({_id:id}).next();
        return file && {length:file.length,type:file.metadata.type,open:options=>bucket.openDownloadStream(id,options)};
      },
      async claimRisk() {
        const now = Date.now();
        return reports.findOneAndUpdate({
          ...visibleReport,
          status:{$ne:'resolved'},
          $or:[{'riskAssessment.status':'pending'},{createdAt:{$gte:now-rankingWindow}}],
          'riskAssessment.nextAt':{$not:{$gt:now}},
          'riskAssessment.leaseUntil':{$not:{$gt:now}}
        },{$set:{'riskAssessment.lease':randomUUID(),'riskAssessment.leaseUntil':now+300000}},
        {sort:{'riskAssessment.nextAt':1,createdAt:-1},returnDocument:'after'});
      },
      async riskPhotos(report) {
        const photos=[];
        for (const evidence of report.evidence.filter(file=>['image/jpeg','image/png','image/webp'].includes(file.type)).slice(0,4)) {
          const id=Number(evidence.url.split('/').pop());
          const photo=await photoAssets.findOne({_id:id});
          if (photo) {
            if (cloud && photo.length<=8*1024*1024) photos.push(await cloud.read(photo));
            continue;
          }
          const file=await bucket.find({_id:id,length:{$lte:8*1024*1024}}).next();
          if (!file) continue;
          const chunks=[];
          for await(const chunk of bucket.openDownloadStream(id)) chunks.push(chunk);
          photos.push({type:file.metadata.type,content:Buffer.concat(chunks)});
        }
        return photos;
      },
      async deferRisk(report) {
        await reports.updateOne({_id:report._id,'riskAssessment.lease':report.riskAssessment.lease},{
          $set:{'riskAssessment.nextAt':Date.now()+day},
          $unset:{'riskAssessment.lease':'','riskAssessment.leaseUntil':''}
        });
      },
      async saveRisk(report,result,inputKey) {
        const now = Date.now();
        const $set = result ? {
          risk:result.risk,
          riskLevel:Math.max(0,riskLevels.indexOf(result.risk)),
          riskAssessment:{status:result.status,reason:result.reason,score:result.score ?? null,inputKey,assessedAt:now,nextAt:now+day}
        } : {'riskAssessment.nextAt':now+3600000};
        const update = result ? {$set} : {$set,$unset:{'riskAssessment.lease':'','riskAssessment.leaseUntil':''}};
        const saved=await reports.updateOne({_id:report._id,'riskAssessment.lease':report.riskAssessment.lease},update);
        return Boolean(saved.modifiedCount);
      },
      async save(record,files,assess) {
        const prepared = new Map();
        const used = new Set();
        try {
          if (cloud) {
            for (const file of files) {
              if (file.type.startsWith('image/') && !prepared.has(file.hash)) {
                prepared.set(file.hash,await cloud.upload(file));
              }
            }
          }
          return await serialize(async()=>{
          const candidates=record.coordinates ? await reports.find({
            ...visibleReport,
            category:record.category,'coordinates.lat':{$gte:record.coordinates.lat-.002,$lte:record.coordinates.lat+.002},
            'evidence.hash':{$in:files.map(file=>file.hash)}
          }).sort({_id:-1}).limit(100).toArray() : [];
          const match=candidates.find(candidate=>{
            const lat=(record.coordinates.lat-candidate.coordinates.lat)*111195;
            const lon=(record.coordinates.lon-candidate.coordinates.lon)*111195*Math.cos(record.coordinates.lat*Math.PI/180);
            return Math.hypot(lat,lon)<=150;
          });
          const id=match?._id ?? await allocate('reports');
          const seen=new Set((match?.evidence ?? []).map(file=>file.hash));
          const evidence=[];
          const uploaded=[];
          const storedPhotos=[];
          try {
            for (const file of files) {
              if (seen.has(file.hash)) continue;
              if ((match?.evidence.length ?? 0)+evidence.length>=20) break;
              seen.add(file.hash);
              const mediaId=await allocate('media');
              const photo=prepared.get(file.hash);
              if (photo) {
                await photoAssets.insertOne({_id:mediaId,...photo});
                storedPhotos.push(mediaId);
                used.add(file.hash);
              } else {
                uploaded.push(mediaId);
                await pipeline(Readable.from([file.content]),bucket.openUploadStreamWithId(mediaId,String(mediaId),{metadata:{type:file.type}}));
              }
              evidence.push({type:file.type,url:'/api/media/'+mediaId,hash:file.hash});
            }
            if (match) {
              const update={$inc:{reportCount:1}};
              if (evidence.length) {
                update.$push={evidence:{$each:evidence}};
                if (assess) update.$set={riskAssessment:{status:'pending'}};
              }
              await reports.updateOne({_id:id},update);
            } else {
              await reports.insertOne({_id:id,...record,status:'open',evidence,reportCount:1,likeCount:0,riskLevel:0,
                cityKey:key(record.city),stateKey:key(record.state),verified:Number(record.verification.status==='verified')});
            }
            return {id,merged:Boolean(match)};
          } catch (error) {
            await Promise.allSettled(uploaded.map(id=>bucket.delete(id)));
            await photoAssets.deleteMany({_id:{$in:storedPhotos}}).catch(() => {});
            used.clear();
            throw error;
          }
          });
        } finally {
          if (cloud) await Promise.allSettled([...prepared].filter(([hash])=>!used.has(hash)).map(([,asset])=>cloud.remove(asset)));
        }
      }
    };
  }).catch(error=>{connecting=undefined;throw error;});
  return connecting;
}
