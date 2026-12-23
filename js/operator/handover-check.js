/* =====================================================================
   ตรวจส่งกะ (23/12): พนักงานส่งกะ → หัวหน้างานของกะที่ส่งตรวจ → ผ่าน จึงให้กะถัดไปรับกะ
   24/12: ใบของหัวหน้างาน (store.hvHand) ใช้กติกาเดียวกัน แต่พนักงานสำนักงานเป็นคนตรวจ (ตรวจได้ทุกกะ)
   ชุดของพนักงาน: store.hand / handWait / handAsk · ชุดของหัวหน้างาน: store.hvHand / hvWait / hvAsk
   store.hand[k].chk    = { st:'ok'|'ret', by, uid, at, note }   ไม่มี chk = รอตรวจ
   store.hand[k].chkLog = [{ t:'ok'|'ret'|'resend', by, at, note }]
   store.handWait[k]    = { by, at }   กะถัดไปมารอรับ แต่กะ k ยังไม่ส่ง → เตือนหัวหน้างานของกะ k
   store.handAsk[k]     = { by, at, n }   หัวหน้างานตามให้พนักงานกะ k มาส่ง
   ===================================================================== */
const hcOk = h => !!h && !!h.at && (!!h.recvBy || (h.chk || {}).st==='ok');
const hcSt = h => !h || !h.at ? '' : hcOk(h) ? 'ok' : (h.chk || {}).st==='ret' ? 'ret' : 'wait';
const HC_BY = { op:'หัวหน้างาน', sh:'พนักงานสำนักงาน' };   /* ใบของใคร → ใครตรวจ */
const hcMine = () => myRole().id==='sh' ? 'sh' : 'op', hcFor = () => myRole().id==='ad' ? 'sh' : 'op';   /* ใบของตัวเอง · ใบที่ตัวเองต้องตรวจ */
const hcMap = (n, w) => { const k = (w==='sh' ? 'hv' : 'hand')+n; return store[k] = store[k] || {}; };   /* n = 'Ask' | 'Wait' */
const hcTx = (h, w = 'op') => !h || !h.at ? 'ยังไม่ส่งกะ' : h.recvBy ? 'รับกะแล้ว' : { ok:'รอรับกะ', ret:'ตรวจไม่ผ่าน', wait:`รอ${HC_BY[w]}ตรวจ` }[hcSt(h)];
const hcPass = h => hcOk(h);
const hcOps = () => (window.handOpReal ? window.handOpReal() : store.hand) || {};   /* หัวหน้างานอยู่หน้าส่งกะ: head.js สลับ store.hand อยู่ */
const hcHead = sid => (USERS.find(u=>u.r==='sh' && u.sh===sid) || {}).name || '–', hcOwner = (sid, w = 'op') => (USERS.find(u=>u.r===w && u.sh===sid) || {}).name || '–';
const hcT = at => at ? `${fmtDate(at.slice(0,10))} ${at.slice(11,16)} น.` : '–';

