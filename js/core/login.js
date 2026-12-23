/* ผู้ใช้ที่เข้าระบบ (เดโม) */
function renderMe(){ const u = me(); $('#meBox').innerHTML = `<div class="av">${esc(u.name.slice(0,1))}</div><div><b>${esc(u.name)}</b><small>${esc(u.role)} · โรงน้ำเชื่อม</small></div><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m7 10 5 5 5-5"/></svg>`; }
$('#meBox').addEventListener('click', ()=>{
  const p = $('#userPop'); if (!p.classList.contains('hide')) return p.classList.add('hide');
  p.innerHTML = `<div class="uinfo"><b>${esc(me().name)}</b><small>${esc(me().role)} · โรงน้ำเชื่อม</small></div><button data-logout="1"><span class="av">⎋</span>ออกจากระบบ</button>`;
  p.classList.remove('hide');
});
$('#userPop').addEventListener('click', e=>{
  const b = e.target.closest('[data-logout]'); if (!b) return;
  /* หน้าเว็บบน claude.ai ใช้ confirm() ไม่ได้ จึงให้กดซ้ำเพื่อยืนยันแทน */
  if (dirty && !b.dataset.armed){ b.dataset.armed = '1'; b.classList.add('armed'); b.innerHTML = '<span class="av">!</span>มีข้อมูลยังไม่บันทึก · กดอีกครั้งเพื่อออก'; return; }
  store.login = false; save(); $('#userPop').classList.add('hide'); renderQcAlerts(); draftKey = ''; dirty = false; showLogin();
});

/* หน้าเข้าสู่ระบบ */
let lRole = 'op';
function renderLogin(){
  $('#lRoles').innerHTML = ROLES.map(r=>`<button type="button" data-lrole="${r.id}" class="${r.id===lRole?'on':''}"><span class="ri"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">${r.icon}</svg></span><span><b>${esc(r.name)}</b><small>${esc(r.desc)}</small></span></button>`).join('');
  const us = USERS.filter(u=>u.r===lRole && !u.off);
  $('#lUser').innerHTML = us.map(u=>{ const x = u.sh && SHIFTS.find(y=>y.id===u.sh); return `<option value="${u.id}" ${u.id===store.user?'selected':''}>${esc(u.name)}${u.r==='qc' && u.qcHead ? ' · หัวหน้า QC' : ''}${x ? ` · ${esc(x.name)} ${shRange(x)}` : ''}</option>`; }).join('');
}
function showLogin(){
  const u = USERS.find(x=>x.id===store.user); if (u) lRole = u.r;
  renderLogin(); $('#lPin').value = ''; $('#lErr').textContent = '';
  $('#login').classList.remove('hide'); setTimeout(()=>$('#lPin').focus(), 50);
}
$('#lRoles').addEventListener('click', e=>{ const b = e.target.closest('[data-lrole]'); if (!b) return; lRole = b.dataset.lrole; renderLogin(); $('#lErr').textContent=''; $('#lPin').focus(); });
$('#loginForm').addEventListener('submit', e=>{
  e.preventDefault();
  const id = $('#lUser').value, pin = $('#lPin').value.trim();
  if (!id){ $('#lErr').textContent = 'กรุณาเลือกชื่อผู้ใช้'; return; }
  if (pin !== DEMO_PIN){
    $('#lErr').textContent = pin ? 'รหัสผ่านไม่ถูกต้อง' : 'กรุณาใส่รหัสผ่าน';
    const c = $('#loginForm'); c.classList.remove('shake'); void c.offsetWidth; c.classList.add('shake');
    $('#lPin').select(); return;
  }
  store.user = id; store.login = true; save();
  $('#login').classList.add('hide'); applyRole();
  /* พนักงาน: เข้าระบบแล้วเปิดเมนูส่งกะเสมอ (23/12 ผู้ใช้สั่ง) · ไม่บังคับ ไปเมนูอื่นได้เลย */
  if (lateRole()){ hHist = false; hPin = ''; hLateMode = false; hTry = false; setView('hand'); }
  toast('ยินดีต้อนรับ '+me().name);
});
/* พนักงาน: กะก่อนไม่ได้ส่งกะมา และยังไม่ได้กดรับกะ → คืน key ของกะก่อน (หน้าส่งกะขึ้นการ์ด "ไม่มีข้อมูลการส่งกะ" + ปุ่มรับกะ)
   กดรับแล้วจำที่ store.handAck ไม่ปนกับบันทึกส่งกะจริง · ถ้าส่งย้อนหลังมาทีหลัง เอกสารจะขึ้นให้รับตามปกติ */
