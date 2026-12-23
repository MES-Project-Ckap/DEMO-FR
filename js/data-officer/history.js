/* ===== ออฟฟิศ: ประวัติ · ใครแก้ไขอะไร · การตีกลับ · ค่าที่เคยแก้ =====
   การแก้ไข/บันทึกย้อนหลัง: อ่านจาก rows[h]._log (เก็บถาวร · v = ค่าเดิม→ค่าใหม่)
   การตีกลับ: head.js / qc.js ลบเครื่องหมายตีกลับเมื่อแก้เสร็จ → histSnap() คัดลอกเก็บไว้ที่ store.retLog ทุกครั้งที่ save() */
const RET_TO = { _ret:'หัวหน้างาน', _retSh:'พนักงาน', _retQc:'หัวหน้า QC' };
function histSnap(){
  if (!store || !store.docs) return;
  const L = store.retLog = store.retLog || [], seen = new Set(L.map(x=>x.k)), add = o => { if (seen.has(o.k)) return; seen.add(o.k); L.push(o); };
  for (const [dt, doc] of Object.entries(store.docs)) for (const [h, r] of Object.entries((doc && doc.rows) || {})) for (const kd in RET_TO){
    const x = r && r[kd]; if (x && x.at) add({ k:[dt, h, kd, x.at].join('|'), dt, h, kind:kd, by:x.by || '', at:x.at, why:x.reason || '', to:RET_TO[kd] }); }
  for (const [dt, x] of Object.entries((store.qc && store.qc.sub) || {})){
    if (!x) continue;
    if (x.st==='returned' && x.retRole && x.rvAt) add({ k:[dt, 'qc', x.rvAt].join('|'), dt, h:'', kind:'qc', form:'qc', by:x.rvBy || '', at:x.rvAt, why:x.note || '', to:'QC' });
    if (x.back && x.back.at) add({ k:[dt, 'qcb', x.back.at].join('|'), dt, h:'', kind:'qcb', form:'qc', by:x.back.by || '', at:x.back.at, why:x.back.note || '', to: x.st==='approved' ? 'พนักงานสำนักงาน' : 'หัวหน้า QC' });
  }
}
const ROLE_TH = { op:'พนักงาน', sh:'หัวหน้างาน', hd:'หัวหน้าแผนก', qc:'QC', qh:'หัวหน้า QC', qm:'หัวหน้าแผนก QC', ad:'พนักงานสำนักงาน' };
function whoOf(by){   /* "ออฟฟิศ · ชื่อ" หรือ ชื่อเปล่า → [ชื่อ, บทบาท] */
  const m = String(by || '').match(/^(.+?) · (.+)$/); if (m) return [m[2], m[1]];
  const u = USERS.find(x=>x.name===by); return [by || '–', u ? (ROLE_TH[u.r] || u.role) : ''];
}
/* ===== ประวัติเอกสาร WIP1 (ไทม์ไลน์ · เพิ่ม 21/12) =====
   store.docs[date].log = [{ t, by, role, at, note, hs, to, old? }] · เพิ่มต่อท้ายอย่างเดียว ไม่มีโค้ดส่วนไหนลบ
   head.js เรียกผ่าน typeof docLog==='function' · เอกสารที่มีอยู่ก่อนแล้ว สร้างย้อนหลังจากข้อมูลเดิมครั้งแรกที่ใช้ (old:1) */
