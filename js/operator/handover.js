/* =====================================================================
   กะการทำงาน · ส่งกะ / รับกะ · แดชบอร์ดพนักงาน
   ===================================================================== */
const SHIFTS = [ {id:'A',name:'กะเช้า',hours:HOURS.slice(0,8)}, {id:'B',name:'กะบ่าย',hours:HOURS.slice(8,16)}, {id:'C',name:'กะดึก',hours:HOURS.slice(16)} ];
function shiftOf(h){ return SHIFTS.find(x=>x.hours.includes(h)); }
function shRange(x){ return `${x.hours[0]}–${slotEnd(x.hours[7])}`; }
function prevShift(date, sid){ const i = SHIFTS.findIndex(x=>x.id===sid); if (i>0) return { date, sh:SHIFTS[i-1] }; const d = new Date(date+'T00:00:00'); d.setDate(d.getDate()-1); return { date:ymd(d), sh:SHIFTS[2] }; }
const handOf = (date, sid) => store.hand[date+'|'+sid];
/* สรุปผลของกะ: บันทึกกี่ชั่วโมง ขาดชั่วโมงไหน ค่าเกินเกณฑ์อะไร (ไม่นับ pHQC ซึ่งเป็นของ QC และการวนกลับ) */
function shiftStat(date, sh){
  _date = date; const rows = (store.docs[date]||{rows:{}}).rows, hi = hourIndexNow(date);
  const o = { rec:0, due:0, miss:[], issues:[], people:[], hours:[], started: HOURS.indexOf(sh.hours[0]) <= hi };
  for (const h of sh.hours){
    const i = HOURS.indexOf(h), r = rows[h], has = hasData(r), past = i < hi;
    if (past) o.due++;
    const iss = has ? FIELDS.filter(f=>f.k!=='phqc' && warnOf(f, r, h)).map(f=>({ h, k:f.k, f:f.short, w:warnOf(f, r, h) })) : [];
    if (has){ o.rec++; if (r.recorder && !o.people.includes(r.recorder)) o.people.push(r.recorder); }
    else if (past) o.miss.push(h);
    o.issues.push(...iss);
    o.hours.push({ h, r, has, past, cur: i===hi, iss });
  }
  /* กะที่จบไปแล้วแต่ไม่มีบันทึกเลย = ไม่มีการผลิต/ไม่มีข้อมูล (ไม่นับว่าขาด) */
  if (!o.rec && o.due===8){ o.miss = []; o.grade = 'none'; return o; }
  const bad = o.miss.length + o.issues.length;
  o.grade = !o.started ? 'wait' : bad===0 ? 'good' : bad<=2 ? 'fair' : 'bad';
  return o;
}
const GRADE = { good:['ดี','ok'], fair:['พอใช้','warn'], bad:['ต้องปรับปรุง','danger'], wait:['ยังไม่ถึงกะ',''], none:['ไม่มีข้อมูล',''] };

/* ป๊อปอัปส่งกะ / รับกะ */
let hoOpen = null;
function issueList(st){
  const hi = h => HOURS.indexOf(h);
  const li = [...st.miss.map(h=>({ h, t:`<li class="m"><b>${h}</b> ไม่ได้บันทึก</li>` })), ...st.issues.map(x=>({ h:x.h, t:`<li class="b"><b>${x.h}</b> ${esc(x.f)} · ${esc(x.w)}</li>` }))]
    .sort((p,q)=>hi(p.h)-hi(q.h)).map(x=>x.t);
  return li.length ? `<ul class="iss">${li.join('')}</ul>` : '<div class="okline">✓ ไม่มีชั่วโมงที่ขาดหรือค่าเกินเกณฑ์</div>';
}
function openHand(mode, date, sid){
  const sh = SHIFTS.find(x=>x.id===sid), st = shiftStat(date, sh), ho = handOf(date, sid);
  hoOpen = { mode, date, sid };
  const head = `${esc(sh.name)} ${shRange(sh)} · วันผลิต ${fmtDate(date)}`;
  const nums = `<div class="rsum"><div><b>${st.rec}</b>/8<span>ชม. ที่บันทึก</span></div><div class="${st.miss.length?'miss':''}"><b>${st.miss.length}</b><span>ชม. ที่ขาด</span></div><div class="${st.issues.length?'bad':''}"><b>${st.issues.length}</b><span>ค่าเกินเกณฑ์</span></div></div>`;
  let body, ok;
  if (mode==='send'){
    body = `${nums}<div class="hsec"><h4>สิ่งที่ระบบพบในกะนี้</h4>${issueList(st)}</div>
      <div class="hsec"><h4>หมายเหตุถึงกะถัดไป</h4><textarea id="hoNote" rows="4" placeholder="เช่น เครื่องหยุด งานค้าง สิ่งที่ต้องเฝ้าดู">${esc(ho?.note||'')}</textarea></div>
      <div class="hsign">ลงชื่อผู้ส่งกะ: <b>${esc(me().name)}</b></div>`;
    ok = ho ? 'บันทึกการส่งกะ' : 'ยืนยันส่งกะ';
  } else {
    body = ho ? `<div class="hfrom"><div>ส่งกะโดย <b>${esc(ho.by)}</b> · ${esc(fmtDate(ho.at.slice(0,10)))} ${esc(ho.at.slice(11,16))} น.</div>${ho.note?`<div class="hnote">“${esc(ho.note)}”</div>`:'<div class="muted">ไม่มีหมายเหตุ</div>'}</div>` : `<div class="alert">กะนี้ยังไม่ได้กดส่งกะ</div>`;
    body += `${nums}<div class="hsec"><h4>สิ่งที่กะก่อนพลาด</h4>${issueList(st)}</div>
      <div class="hsec"><h4>หมายเหตุรับกะ</h4><textarea id="hoNote" rows="3" placeholder="ถ้ามี">${esc(ho?.recvNote||'')}</textarea></div>
      <div class="hsign">ตรวจเอกสารแล้ว ลงชื่อผู้ทบทวน: <b>${esc(me().name)}</b> <button class="linkbtn" data-hodoc>ดูเอกสารกะนี้</button></div>`;
    ok = 'รับกะและลงชื่อผู้ทบทวน';
  }
  $('#rvPop').innerHTML = `<div class="box hobox" role="dialog" aria-modal="true"><div class="hd"><h3>${mode==='send'?'ส่งกะ':'รับกะ'}</h3><p>${head}</p></div>
    <div class="bd">${body}</div>
    <div class="ft"><button class="btn big" data-hoclose>ยกเลิก</button><button class="btn big primary" data-hook ${mode==='recv'&&!ho?'disabled':''}>${ok}</button></div></div>`;
  $('#rvPop').classList.remove('hide');
}
function closeHand(){ hoOpen = null; $('#rvPop').classList.add('hide'); }
function submitHand(){
  const { mode, date, sid } = hoOpen, k = date+'|'+sid, note = ($('#hoNote')?.value||'').trim(), n = now(), at = ymd(n)+'T'+n.toTimeString().slice(0,8);
  if (mode==='send'){ store.hand[k] = { ...(store.hand[k]||{}), by:me().name, at, note }; toast('ส่งกะแล้ว'); }
  else {
    store.hand[k] = { ...store.hand[k], recvBy:me().name, recvAt:at, recvNote:note };
    const sh = SHIFTS.find(x=>x.id===sid), rows = getDoc(date).rows;
    for (const h of sh.hours) if (hasData(rows[h])) rows[h].reviewer = me().name;
    toast('รับกะแล้ว · ลงชื่อผู้ทบทวนในเอกสารแล้ว');
  }
  save(); closeHand();
  if (view==='entry') renderEntry(); if (view==='home') renderHome();
}
document.addEventListener('click', e=>{
  if (!hoOpen) return;
  if (e.target.closest('[data-hook]')) return submitHand();
  if (e.target.closest('[data-hodoc]')){ const d = hoOpen.date; closeHand(); setView('docs'); return viewDoc(d); }
  if (e.target.closest('[data-hoclose]') || e.target.id==='rvPop') closeHand();
});
document.addEventListener('keydown', e=>{ if (hoOpen && e.key==='Escape') closeHand(); });
document.addEventListener('click', e=>{
  const b = e.target.closest('[data-ho]'); if (!b) return;
  const [mode, date, sid] = b.dataset.ho.split('|'); hLateMode = false; hSel = hPin = date+'|'+sid; setView('hand');
});

/* การ์ดสรุปการบันทึกกะนี้ (ย้ายมาอยู่หน้า บันทึกการผลิต) */
/* ปุ่ม บันทึกแล้ว / แก้ไข / ยังไม่ได้บันทึก เอาออก 22/12 (ผู้ใช้สั่ง) */
/* แถบส่งกะ/รับกะ เหนือตัวอย่างเอกสาร (หน้าบันทึก) */
/* ---------- ลืมส่งกะ: เตือนก่อนหมดกะ · ส่งย้อนหลัง · บอกกะถัดไป (เฉพาะพนักงาน · หัวหน้างานใช้ของ head.js) ---------- */
const nextShId = sid => SHIFTS[(SHIFTS.findIndex(x=>x.id===sid)+1) % SHIFTS.length].id;
/* กะนั้นมีคนทำงานจริงไหม: บันทึกการผลิตอย่างน้อย 1 ชั่วโมง หรือเริ่มเขียนบันทึกส่งกะไว้ (กะที่ไม่มีการผลิตไม่ต้องทวง) */
/* ส่งกะย้อนหลังใช้ได้ทั้งพนักงานและหัวหน้างาน (เพิ่มหัวหน้างาน 21/12) · หัวหน้างานเก็บบันทึกส่งกะแยกที่ store.hvHand (head.js) */
const lateRole = () => ['op','sh'].includes(myRole().id);
const HD = () => myRole().id==='sh' ? (store.hvHand = store.hvHand || {}) : store.hand;
/* หน้าส่งกะของพนักงานไม่ล็อกตามเวลา (22/12 ผู้ใช้สั่ง · ใช้เดโมตอนไหนก็ได้): ใช้กะของตัวเองของวันผลิตวันนี้เสมอ นาฬิกาไม่ถูกเลื่อน
   ของจริงถ้าจะกลับไปล็อกตามเวลา: ตั้ง HAND_FREE = false · ใช้กับหัวหน้างานด้วย (23/12) */
