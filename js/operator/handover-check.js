/* =====================================================================
   ตรวจส่งกะ (23/12): พนักงานส่งกะ → หัวหน้างานของกะที่ส่งตรวจ → ผ่าน จึงให้กะถัดไปรับกะ
   ใบของหัวหน้างาน (store.hvHand) → พนักงานสำนักงานตรวจ ในหน้าตรวจและติดตามเอกสาร กฎเดียวกับใบของพนักงาน (27/12 ผู้ใช้สั่ง) · หัวหน้าแผนกดูประวัติได้ทั้งสองชุด
   ชุดของพนักงาน: store.hand / handWait / handAsk · ชุดของหัวหน้างาน: store.hvHand / hvWait / hvAsk
   store.hand[k].chk    = { st:'ok'|'ret', by, uid, at, note }   ไม่มี chk = รอตรวจ
   store.hand[k].chkLog = [{ t:'ok'|'ret'|'resend', by, at, note }]
   store.handWait[k]    = { by, at }   กะถัดไปมารอรับ แต่กะ k ยังไม่ส่ง → เตือนหัวหน้างานของกะ k
   store.handAsk[k]     = { by, at, n, log:[{ by, at }] }   คนตรวจตามให้กะ k มาส่ง · ส่งแล้วย้าย log ไปที่ใบ (h.askLog)
   ===================================================================== */
const hcOk = h => !!h && !!h.at && (!!h.recvBy || (h.chk || {}).st==='ok');
const hcSt = h => !h || !h.at ? '' : hcOk(h) ? 'ok' : (h.chk || {}).st==='ret' ? 'ret' : 'wait';
const HC_BY = { op:'หัวหน้างาน', sh:'พนักงานสำนักงาน' };   /* ใบของใคร → ใครตรวจ */
const hcMine = () => myRole().id==='sh' ? 'sh' : 'op', hcFor = () => myRole().id==='ad' ? 'sh' : 'op';   /* ใบของตัวเอง · ใบที่ตัวเองต้องตรวจ */
const hcMap = (n, w) => { const k = (w==='sh' ? 'hv' : 'hand')+n; return store[k] = store[k] || {}; };   /* n = 'Ask' | 'Wait' */
const hcTx = (h, w = 'op') => !h || !h.at ? 'รอส่งกะ' : h.recvBy ? 'รับกะแล้ว' : { ok:'รอรับกะ', ret:'ตรวจไม่ผ่าน', wait:`รอ${HC_BY[w]}ตรวจ` }[hcSt(h)];
const hcPass = h => hcOk(h);
const hcOps = () => (window.handOpReal ? window.handOpReal() : store.hand) || {};   /* หัวหน้างานอยู่หน้าส่งกะ: head.js สลับ store.hand อยู่ */
const hcHead = (sid, d = curSlot().date) => { const s = { D:'B', E:'C' }[sid] || sid; return (covOf(d+'|'+s, 'sh') || USERS.filter(u=>u.r==='sh' && !u.off && u.sh===s).map(u=>({ by:u.name }))[0] || {}).by || '–'; },   /* กะ 4 จบในกะบ่าย · กะ 5 จบในกะดึก */
  hcOwner = (sid, w = 'op', d = curSlot().date) => (covOf(d+'|'+sid, w) || {}).by || (USERS.find(u=>u.r===w && !u.off && (w==='op' ? sidOn(u, d) : u.sh)===sid) || {}).name || '–';
/* ใบของพนักงานที่หัวหน้างานคนนี้ตรวจ: กะประจำ + กะที่ควบ (กะ 4 คาบเกี่ยวเช้า-บ่าย) */
const hcCan = k => { const [d, sid] = k.split('|'), L = { D:['A','B'], E:['C'] }[sid] || [sid], u = USERS.find(x=>x.id===store.user) || {}; return L.some(s=>{ const c = covOf(d+'|'+s, 'sh'); return c ? c.uid===u.id : u.sh===s; }); };   /* กะที่มีหัวหน้างานควบ: ใบไปที่คนควบคนเดียว (27/12) */
/* หัวหน้างานที่ไม่ใช่กะตอนนี้ หรือกะตัวเองมีคนควบแล้ว = ดูได้อย่างเดียว กดอะไรไม่ได้ (27/12 ผู้ใช้สั่ง)
   ยกเว้นใบของกะตัวเองที่เพิ่งจบ หรือที่พนักงานรับกะแล้วส่งมาก่อนเวลา: ยังตรวจ/ตามได้ ไม่งั้นกะถัดไปรับกะต่อไม่ได้ */
