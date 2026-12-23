/* =====================================================================
   แดชบอร์ด (เริ่มต้นใช้ข้อมูลจาก Excel)
   ===================================================================== */
function docDates(){ return Object.keys(store.docs).filter(d=>Object.values(store.docs[d].rows).some(hasData)).sort().reverse(); }
/* หน้าเอกสาร WIP1 (รวมเอกสารหน้างาน + เอกสารการผลิต)
   หมวด: ต้องกรอกต่อ (วันผลิตปัจจุบัน) · ส่งแล้ว (ปิดวัน รอผู้ทบทวนลงนาม) · ประวัติ (ลงนามครบ) */
let hTab = 'all', hMode = 'day', hPick = null, hQ = '', hPg = 0, hFrom = '', hTo = '';
let atJob = 'rv', atQ = '', atForm = '', atMode = 'day', atPick = null, atFrom = '', atTo = '', atPg = 0;   /* ออฟฟิศ: ตัวกรองหน้า ตรวจและติดตามเอกสาร / คลังเอกสาร */
function homeDocs(){
  const pd = prodDateOf(now());
  const dates = [...new Set([pd, ...docDates()])].sort().reverse();
  return dates.map(dt=>{
    const s = summarize(dt), rows = Object.values(getDoc(dt).rows).filter(hasData);
    const open = dt >= pd, signed = rows.length && rows.every(r=>r.reviewer);
    /* QC: ชั่วโมงที่ต้องตรวจ = ส่งตรวจแล้ว (_qcReq) หรือมีผล pHQC แล้ว */
    const need = rows.filter(r=>r._qcReq || (r.phqc!=null && r.phqc!=='')), wait = need.filter(r=>r.phqc==null || r.phqc==='');
    const qcLast = need.map(r=>r._qcAt||'').sort().pop() || '';
    /* ตีกลับ: หัวหน้ากะตีกลับแถวให้พนักงานแก้ (head.js: rows[h]._retSh) และพนักงานยังไม่ได้แก้ */
    const sig = r => Object.keys(r||{}).filter(k=>!k.startsWith('_') && k!=='reviewer').sort().map(k=>k+'='+r[k]).join('|');
    const ret = rows.filter(r=>r._retSh && sig(r)===r._retSh.sig).length;
    const retAny = rows.filter(r=>r._ret || r._retSh).length;   /* ออฟฟิศ: แถวที่ถูกตีกลับ (หัวหน้าแผนก→หัวหน้ากะ หรือ หัวหน้ากะ→พนักงาน) */
    const gd = getDoc(dt), qcRv = gd.qcRv || null, qcRet = gd.qcRet || null, adRv = gd.adRv || null, adRet = gd.adRet || null;
    const hsent = !!(store.headSent||{})[dt] && rows.length && !adFwdPend(dt).length;   /* หัวหน้างานตรวจครบและส่งให้สำนักงานแล้ว */
    return { dt, s, open, hsent, ret, retAny, qcRv, qcRet, adRv, adRet, tab: open ? 'todo' : signed ? 'hist' : 'sent', qcNeed:need.length, qcWait:wait.length, qcLast };
  });
}
function renderDash(){
  { const ad = myRole().id==='ad'; $('#adTrk').classList.toggle('hide', !ad); ['#hStats','#hAlert','#v-dash>.hpanel'].forEach(q=>document.querySelector(q).classList.toggle('hide', ad)); if (ad) return renderAdTrk(); }
  const pd = prodDateOf(now()), isQc = myRole().id==='qc', isAd = myRole().id==='ad';
  /* QC เห็นเฉพาะเอกสารที่มีชั่วโมงต้องตรวจ แบ่งเป็น ยังไม่ตรวจ / ตรวจเสร็จแล้ว */
  const all = isQc ? homeDocs().filter(x=>x.qcNeed) : homeDocs();
  const inTabOf = (x, t) => t==='all' || (t==='qcwait' ? !x.qcRv : t==='qcdone' ? !!x.qcRv : t==='ret' ? (isAd ? x.retAny>0 : x.ret>0) : t==='rv' ? (!x.open && !x.adRv && !x.retAny) : t==='done' ? !!x.adRv : t==='back' ? (!x.open && x.s.filled<24) : t==='sent' ? !x.open : x.tab===t);
  const cnt = t => all.filter(x=>inTabOf(x, t)).length;
  if (hTab==='hist') hTab = 'sent';
  if (isQc !== ['all','qcwait','qcdone'].includes(hTab) && hTab!=='all') hTab = 'all';
  const adTabs = adArch ? ['all','done'] : ['rv','ret'];   /* ออฟฟิศ: ตรวจและติดตาม = รอตรวจ/ตีกลับ · คลังเอกสาร = ทั้งหมด/ตรวจเสร็จแล้ว */
  if (isAd && !adTabs.includes(hTab)) hTab = adTabs[0];
  if (!isQc && !isAd && !['all','todo','sent','ret','back'].includes(hTab)) hTab = 'all';
  $('#hStats').style.gridTemplateColumns = isQc ? '' : isAd ? 'repeat(2,minmax(0,1fr))' : 'repeat(4,minmax(0,1fr))';
  const st = isQc ? [
    ['all','เอกสารที่ต้องตรวจ','<path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5"/>'],
    ['qcwait','ยังไม่ตรวจ','<path d="M10 3v6l-5 9a2 2 0 0 0 1.7 3h10.6a2 2 0 0 0 1.7-3l-5-9V3M9 3h6"/>'],
    ['qcdone','ตรวจเสร็จแล้ว','<path d="M20 6 9 17l-5-5"/>']] : [
    ['all','ทั้งหมด','<path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5"/>'],
    ...(isAd ? [['rv','รอตรวจ','<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'], ['done','ตรวจเสร็จแล้ว','<path d="M20 6 9 17l-5-5"/>']] : [
    ['todo','ยังไม่กรอก','<path d="M4 20h4L19 9l-4-4L4 16z"/>'],
    ['sent','ส่งแล้ว','<path d="M20 6 9 17l-5-5"/>']]),
    ['ret','เอกสารตีกลับ','<path d="M9 14 4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/>']];
  $('#hStats').innerHTML = (isAd ? st.filter(x=>adTabs.includes(x[0])) : st).map(([k,t,ic])=>`<button class="hstat ${hTab===k?'on':''}" data-ht="${k}"><span class="t"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">${ic}</svg>${t}</span><b>${cnt(k)}<span>ใบ</span></b></button>`).join('');
  /* แจ้งเตือนงานค้างวันก่อน: ขึ้นเฉพาะใบที่ยังไม่เคยกดดู/ปิด (จำใน store.backSeen) */
  const backList = isQc ? [] : all.filter(x=>!x.open && x.s.filled<24), seenB = store.backSeen || [], backNew = [];   /* ปิดแจ้งเตือนงานค้างไว้ก่อน (เดิม: backList.filter(x=>!seenB.includes(x.dt))) */
  const back = backList.length, qw = isQc ? all.reduce((a,x)=>a+x.qcWait,0) : 0;
  $('#hAlert').innerHTML = qw ? `<div class="halert"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 8v5M12 16.5v.5"/><circle cx="12" cy="12" r="9"/></svg>รอตรวจ pHQC ${qw} ชั่วโมง<div class="grow"></div><button class="btn primary" id="hQcGo">ไปตรวจ</button></div>` : backNew.length ? `<div class="hnote"><span class="hni"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 8v5M12 16.5v.5"/><circle cx="12" cy="12" r="9"/></svg></span>
      <div class="hnt"><b>มีเอกสารวันก่อนที่ยังกรอกไม่ครบ ${backList.length} ใบ</b><span>${backList.slice(0,3).map(x=>`<i>${fmtDate(x.dt)} · ${x.s.filled}/24 ชม.</i>`).join('')}${backList.length>3?`<i class="more">+${backList.length-3}</i>`:''}</span></div>
      <button class="btn primary" id="hBacklog">ดูรายการ</button><button class="hnx" id="hBackX" title="ปิดการแจ้งเตือน" aria-label="ปิด">✕</button></div>` : '';
  /* ตัวเลือกช่วงเวลา */
  const cust = hMode==='custom';
  $('#hPick').classList.toggle('hide', cust); $('#hRangeBox').classList.toggle('hide', !cust);
  $('#hFrom').value = hFrom; $('#hTo').value = hTo; $('#hFrom').max = hTo || ''; $('#hTo').min = hFrom || '';
  const keyOf = d => hMode==='day' || cust ? d : hMode==='month' ? d.slice(0,7) : d.slice(0,4);
  const inTab = all.filter(x=>inTabOf(x, hTab));
  const keys = [...new Set(inTab.map(x=>keyOf(x.dt)))];
  if (hPick===null) hPick = hMode==='day' && keys.includes(pd) ? pd : '';   /* รายวัน: เริ่มที่วันนี้ (เลือก "ทุกวัน" เองได้) */
  if (hPick && !keys.includes(hPick)) hPick = '';
  const lbl = k => hMode==='day' ? fmtDate(k)+(k===pd?' (วันนี้)':'') : hMode==='month' ? monLabel(k) : 'ปี '+k;
  $('#hPick').innerHTML = `<option value="">${{ day:'ทุกวัน', month:'ทุกเดือน', year:'ทุกปี' }[hMode]}</option>` + keys.map(k=>`<option value="${k}" ${k===hPick?'selected':''}>${lbl(k)}</option>`).join('');
  $('#hMode').querySelectorAll('button').forEach(b=>b.classList.toggle('on', b.dataset.hm===hMode));
  /* กรอง */
  const stName = x => isQc ? (x.qcRv ? 'ตรวจเสร็จแล้ว ตรวจสอบแล้ว' : 'ยังไม่ตรวจ รอตรวจ ตีกลับ') : ({ todo:'กำลังบันทึก ต้องกรอกต่อ', sent:'ส่งแล้ว รอลงนาม ปิดวันแล้ว', hist:'เสร็จสมบูรณ์ ประวัติ ลงนามครบ' })[x.tab];
  const q = hQ.trim().toLowerCase();
  const list = inTab.filter(x=>(cust ? (!hFrom || x.dt>=hFrom) && (!hTo || x.dt<=hTo) : (!hPick || keyOf(x.dt)===hPick))
    && (!q || [x.dt, fmtDate(x.dt), monLabel(x.dt.slice(0,7)), docCode(), 'WIP1', stName(x), x.s.warnHours?'เกินเกณฑ์':''].join(' ').toLowerCase().includes(q)));
  /* แบ่งหน้า แล้วจัดกลุ่มตามเดือน (รายปี: ตามปี) */
  const per = 10, pages = Math.max(1, Math.ceil(list.length/per)); if (hPg >= pages) hPg = pages-1;
  const rows = list.slice(hPg*per, hPg*per+per);
  const gk = d => hMode==='year' ? d.slice(0,4) : d.slice(0,7), groups = [];
  for (const x of rows){ const k = gk(x.dt); let g = groups.find(g=>g.k===k); if (!g) groups.push(g = { k, items:[] }); g.items.push(x); }
  const gcount = k => list.filter(x=>gk(x.dt)===k).length;
  const IC = { pen:'<path d="M4 20h4L19 9l-4-4L4 16z"/>', sign:'<path d="M3 17c3-1 4-6 6-6s1 6 4 6 3-3 5-3"/>', ok:'<path d="M20 6 9 17l-5-5"/>' };
  const ic = k => `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">${IC[k]}</svg>`;
  const stTxt = x => isQc ? (x.qcRv ? `<span class="hst done">ตรวจสอบแล้ว</span>` : x.qcRet ? `<span class="hst ret">ตีกลับ → ${esc(x.qcRet.toName)}</span>` : x.qcWait ? `<span class="hst todo">รอ pHQC ${x.qcWait} ชม.</span>` : `<span class="hst todo">รอตรวจสอบ</span>`)
    : isAd && x.adRv ? `<span class="hst done">ตรวจสอบแล้ว</span>` : isAd && x.adRet ? `<span class="hst ret">ตีกลับ → ${esc(x.adRet.toName)}</span>`
    : (isAd ? x.retAny : x.ret) ? `<span class="hst ret">ถูกตีกลับ ${isAd ? x.retAny : x.ret} ชม.</span>` : x.tab==='todo' ? `<span class="hst todo">กำลังบันทึก</span>` : x.tab==='sent' ? `<span class="hst sent">รอหัวหน้าตรวจ</span>` : `<span class="hst done">เสร็จสมบูรณ์</span>`;
  $('#hTable').innerHTML = `<thead><tr><th>วันที่</th><th>รหัส/ชื่อฟอร์ม</th><th>บันทึก</th><th>เกินเกณฑ์</th><th>สถานะ / ขั้น</th><th>${isQc?'ตรวจล่าสุด':'ส่งเมื่อ'}</th><th>เวลา</th><th style="text-align:right">เปิด</th></tr></thead><tbody>` +
    (rows.length ? rows.map(x=>{ const canE = canView('entry'), go = isQc || myRole().id==='op' ? x.dt : x.open && canE ? 'entry' : x.dt, act = isQc ? (x.qcRv ? 'ดู' : 'ตรวจ') : x.open && canE ? 'กรอก' : 'ดู';   /* ออฟฟิศไม่มีหน้ากรอก → ดูเอกสารอย่างเดียว */
      return `<tr class="hrow" data-hrow="${go}">
      <td>${fmtDate(x.dt)}</td>
      <td class="hwrap">${esc(docCode())}<small>WIP1 บันทึกการควบคุม Work in-process 1</small></td>
      <td>${x.s.filled}/24</td>
      <td>${x.s.warnHours || '–'}</td>
      <td>${stTxt(x)}</td>
      <td>${isQc ? (x.qcLast ? fmtDate(x.qcLast.slice(0,10)) : '–') : !x.open && x.s.last ? fmtDate(x.s.last.slice(0,10)) : '–'}</td>
      <td>${isQc ? (x.qcLast ? new Date(x.qcLast).toTimeString().slice(0,5) : '–') : !x.open && x.s.last ? x.s.last.slice(11,16) : '–'}</td>
      <td><div class="dact">${myRole().id==='op' ? `<button class="btn hico" data-hview="${x.dt}" title="ดูเอกสาร" aria-label="ดูเอกสาร"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="m9 5 7 7-7 7"/></svg></button>`
        : `<button class="btn hopen ${go==='entry'||go==='qc'?'primary':''}" data-hrowbtn>${act} →</button>`}</div></td>
    </tr>`; }).join('')
    : `<tr><td colspan="8" class="muted" style="padding:40px;text-align:center">ไม่พบเอกสาร</td></tr>`) + '</tbody>';
  $('#hPage').textContent = `หน้า ${hPg+1} / ${pages}`;
  $('#hPrev').disabled = hPg===0; $('#hNext').disabled = hPg>=pages-1;
}