const HAND_FREE = true;
function handSlot(){
  const c = curSlot(), my = HAND_FREE && lateRole() && SHIFTS.find(x=>x.id===me().sh);
  return my && my.id!==shiftOf(c.hour).id ? { date:c.date, hour:my.hours[0], n:c.n } : c;
}
function handWorked(k, H){
  const [d, sid] = k.split('|'), rows = (store.docs[d] || { rows:{} }).rows || {}, f = ((H || HD())[k] || {}).f19 || {};
  return SHIFTS.find(x=>x.id===sid).hours.some(h=>hasData(rows[h])) || (f.did || []).some(r=>r.what) || (f.p5 || []).some(r=>r.topic) || !!f.noP5;
}
/* ใบส่งกะของกะตัวเองที่หมดเวลาแล้ว ย้อนหลัง 14 วัน (ใหม่ → เก่า) ใช้เป็นตัวเลือกวันของหน้าส่งกะย้อนหลัง */
function handOwnPast(){
  const sid = me().sh; if (!lateRole() || !sid) return [];
  const c = handSlot(); let q = prevShift(c.date, shiftOf(c.hour).id); while (q.sh.id!==sid) q = prevShift(q.date, q.sh.id);
  return Array.from({ length:14 }, (_, i)=>{ const d = new Date(q.date+'T00:00:00'); d.setDate(d.getDate()-i); return ymd(d)+'|'+sid; });
}
const handUnsent = () => handOwnPast().filter(k=>!(HD()[k] || {}).at && handWorked(k));   /* ทำงานจริงแต่ยังไม่ได้ส่ง */
const handLateKey = () => handUnsent()[0] || '';
function handLateBtn(){   /* ปุ่มส่งกะย้อนหลัง วางข้างปุ่ม รับกะ / ส่งกะ (พนักงาน · หัวหน้างาน) */
  if (!lateRole() || !me().sh || hLateMode) return ''; const n = handUnsent().length;
  return `<button type="button" class="btn hlb" data-hlate>ส่งกะย้อนหลัง${n ? ` (ค้าง ${n} กะ)` : ''}</button>`;
}
let hLateMode = false;   /* เปิดหน้า "ส่งกะย้อนหลัง" (กดจากปุ่ม) อยู่ */
document.addEventListener('click', e=>{ if (!e.target.closest('[data-hlate]')) return; const k = handLateKey() || handOwnPast()[0]; if (!k) return; hLateMode = true; hTry = false; hPin = k; view==='hand' ? renderHand() : setView('hand'); });
/* ใบที่ส่งย้อนหลังมาถึงกะเรา แต่เลยกะที่ต้องรับไปแล้ว (ไม่เกิน 14 วัน) */
function handIncLate(){
  const lim = new Date(now()); lim.setDate(lim.getDate()-14);
  const today = HAND_FREE && lateRole() ? curSlot().date : '';   /* ไม่ล็อกเวลา: กะดึกของวันนี้ส่งแล้ว กะเช้ารับได้เลย ไม่ต้องรอพรุ่งนี้ */
  const H = HD(); return Object.keys(H).filter(k=>{ const h = H[k], [d, sid] = k.split('|'); return (h.late || today===d) && h.at && !h.recvBy && hcPass(h) && nextShId(sid)===me().sh && d >= ymd(lim); }).sort()[0] || '';
}
const handNm = k => { const [d, sid] = k.split('|'); return `${SHIFTS.find(x=>x.id===sid).name} ${fmtDate(d)}`; };
function handBars(){
  if (!lateRole() || !me().sh || (hLateMode && hPin)) return '';   /* อยู่หน้าส่งย้อนหลัง: ไม่ต้องเตือนซ้ำ */
  const { date, hour } = handSlot(), cs = shiftOf(hour), curK = date+'|'+cs.id, p = prevShift(date, cs.id), prevK = p.date+'|'+p.sh.id;
  const ch = HD()[curK] || {}, ph = HD()[prevK] || {}, mine = me().sh===cs.id, inc = handIncLate(), o = [];
  const IC = { clock:'<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>', warn:'<path d="M12 8v5M12 16.5v.1"/><circle cx="12" cy="12" r="9"/>', inn:'<path d="M12 4v10M8 10.5l4 4 4-4M5 19h14"/>', ok:'<path d="M5 12.5l4.5 4.5L19 7.5"/>' };
  const bar = (cls, ic, b, sm, btn='') => o.push(`<div class="hnb ${cls}" role="status"><span class="hni2"><svg viewBox="0 0 24 24" aria-hidden="true">${IC[ic]}</svg></span><div><b>${b}</b><small>${sm}</small></div>${btn}</div>`);
  const left = 60 - now().getMinutes();
  const rv = HC_BY[hcMine()];
  /* หน้าฟอร์มเตือนเฉพาะใบที่เปิดแก้อยู่ · ใบที่ต้องส่ง/แก้ทั้งหมดอยู่ในแท็บ "กะที่ต้องส่ง" (24/12) */
  const cur = HD()[hSel] || {}; if (hcSt(cur)==='ret' && me().sh===hSel.split('|')[1]) bar('ret', 'warn', `${rv}ตรวจไม่ผ่าน · ${handNm(hSel)}`, `เหตุผล: ${esc(cur.chk.note)} · โดย ${esc(cur.chk.by)} ${hcT(cur.chk.at)}`);
  if (mine && !ch.at && hour===cs.hours[7] && left<=30 && !handGate())
    bar('', 'clock', `อีก ${left} นาทีหมด${cs.name} · คุณยังไม่ได้ส่งกะ`, 'เขียนสิ่งที่ทำและงานที่ฝากกะถัดไป แล้วกดส่งกะก่อนออก', hSel===curK ? '' : '<button type="button" class="btn primary" data-hgohand>ไปส่งกะ</button>');
  if (mine && ch.at && hSel===curK && hcSt(ch)!=='ret')   /* ส่งตามเวลากะ = เขียว */
    bar('ok', 'ok', hcSt(ch)==='wait' ? 'ส่งกะแล้ว' : 'ส่งกะสำเร็จแล้ว', `${handNm(curK)} · ส่งเมื่อ ${new Date(ch.at).toTimeString().slice(0,5)} น. · ${ch.recvBy ? `รับกะแล้วโดย ${esc(ch.recvBy)}` : hcOk(ch) ? `${esc(ch.chk.by)} ตรวจผ่านแล้ว · รอกะถัดไปรับกะ` : `รอ${rv}ตรวจสอบ`}`);
  const rk = mine && ph.at && !ph.recvBy && hcPass(ph) ? prevK : inc;
  if (rk && hSel!==rk)
    bar('info', 'inn', `${handNm(rk)} ส่งกะมาแล้ว${HD()[rk].late ? ' (ส่งย้อนหลัง)' : ''}`, 'อ่านงานที่ฝากไว้ แล้วกดรับกะ', `<button type="button" class="btn primary" data-ho="recv|${rk}">ดูและรับกะ</button>`);
  return o.join('');
}
function renderHandBar(){ const el = $('#handBar'); if (!el) return; const h = handBars(); if (el._h!==h){ el._h = h; el.innerHTML = h; } }
/* ตัวเลขที่เมนูส่งกะ: เรื่องที่พนักงานคนนี้ต้องทำ (ใกล้หมดกะยังไม่ส่ง · ส่งย้อนหลัง · รอรับกะ) */
function handBadge(){
  const a = $('.nav a[data-go="hand"]'); if (!a) return; let n = 0;
  if (lateRole() && me().sh){
    const { date, hour } = handSlot(), cs = shiftOf(hour), p = prevShift(date, cs.id), ch = HD()[date+'|'+cs.id] || {}, ph = HD()[p.date+'|'+p.sh.id] || {}, mine = me().sh===cs.id;
    const end = mine && !ch.at && hour===cs.hours[7] && now().getMinutes()>=30;
    /* นับใบที่ต้องส่งทุกใบ ไม่ซ้ำ (ถูกตาม · ตรวจไม่ผ่าน · ค้างส่ง · ใกล้หมดกะ) */
    n = new Set([...handSendKeys(), ...(end ? [date+'|'+cs.id] : [])]).size + ((mine && ph.at && !ph.recvBy && hcPass(ph)) || handIncLate() ? 1 : 0) + hcTodo();
  }
  let b = a.querySelector('.hbdg'); if (!n){ if (b) b.remove(); return; }
  if (!b){ b = document.createElement('span'); b.className = 'hv-badge adbdg hbdg'; a.appendChild(b); }
  if (b.textContent!==String(n)){ b.textContent = n; b.title = 'มีเรื่องส่งกะที่ต้องทำ'; }
}
document.addEventListener('click', e=>{ if (e.target.closest("[data-hgohand]")){ hHist = false; hChk = ''; hPin = ''; hLateMode = false; setView('hand'); } });
/* เดโม: จำลองสถานการณ์ลืมส่งกะ (ของจริงไม่มีปุ่มนี้) */
const handDemoRow = () => `<div class="hdemo2"><span>⚡ เดโม ลองดู:</span><button type="button" data-hsim="end">อีก 20 นาทีหมดกะ</button><button type="button" data-hsim="miss">กะก่อนลืมส่ง</button><button type="button" data-hsim="nop5">กะก่อนไม่มีงานค้าง</button><button type="button" data-hclrday>ล้างส่งกะวันนี้</button>${S().sim.on ? '<button type="button" data-hsim="off">กลับเวลาจริง</button>' : ''}</div>`;
const handUnsend = k => { const h = store.hand[k] = store.hand[k] || {}; if (!h.f19) h.f19 = demoF19(); ['at','by','byRole','note','recvBy','recvAt','hdBy','hdAt','late','lateWhy','chk','chkLog','reAt'].forEach(x=>delete h[x]); ['Wait','Ask'].forEach(x=>delete hcMap(x, hcMine())[k]); if (store.handAck) delete store.handAck[ackK(k)]; };
function ackK(k){ return (myRole().id==='sh' ? 'sh:' : '')+k; }   /* รับกะแบบไม่มีใบส่ง: จำแยกพนักงาน / หัวหน้างาน */
document.addEventListener('click', e=>{
  const b = e.target.closest('[data-hsim]'); if (!b) return;
  const c = handSlot(), cs = shiftOf(c.hour), m = b.dataset.hsim;   /* พนักงาน: cs = กะของตัวเอง → "กะก่อนลืมส่ง" ไม่ต้องเลื่อนเวลา */ hPin = ''; hTry = false; hLateMode = false;
  if (m==='off'){ S().sim.on = false; save(); toast('กลับมาใช้เวลาจริงแล้ว'); return setView('hand'); }
  if (m==='miss' || m==='nop5'){
    /* อิงกะของผู้ใช้ (22/12): ผู้ใช้อยู่กะอื่น → เลื่อนเวลาจำลองไปต้นกะของผู้ใช้ แล้วให้กะก่อนหน้าผู้ใช้ "ลืมส่ง" · จะเห็นแถบ "… ยังไม่ได้ส่งกะ" */
    /* ยึดวันที่ปัจจุบัน (22/12 ผู้ใช้สั่ง): เวลาจำลองอยู่ในวันที่ปฏิทินวันนี้เสมอ ไม่ข้ามไปพรุ่งนี้
       ต้นกะของผู้ใช้ในวันนี้: กะเช้า 08:10 / กะบ่าย 16:10 = วันผลิตวันนี้ · กะดึก 00:10 = วันผลิตเมื่อวาน (ช่วง 00–08 น. ของวันนี้) */
    const my = SHIFTS.find(x=>x.id===me().sh) || cs; let pd = c.date;
    if (my.id!==cs.id){ const today = ymd(new Date()), h0 = my.hours[0];
      pd = today; if (Number(h0.slice(0,2)) < 8){ const d = new Date(today+'T00:00:00'); d.setDate(d.getDate()-1); pd = ymd(d); }
      S().sim = { ...S().sim, on:true, date:today, time:h0.slice(0,2)+':10', setAt:Date.now() }; }
    const p = prevShift(pd, my.id); handUnsend(p.date+'|'+p.sh.id);
    if (m==='nop5'){ const h = store.hand[p.date+'|'+p.sh.id], u = USERS.find(x=>x.r===myRole().id && x.sh===p.sh.id) || me(), n = now();   /* กะก่อนส่งมาแล้ว ติ๊กไม่มีงานค้าง */
      h.f19.noP5 = 1; h.f19.p5 = [{}]; Object.assign(h, { by:u.name, byRole:u.role, at:ymd(n)+'T'+n.toTimeString().slice(0,8), note:'ไม่มีงานค้าง' }); h.chk = { st:'ok', by:hcMine()==='sh' ? USERS.find(x=>x.r==='ad').name : hcHead(p.sh.id), at:h.at, note:'' }; }
    save();
    toast(`จำลองแล้ว: ${my.id!==cs.id ? `เวลา ${my.hours[0].slice(0,2)}:10 (${my.name}) · ` : ''}${p.sh.name}${m==='nop5' ? 'ส่งกะแล้ว ไม่มีงานค้าง' : 'ลืมส่งกะ'}`); return setView('hand'); }
  /* อีก 20 นาทีหมดกะ: ต้องเลื่อนเวลาจำลอง (อยู่ในวันที่วันนี้) · กะดึก 07:40 ของวันนี้ = วันผลิตเมื่อวาน */
  const lh = cs.hours[7]; let pd = c.date, sd = calDate(pd, lh); const td = ymd(new Date());
  if (sd > td){ const d = new Date(pd+'T00:00:00'); d.setDate(d.getDate()-1); pd = ymd(d); sd = calDate(pd, lh); }
  handUnsend(pd+'|'+cs.id);
  S().sim = { ...S().sim, on:true, date:sd, time:lh.slice(0,2)+':40', setAt:Date.now() }; save(); toast(`จำลองเวลาเป็น ${lh.slice(0,2)}:40 แล้ว`); setView('hand');
});
function renderShiftBar(){
  /* เอาแถบส่งกะออกจากหน้าบันทึก · ส่งกะ/รับกะทำที่เมนู "ส่งกะ" */
  const el = $('#shiftBar'); if (el){ el.innerHTML = ''; el.style.display = 'none'; } return;
  const { date, hour } = curSlot(), cs = shiftOf(hour), st = shiftStat(date, cs), ho = handOf(date, cs.id);
  const p = prevShift(date, cs.id), ph = handOf(p.date, p.sh.id);
  const prev = !ph ? `<span class="chip">ยังไม่ส่งกะ</span>` : ph.recvBy ? `<span class="chip ok">✓ รับกะแล้ว · ${esc(ph.recvBy)}</span>` : `<button class="btn primary" data-ho="recv|${p.date}|${p.sh.id}">รับกะ</button>`;
  $('#shiftBar').innerHTML = `<div class="sbar card">
    <div class="sbi"><span class="sbk">กะก่อนหน้า</span><b>${esc(p.sh.name)} ${shRange(p.sh)}</b>${ph&&!ph.recvBy?'<span class="chip warn">ส่งมอบแล้ว รอรับกะ</span>':''}<div class="grow"></div>${prev}</div>
    <div class="sbi"><span class="sbk">กะนี้</span><b>${esc(cs.name)} ${shRange(cs)}</b><span class="muted">บันทึกแล้ว ${st.rec}/8 ชม.</span><div class="grow"></div>${ho?`<span class="chip ok">✓ ส่งกะแล้ว</span><button class="btn" data-ho="send|${date}|${cs.id}">แก้บันทึกส่งกะ</button>`:`<button class="btn" data-ho="send|${date}|${cs.id}">ส่งกะ</button>`}</div>
  </div>`;
}

/* ===== ส่งกะ: บันทึกส่งมอบงานระหว่างกะ (F-FR-19) =====
   เก็บใน store.hand['YYYY-MM-DD|A'] = { by, at, note, recvBy, recvAt, hdBy, hdAt, chk, chkLog, reAt, f19:{...} }   (chk = หัวหน้างานตรวจ ดู handover-check.js)
   f19: proc ('ok'|'ng') · procWhy · p1 [{t,cause,fix}] · resin {C703..} · p3 [{t,item,batch,point,qty}]
        filt {SF505:{ok:'ok'|'ng', why}} · bags {candle:{t,ok,fix}, hot:{t,ok,fix}} · p5 [{topic}] */
const F19_RESIN = [['','C703','A704','C705','A706','C707','A708','C1103','A1104','C1105','A1106'],
  ['IX-DX','IXDX_L1C','IXDX_L1A','IXDX_L2C','IXDX_L2A'], ['IX-FR','IXFR_L1C','IXFR_L1A','IXFR_L2C','IXFR_L2A']];
