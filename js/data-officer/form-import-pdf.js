/* ===== อ่านไฟล์ PDF เป็นตารางฟอร์ม (24/12) · ใช้กับปุ่ม "อัปโหลดฟอร์ม" ในหน้าจัดการฟอร์มเอกสาร =====
   อ่านในเบราว์เซอร์ ไม่ส่งไฟล์ออกไปไหน · ไม่ใช้ไลบรารีเพิ่ม · ใช้ XLI_MAX / xliErr จาก form-import.js
   pdfOpen(file) → { sheets:['หน้า 1', …], read(i) → { w, G, C, n, texts, scan? } } · หน้าตาเดียวกับ xlOpen
   หลักการ: อ่านตัวหนังสือกับเส้นจากหน้า PDF → เส้นแนวตั้ง/แนวนอนกลายเป็นคอลัมน์/แถว → ใส่ตัวหนังสือลงช่อง
   หน้าที่เป็นภาพสแกน (ไม่มีตัวหนังสือ) = เก็บเป็นรูปทั้งหน้า (scan:1) */
const pdfName = v => v && v.n !== undefined ? v.n : '';
/* ---------- ตัวแยกคำของ PDF: ชื่อ = {n} · อ้างอิง = {ref} · ข้อความ = {s} · คำสั่ง = {op} · dict = Map ---------- */
function pdfLex(s, p = 0){
  const WS = '\0\t\n\f\r ', DL = '()<>[]{}/%';
  const skip = () => { for (;;){ while (p < s.length && WS.includes(s[p])) p++; if (s[p]!=='%') return; while (p < s.length && s[p]!=='\n' && s[p]!=='\r') p++; } };
  const word = () => { const a = p; while (p < s.length && !WS.includes(s[p]) && !DL.includes(s[p])) p++; return s.slice(a, p); };
  const str = () => { let o = '', d = 1; p++; while (p < s.length){ const c = s[p++]; if (c==='(') d++; else if (c===')' && !--d) break;
      if (c!=='\\'){ o += c; continue; } const e = s[p++], m = { n:'\n', r:'\r', t:'\t', b:'\b', f:'\f' }[e];
      if (m) o += m; else if (e >= '0' && e <= '7'){ let q = e; while (q.length < 3 && s[p] >= '0' && s[p] <= '7') q += s[p++]; o += String.fromCharCode(parseInt(q, 8) & 255); } else if (e==='\r'){ if (s[p]==='\n') p++; } else if (e!=='\n') o += e; }
    return { s:o }; };
  const next = raw => { skip(); if (p >= s.length) return null; const c = s[p];
    if (c==='/'){ p++; return { n:word().replace(/#([0-9a-f]{2})/gi, (_, h)=>String.fromCharCode(parseInt(h, 16))) }; }
    if (c==='(') return str();
    if (c==='<' && s[p+1]==='<'){ p += 2; const m = new Map(); for (;;){ skip(); if (p >= s.length) return m; if (s[p]==='>'){ p += 2; return m; } const k = next(), v = next(); if (!k || v===null) return m; m.set(pdfName(k), v); } }
    if (c==='<'){ const e = s.indexOf('>', p); let h = s.slice(p+1, e < 0 ? s.length : e).replace(/[^0-9a-f]/gi, ''); p = e < 0 ? s.length : e+1; if (h.length % 2) h += '0'; return { s:h.replace(/../g, x=>String.fromCharCode(parseInt(x, 16))) }; }
    if (c==='['){ p++; const a = []; for (;;){ skip(); if (p >= s.length) return a; if (s[p]===']'){ p++; return a; } const v = next(); if (v===null) return a; a.push(v); } }
    if (DL.includes(c)){ p++; return { op:c }; }
    const w = word(); if (!/^[+-]?\d*\.?\d*(-\d*)?$/.test(w) || !/\d/.test(w)) return w==='true' ? true : w==='false' ? false : { op:w };
    if (!raw && /^\d+$/.test(w)){ const r = /^[\0\t\n\f\r ]+\d+[\0\t\n\f\r ]+R(?![A-Za-z0-9])/.exec(s.slice(p, p+24)); if (r){ p += r[0].length; return { ref:+w }; } }
    return parseFloat(w) || 0; };
  return { next, skip, pos:() => p, seek:x => { p = x; } };
}
async function pdfFlate(u8){   /* อ่านเท่าที่ได้ แม้ท้ายข้อมูลมีส่วนเกิน */
  const rd = new Blob([u8]).stream().pipeThrough(new DecompressionStream('deflate')).getReader(), a = []; let n = 0;
  try { for (;;){ const { done, value } = await rd.read(); if (done) break; a.push(value); n += value.length; if (n > 1.5e8) break; } } catch(e){ if (!n) throw e; }
  const o = new Uint8Array(n); let p = 0; a.forEach(x=>{ o.set(x, p); p += x.length; }); return o;
}
const pdfStr = u8 => { let s = ''; for (let i = 0; i < u8.length; i += 32768) s += String.fromCharCode.apply(null, u8.subarray(i, i+32768)); return s; };
/* ---------- เปิดไฟล์: หาวัตถุทั้งหมด → รายการหน้า ---------- */
async function pdfOpen(file){
  if (file.size > XLI_MAX.file*1048576) throw xliErr(`ไฟล์ใหญ่เกิน ${XLI_MAX.file} MB`);
  const u8 = new Uint8Array(await file.arrayBuffer()), s = pdfStr(u8), O = new Map(), bad = () => xliErr('อ่านไฟล์ไม่ได้ · ไฟล์ PDF อาจเสีย ลองบันทึกเป็น PDF ใหม่อีกครั้ง');
  const at = new Map(), re = /(\d+)[\0\t\n\f\r ]+\d+[\0\t\n\f\r ]+obj(?![a-z])/g; for (let m; (m = re.exec(s));) at.set(+m[1], m.index + m[0].length);
  const load = p => { const L = pdfLex(s, p), v = L.next(); if (!(v instanceof Map)) return v; L.skip(); let q = L.pos(); if (s.substr(q, 6)!=='stream') return v; q += 6; if (s[q]==='\r') q++; if (s[q]==='\n') q++; v.at = q; return v; };
  const get = v => { for (let i = 0; v && v.ref !== undefined && i < 20; i++){ if (!O.has(v.ref)) O.set(v.ref, at.has(v.ref) ? load(at.get(v.ref)) : null); v = O.get(v.ref); } return v; };
  const D = (d, k) => d instanceof Map ? get(d.get(k)) : undefined, filt = d => { const f = D(d, 'Filter'); return (Array.isArray(f) ? f.map(get) : f ? [f] : []).map(pdfName); };
  const raw = d => { let n = D(d, 'Length'); if (!(n >= 0) || !/^\s*endstream/.test(s.substr(d.at+n, 14))){ const e = s.indexOf('endstream', d.at); n = (e < 0 ? s.length : e) - d.at; } return u8.subarray(d.at, d.at+n); };
  const data = async d => { let b = d.bin || raw(d); if (d.at===undefined && !d.bin) return new Uint8Array(0); for (const f of filt(d)){ if (f==='FlateDecode' || f==='Fl') b = await pdfFlate(b); else throw xliErr('PDF นี้บีบอัดแบบที่ระบบยังอ่านไม่ได้ · ลองบันทึกเป็น PDF ใหม่จาก Excel หรือ Word'); } return b; };
  if (/\/Encrypt[\0\t\n\f\r ]*(\d+[\0\t\n\f\r ]+\d+[\0\t\n\f\r ]+R|<<)/.test(s)) throw xliErr('PDF นี้ตั้งรหัสผ่านหรือล็อกไว้ · บันทึกเป็นไฟล์ที่ไม่ล็อกก่อน');
  /* วัตถุที่ซ่อนอยู่ใน ObjStm */
  for (const [id, p] of [...at].sort((a, b)=>a[1]-b[1])){ if (!/\/ObjStm/.test(s.substr(p, 400).split('stream')[0])) continue; const d = get({ ref:id }); if (pdfName(D(d, 'Type'))!=='ObjStm') continue;
    const t = pdfStr(await data(d)), L = pdfLex(t), n = D(d, 'N'), first = D(d, 'First'), ix = []; for (let i = 0; i < n; i++) ix.push([L.next(1), L.next(1)]);
    ix.forEach(([k, o])=>{ if (!(at.get(k) > p)) O.set(k, pdfLex(t, first+o).next()); }); }
  const pages = [], seen = new Set(); let root = null;
  for (const id of new Set([...at.keys(), ...O.keys()])){ const d = get({ ref:id }); if (d instanceof Map && pdfName(D(d, 'Type'))==='Catalog' && D(d, 'Pages')) root = d; }
  const walk = (d, inh) => { if (!(d instanceof Map) || seen.has(d) || pages.length >= 300) return; seen.add(d); const h = { ...inh }; ['MediaBox','CropBox','Resources','Rotate'].forEach(k=>{ const v = D(d, k); if (v !== undefined && v !== null) h[k] = v; });
    const kids = D(d, 'Kids'); if (Array.isArray(kids)) kids.forEach(k=>walk(get(k), h)); else pages.push({ d, ...h }); };
  if (root) walk(D(root, 'Pages'), {}); if (!pages.length) throw bad();
  const X = { get, D, data, raw, filt, fonts:new Map() };
  return { pdf:1, sheets:pages.map((_, i)=>'หน้า '+(i+1)), read:async i => pdfTable(await pdfDraw(X, pages[i]), X) };
}
/* ---------- ฟอนต์: รหัสตัวอักษร → ข้อความ + ความกว้าง ---------- */
const PDF_WIN = '€\0‚ƒ„…†‡ˆ‰Š‹Œ\0Ž\0\0‘’“”•–—˜™š›œ\0žŸ', PDF_GL = { space:' ', hyphen:'-', minus:'-', period:'.', comma:',', colon:':', semicolon:';', slash:'/', parenleft:'(', parenright:')', percent:'%', plus:'+', equal:'=', underscore:'_', numbersign:'#', ampersand:'&', asterisk:'*', at:'@', quotesingle:"'", quotedbl:'"', less:'<', greater:'>', degree:'°', mu:'µ', bullet:'•', endash:'–', emdash:'—', zero:'0', one:'1', two:'2', three:'3', four:'4', five:'5', six:'6', seven:'7', eight:'8', nine:'9' };
async function pdfFont(X, f){
  if (X.fonts.has(f)) return X.fonts.get(f); const { get, D } = X, sub = pdfName(D(f, 'Subtype')), two = sub==='Type0', de = two ? get((D(f, 'DescendantFonts') || [])[0]) : f, W = new Map(), U = new Map();
  const uni = x => { let o = ''; for (let i = 0; i+1 < x.length; i += 2) o += String.fromCharCode(x.charCodeAt(i)*256 + x.charCodeAt(i+1)); return o; }, num = x => [...x].reduce((a, c)=>a*256 + c.charCodeAt(0), 0);
  if (two){ const w = (D(de, 'W') || []).map(get); for (let i = 0; i < w.length;){ if (Array.isArray(w[i+1])){ w[i+1].forEach((v, k)=>W.set(w[i]+k, get(v))); i += 2; } else { for (let c = w[i]; c <= w[i+1] && c-w[i] < 65536; c++) W.set(c, w[i+2]); i += 3; } } }
  else { const a = D(f, 'FirstChar') || 0; (D(f, 'Widths') || []).forEach((v, k)=>W.set(a+k, get(v))); }
  const tu = D(f, 'ToUnicode'); if (tu instanceof Map){ const L = pdfLex(pdfStr(await X.data(tu))); let mode = '', a = [];
    for (let t; (t = L.next(1))!==null;){ if (t.op){ if (/^begin(bfchar|bfrange)$/.test(t.op)){ mode = t.op.slice(5); a = []; } else if (/^end/.test(t.op)) mode = ''; continue; } if (!mode) continue; a.push(t);
      if (mode==='bfchar' && a.length===2){ if (a[1].s !== undefined) U.set(num(a[0].s), uni(a[1].s)); a = []; }
      if (mode==='bfrange' && a.length===3){ const lo = num(a[0].s), hi = Math.min(num(a[1].s), lo+65535); for (let c = lo; c <= hi; c++){ if (Array.isArray(a[2])){ if (a[2][c-lo]) U.set(c, uni(a[2][c-lo].s)); } else { const b = uni(a[2].s); U.set(c, b.slice(0, -1) + String.fromCharCode(b.charCodeAt(b.length-1) + c-lo)); } } a = []; } } }
  if (!two){ const en = D(f, 'Encoding'); let c = 0; ((en instanceof Map && D(en, 'Differences')) || []).map(get).forEach(v=>{ if (typeof v==='number') c = v; else { const n = pdfName(v), u = /^uni([0-9A-F]{4})/.exec(n); const t = u ? String.fromCharCode(parseInt(u[1], 16)) : n.length===1 ? n : PDF_GL[n]; if (t && !U.has(c)) U.set(c, t); c++; } }); }
  const fm = sub==='Type3' ? (D(f, 'FontMatrix') || [.001])[0] : .001, nm = pdfName(D(f, 'BaseFont')) + pdfName(D(D(de, 'FontDescriptor'), 'FontName')), dw = two ? (D(de, 'DW') ?? 1000) : (D(D(f, 'FontDescriptor'), 'MissingWidth') ?? 500);
  const plain = c => two || sub==='Type3' ? '\uFFFD' : c >= 128 && c < 160 ? PDF_WIN[c-128] : String.fromCharCode(c);
  const F = { two, bold:/bold|black|heavy|,b/i.test(nm), w:c => (W.has(c) ? W.get(c) : dw)*fm, u:c => U.has(c) ? U.get(c) : plain(c) }; X.fonts.set(f, F); return F;
}
/* ---------- วาดหน้า: เก็บเฉพาะตัวหนังสือ เส้น และรูปใหญ่สุด ---------- */
const pdfMul = (a, b) => [a[0]*b[0]+a[1]*b[2], a[0]*b[1]+a[1]*b[3], a[2]*b[0]+a[3]*b[2], a[2]*b[1]+a[3]*b[3], a[4]*b[0]+a[5]*b[2]+b[4], a[4]*b[1]+a[5]*b[3]+b[5]];
async function pdfDraw(X, pg){
  const { get, D } = X, b = (pg.CropBox || pg.MediaBox || [0, 0, 612, 792]).map(get), x0 = Math.min(b[0], b[2]), y0 = Math.min(b[1], b[3]), W0 = Math.abs(b[2]-b[0]), H0 = Math.abs(b[3]-b[1]), rot = (((pg.Rotate || 0) % 360) + 360) % 360;
  /* พิกัดใหม่: มุมซ้ายบน = 0,0 แกน y ลงล่าง */
  const base = rot===90 ? [0, 1, 1, 0, -y0, -x0] : rot===180 ? [-1, 0, 0, 1, x0+W0, -y0] : rot===270 ? [0, -1, -1, 0, y0+H0, x0+W0] : [1, 0, 0, -1, -x0, y0+H0];
  const R = { W:rot % 180 ? H0 : W0, H:rot % 180 ? W0 : H0, runs:[], hs:[], vs:[], img:null }; let ops = 0;
  const seg = (a, c) => { const dx = Math.abs(a[0]-c[0]), dy = Math.abs(a[1]-c[1]); if (dy < .8 && dx > 2) R.hs.push([(a[1]+c[1])/2, Math.min(a[0], c[0]), Math.max(a[0], c[0])]); else if (dx < .8 && dy > 2) R.vs.push([(a[0]+c[0])/2, Math.min(a[1], c[1]), Math.max(a[1], c[1])]); };
  const hex = a => '#' + a.map(v=>Math.round(Math.max(0, Math.min(1, v))*255).toString(16).padStart(2, '0')).join(''), clr = a => a.length===1 ? hex([a[0], a[0], a[0]]) : a.length===3 ? hex(a) : a.length===4 ? hex([0, 1, 2].map(i=>(1-a[i])*(1-a[3]))) : null;
  const run = async (src, res, m0, depth, g0) => {
    const L = pdfLex(src), st = []; let g = { m:m0, f:null, fs:1, tc:0, tw:0, tz:1, tl:0, ts:0, c:'#000000', tr:0, ...g0 }, tm = [1, 0, 0, 1, 0, 0], tl = tm, a = [], P = [], cur = null, sub = null;
    g.m = m0; const pt = (x, y) => [x*g.m[0]+y*g.m[2]+g.m[4], x*g.m[1]+y*g.m[3]+g.m[5]];
    const show = z => { const F = g.f; if (!F) return; const s = z.s; for (let i = 0; i < s.length; i += F.two ? 2 : 1){ const c = F.two ? s.charCodeAt(i)*256 + (s.charCodeAt(i+1) || 0) : s.charCodeAt(i), w = F.w(c)*g.fs, m = pdfMul([g.tz, 0, 0, 1, 0, g.ts], pdfMul(tm, g.m)), k = Math.hypot(m[0], m[1]) || 1, u = [m[0]/k, m[1]/k];
        if (g.tr!==3 && g.tr!==7) R.runs.push({ t:F.u(c), x:m[4], y:m[5], w:w*k, s:Math.hypot(m[2], m[3])*Math.abs(g.fs), u, c:g.c, b:F.bold || g.tr===2 });
        tm = pdfMul([1, 0, 0, 1, (w + g.tc + (!F.two && c===32 ? g.tw : 0))*g.tz, 0], tm); } };
    const paint = (fill, stroke) => { for (const q of P){ const n = q.p; if (stroke) for (let i = 1; i < n.length; i++) seg(n[i-1], n[i]); if (stroke && q.z && n.length > 2) seg(n[n.length-1], n[0]);
        if (fill && !stroke){ const xs = n.map(v=>v[0]), ys = n.map(v=>v[1]), l = Math.min(...xs), r = Math.max(...xs), t = Math.min(...ys), d = Math.max(...ys); if (d-t < 2.6 && r-l > 2.6) seg([l, (t+d)/2], [r, (t+d)/2]); else if (r-l < 2.6 && d-t > 2.6) seg([(l+r)/2, t], [(l+r)/2, d]); } } P = []; sub = null; };
    const nl = (x, y) => { tl = pdfMul([1, 0, 0, 1, x, y], tl); tm = tl; };
    for (let t; (t = L.next(1))!==null;){
      if (!t || t.op===undefined){ a.push(t); if (a.length > 200) a.shift(); continue; }
      if (++ops % 20000===0) await new Promise(r=>setTimeout(r)); if (ops > 3e6) throw xliErr('หน้านี้มีรายละเอียดมากเกินไป');
      const n = a.filter(v=>typeof v==='number');
      switch (t.op){
        case 'q': st.push({ ...g }); break; case 'Q': if (st.length) g = st.pop(); break; case 'cm': if (n.length > 5) g.m = pdfMul(n, g.m); break;
        case 'm': sub = { p:[pt(n[0], n[1])] }; P.push(sub); cur = 1; break; case 'l': if (sub) sub.p.push(pt(n[0], n[1])); break;
        case 'c': case 'v': case 'y': if (sub){ sub = { p:[pt(n[n.length-2], n[n.length-1])] }; P.push(sub); } break; case 'h': if (sub) sub.z = 1; break;
        case 're': { const [x, y, w, h] = n; sub = { z:1, p:[pt(x, y), pt(x+w, y), pt(x+w, y+h), pt(x, y+h)] }; P.push(sub); break; }
        case 'S': paint(0, 1); break; case 's': if (sub) sub.z = 1; paint(0, 1); break; case 'f': case 'F': case 'f*': paint(1, 0); break; case 'B': case 'B*': case 'b': case 'b*': paint(1, 1); break; case 'n': P = []; sub = null; break;
        case 'BT': tm = tl = [1, 0, 0, 1, 0, 0]; break; case 'Tf': { const f = D(D(res, 'Font'), pdfName(a[0])); g.f = f instanceof Map ? await pdfFont(X, f) : null; g.fs = n[0] || 1; break; }
        case 'Tc': g.tc = n[0]; break; case 'Tw': g.tw = n[0]; break; case 'Tz': g.tz = n[0]/100; break; case 'TL': g.tl = n[0]; break; case 'Ts': g.ts = n[0]; break; case 'Tr': g.tr = n[0]; break;
        case 'Td': nl(n[0], n[1]); break; case 'TD': g.tl = -n[1]; nl(n[0], n[1]); break; case 'Tm': if (n.length > 5) tm = tl = n.slice(-6); break; case 'T*': nl(0, -g.tl); break;
        case 'Tj': if (a[0] && a[0].s !== undefined) show(a[0]); break; case "'": nl(0, -g.tl); if (a[0] && a[0].s !== undefined) show(a[0]); break; case '"': g.tw = n[0]; g.tc = n[1]; nl(0, -g.tl); if (a[2] && a[2].s !== undefined) show(a[2]); break;
        case 'TJ': (Array.isArray(a[0]) ? a[0] : []).forEach(v=>{ if (typeof v==='number') tm = pdfMul([1, 0, 0, 1, -v/1000*g.fs*g.tz, 0], tm); else if (v && v.s !== undefined) show(v); }); break;
        case 'g': case 'rg': case 'k': case 'sc': case 'scn': g.c = clr(n) || g.c; break; case 'cs': g.c = '#000000'; break;
        case 'BI': { const e = /[\0\t\n\f\r ]EI(?=[\0\t\n\f\r ])/g; e.lastIndex = L.pos(); const m = e.exec(src); L.seek(m ? m.index+3 : src.length); break; }
        case 'Do': { const o = D(D(res, 'XObject'), pdfName(a[0])), ty = pdfName(D(o, 'Subtype'));
          if (ty==='Image'){ const s = Math.abs(g.m[0]*g.m[3]-g.m[1]*g.m[2]); if (!R.img || s > R.img.s) R.img = { o, s }; }
          else if (ty==='Form' && depth < 8){ const m = (D(o, 'Matrix') || [1, 0, 0, 1, 0, 0]).map(get); await run(pdfStr(await X.data(o)), D(o, 'Resources') || res, pdfMul(m, g.m), depth+1, { ...g }); } break; }
      }
      a = [];
    } };
  const c = D(pg.d, 'Contents'); let src = ''; for (const x of Array.isArray(c) ? c.map(get) : c ? [c] : []) src += pdfStr(await X.data(x)) + '\n';
  await run(src, pg.Resources, base, 0, {}); return R;
}
/* ---------- ตัวหนังสือ: ต่อเป็นคำเดียวกันตามลำดับที่เขียน (สระ/วรรณยุกต์ไทยจึงไม่สลับ) ---------- */
const pdfThai = t => t.replace(/[\uF700-\uF71A]/g, c=>({ '\uF700':'ฐ', '\uF701':'ิ', '\uF702':'ี', '\uF703':'ึ', '\uF704':'ื', '\uF705':'่', '\uF706':'้', '\uF707':'๊', '\uF708':'๋', '\uF709':'์', '\uF70A':'่', '\uF70B':'้', '\uF70C':'๊', '\uF70D':'๋', '\uF70E':'์', '\uF70F':'ญ', '\uF710':'ั', '\uF711':'ํ', '\uF712':'็', '\uF713':'่', '\uF714':'้', '\uF715':'๊', '\uF716':'๋', '\uF717':'์', '\uF718':'ุ', '\uF719':'ู', '\uF71A':'ฺ' })[c])
  .replace(/([่-์])([ัิ-ฺ])/g, '$2$1').replace(/([่-๋])?ํ([่-๋])?า/g, (_, a, b)=>(a || b || '')+'ำ').replace(/[\0\u00ad\u200b]/g, '').replace(/\u00a0/g, ' ');
function pdfWords(gl){
  const out = []; let r = null;
  for (const c of gl){ const sp = !c.t.trim();
    if (r){ const dx = (c.x-r.ex)*r.u[0] + (c.y-r.ey)*r.u[1], dy = Math.abs((c.x-r.ox)*r.u[1] - (c.y-r.oy)*r.u[0]), same = r.u[0]*c.u[0] + r.u[1]*c.u[1] > .98 && dy < r.s*.45;
      if (same && dx > -r.s*1.1 && dx < r.s*.75 && Math.abs(c.s-r.s) < r.s*.6){ if (sp){ r.sp++; if (r.sp > 3){ r = null; continue; } } else { r.t += ((r.sp || dx > r.s*.22) && !/[\u0E31\u0E34-\u0E3A\u0E47-\u0E4E]/.test(c.t[0]) ? ' ' : '') + c.t; r.sp = 0; } if (!sp || dx > -.01) { r.ex = c.x + c.w*c.u[0]; r.ey = c.y + c.w*c.u[1]; } if (!sp){ r.fx = r.ex; r.fy = r.ey; } continue; } }
    if (sp){ r = null; continue; }
    r = { t:c.t, ox:c.x, oy:c.y, ex:c.x+c.w*c.u[0], ey:c.y+c.w*c.u[1], s:c.s, u:c.u, c:c.c, b:c.b, sp:0 }; r.fx = r.ex; r.fy = r.ey; out.push(r); }
  return out.map(r=>{ const h = Math.abs(r.u[0]) > .7, up = r.s*.75, x0 = Math.min(r.ox, r.fx) - (h ? 0 : r.u[1] < 0 ? up : 0), x1 = Math.max(r.ox, r.fx) + (h ? 0 : r.u[1] > 0 ? up : 0), y0 = Math.min(r.oy, r.fy) - (h ? up : 0), y1 = Math.max(r.oy, r.fy);
    return { t:pdfThai(r.t).trim(), x0, x1, y0, y1, s:r.s, c:r.c, b:r.b }; }).filter(r=>r.t);
}
/* ---------- เส้น + คำ → ตาราง ---------- */
async function pdfTable(R, X){
  const inP = r => r.x1 > -1 && r.x0 < R.W+1 && r.y1 > -1 && r.y0 < R.H+1, words = pdfWords(R.runs).filter(inP);
  if (!words.length) return pdfScan(R, X);
  const all = words.map(w=>w.t).join(''); if ((all.match(/[\uFFFD\uE000-\uF8FF]/g) || []).length > all.length*.2) throw xliErr('ตัวหนังสือใน PDF นี้อ่านไม่ได้ · ลองบันทึกเป็น PDF ใหม่จาก Excel หรือ Word');
  const T = 1.8, uniq = a => { const o = []; [...a].sort((x, y)=>x-y).forEach(v=>{ const l = o[o.length-1]; if (l && v-l.v <= T){ l.v = (l.v*l.n+v)/(l.n+1); l.n++; } else o.push({ v, n:1 }); }); return o.map(x=>x.v); };
  const clip = (L, a, b) => L.filter(s=>s[0] > -1 && s[0] < a+1).map(s=>[s[0], Math.max(0, s[1]), Math.min(b, s[2])]).filter(s=>s[2]-s[1] > 2), hs = clip(R.hs, R.H, R.W), vs = clip(R.vs, R.W, R.H);
  /* ขอบตัวหนังสือที่ขีดเส้นใต้ไม่ใช่เส้นตาราง: เส้นแนวนอนต้องชนเส้นแนวตั้งอย่างน้อย 1 เส้น (ถ้าหน้านั้นมีเส้นแนวตั้ง) */
  const hz = vs.length > 1 ? hs.filter(h=>vs.some(v=>v[0] > h[1]-T*2 && v[0] < h[2]+T*2 && v[1] < h[0]+T*2 && v[2] > h[0]-T*2)) : hs;
  let xs = uniq(vs.map(v=>v[0])), ys = uniq(hz.map(h=>h[0]));
  /* แถวข้อความนอกตาราง: แบ่งตามบรรทัด */
  const rowsOf = L => { const o = []; [...L].sort((a, b)=>a.y1-b.y1).forEach(w=>{ const l = o[o.length-1]; if (l && w.y1-l.y1 < Math.max(w.s, l.s)*.55) l.a.push(w), l.y0 = Math.min(l.y0, w.y0); else o.push({ y1:w.y1, y0:w.y0, s:w.s, a:[w] }); }); return o; };
  const cuts = L => { const o = [], r = rowsOf(L); r.forEach((q, i)=>{ if (i) o.push(Math.min(q.y0, (r[i-1].y1 + q.y0)/2 + .1)); }); return o; };
  const cy = w => (w.y0+w.y1)/2;
  if (xs.length < 2 || ys.length < 2){   /* ไม่มีเส้นตาราง: แบ่งคอลัมน์จากช่องว่างระหว่างคำ */
    ys = uniq([Math.min(...words.map(w=>w.y0))-2, ...cuts(words), Math.max(...words.map(w=>w.y1))+3]);
    const iv = []; rowsOf(words).filter(r=>r.a.length > 1).flatMap(r=>r.a).sort((a, b)=>a.x0-b.x0).forEach(w=>{ const l = iv[iv.length-1]; if (l && w.x0 < l[1]+2) l[1] = Math.max(l[1], w.x1); else iv.push([w.x0, w.x1]); });
    xs = uniq([Math.min(...words.map(w=>w.x0))-2, ...iv.slice(1).map((v, i)=>(iv[i][1]+v[0])/2), Math.max(...words.map(w=>w.x1))+2]);
  } else {
    const top = words.filter(w=>cy(w) < ys[0]), bot = words.filter(w=>cy(w) > ys[ys.length-1]), L = words.filter(w=>(w.x0+w.x1)/2 < xs[0] && w.x0 < xs[0]-4), Rr = words.filter(w=>w.x0 > xs[xs.length-1]-1);
    if (top.length) ys = [Math.min(...top.map(w=>w.y0))-2, ...cuts(top), ...ys]; if (bot.length) ys = [...ys, ...cuts(bot), Math.max(...bot.map(w=>w.y1))+3];
    if (L.length) xs = [Math.min(...L.map(w=>w.x0))-2, ...xs]; if (Rr.length) xs = [...xs, Math.max(...Rr.map(w=>w.x1))+3];
    ys = uniq(ys); xs = uniq(xs);
  }
  const nr = ys.length-1, nc = xs.length-1; if (nr < 1 || nc < 1) throw xliErr('หน้านี้ไม่มีตารางให้แปลง');
  if (nr > XLI_MAX.rows || nc > XLI_MAX.cols) throw xliErr(`หน้านี้มี ${nr} แถว ${nc} คอลัมน์ · รับได้ไม่เกิน ${XLI_MAX.rows} แถว ${XLI_MAX.cols} คอลัมน์`);
  const cover = (L, at, a, b) => { const q = L.filter(s=>Math.abs(s[0]-at) <= T*1.3).map(s=>[Math.max(a, s[1]), Math.min(b, s[2])]).filter(s=>s[1] > s[0]).sort((p, z)=>p[0]-z[0]); let n = 0, e = a; q.forEach(s=>{ const f = Math.max(e, s[0]); if (s[1] > f){ n += s[1]-f; e = s[1]; } }); return n > (b-a)*.6; };
  const V = Array.from({ length:nr }, (_, r)=>xs.map(x=>cover(vs, x, ys[r], ys[r+1]))), H = ys.map(y=>Array.from({ length:nc }, (_, c)=>cover(hs, y, xs[c], xs[c+1])));
  /* ช่องที่มีเส้นล้อมครบ 4 ด้าน = 1 ช่อง · ตารางที่ถูกตัดไปหน้าถัดไปไม่มีเส้นขวาสุดก็นับ (ช่องที่รวมกันจะได้กว้าง/สูงตามจริง) · นอกนั้นแยกช่อง ไม่มีเส้น */
  const G = Array.from({ length:nr }, ()=>Array(nc).fill(null)), D = { w:[], G, C:{}, n:0 }, cell = {};
  for (let r = 0; r < nr; r++) for (let c = 0; c < nc; c++){ if (G[r][c]) continue; let r1 = r, c1 = c, ok = V[r][c] && H[r][c];
    if (ok){ while (c1 < nc-1 && !V[r][c1+1] && !G[r][c1+1]) c1++; while (r1 < nr-1 && !H[r1+1].slice(c, c1+1).some(Boolean) && !G[r1+1].slice(c, c1+1).some(Boolean)) r1++;
      for (let i = r; i <= r1 && ok; i++){ ok = V[i][c] && (V[i][c1+1] || c1===nc-1); for (let j = c+1; j <= c1; j++) if (V[i][j]) ok = false; } for (let j = c; j <= c1 && ok; j++) ok = H[r][j] && H[r1+1][j]; }
    if (!ok){ r1 = r; c1 = c; } const k = 'c'+(D.n++); for (let i = r; i <= r1; i++) for (let j = c; j <= c1; j++) G[i][j] = k; cell[k] = { ok, c, c1, x0:xs[c], x1:xs[c1+1], y0:ys[r], y1:ys[r1+1], a:[] }; }
  const ix = (a, v) => { let i = 0; while (i < a.length-2 && v >= a[i+1]) i++; return i; };
  words.forEach(w=>{ const r = ix(ys, cy(w)); let k = G[r][ix(xs, (w.x0+w.x1)/2)]; if (!cell[k].ok) k = G[r][ix(xs, w.x0+1)]; cell[k].a.push(w); });
  const med = words.map(w=>w.s).sort((a, b)=>a-b)[words.length >> 1] || 10, z = Math.max(1, Math.min(6, 13/med)); D.w = xs.slice(1).map((x, i)=>Math.max(14, Math.round((x-xs[i])*z)));
  const texts = []; Object.entries(cell).forEach(([k, e])=>{ const o = D.C[k] = { t:'' }; if (!e.ok) o.nb = 1; if (!e.a.length) return;
    o.t = rowsOf(e.a).map(l=>l.a.sort((a, b)=>a.x0-b.x0).map(w=>w.t).join(' ')).join('\n').replace(/(?<=[ก-ฮ่-๋]) +ำ/g, 'ำ');   /* Excel เขียนสระอำแยกคำ */ texts.push(o.t); o.nw = 1; if (e.a.every(w=>w.b)) o.b = 1;
    const c = e.a[0].c, v = [1, 3, 5].map(i=>parseInt(c.slice(i, i+2), 16)); if (Math.max(...v)-Math.min(...v) > 60 && e.a.every(w=>w.c===c)) o.c = c;
    const l = Math.min(...e.a.map(w=>w.x0))-e.x0, r = e.x1-Math.max(...e.a.map(w=>w.x1)); if (!e.ok) o.al = 'l'; else if (Math.abs(l-r) > Math.max(4, (e.x1-e.x0)*.15)) o.al = l < r ? 'l' : 'r'; });
  /* คอลัมน์แคบกว่าข้อความ: ขยายให้พอดี ตัวหนังสือจะได้ไม่ทับกัน */
  const cx = document.createElement('canvas').getContext('2d'); Object.entries(cell).filter(([k, e])=>e.ok && D.C[k].t).sort((a, b)=>(a[1].c1-a[1].c)-(b[1].c1-b[1].c)).forEach(([k, e])=>{ cx.font = `${D.C[k].b ? 'bold ' : ''}13.4px "Times New Roman","Angsana New",serif`;
    const need = Math.min(420, Math.max(...D.C[k].t.split('\n').map(t=>cx.measureText(t).width)) + 12), sum = D.w.slice(e.c, e.c1+1).reduce((p, v)=>p+v, 0); if (need > sum) for (let j = e.c; j <= e.c1; j++) D.w[j] = Math.ceil(D.w[j]*need/sum); });
  if (Object.values(D.C).every(q=>q.nb)) Object.values(D.C).forEach(q=>{ delete q.nb; });
  return { ...D, texts };
}
/* ---------- หน้าสแกน: เก็บเป็นรูป (ย่อให้ไม่เกิน ~350 KB) ---------- */
async function pdfScan(R, X){
  if (!R.img) throw xliErr('หน้านี้ไม่มีตัวหนังสือหรือตาราง'); const d = R.img.o, f = X.filt(d); if (f.length!==1 || f[0]!=='DCTDecode') throw xliErr('หน้านี้เป็นภาพสแกนแบบที่ระบบยังอ่านไม่ได้ · ลองสแกนเป็น PDF สีหรือขาวเทา');
  const bm = await createImageBitmap(new Blob([X.raw(d)], { type:'image/jpeg' })), k = Math.min(1, 1500/Math.max(bm.width, bm.height)), cv = document.createElement('canvas'); cv.width = Math.round(bm.width*k); cv.height = Math.round(bm.height*k); cv.getContext('2d').drawImage(bm, 0, 0, cv.width, cv.height);
  let u = ''; for (const q of [.75, .6, .45, .3]){ u = cv.toDataURL('image/jpeg', q); if (u.length < 480000) break; }
  return { w:[Math.min(1200, cv.width)], G:[['c0']], C:{ c0:{ t:'', img:u, full:1 } }, n:1, texts:[], scan:1 };
}
