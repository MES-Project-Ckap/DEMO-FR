/* =====================================================================
   บันทึกการผลิต · ชั่วโมงตามเวลาจริง · แสดงเฉพาะช่องที่พนักงานกรอก
   ===================================================================== */
/* เฉพาะช่องสีเหลืองในไฟล์ Excel (ช่องที่พนักงานกรอก) · ช่องสีขาวเป็นสูตร ระบบคำนวณเองและไม่แสดงในฟอร์ม */
/* ช่องเหลือง = พนักงานกรอก · ช่องเทา (calc) = ช่องสูตรสีขาวใน Excel ระบบคำนวณให้ · qc = ช่องเขียวของ QC (ดึงผลจาก QC) */
const recOn = r => r.recStatus==='ReCirculate';
const FORM = [
  { no:1, short:'T103 รับน้ำแป้ง', guide:'กรอกเวลาเริ่ม Run · มิเตอร์ T245 · %DS และ pH', rows:[
    { label:'เวลา Run จริง', fields:[ {k:'runStart',label:'เริ่มต้น',type:'time',req:1}, {k:'runEnd',label:'สิ้นสุด',lock:1} ] },
    { label:'T103', fields:[ {k:'material',label:'วัตถุดิบ',type:'material',req:1,span:2}, {k:'batchST',label:'Batch ST',type:'text'} ] },
    { label:'Meter 1 (T245)', fields:[ {k:'m1s',label:'เริ่มต้น',unit:'m³',req:1,dp:3}, {k:'m1e',label:'สิ้นสุด',unit:'m³',req:1,dp:3}, {k:'m3_103',label:'m³',calc:1,unit:'m³'} ] },
    { label:'%DS T245', fields:[ {k:'ds245',label:'%DS T245',unit:'%',req:1}, {k:'sg245',label:'Sg.',calc:1}, {k:'tds103',label:'TDS',calc:1} ] },
    { label:'pH', fields:[ {k:'phsv',label:'pHSV',req:1}, {k:'phsp',label:'pHsp',req:1}, {k:'phBatch',label:'batch',type:'text'} ] },
    { label:'Decision dosing', fields:[ {k:'naoh',label:'NaOH',calc:1}, {k:'hcl',label:'HCl',calc:1} ] },
    { label:'ปริมาณที่เติม', fields:[ {k:'naohL',label:'NaOH',unit:'ลิตร'}, {k:'hclL',label:'HCl',unit:'ลิตร'} ] },   /* ไม่มีคอลัมน์ในใบ WIP1 (ไม่อยู่ใน FIELDS) · ไปออกที่รายงาน WIP 1 */
    { label:'QC / Flow', fields:[ {k:'phqc',label:'pHQC',qc:1}, {k:'phdif',label:'∆QC-SP',calc:1}, {k:'flow103',label:'Flow',unit:'m³/hr',req:1} ] },
  ] },
  { no:2, short:'เอนไซม์', guide:'เลือกยี่ห้อเอนไซม์ · จดระดับถังก่อนและหลังเติม', rows:[
    { label:'ชนิด', fields:[ {k:'brand',label:'Brand Alpha amylase',type:'brand',req:1,span:2}, {k:'k',label:'ค่า K',req:1}, {k:'dosage',label:'Dosage',calc:1,unit:'kg/TDS'} ] },
    { label:'ระดับถังเอนไซม์', fields:[ {k:'aaBefore',label:'ก่อน',unit:'ลิตร',req:1}, {k:'aaAfter',label:'หลัง',unit:'ลิตร',req:1} ] },
    { label:'Added Litres', fields:[ {k:'cal',label:'Cal',calc:1}, {k:'actual',label:'Actual',calc:1,unit:'ลิตร'}, {k:'diff',label:'Diff',calc:1} ] },
  ] },
  { no:3, short:'T104', guide:'จดระดับถัง Flow และมิเตอร์ T104 · %DS ระบบดึงจากผล QC ให้', rows:[
    { label:'ถังและ Flow', fields:[ {k:'lvl104',label:'ระดับถัง',unit:'m³',req:1}, {k:'flow104',label:'Flow',unit:'m³/hr',req:1} ] },
    { label:'Meter', fields:[ {k:'m2s',label:'เริ่มต้น',unit:'m³',req:1,dp:3}, {k:'m2e',label:'สิ้นสุด',unit:'m³',req:1,dp:3}, {k:'m3_104',label:'m³',calc:1,unit:'m³'} ] },
    { label:'คุณภาพ', fields:[ {k:'target',label:'Target Type',type:'target',req:1}, {k:'ds104',label:'%DS',unit:'%',qc:1}, {k:'sg104',label:'Sg.',calc:1}, {k:'tds104',label:'TDS',calc:1} ] },
    { label:'Batch', fields:[ {k:'batchSap',label:'Batch sap',calc:1}, {k:'frBatch',label:'FR Batch MB1',calc:1}, {k:'sacNo',label:'Sac no.',calc:1} ] },
  ] },
  { no:4, short:'Recirculation', guide:'บันทึกสถานะถัง ปกติ หรือ วนกลับ · ถ้าวนกลับ เลือกเวลาเริ่ม ระบบคำนวณนาทีให้', rows:[ { label:'สถานะถัง', fields:[ {k:'recStatus',type:'rec',label:'มีการวนกลับไหม'}, {k:'recTime',label:'เวลาเริ่มวนกลับ',type:'time',showIf:recOn}, {k:'recDur',label:'ระยะเวลา',calc:1,unit:'นาที',showIf:recOn} ] } ] },
  { no:5, short:'ลงชื่อ', guide:'ระบบลงชื่อให้ตามบัญชีที่เข้าระบบ · ใส่หมายเหตุถ้ามี แล้วกดบันทึก', rows:[ { label:'ผู้บันทึก', fields:[ {k:'recorder',label:'ผู้บันทึก',me:1,span:2} ] },
    { label:'หมายเหตุ', fields:[ {k:'remark',label:'สิ่งที่พบในชั่วโมงนี้',type:'text',span:4} ] } ] },
];
const ALLF = FORM.flatMap(s=>s.rows.flatMap(r=>r.fields));
const FF = Object.fromEntries(ALLF.map(f=>[f.k,f]));
const isSys = f => f.calc || f.qc || f.lock || f.me;
const isNumF = f => !f.type && !isSys(f);
const REQ = FORM.flatMap(s=>s.rows.flatMap(r=>r.fields)).filter(f=>f.req).map(f=>f.k);
const CARRY = ['material','phsp','flow103','brand','k','flow104','target'];
/* ===== หน้ากรอกของพนักงานตามฟอร์มที่ออฟฟิศแก้ (เพิ่ม 22/12) =====
   EF() = FORM + layout ของฟอร์ม WIP1: คอลัมน์ที่ลบ → ไม่มีช่องให้กรอก · หัวคอลัมน์ที่เปลี่ยนชื่อ → ชื่อช่องเปลี่ยนตาม
   คอลัมน์ที่เพิ่ม → ช่องกรอกต่อจากคอลัมน์ทางซ้ายในกระดาษ ค่าเก็บที่ rows[h]['x_'+รหัสคอลัมน์] และแสดงในคอลัมน์นั้นของเอกสาร */