/* ตารางระดับเรซิน: ชื่อถังเป็นหัวคอลัมน์ ค่าอยู่ใต้ชื่อถังโดยตรง */
const F19_TANKS = ['C703','A704','C705','A706','C707','A708','C1103','A1104','C1105','A1106'];
function f19ResinTables(cell, cls){
  const ix = g => ['L1C','L1A','L2C','L2A'].map(x=>g+'_'+x);
  return `<div class="rscroll"><table class="${cls}"><tr><th colspan="${F19_TANKS.length}" class="grp">ถังเรซิน</th></tr>
      <tr>${F19_TANKS.map(k=>`<th>${k}</th>`).join('')}</tr><tr>${F19_TANKS.map(k=>`<td class="c">${cell(k)}</td>`).join('')}</tr></table></div>
    <div class="rscroll"><table class="${cls}" style="margin-top:10px"><tr><th colspan="4" class="grp">IX-DX</th><th colspan="4" class="grp">IX-FR</th></tr>
      <tr>${[...ix('IXDX'), ...ix('IXFR')].map(k=>`<th>${F19_RLBL(k)}</th>`).join('')}</tr><tr>${[...ix('IXDX'), ...ix('IXFR')].map(k=>`<td class="c">${cell(k)}</td>`).join('')}</tr></table></div>`;
}
const F19_RLBL = k => ({ IXDX_L1C:'L-1 C', IXDX_L1A:'L-1 A', IXDX_L2C:'L-2 C', IXDX_L2A:'L-2 A', IXFR_L1C:'L-1 C', IXFR_L1A:'L-1 A', IXFR_L2C:'L-2 C', IXFR_L2A:'L-2 A' })[k] || k;
const F19_FILT = ['SF505','SF600-1','SF600-2','SF1802-1','SF1802-2','SF1803-1','SF1803-2','กระดาษกรองหลัง Candle'];
const F19_P5Q = ['เฝ้าดูค่า %DS T104', 'เตรียมเบิกเอนไซม์เพิ่ม', 'ตรวจปั๊ม / อุปกรณ์ที่ผิดปกติ', 'ล้างไลน์ / ถังค้างอยู่', 'รอผล QC ชั่วโมงสุดท้าย'];
const F19_BAGS = [['candle','ถุงกรองหลัง Candle'], ['hot','ถุงกรองน้ำร้อน']];
function f19New(){ return { proc:'', procWhy:'', p1:[{}], resin:{}, p3:[{},{},{},{}], filt:{}, bags:{ candle:{}, hot:{} }, did:[{}], p5:[{}] }; }
let hSel = '', hPin = '', hTry = false, hResinOpen = false; const hTrim = new Set();
function f19Of(k){ const h = store.hand[k] = store.hand[k] || {}; if (!h.f19) h.f19 = f19New(); if (!h.f19.did) h.f19.did = [{}]; return h.f19; }
/* ส่งกะ ตอนที่ 1: ระบบดึงสิ่งที่ทำจากบันทึกการผลิตรายชั่วโมงของกะนั้น ให้พนักงานติ๊กเลือก (เฉพาะพนักงาน · หัวหน้างานใช้แบบเดิม) */
const didAutoOn = () => myRole().id==='op';
function f19Auto(sd, sh){
  const rows = (store.docs[sd] || { rows:{} }).rows, hs = sh.hours.filter(h=>hasData(rows[h])), out = [];
  if (!hs.length) return out;
  _date = sd;
  const sum = k => hs.reduce((a, h)=>{ _h = h; return a + (V(k, rows[h]) || 0); }, 0);
  const uniq = k => [...new Set(hs.map(h=>String(rows[h][k] ?? '').trim()).filter(Boolean))];
  const open = k => hs.filter(h=>{ _h = h; return V(k, rows[h])==='Open'; }).length;
  out.push({ k:'rec', what:`บันทึกการผลิตรายชั่วโมง ${hs.length} ชั่วโมง (${hs[0]}–${slotEnd(hs[hs.length-1])} น.)` });
  const m1 = sum('m3_103'), mat = uniq('material');
  if (m1) out.push({ k:'t103', what:`รับน้ำแป้งเข้า T103 รวม ${fx(m1,1)} m³${mat.length ? ' · วัตถุดิบ '+mat.join(', ') : ''}` });
  const bst = uniq('batchST'); if (bst.length) out.push({ k:'bst', what:`บันทึก Batch ST ${bst.join(', ')}` });
  const na = open('naoh'), hc = open('hcl');
  if (na || hc) out.push({ k:'ph', what:`ควบคุม pH T103 · ${[na && `เปิด NaOH ${na} ชั่วโมง`, hc && `เปิด HCl ${hc} ชั่วโมง`].filter(Boolean).join(' · ')}` });
  const aa = sum('actual'), br = uniq('brand');
  if (aa) out.push({ k:'enz', what:`เติมเอนไซม์ Alpha amylase${br.length ? ' ('+br.join(', ')+')' : ''} รวม ${fx(aa,0)} ลิตร` });
  const m2 = sum('m3_104'), tg = uniq('target');
  if (m2) out.push({ k:'t104', what:`ส่งน้ำแป้งออกจาก T104 รวม ${fx(m2,1)} m³${tg.length ? ' · Target '+tg.join(', ') : ''}` });
  const rc = hs.filter(h=>rows[h].recStatus==='ReCirculate');
  if (rc.length) out.push({ k:'rc', what:`วนกลับ (Recirculation) ${rc.length} ครั้ง รวม ${fx(rc.reduce((a, h)=>{ _h = h; return a + (V('recDur', rows[h]) || 0); }, 0),0)} นาที (${rc.join(', ')})` });
  hs.filter(h=>rows[h]._edits).forEach(h=>{ const w = logOf(rows[h]).map(x=>String(x.why||'').trim()).filter(Boolean).pop(); out.push({ k:'ed:'+h, what:`แก้ไขบันทึกชั่วโมง ${h}${w ? ' · '+w : ''}` }); });
  hs.filter(h=>String(rows[h].remark||'').trim()).forEach(h=>out.push({ k:'rm:'+h, what:`${h} · ${String(rows[h].remark).trim()}` }));
  return out;
}
/* รายการที่ระบบดึง + รายการที่เคยติ๊กไว้แต่ไม่มีในบันทึกแล้ว · อัปเดตข้อความของที่ติ๊กไว้ให้ตรงกับบันทึกล่าสุด */
function f19AutoList(f, sd, sh){
  const auto = f19Auto(sd, sh), by = Object.fromEntries(auto.map(a=>[a.k, a]));
  (f.did || []).forEach(r=>{ if (!r.auto) return; if (by[r.auto]) r.what = by[r.auto].what; else auto.push({ k:r.auto, what:r.what }); });
  return auto;
}
function f19AutoSet(f, auto, on){
  const man = (f.did || []).filter(r=>!r.auto);
  f.did = [...auto.filter(a=>on.has(a.k)).map(a=>({ what:a.what, auto:a.k })), ...(man.length ? man : [{}])];
}
const f19Get = (o, p) => p.split('.').reduce((a, k)=>a==null ? a : a[k], o);
function f19Set(o, p, v){ const ks = p.split('.'), last = ks.pop(); const t = ks.reduce((a, k)=>(a[k] = a[k] ?? (/^\d+$/.test(k) ? {} : {})), o); t[last] = v; }
/* ตรวจก่อนส่งกะ: คืนรายการ path ที่ยังไม่ครบ */
/* ป้ายเหนือช่องเขียนเอง: ยังไม่มีรายการ = ต้องเขียน · ติ๊กแล้ว = ไม่บังคับ */
const handOwnLbl = picked => picked ? 'เขียนเพิ่มเอง (ถ้ามี)' : 'เขียนเองอย่างน้อย 1 รายการ <span class="req">*</span>';
function f19Missing(f){
  const m = [];
  if (hLateOn && !String(f.lateWhy||'').trim()) m.push('lateWhy');
  /* แต่ละตอนต้องมีอย่างน้อย 1 รายการ (ติ๊กจากที่ระบบดึง หรือเขียนเอง) เพื่อให้กะถัดไปมีข้อมูล · ช่องเขียนเองที่ว่างไม่นับ (พนักงาน/หัวหน้างานกฎเดียวกัน 23/12) */
  const need = (key, c) => { const L = f[key] || [{}]; if (L.some(r=>String(r[c]||'').trim())) return; m.push(`${key}.${Math.max(0, L.findIndex(r=>!r.auto && !r.sys))}.${c}`); };
  need('did', 'what');
  if (!f.noP5) need('p5', 'topic');   /* ติ๊ก "ไม่มีงานค้าง" แล้วไม่ต้องกรอกตอนที่ 2 */
  return m;
}
function renderHand(){
  const op = lateRole(); if (myRole().id==='hd'){ hPin = ''; renderHandHist(); return handBadge(); }   /* หัวหน้าแผนกไม่มีกะ: ดูประวัติอย่างเดียว */
  if (!op) hHist = false;   /* 23/12: หัวหน้างานมีแท็บประวัติเหมือนพนักงาน */
  if (hChk && lateRole() && !hPin){ hLateMode = false; hChk==='todo' ? renderHandTodo() : renderHandCheck(); return handBadge(); }
  if (hHist && !hPin){ hLateMode = false; renderHandHist(); return handBadge(); }
  renderHandBody(); renderHandBar(); handBadge(); if (lateRole()) $('#v-hand').insertAdjacentHTML('beforeend', handDemoRow());
  if (op && !hPin) $('#v-hand').insertAdjacentHTML('afterbegin', handTabs());
}
/* ---------- ประวัติการส่งรับกะ (22/12): พนักงาน = แท็บบนหน้าส่งกะ · ออฟฟิศ = แฟ้ม F-FR-19 ในคลังเอกสาร (renderArch) ดูอย่างเดียว · อ่านจาก store.hand ทุกใบที่ส่งแล้ว ---------- */
let hHist = false, hhF = 'all', hhN = 7, hhPick = '';   /* hhN = จำนวนวันที่แสดง · hhPick = วัน/เดือน/ช่วงที่เลือกในปฏิทิน (ทุกบทบาท) */
const handTabs = () => `<div class="hhtabs" role="tablist">${[[0,'ส่งกะ / รับกะ'],[1,'ประวัติการส่งรับกะ']].map(([v,t])=>`<button type="button" role="tab" data-srtab="${v}" aria-selected="${!hChk && !!v===hHist}" class="${!hChk && !!v===hHist ? 'on' : ''}">${t}</button>${v ? '' : hcTab()}`).join('')}</div>`;
/* ประวัติ (23/12): พนักงานเห็นเฉพาะของพนักงาน · หัวหน้างานและหัวหน้าแผนกสลับดู พนักงาน / หัวหน้างาน ได้ (อ่านอย่างเดียว) */
const hhTwo = () => ['sh','hd'].includes(myRole().id);
let hhDoc = '';   /* ใบที่เปิดดูอย่างเดียวจากประวัติ 'วันผลิต|กะ' */
function renderHandHist(){
  const v = $('#v-hand'), H = hhSrc(), tabs = lateRole() ? handTabs() : '';
  if (hhDoc && (H[hhDoc] || {}).at){ v.innerHTML = `<div class="hhro">${handRO(H, hhDoc, 'data-hhback')}</div>`; return; }
  hhDoc = '';
  const sw = hhTwo() ? `<div class="seg asw" role="group" aria-label="เลือกดูของใคร">${Object.entries(HH_WHO).map(([w, t])=>`<button type="button" data-hhwho="${w}" aria-pressed="${w===hhWho}" class="${w===hhWho ? 'on' : ''}">${t}</button>`).join('')}</div>` : '';
  v.innerHTML = (sw ? `<div class="hhtop">${tabs}${sw}</div>` : tabs) + handHistCard();
}
/* ใบส่งกะแบบดูอย่างเดียว + ปุ่มกลับ (คลังเอกสารออฟฟิศ · ประวัติของหัวหน้างาน / หัวหน้าแผนก) */
function handRO(H, k, back){
  const [d, sid] = k.split('|'), sh = SHIFTS.find(x=>x.id===sid), ho = H[k], f0 = ho.f19 || f19New(), keep = (a, t) => { const r = (a || []).filter(t); return r.length ? r : [{}]; };
  const f = { ...f0, p5:keep(f0.p5, r=>r.topic), did:keep(f0.did, r=>r.what), p1:keep(f0.p1, r=>r.t||r.cause||r.fix) }, t = iso => iso ? new Date(iso).toTimeString().slice(0,5)+' น.' : '–';
  return `<div class="ahd"><button type="button" class="dvback" ${back} title="กลับ" aria-label="กลับ">${AR_SVG('<path d="M15 6l-6 6 6 6"/>', 2, 20)}</button><div><h2>${esc(sh.name)} · ${fmtDate(d)}</h2><small>${AR_HAND.code} · ${HH_WHO[hhWho]} · ${ho.recvBy ? `รับกะแล้วโดย ${esc(ho.recvBy)}` : hcTx(ho, hhNow())}${ho.chk ? ` · ${ho.chk.st==='ok' ? 'ตรวจผ่านโดย' : 'ตรวจไม่ผ่านโดย'} ${esc(ho.chk.by)}${ho.chk.note ? ' ('+esc(ho.chk.note)+')' : ''}` : ''}${ho.late ? ` · ส่งย้อนหลัง${ho.lateWhy ? ' ('+esc(ho.lateWhy)+')' : ''}` : ''}</small></div></div>${f19Paper(f, ho, d, sh, t)}`;
}
const hhRender = () => myRole().id==='ad' ? renderArch() : renderHand();
/* ออฟฟิศเลือกดูได้ 2 ชุด (22/12): op = พนักงาน (store.hand) · sh = หัวหน้างาน (store.hvHand ของ head.js · โครงสร้างเดียวกัน อ่านอย่างเดียว) */
let hhWho = 'op';
const HH_WHO = { op:'พนักงาน', sh:'หัวหน้างาน' }, hhSet = w => (w==='sh' ? store.hvHand : window.handOpReal ? window.handOpReal() : store.hand) || {},   /* หัวหน้างานอยู่หน้าส่งกะ: store.hand ถูกสลับเป็นของหัวหน้างาน จึงขอของพนักงานจาก head.js */
  hhNow = () => myRole().id==='op' ? 'op' : hhWho, hhSrc = () => hhSet(hhNow());
