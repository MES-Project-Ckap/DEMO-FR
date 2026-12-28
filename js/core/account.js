/* ===== สร้างบัญชีผู้ใช้ใหม่ · ลืมรหัสผ่าน · หน้าอนุมัติบัญชี (เพิ่ม 24/12) =====
   คำขอเก็บที่ store.adm.reqs = [{ id, type:'new'|'pw', emp, name, tel, r, pw:hash, at, st:'wait'|'ok'|'no', uid, sh, by, byAt, why }]
   ใครอนุมัติ: พนักงานสำนักงาน ทุกคำขอ (26/12 · เดิมหัวหน้าแผนกของแต่ละแผนก) · อนุมัติรหัสผ่านใหม่ให้บัญชีตัวเองไม่ได้
   รหัสผ่านเก็บเป็น hash ที่ store.hvAcct[id].pw ช่องเดียวกับหน้า "บัญชีของฉัน" (head.js) · บัญชีตัวอย่างที่ยังไม่ตั้ง = DEMO_PIN */
const ACQ_DEPT = { fr:'โรงน้ำเชื่อม', qc:'QC' }, ACQ_MIN = 6;
const acqDept = r => ['qc','qm'].includes(r) ? 'qc' : 'fr';
const acqRole = r => r==='ad' ? 'พนักงานสำนักงาน' : (ROLES.find(x=>x.id===r) || {}).name || r;
const acqReqs = () => { const a = store.adm = store.adm || {}; return a.reqs = a.reqs || []; };
const acqLive = () => USERS.filter(u=>!u.del);   /* ลบบัญชี = ซ่อน (del) ไม่เอาออกจาก USERS เพราะเอกสารเก่าหาตำแหน่งจากชื่อ และรหัสผู้ใช้จะได้ไม่ถูกใช้ซ้ำ */
const acqEmp = u => u.emp || u.id;   /* บัญชีตัวอย่างไม่มีรหัสพนักงาน ใช้รหัสผู้ใช้แทน */
const acqMine = () => myRole().id==='ad', acqWait = () => acqMine() ? acqReqs().filter(q=>q.st==='wait') : [];
const acqAt = a => { const d = new Date(a); return [fmtDate(ymd(d)), d.toTimeString().slice(0,5)]; };
const acqTel = t => esc(t.length===10 ? t.replace(/(\d{3})(\d{3})(\d{4})/, '$1-$2-$3') : t.replace(/(\d{2})(\d{3})(\d{4})/, '$1-$2-$3'));
const acqSame = (a, b) => String(a).trim().replace(/\s+/g, ' ').toLowerCase()===String(b).trim().replace(/\s+/g, ' ').toLowerCase();
async function acqHash(s){ const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('hv|'+s)); return [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join(''); }
async function acqPwOk(id, p){ const a = (store.hvAcct || {})[id] || {}; return (!a.pwOnly && p===DEMO_PIN) || (!!a.pw && (await acqHash(p))===a.pw); }   /* pwOnly = รหัสที่ผ่านการอนุมัติ ใช้ได้รหัสเดียว · บัญชีตัวอย่างใช้ DEMO_PIN ได้เสมอ แม้เคยตั้งรหัสในหน้าตั้งค่าบัญชีครั้งแรก (head.js) */