const TL_TO = { op:'พนักงาน', sh:'หัวหน้างาน', qc:'หัวหน้า QC', ad:'พนักงานสำนักงาน' };
const tlStamp = () => { const n = now(); return ymd(n)+'T'+n.toTimeString().slice(0,8); };
function docLog(date, t, o = {}){
  const d = getDoc(date); docLogOf(date); const at = o.at || tlStamp();
  d.log = d.log.filter(e=>!(e.old && e.t===t && e.at===at));   /* ครั้งแรกของเอกสารเก่า: ข้อมูลที่สร้างย้อนหลังมีเหตุการณ์นี้อยู่แล้ว → ไม่ให้ซ้ำ */
  d.log.push({ t, by:me().name, role:myRole().id, at, note:String(o.note || ''), hs:[...(o.hs || [])], to:o.to || '' });
}
/* ข้อมูลก่อนมี log: รวบรวมจาก headSent / adRv / adFwd / qcRv / headSign.hist / retLog / แถวที่ตรวจทานแล้ว */
function docLogBuild(date){
  const d = getDoc(date), ev = [], seen = new Set();
  const nm = by => { const m = String(by || '').match(/^(.+?) · (.+)$/); return m ? [m[2], m[1]] : [by || '', ''] };
  const rl = name => { const u = USERS.find(x=>x.name===name); return u ? u.r : ''; };
  const add = (t, by, at, o = {}) => { if (!at) return; const [n, pre] = nm(by), k = t+'|'+at; if (seen.has(k)) return; seen.add(k);
    ev.push({ t, by:n, role:o.role || (pre==='พนักงานสำนักงาน' ? 'ad' : pre==='QC' ? 'qc' : rl(n)), at, note:o.note || '', hs:o.hs || [], to:o.to || '', old:1 }); };
  /* ตรวจทานทีละแถว: รวมแถวที่ตรวจพร้อมกัน (ผู้ตรวจ + เวลาเดียวกัน) */
  const rv = new Map();
  for (const h of HOURS){ const r = (d.rows || {})[h]; if (!hasData(r) || !r._rvAt || !r.reviewer) continue; const k = r.reviewer+'|'+r._rvAt; if (!rv.has(k)) rv.set(k, { by:r.reviewer, at:r._rvAt, hs:[] }); rv.get(k).hs.push(h); }
  rv.forEach(x=>add('sh_ok', x.by, x.at, { hs:x.hs }));
  /* การตีกลับที่ histSnap เก็บไว้ (รวมหลายชั่วโมงเป็นรายการเดียว) */
  const g = new Map();
  (store.retLog || []).filter(x=>x.dt===date && x.form!=='qc').forEach(x=>{ const k = [x.kind, x.at, x.by].join('|'); if (!g.has(k)) g.set(k, { ...x, hs:[] }); if (x.h) g.get(k).hs.push(x.h); });
  g.forEach(x=>{ const pre = nm(x.by)[1], t = pre==='พนักงานสำนักงาน' ? 'ad_ret' : pre==='QC' ? 'qc_ret' : x.kind==='_ret' ? 'hd_ret' : x.kind==='_retQc' ? 'ad_ret' : 'sh_ret';
    add(t, x.by, x.at, { note:x.why, hs:x.hs, to: x.kind==='_retSh' ? 'op' : x.kind==='_retQc' ? 'qc' : 'sh' }); });
  for (const k of ['ad', 'qc']){ const r = d[k+'Ret']; if (r && r.at && !ev.some(e=>e.at===r.at && e.t===k+'_ret')) add(k+'_ret', r.by, r.at, { role:k, note:r.reason, hs:r.hours || [], to:r.to }); }
  ((store.headSign || {})[date] || {}).hist?.forEach(x=>x.st==='ok' ? add('hd_sign', x.by, x.at, { role:'hd' }) : add('hd_ret', x.by, x.at, { role:'hd', note:x.reason, hs:x.rows || [], to:'sh' }));
  const s = (store.headSent || {})[date]; if (s && !/^พนักงานสำนักงาน · /.test(s.by || '')) add('sh_send', s.by, s.at);
  if (d.qcRv) add('qc_ok', d.qcRv.by, d.qcRv.at, { role:'qc', note:d.qcRv.note });
  if (d.adRv) add('ad_ok', d.adRv.by, d.adRv.at, { role:'ad', note:d.adRv.note });
  if (d.adFwd) add('ad_fwd', d.adFwd.by, d.adFwd.at, { role:'ad' });
  return ev.sort((a,b)=>String(a.at).localeCompare(String(b.at)));
}
function docLogOf(date){ const d = getDoc(date); if (!Array.isArray(d.log)) d.log = docLogBuild(date); return d.log; }
/* ชั่วโมงที่ต่อกัน → ช่วง (ตามลำดับวันผลิต 08:00 → 07:00) */
function hrsTxt(hs){
  const a = [...new Set(hs || [])].sort((x,y)=>HOURS.indexOf(x)-HOURS.indexOf(y)), out = [];
  a.forEach(x=>{ const i = HOURS.indexOf(x), g = out[out.length-1]; if (g && HOURS.indexOf(g[1])===i-1) g[1] = x; else out.push([x, x]); });
  return a.length ? `ชม. ${out.map(([p,q])=>p===q ? p : p+'–'+q).join(', ')}` : '';
}
/* รายการไทม์ไลน์ ใช้ร่วมกันทั้ง WIP1 และ QC (qc.js) · รับรายการเรียงใหม่ → เก่า
   "ครั้งที่ n" หลังชื่อ = รอบของการกระทำนั้นในเอกสารใบนี้ นับจากเก่าสุด เช่น แก้ไขครั้งที่ 1 · ตีกลับครั้งที่ 2
   x = { cls, act, to, at, by, ro, meta, nl, nt, old, ch:[{ f:ชื่อช่อง, k:รหัสช่อง, v:[เดิม, ใหม่] }], hs:[ชั่วโมง] }
   แบบ C ที่ผู้ใช้เลือก (23/12): วันที่ขึ้นครั้งเดียวต่อวัน · ชื่อคนทำมี (ตำแหน่ง) ต่อท้าย · หมายเหตุ/เหตุผลมีคำกำกับเต็มเสมอ · ช่องที่แก้เรียงต่อกัน "ชื่อช่อง ค่าเดิม → ค่าใหม่" ไม่มีกล่อง
   มี hs = กดแล้วเลื่อนไปที่แถว/ช่องนั้นในตารางฟอร์ม (tlGo) */
function tlList(list){
  const cnt = {}, no = new Map(); [...list].reverse().forEach(x=>no.set(x, cnt[x.act] = (cnt[x.act] || 0) + 1));
  const v = s => s==null || s==='' ? '(ว่าง)' : esc(s);
  const go = (x, c) => { if (!x.hs || !x.hs.length) return ''; const ks = c ? [c.k] : (x.ch || []).map(q=>q.k);
    return ` data-tlgo="${esc(x.hs.flatMap(h=>ks.length ? ks.map(k=>h+'~'+k) : [h]).join(','))}" title="ไปที่ช่องนี้ในตาราง"`; };
  const say = t => String(t || '').replace(/^ที่ชั่วโมง /, 'แถวเวลา ').replace(/^ชม\. /, 'แถวเวลา ').replace(/^→ (?=[A-Z])/, 'ให้ ').replace(/^→ /, 'ให้');   /* คำที่อ่านแล้วรู้ความหมาย ไม่ย่อ */
  let day = '';
  return `<ol>${list.map(x=>{
    const [, dt, hm] = String(x.at || '').match(/^(\S+) (.+)$/) || ['', '–', x.at || '–'], head = dt===day ? '' : `<li class="tl-d">${dt}</li>`; day = dt;
    const nt = x.nt ? `<div class="tl-nt"><b>${x.nl}:</b> ${esc(x.nt)}</div>` : '';
    return `${head}<li class="${x.cls}"><time>${hm}</time><div class="tl-b"${go(x)}><div class="tl-h1"${x.hs && x.hs.length ? ' role="button" tabindex="0"' : ''}><b>${esc(x.act)}ครั้งที่ ${no.get(x)}</b>${x.to ? ` · ${esc(say(x.to))}` : ''}${x.meta ? ` · ${esc(say(x.meta))}` : ''} · <span class="tl-by">โดย ${esc(x.by || '–')}${x.ro ? ` (${esc(String(x.ro).replace(/^แอดมิน \((.+)\)$/, '$1'))})` : ''}</span>${x.old ? ' ' + x.old : ''}</div>
    ${x.ch && x.ch.length ? `<div class="tl-chs">${x.ch.map(c=>`<div class="tl-ch"${go(x, c)}><span>${esc(c.f)}</span>${c.v ? `<i>${v(c.v[0])}</i><s aria-label="แก้เป็น">→</s><i class="n">${v(c.v[1])}</i>` : '<i>ไม่ได้เก็บค่าเดิม</i>'}</div>`).join('')}</div>` : ''}${nt}</div></li>`; }).join('')}</ol>`;
}
/* กดรายการในประวัติ → เลื่อนไปที่ช่องนั้นในตารางของเอกสารที่เปิดอยู่ แล้วกะพริบเขียวเข้มครั้งเดียว 2 วิ เหลือสีจางค้างไว้ (23/12)
   WIP1 = tr[data-h] · QC = tr[data-qhr] / td[data-qkk] · ไม่รู้ว่าช่องไหน = เน้นทั้งแถว */