const xCols = () => ((formLayout() || {}).cols || []).filter(c=>c && c.k);
/* ชื่อคอลัมน์ที่เพิ่ม: ยังเป็นชื่อเริ่มต้น "คอลัมน์ใหม่ N" แต่ตั้งคำอธิบายไว้ → ใช้คำอธิบายเป็นชื่อ (หัวกระดาษ + หน้ากรอก) */
/* ช่องที่ไม่อยู่ใน FIELDS แต่ต้องเทียบค่าเดิม/ค่าใหม่ในประวัติ: คอลัมน์ที่เพิ่ม + ลิตร NaOH/HCl */
const xKeys = () => [...xCols().map(c=>'x_'+c.k), 'naohL', 'hclL'];
const xDef = c => !c || !String(c.name || '').trim() || /^คอลัมน์ใหม่\s*\d*$/.test(String(c.name).trim());
const xName = c => (xDef(c) && c && c.hint ? c.hint : (c && c.name) || 'คอลัมน์ใหม่').replace(/\s*\n\s*/g, ' ');
const xHint = k => { if (!String(k).startsWith('x_')) return ''; const c = xCols().find(c=>'x_'+c.k===k); return c && c.hint && !xDef(c) ? c.hint : ''; };   /* คำอธิบายที่ออฟฟิศตั้ง */
let flLabC = { k:'', m:{} };
function flLabels(L){   /* หัวคอลัมน์ล่างสุดของแต่ละช่อง (คอลัมน์เดียว) ที่ออฟฟิศแก้ข้อความ → { key ช่อง: ชื่อใหม่ } */
  const hdr = (L && L.hdr) || {}, key = JSON.stringify(hdr); if (!Object.keys(hdr).length) return {}; if (flLabC.k===key) return flLabC.m;
  const m = {}, keep = _date, keepH = _h;
  try { const tp = document.createElement('template'); tp.innerHTML = xlTableBase(keep || SAMPLE_DATE, { noLayout:1 }); const th = tp.content.querySelector('thead');
    if (th){ const rows = [...th.rows].slice(0, 5), G = flGrid(rows);
      FIELDS.forEach((f, i)=>{ for (let ri = rows.length-1; ri >= 0; ri--){ const c = G[ri] && G[ri][i]; if (!c || c.colSpan!==1) continue;
        const k = c.parentElement.rowIndex+':'+c.cellIndex, t = hdr[k]; if (t!=null && t.trim() && t.trim()!==c.textContent.trim()) m[f.k] = t.replace(/\s*\n\s*/g, ' ').trim(); break; } }); } }
  catch(e){ console.error('flLabels', e); }
  _date = keep; _h = keepH; flLabC = { k:key, m }; return m;
}
function EF(){
  const L = formLayout(); if (!L) return FORM;
  const hid = new Set((L.hideCols || []).map(Number).map(i=>FIELDS[i] && FIELDS[i].k).filter(Boolean)), ren = flLabels(L);
  const out = FORM.map(s=>({ ...s, rows: s.rows.map(r=>({ ...r, fields: r.fields.filter(f=>!hid.has(f.k)).map(f=>ren[f.k] ? { ...f, label:ren[f.k] } : f) })).filter(r=>r.fields.length) })).filter(s=>s.rows.length);
  /* คอลัมน์ที่เพิ่ม: ขึ้นต่อจากช่องของคอลัมน์ทางซ้ายในกระดาษ (ขั้นและกลุ่มเดียวกัน) · ตั้งหัวข้อไว้ = แยกกลุ่มถัดลงมาในขั้นเดียวกัน (26/12) */
  const od = flColOrder(L), left = [], find = k => { for (const s of out) for (const r of s.rows){ const i = r.fields.findIndex(f=>f.k===k); if (i >= 0) return { s, r, i }; } return null; }, keyOf = k => k[0]==='n' ? 'x_'+((L.cols[+k.slice(1)] || {}).k) : (FIELDS[+k] || {}).k;
  od.forEach((o, n)=>{ if (o[0]!=='n') return; const c = L.cols[+o.slice(1)]; if (!c || !c.k) return;
    const f = { k:'x_'+c.k, label:xName(c), type:'text', x:1, ph:xDef(c) ? '' : (c.hint || '') }, g = (c.grp || '').trim().replace(/\s*\n\s*/g, ' '); let p = null, after = 1;
    for (let i = n-1; i >= 0 && !p; i--) p = find(keyOf(od[i])); if (!p){ after = 0; for (let i = n+1; i < od.length && !p; i++) p = find(keyOf(od[i])); }
    if (!p) return left.push(f);
    if (!g || p.r.label===g) return p.r.fields.splice(p.i+after, 0, f);
    p.s.rows.splice(p.s.rows.indexOf(p.r)+after, 0, { label:g, fields:[f] }); });
  if (left.length) out.push({ short:'ข้อมูลเพิ่มเติม', guide:'ช่องที่พนักงานสำนักงานเพิ่มในฟอร์ม · กรอกถ้ามี', rows:[{ label:'ช่องที่เพิ่ม', fields:left }] });
  return out.map((s, i)=>({ ...s, no:i+1 }));
}
const reqK = () => { const v = new Set(EF().flatMap(s=>s.rows.flatMap(r=>r.fields)).filter(f=>f.req).map(f=>f.k)); return REQ.filter(k=>v.has(k)); };

let draft = null, draftKey = '', dirty = false, etab = 0, reviewOpen = false, editing = false, touched = new Set();
function tabState(s){
  const fs = [...s.rows.flatMap(r=>r.fields), ...(s.more||[])].filter(f=>!isSys(f)), h = entSlot().hour;
  if (fs.length && fs.every(f=>f.x)) return fs.some(f=>draft[f.k]!=null && draft[f.k]!=='') ? 'done' : '';   /* ขั้นข้อมูลเพิ่มเติม (ไม่บังคับ) */
  if (fs.some(f=>errOf(f.k, draft))) return 'warn';
  if (fs.some(f=>F[f.k] && warnOf(F[f.k], draft, h))) return 'warn';
  const need = fs.filter(f=>f.req); if (!need.length) return draft.recStatus ? 'done' : '';
  const n = need.filter(f=>draft[f.k]!=null && draft[f.k]!=='').length;
  return n===need.length ? 'done' : n ? 'part' : '';
}
function etabsHtml(){ const ST = { done:'กรอกครบแล้ว', part:'กรอกบางส่วน', warn:'มีค่าต้องตรวจ', '':'ยังไม่กรอก' };
  return EF().map((s,i)=>{ const st = tabState(s); return `<button class="etab ${i===etab?'on':''} st-${st||'none'}" data-etab="${i}"><span class="no">${st==='done'&&i!==etab?'✓':s.no}</span><span class="et"><b>${esc(s.short)}</b><small>${ST[st]}</small></span></button>`; }).join(''); }
function curSlot(){ const n = now(); return { date: prodDateOf(n), hour: slotOf(n), n }; }
/* ชั่วโมงที่หน้า "บันทึกการผลิต" กำลังกรอก: ปกติ = ชั่วโมงปัจจุบัน · เลือกชั่วโมงที่ผ่านมาแล้วได้ (บันทึกย้อนหลัง) */
let entryPick = null;
function entSlot(){ const c = curSlot();
  if (entryPick && (entryPick.date < c.date || (entryPick.date===c.date && HOURS.indexOf(entryPick.hour) < HOURS.indexOf(c.hour)))) return { date:entryPick.date, hour:entryPick.hour, n:c.n };
  entryPick = null; return c; }
const isEditSaved = () => { try { const { date, hour } = entSlot(); return !!editing && hasData(getDoc(date).rows[hour]); } catch(e){ return false; } };   /* กำลังแก้ชั่วโมงที่บันทึกแล้ว */
const isLate = () => !!entryPick && entSlot()!==null && (entSlot().hour!==curSlot().hour || entSlot().date!==curSlot().date);
/* ตัดรอบตามกะ (27/12 ผู้ใช้สั่ง): พนักงานเข้าดูได้ทุกเวลา แต่กรอก/แก้ได้เฉพาะชั่วโมงของกะตัวเอง (หมดกะแล้วยังบันทึกย้อนหลังของกะตัวเองได้)
   แถวที่ตัวเองบันทึก หรือแถวที่ถูกตีกลับ แก้ได้เสมอ · ปิดกติกานี้: ENTRY_SHIFT = false */
