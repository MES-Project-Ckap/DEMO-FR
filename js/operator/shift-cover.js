/* =====================================================================
   ควบกะ (พนักงาน · หัวหน้างาน) + กะ 4-5 (พนักงานเท่านั้น) (27/12)
   ชุดของหัวหน้างานแยกที่ store.hvCover / store.hvShiftIn โครงเดียวกัน · w = 'op' | 'sh'
   store.cover['วันผลิต|กะ'] = { uid, by, via:'send'|'login', at, note }   คนที่ควบกะนั้น · ใบส่งกะของตัวเองก่อนหน้าต้องส่งก่อน จึงเข้ากะที่ควบได้ (ไม่ต้องรอตรวจ) (covHold)
   store.shiftIn['วันผลิต|กะ'] = { uid, at }                              เจ้าของกะเข้าระบบในเวลากะแล้ว = ไม่ใช่กะที่ไม่มีคนมา
   store.twoLog = [{ from, to, off, by, role, at, endBy, endAt }]          ช่วงวันผลิตที่ใช้กะ 4-5 (to ว่าง = ยังใช้อยู่ · off = กะที่หยุด)
   เวลาแจ้ง: ถึงเวลา → +30 นาที (ปุ่มควบกะเริ่มขึ้น) → +2 ชม. ค้างจนมีคนรับ
   ===================================================================== */
const COV_WARN = 30, COV_RED = 120;
const covMap = (n, w) => { const k = w==='sh' ? 'hv'+n[0].toUpperCase()+n.slice(1) : n; return store[k] = store[k] || {}; };   /* n = 'cover' | 'shiftIn' */
const covOf = (k, w = shW()) => covMap('cover', w)[k] || null;
const covSet = w => w==='sh' ? (store.hvHand = store.hvHand || {}) : hcOps(), covAck = (k, w) => (store.handAck || {})[(w==='sh' ? 'sh:' : '')+k];
const covMine = k => { const c = covOf(k); return !!c && c.uid===store.user; };
/* กะของพนักงานในวันผลิตนั้น: ปกติ = กะประจำ · ช่วงกะ 4-5: สองคนที่เหลือ คนกะก่อน = กะ 4 คนกะหลัง = กะ 5 */
function sidOn(u, date){
  const t = twoOn(date); if (!t || u.r!=='op' || !u.sh || u.sh===t.off) return u.sh;
  return SHIFTS.map(x=>x.id).filter(x=>x!==t.off).indexOf(u.sh)===0 ? 'D' : 'E';
}
/* คนส่งกับคนรับกะต่อเป็นคนเดียวกัน (27/12 ผู้ใช้สั่ง): ใบของกะตอนนี้ตรวจผ่านแล้ว → "กะของฉัน" เป็นกะถัดไปเลย ไม่ต้องรอถึงเวลา
   ยังรอตรวจ = อยู่ที่ใบเดิม ไม่ขึ้นฟอร์มใหม่ให้กดซ้ำ · กะถัดไป = กะที่กดควบไว้เท่านั้น · คืน key ของกะถัดไป · '' = ยังไม่ถึงขั้นนั้น */
function covBack(u){
  if (!['op','sh'].includes(u.r) || !u.sh) return '';
  const cov = x => (covOf(x, u.r) || {}).uid===u.id, own = x => covOf(x, u.r) ? cov(x) : sidOn(u, x.split('|')[0])===x.split('|')[1];
  let k = covNowK(u.r), o = '';
  for (let i = 0; i < 3 && own(k) && hcOk(covSet(u.r)[k]); i++){ const n = nextKeyOf(k, u.r); if (!cov(n)) break; o = k = n; }   /* เฉพาะที่กดควบกะไว้ · กะประจำของตัวเอง = รอถึงเวลาแล้วกดรับกะเอง */
  return o;
}
/* กะที่คนนี้กำลังทำตอนนี้ (ใช้ใน me()) */
function actSh(u){
  const bk = covBack(u); if (bk) return bk.split('|')[1];
  const c = curSlot(), s = shiftOf(c.hour, c.date, u.r).id, cv = covOf(c.date+'|'+s, u.r);
  return cv && cv.uid===u.id && !covHold(c.date+'|'+s, u.r) ? s : sidOn(u, c.date);
}
/* ควบกะแล้วแต่ยังเข้าไม่ได้ (27/12 ผู้ใช้สั่ง): คืน key ของใบส่งกะก่อนหน้าของตัวเองที่ยังไม่ส่ง · '' = เข้าได้ (ส่งแล้วเข้าได้เลย ไม่ต้องรออนุมัติ)
   ใบของคนอื่น = ไม่ต้องรอ · c.wait = ยังไม่ได้เข้ากะที่ควบ */