/* กะที่ไม่ได้ส่ง แต่กะถัดไปกดรับกะแล้ว (store.handAck) */
const hhAck = k => (store.handAck || {})[(hhNow()==='sh' ? 'sh:' : '')+k];
/* แบบรายวัน (22/12 ออกแบบใหม่): 1 วันผลิต = 1 แถว · 3 ช่อง เช้า/บ่าย/ดึก → เห็นทันทีว่ากะไหนรอรับ ส่งย้อนหลัง หรือไม่ได้ส่ง */
function handHistCard(){
  const ad = myRole().id==='ad', H = hhSrc(), c = curSlot(), ci = SHIFTS.indexOf(shiftOf(c.hour));
  const stOf = k => { const h = H[k] || {}, [d, sid] = k.split('|'); if (h.at) return !h.recvBy ? 'wait' : 'ok'; if (hhAck(k)) return 'take';
    const past = d < c.date || (d===c.date && SHIFTS.findIndex(x=>x.id===sid) < ci); return !past ? 'todo' : handWorked(k, H) ? 'miss' : 'none'; };
  const sp = hhNow()==='sh', acks = Object.keys(store.handAck || {}).filter(k=>k.startsWith('sh:')===sp).map(k=>k.replace('sh:', ''));
  const all = [...new Set([...Object.keys(H).filter(k=>H[k].at), ...acks].map(k=>k.split('|')[0]))].sort().reverse();
  const dates = all.filter(d=>pickHit(d, hhPick)), keys = dates.flatMap(d=>SHIFTS.map(x=>d+'|'+x.id));
  const FL = [['all','ทั้งหมด',k=>!!(H[k] || {}).at || stOf(k)==='take'], ad ? ['wait','ยังไม่รับกะ',k=>stOf(k)==='wait'] : ['ok','รับกะ',k=>['ok','take'].includes(stOf(k))], ['late',ad ? 'ส่งย้อนหลัง' : 'ส่งกะย้อนหลัง',k=>!!(H[k] || {}).at && !!H[k].late], ['miss','ไม่ได้ส่งกะ',k=>['miss','take'].includes(stOf(k))]];
  if (!FL.some(f=>f[0]===hhF)) hhF = 'all'; const hit = FL.find(f=>f[0]===hhF)[2], days = dates.filter(d=>hhF==='all' || SHIFTS.some(x=>hit(d+'|'+x.id))), show = days.slice(0, hhN);
  const hm = at => { const t = new Date(at); return at && !isNaN(t) ? t.toTimeString().slice(0,5) : ''; }, full = at => { const t = new Date(at); return at && !isNaN(t) ? `${fmtDate(ymd(t))} ${hm(at)} น.` : ''; };
  /* ช่องแบบไอคอนสถานะ ใต้หัวตาราง 2 ชั้น (ผู้ใช้เลือก 22/12): บรรทัดแรก = สถานะ · บรรทัดสอง = ผู้ส่ง เวลา → ผู้รับ เวลา
     ตารางแคบ: เหลือแค่ชื่อ ไม่แสดงเวลา (ผู้ใช้สั่งเอาเวลาท้ายสถานะออก) · ชื่อเต็ม วันเวลา เหตุผลอยู่ในใบ */
  const fn = n => esc(String(n || '–').split(' ')[0]);
  const IC = { ok:'<path d="M6 12.5l4 4 8-9"/>', wait:'<circle cx="12" cy="12" r="8"/><path d="M12 7.500V12l3 2"/>', miss:'<path d="M12 6.500v7M12 17.200v.1"/>', late:'<path d="M8 8H5V5M5.300 8A8 8 0 1 1 4 12.500"/>' };
  const ico = t => `<span class="hdi ${t}"><svg viewBox="0 0 24 24" aria-hidden="true">${IC[t]}</svg></span>`;
  const cell = (d, sh) => { const k = d+'|'+sh.id, h = H[k] || {}, st = stOf(k), off = hhF!=='all' && !hit(k) ? ' off' : '', td = (cls, body) => `<td class="hpl${off}">${esc(sh.name)}</td><td colspan="2" class="hps ${cls}${off}">${body}</td>`;
    if (st==='none' || st==='todo') return td('hpe', st==='none' ? '<span aria-hidden="true">–</span><span class="hdsr">ไม่มีการทำงาน</span>' : sh===SHIFTS[ci] ? 'ยังไม่ส่งกะ' : 'ยังไม่ถึงกะ');
    const ow = (USERS.find(u=>u.r===hhNow() && u.sh===sh.id) || {}).name;   /* คนประจำกะนั้น = คนที่ต้องส่งกะ */
    if (st==='miss') return td('hcmiss', `<div class="hdc" title="ผู้ที่ไม่ได้ส่งกะ ${esc(ow || '–')}">${ico('miss')}<span class="hdx"><b>ไม่ได้ส่งกะ</b><small>${fn(ow)}<i>→</i>–</small></span></div>`);
    if (st==='take'){ const a = hhAck(k); return td('hcmiss', `<div class="hdc" title="ผู้ที่ไม่ได้ส่งกะ ${esc(ow || '–')} · รับกะโดย ${esc(a.by)} · ${full(a.at)}">${ico('miss')}<span class="hdx"><b>ไม่มีข้อมูลการส่งกะ</b><small>${fn(ow)}<i>→</i>${fn(a.by)}<time class="hc2">${hm(a.at)}</time></small></span></div>`); }
    const t = st==='wait' ? (hcSt(h)==='ret' ? 'miss' : 'wait') : h.late ? 'late' : 'ok', txt = st==='wait' ? hcTx(h, hhNow()) : h.late ? 'ส่งย้อนหลัง' : 'รับกะแล้ว', np = !!(h.f19 || {}).noP5;
    return td('hc'+t, `<button type="button" class="hdc" ${ad ? `data-arhand="${k}"` : hhTwo() ? `data-hhview="${k}"` : `data-ho="view|${k}"`} aria-label="ดูบันทึกส่งกะ ${esc(sh.name)} ${fmtDate(d)} · ${txt}${np ? ' · ไม่มีงานค้าง' : ''} · ส่ง ${esc(h.by || '–')} ${full(h.at)}${h.recvBy ? ` · รับ ${esc(h.recvBy)} ${full(h.recvAt)}` : ''}${h.late ? ` · ${esc(h.lateWhy || '')}` : ''}">${ico(t)}
      <span class="hdx"><b>${txt}${np ? '<em> · ไม่มีงานค้าง</em>' : ''}</b><small>${fn(h.by)}<time class="hc2">${hm(h.at)}</time><i>→</i>${h.recvBy ? `${fn(h.recvBy)}<time class="hc2">${hm(h.recvAt)}</time>` : 'รอคนรับ'}</small></span><svg class="hdgo" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg></button>`); };
  return `<div class="card hhcard"><div class="hhf"><div class="seg hhs" role="group" aria-label="กรองตามสถานะ">${FL.map(([k,t,f])=>{ const n = keys.filter(f).length; return `<button type="button" data-srflt="${k}" aria-pressed="${k===hhF}" class="${k===hhF ? 'on' : ''}">${t} <i>${n}</i></button>`; }).join('')}</div><div class="hhp">${dayBox('srPick', hhPick, all, c.date)}${clrBtn('sr', '', hhPick)}</div></div>
    ${show.length ? `<div class="hpq"><table class="hpt"><thead><tr><th rowspan="2" class="hpd">วันผลิต</th>${SHIFTS.map(x=>`<th colspan="2" class="hps">${esc(x.name)}<small>${shRange(x)}</small></th>`).join('')}</tr><tr class="sub">${SHIFTS.map(()=>'<th class="hps">ผู้ส่ง</th><th class="hpr">ผู้รับ</th>').join('')}</tr></thead>
      <tbody>${show.map(d=>`<tr><td class="hpd">${fmtDate(d)}${d===c.date ? '<small>วันนี้</small>' : ''}</td>${SHIFTS.map(x=>cell(d, x)).join('')}</tr>`).join('')}</tbody></table></div>`
      : `<p class="muted" style="margin:0;padding:40px;text-align:center;border-top:1px solid var(--line-soft)">${{ ok:'ยังไม่มีใบที่รับกะแล้ว', wait:'ไม่มีบันทึกที่รอรับกะ', late:'ไม่มีใบที่ส่งย้อนหลัง', miss:'ส่งกะครบทุกกะ' }[hhF] || (all.length ? 'ไม่มีประวัติในช่วงที่เลือก' : 'ยังไม่มีประวัติการส่งรับกะ')}</p>`}
    ${days.length > show.length ? `<div class="hhmore"><button type="button" class="btn" data-srmore>ดูวันก่อนหน้า (อีก ${days.length - show.length} วัน)</button></div>` : ''}</div>`;
}
document.addEventListener('click', e=>{ if (!e.target.closest) return;
  const t = e.target.closest('[data-srtab]'); if (t){ hChk = ''; hHist = t.dataset.srtab==='1'; hhF = 'all'; hhN = 7; hhPick = ''; hPin = ''; return renderHand(); }
  const w = e.target.closest('[data-hhwho]'); if (w){ if (w.dataset.hhwho!==hhWho){ hhWho = w.dataset.hhwho; hhF = 'all'; hhN = 7; hhPick = ''; } return renderHand(); }
  const o = e.target.closest('[data-hhview]'); if (o){ hhDoc = o.dataset.hhview; renderHand(); return scrollTo(0, 0); }
  if (e.target.closest('[data-hhback]')){ hhDoc = ''; renderHand(); return scrollTo(0, 0); }
  const f = e.target.closest('[data-srflt]'); if (f){ hhF = f.dataset.srflt; hhN = 7; return hhRender(); }
  if (e.target.closest('[data-srmore]')){ hhN += 7; hhRender(); }
});
document.addEventListener('change', e=>{ if (e.target.id==='srPick'){ hhPick = e.target.value; hhN = 7; hhRender(); } });
DPX.sr = () => { hhPick = ''; hhN = 7; hhRender(); };
/* เดโม: ใบส่งรับกะของ 3 วันก่อน (ใส่ครั้งเดียว · ไม่ทับใบที่มีอยู่) ให้หน้าประวัติมีข้อมูล · มี 1 ใบส่งย้อนหลัง */
function seedHandHist(w = 'op'){   /* w = 'sh': ใบของหัวหน้างาน (เรียกหลัง initExt เพราะ head.js ตั้งต้น store.hvHand ตอนนั้น) */
  const sp = w==='sh', flag = sp ? 'shHandHistV' : 'handHistV'; if (store[flag]) return;
  const H = sp ? (store.hvHand = store.hvHand || {}) : store.hand, ops = SHIFTS.map(s=>USERS.find(u=>u.r===w && u.sh===s.id)); if (ops.some(u=>!u)) return;
  const P5 = sp ? ['ติดตามค่าเติมเอนไซม์เกินเกณฑ์ T103','รอพนักงานแก้แถวที่ตีกลับ 1 ชั่วโมง','ปั๊ม P105 รอช่างซ่อม ตามงานซ่อมบำรุงต่อ','ตรวจเอกสาร WIP1 ช่วงท้ายกะให้ครบก่อนส่งพนักงานสำนักงาน'] : ['เฝ้าดู %DS T104 ชั่วโมงแรก','ถังเอนไซม์เหลือประมาณ 1/3 เตรียมเบิกเพิ่ม','ปั๊ม P105 รอช่างซ่อม ใช้ P106 แทนอยู่','ตรวจแรงดัน SF600-2 ทุก 2 ชั่วโมง'];
  const iso = (d, m) => { const t = new Date(d); t.setMinutes(t.getMinutes()+m); return ymd(t)+'T'+t.toTimeString().slice(0,8); };
  for (let i = 1; i <= 3; i++) SHIFTS.forEach((sh, n)=>{ const t = new Date(curSlot().date+'T00:00:00'); t.setDate(t.getDate()-i); const d = ymd(t), k = d+'|'+sh.id;
    if (H[k]) return; const end = new Date(`${calDate(d, sh.hours[7])}T${sh.hours[7]}:00`); end.setHours(end.getHours()+1);
    const f = demoF19(), late = i===2 && sh.id===(sp ? 'C' : 'B'), a = P5[(i*3+n) % 4], b = P5[(i*3+n+1) % 4]; f.p5 = [{ topic:a }, { topic:b }]; if (sp) f.did = [{ what:'ตรวจทานบันทึกการผลิตครบ 8 ชั่วโมง' }, { what:'ส่งเอกสาร WIP1 ให้พนักงานสำนักงาน' }]; if (late) f.lateWhy = 'ลืมกดส่งก่อนออกกะ';
    H[k] = { f19:f, by:ops[n].name, byRole:ops[n].role, at:iso(end, late ? 95 : -(4+i+n)), note:a+' · '+b, recvBy:ops[(n+1) % 3].name, recvAt:iso(end, late ? 110 : 3+i+n), ...(late ? { late:1, lateWhy:f.lateWhy } : {}) }; });
  store[flag] = 1; save();
}
let hLateOn = false;   /* ฟอร์มที่เปิดอยู่เป็นการส่งกะย้อนหลัง */
function renderHandBody(){
  const el = $('#v-hand'), { date, hour } = handSlot(), cs = shiftOf(hour), p = prevShift(date, cs.id), role = myRole().id;
  const curK = date+'|'+cs.id, prevK = p.date+'|'+p.sh.id;
  /* เลือกกะอัตโนมัติตามเวลาจริง: ถ้ากะก่อนส่งมาแล้วยังไม่รับ → รับกะก่อน, ไม่งั้น → บันทึกส่งกะของกะปัจจุบัน */
  const pv = store.hand[prevK] || {}, cv = store.hand[curK] || {}, mine = me().sh || '';
  const nx = SHIFTS[(SHIFTS.findIndex(x=>x.id===cs.id)+1) % SHIFTS.length];
  const inc = lateRole() ? handIncLate() : '';
  if (!hPin || !lateRole()) hLateMode = false;
  if (hPin) hSel = hPin;
  else if (role==='hd') hSel = cv.at && !cv.hdBy ? curK : prevK;
  else if (lateRole() && mine && mine!==cs.id) hSel = cv.at && !cv.recvBy && hcPass(cv) && mine===nx.id ? curK : inc || curK;   /* พนักงานกะอื่น: กะถัดไปมาถึงก่อนเวลา → รับกะ */
  else hSel = pv.at && !pv.recvBy && hcPass(pv) ? prevK : inc || curK;
  const [sd, sid] = hSel.split('|'), sh = SHIFTS.find(x=>x.id===sid), ho = store.hand[hSel] || {}, f = ho.f19 || f19New();
  if (ho.f19 && !hTrim.has(hSel)){ hTrim.add(hSel); const k = f.p5.filter(r=>r.topic); f.p5 = k.length ? k : [{}]; const kd = (f.did||[]).filter(r=>r.what); f.did = kd.length ? kd : [{}]; const k1 = f.p1.filter(r=>r.t||r.cause||r.fix); f.p1 = k1.length ? k1 : [{}]; }
  const isCur = hSel===curK, sent = !!ho.at, recv = !!ho.recvBy;
  const notMine = lateRole() && mine && mine!==cs.id;   /* พนักงานที่ไม่ได้อยู่กะปัจจุบัน */
  const isOp = lateRole(), rvN = HC_BY[hcMine()], cst = isOp ? hcSt(ho) : '', reEdit = isOp && cst==='ret' && mine===sid;   /* ตรวจผ่านแล้วแก้ไม่ได้ · ตรวจไม่ผ่าน = แก้แล้วส่งใหม่ */
  const lateForm = hLateOn = lateRole() && cst!=='ok' && !isCur && mine===sid && !recv && (sent ? !!ho.late : hLateMode);   /* ส่งกะย้อนหลัง: คนของกะนั้นเท่านั้น */
  const canEdit = lateForm || reEdit || (isCur && !recv && cst!=='ok' && (role==='op' || role==='sh') && !notMine);
  const canRecv = sent && !recv && hcPass(ho) && (role==='op' || role==='sh') && (isCur ? mine===nx.id : (!mine || mine===nextShId(sid)));
  const canHd = role==='hd' && sent && !ho.hdBy;
  const dis = canEdit ? '' : 'disabled', miss = hTry && canEdit ? new Set(f19Missing(f)) : new Set();
  const er = p => miss.has(p) ? 'err' : '';
  const inp = (p, ph='', type='text') => {
    if (type==='time'){ const v = f19Get(f, p) || '';
      return canEdit ? `<div class="tpw ${er(p)}"><div class="tpbox">${timePick(`data-hft="${p}"`, v)}</div></div>`
        : `<input value="${v ? esc(v)+' น.' : ''}" disabled>`; }
    return `<input type="${type}" data-hf="${p}" value="${esc(f19Get(f, p) ?? '')}" placeholder="${ph}" class="${er(p)}" ${dis}>`; };
  const tg = p => { const v = f19Get(f, p); return `<span class="tg ${er(p)}"><button type="button" class="ok ${v==='ok'?'on':''}" data-htg="${p}" data-v="ok" ${dis}>ปกติ</button><button type="button" class="ng ${v==='ng'?'on':''}" data-htg="${p}" data-v="ng" ${dis}>ไม่ปกติ</button></span>`; };
  const t = iso => iso ? new Date(iso).toTimeString().slice(0,5)+' น.' : '–';
  const keys = Object.keys(store.hand).filter(k=>store.hand[k].at).sort().reverse();
  const opts = [...new Set([curK, prevK, ...keys])].sort().reverse();
  const shLbl = k => { const [d, i] = k.split('|'), x = SHIFTS.find(y=>y.id===i); return `${fmtDate(d)} · ${x.name}`; };
  const stLbl = h => isOp ? hcTx(h, hcMine()) : !h || !h.at ? 'ยังไม่ส่งกะ' : !h.recvBy ? (h.late ? 'ส่งย้อนหลัง · รอรับกะ' : 'ส่งแล้ว · รอรับกะ') : 'รับกะแล้ว';
  const msg = hPin ? `กำลังดูบันทึกส่งกะ · <b>${shLbl(hSel)}</b> — ${stLbl(store.hand[hSel])}`
    : role==='hd' ? `บันทึกส่งกะล่าสุด · <b>${shLbl(hSel)}</b> — ${stLbl(store.hand[hSel])}`
    : hSel===prevK ? `<b>${esc(p.sh.name)} ${shRange(p.sh)}</b> ส่งกะมาให้คุณแล้ว · อ่านแล้วกด <b>รับกะ</b> ด้านล่าง จากนั้นระบบจะเปิดบันทึกส่งกะของกะคุณให้`
    : cv.at ? `ส่งกะของ <b>${esc(cs.name)} ${shRange(cs)}</b> แล้ว`
    : `บันทึกส่งกะของ <b>${esc(cs.name)} ${shRange(cs)}</b> (ตามเวลาปัจจุบัน) · กรอกแล้วกด <b>ส่งกะ</b> ระบบจะส่งต่อให้ <b>${esc(nx.name)} ${shRange(nx)}</b>`;
  const lateOpt = k => { const h = store.hand[k] || {}; return h.at ? (h.late ? 'ส่งย้อนหลังแล้ว' : 'ส่งแล้ว') : handWorked(k) ? 'ยังไม่ได้ส่ง' : 'ไม่มีบันทึกการผลิต'; };
  const daySel = `<select id="hLateDay" aria-label="เลือกวันผลิต">${handOwnPast().map(k=>`<option value="${k}" ${k===hSel ? 'selected' : ''}>${fmtDate(k.split('|')[0])} · ${lateOpt(k)}</option>`).join('')}</select>`, backBtn = '<button type="button" class="btn hlbk" data-hback title="กลับ" aria-label="กลับ"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button>';
  const lateTop = !hLateMode ? '' : sent ? `<div class="card hlate done"><div class="hlh">${backBtn}<div><h2>ส่งกะย้อนหลัง</h2><small>${esc(sh.name)} ${shRange(sh)}</small></div><label class="hlday">วันผลิต${daySel}</label></div>
      <dl class="hlinf" role="status"><div><dt>สถานะ</dt><dd class="${recv || cst==='ok' ? 'ok' : cst==='ret' ? 'ret' : 'wait'}">${recv ? `รับกะแล้ว โดย ${esc(ho.recvBy)}` : cst==='ret' ? `${rvN}ตรวจไม่ผ่าน` : cst==='wait' ? `ส่งแล้ว รอ${rvN}ตรวจ` : cst==='ok' ? 'ตรวจผ่านแล้ว รอกะถัดไปรับกะ' : 'ส่งแล้ว รอกะถัดไปรับกะ'}</dd></div><div><dt>ส่งเมื่อ</dt><dd>${fmtDate(ho.at.slice(0,10))} ${t(ho.at)}</dd></div>${ho.late ? `<div><dt>เหตุผลที่ส่งย้อนหลัง</dt><dd>${esc(ho.lateWhy || '–')}</dd></div>` : ''}</dl></div>`
    : `<div class="card hlate ${er('lateWhy')}"><div class="hlh">${backBtn}<div><h2>ส่งกะย้อนหลัง</h2><small>${esc(sh.name)} ${shRange(sh)} · เลือกวันที่ลืมส่ง ใส่เหตุผล แล้วกดส่งกะด้านล่าง</small></div></div>
      <div class="hlf"><label>วันผลิต${daySel}</label><label>เหตุผลที่ส่งย้อนหลัง <span class="req">*</span><input id="hLateWhy" data-hf="lateWhy" value="${esc(f.lateWhy || '')}" placeholder="เช่น ลืมกดส่งก่อนออกกะ"></label></div></div>`;
  const top = '<div id="handBar"></div>' + (hLateMode ? lateTop : hPin ? `<div class="hbar hbk"><button type="button" class="dvback" data-hback title="${hHist ? 'กลับไปประวัติ' : 'กลับไปกะปัจจุบัน'}" aria-label="${hHist ? 'กลับไปประวัติ' : 'กลับไปกะปัจจุบัน'}"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 6l-6 6 6 6"/></svg></button><span>${msg}</span></div>` : '');
  { const gk = !hPin && isCur && handGate(); if (gk){ el.innerHTML = top + handGateCard(gk); return; } }
  if (notMine && isCur && !canRecv){ const ms = SHIFTS.find(x=>x.id===mine);
    el.innerHTML = top + `<div class="card hnone"><h3 style="margin:0 0 6px">ตอนนี้เป็น${esc(cs.name)} ${shRange(cs)} · กะของคุณคือ${esc(ms.name)} ${shRange(ms)}</h3><p class="muted" style="margin:0">${mine!==nx.id ? `ยังไม่ถึงกะของคุณ · บันทึกส่งกะจะขึ้นให้รับเมื่อ${esc(SHIFTS[(SHIFTS.indexOf(ms)+2) % 3].name)}กดส่งกะ` : recv ? `คุณรับกะจาก${esc(cs.name)}แล้ว · ฟอร์มส่งกะของคุณจะเปิดเมื่อถึงเวลา${esc(ms.name)}` : `${esc(cs.name)}ยังไม่ได้กดส่งกะ · เมื่อส่งแล้ว บันทึกจะขึ้นที่นี่ให้คุณรับกะ`}</p>${handLateBtn()}</div>`; return; }
  if (!isCur && !sent && !lateForm){ el.innerHTML = top + `<div class="card" style="padding:40px;text-align:center"><h3 style="margin:0 0 6px">${esc(sh.name)} ${fmtDate(sd)} ยังไม่ได้ส่งกะ</h3><p class="muted" style="margin:0">เมื่อกะนั้นกดส่งกะ บันทึกส่งมอบงานจะขึ้นที่นี่ให้รับกะ</p></div>`; return; }
  const rows = (key, cols) => `${f[key].map((r, i)=>`<tr><td class="n">${i+1}</td>${cols.map(([c, ph, type])=>`<td>${inp(key+'.'+i+'.'+c, ph, type)}</td>`).join('')}${canEdit ? `<td class="x">${f[key].length > 1 ? `<button type="button" class="p5x" data-hdel="${key}.${i}" title="ลบแถวนี้">✕</button>` : ''}</td>` : ''}</tr>`).join('')}`;
  const add = key => canEdit ? `<button class="btn addr" data-hadd="${key}">+ เพิ่มแถว</button>` : '';
  const st = shiftStat(sd, sh), rKeys = F19_RESIN.flatMap(([, ...ks])=>ks), rAll = rKeys.length, rFill = rKeys.filter(k=>f.resin[k]).length;
  if (canRecv && f.noP5){   /* กะก่อนส่งมาแล้วแต่ไม่มีงานค้าง: ขึ้นการ์ดสั้น รับกะได้เลย (ใบเต็มดูได้ในประวัติ) */
    el.innerHTML = top + `<div class="card hnone"><h3 style="margin:0 0 6px">ไม่มีข้อมูลงานค้าง</h3><p class="muted" style="margin:0">กะก่อนหน้า: ${esc(sh.name)} ${shRange(sh)} · ${fmtDate(sd)}</p><div class="rcbt"><button type="button" class="btn primary" data-hrecv>รับกะ</button></div></div>`; return; }
  if (!canEdit){
    const act = canRecv ? `<span class="muted">${ho.chk ? `${esc(ho.chk.by)} ตรวจผ่านแล้ว · ` : ''}อ่านบันทึกส่งมอบงานด้านบนแล้วกดรับกะ</span>${handLateBtn()}<button class="btn primary big" data-hrecv>รับกะ</button>`
      : canHd ? `<span class="muted">ตรวจบันทึกแล้วลงนาม</span><button class="btn primary big" data-hhd>ลงนามหัวหน้าแผนก</button>`
      : `<span class="muted">${recv ? `รับกะแล้วโดย ${esc(ho.recvBy)} · ${t(ho.recvAt)}` : isOp ? `ส่งกะแล้ว · ${hcTx(ho, hcMine())}` : 'ส่งกะแล้ว · รอกะถัดไปรับกะ'}</span>${handLateBtn()}`;
    el.innerHTML = `<div class="hnar">${top}</div>` + f19Paper(f, ho, sd, sh, t) + `<div class="card f19act">${act}</div>`; return;
  }
  el.innerHTML = top + `<div class="card f19">
    <div class="fh"><img src="assets/ckap-logo.svg" alt=""><div><div class="co">บริษัท เจ้าคุณเกษตรพืชผล จำกัด · แผนกโรงน้ำเชื่อม</div><h2>บันทึกส่งมอบงานระหว่างกะ${isCur ? `<small>วันนี้ ${fmtDate(sd)}</small>` : ''}</h2></div>${canEdit ? `<button type="button" class="hghost hdemo" data-hdemo title="เดโม: เติมข้อมูลตัวอย่างให้ครบทุกตอน">⚡ เติมข้อมูลตัวอย่าง</button>` : ''}<div class="code">รหัสเอกสาร<b>F-FR-19</b></div></div>
    <div class="sec hinfo">
      <table class="rtb ftb itb"><thead><tr><th>ตำแหน่งงาน</th><th>ประจำกะที่</th><th>วันที่</th><th>เวลารับมอบงาน</th><th>ลงชื่อ (ผู้รับมอบ)</th></tr></thead>
        <tbody><tr><td>${esc(ho.byRole || (canEdit ? me().role : '–'))}</td><td>${esc(sh.name)} ${shRange(sh)}</td><td>${fmtDate(sd)}</td><td>${recv ? t(ho.recvAt) : '<span class="muted">รอกะถัดไป</span>'}</td><td>${ho.recvBy ? esc(ho.recvBy) : '<span class="muted">รอกะถัดไป</span>'}</td></tr></tbody></table>
    </div>
    <div class="sec hl2">
      <h3 class="hlhd"><span class="no">บันทึก</span>งานในกะนี้<small>เขียนสิ่งที่ทำ และงานที่ฝากกะถัดไป</small></h3>
      ${[['did','what','1','สิ่งที่ทำวันนี้',didAutoOn() ? 'ติ๊กจากบันทึกการผลิต หรือเขียนเพิ่มเอง' : 'งานที่ทำเสร็จในกะนี้','ok','✓','เช่น เปลี่ยนถุงกรอง Candle'],
         ['p5','topic','2','งานค้าง / งานที่ต้องทำต่อ','ฝากกะถัดไปทำต่อหรือเฝ้าดู','go','→','เช่น เฝ้าดูค่า %DS T104 ชั่วโมงแรก']].map(([key, c, no, title, sub, tone, ic, ph])=>{
        if (key==='did' && !(f.did || []).some(r=>!r.auto)) f.did = [...(f.did || []), {}];   /* มีช่องเขียนเองอย่างน้อย 1 ช่องเสมอ */
        const list = f[key] || [{}], n = list.filter(r=>String(r[c]||'').trim()).length;
        const rowsI = list.map((r, i)=>({ r, i })).filter(x=>!x.r.auto);
        let autoHtml = '';
        if (key==='did' && didAutoOn()){
          const au = f19AutoList(f, sd, sh), on = new Set(list.filter(r=>r.auto).map(r=>r.auto)), all = au.length && au.every(a=>on.has(a.k));
          autoHtml = `<div class="hau"><div class="hauh"><b>ระบบดึงจากบันทึกการผลิตของกะนี้</b><small>ติ๊กเลือกรายการที่ทำ</small>${au.length ? `<button type="button" class="hauall" data-hautoall="${all ? 0 : 1}">${all ? 'ยกเลิกทั้งหมด' : 'เลือกทั้งหมด'}</button>` : ''}</div>
            ${au.length ? au.map(a=>`<label class="hai ${on.has(a.k) ? 'on' : ''}"><input type="checkbox" data-hauto="${esc(a.k)}" ${on.has(a.k) ? 'checked' : ''}><span>${esc(a.what)}</span></label>`).join('') : '<p class="hau0">ยังไม่มีบันทึกการผลิตรายชั่วโมงในกะนี้</p>'}</div>
            <div class="hlsub">${au.length && !n && canEdit ? 'ติ๊กด้านบน หรือ' : ''}${handOwnLbl(n || !canEdit)}</div>`;
        }
        const none = key==='p5' && !!f.noP5;   /* ติ๊กไม่มีงานค้าง: ซ่อนช่องกรอก */
        if (key==='p5') autoHtml = `<label class="hai hnop ${none ? 'on' : ''}"><input type="checkbox" data-hnop5 ${none ? 'checked' : ''} ${dis}><span>ไม่มีงานค้าง</span></label>`;
        return `<div class="hlc ${tone}"><h3><span class="no">ตอนที่ ${no}</span><span class="hli">${ic}</span><div class="hlt"><b>${title}</b><small>${sub}</small></div>${none ? '' : `<span class="hln">${n} รายการ</span>`}</h3>
          ${autoHtml}${none ? '' : `<div class="hll">${rowsI.map(({ r, i }, j)=>`<div class="hlr"><span class="hlno">${j+1}</span><textarea rows="1" data-hf="${key}.${i}.${c}" placeholder="${ph}" class="${er(key+'.'+i+'.'+c)}" ${dis}>${esc(r[c] ?? '')}</textarea>${canEdit && rowsI.length > 1 ? `<button type="button" class="p5x" data-hdel="${key}.${i}" title="ลบรายการนี้">✕</button>` : ''}</div>`).join('')}</div>
          ${canEdit ? `<button type="button" class="hadd hladd" data-hadd="${key}">+ เพิ่มรายการ</button>` : ''}`}</div>`; }).join('')}
    </div>
    <div class="sec hsign"><h3><span class="no">ลงนาม</span>การส่งมอบงาน</h3>
      <table class="rtb ftb itb"><thead><tr><th>เวลาที่ส่งมอบ</th><th>ผู้ส่งมอบ</th><th>ผู้รับมอบ</th><th>หัวหน้าแผนก</th></tr></thead>
        <tbody><tr><td>${sent ? t(ho.at) : '<span class="muted">ยังไม่ส่ง</span>'}</td><td>${esc(ho.by || me().name)}</td><td>${ho.recvBy ? esc(ho.recvBy) : '<span class="muted">รอกะถัดไป</span>'}</td><td>${ho.hdBy ? esc(ho.hdBy)+' · '+t(ho.hdAt) : '<span class="muted">รอลงนาม</span>'}</td></tr></tbody></table>
    </div>
    <div class="hact">
      <div class="hst ${sent ? 'sent' : ''} ${ho.late ? 'late' : ''}"><span class="dot"></span><div><b>${sent ? `${ho.late ? 'ส่งกะย้อนหลังแล้ว' : 'ส่งกะแล้ว'} · ${t(ho.at)}` : 'ร่าง · ยังไม่ส่งกะ'}</b><small>${reEdit ? 'แก้ตามเหตุผลด้านบน แล้วส่งใหม่' : sent ? (isOp ? `แก้ไขได้จนกว่า${rvN}จะตรวจผ่าน` : 'แก้ไขได้จนกว่ากะถัดไปจะกดรับกะ') : 'ระบบบันทึกร่างให้อัตโนมัติระหว่างกรอก'}</small></div></div>
      ${handLateBtn()}<button type="button" class="hsend" data-hsend>${reEdit ? 'ส่งกะอีกครั้ง →' : sent ? 'บันทึกการแก้ไข' : lateForm ? 'ส่งกะย้อนหลัง →' : 'ส่งกะวันนี้ →'}</button>
    </div>
    <div class="act" style="display:none">
      ${canRecv ? `<span class="muted">อ่านบันทึกส่งมอบงานแล้วกดรับกะ</span><button class="btn primary big" data-hrecv>รับกะ</button>` : ''}
      ${canHd ? `<button class="btn primary big" data-hhd>ลงนามหัวหน้าแผนก</button>` : ''}
      ${!canEdit && !canRecv && !canHd ? `<span class="muted">${recv ? `รับกะแล้วโดย ${esc(ho.recvBy)}` : sent ? 'ส่งกะแล้ว · รอกะถัดไปรับกะ' : ''}</span>` : ''}
    </div></div>`;
}
/* แสดงบันทึกส่งกะในรูปแบบเอกสาร F-FR-19 (สำหรับกะถัดไปอ่านก่อนรับกะ / ดูย้อนหลัง) */
function f19Paper(f, ho, sd, sh, t){
  const dot = (v, w=90) => `<span class="dl" style="min-width:${w}px">${v ? esc(v) : ''}</span>`;
  const cb = (on, lbl) => `<span class="cb ${on?'on':''}">${on ? '☑' : '☐'}</span>${lbl}`;
  const pad = (arr, n) => arr.concat(Array.from({length:Math.max(0, n-arr.length)}, ()=>({})));
  const p1 = pad(f.proc==='ng' ? f.p1.filter(r=>r.t||r.cause||r.fix) : [], 3);
  const p5 = pad(f.p5.filter(r=>r.topic), 1);   /* เฉพาะรายการที่มี · ไม่มีเลยเหลือ 1 แถวว่าง */
  const filt = `<table class="pt pft"><tr><th style="width:190px">แผ่นกรอง</th><th style="width:80px">ปกติ</th><th style="width:80px">ไม่ปกติ</th><th>เพราะ</th></tr>${F19_FILT.map(n=>{ const x = f.filt[n] || {}; return `<tr class="${x.ok==='ng'?'ng':''}"><td class="nm">${esc(n)}</td><td class="c">${cb(x.ok==='ok','')}</td><td class="c">${cb(x.ok==='ng','')}</td><td>${esc(x.why||'')}</td></tr>`; }).join('')}</table>`;
  const bags = `<table class="pt pft" style="margin-top:8px"><tr><th style="width:190px">ถุงกรอง</th><th style="width:80px">ปกติ</th><th style="width:80px">ไม่ปกติ</th><th style="width:100px">เวลาเปลี่ยน</th><th>การแก้ไข</th></tr>${F19_BAGS.map(([k, n])=>{ const x = f.bags[k] || {}; return `<tr class="${x.ok==='ng'?'ng':''}"><td class="nm">${n}</td><td class="c">${cb(x.ok==='ok','')}</td><td class="c">${cb(x.ok==='ng','')}</td><td class="c">${x.t ? esc(x.t)+' น.' : ''}</td><td>${esc(x.fix||'')}</td></tr>`; }).join('')}</table>`;
  const resin = f19ResinTables(k=>esc(f.resin[k] || ''), 'pt prt');
  return `<div class="f19p">
    <table class="ph"><tr><td class="lg"><img src="assets/ckap-logo.svg" alt=""></td><td class="co">บริษัท เจ้าคุณเกษตรพืชผล จำกัด<br>แผนกโรงน้ำเชื่อม</td><td class="tt">บันทึกส่งมอบงานระหว่างกะ</td><td class="cd">รหัสเอกสาร<br><b>F-FR-19</b></td></tr></table>
    <div class="pl1"><span>ตำแหน่งงาน</span><b>${esc(ho.byRole||'')}</b><span>ประจำกะที่</span><b>${esc(sh.name+' '+shRange(sh))}</b><span>วันที่</span><b>${fmtDate(sd)}</b><span>เวลารับมอบงาน</span><b>${ho.recvAt ? t(ho.recvAt) : ''}</b><span>ลงชื่อ</span><b>${esc(ho.recvBy||'')}</b></div>
    <div class="ps"><u>ตอนที่ 1 : สิ่งที่ทำวันนี้</u></div>
    <table class="pt"><tr><th style="width:72px">ลำดับที่</th><th>สิ่งที่ทำ</th></tr>
      ${pad((f.did||[]).filter(r=>r.what), 1).map((r, i)=>`<tr><td class="c">${r.what ? i+1 : ''}</td><td>${esc(r.what||'')}</td></tr>`).join('')}</table>
    <div class="ps"><u>ตอนที่ 2 : งานค้าง / งานที่ต้องทำต่อ</u></div>
    <table class="pt"><tr><th style="width:72px">ลำดับที่</th><th>เรื่อง</th></tr>${f.noP5 ? '<tr><td class="c"></td><td>ไม่มีข้อมูลงานค้าง</td></tr>' : p5.map((r, i)=>`<tr><td class="c">${r.topic ? i+1 : ''}</td><td>${esc(r.topic||'')}</td></tr>`).join('')}</table>
    <div class="pl ft">เวลาที่ส่งมอบ ${dot(ho.at ? t(ho.at).replace(' น.','') : '', 50)} น. ผู้ส่งมอบ ${dot(ho.by, 120)} ผู้รับมอบ ${dot(ho.recvBy, 120)} หัวหน้าแผนก ${dot(ho.hdBy, 120)}</div>
    ${ho.late ? `<div class="plate"><b>หมายเหตุ:</b><span>ส่งกะย้อนหลังเมื่อ ${fmtDate(ho.at.slice(0,10))} ${t(ho.at)}</span><b>เหตุผล:</b><span>${esc(ho.lateWhy||'')}</span></div>` : ''}
  </div>`;
}
/* ป๊อปอัปเตือนกรอกไม่ครบ: บอกรายการที่ขาด กดแล้วพาไปที่ช่องนั้น */
function f19MissLbl(p){
  const a = p.split('.'), L = { t:'เวลา', cause:'สาเหตุ', fix:'การแก้ไข', topic:'งานค้าง / งานที่ต้องทำต่อ', ok:'เลือกสภาพ ปกติ / ไม่ปกติ', why:'สาเหตุที่ไม่ปกติ' };
  if (a[0]==='lateWhy') return ['ย้อนหลัง', 'เหตุผลที่ส่งกะย้อนหลัง'];
  if (a[0]==='proc') return ['ตอนที่ 1', 'เลือกกระบวนการผลิต ปกติ / ไม่ปกติ'];
  if (a[0]==='p1') return ['ตอนที่ 1', `แถวที่ ${+a[1]+1} · ${L[a[2]]}${a[2]==='fix' ? 'เบื้องต้น' : ''}`];
  if (a[0]==='did') return ['ตอนที่ 1', 'สิ่งที่ทำวันนี้ · ติ๊กจากรายการที่ระบบดึง หรือเขียนเองอย่างน้อย 1 รายการ'];
  if (a[0]==='p5') return ['ตอนที่ 2', `${L.topic} · ใส่อย่างน้อย 1 รายการ (ถ้าไม่มี ให้ติ๊ก ไม่มีงานค้าง)`];
  if (a[0]==='bags'){ const n = (F19_BAGS.find(x=>x[0]===a[1]) || [])[1]; return ['ตอนที่ 3', `${n} · ${a[2]==='t' ? 'เวลาเปลี่ยน' : L[a[2]]}`]; }
  const k = a.pop(), n = a.slice(1).join('.'); return ['ตอนที่ 3', `${n} · ${L[k]}`];
}
function f19Goto(p){
  f19MissClose();
  const q = v => vHand.querySelector(`[data-hf="${CSS.escape(p)}"], [data-hft="${CSS.escape(p)}"], [data-htg="${CSS.escape(p)}"]`);
  const el = q(); if (!el) return;
  const box = el.closest('td, .tg, .tpw') || el;
  box.scrollIntoView({ block:'center', behavior:'smooth' });
  box.classList.remove('flash'); void box.offsetWidth; box.classList.add('flash');
  setTimeout(()=>{ if (el.matches('input, textarea')) el.focus({ preventScroll:true }); }, 350);
}
function f19MissClose(){ document.getElementById('hMiss')?.remove(); }
function f19MissPop(m){
  f19MissClose();
  const d = document.createElement('div'); d.id = 'hMiss';
  d.innerHTML = `<div class="mbox" role="alertdialog" aria-modal="true">
    <div class="mh"><span class="ic">!</span><div><b>ยังกรอกไม่ครบ ${m.length} จุด</b><small>ต้องกรอกให้ครบก่อนจึงจะส่งกะได้ · กดที่รายการเพื่อไปยังช่องนั้น</small></div></div>
    <div class="ml">${m.map(p=>{ const [s, t] = f19MissLbl(p); return `<button type="button" data-hgo="${esc(p)}"><span class="s">${s}</span>${esc(t)}<span class="go">ไปที่ช่อง →</span></button>`; }).join('')}</div>
    <div class="mf"><button type="button" class="hghost" data-hmclose>ปิด</button><button type="button" class="hsend" data-hgo="${esc(m[0])}">ไปช่องแรกที่ยังไม่กรอก</button></div></div>`;
  d.addEventListener('click', e=>{ const g = e.target.closest('[data-hgo]'); if (g) return f19Goto(g.dataset.hgo); if (e.target===d || e.target.closest('[data-hmclose]')) f19MissClose(); });
  document.body.appendChild(d);
}
document.addEventListener('keydown', e=>{ if (e.key==='Escape') f19MissClose(); });
const vHand = document.getElementById('v-hand');
/* ช่องรายการส่งกะ: ขยายความสูงตามข้อความ ให้เห็นที่พิมพ์ครบ */
function hlFit(t){ t.style.height = 'auto'; t.style.height = t.scrollHeight + 2 + 'px'; }
new MutationObserver(()=>vHand.querySelectorAll('.hlr textarea').forEach(t=>{ if (!t.dataset.fit){ t.dataset.fit = 1; hlFit(t); } })).observe(vHand, { childList:true, subtree:true });
window.addEventListener('resize', ()=>vHand.querySelectorAll('.hlr textarea').forEach(hlFit));
vHand.addEventListener('input', e=>{ const p = e.target.dataset.hf; if (!p) return; f19Set(f19Of(hSel), p, e.target.value); e.target.classList.remove('err'); save();
  const c = e.target.closest('.hlc'); if (c){ if (e.target.tagName==='TEXTAREA') hlFit(e.target); const n = [...c.querySelectorAll('textarea')].filter(x=>x.value.trim()).length + c.querySelectorAll('[data-hauto]:checked').length, b = c.querySelector('.hln'); if (b) b.textContent = n+' รายการ'; } });
