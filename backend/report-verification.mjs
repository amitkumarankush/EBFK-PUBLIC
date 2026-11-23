const radius = 6371000;
const radians = value => value * Math.PI / 180;
function valid(lat, lon) {
  return Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180;
}

function tiffGps(data) {
  try {
    const le = data.toString('ascii',0,2) === 'II';
    if (!le && data.toString('ascii',0,2) !== 'MM') return;
    const u16 = offset => le ? data.readUInt16LE(offset) : data.readUInt16BE(offset);
    const u32 = offset => le ? data.readUInt32LE(offset) : data.readUInt32BE(offset);
    if (u16(2) !== 42) return;
    function tags(offset) {
      const count = u16(offset);
      if (offset + 2 + count * 12 > data.length) throw new Error('Invalid IFD');
      const result = new Map();
      for (let i = 0; i < count; i++) {
        const entry = offset + 2 + i * 12;
        result.set(u16(entry), entry);
      }
      return result;
    }
    const pointer = tags(u32(4)).get(0x8825);
    if (!pointer || u16(pointer+2) !== 4 || u32(pointer+4) !== 1) return;
    const gps = tags(u32(pointer+8));
    function degrees(refTag, valueTag, positive, negative) {
      const ref = gps.get(refTag);
      const value = gps.get(valueTag);
      if (!ref || !value || u16(ref+2) !== 2 || u32(ref+4) !== 2 || u16(value+2) !== 5 || u32(value+4) !== 3) return NaN;
      const direction = String.fromCharCode(data[ref+8]);
      if (direction !== positive && direction !== negative) return NaN;
      const offset = u32(value+8);
      const parts = [0,8,16].map(delta => u32(offset+delta) / u32(offset+delta+4));
      if (parts.some(part => !Number.isFinite(part)) || parts[1] >= 60 || parts[2] >= 60) return NaN;
      return (parts[0] + parts[1]/60 + parts[2]/3600) * (direction === negative ? -1 : 1);
    }
    const lat = degrees(1,2,'N','S'), lon = degrees(3,4,'E','W');
    if (valid(lat,lon)) return {lat,lon};
  } catch {
    // Missing or truncated EXIF does not prevent posting.
  }
}

export function attachmentGps({type,content}) {
  if (type === 'image/jpeg' && content.length >= 4 && content.readUInt16BE(0) === 0xffd8) {
    for (let offset=2; offset+4<=content.length && content[offset]===255;) {
      const marker=content[offset+1];
      if (marker===0xda || marker===0xd9) break;
      const size=content.readUInt16BE(offset+2);
      if (size<2 || offset+2+size>content.length) break;
      if (marker===0xe1 && content.toString('ascii',offset+4,offset+10)==='Exif\0\0') {
        const gps=tiffGps(content.subarray(offset+10,offset+2+size));
        if (gps) return gps;
      }
      offset+=size+2;
    }
  }
  if (type==='video/mp4' || type==='video/quicktime') {
    const tag = Buffer.from([0xa9,0x78,0x79,0x7a]);
    for(let pos=content.indexOf(tag,4);pos>=4;pos=content.indexOf(tag,pos+4)) {
      const size=content.readUInt32BE(pos-4);
      if(size<12 || size>128 || pos-4+size>content.length) continue;
      const match=content.toString('latin1',pos+4,pos-4+size).match(/([+-]\d{2}(?:\.\d+)?)([+-]\d{3}(?:\.\d+)?)(?:[+-]\d+(?:\.\d+)?)?\//);
      if(match && valid(Number(match[1]),Number(match[2]))) return {lat:Number(match[1]),lon:Number(match[2])};
    }
  }
}

export function verifyReportLocation(coordinates, files) {
  if (!coordinates) return {status:'unverified',reason:'report-location-missing'};
  const points=files.map(attachmentGps).filter(Boolean);
  if (!points.length) return {status:'unverified',reason:'media-location-missing'};
  const distances=points.map(point=>{
    const a=Math.sin(radians(point.lat-coordinates.lat)/2)**2
      +Math.cos(radians(coordinates.lat))*Math.cos(radians(point.lat))*Math.sin(radians(point.lon-coordinates.lon)/2)**2;
    return 2*radius*Math.asin(Math.sqrt(Math.min(1,a)));
  });
  return distances.every(distance=>distance<=150)
    ? {status:'verified',reason:'gps-match'}
    : {status:'unverified',reason:'gps-mismatch'};
}
