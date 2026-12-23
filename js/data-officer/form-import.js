/* ===== อ่านไฟล์ Excel (.xlsx) เป็นตารางฟอร์ม (24/12) · ใช้กับปุ่ม "อัปโหลดฟอร์ม" ในหน้าจัดการฟอร์มเอกสาร =====
   อ่านในเบราว์เซอร์ ไม่ส่งไฟล์ออกไปไหน · ไม่ใช้ไลบรารีเพิ่ม
   xlOpen(file) → { sheets:[ชื่อแผ่น], read(i) → { w, G, C, n, texts } } · โครงเดียวกับ form.doc ใน forms-users.js
   ช่องมีเพิ่ม: nb = ไม่มีเส้นขอบ · al = ชิด 'l'/'r' · nw = ไม่ตัดบรรทัด (ใน Excel ไม่ได้ตั้งตัดข้อความ) · img = รูป (data URL) */
const XLI_MAX = { rows:200, cols:100, file:20, img:150 };   /* แถว · คอลัมน์ · ขนาดไฟล์ MB · ขนาดรูป KB */
const xliErr = m => Object.assign(new Error(m), { user:1 });
async function xliZip(file){
  const buf = await file.arrayBuffer(), dv = new DataView(buf), u8 = new Uint8Array(buf), dec = new TextDecoder(), F = {};
  let e = u8.length-22; while (e >= 0 && dv.getUint32(e, true)!==0x06054b50) e--; if (e < 0) throw xliErr('อ่านไฟล์ไม่ได้ · ต้องเป็นไฟล์ Excel (.xlsx)');
  for (let i = 0, n = dv.getUint16(e+10, true), p = dv.getUint32(e+16, true); i < n; i++){
    const nl = dv.getUint16(p+28, true), o = dv.getUint32(p+42, true); F[dec.decode(u8.subarray(p+46, p+46+nl))] = { m:dv.getUint16(p+10, true), z:dv.getUint32(p+20, true), o };
    p += 46 + nl + dv.getUint16(p+30, true) + dv.getUint16(p+32, true); }
  const bytes = async name => { const f = F[name]; if (!f) return null; const s = f.o + 30 + dv.getUint16(f.o+26, true) + dv.getUint16(f.o+28, true), d = u8.subarray(s, s+f.z);
    return f.m===0 ? d : new Uint8Array(await new Response(new Blob([d]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()); };
  const xml = async name => { const b = await bytes(name); return b && new DOMParser().parseFromString(dec.decode(b), 'text/xml'); };
  return { bytes, xml };
}
const xliAll = (n, t) => n ? [...n.getElementsByTagNameNS('*', t)] : [], xliOne = (n, t) => xliAll(n, t)[0] || null;
const xliPath = (base, t) => { if (t[0]==='/') return t.slice(1); const a = base.split('/').slice(0, -1); t.split('/').forEach(x=>x==='..' ? a.pop() : x!=='.' && a.push(x)); return a.join('/'); };
const xliRels = async (z, name) => { const a = name.split('/'), r = await z.xml([...a.slice(0, -1), '_rels', a[a.length-1]+'.rels'].join('/')), m = {};
  xliAll(r, 'Relationship').forEach(x=>{ if (x.getAttribute('TargetMode')!=='External') m[x.getAttribute('Id')] = { type:x.getAttribute('Type').split('/').pop(), path:xliPath(name, x.getAttribute('Target')) }; }); return m; };
const xliRef = s => { const m = /^\$?([A-Z]+)\$?(\d+)$/.exec(s); return m && [+m[2]-1, [...m[1]].reduce((a, c)=>a*26 + c.charCodeAt(0)-64, 0)-1]; };
const xliArea = s => { const [a, b] = s.split(':').map(xliRef); return a && { r0:a[0], c0:a[1], r1:(b || a)[0], c1:(b || a)[1] }; };
const xliText = n => xliAll(n, 't').filter(t=>t.parentNode.localName!=='rPh').map(t=>t.textContent).join('');
/* ตัวเลขใน Excel → ข้อความตามรูปแบบช่อง (วันที่ · เวลา · % · ทศนิยม) */
function xliNum(v, id, code){
  const n = +v; if (isNaN(n)) return v; const c = (code || '').replace(/"[^"]*"|\\.|\[[^\]]*\]/g, '').split(';')[0], p2 = x => String(x).padStart(2, '0');
  const hm = (id >= 18 && id <= 21) || (id >= 45 && id <= 47) || id===22 || /h|s/i.test(c), ymdF = (id >= 14 && id <= 17) || id===22 || /[yd]/i.test(c) && !/general/i.test(c);
  if (ymdF || hm){ const mi = Math.round(n*1440), d = new Date(Date.UTC(1899, 11, 30) + mi*60000), t = `${p2(d.getUTCHours())}:${p2(d.getUTCMinutes())}`, y = `${d.getUTCFullYear()}/${p2(d.getUTCMonth()+1)}/${p2(d.getUTCDate())}`; return ymdF ? (hm ? y+' '+t : y) : t; }
  const f = { 1:'0', 2:'0.00', 3:'#,##0', 4:'#,##0.00', 9:'0%', 10:'0.00%' }[id] || c, pc = f.includes('%'), dp = (/\.(0+)/.exec(f) || [,''])[1].length;
  if (!/0/.test(f)) return String(+(pc ? n*100 : n).toFixed(6)); return (pc ? n*100 : n).toLocaleString('en-US', { minimumFractionDigits:dp, maximumFractionDigits:dp, useGrouping:f.includes(',') }) + (pc ? '%' : '');
}
async function xlOpen(file){
  const h = new Uint8Array(await file.slice(0, 2).arrayBuffer()); if (h[0]===0xD0 && h[1]===0xCF) throw xliErr('ไฟล์นี้เป็น .xls รุ่นเก่าหรือตั้งรหัสผ่านไว้ · เปิดใน Excel แล้วบันทึกเป็น .xlsx ก่อน');
  if (file.size > XLI_MAX.file*1048576) throw xliErr(`ไฟล์ใหญ่เกิน ${XLI_MAX.file} MB`);
  const z = await xliZip(file), wb = await z.xml('xl/workbook.xml'); if (!wb) throw xliErr('อ่านไฟล์ไม่ได้ · ต้องเป็นไฟล์ Excel (.xlsx)');
  const rel = await xliRels(z, 'xl/workbook.xml'), RID = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const sheets = xliAll(wb, 'sheet').map((s, i)=>({ i, name:s.getAttribute('name').trim(), hid:!!s.getAttribute('state') && s.getAttribute('state')!=='visible', rel:rel[s.getAttributeNS(RID, 'id') || s.getAttribute('r:id')] })).filter(s=>!s.hid && s.rel && s.rel.type==='worksheet');
  if (!sheets.length) throw xliErr('ไม่พบแผ่นงานในไฟล์นี้');
  const SS = xliAll(await z.xml('xl/sharedStrings.xml'), 'si').map(xliText), st = await z.xml('xl/styles.xml'), kids = t => [...(xliOne(st, t)?.children || [])];
  const fmt = Object.fromEntries(xliAll(st, 'numFmt').map(x=>[x.getAttribute('numFmtId'), x.getAttribute('formatCode')]));
  const fonts = kids('fonts').map(x=>{ const b = xliOne(x, 'b'), c = xliOne(x, 'color'), rgb = c && c.getAttribute('rgb'), ix = c && c.getAttribute('indexed'), hex = rgb ? '#'+rgb.slice(-6) : ix==='10' || ix==='2' ? '#FF0000' : ix==='12' || ix==='4' ? '#0000FF' : ''; return { b:!!b && b.getAttribute('val')!=='0', c:/^#(000000|FFFFFF)$/i.test(hex) ? '' : hex }; });
  const bord = kids('borders').map(x=>['left','right','top','bottom'].some(k=>{ const e = xliOne(x, k), s = e && e.getAttribute('style'); return s && s!=='none'; }));
  const XF = kids('cellXfs').map(x=>({ id:+x.getAttribute('numFmtId'), f:fonts[+x.getAttribute('fontId')] || {}, bd:!!bord[+x.getAttribute('borderId')], al:(xliOne(x, 'alignment')?.getAttribute('horizontal') || ''), wr:/^(1|true)$/.test(xliOne(x, 'alignment')?.getAttribute('wrapText') || '') }));
  const areas = {}; xliAll(wb, 'definedName').forEach(x=>{ if (x.getAttribute('name')==='_xlnm.Print_Area') areas[x.getAttribute('localSheetId')] = x.textContent.split(',')[0].split('!').pop(); });
  async function read(k){
    const S = sheets[k], doc = await z.xml(S.rel.path), cells = {}, hr = new Set(), hc = new Set(), wd = {}; if (!doc) throw xliErr('อ่านแผ่นงานนี้ไม่ได้');
    xliAll(doc, 'col').forEach(c=>{ for (let i = +c.getAttribute('min')-1; i < Math.min(+c.getAttribute('max'), 400); i++){ if (c.getAttribute('hidden')==='1') hc.add(i); if (c.getAttribute('width')) wd[i] = +c.getAttribute('width'); } });
    xliAll(doc, 'row').forEach(r=>{ if (r.getAttribute('hidden')==='1') hr.add(+r.getAttribute('r')-1); });
    let R = -1, Cx = -1; const mark = (r, c) => { if (r > R) R = r; if (c > Cx) Cx = c; };
    for (const c of xliAll(doc, 'c')){ const p = xliRef(c.getAttribute('r') || ''); if (!p) continue; const t = c.getAttribute('t'), x = XF[+c.getAttribute('s') || 0] || { f:{} }, v = xliOne(c, 'v')?.textContent, fx = xliOne(c, 'f');
      let s = t==='s' ? SS[+v] || '' : t==='inlineStr' ? xliText(c) : t==='str' ? v || '' : t==='e' || t==='b' || v==null ? '' : xliNum(v, x.id, fmt[x.id]);
      if (fx && !t && !/[:\/]/.test(s)) s = '';   /* ผลคำนวณจากสูตร = ข้อมูล ไม่ใช่ข้อความของฟอร์ม (เก็บวันที่/เวลาไว้) */
      s = s.replace(/\r/g, '').trim().slice(0, 600); cells[p[0]+','+p[1]] = { t:s, x, num:!t && !!s }; if (s || x.bd) mark(...p); }
    const M = xliAll(doc, 'mergeCell').map(m=>xliArea(m.getAttribute('ref'))).filter(a=>a && (a.r1-a.r0+1)*(a.c1-a.c0+1) <= 1e5); M.forEach(a=>{ if ((cells[a.r0+','+a.c0] || {}).t) mark(a.r1, a.c1); });
    /* เอาทั้งแผ่น (พื้นที่พิมพ์มักตั้งไว้แค่บางส่วน คอลัมน์ท้ายจะหาย) · ใหญ่เกินที่รับได้ค่อยใช้พื้นที่พิมพ์ */
    let A = { r0:0, c0:0, r1:R, c1:Cx }; const pa = areas[S.i] && xliArea(areas[S.i]);
    if (pa && (R >= XLI_MAX.rows || Cx >= XLI_MAX.cols)) A = { r0:pa.r0, c0:pa.c0, r1:Math.min(pa.r1, R), c1:Math.min(pa.c1, Cx) };
    if (R < 0) throw xliErr('แผ่นงานนี้ว่างเปล่า เลือกแผ่นอื่น');
    const rs = [], cs = []; for (let r = A.r0; r <= A.r1; r++) if (!hr.has(r)) rs.push(r); for (let c = A.c0; c <= A.c1; c++) if (!hc.has(c)) cs.push(c);
    if (rs.length > XLI_MAX.rows || cs.length > XLI_MAX.cols) throw xliErr(`แผ่นงานนี้มี ${rs.length} แถว ${cs.length} คอลัมน์ · รับได้ไม่เกิน ${XLI_MAX.rows} แถว ${XLI_MAX.cols} คอลัมน์ · ตั้งพื้นที่พิมพ์ (Print Area) ใน Excel หรือเลือกแผ่นอื่น`);
    if (!rs.length || !cs.length) throw xliErr('แผ่นงานนี้ว่างเปล่า เลือกแผ่นอื่น');
    const own = {}; M.forEach(a=>{ for (let r = a.r0; r <= a.r1; r++) for (let c = a.c0; c <= a.c1; c++) own[r+','+c] = a.r0+','+a.c0; });
    const D = { w:cs.map(c=>Math.max(34, Math.min(600, Math.round((wd[c] || 9)*7 + 5)))), G:[], C:{}, n:0 }, key = {}, texts = [];
    rs.forEach(r=>D.G.push(cs.map(c=>{ const o = own[r+','+c] || r+','+c; if (key[o]) return key[o]; const k = key[o] = 'c'+(D.n++), e = cells[o] || { t:'', x:{ f:{} } }, x = e.x, q = D.C[k] = { t:e.t }; if (e.t) texts.push(e.t);
      if (x.f.b) q.b = 1; if (x.f.c) q.c = x.f.c; if (!x.bd) q.nb = 1; const al = x.al==='left' ? 'l' : x.al==='right' ? 'r' : !x.al && !x.bd && !e.num ? 'l' : ''; if (al) q.al = al; if (e.t && !x.wr && !e.t.includes('\n') && (e.t.length < 14 || al==='r' || !(cells[r+','+(c+1)] || {}).t)) q.nw = 1; return k; })));
    if (Object.values(D.C).every(q=>q.nb)) Object.values(D.C).forEach(q=>{ delete q.nb; if (q.al==='l') delete q.al; });   /* ในไฟล์ไม่ได้ตีเส้นเลย = ใช้เส้นตารางปกติ */
    /* รูปในแผ่นงาน (เช่น โลโก้) → ใส่ในช่องที่มุมซ้ายบนของรูปวางอยู่ */
    const SR = await xliRels(z, S.rel.path), dr = Object.values(SR).find(x=>x.type==='drawing');
    if (dr){ const DR = await xliRels(z, dr.path); for (const a of xliAll(await z.xml(dr.path), 'pic')){ const fr = xliOne(a.parentNode, 'from'), bl = xliOne(a, 'blip'), rl = bl && DR[bl.getAttributeNS(RID, 'embed')]; if (!fr || !rl) continue;
      const ty = { png:'image/png', jpg:'image/jpeg', jpeg:'image/jpeg', gif:'image/gif' }[rl.path.split('.').pop().toLowerCase()], b = ty && await z.bytes(rl.path); if (!b || b.length > XLI_MAX.img*1024) continue;
      const r = +xliOne(fr, 'row').textContent, c = +xliOne(fr, 'col').textContent, q = D.C[key[own[r+','+c] || r+','+c]]; if (!q || q.img) continue; let s = ''; b.forEach(x=>{ s += String.fromCharCode(x); }); q.img = `data:${ty};base64,${btoa(s)}`; } }
    return { ...D, texts };
  }
  return { sheets:sheets.map(s=>s.name), read };
}