function recvNone(){
  if (!lateRole() || !me().sh || handIncLate()) return '';
  const { date, hour } = handSlot(), cs = shiftOf(hour), p = prevShift(date, cs.id), k = p.date+'|'+p.sh.id;
  return !(HD()[k] || {}).at && !(HD()[date+'|'+cs.id] || {}).at && !(store.handAck || {})[ackK(k)] ? k : '';
}
function recvNoneCard(k){
  const [d, sid] = k.split('|'), sh = SHIFTS.find(x=>x.id===sid);
  return `<div class="card hnone"><h3 style="margin:0 0 6px">ไม่มีข้อมูลการส่งกะ</h3><p class="muted" style="margin:0">กะก่อนหน้า: ${esc(sh.name)} ${shRange(sh)} · ${fmtDate(d)}</p>
    <div class="rcbt">${handLateBtn()}<button type="button" class="btn primary" data-rctake="${k}">รับกะ</button></div></div>`;
}
/* รับกะแล้วกลับไปทำงาน (หน้าบันทึกการผลิต) · มีใบอื่นรอรับอีก = อยู่หน้าเดิม */
function recvDone(msg){
  save(); hPin = ''; const { date, hour } = handSlot(), p = prevShift(date, shiftOf(hour).id), h = HD()[p.date+'|'+p.sh.id] || {};
  if ((h.at && !h.recvBy) || handIncLate()){ renderHand(); scrollTo(0, 0); return toast('รับกะแล้ว · ยังมีบันทึกส่งกะรอรับอีก'); }
  setView(myRole().id==='sh' ? 'review' : 'entry'); scrollTo(0, 0); handBadge(); toast(msg);
}
document.addEventListener('click', e=>{
  const b = e.target.closest && e.target.closest('[data-rctake]'); if (!b) return;
  (store.handAck = store.handAck || {})[ackK(b.dataset.rctake)] = { by:me().name, at:ymd(now())+'T'+now().toTimeString().slice(0,8) };
  recvDone('รับกะแล้ว · เริ่มทำงานได้เลย');
});
function applyRole(){
  setTimeout(maybeTour, 600);
  updateQcBadge();
  if (myRole().id==='qc'){ const n = qcQueue().length; if (n) setTimeout(()=>toast(`มี ${n} ชั่วโมงรอตรวจ pHQC`), 400); }
  renderQcAlerts();
  const qa = ['sh','hd'].includes(myRole().id) ? qcAlertList(['open']).length : myRole().id==='op' ? qcAlertList(['returned']).length : 0;
  if (qa) setTimeout(()=>toast(myRole().id==='op' ? `หัวหน้ากะตีกลับ ${qa} รายการ` : `QC แจ้ง pHQC เกินเกณฑ์ ${qa} รายการ`), 500);
  renderMe();
  document.querySelectorAll('.nav a').forEach(a=>a.classList.toggle('hide', !canView(a.dataset.go)));
  /* พนักงาน: ไม่มีแดชบอร์ด · เมนูเอกสาร WIP1 ขึ้นไปอยู่บนสุดแทน (ตำแหน่งเดิมของแดชบอร์ด) */
  const nav = $('.nav'), dl = nav.querySelector('a[data-go="dash"]');
  if (myRole().id==='op') nav.insertBefore(dl, nav.querySelector('a[data-go="entry"]'));
  { const rid = myRole().id, de = document.documentElement; de.classList.toggle('hv-head', rid==='sh' || rid==='hd'); de.classList.toggle('hv-sh', rid==='sh'); de.classList.toggle('hv-nop', rid!=='op'); }   /* สลับบัญชี: ล้างหน้าตาของหัวหน้า (head.js) ทันที */
  if (myRole().id==='op'){ const en = nav.querySelector('a[data-go="entry"]'), hd = nav.querySelector('a[data-go="hand"]'); if (en && hd) en.after(hd); }   /* พนักงาน: ส่งกะอยู่ล่างสุด (head.js อาจย้ายขึ้นบนตอนสลับบัญชีหัวหน้ากะ) */
  else nav.insertBefore(dl, nav.querySelector('a[data-go="biz"]'));
  { const sm = nav.querySelector('a[data-go="sum"]'), ar = nav.querySelector('a[data-go="arch"]'), fm = nav.querySelector('a[data-go="forms"]'), ad = myRole().id==='ad';
    if (ad) nav.prepend(...[dl, nav.querySelector('a[data-go="qcreview"]'), nav.querySelector('a[data-go="qc"]'), sm, ar, fm].filter(Boolean));   /* ออฟฟิศ: ตรวจและติดตามเอกสาร · งานบันทึก · คลังเอกสาร · จัดการฟอร์มเอกสาร */
    else { const q = nav.querySelector('a[data-go="qc"]'); ['qcreview','qcdocs'].forEach(k=>{ const a = nav.querySelector(`a[data-go="${k}"]`); if (q && a) q.before(a); });   /* QC: เอกสาร QC / เอกสารรอตรวจ อยู่เหนือ ผลตรวจ QC */
      const bz = nav.querySelector('a[data-go="biz"]'); if (bz && sm) bz.after(sm); if (sm && ar) sm.after(ar); }
    dl.querySelector('span').textContent = ad ? 'ตรวจและติดตามเอกสาร' : 'เอกสาร WIP1';
    { const sv = dl.querySelector('svg'); if (!dl.dataset.ic) dl.dataset.ic = sv.innerHTML; sv.innerHTML = ad ? '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V3h6v1"/><path d="m9 13 2 2 4-4"/>' : dl.dataset.ic; }   /* ออฟฟิศ: ไอคอนคลิปบอร์ดเช็ก */
    if (sm) sm.querySelector('span').textContent = ad ? 'งานบันทึก' : 'แดชบอร์ด'; }
  adNav();
  setView(myRole().start || myRole().views[0]);
}
document.addEventListener('click', e=>{ if (!e.target.closest('#meBox') && !e.target.closest('#userPop')) $('#userPop').classList.add('hide'); });