function covHold(k, w = shW()){
  const c = covOf(k, w); if (!c) return '';
  const p = covPrevK(k, w), h = covSet(w)[p] || {}, pc = covOf(p, w), u = USERS.find(x=>x.id===c.uid), [d, s] = p.split('|');
  if (h.at || covAck(p, w) || c.done) return '';
  return (pc ? pc.uid===c.uid : !!u && sidOn(u, d)===s) ? p : '';
}
/* กะที่คนนี้ควบไว้แต่ยังไม่ส่งใบกะก่อน · ถึงกะประจำของตัวเองแล้ว = ไม่ขวางงานกะนั้น */
function covHeld(){
  if (!lateRole() || !me().sh) return ''; const n = covNowK(), x = nextKeyOf(n);
  if (handOwnK(n) && !covHold(n)) return covMine(x) && covHold(x) && (HD()[n] || {}).at ? x : '';
  const p = covPrevK(n); return [covPrevK(p), p, n, x].find(k=>covMine(k) && covHold(k)) || '';
}
/* ส่งใบกะก่อนแล้วและถึงเวลา → เปิดกะที่ควบให้เอง ไม่ต้องรอตรวจ (27/12 ผู้ใช้สั่ง) */
function covEnter(){
  if (!lateRole() || !me().sh || covUi || (dirty && view==='entry')) return false;
  const M = covMap('cover', shW()); let go = '', ok = null;
  Object.keys(M).filter(covMine).sort().forEach(k=>{ const c = M[k], p = covHold(k);
    if (p){ if (c.wait!==p){ c.wait = p; save(); } } else if (c.wait && now() >= covAt(k)){ ok = [k, c.wait]; delete c.wait; c.done = 1; go = k; }
    const n = nextKeyOf(k); if (n!==covNowK() || covOf(n) || !handOwnK(n)) return;   /* กะถัดไปเป็นกะตัวเอง: ส่งใบของกะที่ควบก่อน */
    if (handGate()===k){ if (c.next!==n){ c.next = n; save(); } } else if (c.next===n){ delete c.next; ok = [k, k]; go = n; } });
  if (!go) return false;
  if (ok[0]!==ok[1] && hcOk(HD()[ok[1]])) covRecv(ok[1], me().name, tlStamp()); save();
  hPin = ''; hTry = false; hLateMode = false; hHist = false; hChk = ''; entryPick = null; editing = false; draftKey = ''; dirty = false;
  if (go===covNowK()) setView(shW()==='sh' ? 'review' : 'entry');
  else { if (!(HD()[go] || {}).at && now() >= covAt(go, 1)){ hPin = go; hLateMode = true; } setView('hand'); }   /* กะที่ควบจบไปแล้ว: เปิดฟอร์มส่งกะของกะนั้น */
  scrollTo(0, 0); toast(`ส่งกะแล้ว · ${now() >= covAt(go, 1) ? 'ส่ง' : 'เริ่ม'}${covName(go)}ได้เลย`); return true;
}
/* การ์ดสถานะกะ แบบเดียวกันทุกหน้า (27/12 ผู้ใช้สั่ง): ไอคอน · กะ+เวลา · ชื่อ+ทำอะไร · สถานะ · กะของคุณ · หมายเหตุ · ปุ่ม */
const covShTx = k => { const x = shById(k.split('|')[1]); return `${esc(x.name)} <span class="cvtm">${shRange(x)}</span>`; };
const covNowTx = k => (k===covNowK() ? 'ตอนนี้คือ' : '')+covShTx(k);   /* หัวการ์ด (27/12 ผู้ใช้สั่ง): "ตอนนี้คือกะบ่าย 16:00–00:00" + "ชื่อ ควบกะนี้" แค่นั้น */
const COV_SEE = 'คุณยังสามารถดูข้อมูลได้';   /* ขึ้นท้ายการ์ดทุกใบ (27/12 ผู้ใช้สั่ง) */
const covCard = ({ ok, t, by, act, s, my, note, see = COV_SEE, btn = '' }) => `<div class="card hgate cvg"><div class="cvwt${ok ? ' ok' : ''}"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="${ok ? 'M8 12.3l2.7 2.7L16 9.5' : 'M12 7.5V12l3 2'}"/></svg><h3>${t}</h3>${by ? `<p><b>${esc(by)}</b> ${act}</p>` : ''}${s ? `<p>${s}</p>` : ''}${my ? `<p>${my}</p>` : ''}${note ? `<small>${note}</small>` : ''}${see ? `<small>${see}</small>` : ''}${btn}</div></div>`;
/* บอกกะของเขา เฉพาะเมื่อกะในการ์ดไม่ใช่กะประจำของตัวเอง (27/12 ผู้ใช้สั่ง) */
const covIsMine = k => { const u = USERS.find(x=>x.id===store.user) || me(), [d, s] = k.split('|'); return sidOn(u, d)===s; };
const covMyTx = (sid = me().sh) => { const x = shById(sid); return `กะของคุณคือ ${esc(x.name)} <span class="cvtm">${shRange(x)}</span>`; };
/* ใบของกะที่จบแล้วซึ่งคนควบต้องส่งก่อน: หน้าส่งกะเปิดฟอร์มให้เลย ไม่มีการ์ด "ยังไม่ส่งกะ" (27/12 ผู้ใช้สั่ง) */
function covDue(){
  if (!lateRole() || !me().sh) return ''; const h = covHeld(), g = h ? '' : handGate(), q = h ? covHold(h) : g && covMine(g) ? covHold(g) || g : '';
  return q && !(HD()[q] || {}).at && handOwnK(q) && now() >= covAt(q, 1) ? q : '';
}
function covWaitCard(p){
  const h = HD()[p] || {}, st = hcSt(h);
  const [act, s] = st==='ret' ? ['ส่งกะไม่ผ่าน', esc(h.chk.note || '')] : ['', 'ส่งกะนี้ก่อน'];
  const btn = st==='ret' && handOwnK(p) ? `<button type="button" class="btn big primary" data-hfix="${p}">แก้ไข</button>` : '';   /* รอตรวจ = ไม่มีปุ่ม (27/12 ผู้ใช้สั่ง) */
  return covCard({ t:covNowTx(p), s:[act, s].filter(Boolean).join(' · '), btn });
}
/* ใบ/ชั่วโมงของกะนี้เป็นของผู้ใช้คนนี้ไหม · มีคนควบแล้ว = ของคนควบคนเดียว */
function handOwnK(k){
  const [d, sid] = k.split('|');
  const cv = covOf(k); return cv ? cv.uid===store.user : sidOn(USERS.find(u=>u.id===store.user) || me(), d)===sid;
}
const covAt = (k, end) => { const [d, sid] = k.split('|'), sh = shById(sid), h = end ? sh.hours.at(-1) : sh.hours[0], t = new Date(`${calDate(d, h)}T${h}:00`); if (end) t.setHours(t.getHours()+1); return t; };
const covPrevK = (k, w = shW()) => { const [d, sid] = k.split('|'), p = prevShift(d, sid, w); return p.date+'|'+p.sh.id; };
const covName = k => shById(k.split('|')[1]).name;
const covDur = m => m < 60 ? `${m} นาที` : `${Math.floor(m/60)} ชม.${m%60 ? ` ${m%60} นาที` : ''}`;
const covLate = k => Math.floor((now() - covAt(k)) / 60000);
/* มีคนรับกะนี้จริงไหม: ควบ · กดรับกะ · ส่งกะแล้ว (แค่เข้าระบบไม่นับ) */
const covGot = (k, w = shW()) => { const H = covSet(w), p = covPrevK(k, w); return !!(covOf(k, w) || (H[k] || {}).at || (H[p] || {}).recvBy || covAck(p, w)); };
/* กะนี้มีคนทำแล้วไหม: ควบ · รับกะแล้ว · ส่งกะแล้ว · เจ้าของกะเข้าระบบแล้ว · มีบันทึกการผลิตในกะ (พนักงาน) */
function covTaken(k, w = shW()){
  const H = covSet(w), p = covPrevK(k, w), [d, sid] = k.split('|'), rows = (store.docs[d] || { rows:{} }).rows || {};
  if (covGot(k, w)) return true;
  const pc = covOf(p, w), pu = pc && USERS.find(u=>u.id===pc.uid); if (pu && sidOn(pu, d)===sid) return true;   /* ควบกะก่อนแล้วทำกะตัวเองต่อ */
  /* กะที่ยังไม่จบ: ต้องกดรับกะจริงจึงนับว่ามีคนรับ · แค่เข้าระบบยังไม่นับ ยกเว้นกะก่อนส่งแล้ว (เจ้าของกะรอตรวจอยู่) */
  if (now() < covAt(k, 1) && !(w==='op' && twoOn(d))) return !!(covMap('shiftIn', w)[k] && (H[p] || {}).at);
  return !!((covMap('shiftIn', w)[k] && ((H[p] || {}).at || (w==='op' && twoOn(d)))) || (w==='op' && shById(sid).hours.some(h=>hasData(rows[h]))));
}
const covNowK = (w = shW()) => { const c = curSlot(); return c.date+'|'+shiftOf(c.hour, c.date, w).id; };
const covTwo = d => shW()==='op' && !!twoOn(d);
/* กะที่จบไปแล้วและยังไม่มีใครกดรับ ย้อน 2 กะ: ใช้ดูว่าปุ่ม "ควบกะต่อ" ในฟอร์มส่งกะยังกดได้ไหม (covNear) */
function covMiss(w = shW()){
  const o = []; let k = covNowK(w);
  for (let i = 0; i < 2; i++){ k = covPrevK(k, w); if (!(w==='op' && twoOn(k.split('|')[0])) && !covTaken(k, w)) o.unshift(k); }
  return o;
}
function covHere(){ const k = store.login && lateRole() && me().sh && covNowK(); if (!k || !handOwnK(k) || covOf(k) || covMap('shiftIn', shW())[k]) return;
  covMap('shiftIn', shW())[k] = { uid:store.user, at:tlStamp() }; save(); }