/* ยังไม่ได้ส่งกะของตัวเอง (หรือตรวจไม่ผ่าน) = ยังอยู่ในกะของตัวเอง แม้เลยเวลาแล้ว ยังกด กรอก แก้ได้จนกว่าจะส่งกะ (28/12 ผู้ใช้สั่ง) · กะที่มีคนอื่นควบ = ไม่นับ
   กดรับกะแล้ว = เริ่มกะของตัวเองแล้ว กดได้เลย ไม่ต้องรอถึงเวลากะ (28/12 ผู้ใช้สั่ง) */
const shStay = () => { const c = handSlot(); return [covPrevK(covNowK(), 'sh'), c.date+'|'+shiftOf(c.hour, c.date, 'sh').id].some(k=>handOwnK(k) && (now() >= covAt(k) || (covSet('sh')[covPrevK(k, 'sh')] || {}).recvBy===me().name) && !['wait','ok'].includes(hcSt(covSet('sh')[k]))); };
const shOff = () => myRole().id==='sh' && !!me().sh && !handOwnK(covNowK()) && !shStay();
/* ถึงเวลากะแล้วแต่ยังไม่ได้รับกะก่อน = ดูได้อย่างเดียว กดได้แค่ "รับกะ" (28/12 ผู้ใช้สั่ง) · กะก่อนเป็นของตัวเอง (ควบไว้) = ไม่ล็อก ต้องทำใบนั้นให้จบก่อน */
const shWait = () => { if (myRole().id!=='sh' || !me().sh || shOff()) return false; const c = handSlot(); if (now() < covAt(c.date+'|'+shiftOf(c.hour, c.date, 'sh').id)) return false; const g = handGate(); return !!g && !handOwnK(g); };
const hcLock = k => { if (shWait()) return true; if (!shOff()) return false; const [d, sid] = k.split('|'), x = d+'|'+({ D:'B', E:'C' }[sid] || sid); return !handOwnK(x) || covAt(x) < covAt(covPrevK(covNowK())); };
const hcT = at => at ? `${fmtDate(at.slice(0,10))} ${at.slice(11,16)} น.` : '–';

/* ---------- พนักงาน: ยังรับกะไม่ได้ = ยังเริ่มกรอกของกะนี้ไม่ได้ ---------- */
/* คืน key ของกะก่อนที่ยังไม่ได้รับ · '' = รับแล้ว (หรือส่งกะของตัวเองไปแล้ว) */
function handGate(){
  if (!lateRole() || !me().sh) return '';
  const { date, hour } = handSlot(), cs = shiftOf(hour, date), p = prevShift(date, cs.id), curK = date+'|'+cs.id, k = p.date+'|'+p.sh.id, H = HD(), got = x => !!(H[x] || {}).recvBy || !!(store.handAck || {})[ackK(x)];
  if (!handOwnK(curK) || covMine(curK)) return '';   /* กะที่ควบ: ล็อกด้วย covHold แทน */
  if (covMine(k)) return (H[curK] || {}).at || (H[k] || {}).at ? '' : k;   /* ควบกะก่อนหน้า: ต้องส่งใบกะนั้นก่อน จึงเริ่มกะตัวเองได้ ไม่ต้องรอตรวจ (27/12 ผู้ใช้สั่ง) */
  return (H[date+'|'+cs.id] || {}).at || got(k) || (HAND_FREE && got(date+'|'+p.sh.id)) ? '' : k;
}
function handGateCard(k, entry){
  const st = hcSt(HD()[k]), inc = handIncLate(), W = hcMap('Wait', hcMine());
  if (!st && !inc && !W[k] && now() >= covAt(k, 1)){ W[k] = { by:me().name, at:tlStamp() }; save(); }   /* แจ้งคนตรวจของใบนั้น */
  if (covMine(k)){ const q = covHold(k) || k; return covWaitCard(q); }   /* ใบของกะที่ตัวเองควบ */
  if (st!=='ok' && !(entry && inc) && covWho(k)){   /* กะก่อนหน้ามีคนรับ/ควบแล้ว: ดูได้อย่างเดียว */
    return covViewCard(k); }   /* หน้ารอตรวจไม่โชว์ใบส่งกะ (27/12 ผู้ใช้สั่ง) · ตรวจผ่านแล้วจึงเห็นใบตอนรับกะ */
  return gateBody(k, entry ? 'entry' : 'hand');
}
/* เนื้อหาแบบเดียวกับหน้าต่างควบกะ (27/12 ผู้ใช้สั่ง · แทนการ์ด "กะก่อนยังไม่ส่งกะ") ใช้ในหน้าส่งกะและหน้าบันทึก
   กฎเดิม: กะก่อนต้องส่ง และตรวจผ่านก่อน จึงรับกะได้ */