const ENTRY_SHIFT = true;
const entEarly = (date, hour) => { const k = date+'|'+shiftOf(hour, date).id; return covMine(k) && (now() < covAt(k) || !!covHold(k)); };   /* ควบไว้แล้ว แต่ยังไม่ถึงเวลา หรือยังไม่ส่งใบกะก่อน = ห้ามกรอก */
/* กะถัดไปรับกะแล้ว = ดูได้อย่างเดียว ห้ามกรอก ห้ามแก้ (27/12 ผู้ใช้สั่ง) · แถวที่หัวหน้างานตีกลับยังแก้ได้ตามเดิม */
const entRecv = (date, hour) => !!(HD()[date+'|'+shiftOf(hour, date).id] || {}).recvBy;
/* ส่งกะแล้ว (รอตรวจ หรือสำเร็จ) = ห้ามกรอก ห้ามแก้ค่าของกะนั้น ทุกบทบาทที่ส่งกะ · ตรวจไม่ผ่าน = แก้ได้ (27/12 ผู้ใช้สั่ง) */
const entSent = (date, hour) => ['wait','ok'].includes(hcSt(HD()[date+'|'+shiftOf(hour, date).id]));
/* ส่งกะแล้วและควบกะถัดไปไว้ แต่ยังไม่ถึงเวลากะที่ควบ = ดูได้อย่างเดียว (27/12 ผู้ใช้สั่ง) */
const entAhead = (date, hour) => { const k = date+'|'+shiftOf(hour, date).id, n = nextKeyOf(k); return !!(HD()[k] || {}).at && covMine(n) && now() < covAt(n); };
function entLock(date, hour){
  if (!ENTRY_SHIFT || myRole().id!=='op' || !me().sh) return false; const k = date+'|'+shiftOf(hour, date).id;
  if (entSent(date, hour) || entRecv(date, hour) || entAhead(date, hour)) return !opRets(date).includes(hour);
  if (handOwnK(k) && !entEarly(date, hour)) return false;   /* กะตัวเอง กะที่ควบ (ถึงเวลาแล้ว) หรือกะ 4-5 */
  const r = getDoc(date).rows[hour]; return !(hasData(r) && (r._by===me().id || opRets(date).includes(hour)));
}
/* ควบกะไว้แต่ใบของกะก่อนหน้ายังไม่ส่ง: หน้าบันทึกเปิดชั่วโมงของกะนั้นให้กรอก/แก้เลย ไม่ขึ้นการ์ดบังฟอร์ม (27/12 ผู้ใช้สั่ง) · ชั่วโมงแรกที่ยังไม่บันทึก หรือชั่วโมงสุดท้ายของกะ */
function entHeld(){
  if (myRole().id!=='op' || !me().sh) return null; const n = covNowK(), g = handGate(), k = covMine(n) && covHold(n) || (g && covMine(g) ? covHold(g) || g : ''); if (!k || (HD()[k] || {}).at) return null;
  const [date, sid] = k.split('|'), hs = shById(sid).hours.filter(h=>!entLock(date, h)), rows = getDoc(date).rows;
  return hs.length ? { date, hour:hs.find(h=>!hasData(rows[h])) || hs.at(-1) } : null;
}
/* วันนั้นมีชั่วโมงที่คนนี้กรอก/แก้ได้ไหม (ปุ่ม "แก้ไข" ในหน้าเอกสาร) */
const entAny = date => { const c = curSlot(), hs = date===c.date ? HOURS.slice(0, HOURS.indexOf(c.hour)+1) : HOURS; return hs.some(h=>!entLock(date, h)); };
/* หัวหน้างาน: แก้ค่าในแถวได้เฉพาะกะของตัวเองหรือกะที่ควบ · กะอื่นดูได้อย่างเดียว (27/12 ผู้ใช้สั่ง) */
const rowOwn = (date, hour) => !ENTRY_SHIFT || !me().sh || (!entSent(date, hour) && handOwnK(date+'|'+shiftOf(hour, date).id) && !entEarly(date, hour) && !entRecv(date, hour) && !entAhead(date, hour) && !(shWait() && date+'|'+shiftOf(hour, date).id===covNowK()));   /* ยังไม่ได้รับกะ = ตรวจเอกสารของกะนี้ไม่ได้ (28/12 ผู้ใช้สั่ง) */
/* กรอกไม่ได้: ไม่ขึ้นการ์ดบอกกะในหน้าบันทึก (27/12 ผู้ใช้สั่ง · บอกในหน้าส่งกะแล้ว) เหลือแค่ปุ่มบันทึกย้อนหลังของกะตัวเอง · ' ' = ล็อก แต่ไม่มีปุ่ม */
function entLockCard(date, hour, hs){   /* hs = ชั่วโมงที่ผ่านมาแล้วของวันนั้น */
  const hk = date+'|'+shiftOf(hour, date).id, hp = covMine(hk) && covHold(hk); if (hp) return covWaitCard(hp);
  const miss = shById(me().sh).hours.filter(h=>!entLock(date, h) && hs.includes(h) && !hasData(getDoc(date).rows[h]));
  return miss.length ? `<button type="button" class="btn" data-hhgo="${date}|${miss[0]}">บันทึกย้อนหลังวันผลิต ${fmtDate(date)} (ค้าง ${miss.length} ชั่วโมง)</button>` : ' ';
}
const LATE_WHY = ['เครื่องจักรขัดข้อง จดในกระดาษแล้วคีย์ภายหลัง', 'ลืมบันทึกตามเวลา', 'กรอกค่าผิด กลับมาแก้ไข', 'ระบบ/อินเทอร์เน็ตใช้งานไม่ได้', 'ติดงานหน้างาน'];
/* ค่าล่าสุดที่บันทึกไว้ก่อนชั่วโมงนี้ (ย้อนในวันเดียวกัน แล้วย้อนไปวันผลิตก่อนหน้า) */
function lastKnown(date, hour, key){
  const i = HOURS.indexOf(hour), rows = getDoc(date).rows;
  for (let j = i-1; j >= 0; j--){ const v = rows[HOURS[j]]?.[key]; if (v!=null && v!=='') return { v:String(v), where:`${HOURS[j]} วันนี้`, adjacent: j===i-1 }; }
  const pd = new Date(date+'T00:00:00'); pd.setDate(pd.getDate()-1);
  for (const d of [ymd(pd)].filter(d=>store.docs[d])){ /* วันผลิตก่อนหน้า 1 วัน: 07:00 ของเมื่อวานต่อกับ 08:00 วันนี้ */ const rr = store.docs[d].rows; for (let j = 23; j >= 0; j--){ const v = rr[HOURS[j]]?.[key]; if (v!=null && v!=='') return { v:String(v), where:`${HOURS[j]} วันผลิต ${fmtDate(d)}`, adjacent:false }; } }
  return null;
}
function makeDraft(date, hour){
  const d = getDoc(date), r = d.rows[hour];
  if (r) return structuredClone(r);
  const i = HOURS.indexOf(hour), p = i>0 ? d.rows[HOURS[i-1]] : null, x = { recStatus:'Normal', phsp:S().phspStd };
  if (p){ for (const k of CARRY) if (p[k]) x[k]=p[k]; if (p.aaAfter) x.aaBefore=p.aaAfter; }
  for (const [k,[ek]] of Object.entries(CONT)){ const lk = lastKnown(date, hour, ek); if (lk) x[k] = lk.v; }
  return applyQcLab(x, date, hour);
}

/* เตือนเมื่อค่าเริ่มต้นไม่ต่อจากค่าสิ้นสุดของชั่วโมงก่อน (ไม่นับเป็นค่าเกินเกณฑ์) */
const CONT = { m1s:['m1e','Meter T245 สิ้นสุด'], m2s:['m2e','Meter T104 สิ้นสุด'] };
function contMsg(k, r){
  if (!CONT[k]) return '';
  const { date, hour } = entSlot(), lk = lastKnown(date, hour, CONT[k][0]), v = num(r[k]);
  if (!lk || v==null) return '';
  const d = v - Number(lk.v);
  if (Math.abs(d) <= 1e-9) return '';
  if (Math.abs(d) < 0.1) return `ต่างจากค่าสิ้นสุดล่าสุด ${lk.v} อยู่ ${fx(Math.abs(d),2)} · อาจพิมพ์ตามเลขที่ปัดเศษ`;
  return d < 0 ? `น้อยกว่าค่าสิ้นสุดล่าสุด ${lk.v} (${lk.where})` : '';
}
/* ค่าเริ่มต้นมิเตอร์: makeDraft เติมค่าสิ้นสุดของชั่วโมงก่อนให้ · เป็นช่องปกติ แก้ได้เลย */
/* คำแนะนำใต้ช่องมิเตอร์เริ่มต้นที่ต้องกรอกเอง */
/* Recirculation: นาทีที่วนกลับในชั่วโมงนี้ = จากเวลาเริ่มวนกลับ ถึงสิ้นชั่วโมง
   เริ่มในชั่วโมงนี้ → 60 − นาทีที่เริ่ม · เริ่มก่อนชั่วโมงนี้ (ภายใน 12 ชม.) = วนต่อเนื่อง นับเต็ม 60 · เลยชั่วโมงนี้ = ผิด */
