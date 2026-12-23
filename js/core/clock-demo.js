let tt; function toast(m){ const t=$('#toast'); t.textContent=m; t.classList.add('show'); clearTimeout(tt); tt=setTimeout(()=>t.classList.remove('show'),2600); }

/* นาฬิกา: อัปเดตทุกวินาที · ขึ้นชั่วโมงใหม่แล้วชั่วโมงก่อนล็อกทันที */
function tick(){
  const n = now(); $('#clock').textContent = `${fmtDate(ymd(n))} ${n.toTimeString().slice(0,8)}`;
  if (view==='entry'){
    if (!entryPick && dirty && draftKey && !reviewOpen){ const c = curSlot(); if (draftKey !== c.date+' '+c.hour){ entryPick = { date:draftKey.slice(0,10), hour:draftKey.slice(11) }; toast(`หมดชั่วโมง ${entryPick.hour} แล้ว · ยังกรอกต่อได้ (บันทึกย้อนหลัง ต้องใส่หมายเหตุ)`); } }
    const { date, hour } = entSlot(); if (draftKey !== date+' '+hour) renderEntry(); else renderNow(); }
  if (view==='hand') renderHandBar(); handBadge();
  if (view==='home'){ const k = curSlot().date+' '+curSlot().hour; if (homeKey !== k){ homeKey = k; renderHome(); } }
}
setInterval(tick, 1000);
/* เดโม: จำลองค่าที่พนักงานบันทึก (ใช้ค่าจากใบตัวอย่าง Excel) ลงชั่วโมงที่ยังว่าง · qc = ส่งให้ QC ตรวจ (ยังไม่มี pHQC) */
function demoFill(date, hours, qc){
  const src = (store.docs[SAMPLE_DATE] || { rows:{} }).rows, srcH = HOURS.filter(h=>hasData(src[h]));
  if (!srcH.length) return [];
  const doc = getDoc(date), made = [];
  hours.forEach(h=>{
    if (hasData(doc.rows[h])) return;
    const i = HOURS.indexOf(h), r = structuredClone(hasData(src[h]) ? src[h] : src[srcH[i % srcH.length]]);
    delete r.reviewer; Object.keys(r).forEach(k=>{ if (k[0]==='_') delete r[k]; });   /* เอาแต่ค่า ไม่เอาสถานะตรวจ/ตีกลับ/ประวัติของใบตัวอย่างติดมา */
    const sid = shiftOf(h).id, u = sid==='A' ? USERS[i % 2] : sid==='B' ? USERS[1] : USERS[2];
    const mm = String(2 + (i % 6)).padStart(2, '0');
    r.recorder = u.name; r._by = u.id; r.runStart = h.slice(0,2)+':'+mm; r.runEnd = slotEnd(h);
    r._savedAt = `${calDate(date, h)}T${h.slice(0,2)}:${String(40 + (i % 15)).padStart(2,'0')}:00`;
    if (!r.material) r.material = S().materials[0];   /* ข้อมูลตัวอย่างจาก Excel ไม่มีวัตถุดิบ: ใส่ให้ */
    if (qc){ delete r.phqc; r._qcReq = r._savedAt; }
    doc.rows[h] = r; made.push(h);
  });
  return made;
}
/* เดโม: ใส่ข้อมูลตัวอย่างของวันนี้ ตั้งแต่ 08:00 ถึงชั่วโมงก่อนหน้า (เติมเพิ่มทุกครั้งที่เปิดหน้า ถ้ามีชั่วโมงใหม่ผ่านไป) */
function seedTodayDemo(){
  const { date, hour } = curSlot(), hi = HOURS.indexOf(hour);
  const from = store.demoSeed === date ? (store.demoSeedHi ?? 0) : 0;
  if (store.demoSeed === date && from >= hi) return;
  const first = store.demoSeed !== date;
  const made = demoFill(date, HOURS.slice(from, hi), false);
  if (first){
    const eh = made.includes('10:00') ? '10:00' : made[Math.min(2, made.length-1)];
    if (eh){ const r = getDoc(date).rows[eh]; r._edits = 1; r._editedAt = r._savedAt.slice(0,11) + eh.slice(0,2) + ':58:00'; r._log = [{ at:r._editedAt, by:r.recorder || '', type:'edit', why:'แก้ไขค่ามิเตอร์ที่บันทึกผิด', f:r._chg || [] }]; }
  }
  made.slice(-2).forEach(h=>{ const r = getDoc(date).rows[h]; delete r.phqc; r._qcReq = r._savedAt; });
  if (first && made.length > 1){ const r = getDoc(date).rows[made[made.length-1]]; delete r.material; }   /* ตัวอย่างช่องที่ยังไม่กรอก */
  store.demoSeed = date; store.demoSeedHi = hi; save();
}
if (store.todayBlankV === 1){ if (store.demoSeed === curSlot().date) delete store.demoSeed; delete store.demoSeedHi; delete store.todayBlankV; }   /* คืนการเติมตัวอย่างให้เครื่องที่เคยเปิดรุ่นวันนี้ว่าง */
seedTodayDemo();
/* เดโม: จำลองข้อมูลครบ 24 ชม. ของวันผลิตนี้ (กดซ้ำ = ล้างเฉพาะแถวที่จำลอง) */
function full24Label(){ const b = $('#btnFull24'); if (b) b.textContent = store.demoFull === curSlot().date ? '↺ ล้างข้อมูลจำลอง' : '⚡ จำลองครบ 24 ชม.'; }
document.addEventListener('click', e=>{
  if (!e.target.closest('#btnFull24')) return;
  const date = curSlot().date, doc = getDoc(date);
  if (store.demoFull === date){
    Object.keys(doc.rows).forEach(h=>{ if (doc.rows[h] && doc.rows[h]._demoFull) delete doc.rows[h]; });
    delete store.demoFull; save(); toast('ล้างข้อมูลจำลองแล้ว');
  } else {
    const made = demoFill(date, HOURS, false);
    made.forEach(h=>{ doc.rows[h]._demoFull = 1; });
    store.demoFull = date; save(); toast(`จำลองข้อมูลเพิ่ม ${made.length} ชั่วโมง · ครบ 24 ชม. แล้ว`);
  }
  draft = null; draftKey = ''; dirty = false; renderEntry();
});
seedHandDemo(); seedHandDemoV2(); seedHandHist(); seedQcToday(); clearBatchST();
initExt();
seedHandHist('sh');
if (store.handClrV!==1){ store.handClrV = 1; handClearToday(); }   /* 23/12 ผู้ใช้สั่ง: เริ่มจากวันนี้ยังไม่มีการส่งรับกะ (ทำครั้งเดียว) */
seedHistDemo();   /* หลัง head.js ใส่เอกสารตัวอย่างวันก่อนแล้ว */