document.addEventListener('click', e=>{ if (e.isTrusted && !e.target.closest('#login') && !e.target.closest('[data-logout]')) covHere(); });

/* ---------- บันทึกการควบกะ ---------- */
const covRecv = (k, by, at, w = shW()) => { const h = covSet(w)[k]; if (h && h.at && !h.recvBy) Object.assign(h, { recvBy:by, recvAt:at }); };
function covTake(k, via, note){
  const at = tlStamp(), p = covPrevK(k);
  covMap('cover', shW())[k] = { uid:store.user, by:me().name, via, at, ...(note ? { note } : {}), ...(now() < covAt(k) ? { wait:p } : {}) };
  if (hcOk(covSet(shW())[p])) covRecv(p, me().name, at);   /* ใบของกะก่อนยังไม่ได้ตรวจ: หัวหน้างานตรวจทีหลังได้ (covAfterOk) */
  save();
}
/* คนตรวจให้ใบผ่านหลังจากมีคนควบไปแล้ว → ลงชื่อรับกะให้ ไม่ต้องกดซ้ำ */
function covAfterOk(k, w = 'op'){
  const nk = nextKeyOf(k, w), n = covOf(nk, w), at = tlStamp(); if (n) return covRecv(k, n.by, at, w);
  const nh = covSet(w)[nk] || {}; if (nh.at && nh.by!==(covSet(w)[k] || {}).by) covRecv(k, nh.by, at, w);   /* กะถัดไปส่งใบของตัวเองไปแล้ว = รับกะนี้แล้ว · ไม่ได้กดควบกะ = ห้ามลงชื่อคนส่งเป็นผู้รับเอง (27/12 ผู้ใช้สั่ง) */
}