function gateBody(k, at){
  const w = hcMine(), rv = HC_BY[w], inc = handIncLate();
  if (at==='entry' && (hcSt(HD()[k])==='ok' || inc)){   /* กะก่อนส่งและตรวจผ่านแล้ว: ไปรับกะ */
    const q = hcSt(HD()[k])==='ok' ? k : inc, h = q && HD()[q]; if (h) return `<div class="hhro">${handSheet(q, '')}<div class="card f19act"><span class="muted">อ่านบันทึกด้านบนแล้วกดรับกะ</span><button type="button" class="btn primary big" data-grecv="${q}">รับกะ</button></div></div>`; }
  /* รอกะก่อนส่งกะ: บอกชื่อคนที่ต้องส่ง → รอหัวหน้างานตรวจสอบ · ไม่มีกรณี "ต้องมีคนรับ" (27/12 ผู้ใช้สั่ง) */
  if (now() < covAt(k, 1)) return covCard({ t:'ยังไม่ถึงกะของคุณ', s:covMyTx() });
  const [d, sid] = k.split('|');
  return covCard({ t:covNowTx(k), by:hcOwner(sid, w, d), act:'', s:rv ? `รอ${rv}ตรวจสอบ` : '' });
}
/* หน้าบันทึก: ใบส่งกะที่ตรวจผ่านแล้วขึ้นพร้อมปุ่มรับกะ (27/12 ผู้ใช้สั่ง) */
document.addEventListener('click', e=>{ const b = e.target.closest && e.target.closest('[data-grecv]'); if (!b) return; const k = b.dataset.grecv, h = HD()[k] || {};
  if (!h.at || h.recvBy || !hcPass(h) || !handOwnK(nextKeyOf(k))) return renderEntry();
  handTake(k); recvDone('รับกะแล้ว · ลงชื่อผู้ทบทวนในเอกสารแล้ว'); });
/* ใบของกะตัวเองที่ตรวจไม่ผ่าน / ที่ถูกตามให้ส่ง (พนักงาน · หัวหน้างาน) */
const hcOwn = f => Object.keys(f).filter(handOwnK).sort().reverse();
const handSendKeys = () => !lateRole() || !me().sh ? [] : [...new Set([...handUnsent(), ...hcOwn(HD()).filter(k=>hcSt(HD()[k])==='ret'), ...hcOwn(hcMap('Ask', hcMine())).filter(k=>!(HD()[k] || {}).at)])];   /* ใบที่คนนี้ต้องส่ง ไม่ซ้ำ (ตัวเลขที่เมนู) */
document.addEventListener('click', e=>{ if (!e.target.closest) return;
  const b = e.target.closest('[data-hfix]'); if (!b || !lateRole()) return;
  const at = (HD()[b.dataset.hfix] || {}).at, k = b.dataset.hfix, c = handSlot(), cur = k===c.date+'|'+shiftOf(c.hour, c.date).id;
  hHist = false; hTry = false; if (!at && cur) hChk = ''; hLateMode = !at && !cur; hPin = !at && cur ? '' : k; view==='hand' ? renderHand() : setView('hand'); scrollTo(0, 0); });

/* ---------- ตรวจส่งกะ: หัวหน้างาน = แท็บ (พนักงานกะเดียวกัน) ---------- */
let hChk = '',   /* '' | 'todo' = กะที่ต้องส่ง | 'chk' = ตรวจส่งกะ | 'ask' = ตามส่งกะ */
  hcDoc = '', hcRet = false;