/* ---------- พนักงาน: ยังรับกะไม่ได้ = ยังเริ่มกรอกของกะนี้ไม่ได้ ---------- */
/* คืน key ของกะก่อนที่ยังไม่ได้รับ · '' = รับแล้ว (หรือส่งกะของตัวเองไปแล้ว) */
function handGate(){
  if (!lateRole() || !me().sh) return '';
  const { date, hour } = handSlot(), cs = shiftOf(hour), p = prevShift(date, cs.id), k = p.date+'|'+p.sh.id, H = HD(), got = x => !!(H[x] || {}).recvBy || !!(store.handAck || {})[ackK(x)];
  return (H[date+'|'+cs.id] || {}).at || got(k) || (HAND_FREE && got(date+'|'+p.sh.id)) ? '' : k;
}
function handGateCard(k, entry){
  const [d, sid] = k.split('|'), sh = SHIFTS.find(x=>x.id===sid), h = HD()[k] || {}, st = hcSt(h), inc = handIncLate(), mw = hcMine(), W = hcMap('Wait', mw), rv = HC_BY[mw], rn = mw==='op' ? ` ${esc(hcHead(sid))} ` : '';
  if (!st && !inc && !W[k]){ W[k] = { by:me().name, at:tlStamp() }; save(); }   /* แจ้งคนตรวจของใบนั้น */
  const w = W[k], go = entry && (st==='ok' || inc);
  const [t, s] = go ? ['ยังไม่ได้รับกะ', 'อ่านบันทึกของกะก่อนแล้วกดรับกะ จึงเริ่มกรอกข้อมูลของกะนี้ได้']
    : st==='wait' ? [`รอ${rv}ตรวจสอบ`, `${esc(h.by)} ส่งกะแล้ว · รอ${rn || rv}ตรวจผ่าน จึงกดรับกะได้`]
    : st==='ret' ? [`${rv}ตรวจไม่ผ่าน`, `รอ ${esc(h.by)} แก้ไขและส่งใหม่ จึงกดรับกะได้`]
    : ['กะก่อนยังไม่ส่งกะ', `แจ้ง${rv}${rn}แล้ว${w ? ` เมื่อ ${hcT(w.at)}` : ''} · รับกะได้หลัง ${esc(hcOwner(sid, mw))} ส่งกะและ${rv}ตรวจผ่าน`];
  return `<div class="card hnone hgate"><h3 style="margin:0 0 6px">${t}</h3><p class="muted" style="margin:0">กะก่อนหน้า: ${esc(sh.name)} ${shRange(sh)} · ${fmtDate(d)}</p><p class="hgs">${s}</p>
    <div class="rcbt">${entry ? `<button type="button" class="btn ${go ? 'primary' : ''}" data-hgohand>${go ? 'ไปรับกะ' : 'ไปหน้าส่งกะ'}</button>` : handLateBtn()}</div></div>`;
}
/* ใบของกะตัวเองที่ตรวจไม่ผ่าน / ที่ถูกตามให้ส่ง (พนักงาน · หัวหน้างาน) */
const hcOwn = f => Object.keys(f).filter(k=>k.split('|')[1]===me().sh).sort().reverse();
const handSendKeys = () => !lateRole() || !me().sh ? [] : [...new Set([...handUnsent(), ...hcOwn(HD()).filter(k=>hcSt(HD()[k])==='ret'), ...hcOwn(hcMap('Ask', hcMine())).filter(k=>!(HD()[k] || {}).at)])];   /* ใบที่คนนี้ต้องส่ง ไม่ซ้ำ (ตัวเลขที่เมนู) */
document.addEventListener('click', e=>{ if (!e.target.closest) return;
  const b = e.target.closest('[data-hfix]'); if (!b || !lateRole()) return;
  const at = (HD()[b.dataset.hfix] || {}).at, k = b.dataset.hfix, c = handSlot(), cur = k===c.date+'|'+shiftOf(c.hour).id;
  hHist = false; hTry = false; if (!at && cur) hChk = ''; hLateMode = !at && !cur; hPin = !at && cur ? '' : k; view==='hand' ? renderHand() : setView('hand'); scrollTo(0, 0); });

/* ---------- ตรวจส่งกะ: หัวหน้างาน = แท็บ (พนักงานกะเดียวกัน) · พนักงานสำนักงาน = อยู่ในตารางหน้าตรวจและติดตามเอกสาร (หัวหน้างานทุกกะ · renderAdTrk) ---------- */
let hChk = '',   /* '' | 'todo' = กะที่ต้องส่ง | 'chk' = ตรวจส่งกะ */
  hcDoc = '', hcRet = false;
function hcItems(){
  const r = myRole().id, ids = r==='ad' ? SHIFTS.map(x=>x.id) : r==='sh' && me().sh ? [me().sh] : [], w = hcFor();
  const H = hhSet(w), wait = hcMap('Wait', w), ack = store.handAck || {}, c = curSlot(), ci = SHIFTS.indexOf(shiftOf(c.hour)), out = [];
  for (const sid of ids) for (let i = 0, si = SHIFTS.findIndex(x=>x.id===sid); i < 15; i++){ const t = new Date(c.date+'T00:00:00'); t.setDate(t.getDate()-i); const k = ymd(t)+'|'+sid, h = H[k] || {}, st = hcSt(h);
    if (st==='wait' || st==='ret') out.push({ k, st });
    else if (!st && !ack[(w==='sh' ? 'sh:' : '')+k] && (wait[k] || ((i > 0 || si < ci) && handWorked(k, H)))) out.push({ k, st:'miss' }); }
  const o = { wait:0, miss:1, ret:2 }; return out.sort((a, b)=>o[a.st]-o[b.st]);
}
const hcTodo = () => hcItems().filter(x=>x.st!=='ret').length;
const hcTab = () => { if (!lateRole() || !me().sh) return '';
  const b = (id, t, n) => `<button type="button" role="tab" data-hcktab="${id}" aria-selected="${hChk===id}" class="${hChk===id ? 'on' : ''}">${t}${n ? `<i class="hcn">${n}</i>` : ''}</button>`;
  return b('todo', 'กะที่ต้องส่ง', handSendKeys().length) + (myRole().id==='sh' ? b('chk', 'ตรวจส่งกะ', hcTodo()) : ''); };