/* ---------- หน้าต่างควบกะ ---------- */
let covUi = null;   /* { k } · เปิดจากปุ่ม "ควบกะต่อ" ในฟอร์มส่งกะที่เดียว ไม่มีหน้าต่างตอนล็อกอิน (27/12 ผู้ใช้สั่ง) */
function covClose(){ covUi = null; document.getElementById('covPop')?.remove(); }
function covDraw(){
  const { k } = covUi, sh = shById(k.split('|')[1]), nm = esc(sh.name), early = now() < covAt(k);
  document.getElementById('covPop')?.remove();
  document.body.insertAdjacentHTML('beforeend', `<div id="covPop"><div class="cvb" role="dialog" aria-modal="true" aria-labelledby="covT"><h3 id="covT">คุณต้องการควบ${nm}หรือไม่?</h3><p>หากควบกะ โปรดแจ้ง${shW()==='sh' ? 'หัวหน้าแผนก' : 'หัวหน้างาน'}ของคุณ</p>
      ${early ? `<div class="covw"><b>!</b>ยังไม่หมด${esc(covName(covPrevK(k)))} ${nm}เริ่ม ${sh.hours[0]}</div>` : ''}
      <label>หมายเหตุ <span class="req">*</span><textarea id="covNote" rows="2" maxlength="200" placeholder="เช่น ${nm}ลาป่วย"></textarea></label><div class="cvf">
    <button type="button" class="btn big" data-covno>ยกเลิก</button><button type="button" class="btn big primary" data-covok disabled>ยืนยันควบกะ</button></div></div></div>`);
  document.getElementById('covNote').focus();
}
function covAsk(k){ covUi = { k }; covDraw(); }
/* กะก่อนหน้ามีคนรับ/มีคนควบแล้ว (27/12 ผู้ใช้สั่ง): บอกชื่อคนทำกะนั้น กะของคุณ และดูได้อย่างเดียว · ตรวจผ่านแล้วจึงขึ้นหน้ารับกะ */
function covWho(k){
  const c = covOf(k), h = HD()[k] || {}, p = covPrevK(k), by = c ? c.by : h.at ? h.by : (HD()[p] || {}).recvBy || (covAck(p, shW()) || {}).by;
  return by ? { by, t:c ? 'ควบกะ' : 'รับกะ' } : null;
}
function covViewCard(k){   /* คนที่รอรับกะนี้: ส่งกะ → ตรวจสอบ · คนอื่น: ใครควบ/รับกะนี้ (27/12 ผู้ใช้สั่ง) */
  const w = covWho(k), h = HD()[k] || {}, st = hcSt(h), rv = HC_BY[shW()];
  if (st!=='ret' && (handGate()!==k || st==='ok' || (!h.at && now() < covAt(k, 1)))) return covCard({ t:covNowTx(k), by:w.by, act:w.t+'นี้', s:!h.at ? '' : 'ส่งกะแล้ว · '+(h.recvBy ? `รับกะแล้วโดย ${esc(h.recvBy)}` : st==='ok' ? handNxTx(k) : `รอ${rv}ตรวจสอบ`) });   /* ส่งใบแล้ว: บอกสถานะเดียวกับหน้าของคนส่ง (27/12 ผู้ใช้สั่ง) */
  return covCard({ t:covNowTx(k), by:w.by, act:h.at ? 'ส่งกะแล้ว' : '', s:rv ? `รอ${rv}ตรวจสอบ` : '' });   /* ตรวจไม่ผ่านก็ขึ้นรอตรวจสอบ ไม่ใช้ "รอแก้ไข" (27/12 ผู้ใช้สั่ง) · ยังไม่ส่ง = ไม่มีคำว่า "รอส่งกะ" (28/12 ผู้ใช้สั่ง) */
}
let covSend = false;   /* กำลังส่งกะพร้อมควบกะ: ไม่ขึ้นป๊อปอัปรอตรวจ */
function covConfirm(){
  const { k } = covUi, nm = covName(k), note = (document.getElementById('covNote')?.value || '').trim();
  if (!note) return;
  if (covGot(k) && !covMine(k)){ covClose(); renderHand(); return toast(`${nm}มีคนรับแล้ว`); }
  const cur = hSel, b = document.querySelector('#v-hand [data-hsend]'); covClose(); covSend = true; try { if (b) b.click(); } finally { covSend = false; }   /* ส่งกะของตัวเองก่อน ใช้ขั้นตรวจเดิมทุกอย่าง */
  if (!(HD()[cur] || {}).at) return;
  const early = now() < covAt(k), past = k!==covNowK() && !early; covClose(); covTake(k, 'send', note);
  const hp = covHold(k);
  if (hp){   /* ส่งใบกะก่อนของตัวเองก่อน จึงเข้ากะที่ควบได้ */
    covMap('cover', shW())[k].wait = hp; save(); hPin = ''; hTry = false; hLateMode = false; hHist = false; hChk = ''; setView('hand'); scrollTo(0, 0);
    return toast(`ควบ${nm}แล้ว · ส่ง${covName(hp)}ก่อน`);
  }
  hPin = ''; hTry = false; hLateMode = false; hHist = false; hChk = ''; entryPick = null; editing = false; draftKey = ''; dirty = false;
  /* ยืนยันควบกะ = เข้าหน้าทำงานเลย ทุกกรณี (27/12 ผู้ใช้สั่ง): พนักงาน = บันทึกการผลิต ที่ชั่วโมงแรกของกะที่ควบซึ่งยังไม่บันทึก · หัวหน้างาน = ตรวจเอกสาร · ฟอร์มส่งกะของกะที่ควบอยู่ที่เมนูส่งกะ */
  if (shW()==='op' && !early){ const [d, sid] = k.split('|'), c = curSlot(), rows = getDoc(d).rows, h = shById(sid).hours.find(x=>!hasData(rows[x]) && !entLock(d, x) && (d < c.date || HOURS.indexOf(x) <= HOURS.indexOf(c.hour))); if (h && (d!==c.date || h!==c.hour)) entryPick = { date:d, hour:h }; }
  setView(shW()==='sh' ? 'review' : 'entry');
  handBadge(); if (early){ scrollTo(0, 0); return toast(`ควบ${nm}แล้ว${shW()==='op' ? ` · บันทึกการผลิตเริ่มได้ ${shById(k.split('|')[1]).hours[0]} น.` : ''}`); }
  if (past && !handOwnK(covNowK()))return toast(`ควบ${nm}แล้ว · ส่ง${nm}ได้ที่เมนูส่งกะ`);   /* กะที่ควบจบไปแล้ว และตอนนี้ไม่ใช่กะของตัวเอง */
  if (handGate()===k) return toast(`ควบ${nm}แล้ว · ส่ง${nm}ก่อน`);   /* ควบกะก่อนหน้ากะตัวเอง: ส่งใบกะนั้นและตรวจผ่านก่อน */
  toast(past ? `ควบ${nm}แล้ว · เริ่ม${shById(me().sh).name}ได้เลย` : `ควบ${nm}แล้ว · เริ่มงานได้เลย`);
}
document.addEventListener('click', e=>{ if (!e.target.closest) return; const q = s => e.target.closest(s);
  if (q('[data-covok]')) return covConfirm();   /* ควบกะ = ไม่ขึ้นป๊อปอัปส่งกะสำเร็จ */
  if (q('[data-covno]')) return covClose();
  if (q('[data-covnext]')){   /* หน้าส่งกะ: ต้องกรอกใบส่งกะครบก่อน เหมือนกดส่งกะ */
    if (handDocFirst(hSel)) return;
    const m = f19Missing(f19Of(hSel)); if (m.length){ hTry = true; renderHand(); return f19MissPop(m); }
    return covAsk(nextKeyOf(hSel)); }
});
document.addEventListener('input', e=>{ if (e.target.id==='covNote') document.querySelector('#covPop [data-covok]').disabled = !e.target.value.trim(); });
document.addEventListener('keydown', e=>{ if (covUi && e.key==='Escape') covClose(); });
/* ปุ่มข้างส่งกะ (แบบ A): มีเสมอตราบที่กะถัดไปยังไม่มีคนรับ แม้เลยเวลาแล้ว · มีคนควบแล้ว = บอกชื่อแทนปุ่ม · ช่วงกะ 4-5 ไม่มีควบกะ */
/* ส่งใบของกะที่เพิ่งจบ: กะถัดไปคือกะตอนนี้ หรือกะที่ยังไม่มีคนรับ = มีปุ่มควบกะต่อเหมือนส่งตามเวลา (27/12) */
const covNear = k => { const n = nextKeyOf(k); return !covIsMine(n) && (n===covNowK() || covMine(n) || covMiss().includes(n)); };   /* กะถัดไปเป็นกะตัวเอง = ไม่ต้องควบ */
function covBtn(k){
  const n = nextKeyOf(k);
  if (!lateRole() || covTwo(k.split('|')[0]) || covTwo(n.split('|')[0])) return '';
  const c = covOf(n), off = t => `${t ? `<span class="cvby">${t}</span>` : ''}<button type="button" class="btn covnx" disabled>ควบกะต่อ</button>`;   /* มีปุ่มเสมอ · กะถัดไปมีคนแล้ว = กดไม่ได้ พร้อมบอกว่าใคร (27/12 ผู้ใช้สั่ง) */
  if (covIsMine(n)) return off('');   /* กะถัดไปเป็นกะประจำของตัวเอง = ปุ่มกดไม่ได้ ไม่มีข้อความ (27/12 ผู้ใช้สั่งลบ) */
  if (c && covMine(n)) return '<button type="button" class="btn covnx" data-covnext>ควบกะต่อ</button>';   /* ตัวเองควบไว้แล้ว = กดได้ ส่งใบนี้แล้วรอตรวจตามขั้นเดิม (27/12 ผู้ใช้สั่ง) */
  if (c) return off(`${covName(n)} · ${esc(c.by)} ควบกะแล้ว`);
  return covGot(n) ? off(`${covName(n)}มีคนรับแล้ว`) : '<button type="button" class="btn covnx" data-covnext>ควบกะต่อ</button>';
}
/* สถานะข้อความในฟอร์มส่งกะ */
const covTag = (k, w) => covOf(k, w) ? '<b class="cvst">ควบกะ</b>' : '';
/* ควบกะแล้วเริ่มได้เลย แต่ต้องรู้ว่ากะก่อนยังไม่ส่ง · ใบของตัวเองที่ค้างอยู่ในแท็บ "กะที่ต้องส่ง" แล้ว */
function covPrevTx(k){
  const p = covPrevK(k); if (!covMine(k) || (HD()[p] || {}).at || covAck(p, shW()) || handOwnK(p)) return '';
  const W = hcMap('Wait', shW()); if (!W[p]){ W[p] = { by:me().name, at:tlStamp() }; save(); }
  return '';   /* แจ้งคนตามอย่างเดียว ไม่ขึ้นข้อความรอตรวจ (27/12 ผู้ใช้สั่ง) */
}
/* ใบส่งกะ/รับกะ (เอกสาร): กะนี้มีคนควบ · ผู้รับมอบเป็นคนควบกะถัดไป */
const covDoc = (k, w, ho) => { const n = covOf(nextKeyOf(k, w), w); return { me:!!covOf(k, w), rc:!!(ho.recvBy && n && n.by===ho.recvBy) }; };
/* หลังล็อกอิน */
/* แก้ใบที่ระบบเคยลงชื่อคนส่งเป็นผู้รับเองทั้งที่ไม่ได้กดควบกะ (27/12): เฉพาะที่ลงพร้อมเวลาตรวจผ่าน และกะถัดไปยังไม่ถึงเวลา */
function covFixSelf(){
  let n = 0;
  for (const w of ['op','sh']) for (const [k, h] of Object.entries(covSet(w))) if (h.recvBy && h.recvBy===h.by && h.chk && h.recvAt===h.chk.at && !covOf(nextKeyOf(k, w), w) && now() < covAt(nextKeyOf(k, w))){ delete h.recvBy; delete h.recvAt; n++; }
  if (n) save();
}
function covLogin(){
  covFixSelf();
  covClose();   /* ไม่ให้ค้างจากคนก่อน */
  if (!lateRole() || !me().sh) return; covHere();
  if (covEnter()) return view!=='hand' && setView('hand');   /* ล็อกอินแล้วเข้าหน้าส่งกะก่อนเสมอทุกกรณี (27/12 ผู้ใช้สั่ง) */
  if (covHeld()) return setView('hand');
  const sh = shById(me().sh); if (sh.t) toast(`กะของคุณคือ ${sh.name} ${shRange(sh)}`);
}