function f19AutoCtx(){ const [sd, sid] = hSel.split('|'), f = f19Of(hSel); return { f, au:f19AutoList(f, sd, SHIFTS.find(x=>x.id===sid)) }; }
vHand.addEventListener('change', e=>{
  const ak = e.target.dataset && e.target.dataset.hauto;
  if (ak != null){ const { f, au } = f19AutoCtx(), on = new Set((f.did || []).filter(r=>r.auto).map(r=>r.auto)); e.target.checked ? on.add(ak) : on.delete(ak); f19AutoSet(f, au, on); save(); return renderHand(); }
  if (e.target.matches('[data-hnop5]')){ const f = f19Of(hSel); if (e.target.checked) f.noP5 = 1; else delete f.noP5; save(); return renderHand(); }
  if (e.target.id==='hLateDay'){ hPin = e.target.value; hTry = false; return renderHand(); } if (e.target.id==='hPickSel'){ hSel = e.target.value; hTry = false; renderHand(); } });
vHand.addEventListener('click', e=>{
  if (e.target.closest('[data-hback]')){ hPin = ''; hLateMode = false; hTry = false; return renderHand(); }
  const s = e.target.closest('[data-hsel]'); if (s){ hSel = s.dataset.hsel; hTry = false; return renderHand(); }
  const g = e.target.closest('[data-htg]'); if (g){ const f = f19Of(hSel); f19Set(f, g.dataset.htg, f19Get(f, g.dataset.htg)===g.dataset.v ? '' : g.dataset.v); if (g.dataset.htg==='proc' && f.proc==='ng' && !f.p1.length) f.p1 = [{},{},{}]; save(); return renderHand(); }
  const tn = e.target.closest('[data-htnow]');
  if (tn){ const d = now(), v = String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0'); f19Set(f19Of(hSel), tn.dataset.htnow, v); save();
    const box = tn.parentElement.querySelector('.tpick'); box.dataset.v = v; const tv = box.querySelector('.tv'); tv.textContent = v; tv.classList.remove('empty'); return; }
  if (e.target.closest('[data-hrpull]')){
    /* เดโม: จำลองการอ่านระดับเรซินจากเครื่องวัด (ระบบจริง: PLC / SCADA) */
    const f = f19Of(hSel), rnd = (lo, hi)=>(lo + Math.random()*(hi-lo)).toFixed(1);
    F19_RESIN.flatMap(([, ...ks])=>ks).forEach(k=>f.resin[k] = rnd(2.3, 3.3));
    f.resinSrc = new Date().toISOString(); hResinOpen = true; save(); toast('ดึงระดับเรซินจากระบบแล้ว 18 จุด'); return renderHand();
  }
  if (e.target.closest('[data-hdemo]')){ const ho = store.hand[hSel] = store.hand[hSel] || {}; ho.f19 = demoF19Full(); if (myRole().id==='sh'){ ho.f19.did = [{ what:'ตรวจทานบันทึกการผลิตของพนักงานครบทุกชั่วโมง' }, { what:'แจ้งช่างซ่อมปั๊ม P105 แรงดันตก ให้ใช้ P106 แทน' }]; ho.f19.p5 = [{ topic:'ติดตามงานซ่อมปั๊ม P105' }, { topic:'ตรวจเอกสาร WIP1 ช่วงท้ายกะให้ครบก่อนส่งพนักงานสำนักงาน' }]; } hTry = false; hResinOpen = false; save(); toast('เติมข้อมูลตัวอย่างครบทุกตอนแล้ว · ลองกดส่งกะด้านล่างได้เลย'); return renderHand(); }
  if (e.target.closest('[data-hfallok]')){ const f = f19Of(hSel); F19_FILT.forEach(n=>{ f.filt[n] = Object.assign(f.filt[n] || {}, { ok:'ok' }); }); F19_BAGS.forEach(([k])=>{ f.bags[k] = Object.assign(f.bags[k] || {}, { ok:'ok' }); }); save(); toast('ตั้งสภาพแผ่นกรองและถุงกรองเป็นปกติทั้งหมด'); return renderHand(); }
  if (e.target.closest('[data-hrclr]')){ const f = f19Of(hSel); f.resin = {}; delete f.resinSrc; save(); toast('ล้างค่าระดับเรซินแล้ว'); return renderHand(); }
  if (e.target.closest('[data-hrtog]')){ hResinOpen = !hResinOpen; return renderHand(); }
  const aa = e.target.closest('[data-hautoall]');
  if (aa){ const { f, au } = f19AutoCtx(); f19AutoSet(f, au, new Set(aa.dataset.hautoall==='1' ? au.map(a=>a.k) : [])); save(); return renderHand(); }
  const q = e.target.closest('[data-hp5q]');
  if (q){ const f = f19Of(hSel), em = f.p5.find(r=>!r.topic); if (em) em.topic = q.dataset.hp5q; else f.p5.push({ topic:q.dataset.hp5q }); save(); return renderHand(); }
  const dl = e.target.closest('[data-hdel]');
  if (dl){ const [k, i] = dl.dataset.hdel.split('.'), f = f19Of(hSel); f[k].splice(+i, 1); if (!f[k].length) f[k].push({}); save(); return renderHand(); }
  const a = e.target.closest('[data-hadd]'); if (a){ f19Of(hSel)[a.dataset.hadd].push({}); save(); return renderHand(); }
  const n = now(), at = ymd(n)+'T'+n.toTimeString().slice(0,8), ho = store.hand[hSel];
  if (e.target.closest('[data-hsend]')){
    const f = f19Of(hSel), cur = handSlot(), own = lateRole(), rv = HC_BY[hcMine()], re = own && hcSt(store.hand[hSel])==='ret';
    if (own && hcOk(store.hand[hSel])){ renderHand(); return toast(`${rv}ตรวจผ่านแล้ว แก้ไขไม่ได้`); }
    /* เปิดฟอร์มค้างไว้จนหมดเวลากะ → เปลี่ยนเป็นส่งย้อนหลัง ให้ใส่เหตุผลก่อน */
    if (lateRole() && !hLateOn && !store.hand[hSel].at && hSel!==cur.date+'|'+shiftOf(cur.hour).id){ hPin = hSel; hLateMode = true; save(); renderHand(); return toast('หมดเวลากะแล้ว · ใส่เหตุผลที่ส่งย้อนหลังก่อน'); }
    const m = f19Missing(f);
    if (m.length){ hTry = true; renderHand(); return f19MissPop(m); }
    const first = !store.hand[hSel].at; if (f.noP5) f.p5 = [{}];
    Object.assign(store.hand[hSel], first ? { by:me().name, byRole:me().role, at } : {}, { note:f.noP5 ? 'ไม่มีงานค้าง' : f.p5.map(r=>r.topic).filter(Boolean).join(' · ') }, hLateOn ? { late:1, lateWhy:f.lateWhy.trim() } : {});
    if (re){ const x = store.hand[hSel]; x.reAt = at; x.chkLog = (x.chkLog || []).concat({ t:'resend', by:me().name, at, note:'' }); delete x.chk; }   /* ส่งใหม่ = รอตรวจอีกครั้ง */
    if (first && own) ['Wait','Ask'].forEach(x=>delete hcMap(x, hcMine())[hSel]);
    if (hLateOn) hPin = hSel;   /* ส่งย้อนหลังแล้ว: อยู่หน้าเดิมให้เห็นผล */
    hTry = false; save(); toast(re ? `ส่งกะอีกครั้งแล้ว · รอ${rv}ตรวจสอบ` : first && own ? `${hLateOn ? 'ส่งกะย้อนหลังแล้ว' : 'ส่งกะแล้ว'} · รอ${rv}ตรวจสอบ` : first ? (hLateOn ? 'ส่งกะย้อนหลังสำเร็จแล้ว' : 'ส่งกะสำเร็จแล้ว') : 'บันทึกการแก้ไขแล้ว'); renderHand(); if ((first || re) && lateRole()) scrollTo({ top:0, behavior:'smooth' }); return;
  }
  if (e.target.closest('[data-hrecv]')){
    if (!hcPass(ho)){ renderHand(); return toast(`รอ${HC_BY[hcMine()]}ตรวจผ่านก่อน จึงรับกะได้`); }
    handTake(hSel); if (myRole().id==='op') return recvDone('รับกะแล้ว · ลงชื่อผู้ทบทวนในเอกสารแล้ว'); save(); toast('รับกะแล้ว · ลงชื่อผู้ทบทวนในเอกสารแล้ว'); return renderHand();
  }
  if (e.target.closest('[data-hhd]')){ Object.assign(ho, { hdBy:me().name, hdAt:at }); save(); toast('ลงนามหัวหน้าแผนกแล้ว'); return renderHand(); }
});
/* รับกะ: ลงชื่อผู้รับมอบ + ผู้ทบทวนของชั่วโมงในกะนั้น (ใช้ทั้งหน้าส่งกะ และหน้ารับกะหลังเข้าระบบ) */
function handTake(k){
  const n = now(), [d, sid] = k.split('|'), rows = getDoc(d).rows;
  Object.assign(store.hand[k], { recvBy:me().name, recvAt:ymd(n)+'T'+n.toTimeString().slice(0,8) });
  for (const h of SHIFTS.find(x=>x.id===sid).hours) if (hasData(rows[h])) rows[h].reviewer = me().name;
}
/* เดโม: บันทึกส่งมอบงานตัวอย่าง (สำหรับกะที่จบแล้วแต่ยังไม่มีบันทึก) */
function demoF19(){
  const f = f19New(), ok = { ok:'ok' };
  f.proc = 'ok'; f.p1 = [{},{},{}];
  f.did = [{ t:'09:30', what:'ตรวจระดับถัง T103/T104 และมิเตอร์ ทุกชั่วโมง' }, { t:'11:30', what:'เปลี่ยนถุงกรอง Candle' }, { t:'13:40', what:'เติม HCl 35% เข้า T103 50 L' }];
  Object.assign(f.resin, { C703:'2.8', A704:'3.1', C705:'2.6', A706:'3.0', C707:'2.9', A708:'3.2', C1103:'2.7', A1104:'3.0', C1105:'2.5', A1106:'2.9', IXDX_L1C:'2.4', IXDX_L1A:'2.8', IXDX_L2C:'2.6', IXDX_L2A:'2.7', IXFR_L1C:'2.5', IXFR_L1A:'2.9', IXFR_L2C:'2.4', IXFR_L2A:'2.8' });
  f.p3 = [{ t:'10:15', item:'NaOH 32%', batch:'N-6812', point:'T103', qty:'200 L' }, { t:'13:40', item:'HCl 35%', batch:'H-6809', point:'T103', qty:'50 L' }, {}, {}];
  F19_FILT.forEach(n=>f.filt[n] = { ...ok }); f.filt['SF600-2'] = { ok:'ng', why:'แรงดันสูง เปลี่ยนแผ่นกรองแล้ว' };
  f.bags = { candle:{ t:'11:30', ok:'ok' }, hot:{ t:'14:00', ok:'ok' } };
  f.p5 = [{ topic:'เฝ้าดู %DS T104 ชั่วโมงแรก ค่าต่ำกว่าเกณฑ์ช่วงท้ายกะ' }, { topic:'ถังเอนไซม์เหลือประมาณ 1/3 เตรียมเบิกเพิ่ม' }];
  return f;
}
function seedHandDemoV2(){
  if (store.handSeedV===2) return;
  const { date, hour } = curSlot(), cs = shiftOf(hour), k = date+'|'+cs.id, u = USERS.find(x=>x.sh===cs.id) || USERS[0], f = demoF19Full(), n = now();
  store.hand[k] = { f19:f, by:u.name, byRole:u.role, at:new Date(n - 5*60000).toISOString(), note:f.p5.map(r=>r.topic).join(' · ') };
  const p = prevShift(date, cs.id), pk = p.date+'|'+p.sh.id;   /* กะนี้รับกะจากกะก่อนไว้แล้วตอนต้นกะ */
  if (store.hand[pk] && store.hand[pk].at && !store.hand[pk].recvBy) Object.assign(store.hand[pk], { recvBy:u.name, recvAt:`${calDate(date, cs.hours[0])}T${cs.hours[0].slice(0,2)}:05:00` });
  store.handSeedV = 2; save();
}
/* ข้อมูลตัวอย่างครบทุกตอน (เวลาอิงเวลาปัจจุบัน) */
function demoF19Full(){
  const f = demoF19(), n = now();
  const hm = d => String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0'), ago = m => hm(new Date(n - m*60000));
  f.proc = 'ng'; f.p1 = [{ t:ago(95), cause:'ปั๊ม P105 แรงดันตก ไหลเข้า T104 ช้า', fix:'สลับไปใช้ปั๊มสำรอง P106 แจ้งช่างซ่อมบำรุงแล้ว' }];
  f.resinSrc = new Date(n - 20*60000).toISOString();
  f.did = [{ t:ago(150), what:'เปลี่ยนถุงกรอง Candle' }, { t:ago(95), what:'ปั๊ม P105 แรงดันตก สลับไปใช้ P106 แจ้งช่างซ่อมบำรุงแล้ว' }, { t:ago(40), what:'ถุงกรอง Hot ฉีก เปลี่ยนถุงใหม่แล้ว' }];
  f.bags = { candle:{ t:ago(150), ok:'ok' }, hot:{ t:ago(40), ok:'ng', fix:'ถุงกรองฉีก เปลี่ยนถุงใหม่แล้ว' } };
  f.p5 = [{ topic:'ปั๊ม P105 รอช่างซ่อม ใช้ P106 แทนอยู่ เฝ้าดูแรงดัน' }, { topic:'เฝ้าดู %DS T104 ชั่วโมงแรก ค่าต่ำกว่าเกณฑ์ช่วงท้ายกะ' }, { topic:'ถังเอนไซม์เหลือประมาณ 1/3 เตรียมเบิกเพิ่ม' }];
  return f;
}
function seedHandDemo(){
  if (store.handSeedV===2) return;   /* ตัวอย่างใส่ครั้งแรกครั้งเดียว · กะที่ลืมส่งจริงต้องคงสถานะ "ยังไม่ส่ง" */
  const { date, hour } = curSlot(), cs = shiftOf(hour), p = prevShift(date, cs.id), k = p.date+'|'+p.sh.id;
  if (store.hand[k] && store.hand[k].at) return;
  const f = demoF19(), u = p.sh.id==='A' ? USERS[0] : p.sh.id==='B' ? USERS[1] : USERS[2], end = slotEnd(p.sh.hours[7]);
  store.hand[k] = { ...(store.hand[k] || {}), f19:f, by:u.name, byRole:u.role, at:`${calDate(p.date, p.sh.hours[7])}T${end.slice(0,2)==='00'?'23:58':String(+end.slice(0,2)-1).padStart(2,'0')+':55'}:00`, note:f.p5.map(r=>r.topic).filter(Boolean).join(' · ') };
  save();
}