/* ---------- ฟอร์มที่หน้าเข้าสู่ระบบ ---------- */
let acqMode = '';
function acqShow(mode){   /* '' = เข้าสู่ระบบ · new = สร้างบัญชี · pw = ลืมรหัสผ่าน */
  acqMode = mode; const f = $('#acctForm'); $('#loginForm').classList.toggle('hide', !!mode); f.classList.toggle('hide', !mode); $('#login .lmain').scrollTop = 0;
  if (!mode){ f.innerHTML = ''; return; }
  const isNew = mode==='new', pw = (id, t) => `<label class="lbl" for="${id}">${t}</label><input id="${id}" class="ltx" type="password" maxlength="32" autocomplete="new-password">`;
  f.innerHTML = `<h3>${isNew ? 'สร้างบัญชีผู้ใช้ใหม่' : 'ลืมรหัสผ่าน'}</h3><p class="sub">${isNew ? 'กรอกข้อมูลให้ครบ แล้วรอพนักงานสำนักงานอนุมัติ' : 'ตั้งรหัสผ่านใหม่ แล้วรอพนักงานสำนักงานอนุมัติ'}</p>
    <label class="lbl" for="aqEmp">รหัสพนักงาน</label><input id="aqEmp" class="ltx" maxlength="20" autocapitalize="off" autocomplete="off">
    <label class="lbl" for="aqName">ชื่อ-นามสกุล</label><input id="aqName" class="ltx" maxlength="80" autocomplete="off">
    ${isNew ? '<label class="lbl" for="aqTel">เบอร์โทร</label><input id="aqTel" class="ltx" type="tel" inputmode="tel" maxlength="15" autocomplete="off">' : ''}
    ${isNew ? `<div class="ltwo"><div><label class="lbl" for="aqRole">ตำแหน่งงาน</label><select id="aqRole"><option value="">เลือกตำแหน่งงาน</option>${ROLES.map(r=>`<option value="${r.id}">${esc(acqRole(r.id))}</option>`).join('')}</select></div>
      <div><label class="lbl" for="aqDept">แผนก</label><select id="aqDept"><option value="">เลือกแผนก</option>${Object.entries(ACQ_DEPT).map(([k,t])=>`<option value="${k}">${t}</option>`).join('')}</select></div></div>` : ''}
    ${pw('aqPw', isNew ? `รหัสผ่าน (อย่างน้อย ${ACQ_MIN} ตัว)` : `รหัสผ่านใหม่ (อย่างน้อย ${ACQ_MIN} ตัว)`)}${pw('aqPw2', isNew ? 'ยืนยันรหัสผ่าน' : 'ยืนยันรหัสผ่านใหม่')}
    <div class="lerr" id="aqErr" role="alert"></div>
    <button class="lgo" type="submit">${isNew ? 'สร้างบัญชี' : 'ส่งคำขอตั้งรหัสผ่านใหม่'}</button>
    <div class="llinks"><button type="button" data-acqgo="">กลับไปหน้าเข้าสู่ระบบ</button></div>
    ${isNew ? '' : '<div class="lhint">เดโม: รหัสพนักงานของบัญชีตัวอย่าง เช่น สมชาย ใจดี = <b class="mono">op1</b></div>'}`;
  setTimeout(()=>$('#aqEmp')?.focus(), 50);
}
function acqSent(q){
  $('#acctForm').innerHTML = `<div class="lsent"><svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>
    <h3>รอพนักงานสำนักงานอนุมัติ</h3><p>${q.type==='new' ? 'ส่งข้อมูลสร้างบัญชีแล้ว เมื่ออนุมัติแล้วจึงเข้าสู่ระบบได้' : 'ส่งคำขอแล้ว เมื่ออนุมัติแล้วจึงใช้รหัสผ่านใหม่ได้'}</p>
    <dl><dt>รหัสพนักงาน</dt><dd>${esc(q.emp)}</dd><dt>ชื่อ-นามสกุล</dt><dd>${esc(q.name)}</dd>${q.tel ? `<dt>เบอร์โทร</dt><dd>${acqTel(q.tel)}</dd>` : ''}<dt>ตำแหน่งงาน</dt><dd>${esc(acqRole(q.r))}</dd><dt>แผนก</dt><dd>${ACQ_DEPT[acqDept(q.r)]}</dd></dl></div>
    <button class="lgo" type="button" data-acqgo="">กลับไปหน้าเข้าสู่ระบบ</button>`;
}
async function acqSubmit(){
  const isNew = acqMode==='new', emp = $('#aqEmp').value.trim(), name = $('#aqName').value.trim().replace(/\s+/g, ' '), p = $('#aqPw').value, p2 = $('#aqPw2').value;
  const bad = (id, t) => { $('#aqErr').textContent = t; $('#'+id).focus(); };
  if (!emp) return bad('aqEmp', 'กรุณากรอกรหัสพนักงาน');
  if (!/^[A-Za-z0-9-]+$/.test(emp)) return bad('aqEmp', 'รหัสพนักงานใช้ได้เฉพาะตัวอักษรอังกฤษ ตัวเลข และ -');
  if (!name) return bad('aqName', 'กรุณากรอกชื่อ-นามสกุล');
  if (isNew && !name.includes(' ')) return bad('aqName', 'กรุณากรอกทั้งชื่อและนามสกุล');
  const tel = isNew ? $('#aqTel').value.replace(/[\s-]/g, '') : '';   /* เก็บเฉพาะตัวเลข */
  if (isNew && !tel) return bad('aqTel', 'กรุณากรอกเบอร์โทร');
  if (isNew && !/^0\d{8,9}$/.test(tel)) return bad('aqTel', 'เบอร์โทรต้องขึ้นต้นด้วย 0 และมี 9–10 หลัก');
  if (isNew && !$('#aqRole').value) return bad('aqRole', 'กรุณาเลือกตำแหน่งงาน');
  if (isNew && !$('#aqDept').value) return bad('aqDept', 'กรุณาเลือกแผนก');
  if (p.length < ACQ_MIN) return bad('aqPw', `รหัสผ่านต้องมีอย่างน้อย ${ACQ_MIN} ตัว`);
  if (p!==p2) return bad('aqPw2', 'รหัสผ่านทั้งสองช่องไม่ตรงกัน');
  const u = acqLive().find(x=>acqSame(acqEmp(x), emp));
  if (isNew && u) return bad('aqEmp', 'รหัสพนักงานนี้มีบัญชีอยู่แล้ว');
  if (!isNew && (!u || u.off || !acqSame(u.name, name))) return bad('aqEmp', 'รหัสพนักงานหรือชื่อ-นามสกุลไม่ตรงกับบัญชีในระบบ');
  if (acqReqs().some(q=>q.st==='wait' && acqSame(q.emp, emp))) return bad('aqEmp', 'รหัสพนักงานนี้มีคำขอที่รออนุมัติอยู่แล้ว');
  const pw = await acqHash(p); if (acqReqs().some(q=>q.st==='wait' && acqSame(q.emp, emp))) return;   /* กันกดส่งซ้ำ */
  const q = { id:'q'+Date.now().toString(36), type:acqMode, emp:u ? acqEmp(u) : emp, name:u ? u.name : name, ...(tel ? { tel } : {}), r:u ? u.r : $('#aqRole').value, pw, at:new Date().toISOString(), st:'wait', ...(u ? { uid:u.id } : {}) };
  acqReqs().push(q); save(); acqSent(q);
}
$('#acctForm').addEventListener('submit', e=>{ e.preventDefault(); if ($('#aqEmp')) acqSubmit(); });
$('#acctForm').addEventListener('change', e=>{   /* ตำแหน่งงานกับแผนกต้องเข้าคู่กัน */
  if (e.target.id==='aqRole' && e.target.value) $('#aqDept').value = acqDept(e.target.value);
  if (e.target.id==='aqDept'){ const r = $('#aqRole'), d = e.target.value; [...r.options].forEach(o=>o.hidden = !!(d && o.value && acqDept(o.value)!==d)); if (r.value && d && acqDept(r.value)!==d) r.value = ''; }
});
$('#login').addEventListener('click', e=>{ const b = e.target.closest('[data-acqgo]'); if (!b) return; if (b.dataset.acqgo) return acqShow(b.dataset.acqgo); acqShow(''); showLogin(); });