let covK = '';   /* ถึงเวลากะที่ควบไว้ล่วงหน้า: เปิดฟอร์มให้เอง ไม่ต้องออกแล้วเข้าใหม่ */
function covTick(){
  if (store.login) covEnter();
  if (store.login && lateRole()){ const k = store.user+' '+covNowK(); if (covK && covK!==k && covK.split(' ')[0]===store.user && covMine(covNowK()) && view==='hand' && !hHist && !hChk && !hPin) renderHand(); covK = k; }
  if (store.login) hcAskTick();   /* แถบเตือนลบแล้วทุกบทบาท ห้ามเอากลับมา (27/12 ผู้ใช้สั่ง) */
}
setInterval(covTick, 1000);

/* ---------- หัวหน้างาน / หัวหน้าแผนก: ใช้กะ 4-5 (คนใดคนหนึ่งกดก็ได้) ---------- */
let twoPick = '';
/* หัวหน้างานส่งกะแล้ว (รอตรวจ/สำเร็จ) หรือไม่ใช่เวลากะ = กะที่หยุด/ใช้กะ 4-5 กดไม่ได้ ดูได้อย่างเดียว (27/12 ผู้ใช้สั่ง) */
const twoLock = () => shOff() || shWait() || (myRole().id==='sh' && !!me().sh && !shStay() && ['wait','ok'].includes(hcSt(covSet('sh')[covNowK()])));
const twoCur = () => (store.twoLog || []).find(x=>!x.to);
/* เปลี่ยนวันนี้ได้เฉพาะช่วงกะแรก ที่ยังไม่ส่งกะและยังไม่มีคนควบ · นอกนั้นเริ่มวันผลิตถัดไป (กันชั่วโมงที่ทำไปแล้วเปลี่ยนเจ้าของ) */
function twoFrom(){
  const c = curSlot(), sent = Object.keys(hcOps()).some(k=>k.startsWith(c.date+'|') && hcOps()[k].at), cov = Object.keys(store.cover || {}).some(k=>k.startsWith(c.date+'|'));
  return HOURS.indexOf(c.hour) < 8 && !sent && !cov ? c.date : dayAdd(c.date, 1);
}
function twoCard(){
  const t = twoCur(), c = curSlot().date, nm = id => `กะ ${SHIFTS.findIndex(x=>x.id===id)+1}`;
  if (t) return `<div class="card two45 on"><div><b>${t.from > c ? `ใช้กะ 4-5 เริ่ม ${fmtDate(t.from)}` : 'ใช้กะ 4-5 อยู่'} · ${nm(t.off)} หยุด</b><small>เปลี่ยนโดย ${esc(t.by)} (${esc(t.role)}) ${hcT(t.at)}</small></div><button type="button" class="btn" data-twooff${twoLock() ? ' disabled' : ''}>กลับเป็น 3 กะ</button></div>`;
  const e = twoOn(c);
  return `<div class="card two45"><fieldset><legend>กะที่หยุด</legend>${SHIFTS.map(x=>`<label title="${esc(x.name)} ${shRange(x)}"><input type="radio" name="two45" value="${x.id}" ${twoLock() ? 'disabled' : twoPick===x.id ? 'checked' : ''}>${nm(x.id)}</label>`).join('')}</fieldset>${e ? `<small>กลับเป็น 3 กะ เริ่ม ${fmtDate(e.to)}</small>` : ''}<button type="button" class="btn primary" data-twoon ${twoPick && !twoLock() ? '' : 'disabled'}>ใช้กะ 4-5</button></div>`;
}
document.addEventListener('change', e=>{ if (e.target.name==='two45'){ twoPick = e.target.value; document.querySelector('[data-twoon]').disabled = false; } });
document.addEventListener('click', e=>{ if (!e.target.closest || !['sh','hd'].includes(myRole().id)) return;
  const on = e.target.closest('[data-twoon]'), off = e.target.closest('[data-twooff]'); if ((!on && !off) || twoLock()) return;
  const L = store.twoLog = store.twoLog || [], t = twoCur(), from = twoFrom(), today = from===curSlot().date;
  if (on){ if (t || !twoPick) return; const last = L.find(x=>x.to && x.to > from), st = last ? last.to : from;
    L.push({ from:st, off:twoPick, by:me().name, role:myRole().name, at:tlStamp() }); twoPick = ''; save(); toast(today ? 'ใช้กะ 4-5 แล้ว' : `ใช้กะ 4-5 เริ่ม ${fmtDate(st)}`); }
  else { if (!t) return;
    if (t.from >= from) L.splice(L.indexOf(t), 1); else Object.assign(t, { to:from, endBy:me().name, endAt:tlStamp() });
    save(); toast(today || t.from >= from ? 'กลับเป็น 3 กะแล้ว' : `กลับเป็น 3 กะ เริ่ม ${fmtDate(from)}`); }
  renderHand(); covTick(); });

