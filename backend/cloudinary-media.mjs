import { randomUUID } from 'node:crypto';
export function cloudinaryStorage(value = process.env.CLOUDINARY_URL) {
  if (!value) return null;
  const config = new URL(value);
  if (config.protocol !== 'cloudinary:' || !/^[a-z\d_-]+$/i.test(config.hostname) || !config.username || !config.password) throw new Error('Invalid Cloudinary configuration.');
  const auth = 'Basic ' + Buffer.from(decodeURIComponent(config.username) + ':' + decodeURIComponent(config.password)).toString('base64');
  const endpoint = 'https://api.cloudinary.com/v1_1/' + config.hostname + '/image/';
  const folder = 'EBFK-PUBLIC';
  async function send(action,body) {
    const response = await fetch(endpoint + action,{method:'POST',headers:{Authorization:auth},body,signal:AbortSignal.timeout(20000)});
    if (!response.ok) throw new Error('Cloudinary media request failed.');
    return response.json();
  }
  function validateUrl(value) {
    const url = new URL(value);
    if (url.origin !== 'https://res.cloudinary.com' || !url.pathname.startsWith('/'+config.hostname+'/image/upload/')) throw new Error('Unexpected Cloudinary delivery URL.');
    return url.href;
  }
  return {
    async upload(file) {
      const publicId=folder+'/'+randomUUID();
      const body=new FormData();
      body.set('file',new Blob([file.content],{type:file.type}),'report-photo');
      body.set('public_id',publicId);
      body.set('asset_folder',folder);
      body.set('overwrite','false');
      const asset=await send('upload',body);
      try {
        if (asset.public_id!==publicId) throw new Error('Unexpected Cloudinary asset identifier.');
        return {url:validateUrl(asset.secure_url),publicId,length:file.content.length,type:file.type};
      } catch (error) {
        await send('destroy',new URLSearchParams({public_id:publicId})).catch(()=>{});
        throw error;
      }
    },
    async remove(asset) {
      await send('destroy',new URLSearchParams({public_id:asset.publicId}));
    },
    async read(asset) {
      const response=await fetch(validateUrl(asset.url),{redirect:'error',signal:AbortSignal.timeout(12000)});
      if (!response.ok) throw new Error('Stored photo unavailable.');
      const chunks=[];
      let count=0;
      for await (const chunk of response.body) {
        count+=chunk.length;
        if (count>8*1024*1024) throw new Error('Photo exceeds analysis limit.');
        chunks.push(chunk);
      }
      return {type:asset.type,content:Buffer.concat(chunks)};
    }
  };
}