/* ---------- จัดการบัญชีผู้ใช้ (พนักงานสำนักงาน · 26/12) ----------
   การ์ด: รออนุมัติ (คำขอสร้างบัญชี / ลืมรหัสผ่าน) · บัญชีทั้งหมด · ปิดใช้งาน · ประวัติคำขอ
   ข้อมูลที่แก้เก็บที่ store.adm.users[id] · บัญชีที่เพิ่มเก็บที่ store.adm.added (applyUsers ใน forms-users.js อ่านกลับตอนเปิดเว็บ) */
let acqCard = 'wait', acqQ = '', acqPick = '', acqEl = null;
const acqType = q => q.type==='new' ? 'สร้างบัญชีใหม่' : 'ลืมรหัสผ่าน';
const acqSt = q => `<span class="hst ${({ wait:'todo', ok:'done', no:'ret' })[q.st]}">${({ wait:'รออนุมัติ', ok:'อนุมัติแล้ว', no:'ไม่อนุมัติ' })[q.st]}</span>`;
const acqNeedSh = r => ['op','sh','qc'].includes(r), acqShN = id => (SHIFTS.find(x=>x.id===id) || {}).name || '';
const acqShSel = (id, v) => `<select id="${id}"><option value="">เลือกกะ</option>${SHIFTS.map(x=>`<option value="${x.id}" ${x.id===v ? 'selected' : ''}>${esc(x.name)} ${shRange(x)}</option>`).join('')}</select>`;
function acqBadge(){
  const a = $('.nav a[data-go="accts"]'); if (!a) return; a.querySelector('.acqb')?.remove(); const n = acqWait().length;
  if (n) a.insertAdjacentHTML('beforeend', `<span class="hv-badge adbdg acqb">${n}</span>`);
}
function acqRender(el){
  acqEl = el = el || acqEl || $('#v-accts'); const R = acqReqs(), nw = acqWait().length, off = acqLive().filter(u=>u.off).length;
  const ic = (d, w = 1.8) => `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const C = [['wait','รออนุมัติ',nw,'คำขอ','<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'], ['all','บัญชีทั้งหมด',acqLive().length,'บัญชี','<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14.8c1.9.7 3.1 2.4 3.5 5.2"/>'],
    ['off','ปิดใช้งาน',off,'บัญชี','<circle cx="12" cy="12" r="9"/><path d="M5.8 5.8l12.4 12.4"/>'], ['hist','ประวัติคำขอ',R.filter(q=>q.st!=='wait').length,'คำขอ','<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5M12 7v5l3 2"/>']];
  el.innerHTML = `<div class="hstats fmstats">${C.map(([k, t, n, u, d])=>`<button type="button" class="hstat ${acqCard===k ? 'on' : ''}" data-acqcard="${k}" aria-pressed="${acqCard===k}"><span class="t">${ic(d)}${t}</span><b>${n}<span>${u}</span></b></button>`).join('')}</div>
    <div class="card hpanel"><div class="htools"><label class="dsearch">${ic('<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>', 2)}<input id="acqQ" type="search" spellcheck="false" autocomplete="off" placeholder="ค้นหารหัสพนักงานหรือชื่อ" aria-label="ค้นหาบัญชี" value="${esc(acqQ)}"></label>
      <select id="acqPick" aria-label="เลือกตำแหน่งงาน"><option value="">ทุกตำแหน่งงาน</option>${ROLES.map(r=>`<option value="${r.id}" ${r.id===acqPick ? 'selected' : ''}>${esc(acqRole(r.id))}</option>`).join('')}</select>
      <button type="button" class="btn primary" data-acqadd>+ เพิ่มบัญชี</button></div><div class="tbwrap" id="acqRows"></div></div>`;
  acqRows();
}
function acqRows(){   /* วาดเฉพาะตาราง: พิมพ์ค้นหาแล้วช่องค้นหาไม่หลุดโฟกัส */
  const box = $('#acqRows'); if (!box) return; const w = acqQ.trim().toLowerCase().split(/\s+/).filter(Boolean), hit = (r, ...t) => (!acqPick || r===acqPick) && w.every(x=>t.join(' ').toLowerCase().includes(x)), on = !!(w.length || acqPick);
  const none = (n, t) => `<tr><td colspan="${n}" class="acqe">${on ? 'ไม่พบรายการที่ค้นหา' : t}</td></tr>`;
  if (acqCard==='wait' || acqCard==='hist'){
    const L = acqReqs().filter(q=>(q.st==='wait')===(acqCard==='wait') && hit(q.r, q.emp, q.name)).sort((a, b)=>a.at < b.at ? 1 : -1);
    box.innerHTML = `<table class="tb htb fmtb acqt"><thead><tr><th>วันที่</th><th>เวลา</th><th>รหัสพนักงาน</th><th>ชื่อ-นามสกุล</th><th>ตำแหน่งงาน</th><th>คำขอ</th><th>สถานะ</th><th></th></tr></thead><tbody>
      ${L.map(q=>{ const [dt, tm] = acqAt(q.at); return `<tr class="hrow" data-acq="${q.id}"><td>${dt}</td><td>${tm}</td><td>${esc(q.emp)}</td><td>${esc(q.name)}</td><td>${esc(acqRole(q.r))}</td><td>${acqType(q)}</td><td>${acqSt(q)}</td><td><div class="dact"><button type="button" class="btn ${q.st==='wait' ? 'primary' : ''}">${q.st==='wait' ? 'ตรวจสอบ' : 'ดู'}</button></div></td></tr>`; }).join('') || none(8, acqCard==='wait' ? 'ไม่มีคำขอที่รออนุมัติ' : 'ยังไม่มีประวัติคำขอ')}</tbody></table>`; return; }
  const L = acqLive().filter(u=>(acqCard==='all' || u.off) && hit(u.r, acqEmp(u), u.name));
  box.innerHTML = `<table class="tb htb fmtb acqt"><thead><tr><th>รหัสพนักงาน</th><th>ชื่อ-นามสกุล</th><th>เบอร์โทร</th><th>ตำแหน่งงาน</th><th>กะ</th><th>สถานะ</th><th class="fmc">เปิด/ปิด</th><th style="text-align:right;padding-right:31px">เปิด</th></tr></thead><tbody>
    ${L.map(u=>{ const self = u.id===me().id; return `<tr><td>${esc(acqEmp(u))}</td><td>${esc(u.name)}</td><td>${u.tel ? acqTel(u.tel) : '–'}</td><td>${esc(acqRole(u.r))}</td><td>${esc(acqShN(u.sh)) || '–'}</td><td><span class="hst ${u.off ? 'ret' : 'done'}">${u.off ? 'ปิดใช้งาน' : 'ใช้งาน'}</span></td>
      <td class="fmc"><button type="button" class="fsw" role="switch" aria-checked="${!u.off}" aria-label="เปิดใช้งานบัญชี ${esc(u.name)}" data-acqon="${u.id}" ${self ? 'disabled title="ปิดบัญชีที่กำลังใช้อยู่ไม่ได้"' : `title="${u.off ? 'กดเพื่อเปิดใช้งาน' : 'กดเพื่อปิดใช้งาน'}"`}><i></i></button></td><td><div class="dact"><button type="button" class="btn hico" data-acqview="${u.id}" title="ดูบัญชี" aria-label="ดูบัญชี ${esc(u.name)}"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg></button></div></td></tr>`; }).join('') || none(8, acqCard==='off' ? 'ไม่มีบัญชีที่ปิดใช้งาน' : 'ยังไม่มีบัญชี')}</tbody></table>`;
}
function acqPop(title, body, foot){
  let p = $('#admPop'); if (!p){ p = document.createElement('div'); p.id = 'admPop'; document.body.appendChild(p); }
  p.innerHTML = `<div class="box" role="dialog" aria-modal="true"><div class="hd"><div><h3>${title}</h3></div><button type="button" class="x" data-adx aria-label="ปิด">×</button></div><div class="bd admf">${body}</div><div class="ft">${foot}</div></div>`; p.classList.remove('hide');
}
const acqIc = k => `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${({ edit:'<path d="M4 20l.9-4.1L16.2 4.6a1.8 1.8 0 0 1 2.6 0l.6.6a1.8 1.8 0 0 1 0 2.6L8.1 19.1 4 20z"/><path d="M14.5 6.3l3.2 3.2"/>', del:'<path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l.8 12.5h9.4L17.5 7M10.3 10.8v5.4M13.7 10.8v5.4"/>' })[k]}</svg>`;
function acqView(id){   /* ดูบัญชี · แก้ไข / ลบ อยู่ข้างใน */
  const u = acqLive().find(x=>x.id===id); if (!u) return; const row = (t, v) => `<dt>${t}</dt><dd>${v}</dd>`;
  acqPop('ข้อมูลบัญชี', `<dl class="acqd">${row('รหัสพนักงาน', esc(acqEmp(u)))}${row('ชื่อ-นามสกุล', esc(u.name))}${row('เบอร์โทร', u.tel ? acqTel(u.tel) : '–')}${row('ตำแหน่งงาน', esc(acqRole(u.r)))}${row('แผนก', ACQ_DEPT[acqDept(u.r)])}${row('กะ', esc(acqShN(u.sh)) || '–')}${row('สถานะ', `<span class="hst ${u.off ? 'ret' : 'done'}">${u.off ? 'ปิดใช้งาน' : 'ใช้งาน'}</span>`)}</dl>`,
    `<button type="button" class="btn danger" data-acqdel="${id}" ${id===me().id ? 'disabled title="ลบบัญชีที่กำลังใช้อยู่ไม่ได้"' : ''}>${acqIc('del')}ลบ</button><button type="button" class="btn primary" data-acqedit="${id}">${acqIc('edit')}แก้ไข</button>`);
}
function acqDel(id, yes){
  const u = acqLive().find(x=>x.id===id); if (!u || id===me().id) return;
  if (!yes) return acqAsk('ลบบัญชี', `ลบบัญชีของ ${esc(u.name)}?<br><small>จะเข้าสู่ระบบไม่ได้และไม่อยู่ในรายการบัญชีอีก เอกสารที่เคยบันทึกยังอยู่ครบ</small>`, `data-acqdelok="${id}"`, 'ลบบัญชี', 1);
  acqSet(u, { off:true, del:true, sh:'' }); save(); acqClose(); acqRender(); toast(`ลบบัญชี ${u.name} แล้ว`);
}
function acqEdit(id){   /* เพิ่ม / แก้ไขบัญชี */
  const u = id ? USERS.find(x=>x.id===id) : { name:'', r:'', sh:'' }; if (!u) return; const self = id===me().id;
  acqPop(id ? 'แก้ไขบัญชี' : 'เพิ่มบัญชี', `<div class="two"><label>รหัสพนักงาน<input id="auEmp" maxlength="20" autocomplete="off" value="${esc(id ? acqEmp(u) : '')}"></label><label>เบอร์โทร<input id="auTel" type="tel" maxlength="15" autocomplete="off" value="${u.tel ? acqTel(u.tel) : ''}"></label></div>
    <label>ชื่อ-นามสกุล<input id="auName" maxlength="80" autocomplete="off" value="${esc(u.name)}"></label>
    <div class="two"><label>ตำแหน่งงาน<select id="auRole" ${self ? 'disabled title="เปลี่ยนตำแหน่งของบัญชีที่กำลังใช้อยู่ไม่ได้"' : ''}><option value="">เลือกตำแหน่งงาน</option>${ROLES.map(r=>`<option value="${r.id}" ${r.id===u.r ? 'selected' : ''}>${esc(acqRole(r.id))}</option>`).join('')}</select></label><label>แผนก<input id="auDept" disabled value="${u.r ? ACQ_DEPT[acqDept(u.r)] : ''}"></label></div>
    <label id="auShL" class="${acqNeedSh(u.r) ? '' : 'hide'}">กะที่ทำงาน${acqShSel('auSh', u.sh)}</label>
    ${id ? '' : `<p class="acqn">รหัสผ่านเริ่มต้น ${DEMO_PIN}</p>`}<p class="aerr" id="auErr" role="alert"></p>`,
    `${id ? `<button type="button" class="btn" data-acqrst="${id}">รีเซ็ตรหัสผ่าน</button><div style="flex:1"></div>` : ''}<button type="button" class="btn" data-adx>ยกเลิก</button><button type="button" class="btn primary" data-acqsave="${id || ''}">บันทึก</button>`);
}
const acqSet = (u, o) => { Object.assign(u, o); const a = store.adm; a.users = a.users || {}; a.users[u.id] = { ...(a.users[u.id] || {}), ...o }; };
function acqSave(id){
  const v = x => $('#'+x).value.trim(), emp = v('auEmp'), name = v('auName').replace(/\s+/g, ' '), tel = v('auTel').replace(/[\s-]/g, ''), r = $('#auRole').value, sh = acqNeedSh(r) ? $('#auSh').value : '', bad = (i, t) => { $('#auErr').textContent = t; $('#'+i).focus(); };
  const old = id && USERS.find(x=>x.id===id);
  if (!emp) return bad('auEmp', 'กรุณากรอกรหัสพนักงาน'); if (!/^[A-Za-z0-9-]+$/.test(emp)) return bad('auEmp', 'รหัสพนักงานใช้ได้เฉพาะตัวอักษรอังกฤษ ตัวเลข และ -');
  if (acqLive().some(u=>u.id!==id && acqSame(acqEmp(u), emp))) return bad('auEmp', 'รหัสพนักงานนี้มีบัญชีอยู่แล้ว');
  if (acqReqs().some(q=>q.st==='wait' && q.type==='new' && acqSame(q.emp, emp))) return bad('auEmp', 'รหัสพนักงานนี้มีคำขอที่รออนุมัติอยู่');
  if (tel && !/^0\d{8,9}$/.test(tel)) return bad('auTel', 'เบอร์โทรต้องขึ้นต้นด้วย 0 และมี 9–10 หลัก');
  if (!name) return bad('auName', 'กรุณากรอกชื่อ-นามสกุล'); if (!r) return bad('auRole', 'กรุณาเลือกตำแหน่งงาน'); if (acqNeedSh(r) && !sh) return bad('auSh', 'กรุณาเลือกกะ');
  if (id===me().id && r!==old.r) return bad('auRole', 'เปลี่ยนตำแหน่งของบัญชีที่กำลังใช้อยู่ไม่ได้');
  if (old){ acqSet(old, { ...(emp!==acqEmp(old) ? { emp } : {}), name, tel, r, sh }); old.role = acqRole(r); }
  else acqNew({ emp, name, tel, r, sh });
  save(); acqClose(); if (!old) acqCard = 'all'; acqRender(); if (id===me().id) renderMe(); toast(old ? 'บันทึกบัญชีแล้ว' : `เพิ่มบัญชี ${name} แล้ว`);
}
function acqNew({ emp, name, tel, r, sh }){   /* สร้างบัญชี คืนรหัสผู้ใช้ในระบบ */
  let n = 1; while (USERS.some(x=>x.id===r+n)) n++; const u = { id:r+n, emp, name, ...(tel ? { tel } : {}), r, role:acqRole(r), ...(sh ? { sh } : {}) }, a = store.adm; USERS.push(u); (a.added = a.added || []).push({ ...u }); return u.id;
}
function acqAsk(title, msg, attr, ok, danger){ acqPop(title, `<p class="acf">${msg}</p>`, `<button type="button" class="btn" data-adx>ยกเลิก</button><button type="button" class="btn ${danger ? 'dangerf' : 'primary'}" ${attr}>${ok}</button>`); }
function acqOn(id, yes){
  const u = USERS.find(x=>x.id===id); if (!u || id===me().id) return;
  if (!u.off && !yes) return acqAsk('ปิดใช้งานบัญชี', `ปิดใช้งานบัญชีของ ${esc(u.name)}?<br><small>จะเข้าสู่ระบบไม่ได้จนกว่าจะเปิดใช้งานอีกครั้ง ข้อมูลที่เคยบันทึกยังอยู่ครบ</small>`, `data-acqoff="${id}"`, 'ปิดใช้งาน', 1);
  acqSet(u, { off:!u.off }); save(); acqClose(); acqRender(); toast(u.off ? 'ปิดใช้งานบัญชีแล้ว' : 'เปิดใช้งานบัญชีแล้ว');
}
function acqReset(id, yes){
  const u = USERS.find(x=>x.id===id); if (!u) return;
  if (!yes) return acqAsk('รีเซ็ตรหัสผ่าน', `รีเซ็ตรหัสผ่านของ ${esc(u.name)} กลับเป็นรหัสเริ่มต้น ${DEMO_PIN}?<br><small>รหัสผ่านเดิมจะใช้ไม่ได้ ข้อมูลอื่นที่แก้ค้างไว้ในหน้าต่างนี้จะไม่ถูกบันทึก</small>`, `data-acqrstok="${id}"`, 'รีเซ็ตรหัสผ่าน');
  const a = (store.hvAcct || {})[id]; if (a) ['pw','pwAt','pwOnly'].forEach(k=>delete a[k]); save(); acqClose(); toast(`รีเซ็ตรหัสผ่านของ ${u.name} แล้ว`);
}
const acqClose = () => $('#admPop')?.classList.add('hide');
function acqOpen(id){
  const q = acqReqs().find(x=>x.id===id); if (!q || !acqMine()) return; const w = q.st==='wait', needSh = q.type==='new' && acqNeedSh(q.r), shN = acqShN(q.sh);
  let p = $('#admPop'); if (!p){ p = document.createElement('div'); p.id = 'admPop'; document.body.appendChild(p); }
  const row = (t, v) => `<dt>${t}</dt><dd>${v}</dd>`;
  p.innerHTML = `<div class="box" role="dialog" aria-modal="true"><div class="hd"><div><h3>${acqType(q)}</h3></div><button type="button" class="x" data-adx aria-label="ปิด">×</button></div>
    <div class="bd admf"><dl class="acqd">${row('รหัสพนักงาน', esc(q.emp))}${row('ชื่อ-นามสกุล', esc(q.name))}${q.tel ? row('เบอร์โทร', acqTel(q.tel)) : ''}${row('ตำแหน่งงาน', esc(acqRole(q.r)))}${row('แผนก', ACQ_DEPT[acqDept(q.r)])}${row('วันที่ส่งคำขอ', acqAt(q.at).join(' '))}
      ${w ? '' : row('สถานะ', acqSt(q))+(shN ? row('กะ', esc(shN)) : '')+row(q.st==='ok' ? 'ผู้อนุมัติ' : 'ผู้ตรวจสอบ', `${esc(q.by)} ${acqAt(q.byAt).join(' ')}`)+(q.why ? row('เหตุผล', esc(q.why)) : '')}</dl>
      ${w && needSh ? `<label>กะที่ทำงาน${acqShSel('aqSh', '')}</label>` : ''}
      ${w ? '<label id="aqWhyL" class="hide">เหตุผลที่ไม่อนุมัติ<input id="aqWhy" maxlength="200"></label><p class="aerr" id="aqPErr" role="alert"></p>' : ''}</div>
    <div class="ft">${w ? `<button type="button" class="btn danger" data-acqno="${q.id}">ไม่อนุมัติ</button><button type="button" class="btn primary" data-acqok="${q.id}">อนุมัติ</button>` : '<button type="button" class="btn" data-adx>ปิด</button>'}</div></div>`;
  p.classList.remove('hide');
}
function acqDone(q, st){ Object.assign(q, { st, by:me().name, byAt:new Date().toISOString() }); delete q.pw; save(); acqClose(); acqRender(); acqBadge(); }   /* ตรวจแล้วไม่เก็บรหัสผ่านค้างในคำขอ */
function acqApprove(id){
  const q = acqReqs().find(x=>x.id===id); if (!q || q.st!=='wait' || !acqMine()) return; const err = t => { $('#aqPErr').textContent = t; };
  let uid = q.uid; if (uid && uid===me().id) return err('อนุมัติรหัสผ่านใหม่ให้บัญชีของตัวเองไม่ได้ ให้พนักงานสำนักงานคนอื่นอนุมัติ');
  if (q.type==='new'){
    const sh = $('#aqSh') ? $('#aqSh').value : ''; if ($('#aqSh') && !sh) return err('กรุณาเลือกกะก่อนอนุมัติ');
    if (acqLive().some(u=>acqSame(acqEmp(u), q.emp))) return err('รหัสพนักงานนี้มีบัญชีอยู่แล้ว');
    uid = acqNew({ emp:q.emp, name:q.name, tel:q.tel, r:q.r, sh }); Object.assign(q, { uid, ...(sh ? { sh } : {}) });
  } else if (!acqLive().some(u=>u.id===uid)) return err('ไม่พบบัญชีนี้ในระบบ');
  const H = store.hvAcct = store.hvAcct || {}; H[uid] = { ...(H[uid] || {}), pw:q.pw, pwAt:new Date().toISOString(), pwOnly:1 };
  acqDone(q, 'ok'); toast(q.type==='new' ? `อนุมัติบัญชี ${q.name} แล้ว` : `อนุมัติรหัสผ่านใหม่ของ ${q.name} แล้ว`);
}
function acqReject(id){
  const q = acqReqs().find(x=>x.id===id), L = $('#aqWhyL'); if (!q || q.st!=='wait' || !acqMine()) return;
  if (L.classList.contains('hide')){ L.classList.remove('hide'); $('#aqPErr').textContent = ''; return $('#aqWhy').focus(); }
  const why = $('#aqWhy').value.trim(); if (!why){ $('#aqPErr').textContent = 'กรุณากรอกเหตุผลที่ไม่อนุมัติ'; return $('#aqWhy').focus(); }
  q.why = why; acqDone(q, 'no'); toast('บันทึกว่าไม่อนุมัติแล้ว');
}
document.addEventListener('click', e=>{ const c = s => e.target.closest(s); let b;
  if (b = c('[data-acqok]')) return acqApprove(b.dataset.acqok); if (b = c('[data-acqno]')) return acqReject(b.dataset.acqno);
  if (b = c('[data-acqcard]')){ acqCard = b.dataset.acqcard; acqRender(); return document.querySelector(`[data-acqcard="${acqCard}"]`).focus({ preventScroll:true }); }
  if (!acqMine()) return; if (b = c('[data-acq]')) return acqOpen(b.dataset.acq); if (c('[data-acqadd]')) return acqEdit(); if (b = c('[data-acqview]')) return acqView(b.dataset.acqview); if (b = c('[data-acqdelok]')) return acqDel(b.dataset.acqdelok, 1); if (b = c('[data-acqdel]')) return acqDel(b.dataset.acqdel);
  if (b = c('[data-acqedit]')) return acqEdit(b.dataset.acqedit);
  if (b = c('[data-acqsave]')) return acqSave(b.dataset.acqsave); if (b = c('[data-acqon]')) return acqOn(b.dataset.acqon); if (b = c('[data-acqoff]')) return acqOn(b.dataset.acqoff, 1);
  if (b = c('[data-acqrst]')) return acqReset(b.dataset.acqrst); if (b = c('[data-acqrstok]')) return acqReset(b.dataset.acqrstok, 1); });
document.addEventListener('input', e=>{ if (e.target.id==='acqQ'){ acqQ = e.target.value; acqRows(); } });
document.addEventListener('change', e=>{ if (e.target.id==='acqPick'){ acqPick = e.target.value; acqRows(); }
  if (e.target.id==='auRole'){ const r = e.target.value; $('#auDept').value = r ? ACQ_DEPT[acqDept(r)] : ''; $('#auShL').classList.toggle('hide', !acqNeedSh(r)); } });
window.ADM_EXT.views.push({ id:'accts', label:'จัดการบัญชีผู้ใช้', roles:['ad'], icon:'<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.6 3.4-5.5 6.5-5.5 1.6 0 3 .5 4.2 1.4"/><path d="m15 18 2.2 2.2 4.3-4.7"/>', render:el=>{ acqCard = acqWait().length ? 'wait' : 'all'; acqQ = acqPick = ''; acqRender(el); } });
