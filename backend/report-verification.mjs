const radius = 6371000;
const radians = value => value * Math.PI / 180;
function valid(lat, lon) {
  return Number.isFinite(lat) && Number.isFinite(lon) &&
    Math.abs(lat) <= 90 && Math.abs(lon) <= 180 &&
    !(lat === 0 && lon === 0);
}

function tiffGpsFromPointer(data, u16, u32, i32, tags, pointer) {
  const ptrType = u16(pointer + 2);
  const ptrCount = u32(pointer + 4);
  if ((ptrType !== 4 && ptrType !== 3) || ptrCount !== 1) return null;
  const gpsOffset = ptrType === 3 ? u16(pointer + 8) : u32(pointer + 8);
  const gps = tags(gpsOffset);

  function readAscii(tagEntry) {
    const type = u16(tagEntry + 2);
    const count = u32(tagEntry + 4);
    if (type !== 2 || count < 1 || count > 64) return '';
    const start = count <= 4 ? tagEntry + 8 : u32(tagEntry + 8);
    if (start + count > data.length) return '';
    return data.toString('ascii', start, start + count).replace(/\0/g, '').trim().toUpperCase();
  }

  function readRational(pos, signed) {
    if (pos + 8 > data.length) return NaN;
    const num = signed ? i32(pos) : u32(pos);
    const den = signed ? i32(pos + 4) : u32(pos + 4);
    if (den === 0) return num === 0 ? 0 : NaN;
    return num / den;
  }

  function degrees(refTag, valueTag, positive, negative) {
    const ref = gps.get(refTag);
    const value = gps.get(valueTag);
    if (!ref || !value) return NaN;
    const direction = readAscii(ref).charAt(0);
    if (direction !== positive && direction !== negative) return NaN;
    const valType = u16(value + 2);
    const valCount = u32(value + 4);
    if ((valType !== 5 && valType !== 10) || valCount !== 3) return NaN;
    const signed = valType === 10;
    const offset = u32(value + 8);
    const parts = [0, 8, 16].map(delta => readRational(offset + delta, signed));
    if (parts.some(part => !Number.isFinite(part)) || Math.abs(parts[1]) >= 60 || Math.abs(parts[2]) >= 60) return NaN;
    return (Math.abs(parts[0]) + Math.abs(parts[1]) / 60 + Math.abs(parts[2]) / 3600) * (direction === negative ? -1 : 1);
  }

  const lat = degrees(1, 2, 'N', 'S');
  const lon = degrees(3, 4, 'E', 'W');
  return valid(lat, lon) ? { lat, lon } : null;
}

function tiffGps(data) {
  try {
    if (data.length < 8) return null;
    const le = data.toString('ascii', 0, 2) === 'II';
    if (!le && data.toString('ascii', 0, 2) !== 'MM') return null;
    const u16 = offset => le ? data.readUInt16LE(offset) : data.readUInt16BE(offset);
    const u32 = offset => le ? data.readUInt32LE(offset) : data.readUInt32BE(offset);
    const i32 = offset => le ? data.readInt32LE(offset) : data.readInt32BE(offset);
    if (u16(2) !== 42) return null;
    function tags(offset) {
      if (offset + 2 > data.length) throw new Error('Invalid IFD');
      const count = u16(offset);
      if (offset + 2 + count * 12 > data.length) throw new Error('Invalid IFD');
      const result = new Map();
      for (let i = 0; i < count; i++) {
        const entry = offset + 2 + i * 12;
        result.set(u16(entry), entry);
      }
      return result;
    }

    let ifdOffset = u32(4);
    for (let hop = 0; hop < 3 && ifdOffset >= 8 && ifdOffset + 2 <= data.length; hop++) {
      const ifd = tags(ifdOffset);
      const pointer = ifd.get(0x8825);
      if (pointer) {
        const coords = tiffGpsFromPointer(data, u16, u32, i32, tags, pointer);
        if (coords) return coords;
      }
      const nextPtrPos = ifdOffset + 2 + ifd.size * 12;
      ifdOffset = nextPtrPos + 4 <= data.length ? u32(nextPtrPos) : 0;
    }
  } catch {
    // Missing or truncated EXIF does not prevent posting.
  }
  return null;
}

function parseXmpCoord(raw, positive, negative) {
  const match = String(raw || '').trim().match(/^([+-]?\d+(?:\.\d+)?)(?:,(\d+(?:\.\d+)?))?(?:,(\d+(?:\.\d+)?))?\s*([NSEW])?$/i);
  if (!match) return NaN;
  const deg = Number(match[1]);
  const min = match[2] ? Number(match[2]) : 0;
  const sec = match[3] ? Number(match[3]) : 0;
  const dir = (match[4] || '').toUpperCase();
  if (!Number.isFinite(deg) || !Number.isFinite(min) || !Number.isFinite(sec)) return NaN;
  let val = Math.abs(deg) + min / 60 + sec / 3600;
  if (dir === negative || (!dir && deg < 0)) val = -val;
  else if (dir && dir !== positive) return NaN;
  return val;
}

function xmpGps(xml) {
  const latRaw = xml.match(/(?:exif:GPSLatitude|GPSLatitude)[=\s>]+["']?([^"'<]+)["']?/i)?.[1];
  const lonRaw = xml.match(/(?:exif:GPSLongitude|GPSLongitude)[=\s>]+["']?([^"'<]+)["']?/i)?.[1];
  if (!latRaw || !lonRaw) return null;
  const lat = parseXmpCoord(latRaw, 'N', 'S');
  const lon = parseXmpCoord(lonRaw, 'E', 'W');
  return valid(lat, lon) ? { lat, lon } : null;
}

export function attachmentGps({ type, content }) {
  if ((type === 'image/jpeg' || type === 'image/jpg') && content.length >= 4 && content.readUInt16BE(0) === 0xffd8) {
    let offset = 2;
    while (offset + 2 <= content.length) {
      while (offset < content.length && content[offset] === 0xff) offset++;
      if (offset >= content.length) break;
      const marker = content[offset];
      offset++;
      if (marker === 0xda || marker === 0xd9) break;
      if (marker === 0x00 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) continue;
      if (offset + 2 > content.length) break;
      const size = content.readUInt16BE(offset);
      if (size < 2 || offset + size > content.length) break;
      if (marker === 0xe1 && size >= 8) {
        if (content.toString('ascii', offset + 2, offset + 8) === 'Exif\0\0') {
          const gps = tiffGps(content.subarray(offset + 8, offset + size));
          if (gps) return gps;
        } else if (content.toString('ascii', offset + 2, offset + 31) === 'http://ns.adobe.com/xap/1.0/\0') {
          const xml = content.toString('utf8', offset + 31, offset + size);
          const gps = xmpGps(xml);
          if (gps) return gps;
        }
      }
      offset += size;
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