function tlGo(el){
  let root = el.closest('.dtl'); while (root && !root.querySelector('tr[data-h], tr[data-qhr]')) root = root.parentElement; if (!root) return;
  const clr = () => document.querySelectorAll('.tlhit').forEach(c=>c.classList.remove('tlhit', 'one')); clr(); void root.offsetWidth;   /* กดช่องเดิมซ้ำ = เริ่มกะพริบใหม่ */
  const hit = [];
  el.dataset.tlgo.split(',').forEach(p=>{ const [h, k] = p.split('~'), tr = root.querySelector(`tr[data-h="${h}"], tr[data-qhr="${h}"]`); if (!tr) return;
    let td = null; if (k){ const fk = { naohL:'naoh', hclL:'hcl' }[k] || k, i = FIELDS.findIndex(f=>f.k===fk);   /* ลิตรไม่มีคอลัมน์ในใบ → ไปช่อง NaOH/HCl */
      td = tr.dataset.qhr ? tr.querySelector(`td[data-qkk="${k}"]`) : i < 0 ? null : tr.querySelector(`td[data-ci="${i}"]`) || (tr.querySelector('td[data-ci]') ? null : tr.children[i]); }
    (td ? [td] : [...tr.children]).forEach(c=>{ c.classList.add('tlhit'); if (td) c.classList.add('one'); hit.push(c); }); });
  if (!hit.length) return toast('ไม่พบช่องนี้ในตาราง');
  hit[0].scrollIntoView({ block:'center', inline: hit[0].classList.contains('one') ? 'center' : 'nearest', behavior:'instant' });
}
document.addEventListener('click', e=>{ const g = e.target.closest && e.target.closest('[data-tlgo]'); if (g) tlGo(g); });
document.addEventListener('keydown', e=>{ if ((e.key==='Enter' || e.key===' ') && e.target.matches && e.target.matches('.tl-h1[role=button]')){ e.preventDefault(); tlGo(e.target.closest('[data-tlgo]')); } });
/* แถบขั้นตอน + รายการเหตุการณ์ (หน้าเปิดเอกสารของทุกบทบาท)
   ผู้ใช้สั่ง 23/12: ในกรอบขั้นตอนมีแค่ชื่อขั้น + "ขั้นปัจจุบัน" ห้ามมีคำอธิบายอื่น (รอใครแก้ · ตีกลับกี่รอบ · หมายเหตุตีกลับ · ชื่อ/เวลาคนตรวจ) เหมือนกันทุกบทบาทรวม QC · รายละเอียดดูในประวัติเอกสาร */