/* ---------- เดโม: จำลองกะบ่ายไม่มีคนมา (ของจริงไม่มีปุ่มนี้) · เก็บข้อมูลเดิมไว้ คืนเมื่อกดกลับเวลาจริง ----------
   หัวหน้างานเลือกได้ว่าใครไม่มา: op = พนักงาน (ดูแถบแจ้ง) · sh = หัวหน้างาน (ดูควบกะของตัวเอง) */
const covDemoBtns = () => { const sh = shW()==='sh', b = (w, t, n) => `<button type="button" data-covsim="${t}" data-covw="${w}">${n} ${t}</button>`;
  return (sh ? ['16:05','16:42','18:10'].map(t=>b('op', t, 'พนักงานกะบ่ายไม่มา')).join('') : '') + (sh ? ['16:42','00:10'] : ['16:05','16:42','18:10','00:10']).map(t=>b(sh ? 'sh' : 'op', t, sh ? 'หัวหน้างานกะบ่ายไม่มา' : 'กะบ่ายไม่มา')).join('') + b(sh ? 'sh' : 'op', '15:40', 'กะเช้า'); };
const covMaps = () => ({ hand:hcOps(), hvHand:covSet('sh'), cover:covMap('cover', 'op'), hvCover:covMap('cover', 'sh'), shiftIn:covMap('shiftIn', 'op'), hvShiftIn:covMap('shiftIn', 'sh'), handAck:store.handAck = store.handAck || {}, handWait:hcMap('Wait', 'op'), hvWait:hcMap('Wait', 'sh'), handAsk:hcMap('Ask', 'op'), hvAsk:hcMap('Ask', 'sh') });
const covKeys = pd => ['A','B','C'].flatMap(s=>[pd+'|'+s, 'sh:'+pd+'|'+s]);
function covUnsim(){ const b = store.covBak; if (!b) return; getDoc(b.pd).rows = b.rows; store.demoSeed = b.seed; store.demoSeedHi = b.hi; const M = covMaps();
  if (!b.maps) b.maps = { hand:Object.fromEntries(Object.entries(b.hand || {}).filter(x=>x[1]).map(([s, h])=>[b.pd+'|'+s, h])), hvHand:null };   /* ข้อมูลสำรองรุ่นแรกของ 27/12 มีแค่ใบพนักงาน */
  Object.keys(M).forEach(n=>{ if (b.maps[n]===null) return; covKeys(b.pd).forEach(k=>{ const v = (b.maps[n] || {})[k]; if (v) M[n][k] = v; else delete M[n][k]; }); }); delete store.covBak; }
