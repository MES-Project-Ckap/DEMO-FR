/* =====================================================================
   เครื่องมือสร้างไฟล์ Excel (.xlsx) · ฟอร์ม WIP 1 อยู่ใน report.js · เอกสาร QC อยู่ใน qc.js · ค่าตัวเลขเป็นตัวเลขจริงพร้อมรูปแบบตามไฟล์ต้นฉบับ
   ===================================================================== */
const CRC_T = (()=>{ const t = new Uint32Array(256); for (let n=0;n<256;n++){ let c=n; for (let k=0;k<8;k++) c = c&1 ? 0xEDB88320^(c>>>1) : c>>>1; t[n]=c>>>0; } return t; })();
function crc32(u){ let c = 0xFFFFFFFF; for (let i=0;i<u.length;i++) c = CRC_T[(c^u[i])&255]^(c>>>8); return (c^0xFFFFFFFF)>>>0; }
/* zip แบบไม่บีบอัด (store) เพียงพอสำหรับไฟล์ xlsx */
function zipStore(files){
  const enc = new TextEncoder(), parts = [], cen = []; let off = 0;
  for (const [name, data] of files){
    const nb = enc.encode(name), d = typeof data==='string' ? enc.encode(data) : data, crc = crc32(d);
    const lh = new DataView(new ArrayBuffer(30));
    lh.setUint32(0,0x04034b50,true); lh.setUint16(4,20,true); lh.setUint16(6,0x0800,true); lh.setUint16(8,0,true);
    lh.setUint16(10,0,true); lh.setUint16(12,0x21,true); lh.setUint32(14,crc,true); lh.setUint32(18,d.length,true); lh.setUint32(22,d.length,true);
    lh.setUint16(26,nb.length,true); lh.setUint16(28,0,true);
    parts.push(new Uint8Array(lh.buffer), nb, d);
    const ch = new DataView(new ArrayBuffer(46));
    ch.setUint32(0,0x02014b50,true); ch.setUint16(4,20,true); ch.setUint16(6,20,true); ch.setUint16(8,0x0800,true); ch.setUint16(10,0,true);
    ch.setUint16(12,0,true); ch.setUint16(14,0x21,true); ch.setUint32(16,crc,true); ch.setUint32(20,d.length,true); ch.setUint32(24,d.length,true);
    ch.setUint16(28,nb.length,true); ch.setUint32(42,off,true);
    cen.push(new Uint8Array(ch.buffer), nb);
    off += 30 + nb.length + d.length;
  }
  const csize = cen.reduce((a,b)=>a+b.length,0), end = new DataView(new ArrayBuffer(22));
  end.setUint32(0,0x06054b50,true); end.setUint16(8,files.length,true); end.setUint16(10,files.length,true);
  end.setUint32(12,csize,true); end.setUint32(16,off,true);
  return new Blob([...parts, ...cen, new Uint8Array(end.buffer)], { type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}
const xmlEsc = s => String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const colName = i => { let s=''; i++; while (i){ const m=(i-1)%26; s=String.fromCharCode(65+m)+s; i=Math.floor((i-1)/26); } return s; };
function argb(css){
  const m = css && css.match(/rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?/); if (!m) return '';
  if (m[4]!==undefined && +m[4]===0) return '';
  return 'FF' + [m[1],m[2],m[3]].map(x=>(+x).toString(16).padStart(2,'0')).join('').toUpperCase();
}
function logoPng(){
  return new Promise(res=>{
    const im = new Image();
    im.onload = ()=>{ const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight;
      c.getContext('2d').drawImage(im,0,0); c.toBlob(b=> b ? b.arrayBuffer().then(a=>res({ data:new Uint8Array(a), w:im.naturalWidth, h:im.naturalHeight })) : res(null), 'image/png'); };
    im.onerror = ()=>res(null); im.src = XL_LOGO;
  });
}