/* ประวัติแก้ไขของแถว · ข้อมูลเก่าที่มีแค่ _late ก็แปลงให้ */
function logOf(r){ if (!r) return []; if (r._log && r._log.length) return r._log; return r._late ? [{ at:r._late.at, by:r._late.by, type:r._late.edit ? 'edit' : 'late', why:r._late.why, f:[] }] : []; }
function recOff(r, h){ if (!r || r.recStatus!=='ReCirculate' || !/^\d{1,2}:\d{2}$/.test(r.recTime||'')) return null;
  const [a,b] = r.recTime.split(':').map(Number); return ((a*60+b) - Number(h.slice(0,2))*60 + 1440) % 1440; }
function recMin(r, h){ const d = recOff(r, h); if (d==null) return null; return d < 60 ? 60 - d : d >= 720 ? 60 : null; }
function meterHint(k){
  if (k==='recTime'){ const h = entSlot().hour, d = recOff(draft, h); if (d==null) return draft.recStatus==='ReCirculate' ? 'เลือกเวลาเริ่ม ระบบคำนวณนาทีให้' : '';
    return d < 60 ? `วนกลับ ${60-d} นาที (${draft.recTime}–${slotEnd(h)})` : d >= 720 ? `วนต่อเนื่องจากชั่วโมงก่อน · นับเต็ม 60 นาที` : ''; }
  if (!CONT[k]) return '';
  const { date, hour } = entSlot(), lk = lastKnown(date, hour, CONT[k][0]);
  return lk ? '' : 'ชั่วโมงแรก: กรอกค่าเต็มตามมิเตอร์ ทศนิยม 3 ตำแหน่ง เช่น 142265.090';
}
const slotEnd = h => HOURS[(HOURS.indexOf(h)+1)%24];
/* ค่าที่ผิดแน่นอน (สีแดง) · ต้องแก้ก่อนไปขั้นต่อไป */
function errOf(k, r){
  const f = FF[k]; if (!f || isSys(f) || (f.showIf && !f.showIf(r))) return '';
  const v = r[k], n = x => num(r[x]);
  if (isNumF(f) && v!=null && v!=='' && num(v)==null) return 'กรอกเป็นตัวเลขเท่านั้น';
  if (k==='recTime' && v && r.recStatus==='ReCirculate'){ const d = recOff(r, entSlot().hour); if (d!=null && d >= 60 && d < 720) return `เลยชั่วโมงนี้แล้ว (ต้องไม่เกิน ${entSlot().hour.slice(0,2)}:59)`; }
  if (k==='runStart' && v){ const h = entSlot().hour.slice(0,2); return v.slice(0,2)===h ? '' : `ต้องเป็นเวลาในชั่วโมงนี้ (${h}:00–${h}:59)`; }
  if ((k==='m1e' || k==='m2e') && n(k)!=null){ const st = n(k==='m1e'?'m1s':'m2s'); if (st!=null && n(k) < st) return `ต้องไม่น้อยกว่าค่าเริ่มต้น (${fmtN(st,3)})`; }
  if ((k==='ds245' || k==='ds104') && n(k)!=null && (n(k)<19 || n(k)>41)) return 'ค่า %DS ต้องอยู่ระหว่าง 19–41';
  if ((k==='phsv' || k==='phsp') && n(k)!=null && (n(k)<0 || n(k)>14)) return 'ค่า pH ต้องอยู่ระหว่าง 0–14';
  if ((k==='naohL' || k==='hclL') && n(k)!=null && n(k) < 0) return 'จำนวนลิตรต้องไม่ติดลบ';
  if (k==='aaAfter' && n('aaAfter')!=null && n('aaBefore')!=null && n('aaAfter') > n('aaBefore')) return 'ระดับหลังเติมต้องไม่มากกว่าก่อนเติม';
  return '';
}
/* ข้อความใต้ช่อง: ผิด (แดง) > เกินเกณฑ์ (ส้ม) > คำแนะนำ */
let needSet = new Set();   /* ช่องบังคับที่ยังว่างตอนกดบันทึก → ขึ้นแดง "ต้องกรอกช่องนี้" จนกว่าจะกรอก */
const isEmptyReq = k => { const f = FF[k]; if (!f || (f.showIf && !f.showIf(draft))) return false; const v = draft[k]; return v==null || v===''; };
function msgOf(k){
  if (needSet.has(k) && isEmptyReq(k)) return { c:'err need', t:'✕ ต้องกรอกช่องนี้ก่อนบันทึก' };
  const e = touched.has(k) ? errOf(k, draft) : ''; if (e) return { c:'err', t:'✕ '+e };
  const w = (F[k] ? warnOf(F[k], draft, entSlot().hour) : '') || contMsg(k, draft); if (w) return { c:'warn', t:'⚠ '+w };
  return { c:'', t: meterHint(k) || xHint(k) };
}
function sysVal(f){
  const h = entSlot().hour;
  if (f.calc){ _date = entSlot().date; const v = show(F[f.k], draft, h); return v===''||v==null ? '–' : v; }
  if (f.qc){ const sv = getDoc(entSlot().date).rows[h]; const v = (sv && sv[f.k]) || draft[f.k];
    if (v) return v;
    if (f.k!=='phqc') return 'รอผล QC';
    return sv && sv._qcReq ? 'ส่งให้ QC แล้ว · รอผล' : 'ส่งให้ QC อัตโนมัติเมื่อบันทึก'; }
  if (f.lock) return slotEnd(h);
  if (f.me){ const e = entSlot(); return entLock(e.date, h) ? '–' : me().name; }
  return '';
}
/* อัปเดตข้อความเตือนและค่าที่ระบบคำนวณในแท็บปัจจุบัน (ไม่วาดฟอร์มใหม่ ช่องที่กำลังพิมพ์ไม่หลุดโฟกัส) */
function refreshForm(){
  document.querySelectorAll('#formArea .f[data-f]').forEach(box=>{
    const f = FF[box.dataset.f]; if (!f) return;
    if (box.classList.contains('sys')){ const i = box.querySelector('input'); const v = sysVal(f); if (i.value!==v) i.value = v; return; }
    const m = msgOf(f.k), el = box.querySelector('.msg');
    box.classList.toggle('err', m.c.includes('err')); box.classList.toggle('need', m.c.includes('need')); box.classList.toggle('warn', m.c==='warn');
    if (el){ el.textContent = m.t; el.className = 'msg '+(m.c?'':'hint'); }
  });
  const t = $('#etabs'); if (t) t.innerHTML = etabsHtml();
}
function tabErrs(i){ const s = EF()[i]; return s ? s.rows.flatMap(r=>r.fields).filter(f=>errOf(f.k, draft)) : []; }
/* ตัวเลือกเวลาแบบ 24 ชม. (ชั่วโมง : นาที) ไม่มี AM/PM */
function timePick(attr, v){
  return `<div class="tpick" ${attr} data-v="${esc(v||'')}"><button type="button" class="tpbtn" aria-label="เลือกเวลา"><span class="tv ${v?'':'empty'}">${v?esc(v):'--:--'}</span><span>น.</span><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg></button></div>`;
}
function readPick(box){ return box ? (box.dataset.v || '') : ''; }
/* ป๊อปอัปเลือกเวลา 24 ชม.: กดครั้งเดียวเห็นชั่วโมงและนาทีพร้อมกัน · เลือกชั่วโมงแล้วเลือกนาที ปิดเอง */
let tpBox = null;
function tpSet(box, v){
  box.dataset.v = v; const tv = box.querySelector('.tv'); tv.textContent = v || '--:--'; tv.classList.toggle('empty', !v);
  if (box.dataset.hft){ f19Set(f19Of(hSel), box.dataset.hft, v); save(); box.closest('.tpw')?.classList.remove('err'); }
  if (box.dataset.tp){ draft[box.dataset.tp] = v; touched.add(box.dataset.tp); dirty = true; refreshForm(); updateDirty(); const e = errOf(box.dataset.tp, draft); if (e) toast('⚠ '+e); }
}
function tpRender(){
  const v = tpBox.dataset.v || '', [h,m] = v ? v.split(':') : ['',''], two = n => String(n).padStart(2,'0');
  const pop = $('#tpPop');
  pop.innerHTML = `<div class="prev ${v?'':'empty'}">${v?esc(v)+' น.':'--:-- น.'}</div><div class="cols"><div><div class="hd">ชั่วโมง</div><div class="col" data-c="h">${Array.from({length:24},(_,i)=>`<button type="button" data-h="${two(i)}" class="${two(i)===h?'on':''}">${two(i)}</button>`).join('')}</div></div>
    <div><div class="hd">นาที</div><div class="col" data-c="m">${Array.from({length:60},(_,i)=>`<button type="button" data-m="${two(i)}" class="${two(i)===m?'on':''}">${two(i)}</button>`).join('')}</div></div></div>
    <div class="ft"><button type="button" class="now" data-now="1">ใช้เวลาตอนนี้</button><button type="button" data-clr="1">ล้าง</button></div>`;
  const n = now(), sh = h || two(n.getHours()), sm = m || '00';
  const ch = pop.querySelector(`[data-h="${sh}"]`), cm = pop.querySelector(`[data-m="${sm}"]`);
  const ctr = (col, el) => { col.scrollTop = el.offsetTop - col.offsetTop - (col.clientHeight - el.offsetHeight)/2; };
  ctr(pop.querySelector('[data-c=h]'), ch); ctr(pop.querySelector('[data-c=m]'), cm);
}
function tpOpen(box){
  tpBox = box; const pop = $('#tpPop'); tpRender(); pop.classList.add('open');
  const r = box.getBoundingClientRect(), ph = pop.offsetHeight;
  const top = r.bottom + 6 + ph > innerHeight ? Math.max(8, r.top - ph - 6) : r.bottom + 6;
  pop.style.top = top+'px'; pop.style.left = Math.min(r.left, innerWidth - pop.offsetWidth - 8)+'px';
  tpRender();
}
function tpClose(){ $('#tpPop').classList.remove('open'); tpBox = null; }
document.addEventListener('click', e=>{
  const btn = e.target.closest('.tpbtn');
  if (btn){ const box = btn.closest('.tpick'); if (tpBox === box) tpClose(); else tpOpen(box); return; }
  const pop = e.target.closest('#tpPop');
  if (!pop){ if (tpBox) tpClose(); return; }
  if (!tpBox) return;
  const cur = tpBox.dataset.v || '', [h,m] = cur ? cur.split(':') : ['',''];
  const keep = () => [...pop.querySelectorAll('.col')].map(c=>c.scrollTop), restore = k => pop.querySelectorAll('.col').forEach((c,i)=>c.scrollTop=k[i]);
  const hb = e.target.closest('[data-h]'), mb = e.target.closest('[data-m]');
  if (hb){ const k = keep(); tpSet(tpBox, hb.dataset.h+':'+(m||'00')); tpRender(); restore(k); return; }
  if (mb){ tpSet(tpBox, (h || String(now().getHours()).padStart(2,'0'))+':'+mb.dataset.m); tpClose(); return; }
  if (e.target.closest('[data-now]')){ const n = now(); tpSet(tpBox, String(n.getHours()).padStart(2,'0')+':'+String(n.getMinutes()).padStart(2,'0')); tpClose(); return; }
  if (e.target.closest('[data-clr]')){ tpSet(tpBox, ''); tpClose(); return; }
  if (e.target.closest('[data-ok]')) tpClose();
}, true);
document.addEventListener('keydown', e=>{ if (e.key==='Escape' && tpBox) tpClose(); });
window.addEventListener('scroll', e=>{ if (tpBox && !(e.target.closest && e.target.closest('#tpPop'))) tpClose(); }, true);
/* ช่องตัวเลข: จำนวนเต็มไม่เกิน 6 หลัก ทศนิยมไม่เกิน 2 ตำแหน่ง (เช่น 123456.00) · ตัดส่วนเกินระหว่างพิมพ์ และเติมให้ครบ 2 ตำแหน่งเมื่อออกจากช่อง */
function cut2(v, dp=2){ const m = String(v).match(/^(-?)(\d*)(\.\d*)?(.*)$/); if (!m) return String(v); return m[1]+m[2].slice(0,6)+(m[3]?m[3].slice(0,dp+1):'')+m[4]; }
function fmtN(v, dp=2){ const t = String(v ?? '').trim(); if (!/^-?\d+(\.\d*)?$|^-?\.\d+$/.test(t)) return t; let [i,d=''] = t.split('.'); if (i===''||i==='-') i += '0'; return i+'.'+(d+'000').slice(0,dp); }
const fmt2 = v => fmtN(v, 2);
/* แสดงทศนิยมตามรูปแบบช่องใน Excel (เช่น Meter T104 = 142,265.1) แต่คำนวณจากค่าจริงที่กรอก (142265.09) */
function fmtDisp(v, dp){ const n = num(v); return n==null ? String(v ?? '') : n.toLocaleString('en-US', { minimumFractionDigits:dp, maximumFractionDigits:dp }); }
function fieldHtml(f){
  if (f.showIf && !f.showIf(draft)) return '';
  const sp = f.span ? ' span'+f.span : '', unit = f.unit ? `<span class="u">${esc(f.unit)}</span>` : '';
  if (isSys(f)){
    const tag = f.calc ? 'ระบบคำนวณ' : f.qc ? (draft && draft._qcFrom && draft[f.k] ? `ผลจาก QC ${draft._qcFrom}` : 'ผลจาก QC') : f.lock ? 'ต้นชั่วโมงถัดไป' : 'ตามบัญชีผู้ใช้';
    return `<div class="f sys${sp}" data-f="${f.k}"><label>${esc(f.label)} <span class="stag ${f.qc?'qc':''}">${tag}</span></label><div class="in ro"><input value="${esc(sysVal(f))}" class="${f.me?'':'mono'}" readonly tabindex="-1">${unit}</div></div>`;
  }
  const dp = f.dp || 2;
  const v = draft[f.k] ?? '', m = msgOf(f.k);
  if (f.type==='rec') return `<div class="f span2" data-f="${f.k}"><label>${esc(f.label)}</label><div class="toggle">${['Normal','ReCirculate'].map(t=>`<button type="button" data-rec="${t}" class="${(v||'Normal')===t?'on':''}">${t==='Normal'?'ปกติ (Normal)':'วนกลับ (ReCirculate)'}</button>`).join('')}</div></div>`;
  let ctl;
  if (f.type==='brand') ctl = `<select data-k="${f.k}"><option value="">– เลือก –</option>${S().brands.map(b=>`<option ${b.name===v?'selected':''}>${esc(b.name)}</option>`).join('')}</select>`;
  else if (f.type==='material') ctl = `<select data-k="${f.k}"><option value="">– เลือก –</option>${S().materials.map(t=>`<option ${t===v?'selected':''}>${esc(t)}</option>`).join('')}</select>`;
  else if (f.type==='target') ctl = `<select data-k="${f.k}"><option value="">– เลือก –</option>${S().targets.map(t=>`<option ${t===v?'selected':''}>${esc(t)}</option>`).join('')}</select>`;
  else if (f.type==='time') ctl = timePick(`data-tp="${f.k}"`, v);
  else if (f.type==='text') ctl = `<input data-k="${f.k}" value="${esc(v)}"${f.ph ? ` placeholder="${esc(f.ph)}"` : ''}>`;
  else ctl = `<input data-k="${f.k}" data-num="1" data-dp="${dp}" value="${esc(fmtN(v, dp))}" inputmode="decimal" class="mono">`;
  return `<div class="f ${m.c}${sp}" data-f="${f.k}"><label>${esc(f.label)}${f.req?'':' <small>· ถ้ามี</small>'}</label><div class="in">${ctl}${unit}</div><div class="msg ${m.c?'':'hint'}">${esc(m.t)}</div></div>`;
}