function hcItems(){
  const r = myRole().id, ids = r==='ad' ? SHIFTS.map(x=>x.id) : r==='sh' && me().sh ? SH_ALL.map(x=>x.id) : [], w = hcFor();
  const H = hhSet(w), wait = hcMap('Wait', w), ack = store.handAck || {}, c = curSlot(), ci = shiftsFor(c.date, w).indexOf(shiftOf(c.hour, c.date, w)), out = [];
  for (const sid of ids) for (let i = 0; i < 15; i++){ const d = dayAdd(c.date, -i), si = shiftsFor(d, w).findIndex(x=>x.id===sid); if (si < 0) continue; const k = d+'|'+sid, h = H[k] || {}, st = hcSt(h); if (r==='sh' && !hcCan(k)) continue;
    if (st==='wait' || st==='ret') out.push({ k, st });
    else if (!st && hcAutoAt(k, w)){ if (now() - new Date(hcAutoAt(k, w)) < 864e5) out.push({ k, st:'auto' }); }   /* อยู่ในรายการอีก 24 ชม. */
    else if (!st && !ack[(w==='sh' ? 'sh:' : '')+k] && ((wait[k] && now() >= covAt(k, 1)) || hcLateNow(k) || ((i > 0 || si < ci) && (handWorked(k, H) || covOf(k, w))))) out.push({ k, st:'miss' }); }
  const o = { wait:0, miss:1, ret:2, auto:3 }; return out.sort((a, b)=>o[a.st]-o[b.st]);
}
/* ---------- ตามให้มาส่งกะ (27/12 ผู้ใช้สั่ง): หมดกะแล้ว 30 นาทียังไม่ส่ง → เตือนคนตรวจ พร้อมปุ่มตาม ----------
   ใบพนักงาน = เตือนหัวหน้างานของกะนั้น · ใบหัวหน้างาน = เตือนพนักงานสำนักงาน · แถบขึ้นถึง 24 ชม. หลังหมดกะ หลังจากนั้นดูในรายการตรวจ */
const hcLate = (k, at) => Math.floor(((at ? new Date(at) : now()) - covAt(k, 1)) / 60000);   /* นาทีที่เลยเวลาส่งกะ */
const hcLateTx = m => m >= COV_RED ? 'เกินกำหนด 2 ชม. แล้ว' : `เลยเวลา ${covDur(m)}`;
const hcLateNow = k => { const m = hcLate(k); return m >= COV_WARN && m < 1440; };
const hcAskLog = a => !a ? [] : a.log || [{ by:a.by, at:a.at }];
/* กดตามแล้วปุ่มเป็นสีเทา · ครบ 2 ชม. ยังไม่ส่ง = ขึ้น "ส่งกะแล้ว" ไม่ต้องตามต่อ (27/12 ผู้ใช้สั่ง)
   เป็นสถานะที่แสดงเท่านั้น ไม่สร้างใบส่งกะ: เจ้าของกะยังส่งใบจริงได้ และกฎการรับกะของกะถัดไปเหมือนเดิม */
const hcAutoAt = (k, w) => { const a = hcMap('Ask', w)[k]; if (!a || (hhSet(w)[k] || {}).at) return ''; const t = new Date(+new Date(a.at) + COV_RED*60000); return now() >= t ? ymd(t)+'T'+t.toTimeString().slice(0, 8) : ''; };
const hcAskBtn = (k, a, cls) => `<button type="button" class="${cls}" data-hcask="${k}"${a || hcLock(k) ? ' disabled' : ''}>ตามให้ส่งกะ</button>`;
/* ครบ 2 ชม. ระหว่างเปิดหน้าอยู่: วาดใหม่ให้เปลี่ยนเอง */
function hcAskTick(){ if (!['sh','ad'].includes(myRole().id) || hcRet) return; const w = hcFor();
  if ([...document.querySelectorAll('#adTrk [data-hcask], #v-hand [data-hcask]')].some(b=>b.offsetParent && hcAutoAt(b.dataset.hcask, w))) myRole().id==='ad' ? renderAdTrk() : renderHand(); }