document.addEventListener('click', e=>{ if (!e.target.closest) return;
  if (e.target.closest('[data-hsim="off"]')) return covUnsim();
  const b = e.target.closest('[data-covsim]'); if (!b) return; const t = b.dataset.covsim, off = b.dataset.covw, today = ymd(new Date()), pd = t < '08:00' ? dayAdd(today, -1) : today, K = s => pd+'|'+s;
  if (off==='op' && twoOn(pd)) return toast('ใช้กะ 4-5 อยู่ · กลับเป็น 3 กะก่อน');
  covUnsim(); const M = covMaps(), rows = getDoc(pd).rows;
  store.covBak = structuredClone({ pd, rows, seed:store.demoSeed, hi:store.demoSeedHi, maps:Object.fromEntries(Object.entries(M).map(([n, m])=>[n, Object.fromEntries(covKeys(pd).filter(k=>m[k]).map(k=>[k, m[k]]))])) });
  Object.values(M).forEach(m=>covKeys(pd).forEach(k=>delete m[k]));
  SHIFTS.slice(1).forEach(x=>x.hours.forEach(h=>delete rows[h]));
  S().sim = { ...S().sim, on:true, date:today, time:t, setAt:Date.now() };
  demoFill(pd, SHIFTS[0].hours.slice(0, t==='15:40' ? 7 : 8), false); store.demoSeed = curSlot().date; store.demoSeedHi = 24;
  ['op','sh'].forEach(w=>{ const H = covSet(w), pc = covPrevK(K('A'), w), A = USERS.find(u=>u.r===w && u.sh==='A'), B = USERS.find(u=>u.r===w && u.sh==='B'), by = A ? A.name : '–';
    if (H[pc]){ if (!H[pc].recvBy) covRecv(pc, by, pd+'T08:05:00', w); } else store.handAck[(w==='sh' ? 'sh:' : '')+pc] = { by, at:pd+'T08:05:00' };
    if (t!=='15:40'){ const f = demoF19(); if (w==='sh') f.did = [{ what:'ตรวจทานบันทึกการผลิตครบ 8 ชั่วโมง' }];
      H[K('A')] = { f19:f, by, byRole:HH_WHO[w], at:pd+'T15:55:00', note:f.p5.map(r=>r.topic).join(' · '), chk:{ st:'ok', by:w==='sh' ? (USERS.find(u=>u.r==='ad') || {}).name || '–' : hcHead('A', pd), at:pd+'T15:58:00', note:'' } };
      if (w!==off && B) covMap('shiftIn', w)[K('B')] = { uid:B.id, at:pd+'T16:00:00' }; } });
  hPin = ''; hTry = false; hLateMode = false; hHist = false; hChk = ''; entryPick = null; draftKey = ''; dirty = false; save(); setView('hand'); covTick();
  toast(`จำลองเวลา ${t} แล้ว`);
});