function docTimeline(date){
  const d = getDoc(date), L = docLogOf(date), rows = d.rows || {};
  if (!HOURS.some(h=>hasData(rows[h])) && !L.length) return '';
  const sg = (store.headSign || {})[date], snt = (store.headSent || {})[date];
  const tm = a => a ? `${fmtDate(a.slice(0,10))} ${a.slice(11,16)} น.` : '';
  const S = [
    ['พนักงานบันทึก', date < curSlot().date],
    ['หัวหน้างานตรวจและส่ง', !!snt],
    ['พนักงานสำนักงานตรวจ', !!d.adFwd],
    ['หัวหน้าแผนกลงนาม', !!(sg && sg.st==='ok')] ];
  S.forEach((s, i)=>{ if (S.slice(i+1).some(x=>x[1])) s[1] = true; });
  const cur = S.findIndex(s=>!s[1]);
  const step = S.map(([t, ok], i)=>`${i ? '<s class="'+(ok ? 'd' : '')+'"></s>' : ''}<span class="tl-s ${ok ? 'd' : i===cur ? 'c' : ''}"><i>${ok ? '✓' : i+1}</i><span><b>${t}</b>${i===cur ? '<small>ขั้นปัจจุบัน</small>' : ''}</span></span>`).join('');
  /* ประวัติเอกสาร: ไทม์ไลน์แนวตั้ง ใหม่สุดอยู่บน · รวมเหตุการณ์เอกสาร (log) + การแก้ค่า/บันทึกย้อนหลังรายชั่วโมง (rows[h]._log)
     การแก้ค่า = 1 รายการต่อการบันทึก 1 ครั้ง · มีกล่อง เดิม / แก้เป็น และเหตุผล ทุกบทบาท (ผู้ใช้สั่ง 23/12) */
  const sameShort = k => { const f = FIELDS.find(x=>x.k===k); return f && FIELDS.filter(x=>x.short===f.short).length > 1; };
  const fShort = k => { const f = FIELDS.find(x=>x.k===k); return !f ? fieldName(k) : sameShort(k) ? fieldName(k) : (f.short || k); };
  const IT = L.map(e=>({ ...e, kind:'ev' }));
  HOURS.forEach(h=>{ const r = rows[h]; if (!hasData(r)) return;
    (r._log || []).forEach(x=>{ if (x.type!=='edit' && x.type!=='late') return; const [n, ro] = whoOf(x.by);
      IT.push({ kind:x.type, at:x.at || '', by:n, roTh:ro, h, why:x.why || '', f:x.f || [], v:x.v || {} }); }); });
  /* พนักงานแก้ตามที่ตีกลับ: มีรายการแก้ค่าของชั่วโมงเดียวกันเวลาเดียวกันแล้ว → รวมเป็นรายการเดียว */
  const fixK = new Set(IT.filter(x=>x.kind==='ev' && x.t==='op_fix').flatMap(x=>x.hs.map(h=>h+'|'+x.at)));
  const ITs = IT.filter(x=>!(x.kind==='ev' && x.t==='op_fix' && IT.some(y=>y.kind==='edit' && x.hs.includes(y.h) && y.at===x.at)))
    .map(x=>x.kind==='edit' && fixK.has(x.h+'|'+x.at) ? { ...x, fix:1 } : x)
    .sort((a,b)=>String(b.at).localeCompare(String(a.at)));
  const oldTag = '<span class="tl-old" title="สร้างจากข้อมูลที่บันทึกไว้ก่อนเริ่มเก็บประวัติเอกสาร">จากข้อมูลเดิม</span>';
  const li = tlList(ITs.map(x=>{
    const at = tm(x.at), ro = x.kind==='ev' ? ROLE_TH[x.role] : x.roTh, base = { at, by:x.by, ro, old:x.old ? oldTag : '', hs:x.kind==='ev' ? x.hs || [] : [x.h] };
    if (x.kind==='late') return { ...base, cls:'k-late', act:'บันทึกย้อนหลัง', to:`ที่ชั่วโมง ${x.h}`, nl:'เหตุผล', nt:x.why };
    if (x.kind==='edit'){ const ks = [...new Set([...x.f, ...Object.keys(x.v)])];
      return { ...base, cls:'k-edit', act:'แก้ไข', to:`ที่ชั่วโมง ${x.h}${x.fix ? ' ตามที่ตีกลับ' : ''}`, nl:'เหตุผลที่แก้', nt:x.why, ch:ks.map(k=>({ f:fShort(k), k, v:x.v[k] })) }; }
    const ret = /_ret$/.test(x.t), hs = x.hs || [], hr = hs.length ? hrsTxt(hs) : '';
    const [cls, act, to] = ret ? ['k-ret', 'ตีกลับ', `→ ${TL_TO[x.to] || x.to || ''}`] : ({ sh_ok:['k-ck', 'ตรวจ', hs.length ? `${hs.length} แถว` : ''], ad_ok:['k-ck', 'ตรวจ', ''], qc_ok:['k-ck', 'ตรวจ', ''],
      sh_send:['k-go', 'ส่ง', '→ พนักงานสำนักงาน'], ad_fwd:['k-go', 'ส่ง', '→ หัวหน้าแผนก'], op_fix:['k-edit', 'แก้ไข', 'ตามที่ตีกลับ'], qh_fix:['k-edit', 'แก้ไข', 'แล้วส่งคืนพนักงานสำนักงาน'], hd_sign:['k-ok', 'ลงนาม', ''] })[x.t] || ['k-ck', x.t, ''];
    return { ...base, cls, act, to, meta:hr, nl:'หมายเหตุ', nt:x.note }; }));
  return `<div class="dtl"><div class="tl-st">${step}</div>
    ${ITs.length ? `<details class="tl-ls"><summary>ประวัติเอกสาร (${ITs.length})</summary>${li}</details>` : ''}</div>`;
}
/* ชื่อช่อง + ประวัติค่าของช่อง (rows[h]._log · x.v = ค่าเดิม/ค่าใหม่) · สามเหลี่ยมที่มุมช่องเอาออกแล้ว 22/12 (ใช้แถบประวัติใต้แถวของออฟฟิศแทน) */
function fieldName(k){
  if (String(k).startsWith('x_')){ const c = xCols().find(c=>'x_'+c.k===k); return c ? xName(c) : 'คอลัมน์ที่ลบแล้ว'; }
  for (const s of FORM) for (const rw of s.rows){ const f = rw.fields.find(x=>x.k===k); if (f) return rw.label===f.label ? f.label : `${rw.label} · ${f.label}`; }
  const f = FIELDS.find(x=>x.k===k); return f ? (f.short || k) : k;
}
const cellHistKeys = r => { const s = new Set(); if (!hasData(r)) return s;
  (r._log || []).forEach(x=>{ if (x.type!=='edit') return; (x.f || []).forEach(k=>s.add(k)); Object.keys(x.v || {}).forEach(k=>s.add(k)); }); return s; };