/* เดโม: เติมค่าตัวอย่างของชั่วโมงนี้ (จากใบตัวอย่าง Excel) ลงช่องที่พนักงานกรอก · ค่าเริ่มต้นมิเตอร์/ถังที่ต่อจากชั่วโมงก่อนคงไว้
   pHQC รอ QC ตรวจตามขั้นตอน · %DS T104 ดึงจากใบ QC · ยังต้องกดตรวจสอบแล้วบันทึกเองตามขั้นตอนปกติ */
function demoEntryFill(){
  const { hour } = entSlot(), src = (store.docs[SAMPLE_DATE] || { rows:{} }).rows, hs = HOURS.filter(h=>hasData(src[h]));
  if (!hs.length) return toast('ไม่มีข้อมูลตัวอย่าง');
  const r = hasData(src[hour]) ? src[hour] : src[hs[HOURS.indexOf(hour) % hs.length]];
  const dif = (a, b) => (num(b) || 0) - (num(a) || 0), blank = k => draft[k]==null || draft[k]==='';
  const br = S().brands.find(b=>b.name===r.brand) || S().brands[0];
  /* %DS T104 มาจาก QC: ถ้ายังไม่มีผล QC ให้ดึง ใส่ผล QC ตัวอย่างของชั่วโมงนี้ที่ใบ QC (ไม่ทับที่ QC กรอกเอง · ใบที่ส่งแล้วไม่แตะ) → Sg./TDS/Batch คำนวณต่อได้ */
  seedQcToday(); { const { date } = entSlot(), q = qcLab(date, hour), sh = store.qc.sheet[date] = store.qc.sheet[date] || {};
    if (!(q && q.ds) && !(sh[hour] && sh[hour]._by) && !((store.qc.sub || {})[date] || {}).st)
      sh[hour] = { ...(sh[hour] || {}), t104ds: (draft.target || r.target)==='GLS' ? '35.20' : '36.20', _by:'QC (ตัวอย่าง)', _at:new Date().toISOString() }; }
  Object.assign(draft, { runStart: hour.slice(0,2)+':02', material: draft.material || S().materials[0], 
    ds245: r.ds245, phsv: r.phsv, phsp: r.phsp || S().phspStd, flow103: r.flow103 || '15',
    brand: br.name, k: br.k, lvl104: r.lvl104, flow104: r.flow104 || '15', target: draft.target || r.target || 'Others', recStatus: 'Normal' });
  draft.naohL = V('naoh', draft)==='Open' ? '1.50' : ''; draft.hclL = V('hcl', draft)==='Open' ? '1.00' : '';   /* ลิตรสมมติ */
  if (blank('m1s')) draft.m1s = r.m1s; draft.m1e = (num(draft.m1s) + dif(r.m1s, r.m1e)).toFixed(3);
  if (blank('m2s')) draft.m2s = r.m2s; draft.m2e = (num(draft.m2s) + dif(r.m2s, r.m2e)).toFixed(3);
  if (blank('aaBefore')) draft.aaBefore = r.aaBefore; draft.aaAfter = String(num(draft.aaBefore) - dif(r.aaAfter, r.aaBefore));
  ALLF.forEach(f=>{ if (!isSys(f) && draft[f.k]!=null && draft[f.k]!=='') touched.add(f.k); });
  dirty = true; renderEntry(); toast(`เติมข้อมูลตัวอย่างชั่วโมง ${hour} แล้ว · กดต่อไปจนถึงลงชื่อ แล้วกดบันทึก`);
}
document.addEventListener('click', e=>{ if (e.target.closest('#formArea [data-edemo]')) demoEntryFill(); });
let guideOpen = true;
document.addEventListener('click', e=>{ if (e.target.closest('#formArea [data-gtog]')){ guideOpen = !guideOpen; renderEntry(); } });
//   /* แถบคำอธิบายขั้นตอน: พับเก็บ/แสดง */
function setHrMeta(){
  const m = document.getElementById('hrMeta'), pm = document.getElementById('pageMeta'), on = false;   /* ย้ายไปเป็นหัวข้อเหนือฟอร์มแล้ว */
  m.hidden = !on; pm.hidden = on; if (!on) return;
  const { date, hour } = curSlot(), sh = shiftOf(hour);
  m.innerHTML = `บันทึกของชั่วโมง <b class="mono">${hour}–${slotEnd(hour)} น.</b><span class="sep">·</span>${esc(sh.name)}`; m.title = 'วันผลิต '+fmtDate(date);
}
/* ปุ่มย้อนกลับ (27/12 ผู้ใช้สั่ง): กลับทีละขั้นในหน้าบันทึกของตัวเอง ไม่กระโดดไปเมนูเอกสาร WIP1
   กำลังแก้ไข → หน้าสรุปของชั่วโมงนั้น · เปิดมาจากเอกสาร → เอกสารใบนั้น · ชั่วโมงอื่น → ชั่วโมงปัจจุบัน · หน้าแรกของเมนู = ไม่มีปุ่ม */