/* แดชบอร์ดพนักงาน: ชั่วโมงนี้ · ส่งมอบจากกะก่อน · ผลแต่ละกะ */
let homeDate = '', homeShift = '', homeKey = '';
function renderHome(){
  if (myRole().id==='op') return renderHomeOp();
  if (window.HEAD_EXT && window.HEAD_EXT.home){ try { return window.HEAD_EXT.home($('#v-home')); } catch(e){ console.error('head.js home', e); } }
  return renderHomeShifts();
}
/* แดชบอร์ดเทียบ 3 กะ (ใช้กับหัวหน้ากะ/หัวหน้าแผนก ถ้า head.js ไม่ได้กำหนด home เอง) */
function renderHomeShifts(){
  const { date:today, hour } = curSlot(), cs = shiftOf(hour);
  const dates = [...new Set([today, ...docDates()])].sort().reverse();
  if (!homeDate) homeDate = Object.values(getDoc(today).rows).some(hasData) ? today : (docDates()[0] || today);
  const stats = SHIFTS.map(sh=>({ sh, st:shiftStat(homeDate, sh), ho:handOf(homeDate, sh.id) }));
  if (!homeShift) homeShift = homeDate===today ? cs.id : (stats.find(x=>x.st.rec)?.sh.id || 'A');
  const saved = getDoc(today).rows[hour];
  const p = prevShift(today, cs.id), ph = handOf(p.date, p.sh.id), pst = shiftStat(p.date, p.sh);
  const mine = Object.values(getDoc(today).rows).filter(r=>hasData(r) && r.recorder===me().name).length;

  const nowCard = `<div class="card hcard"><div class="hk">ชั่วโมงนี้ · ${hour}–${slotEnd(hour)}</div>
    ${saved ? `<div class="hbig ok">✓ บันทึกแล้ว</div><div class="hsub">โดย ${esc(saved.recorder||'–')} · แก้ไขได้ตลอดวัน</div><button class="btn" data-go2="entry">ดู / แก้ไข</button>`
            : `<div class="hbig">ยังไม่บันทึก</div><div class="hsub">เหลือเวลา ${minsLeft()} นาที</div><button class="btn primary big" data-go2="entry">บันทึกเลย ›</button>`}
    <div class="hmine">วันนี้คุณบันทึกแล้ว <b>${mine}</b> ชม.</div></div>`;
  const handCard = `<div class="card hcard ${ph&&!ph.recvBy?'attn':''}"><div class="hk">ส่งมอบจากกะก่อน · ${esc(p.sh.name)} ${shRange(p.sh)}${p.date!==today?' (วันผลิต '+fmtDate(p.date)+')':''}</div>
    ${!ph ? `<div class="hbig muted">ยังไม่ส่งกะ</div><div class="hsub">กะก่อนบันทึก ${pst.rec}/8 ชม.</div>`
      : `<div class="hrow2"><span>ส่งโดย <b>${esc(ph.by)}</b></span>${ph.recvBy?`<span class="chip ok">✓ รับกะแล้ว · ${esc(ph.recvBy)}</span>`:'<span class="chip warn">รอรับกะ</span>'}</div>
         ${ph.note?`<div class="hnote">“${esc(ph.note)}”</div>`:''}
         <div class="hsub">ขาด ${pst.miss.length} ชม. · ค่าเกินเกณฑ์ ${pst.issues.length} ครั้ง</div>
         ${ph.recvBy?'':`<button class="btn primary" data-ho="recv|${p.date}|${p.sh.id}">ดูและรับกะ</button>`}`}
  </div>`;

  const cards = stats.map(({sh, st, ho})=>{ const g = GRADE[st.grade], live = homeDate===today && sh.id===cs.id;
    return `<button class="scard ${homeShift===sh.id?'on':''}" data-hs="${sh.id}">
      <div class="sh1"><b>${esc(sh.name)}</b><span class="muted mono">${shRange(sh)}</span>${live?'<span class="chip lock">กำลังทำ</span>':''}<div class="grow"></div>${st.started?`<span class="chip ${g[1]}">${g[0]}</span>`:`<span class="chip">${g[0]}</span>`}</div>
      <div class="strip">${st.hours.map(x=>`<i class="${x.has?(x.iss.length?'b':'g'):x.past&&st.grade!=='none'?'m':x.cur?'c':''}" title="${x.h}"></i>`).join('')}</div>
      <div class="sh2"><div><b>${st.rec}</b><span>/8 บันทึก</span></div><div class="${st.miss.length?'m':''}"><b>${st.miss.length}</b><span>ขาด</span></div><div class="${st.issues.length?'b':''}"><b>${st.issues.length}</b><span>เกินเกณฑ์</span></div></div>
      <div class="sh3">${ho?`ส่งกะ: ${esc(ho.by)}${ho.recvBy?' · รับกะ: '+esc(ho.recvBy):' · <span class="w">รอรับกะ</span>'}`:'<span class="muted">ยังไม่ส่งกะ</span>'}</div>
    </button>`; }).join('');

  const sel = stats.find(x=>x.sh.id===homeShift), st = sel.st, ho = sel.ho;
  const detail = `<div class="card sdet"><div class="sdh"><h3>${esc(sel.sh.name)} ${shRange(sel.sh)}</h3><span class="muted">${st.people.length?'ผู้บันทึก: '+st.people.map(esc).join(', '):''}</span><div class="grow"></div>
      ${ho&&!ho.recvBy?`<button class="btn" data-ho="recv|${homeDate}|${sel.sh.id}">รับกะ</button>`:''}<button class="btn" data-view="${homeDate}">ดูเอกสาร</button></div>
    ${ho?`<div class="sho"><div><span class="sbk">ส่งกะ</span> <b>${esc(ho.by)}</b> ${esc(ho.at.slice(11,16))} น.${ho.note?` — “${esc(ho.note)}”`:''}</div>${ho.recvBy?`<div><span class="sbk">รับกะ</span> <b>${esc(ho.recvBy)}</b> ${esc(ho.recvAt.slice(11,16))} น.${ho.recvNote?` — “${esc(ho.recvNote)}”`:''}</div>`:''}</div>`:''}
    <table class="tb stb"><thead><tr><th>เวลา</th><th>ผู้บันทึก</th><th>สถานะ</th><th>รายละเอียด</th></tr></thead><tbody>
    ${st.hours.map(x=>`<tr class="${x.cur?'cur':''}"><td class="mono">${x.h}–${slotEnd(x.h)}</td><td>${x.has?esc(x.r.recorder||'–'):'–'}</td>
      <td>${x.has?(x.iss.length?`<span class="chip warn">เกินเกณฑ์ ${x.iss.length}</span>`:'<span class="chip ok">ปกติ</span>'):x.past?'<span class="chip danger">ไม่ได้บันทึก</span>':x.cur?'<span class="chip lock">ชั่วโมงนี้</span>':'<span class="muted">–</span>'}${x.has&&x.r.recStatus==='ReCirculate'?' <span class="chip">วนกลับ</span>':''}</td>
      <td class="muted">${x.iss.map(i=>`${esc(i.f)}: ${esc(i.w)}`).join(' · ')}${x.has&&x.r.remark?(x.iss.length?' · ':'')+esc(x.r.remark):''}</td></tr>`).join('')}
    </tbody></table></div>`;

  $('#v-home').innerHTML = `<div class="hgrid">${nowCard}${handCard}</div>
    <div class="sectitle"><h2>ผลงานแต่ละกะ</h2><div class="grow"></div><label class="muted" for="homeDate">วันผลิต</label><select id="homeDate">${dates.map(d=>`<option value="${d}" ${d===homeDate?'selected':''}>${fmtDate(d)}${d===today?' (วันนี้)':''}</option>`).join('')}</select></div>
    <div class="sgrid">${cards}</div>
    <div class="slegend"><span><i class="g"></i>บันทึกแล้ว</span><span><i class="b"></i>มีค่าเกินเกณฑ์</span><span><i class="m"></i>ไม่ได้บันทึก</span><span><i class="c"></i>ชั่วโมงนี้</span><span><i></i>ยังไม่ถึง</span></div>
    ${detail}`;
}