function cellHistOf(date, h, k){
  const r = ((getDoc(date).rows) || {})[h] || {};
  return (r._log || []).filter(x=>x.type==='edit' && ((x.v && x.v[k]) || (x.f || []).includes(k)))
    .map(x=>({ at:x.at || '', by:x.by || '', why:x.why || '', o: x.v && x.v[k] ? x.v[k][0] : null, n: x.v && x.v[k] ? x.v[k][1] : null }))
    .sort((a,b)=>String(a.at).localeCompare(String(b.at)));
}
/* เดโม: ประวัติตัวอย่างของเอกสารวันก่อน (ครั้งเดียว · เก็บแค่ในประวัติ ไม่เปลี่ยนสถานะเอกสาร) */
function seedHistDemo(){
  if (store.histSeedV===1) return;
  const pd = prodDateOf(now()), past = docDates().filter(d=>d < pd).sort().reverse();
  for (const [dt, doc] of Object.entries(store.docs || {})) for (const [h, r] of Object.entries(doc.rows || {})) (r._log || []).forEach(x=>{
    if (x.type!=='edit' || x.v || !/มิเตอร์/.test(x.why || '') || num(r.m1e)==null) return;
    const f3 = n => n.toLocaleString('en-US', { minimumFractionDigits:3, maximumFractionDigits:3 }); x.f = ['m1e']; x.v = { m1e:[f3(num(r.m1e) - 9), f3(+num(r.m1e))] }; });   /* ค่าเดิมก่อนแก้ (ตัวอย่าง) */
  const U = id => (USERS.find(u=>u.id===id) || {}).name || '', L = store.retLog = store.retLog || [];
  const ex = (i, h, kind, mm, by, why, to, form) => { const dt = past[i]; if (!dt) return; const at = `${calDate(dt, h)}T${String((+h.slice(0,2)+1)%24).padStart(2,'0')}:${mm}:00`;
    L.push({ k:['demo', dt, h, kind].join('|'), dt, h: form ? '' : h, kind, form, by, at, why, to }); };
  ex(0, '14:00', '_retSh', '20', U('sh1'), '%DS T245 กรอกผิดหลักทศนิยม', 'พนักงาน');
  ex(1, '15:00', '_ret', '35', 'พนักงานสำนักงาน · ' + (U('ad1') || 'พนักงานสำนักงาน'), 'ไม่มีลายเซ็นผู้ทบทวนชั่วโมง 15:00', 'หัวหน้างาน');
  ex(2, '10:00', '_ret', '05', U('hd1'), 'Flow T104 ไม่ตรงกับมิเตอร์ ตรวจสอบอีกครั้ง', 'หัวหน้างาน');
  ex(3, '09:00', 'qcb', '40', U('qm1'), 'ผล pHQC 09:00 ไม่มีลายเซ็นผู้ตรวจ', 'พนักงานสำนักงาน', 'qc');
  store.histSeedV = 1; save();
}
function adHist(){
  const ev = [], fl = k => (FIELDS.find(f=>f.k===k) || {}).short || fieldName(k);
  for (const [dt, doc] of Object.entries(store.docs || {})) for (const h of HOURS){ const r = (doc.rows || {})[h]; if (!hasData(r)) continue;
    logOf(r).forEach(x=>{ const f = x.f && x.f.length ? x.f : (x.type==='edit' ? (r._chg || []) : []), v = x.v || {};
      ev.push({ dt, form:'wip1', h, type:x.type==='late' ? 'late' : 'edit', at:x.at || '', who:whoOf(x.by), why:x.why || '',
        det: x.type==='late' ? [] : f.map(k=>v[k] ? { k:fl(k), o:v[k][0], n:v[k][1] } : { k:fl(k) }) }); }); }
  /* ตีกลับ: รวมหลายชั่วโมงที่ตีกลับพร้อมกันเป็นรายการเดียว */
  const g = new Map();
  (store.retLog || []).forEach(x=>{ const k = [x.dt, x.kind, x.at, x.by].join('|'); if (!g.has(k)) g.set(k, { ...x, hs:[] }); if (x.h) g.get(k).hs.push(x.h); });
  const sig = r => Object.keys(r||{}).filter(k=>!k.startsWith('_') && k!=='reviewer').sort().map(k=>k+'='+r[k]).join('|');
  g.forEach(x=>{ const rows = (store.docs[x.dt] || {}).rows || {}, q = ((store.qc && store.qc.sub) || {})[x.dt] || {};
    const live = x.form==='qc' ? (x.kind==='qc' ? q.st==='returned' && q.rvAt===x.at : !!(q.back && q.back.at===x.at))
      : x.hs.some(h=>{ const m = rows[h] && rows[h][x.kind]; return m && m.at===x.at && (x.kind!=='_retSh' || sig(rows[h])===m.sig); });
    ev.push({ dt:x.dt, form:x.form || 'wip1', h:x.hs.sort().join(', '), type:'ret', at:x.at, who:whoOf(x.by), why:x.why, to:x.to, live }); });
  for (const [k, h] of Object.entries(hhSet('sh'))) (h.chkLog || []).forEach(x=>{ if (x.t==='ret') ev.push({ dt:k.split('|')[0], form:'hand', k, h:'', type:'ret', at:x.at, who:whoOf(x.by), why:x.note, to:'หัวหน้างาน', live:hcSt(h)==='ret' && h.chk.at===x.at }); });
  return ev.sort((a,b)=>String(b.at).localeCompare(String(a.at)));
}
let atHt = '';   /* การ์ดประวัติ: กรองประเภท */
function adHistTable(list, rows, ic, fName, qBad){
  const TY = { edit:'แก้ไข', late:'บันทึกย้อนหลัง', ret:'ตีกลับ' };
  /* ชั่วโมงที่ต่อกัน → ช่วง เช่น 08:00–12:00 (ตามลำดับวันผลิต 08:00 → 07:00) */
  const hrs = h => { const hs = (h ? String(h).split(', ') : []).sort((a,b)=>HOURS.indexOf(a)-HOURS.indexOf(b)), out = [];
    hs.forEach(x=>{ const i = HOURS.indexOf(x), g = out[out.length-1]; if (g && HOURS.indexOf(g[1])===i-1) g[1] = x; else out.push([x, x]); });
    return !hs.length ? '' : `ชม. ${out.map(([a,b])=>a===b ? a : a+'–'+b).join(', ')}${hs.length > 1 ? ` (${hs.length} ชม.)` : ''}`; };
  /* 23/12 ผู้ใช้สั่ง: ใช้ 8 คอลัมน์ชุดเดียวกันทั้งระบบ · สถานะ = ประเภทเหตุการณ์ · ผู้ทำ/หมายเหตุ อยู่ในคำอธิบายตอนชี้ที่สถานะ และในประวัติเอกสารตอนเปิดใบ */
  const CL = { edit:'todo', late:'todo', ret:'ret' };
  const body = rows.map(x=>{ const ho = x.form==='hand', qc = x.form==='qc', s = qc || ho ? null : summarize(x.dt), d = x.at ? new Date(x.at) : null, at = d && !isNaN(d) ? [fmtDate(ymd(d)), d.toTimeString().slice(0,5)] : ['–', '–'];
    const tip = [x.h && hrs(x.h), x.type==='ret' && (x.to ? 'ตีกลับให้'+x.to : '') , x.type==='ret' && (x.live ? 'รอแก้' : 'แก้แล้ว'), 'โดย '+x.who.filter(Boolean).join(' · '), x.why && 'หมายเหตุ: '+x.why].filter(Boolean).join(' · ');
    return `<tr class="hrow" ${ho ? `data-hcopen="${x.k}"` : `${qc ? 'data-qcopen' : 'data-hrow'}="${x.dt}"`}><td>${fmtDate(x.dt)}</td><td class="hwrap">${esc(ho ? AR_HAND.code : qc ? QC_FORM.code : docCode())}<small>${esc(ho ? adHandName(x.k) : qc ? QC_FORM.name : fName)}</small></td>
        <td>${s ? s.filled+'/24' : '–'}</td><td>${(ho ? '' : qc ? qBad[x.dt] : s.warnHours) || '–'}</td><td title="${esc(tip)}"><span class="hst ${CL[x.type]}">${TY[x.type]}</span></td><td>${at[0]}</td><td>${at[1]}</td>
        <td><div class="dact"><button type="button" class="btn hico" data-hrowbtn title="ดูเอกสาร" aria-label="ดูเอกสาร">${ic('<path d="m9 5 7 7-7 7"/>', 1.9)}</button></div></td></tr>`; }).join('');
  return `<div class="tbwrap"><table class="tb htb"><thead><tr><th>วันที่</th><th>รหัส/ชื่อฟอร์ม</th><th>บันทึก</th><th>เกินเกณฑ์</th><th>สถานะ / ขั้น</th><th>ส่งเมื่อ</th><th>เวลา</th><th style="text-align:right">เปิด</th></tr></thead><tbody>
    ${body || `<tr><td colspan="8" class="muted" style="padding:40px;text-align:center">${list ? 'ไม่พบประวัติในช่วงที่เลือก' : 'ยังไม่มีประวัติการแก้ไขหรือการตีกลับ'}</td></tr>`}</tbody></table></div>`;
}
/* ออฟฟิศ: หน้า ตรวจและติดตามเอกสาร · หน้าตาเดียวกับหน้า "เอกสาร WIP1" ของพนักงาน (การ์ด + แถบค้นหาแถวเดียว + ตาราง) */
function renderAdTrk(){
  adNav();
  if (adArch) return renderArch();
  const el = $('#adTrk'), pd = prodDateOf(now()); if (adHandOpen(el)) return;
  const CARDS = [['rv','รอตรวจ','<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'],['done','ตรวจแล้ว','<path d="M20 6 9 17l-5-5"/>'],['ret','ตีกลับ','<path d="M9 14 4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/>'],['hist','ประวัติ','<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l3 2"/>']];   /* การ์ดสรุป (กดเพื่อกรอง) · ประวัติ = การแก้ไข/ตีกลับ */
  if (!CARDS.some(c=>c[0]===atJob)) atJob = 'rv';
  const wf = ((store.adm && store.adm.forms) || []).find(f=>f.id==='wip1') || {}, fName = wf.name || 'WIP1 บันทึกการควบคุม Work in-process 1';
  const only = k => !atForm || atForm===k, W = only('wip1') ? homeDocs() : [], Q = only('qc') ? adQcDocs() : [], HO = only('hand') ? adHandDocs() : [];   /* เอกสาร 3 แบบในรายการเดียว: WIP1 + ผลตรวจ QC + ใบส่งกะของหัวหน้างาน */
  if (!atPick || atPick===pd) DPX.atHome = atPick===null ? pd : atPick;   /* จุดที่ปุ่มยกเลิกการค้นหาพากลับ */
  if (atPick===null) atPick = pd;   /* เริ่มที่วันนี้ · วันอื่น/เดือน/ช่วงวันที่เลือกในปฏิทิน */
  const q = atQ.trim().toLowerCase(), isoT = a => { if (!a) return ['–','–']; const d = new Date(a); return [fmtDate(ymd(d)), d.toTimeString().slice(0,5)]; };
  const wst = x => x.adRv ? ['done', getDoc(x.dt).adFwd ? 'ส่งหัวหน้าแผนกแล้ว' : 'ตรวจแล้ว'] : x.adRet ? ['ret', 'ตีกลับ → '+x.adRet.toName] : x.retAny ? ['ret', 'ถูกตีกลับ']
    : x.open && !x.hsent ? ['todo', 'กำลังบันทึก'] : !x.hsent ? ['wait', 'รอหัวหน้ากะส่ง'] : ['sent', 'รอพนักงานสำนักงานตรวจ'];
  const qst = x => x.st==='final' ? ['done', 'อนุมัติครบแล้ว'] : x.st==='returned' ? ['ret', x.recall ? 'QC ดึงกลับไปแก้' : 'ตีกลับ → QC'] : ['wait', 'รอหัวหน้าแผนก QC อนุมัติ'];   /* 22/12: ออฟฟิศไม่มีขั้นตรวจรับเอกสาร QC แล้ว */
  const qBad = Q.length ? adQcBad() : {};
  const docs = [...W.map(x=>({ qc:0, dt:x.dt, job:j=>adJobOf(x, j), code:docCode(), name:fName, rec:`${x.s.filled}/24`, bad:x.s.warnHours || '', st:wst(x), at:!x.open && x.s.last ? x.s.last : '', open:1, btn:'ตรวจ' })),
    ...Q.map(x=>({ qc:1, dt:x.dt, job:j=>adQcJob(x, j), code:QC_FORM.code, name:QC_FORM.name, rec:'–', bad:qBad[x.dt] || '', st:qst(x), at:x.rvAt || x.at || '', open:1, btn:'ดู' })), ...HO];
  /* การ์ดนับทุกวัน (เหมือนหน้าพนักงาน) · ตารางตามวันที่เลือก · พิมพ์ค้นหา = หาจากทุกวัน */
  const inJob = docs.filter(x=>x.job(atJob)), list = inJob.filter(x=>pickHit(x.dt, atPick, q) && qHit(q, x.dt, [x.code, x.name, x.hk ? 'ส่งกะ' : x.qc ? 'QC' : 'WIP1']))
    .sort((a,b)=>b.dt.localeCompare(a.dt) || (a.hk ? 2 : a.qc)-(b.hk ? 2 : b.qc) || (a.hk ? b.hk.localeCompare(a.hk) : 0));
  /* ประวัติ: รายการเหตุการณ์ (กรองเอกสาร/วันผลิต/ค้นหา/ประเภท เหมือนตารางเอกสาร) */
  const HY = adHist().filter(x=>!atForm || x.form===atForm), isH = atJob==='hist';
  const hList = !isH ? [] : HY.filter(x=>(!atHt || x.type===atHt) && pickHit(x.dt, atPick, q) && (qHit(q, (x.at || '').slice(0,10), []) && !!q || qHit(q, x.dt, [x.form==='hand' ? AR_HAND.code+' '+adHandName(x.k)+' ส่งกะ' : x.form==='qc' ? QC_FORM.code+' '+QC_FORM.name+' QC' : docCode()+' WIP1 '+fName, x.h, x.who.join(' '), x.why, x.to || '', (x.det || []).map(d=>d.k).join(' '), { edit:'แก้ไข', late:'ย้อนหลัง', ret:'ตีกลับ' }[x.type]])));
  const src = isH ? hList : list;
  const per = 10, pages = Math.max(1, Math.ceil(src.length/per)); if (atPg >= pages) atPg = pages-1;
  const rows = list.slice(atPg*per, atPg*per+per), hRows = hList.slice(atPg*per, atPg*per+per);
  const ic = (d, w=1.8) => `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
  el.innerHTML = `<div class="hstats">${CARDS.map(([k,t,d])=>`<button type="button" class="hstat ${atJob===k?'on':''}" data-atjob="${k}"><span class="t">${ic(d)}${t}</span><b>${k==='hist' ? HY.length : docs.filter(x=>x.job(k)).length}<span>${k==='hist' ? 'รายการ' : 'ใบ'}</span></b></button>`).join('')}</div>
    <div class="card hpanel">
      <div class="htools">
        <label class="dsearch">${ic('<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>', 2)}<input id="atQ" type="search" placeholder="ค้นหาวันที่ ชื่อฟอร์ม หรือรหัสฟอร์ม" value="${esc(atQ)}" aria-label="ค้นหาเอกสาร"></label>
        <select id="atForm" aria-label="เลือกเอกสาร">${[['','ทุกเอกสาร'],['wip1','WIP1'],['qc','ผลตรวจ QC'],['hand','ส่งกะหัวหน้างาน']].map(([k,t])=>`<option value="${k}" ${k===atForm?'selected':''}>${t}</option>`).join('')}</select>
        ${isH ? `<select id="atHt" aria-label="เลือกประเภทประวัติ">${[['','ทุกประเภท'],['edit','แก้ไข'],['ret','ตีกลับ'],['late','บันทึกย้อนหลัง']].map(([k,t])=>`<option value="${k}" ${k===atHt?'selected':''}>${t}</option>`).join('')}</select>` : ''}
        ${clrBtn('at', atQ, atPick, DPX.atHome)}${dayBox('atPick', atPick, (isH ? HY : inJob).map(x=>x.dt), pd)}
      </div>
      ${isH ? adHistTable(HY.length, hRows, ic, fName, qBad) : `<div class="tbwrap"><table class="tb htb"><thead><tr><th>วันที่</th><th>รหัส/ชื่อฟอร์ม</th><th>บันทึก</th><th>เกินเกณฑ์</th><th>สถานะ / ขั้น</th><th>ส่งเมื่อ</th><th>เวลา</th><th style="text-align:right">เปิด</th></tr></thead><tbody>
      ${rows.length ? rows.map(x=>{ const a = isoT(x.at), rv = x.job('rv'); return `<tr class="${x.open ? 'hrow' : ''}" ${x.hk ? `data-hcopen="${x.hk}"` : x.open ? (x.qc ? 'data-qcopen' : 'data-hrow')+`="${x.dt}"` : ''}><td>${fmtDate(x.dt)}</td><td class="hwrap">${esc(x.code)}<small>${esc(x.name)}</small></td>
        <td>${x.rec}</td><td>${x.bad || '–'}</td><td><span class="hst ${x.st[0]}">${esc(x.st[1])}</span></td><td>${a[0]}</td><td>${a[1]}</td>
        <td><div class="dact">${!x.open ? '<span class="muted">–</span>' : `<button type="button" class="btn hico" data-hrowbtn title="${rv ? 'ตรวจเอกสาร' : 'ดูเอกสาร'}" aria-label="${rv ? 'ตรวจเอกสาร' : 'ดูเอกสาร'}">${ic('<path d="m9 5 7 7-7 7"/>', 1.9)}</button>`}</div></td></tr>`; }).join('')
        : `<tr><td colspan="8" class="muted" style="padding:40px;text-align:center">${!q && inJob.length ? `${atPick===pd ? 'วันนี้' : 'ช่วงที่เลือก'}ไม่มีเอกสาร · มีของวันอื่น ${inJob.length} ใบ` : q ? 'ไม่พบเอกสาร' : { rv:'ไม่มีเอกสารรอตรวจ', done:'ยังไม่มีเอกสารที่ตรวจแล้ว', ret:'ไม่มีเอกสารที่ตีกลับ' }[atJob]}</td></tr>`}
      </tbody></table></div>`}
      <div class="hfoot"><span class="muted">หน้า ${atPg+1} / ${pages}</span><div class="grow"></div><button type="button" class="btn" data-atpg="-1" ${atPg?'':'disabled'}>ก่อนหน้า</button><button type="button" class="btn" data-atpg="1" ${atPg<pages-1?'':'disabled'}>ถัดไป</button></div>
    </div>`;
}
document.addEventListener('click', e=>{
  const b = e.target.closest('#adTrk [data-atjob],#adTrk [data-atpg]'); if (!b) return;
  if (b.dataset.atjob){ atJob = b.dataset.atjob; atHt = ''; atPick = ''; atQ = ''; }   /* กดการ์ด = โชว์เอกสารของการ์ดนั้นครบทุกวัน ตรงกับตัวเลขบนการ์ด */
  atPg = b.dataset.atpg ? atPg + +b.dataset.atpg : 0; renderAdTrk();
});
document.addEventListener('click', e=>{ const i = e.target.closest('#adTrk .dfx input, #arFull .dfx input'); if (i){ try { i.showPicker(); } catch(_){} } });   /* กดตรงไหนของช่องวันที่ก็เปิดปฏิทิน */
DPX.at = () => { atQ = ''; atPick = DPX.atHome; atPg = 0; renderAdTrk(); };
document.addEventListener('input', e=>{ if (e.target.id!=='atQ') return; atQ = e.target.value; atPg = 0; const pos = e.target.selectionStart; renderAdTrk(); const i = $('#atQ'); i.focus(); i.setSelectionRange(pos, pos); });
document.addEventListener('change', e=>{ if (e.target.id==='atHt'){ atHt = e.target.value; atPg = 0; return renderAdTrk(); } if (e.target.id==='atForm'){ atForm = e.target.value; atPg = 0; renderAdTrk(); } if (e.target.id==='atPick'){ atPick = e.target.value; atPg = 0; renderAdTrk(); } });

const CW = 560, CH = 230, PL = 44, PR = 12, PT = 12, PB = 28;
function niceTicks(lo, hi, n){
  const raw = (hi-lo)/n || 1, mag = Math.pow(10, Math.floor(Math.log10(raw))), step = [1,2,2.5,5,10].map(m=>m*mag).find(s=>s>=raw);
  const a = Math.floor(lo/step)*step, out = []; for (let v=a; v<=hi+step*0.999; v+=step) out.push(+v.toFixed(6)); return out;
}
function chartScale(c){
  const all = c.series.flatMap(s=>s.values).filter(v=>v!=null);
  if (c.ref!=null) all.push(c.ref); if (c.band) all.push(...c.band);
  let lo = Math.min(...all), hi = Math.max(...all);
  if (c.type==='bar') lo = Math.min(0, lo); else { const p = (hi-lo)*0.1 || 1; lo -= p; hi += p; }
  const ticks = niceTicks(lo, hi, 4); lo = ticks[0]; hi = ticks[ticks.length-1];
  return { ticks, y: v => PT + (1-(v-lo)/(hi-lo))*(CH-PT-PB) };
}
function chartSvg(c, hrs){
  const sc = chartScale(c), n = hrs.length, bw = (CW-PL-PR)/n, x = i => PL + bw*(i+0.5);
  let g = '';
  for (const t of sc.ticks) g += `<line x1="${PL}" x2="${CW-PR}" y1="${sc.y(t)}" y2="${sc.y(t)}" stroke="var(--grid)"/><text x="${PL-8}" y="${sc.y(t)+4}" text-anchor="end">${+t.toFixed(3)}</text>`;
  if (c.band) g += `<rect x="${PL}" width="${CW-PL-PR}" y="${sc.y(c.band[1])}" height="${sc.y(c.band[0])-sc.y(c.band[1])}" fill="#E3F0D3" opacity=".8"/>`;
  if (c.ref!=null) g += `<line x1="${PL}" x2="${CW-PR}" y1="${sc.y(c.ref)}" y2="${sc.y(c.ref)}" stroke="var(--danger)" stroke-dasharray="5 4" stroke-width="1.5"/>`;
  hrs.forEach((h,i)=> g += `<text x="${x(i)}" y="${CH-8}" text-anchor="middle">${h}</text>`);
  if (c.type==='bar'){
    const m = c.series.length, gw = Math.min(bw*0.62, 60), w = gw/m - 2;
    c.series.forEach((s,si)=>s.values.forEach((v,i)=>{ if (v==null) return; const x0 = x(i)-gw/2+si*(w+2), y0 = sc.y(Math.max(v,0)), y1 = sc.y(0), hh = y1-y0;
      if (hh<=0) return; const r = Math.min(4, hh, w/2);
      g += `<path d="M${x0},${y1} V${y0+r} q0,-${r} ${r},-${r} h${w-2*r} q${r},0 ${r},${r} V${y1} Z" fill="${s.color}"/>`; }));
  } else {
    c.series.forEach(s=>{
      let path = '', pen = false;
      s.values.forEach((v,i)=>{ if (v==null){ pen=false; return; } path += (pen?'L':'M')+x(i)+','+sc.y(v); pen = true; });
      g += `<path d="${path}" fill="none" stroke="${s.color}" stroke-width="2" stroke-linejoin="round"/>`;
      s.values.forEach((v,i)=>{ if (v==null) return; const bad = (c.badBelow!=null && v<c.badBelow) || (c.band && (v<c.band[0]||v>c.band[1]));
        g += `<circle cx="${x(i)}" cy="${sc.y(v)}" r="${bad?5:4}" fill="${bad?'var(--danger)':s.color}" stroke="#fff" stroke-width="2"/>`; });
    });
  }
  g += `<line class="cross" x1="0" x2="0" y1="${PT}" y2="${CH-PB}" stroke="var(--strong)" opacity="0"/>`;
  return `<svg viewBox="0 0 ${CW} ${CH}" preserveAspectRatio="none" role="img" aria-label="${esc(c.title)}">${g}<rect x="${PL}" y="0" width="${CW-PL-PR}" height="${CH}" fill="transparent"/></svg>`;
}
function bindTip(c, hrs){
  const box = document.getElementById(c.id), svg = box.querySelector('svg'), tip = box.querySelector('.tip'), cross = svg.querySelector('.cross');
  const n = hrs.length, bw = (CW-PL-PR)/n;
  svg.addEventListener('mousemove', e=>{
    const rc = svg.getBoundingClientRect(), vx = (e.clientX-rc.left)/rc.width*CW, i = Math.max(0, Math.min(n-1, Math.floor((vx-PL)/bw)));
    const cx = PL + bw*(i+0.5); cross.setAttribute('x1',cx); cross.setAttribute('x2',cx); cross.setAttribute('opacity',1);
    tip.innerHTML = `<b>${hrs[i]}</b>` + c.series.map(s=>`<div><span class="sw" style="background:${s.color}"></span>${esc(s.name)}: <span class="mono">${s.values[i]==null?'–':fx(s.values[i],c.dp)}</span> ${esc(c.unit)}</div>`).join('');
    tip.style.opacity = 1;
    const bx = box.getBoundingClientRect();
    tip.style.left = Math.min(e.clientX - bx.left + 14, bx.width - tip.offsetWidth - 8)+'px'; tip.style.top = (e.clientY - bx.top - 10)+'px';
  });
  svg.addEventListener('mouseleave', ()=>{ tip.style.opacity = 0; cross.setAttribute('opacity',0); });
}