const hcSentTx = (who, at) => `<p>${who} · ส่งกะแล้ว</p><p class="muted">เมื่อ ${hcT(at)}</p>`;
/* กะที่เคยถูกตามแล้วส่งใบมาจริง: บอกคนตามว่าส่งแล้วเมื่อไร เหนือใบ */
const hcSentCard = (k, f, h) => (h.askLog || []).length ? `<div class="card hcmiss hcsent">${hcSentTx(`${HH_WHO[f]} ${esc(h.by)}`, h.at)}</div>` : '';
/* ประวัติการตาม: เตือนครั้งแรก (ครบ 30 นาที) → ตามกี่ครั้ง → ส่งเมื่อไร · ไม่มีช่องเลยเวลา (27/12 ผู้ใช้สั่งลบ) */
function hcAskHist(k, w){
  const h = hhSet(w)[k] || {}, L = h.at ? h.askLog || [] : hcAskLog(hcMap('Ask', w)[k]), end = covAt(k, 1), late = hcLate(k, h.at), o = [];
  if (late >= COV_WARN){ const t = new Date(+end + COV_WARN*60000); o.push({ at:ymd(t)+'T'+t.toTimeString().slice(0, 8), tx:'ระบบเตือนครั้งแรก' }); }
  L.forEach(x=>o.push({ at:x.at, tx:`ตามให้ส่งกะ โดย ${x.by}` }));
  if (h.at && o.length) o.push({ at:h.at, tx:`ส่งกะแล้ว โดย ${h.by}` });
  const au = hcAutoAt(k, w); if (au) o.push({ at:au, tx:'ส่งกะแล้ว (ครบ 2 ชม.)' });
  if (!o.length) return '';
  return `<div class="card hck hcah"><h3>ประวัติการตามส่งกะ</h3><div class="hckw"><table><thead><tr><th>วันที่</th><th>เวลา</th><th>รายการ</th></tr></thead><tbody>${o.sort((a, b)=>a.at.localeCompare(b.at)).map(x=>`<tr><td>${fmtDate(x.at.slice(0, 10))}</td><td>${x.at.slice(11, 16)} น.</td><td class="hcnt">${esc(x.tx)}</td></tr>`).join('')}</tbody></table></div></div>`;
}
const hcTodo = () => hcItems().filter(x=>['wait','miss'].includes(x.st)).length;
const hcTab = () => { if (!lateRole() || !me().sh) return '';
  const b = (id, t, n) => `<button type="button" role="tab" data-hcktab="${id}" aria-selected="${hChk===id}" class="${hChk===id ? 'on' : ''}">${t}${n ? `<i class="hcn">${n}</i>` : ''}</button>`;
  return b('todo', 'กะที่ต้องส่ง', handSendKeys().length) + (myRole().id==='sh' ? b('chk', 'ตรวจส่งกะ', hcItems().filter(x=>x.st==='wait').length) + b('ask', 'ตามส่งกะ', hcItems().filter(x=>x.st==='miss').length) : ''); };