/* พนักงาน / หัวหน้างาน: แท็บ "กะที่ต้องส่ง" รวมใบที่ถูกตาม · ตรวจไม่ผ่าน · ค้างส่ง แยกจากหน้าฟอร์ม (หน้าตาเดียวกับตรวจส่งกะ) */
function renderHandTodo(){
  const sh = SHIFTS.find(x=>x.id===me().sh), L = handSendKeys().sort().reverse(), ask = hcMap('Ask', hcMine());
  const row = k => { const h = HD()[k] || {}, ret = hcSt(h)==='ret', a = ask[k], at = ret ? h.chk.at : a ? a.at : '';   /* เวลาที่หัวหน้างานตาม หรือตรวจไม่ผ่าน */
    return `<tr><td>${fmtDate(k.split('|')[0])}</td><td class="hcs ${ret ? 'ret' : 'miss'}">${ret ? 'ตรวจไม่ผ่าน' : 'ยังไม่ส่งกะ'}</td><td class="hcnt">${ret ? esc(h.chk.note) : '–'}</td><td><span class="hcml">วันที่แจ้ง </span>${at ? fmtDate(at.slice(0,10)) : 'ยังไม่แจ้ง'}</td><td><span class="hcml">เวลาที่แจ้ง </span>${at ? at.slice(11,16)+' น.' : '–'}</td><td class="hca"><button type="button" class="btn primary" data-hfix="${k}">${ret ? 'แก้ไข' : 'ส่งกะ'}</button></td></tr>`; };
  $('#v-hand').innerHTML = handTabs() + `<div class="card hck"><h3>กะที่ต้องส่ง<small>${esc(sh.name)} ${shRange(sh)}</small></h3>
    ${L.length ? `<div class="hckw"><table><thead><tr><th>วันผลิต</th><th>สถานะ</th><th>หมายเหตุ</th><th>วันที่แจ้ง</th><th>เวลาที่แจ้ง</th><th></th></tr></thead><tbody>${L.map(row).join('')}</tbody></table></div>` : '<p class="muted hck0">ไม่มีกะที่ต้องส่ง</p>'}</div>`;
}
function renderHandCheck(){
  const v = $('#v-hand'), w = hcFor(), H = hhSet(w), who = HH_WHO[w], ask = hcMap('Ask', w), wt = hcMap('Wait', w), L = hcItems();
  if (hcDoc && (H[hcDoc] || {}).at) return hcDocView(v, hcDoc);
  if (hcDoc && L.some(x=>x.k===hcDoc && x.st==='miss')) return hcMissView(v, hcDoc);
  hcDoc = ''; const sh = SHIFTS.find(x=>x.id===me().sh);
  const row = ({ k, st }) => { const [d, sid] = k.split('|'), h = H[k] || {}, a = ask[k];
    const tx = { wait:'รอตรวจสอบ', miss:'ยังไม่ส่งกะ', ret:'ตรวจไม่ผ่าน' }[st];
    const nt = st==='miss' ? (a ? `ตามแล้ว ${hcT(a.at)}` : wt[k] ? 'กะถัดไปรอรับกะอยู่' : '') : st==='ret' ? `รอ${who}แก้` : h.late ? 'ส่งย้อนหลัง' : (h.chkLog || []).some(x=>x.t==='resend') ? 'แก้ไขและส่งใหม่แล้ว' : '';
    return `<tr><td>${fmtDate(d)}</td><td>${esc(h.by || hcOwner(sid, w))}</td><td>${h.at ? hcT(h.reAt || h.at) : '–'}</td><td class="hcnt">${esc(nt) || '–'}</td><td class="hcs ${st}">${tx}</td>
      <td class="hca"><button type="button" class="btn ${st==='wait' ? 'primary' : ''}" data-hcopen="${k}">${st==='wait' ? 'ตรวจ' : 'เปิดดู'}</button></td></tr>`; };
  const nw = L.filter(x=>x.st==='wait').length, m = L.filter(x=>x.st==='miss').length;   /* แถบแจ้งเตือน ย้ายมาจากหน้าส่งกะ / รับกะ (23/12) */
  const note = nw || m ? `<div class="hnb" role="status"><span class="hni2"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7.5v5.5M12 16.2v.3"/></svg></span><div><b>การส่งกะของ${who}รอคุณตรวจสอบ</b><small>${[nw ? `ส่งแล้วรอตรวจ ${nw} ใบ` : '', m ? `ยังไม่ส่งกะ ${m} กะ` : ''].filter(Boolean).join(' · ')}</small></div></div>` : '';
  v.innerHTML = handTabs() + note + `<div class="card hck"><h3>ตรวจส่งกะของ${who}<small>${esc(sh.name)} ${shRange(sh)}</small></h3>
    ${L.length ? `<div class="hckw"><table><thead><tr><th>วันผลิต</th><th>${who}</th><th>เวลาที่ส่ง</th><th>หมายเหตุ</th><th>สถานะ</th><th></th></tr></thead><tbody>${[...L].sort((x, y)=>y.k.localeCompare(x.k)).map(row).join('')}</tbody></table></div>` : '<p class="muted hck0">ไม่มีใบส่งกะที่ต้องตรวจ</p>'}</div>`;
}
/* พนักงานสำนักงาน: ใบส่งกะของหัวหน้างานเป็นเอกสารอีกชนิดในหน้าตรวจและติดตามเอกสาร
   rv = รอตรวจ + ยังไม่ส่งกะ · ret = ตีกลับ · done = ตรวจผ่านแล้ว (ใบเก่าก่อนมีขั้นตรวจไม่นับ ดูได้ในคลังเอกสาร) */