function entBackTo(){
  const { date, hour } = entSlot(), c = curSlot(), hd = entHeld();
  if (isEditSaved()) return ['edit', `กลับไปชั่วโมง ${hour}–${slotEnd(hour)}`];
  if (entFrom) return ['doc', 'กลับไปเอกสารวันผลิต '+fmtDate(entFrom)];
  if ((date!==c.date || hour!==c.hour) && !(hd && hd.date===date && hd.hour===hour)) return ['now', 'กลับไปชั่วโมงปัจจุบัน'];
  return null;
}
function entBack(leave){
  const b = entBackTo(), { date, hour } = entSlot(); if (!b) return;
  if (b[0]==='doc'){ const d = entFrom; setView('docs'); return viewDoc(d); }   /* ค่าที่กรอกค้างไว้ยังอยู่ (draft) เหมือนกดเปลี่ยนเมนู */
  if (b[0]==='now' && dirty){ const c = curSlot(); return askHour(c.date, c.hour); }
  if (b[0]==='edit' && dirty && !leave) return qcPop(`<div class="hd"><h3>ยังไม่ได้บันทึกการแก้ไข</h3><span class="muted">ชั่วโมง ${hour}–${slotEnd(hour)}</span></div><div class="bd"><p style="margin:0;line-height:1.7">ถ้าย้อนกลับ สิ่งที่แก้ไว้จะหาย</p></div>
    <div class="ft"><button class="btn" data-qcx>อยู่หน้านี้ต่อ</button><button class="btn danger" data-entleave>ย้อนกลับโดยไม่บันทึก</button></div>`);
  if (b[0]==='now') entryPick = null; else draftKey = '';
  editing = false; dirty = false; renderEntry(); window.scrollTo(0, 0);
}
function renderEntry(){
  const { date, hour } = entSlot(); _date = date; setHrMeta(); if (typeof full24Label==='function') full24Label();
  const key = date+' '+hour;
  if (key !== draftKey){
    if (dirty && draftKey) toast(`หมดเวลาชั่วโมง ${draftKey.slice(11)} แล้ว ส่วนที่ยังไม่กดบันทึกจะไม่ถูกเก็บ`);   /* (ปกติไม่เกิด: tick ปักชั่วโมงเดิมไว้ให้กรอกต่อ) */
    draft = makeDraft(date, hour); draftKey = key; dirty = false; etab = 0; editing = false; touched = new Set();
  } else if (draft) applyQcLab(draft, date, hour);   /* QC เพิ่งกรอกผล → ดึงเข้าฟอร์มที่เปิดอยู่ */
  renderNow();
  const saved = getDoc(date).rows[hour];
  const cur = curSlot(), late = isLate();
  const pd = date===cur.date ? cur.date : date, pdHours = date===cur.date ? HOURS.slice(0, HOURS.indexOf(cur.hour)+1) : HOURS;
  const hSt = h=>{ const r = getDoc(pd).rows[h], ok = hasData(r), now_ = pd===cur.date && h===cur.hour; const ed = ok && (r._edits > 0 || logOf(r).some(x=>x.type==='edit')), bk = ok && (!!r._late || logOf(r).some(x=>x.type==='late'));   /* แก้ไข / บันทึกย้อนหลัง = สีเหลือง */
    return ok ? [ed || bk ? 'hyl' : 'hok', ed ? 'แก้ไขแล้ว' : bk ? 'บันทึกย้อนหลัง' : 'บันทึกแล้ว', now_] : now_ ? ['hnow', 'ชั่วโมงนี้', now_] : ['hno', 'ยังไม่บันทึก', now_]; };
  /* ดรอปดาวน์เลือกชั่วโมง แยกตามกะ · ล่าสุดอยู่บนสุด */
  const hOpt = h=>{ const x = hSt(h); return `<button type="button" role="option" aria-selected="${h===hour}" class="${x[0]==='hyl' ? 'yl' : ''}" data-hhgo="${pd}|${h}"><b>${h} – ${slotEnd(h)}</b><span class="${x[0]}">${x[1]}${x[2] && x[0]!=='hnow' ? ' · ชั่วโมงนี้' : ''}</span></button>`; };
  const bk = entBackTo();
  const head = `${saved ? opRetBar(date, hour) : ''}<div class="hx ${late ? 'late' : ''}"><div class="hxt">${bk ? `<button type="button" class="dvback" data-entback title="${bk[1]}" aria-label="ย้อนกลับ"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 6l-6 6 6 6"/></svg></button>` : ''}<span class="hxi"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg></span>
      <div><small>${late ? 'บันทึกย้อนหลัง' : 'บันทึกชั่วโมง'}</small><h2>${hour} – ${slotEnd(hour)}</h2></div>
      <div class="hxr">${late ? `<button type="button" class="hxb" data-hrnow>กลับชั่วโมงปัจจุบัน (${cur.hour})</button>` : ''}<span>${esc(shiftOf(hour, date, 'op').name)} · วันผลิต ${fmtDate(date)}</span>
      <div class="hxd" id="hrDd"><button type="button" class="hxs" data-hhdd aria-haspopup="listbox" aria-expanded="false" aria-label="เลือกชั่วโมง ตอนนี้ ${hour}–${slotEnd(hour)}">เลือกชั่วโมง<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9.5l6 6 6-6"/></svg></button>
        <div class="hxl" role="listbox" aria-label="เลือกชั่วโมง" hidden>${[...shiftsFor(pd, 'op')].reverse().map(x=>{ const hs = x.hours.filter(h=>pdHours.includes(h)).reverse(); return hs.length ? `<small>${esc(x.name)}</small>${hs.map(hOpt).join('')}` : ''; }).join('')}</div></div></div></div></div>`;
  if (wipOff()){ $('#formArea').innerHTML = `${head}<div class="card entoff" role="status"><h3>ฟอร์ม WIP1 ปิดใช้งานอยู่</h3><p>บันทึกหรือแก้ไขข้อมูลไม่ได้จนกว่าพนักงานสำนักงานจะเปิดใช้งานอีกครั้ง · ดูเอกสารเดิมได้ตามปกติ</p></div>`; renderToday(); renderShiftBar(); return; }
  if (saved && editing && entLock(date, hour)){ editing = false; dirty = false; draftKey = ''; }   /* เปิดแก้ค้างไว้แล้วส่งกะ = กลับเป็นดูอย่างเดียว */
  let ro = !saved && entLock(date, hour) ? entLockCard(date, hour, pdHours) : '';   /* กรอกไม่ได้ = ฟอร์มครบทุกช่องแบบดูอย่างเดียว เหมือนพนักงานทุกคน (27/12 ผู้ใช้สั่ง) */
  if (!ro){ const gk = !saved && !editing && date===cur.date && shiftOf(hour, date)===shiftOf(cur.hour, cur.date) && handGate();   /* 23/12: ยังไม่ได้รับกะ = ยังกรอกของกะนี้ไม่ได้ · กรอกย้อนหลังของกะก่อนและแก้แถวที่ตีกลับได้ตามเดิม */
    if (gk) ro = handGateCard(gk, 1); }
  if (saved && !editing){ $('#formArea').innerHTML = head + donePanel(date, hour, saved); renderToday(); renderShiftBar(); return; }
  const edS = isEditSaved();
  const roTop = ro.includes('data-grecv') ? ro : (ro.match(/<button[\s\S]*<\/button>/) || [''])[0];   /* เหลือเฉพาะใบส่งกะที่รอรับ หรือปุ่มที่ต้องกด */
  const lateBox = !ro && (late || edS) ? `<div class="latebox" id="lateBox">
      <div class="lbh"><span class="lbi">!</span><div><b>${edS ? 'แก้ไขข้อมูลที่บันทึกแล้ว' : 'บันทึกย้อนหลัง'}</b><small>${edS ? `ชั่วโมง ${hour}–${slotEnd(hour)} · ช่องที่แก้จะขึ้น<mark>สีเหลือง</mark>ในเอกสาร WIP1 · เก็บชื่อผู้แก้และหมายเหตุไว้ในประวัติ` : `ชั่วโมง ${hour}–${slotEnd(hour)} ผ่านไปแล้ว · แถวนี้จะขึ้น<mark>สีเหลือง</mark>ในเอกสาร WIP1`}</small></div></div>
      <div class="lbb"><div class="lbl">${edS ? 'หมายเหตุการแก้ไข' : 'เหตุผลที่บันทึกย้อนหลัง'} <span class="req">*</span> <small style="font-weight:400;color:var(--muted)">· แยกจากช่อง Remark ของชั่วโมง</small></div>
        <input id="lateMore" value="${esc(draft._lateMore || '')}" placeholder="เช่น เครื่องจักรขัดข้อง จดค่าในกระดาษแล้วมาคีย์ภายหลัง / กรอกค่าผิด กลับมาแก้ไข"></div></div>` : '';
  const EFm = EF(); if (etab >= EFm.length) etab = 0; const sec = EFm[etab], nx = EFm[etab+1];
  $('#formArea').innerHTML = `${head}${ro ? (roTop && `<div class="entro">${roTop}</div>`) : lateBox}<div class="card formcard${ro ? ' fro' : ''}">
    <div class="etabs" id="etabs">${etabsHtml()}</div>
    <div class="sguide"><span class="gno">ขั้นที่ ${etab+1}/${EFm.length}</span><div class="gtx"><b>${esc(sec.short)}</b><span>${esc(sec.guide||'')}</span></div>
      <div class="gnext">${nx?`ถัดไป › <b>${esc(nx.short)}</b>`:ro?'ดูได้อย่างเดียว':'ถัดไป › <b>กดบันทึก แล้วตรวจสอบก่อนยืนยัน</b>'}</div></div>
    <div class="etabbody"><div class="fsec">
      ${sec.rows.map(r=>{ const fs = r.fields.map(fieldHtml).join(''); return fs ? `<div class="frow"><div class="rl">${esc(r.label)}</div><div class="fields">${fs}</div></div>` : ''; }).join('')}
    </div></div>
    <div class="fbar">${ro ? '' : `<span class="note" id="dirtyNote"></span><button type="button" class="btn ghost demobtn" data-edemo title="เดโม: เติมค่าตัวอย่างจากใบ Excel ลงทุกช่องที่พนักงานต้องกรอก">⚡ เติมข้อมูลตัวอย่าง</button>`}<div class="grow"></div>
      ${editing?`<button class="btn big ghost" id="btnCancelEdit">ยกเลิกการแก้ไข</button>`:''}
      ${etab>0?`<button class="btn big" data-etab="${etab-1}">‹ ${esc(EFm[etab-1].short)}</button>`:''}
      ${nx?`<button class="btn big primary" data-etab="${etab+1}">ต่อไป: ${esc(nx.short)} ›</button>`
        :ro ? '' : `<button class="btn big primary" id="btnSave">${editing?'บันทึกการแก้ไข':'บันทึกข้อมูล'}</button>`}</div>
  </div>`;
  refreshForm(); if (ro) document.querySelectorAll('#formArea .etabbody :is(input,select,textarea,button)').forEach(x=>x.disabled = true); else updateDirty(); renderToday(); renderShiftBar();
}
/* บันทึกชั่วโมงนี้แล้ว: แสดงผลสรุป + แก้ไขได้ตลอดวัน */
function minsLeft(){ const n = now(); return 60 - n.getMinutes(); }
function donePanel(date, hour, r){
  _date = date; _h = hour;
  const iss = FIELDS.filter(f=>f.k!=='phqc' && warnOf(f, r, hour)), bad = new Set(iss.map(f=>f.k));
  const val = (k, u='') => { _h = hour; const v = V(k, r); const t = v==null||v==='' ? '–' : esc(typeof v==='number' ? fx(v, F[k].dp ?? 2) : v);
    if (t==='–' && k==='tds104' && (r.ds104==null || r.ds104==='')) return '<b class="wait">รอ %DS จาก QC</b>';
    return `<b class="${bad.has(k)?'bad':''}">${t}${u&&v!=null&&v!==''?` <small>${u}</small>`:''}</b>`; };
  const it = (k, l, u) => `<div class="dkv"><span>${l}</span>${val(k, u)}</div>`;
  const grp = (t, rows) => `<div class="dg"><div class="dgh">${t}</div>${rows}</div>`;
  const meta = (l, v) => `<div class="dm"><span>${l}</span><b>${v}</b></div>`;
  return `<div class="card donecard v2">
    <div class="dtop"><div class="dico">✓</div>
      <div class="dtx"><h3>บันทึกชั่วโมง ${hour}–${slotEnd(hour)} แล้ว</h3>
        <span class="dst ${iss.length?'warn':'ok'}">${iss.length?`⚠ มีค่าเกินเกณฑ์ ${iss.length} รายการ`:'✓ ค่าผ่านเกณฑ์ทั้งหมด'}</span></div>
      ${entLock(date, hour) ? '' : `<button class="dedit" id="btnEdit"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M4 20h4L19 9l-4-4L4 16z"/></svg>แก้ไขข้อมูลชั่วโมงนี้</button>`}</div>
    <div class="dmeta">${meta('ผู้บันทึก', esc(r.recorder||'–'))}${meta('บันทึกเมื่อ', esc((r._savedAt||'').slice(11,16))+' น.')}${meta('เวลา Run', esc(r.runStart||'–')+' – '+esc(r.runEnd||slotEnd(hour)))}${(logOf(r).length ? meta('แก้ไขล่าสุด', `<span class="dlate">${esc(logOf(r).slice(-1)[0].by)}</span>`) : entLock(date, hour) ? meta('แก้ไข', entSent(date, hour) && !entRecv(date, hour) ? 'ส่งกะแล้ว ดูได้อย่างเดียว' : entRecv(date, hour) ? 'รับกะแล้ว ดูได้อย่างเดียว' : `เฉพาะ${esc(shiftOf(hour).name)}`) : meta('แก้ไข', 'ได้ตลอดวัน <small>(เลือกชั่วโมงด้านบน)</small>'))}</div>
    ${logOf(r).length ? `<div class="dsec">ประวัติการแก้ไข</div><div class="dlog">${logOf(r).slice().reverse().map(x=>`<div class="dlg"><span class="dlt ${x.type}">${x.type==='edit'?'แก้ไข':'บันทึกย้อนหลัง'}</span><b>${esc(x.by)}</b><span class="muted">${fmtDate(x.at.slice(0,10))} ${x.at.slice(11,16)} น.</span><div class="dlw">หมายเหตุ: ${esc(x.why||'–')}${x.f&&x.f.length?` <small class="muted">· ช่องที่แก้: ${esc(x.f.map(k=>(FIELDS.find(f=>f.k===k)||{}).short||k).join(', '))}</small>`:''}</div></div>`).join('')}</div>` : ''}
    <div class="dsec">ผลคำนวณของชั่วโมงนี้</div>
    <div class="dgrid">${grp('T103 รับน้ำแป้ง', it('m3_103','น้ำแป้งรับเข้า T245','m³')+it('tds103','TDS T103'))}${grp('เอนไซม์', it('actual','ใช้จริง','ลิตร')+it('diff','Diff','ลิตร'))}${grp('T104 ส่งออก', it('m3_104','ปริมาตรส่งออก','m³')+it('tds104','TDS T104'))}</div>
    ${iss.length?`<div class="dsec">ค่าที่เกินเกณฑ์</div><div class="dwl">${iss.map(f=>`<div class="dw"><i>!</i><b>${esc(f.short)}</b><span>${esc(warnOf(f,r,hour))}</span></div>`).join('')}</div>`:''}
    <div class="dnext muted">${isLate() ? 'ชั่วโมงที่ผ่านมาแล้ว · เลือกชั่วโมงอื่นได้จากช่อง "เลือกชั่วโมง" ด้านบน หรือกดแถวในตารางเอกสาร' : entRecv(date, hour) ? 'กะนี้มีคนรับกะแล้ว ดูข้อมูลได้อย่างเดียว' : entSent(date, hour) && entLock(date, hour) ? 'ส่งกะแล้ว ดูข้อมูลได้อย่างเดียว' : entLock(date, slotEnd(hour)) && !entEarly(date, slotEnd(hour)) ? `ชั่วโมงถัดไปเป็นของ${esc(shiftOf(slotEnd(hour)).name)}` : `ชั่วโมงถัดไป (${slotEnd(hour)}–${slotEnd(slotEnd(hour))}) เริ่มกรอกได้เวลา ${slotEnd(hour)} น.`}</div>
  </div>`;
}
function updateDirty(){
  const n = $('#dirtyNote'); if (!n) return; renderNow();
  n.innerHTML = dirty ? '<span class="dirty">● มีการแก้ไขที่ยังไม่บันทึก</span>' : editing ? 'กำลังแก้ไขข้อมูลที่บันทึกแล้ว' : '<span class="lg"><i></i>ช่องสีเทา ระบบคำนวณ/ดึงให้ ไม่ต้องกรอก</span>';
}

function renderNow(){
  const { date, hour } = entSlot();
  const saved = getDoc(date).rows[hour];
  /* ขั้นตอน: 1 กรอกข้อมูล → 2 ตรวจสอบในป๊อปอัป → 3 บันทึกเสร็จ (แก้ไขได้จนหมดชั่วโมง) */
  const step = reviewOpen ? 2 : saved && !editing ? 3 : 1;
  const names = ['ข้อมูลการผลิต','ตรวจสอบข้อมูล','บันทึกเสร็จสิ้น'];
  const sp = names.map((t,i)=>{ const n = i+1, st = step===3 || n<step ? 'done' : n===step ? 'on' : '';
    return `${i?`<span class="ln ${n<=step?'done':''}"></span>`:''}<div class="sp ${st}"><i>${st==='done'?'✓':n}</i>${t}</div>`; }).join('');
  const sh = shiftOf(hour, date, 'op');
  const html = `<div class="ttl"><h2>บันทึกผลผลิต · ชั่วโมง ${hour}–${slotEnd(hour)}</h2><p>${esc(sh.name)} ${shRange(sh)} · วันผลิต ${fmtDate(date)} · ผู้บันทึก ${esc(me().name)}</p></div><div class="steps">${sp}</div>`;
  const el = $('#nowBar'); if (el.innerHTML !== html) el.innerHTML = html;
  const el2 = $('#editLeft'); if (el2) el2.textContent = minsLeft();
}

function renderTotals(){ if (!$('#totals')) return;
  const { date } = curSlot(), s = summarize(date), bad = ooc(s).filter(x=>x.over).length;
  const t = (l, v, u, cls='') => `<div class="tot ${cls}"><span>${l}</span><b>${v}<small>${u}</small></b></div>`;
  $('#totals').innerHTML = `<h3>ผลรวมวันนี้</h3><div class="sub">วันผลิต ${fmtDate(date)} · จากชั่วโมงที่บันทึกแล้ว</div>
    ${t('บันทึกแล้ว', s.filled, '/24 ชม.')}
    ${t('น้ำแป้งรับเข้า T245', fx(s.m3_103,1), 'm³')}
    ${t('TDS T103', fx(s.tds103,3), '')}
    ${t('เอนไซม์ใช้จริง', fx(s.actual,1), 'ลิตร')}
    ${t('ส่งออก T104', fx(s.m3_104,2), 'm³')}
    ${t('TDS T104', fx(s.tds104,3), '')}
    ${t('ชั่วโมงที่มีค่าเกินเกณฑ์', s.warnHours, 'ชม.', s.warnHours?'bad':'')}
    ${t('เรื่องที่ถึงเกณฑ์ต้องแจ้ง', bad, 'เรื่อง', bad?'bad':'')}`;
}

function renderToday(){
  const { date, hour } = entSlot();
  $('#preview').innerHTML = `
    <div class="paperwrap xlwrap" id="entryPaper">${xlTable(date,{curHour:hour})}</div>
    <div class="legend2"><span><i style="background:#FFC7CE"></i>ค่าเกินเกณฑ์</span><span><i style="background:#FFFDC2;border:1px solid #d8d07a"></i>ช่องที่แก้ไข / บันทึกย้อนหลัง</span><span><i style="background:#fff;box-shadow:inset 0 0 0 2px #7CC242"></i>ชั่วโมงที่เลือก · กดแถวเพื่อเปิดชั่วโมงนั้น</span></div>
    <div class="sumbox">${summaryHtml(date)}</div>`;
  const wrap = $('#entryPaper'), row = wrap.querySelector('tr.cur');
  if (row) wrap.scrollTop = Math.max(0, row.offsetTop - 120);
}