/* พนักงาน / หัวหน้างาน: แท็บ "กะที่ต้องส่ง" รวมใบที่ถูกตาม · ตรวจไม่ผ่าน · ค้างส่ง แยกจากหน้าฟอร์ม (หน้าตาเดียวกับตรวจส่งกะ) */
function renderHandTodo(){
  const sh = SH_ALL.find(x=>x.id===me().sh), L = handSendKeys().sort().reverse(), ask = hcMap('Ask', hcMine()), c = handSlot(), cur = c.date+'|'+shiftOf(c.hour, c.date).id;
  const row = k => { const h = HD()[k] || {}, ret = hcSt(h)==='ret', a = ask[k], at = ret ? h.chk.at : a ? a.at : '';   /* เวลาที่หัวหน้างานตาม หรือตรวจไม่ผ่าน */
    return `<tr><td>${fmtDate(k.split('|')[0])}</td><td class="hcs ${ret ? 'ret' : 'miss'}">${ret ? 'ตรวจไม่ผ่าน' : 'รอส่งกะ'}</td><td class="hcnt">${ret ? esc(h.chk.note) : '<span class="muted">–</span>'}</td><td><span class="hcml">วันที่แจ้ง </span>${at ? fmtDate(at.slice(0,10)) : '<span class="muted">ยังไม่แจ้ง</span>'}</td><td><span class="hcml">เวลาที่แจ้ง </span>${at ? at.slice(11,16)+' น.' : '<span class="muted">–</span>'}</td><td class="hca"><button type="button" class="btn primary" data-hfix="${k}">${ret ? 'แก้ไข' : k===cur ? 'ส่งกะวันนี้' : 'ส่งกะ'}</button></td></tr>`; };
  $('#v-hand').innerHTML = handTabs() + `<div class="card hck htd"><h3>กะที่ต้องส่ง<small>${esc(sh.name)} ${shRange(sh)}</small></h3>
    ${L.length ? `<div class="hckw"><table><thead><tr><th>วันผลิต</th><th>สถานะ</th><th>หมายเหตุ</th><th>วันที่แจ้ง</th><th>เวลาที่แจ้ง</th><th></th></tr></thead><tbody>${L.map(row).join('')}</tbody></table></div>` : '<p class="muted hck0">ไม่มีกะที่ต้องส่ง</p>'}</div>`;
}
/* การ์ดตามส่งกะ (27/12 ผู้ใช้สั่ง): กะที่หมดเวลาแล้วยังไม่ส่ง แยกจากใบที่ต้องตรวจ · หัวหน้างาน = แท็บในหน้าส่งกะ · พนักงานสำนักงาน = แท็บในแฟ้ม F-FR-19 · ตารางเหมือนกันทุกบทบาท (27/12 ผู้ใช้สั่ง) */
function hcAskCard(){
  const w = hcFor(), who = HH_WHO[w], ask = hcMap('Ask', w), M = hcItems().filter(x=>['miss','auto'].includes(x.st)).sort((x, y)=>y.k.localeCompare(x.k));
  const ro = ({ k, st })=>{ const [d, sid] = k.split('|'), a = ask[k], au = st==='auto';
    return `<tr><td>${fmtDate(d)}</td><td>${esc(covName(k))}</td><td>${esc(hcOwner(sid, w, d))}</td><td class="hcs ${au ? '' : 'miss'}">${au ? 'ส่งกะแล้ว' : 'รอส่งกะ'}</td><td><span class="hcml">ตามล่าสุด </span>${a ? hcT(a.at) : '<span class="muted">ยังไม่ตาม</span>'}</td>
      <td class="hca"><button type="button" class="btn" data-hcopen="${k}">เปิดดู</button> ${au ? '' : hcAskBtn(k, a, 'btn primary')}</td></tr>`; };
  return `<div class="card hck hcaskt"><h3>ตามส่งกะของ${who}</h3>
    ${M.length ? `<div class="hckw"><table><thead><tr><th>วันผลิต</th><th>กะ</th><th>${who}</th><th>สถานะ</th><th>ตามล่าสุด</th><th></th></tr></thead><tbody>${M.map(ro).join('')}</tbody></table></div>` : '<p class="muted hck0">ไม่มีกะที่ต้องตาม</p>'}</div>`;
}
function renderHandCheck(){
  const v = $('#v-hand'), w = hcFor(), H = hhSet(w), who = HH_WHO[w], ask = hcMap('Ask', w), wt = hcMap('Wait', w), L = hcItems();
  if (hcDoc && (H[hcDoc] || {}).at) return hcDocView(v, hcDoc);
  if (hcDoc && L.some(x=>x.k===hcDoc && ['miss','auto'].includes(x.st))) return hcMissView(v, hcDoc);
  hcDoc = ''; const sh = SH_ALL.find(x=>x.id===me().sh);
  if (hChk==='ask'){ v.innerHTML = handTabs() + hcAskCard(); return; }
  const LC = L.filter(x=>['wait','ret'].includes(x.st));
  const row = ({ k, st }) => { const [d, sid] = k.split('|'), h = H[k] || {}, a = ask[k];
    const tx = { wait:'รอตรวจสอบ', miss:'รอส่งกะ', ret:'ตรวจไม่ผ่าน' }[st];
    const nt = st==='miss' ? [hcLate(k) >= COV_WARN ? hcLateTx(hcLate(k)) : '', a ? `ตามแล้ว ${hcT(a.at)}` : wt[k] ? 'กะถัดไปรอรับกะอยู่' : ''].filter(Boolean).join(' · ') : st==='ret' ? `รอ${who}แก้` : (h.chkLog || []).some(x=>x.t==='resend') ? 'แก้ไขและส่งใหม่แล้ว' : '';
    return `<tr><td>${fmtDate(d)}</td><td>${esc(h.by || hcOwner(sid, w, d))}</td><td>${h.at ? hcT(h.reAt || h.at) : '–'}</td><td class="hcnt">${esc(nt) || '–'}</td><td class="hcs ${st}">${tx}</td>
      <td class="hca"><button type="button" class="btn ${st==='wait' && !hcLock(k) ? 'primary' : ''}" data-hcopen="${k}">${st==='wait' && !hcLock(k) ? 'ตรวจ' : 'เปิดดู'}</button></td></tr>`; };
  v.innerHTML = handTabs() + `<div class="card hck"><h3>ตรวจส่งกะของ${who}<small>${esc(sh.name)} ${shRange(sh)}</small></h3>
    ${LC.length ? `<div class="hckw"><table><thead><tr><th>วันผลิต</th><th>${who}</th><th>เวลาที่ส่ง</th><th>หมายเหตุ</th><th>สถานะ</th><th></th></tr></thead><tbody>${[...LC].sort((x, y)=>y.k.localeCompare(x.k)).map(row).join('')}</tbody></table></div>` : '<p class="muted hck0">ไม่มีใบส่งกะที่ต้องตรวจ</p>'}</div>`;
}
/* พนักงานสำนักงาน: ใบส่งกะของหัวหน้างานเป็นเอกสารอีกชนิดในหน้าตรวจและติดตามเอกสาร
   rv = รอตรวจ + รอส่งกะ · ret = ตีกลับ · done = ตรวจผ่านแล้ว (ใบเก่าก่อนมีขั้นตรวจไม่นับ ดูได้ในคลังเอกสาร) */