function adHandDocs(){
  const H = hhSet('sh'), ask = hcMap('Ask', 'sh'), L = hcItems().concat(Object.keys(H).filter(k=>(H[k].chk || {}).st==='ok').map(k=>({ k, st:'ok' })));
  return L.map(({ k, st })=>{ const [dt, sid] = k.split('|'), h = H[k] || {};
    return { hk:k, dt, job:j=>j===({ wait:'rv', miss:'rv', ret:'ret', ok:'done' })[st], code:AR_HAND.code, name:adHandName(k), rec:'–', bad:'', at:h.reAt || h.at || '', open:1,
      st:{ wait:['sent', 'รอพนักงานสำนักงานตรวจ'], miss:['ret', ask[k] ? 'ยังไม่ส่งกะ (ตามแล้ว)' : 'ยังไม่ส่งกะ'], ret:['ret', 'ตีกลับ → หัวหน้างาน'], ok:['done', 'ตรวจแล้ว'] }[st] }; });
}
const adHandName = k => { const sid = k.split('|')[1]; return `${AR_HAND.title} · ${SHIFTS.find(x=>x.id===sid).name} · ${(hhSet('sh')[k] || {}).by || hcOwner(sid, 'sh')}`; };
/* เปิดใบอยู่ = แสดงใบแทนตาราง · คืน true ถ้าแสดงแล้ว */
function adHandOpen(el){
  if (!hcDoc) return false;
  if ((hhSet('sh')[hcDoc] || {}).at) hcDocView(el, hcDoc); else if (hcItems().some(x=>x.k===hcDoc)) hcMissView(el, hcDoc); else { hcDoc = ''; return false; }
  return true;
}
/* กะที่ยังไม่ส่ง: หน้าสั้น บอกว่าไม่มีข้อมูล + ปุ่มตามให้ส่งกะ (ไม่มีปุ่มผ่าน/ไม่ผ่าน เพราะยังไม่มีใบให้ตรวจ) */
function hcMissView(v, k){
  const [d, sid] = k.split('|'), sh = SHIFTS.find(x=>x.id===sid), rows = (store.docs[d] || { rows:{} }).rows || {}, n = sh.hours.filter(h=>hasData(rows[h])).length;
  const f = hcFor(), a = hcMap('Ask', f)[k], w = hcMap('Wait', f)[k];
  v.innerHTML = `<div class="hhro"><div class="ahd"><button type="button" class="dvback" data-hcback title="กลับ" aria-label="กลับ">${AR_SVG('<path d="M15 6l-6 6 6 6"/>', 2, 20)}</button><div><h2>${esc(sh.name)} · ${fmtDate(d)}</h2><small>${AR_HAND.code} · ${HH_WHO[f]} · ยังไม่ส่งกะ</small></div></div>
    <div class="card hcmiss"><h3>ไม่มีข้อมูลการส่งกะ</h3><p>${HH_WHO[f]} ${esc(hcOwner(sid, f))} · ${n ? `บันทึกการผลิต ${n} ชั่วโมง` : 'ไม่มีบันทึกการผลิตในกะนี้'}</p>${w ? '<p class="muted">กะถัดไปรอรับกะอยู่</p>' : ''}${a ? `<p class="muted">ตามล่าสุด ${hcT(a.at)}</p>` : ''}<button type="button" class="btn primary big" data-hcask="${k}">${a ? 'ตามอีกครั้ง' : 'ตามให้ส่งกะ'}</button></div></div>`;
}
function hcDocView(v, k){
  const f = hcFor(), H = hhSet(f), h = H[k], st = hcSt(h), who = hhWho; hhWho = f; const doc = handRO(H, k, 'data-hcback'); hhWho = who;
  v.innerHTML = `<div class="hhro">${doc}${st!=='wait' ? '' : hcRet
    ? `<div class="card f19act hcact"><label>เหตุผลที่ไม่ผ่าน <span class="req">*</span><textarea id="hcWhy" rows="2" maxlength="500" placeholder="เช่น งานค้างยังไม่ระบุว่าต้องเฝ้าดูจุดไหน"></textarea></label><div class="hcb"><button type="button" class="btn big" data-hcno>ยกเลิก</button><button type="button" class="btn big hcng" data-hcretok>ส่งกลับให้${HH_WHO[f]}</button></div></div>`
    : `<div class="card f19act"><span class="muted">ตรวจผ่านแล้ว กะถัดไปจึงกดรับกะได้</span><button type="button" class="btn big hcng" data-hcret>ไม่ผ่าน</button><button type="button" class="btn primary big" data-hcok>✓ ผ่าน</button></div>`}</div>`;
  if (hcRet) document.getElementById('hcWhy').focus();
}
document.addEventListener('click', e=>{ if (!e.target.closest) return; const q = s => e.target.closest(s);
  const tb = q('[data-hcktab]'); if (tb){ hChk = tb.dataset.hcktab; hHist = false; hPin = ''; hLateMode = false; hcDoc = ''; hcRet = false; view==='hand' ? renderHand() : setView('hand'); return scrollTo(0, 0); }
  if (!['sh','ad'].includes(myRole().id)) return; const w = hcFor(), draw = myRole().id==='ad' ? renderAdTrk : renderHand;
  const o = q('[data-hcopen]'); if (o){ hcDoc = o.dataset.hcopen; hcRet = false; draw(); return scrollTo(0, 0); }
  if (q('[data-hcback]')){ hcDoc = ''; hcRet = false; return draw(); }
  const a = q('[data-hcask]'); if (a){ const k = a.dataset.hcask, A = hcMap('Ask', w); A[k] = { by:me().name, at:tlStamp(), n:((A[k] || {}).n || 0) + 1 }; save(); toast(`แจ้งเตือน ${hcOwner(k.split('|')[1], w)} ให้ส่งกะแล้ว`); return draw(); }
  if (q('[data-hcret]')){ hcRet = true; return draw(); }
  if (q('[data-hcno]')){ hcRet = false; return draw(); }
  const ok = !!q('[data-hcok]'), ng = !!q('[data-hcretok]'); if (!ok && !ng) return;
  const h = hhSet(w)[hcDoc]; if (hcSt(h)!=='wait' || (w==='op' && hcDoc.split('|')[1]!==me().sh)) return toast('ใบนี้ตรวจแล้ว');
  const note = ng ? document.getElementById('hcWhy').value.trim() : ''; if (ng && !note){ toast('ใส่เหตุผลที่ไม่ผ่านก่อน'); return document.getElementById('hcWhy').focus(); }
  h.chk = { st:ok ? 'ok' : 'ret', by:me().name, uid:me().id, at:tlStamp(), note }; (h.chkLog = h.chkLog || []).push({ t:h.chk.st, by:me().name, at:h.chk.at, note });
  hcDoc = ''; hcRet = false; save(); toast(ok ? 'ตรวจผ่านแล้ว · กะถัดไปรับกะได้' : `ส่งกลับให้ ${h.by} แก้ไขแล้ว`); draw(); scrollTo(0, 0);
});

/* ---------- เดโม: ล้างการส่งรับกะของวันนี้ (พนักงาน + หัวหน้างาน) เริ่มทดสอบใหม่ · ไม่แตะบันทึกการผลิตและวันอื่น ---------- */
function handClearToday(){
  const d = curSlot().date;
  [store.hand, store.hvHand, hcOps(), store.handWait, store.handAsk, store.hvWait, store.hvAsk, store.handAck].forEach(o=>o && Object.keys(o).forEach(k=>{ if (k.replace('sh:', '').startsWith(d+'|')) delete o[k]; }));
  save();
}
document.addEventListener('click', e=>{ if (!e.target.closest || !e.target.closest('[data-hclrday]')) return;
  handClearToday(); hPin = ''; hTry = false; hLateMode = false; hChk = ''; hHist = false; hcDoc = ''; toast('ล้างการส่งรับกะของวันนี้แล้ว · เริ่มทดสอบใหม่ได้เลย'); setView('hand'); });