function adHandDocs(){
  const H = hhSet('sh'), ask = hcMap('Ask', 'sh'), L = hcItems().concat(Object.keys(H).filter(k=>H[k].at && (H[k].chk || {}).st==='ok').map(k=>({ k, st:'ok' })));
  return L.map(({ k, st })=>{ const h = H[k] || {};
    return { hk:k, dt:k.split('|')[0], job:j=>j===({ wait:'rv', miss:'rv', ret:'ret', ok:'done' })[st], code:AR_HAND.code, name:adHandName(k), rec:'–', bad:'', at:h.reAt || h.at || '', open:1,
      st:{ wait:['sent', 'รอพนักงานสำนักงานตรวจ'], miss:['ret', `รอส่งกะ${ask[k] ? ' (ตามแล้ว)' : ''}`], ret:['ret', 'ตีกลับ → หัวหน้างาน'], auto:['done', 'ส่งกะแล้ว'], ok:['done', 'ตรวจแล้ว'] }[st] }; });
}
const adHandName = k => { const [d, sid] = k.split('|'); return `${AR_HAND.title} · ${SH_ALL.find(x=>x.id===sid).name} · ${(hhSet('sh')[k] || {}).by || hcOwner(sid, 'sh', d)}`; };
/* เปิดใบอยู่ = แสดงใบแทนตาราง · คืน true ถ้าแสดงแล้ว */
function adHandOpen(el){
  if (!hcDoc) return false;
  if ((hhSet('sh')[hcDoc] || {}).at) hcDocView(el, hcDoc); else if (hcItems().some(x=>x.k===hcDoc)) hcMissView(el, hcDoc); else { hcDoc = ''; return false; }
  return true;
}
/* กะที่ยังไม่ส่ง: หน้าสั้น บอกว่าไม่มีข้อมูล + ปุ่มตามให้ส่งกะ (ไม่มีปุ่มผ่าน/ไม่ผ่าน เพราะยังไม่มีใบให้ตรวจ) */
function hcMissView(v, k){
  const [d, sid] = k.split('|'), sh = SH_ALL.find(x=>x.id===sid), rows = (store.docs[d] || { rows:{} }).rows || {}, n = sh.hours.filter(h=>hasData(rows[h])).length;
  const f = hcFor(), a = hcMap('Ask', f)[k], au = hcAutoAt(k, f), who = `${HH_WHO[f]} ${esc(hcOwner(sid, f, d))}`;
  v.innerHTML = `<div class="hhro"><div class="ahd"><button type="button" class="dvback" data-hcback title="กลับ" aria-label="กลับ">${AR_SVG('<path d="M15 6l-6 6 6 6"/>', 2, 20)}</button><div><h2>${esc(sh.name)} · ${fmtDate(d)}</h2><small>${AR_HAND.code} · ${HH_WHO[f]} · ${au ? 'ส่งกะแล้ว' : 'รอส่งกะ'}</small></div></div>
    <div class="card hcmiss"><h3>ไม่มีข้อมูลการส่งกะ</h3>${au ? hcSentTx(who, au) : `<p>${who} · ${n ? `บันทึกการผลิต ${n} ชั่วโมง` : 'ไม่มีบันทึกการผลิตในกะนี้'}</p>${a ? `<p class="muted">ตามล่าสุด ${hcT(a.at)}</p>` : ''}${hcAskBtn(k, a, 'btn primary big')}`}</div>${hcAskHist(k, f)}</div>`;
}
function hcDocView(v, k){
  const f = hcFor(), H = hhSet(f), h = H[k], st = hcSt(h), who = hhWho; hhWho = f; const doc = handRO(H, k, 'data-hcback'); hhWho = who;
  v.innerHTML = `<div class="hhro">${doc.replace('</small></div></div>', x=>x+hcSentCard(k, f, h))}${st!=='wait' || hcLock(k) ? '' : hcRet
    ? `<div class="card f19act hcact"><label>เหตุผลที่ไม่ผ่าน <span class="req">*</span><textarea id="hcWhy" rows="2" maxlength="500" placeholder="เช่น งานค้างยังไม่ระบุว่าต้องเฝ้าดูจุดไหน"></textarea></label><div class="hcb"><button type="button" class="btn big" data-hcno>ยกเลิก</button><button type="button" class="btn big hcng" data-hcretok>ส่งกลับให้${HH_WHO[f]}</button></div></div>`
    : `<div class="card f19act"><span class="muted">ตรวจผ่านแล้ว กะถัดไปจึงกดรับกะได้</span><button type="button" class="btn big hcng" data-hcret>ไม่ผ่าน</button><button type="button" class="btn primary big" data-hcok>✓ ผ่าน</button></div>`}</div>`;
  if (hcRet) document.getElementById('hcWhy').focus();
}
document.addEventListener('click', e=>{ if (!e.target.closest) return; const q = s => e.target.closest(s);
  const tb = q('[data-hcktab]'); if (tb){ hChk = tb.dataset.hcktab; hHist = false; hPin = ''; hLateMode = false; hcDoc = ''; hcRet = false; view==='hand' ? renderHand() : setView('hand'); return scrollTo(0, 0); }
  if (!['sh','ad'].includes(myRole().id)) return; const w = hcFor(), draw = myRole().id==='ad' ? renderAdTrk : renderHand;
  const o = q('[data-hcopen]'); if (o){ hcDoc = o.dataset.hcopen; hcRet = false; draw(); return scrollTo(0, 0); }
  if (q('[data-hcback]')){ hcDoc = ''; hcRet = false; return draw(); }
  const a = q('[data-hcask]'); if (a){ const k = a.dataset.hcask, A = hcMap('Ask', w), o = A[k], at = tlStamp(); if ((hhSet(w)[k] || {}).at){ covTick(); return toast('กะนี้ส่งแล้ว'); } if (o || hcLock(k)) return;
    A[k] = { by:me().name, at, n:((o || {}).n || 0) + 1, log:[...hcAskLog(o), { by:me().name, at }] }; save(); covTick(); toast(`แจ้งเตือน ${hcOwner(k.split('|')[1], w, k.split('|')[0])} ให้ส่งกะแล้ว`);
    return !hcRet && (w==='sh' ? view==='dash' : view==='hand' && ['chk','ask'].includes(hChk)) ? draw() : undefined; }   /* กดจากแถบเตือนในหน้าอื่น: ไม่วาดหน้าใหม่ */
  if (q('[data-hcret]')){ hcRet = true; return draw(); }
  if (q('[data-hcno]')){ hcRet = false; return draw(); }
  const ok = !!q('[data-hcok]'), ng = !!q('[data-hcretok]'); if (!ok && !ng) return;
  const h = hhSet(w)[hcDoc]; if (hcSt(h)!=='wait' || (w==='op' && !hcCan(hcDoc))) return toast('ใบนี้ตรวจแล้ว'); if (hcLock(hcDoc)) return toast('ดูได้อย่างเดียว');
  const note = ng ? document.getElementById('hcWhy').value.trim() : ''; if (ng && !note){ toast('ใส่เหตุผลที่ไม่ผ่านก่อน'); return document.getElementById('hcWhy').focus(); }
  h.chk = { st:ok ? 'ok' : 'ret', by:me().name, uid:me().id, at:tlStamp(), note }; (h.chkLog = h.chkLog || []).push({ t:h.chk.st, by:me().name, at:h.chk.at, note });
  if (ok) covAfterOk(hcDoc, w);
  hcDoc = ''; hcRet = false; save(); toast(ok ? 'ตรวจผ่านแล้ว · กะถัดไปรับกะได้' : `ส่งกลับให้ ${h.by} แก้ไขแล้ว`); draw(); scrollTo(0, 0);
});

/* ---------- เดโม: ล้างการส่งรับกะของวันนี้ (พนักงาน + หัวหน้างาน) เริ่มทดสอบใหม่ · ไม่แตะบันทึกการผลิตและวันอื่น ---------- */
function handClearToday(){
  const d = curSlot().date;
  [store.hand, store.hvHand, hcOps(), store.handWait, store.handAsk, store.hvWait, store.hvAsk, store.handAck, store.cover, store.shiftIn, store.hvCover, store.hvShiftIn].forEach(o=>o && Object.keys(o).forEach(k=>{ if (k.replace('sh:', '').startsWith(d+'|')) delete o[k]; }));
  save();
}
document.addEventListener('click', e=>{ if (!e.target.closest || !e.target.closest('[data-hclrday]')) return;
  handClearToday(); hPin = ''; hTry = false; hLateMode = false; hChk = ''; hHist = false; hcDoc = ''; toast('ล้างการส่งรับกะของวันนี้แล้ว · เริ่มทดสอบใหม่ได้เลย'); setView('hand'); });
