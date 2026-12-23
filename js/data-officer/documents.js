/* ===== ออฟฟิศ: หน้า ตรวจและติดตามเอกสาร / คลังเอกสาร (แบบเดียวกับตัวอย่างโรงแป้ง) ===== */
const adRetOn = x => !x.adRv && (x.retAny>0 || (!!x.adRet && x.adRet.to==='qc'));   /* ตีกลับแล้วยังไม่ได้คืนมา */
const adJobOf = (x, j) => j==='sent' ? (!x.open || x.hsent) : j==='rv' ? (x.hsent && !x.adRv && !adRetOn(x)) : j==='ret' ? adRetOn(x) : j==='done' ? !!x.adRv : true;
function adNav(){   /* หัวข้อกลุ่มเมนู + ป้ายจำนวนเอกสารรอตรวจ */
  const nav = $('.nav'); nav.querySelectorAll('.adgrp').forEach(n=>n.remove()); nav.querySelectorAll('.adbdg').forEach(n=>n.remove());
  if (!['sh','hd'].includes(myRole().id)) nav.querySelectorAll('.hv-grp').forEach(n=>n.remove());   /* สลับจากบัญชีหัวหน้า: ไม่ให้หัวข้อกลุ่มของ head.js ค้าง */
  /* ออฟฟิศ: งานตรวจ QC รวมอยู่ในหน้าตรวจและติดตามเอกสารแล้ว → ไม่โชว์ 2 เมนูของ QC */
  nav.querySelectorAll('a[data-go="qcreview"],a[data-go="qc"]').forEach(a=>a.classList.toggle('adhide', myRole().id==='ad'));
  if (myRole().id!=='ad') return;
  [['dash','งานตรวจ'],['sum','งานบันทึก'],['arch','เอกสาร'],['forms','ข้อมูลแผนก']].forEach(([g,t])=>{ const a = nav.querySelector(`a[data-go="${g}"]`); if (a){ const d = document.createElement('div'); d.className = 'grp adgrp'; d.textContent = t; a.before(d); } });
  const n = homeDocs().filter(x=>adJobOf(x, 'rv')).length + adQcDocs().filter(x=>x.st==='approved').length, a = nav.querySelector('a[data-go="dash"]');
  if (n && a) a.insertAdjacentHTML('beforeend', `<span class="hv-badge adbdg">${n}</span>`);
}
/* ===== ออฟฟิศ: คลังเอกสาร (แบบตัวอย่างโรงแป้ง) · แผนก › หมวดเอกสาร › แบบฟอร์ม › เดือน › ใบรายวัน · แสดงเฉพาะที่มีข้อมูล ===== */
/* คลังเอกสารโรงน้ำเชื่อม แบ่งตาม WIP (เรียงเลขน้อย → มาก · Stock Sac ท้ายสุด) · ตอนนี้มีแบบฟอร์มในระบบแค่ WIP1 */
const AR_GROUPS = () => ['WIP1','WIP2','WIP A4','WIP A5','WIP A6','WIP B4','WIP B5','WIP B6','WIP B7','WIP B8','Stock Sac'].map(n=>({ id:n.replace(/\s/g,'').toLowerCase(), name:n,
  forms: n==='WIP1' ? [{ id:'wip1', name:'WIP1', title:(wipForm().name || 'WIP1 บันทึกการควบคุม Work in-process 1'), form:'wip1' }] : [] }));
let arGroup = '', arFolder = '', arMonth = '', arQ = '', arOpenSet = null, arMode = 'day', arPick = '', arFrom = '', arTo = '', arView = 'folder', arPform = '';   /* arView: folder = เอกสารตามแบบฟอร์ม · print = ดูเอกสารเต็มหน้า/พิมพ์ */   /* arOpenSet = WIP ที่กางอยู่ (เริ่มต้นหุบทั้งหมด) */
const AR_IC = {
  doc:'<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 3h7l4 4v11a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z"/><path d="M15 3v4h4"/><path d="M4 7v12a3 3 0 0 0 3 3h9"/></svg>',
  cal:'<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="3.5" y="5" width="17" height="15" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/></svg>',
  file:'<svg width="26" height="30" viewBox="0 0 26 30" aria-hidden="true"><path d="M4 1.5h12l7.5 7.5v18A1.5 1.5 0 0 1 22 28.5H4A1.5 1.5 0 0 1 2.5 27V3A1.5 1.5 0 0 1 4 1.5z" fill="#fff" stroke="#A9B4A3"/><path d="M16 1.5V9h7.5" fill="#EEF1EA" stroke="#A9B4A3"/><rect x="6" y="14" width="14" height="2" rx="1" fill="#6D9A16"/><rect x="6" y="18.5" width="14" height="2" rx="1" fill="#C9D3C4"/><rect x="6" y="23" width="9" height="2" rx="1" fill="#C9D3C4"/></svg>',
  home:'<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="3" y="4" width="18" height="4" rx="1"/><path d="M5 8v11a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8"/><path d="M10 12h4"/></svg>',
  dl:'<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 3v12M7 10l5 5 5-5M4 21h16"/></svg>',
  chev:'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="m9 6 6 6-6 6"/></svg>',
};
const arDocs = f => f && f.form==='wip1' ? homeDocs() : [];
const arGroups = () => AR_GROUPS().map(g=>({ ...g, forms:g.forms.filter(f=>arDocs(f).length) })).filter(g=>g.forms.length);   /* เอาเฉพาะที่มีข้อมูล */
function arStatus(x){   /* ป้ายสถานะแบบเดียวกับหน้าตรวจและติดตามเอกสาร */
  const [c, t] = x.adRv ? ['done', getDoc(x.dt).adFwd ? 'ส่งหัวหน้าแผนกแล้ว' : 'ตรวจแล้ว'] : x.adRet ? ['ret', 'ตีกลับ → '+x.adRet.toName] : x.retAny ? ['ret', `ถูกตีกลับ ${x.retAny} ชม.`]
    : x.open && !x.hsent ? ['todo', 'กำลังบันทึก'] : !x.hsent ? ['wait', 'รอหัวหน้ากะส่ง'] : ['sent', 'รอออฟฟิศตรวจ'];
  return `<span class="hst ${c}">${esc(t)}</span>`;
}
const AR_SVG = (d, w=1.9, z=18) => `<svg width="${z}" height="${z}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
let arPg = 0;
/* แฟ้ม F-FR-19 บันทึกส่งมอบงานระหว่างกะ (22/12): ประวัติการส่งรับกะของพนักงาน · รายการ = handHistCard · เปิดใบ = f19Paper ดูอย่างเดียว */
const AR_HAND = { id:'f19', name:'ส่งรับกะ', code:'F-FR-19', title:'บันทึกส่งมอบงานระหว่างกะ' };
let arHandK = '';   /* ใบที่เปิดอยู่ 'วันผลิต|กะ' */
const arHands = w => { const H = hhSet(w); return Object.keys(H).filter(k=>H[k].at); };
function renderArHand(){
  const el = $('#adTrk'), H = hhSrc(), ks = arHands(hhWho);
  if (arHandK && !(H[arHandK] || {}).at) arHandK = '';
  if (!arHandK){
    const left = `${arBack()}<div><h2>${AR_HAND.title}</h2><small>${AR_HAND.code} · ${HH_WHO[hhWho]} · ทั้งหมด ${ks.length} ใบ · รับกะแล้ว ${ks.filter(k=>H[k].recvBy).length} ใบ</small></div><div class="grow"></div>
      <div class="seg asw" role="group" aria-label="เลือกดูของใคร">${Object.entries(HH_WHO).map(([w, t])=>`<button type="button" data-srwho="${w}" aria-pressed="${w===hhWho}" class="${w===hhWho ? 'on' : ''}">${t}</button>`).join('')}</div>`;
    el.innerHTML = `<div class="ar"><div class="ahd">${left}</div>${handHistCard()}</div>`; return; }
  const [d, sid] = arHandK.split('|'), sh = SHIFTS.find(x=>x.id===sid), ho = H[arHandK], f0 = ho.f19 || f19New(), keep = (a, t) => { const r = (a || []).filter(t); return r.length ? r : [{}]; };
  const f = { ...f0, p5:keep(f0.p5, r=>r.topic), did:keep(f0.did, r=>r.what), p1:keep(f0.p1, r=>r.t||r.cause||r.fix) }, t = iso => iso ? new Date(iso).toTimeString().slice(0,5)+' น.' : '–';
  el.innerHTML = `<div class="ar"><div class="ahd"><button type="button" class="dvback" data-arhback title="กลับ" aria-label="กลับ">${AR_SVG('<path d="M15 6l-6 6 6 6"/>', 2, 20)}</button><div><h2>${esc(sh.name)} · ${fmtDate(d)}</h2><small>${AR_HAND.code} · ${HH_WHO[hhWho]} · ${ho.recvBy ? `รับกะแล้วโดย ${esc(ho.recvBy)}` : 'รอกะถัดไปรับกะ'}${ho.late ? ` · ส่งย้อนหลัง${ho.lateWhy ? ' ('+esc(ho.lateWhy)+')' : ''}` : ''}</small></div></div>${f19Paper(f, ho, d, sh, t)}</div>`;
}
document.addEventListener('click', e=>{ if (!e.target.closest) return;
  const r = e.target.closest('#adTrk [data-arhand]'); if (r){ if (r.dataset.arwho) hhWho = r.dataset.arwho; arGroup = 'hand'; arHandK = r.dataset.arhand; renderArch(); return window.scrollTo(0, 0); }
  const w = e.target.closest('#adTrk [data-srwho]'); if (w){ if (w.dataset.srwho!==hhWho){ hhWho = w.dataset.srwho; hhF = 'all'; hhPick = ''; hhN = 7; } return renderArch(); }
  if (e.target.closest('#adTrk [data-arhback]')){ arHandK = ''; if (arQ) arGroup = ''; renderArch(); window.scrollTo(0, 0); } });
/* คลังเอกสาร (ดูตามแบบฟอร์ม): หน้าแรก = WIP ที่มีเอกสาร + ป้ายเล็กของ WIP ที่ยังไม่มีแบบฟอร์ม · กด WIP แล้วเห็นรายการเอกสารเลย */
function renderArch(){
  if (arView==='print') return renderArPrint();
  if (arGroup==='hand') return renderArHand();
  const el = $('#adTrk'), G = arGroups(), g0 = G.find(x=>x.id===arGroup), f = g0 && g0.forms.find(x=>x.id===arFolder), g = f ? g0 : null, q = arQ.trim().toLowerCase();
  if (!f){ arGroup = ''; arFolder = ''; }
  const recs = dt => [...new Set(Object.values(getDoc(dt).rows || {}).filter(hasData).map(r=>r.recorder).filter(Boolean))];
  const recTxt = dt => { const r = recs(dt); return r.length ? esc(r.slice(0,2).join(', ')) + (r.length>2 ? ` +${r.length-2}` : '') : '–'; };
  const search = `<label class="dsearch">${AR_SVG('<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>', 2)}<input id="arQ" type="search" placeholder="ค้นหาเอกสาร เช่น 2026/10/01 หรือ WIP1" value="${esc(arQ)}" aria-label="ค้นหาเอกสาร"></label>`;
  const handRow = x => { const h = hhSet(x.w)[x.k], sh = SHIFTS.find(y=>y.id===x.k.split('|')[1]); return `<tr class="hrow" data-arhand="${x.k}" data-arwho="${x.w}"><td>${fmtDate(x.dt)}</td><td class="hwrap">${AR_HAND.code}<small>${AR_HAND.title} · ${esc(sh.name)} · ${HH_WHO[x.w]}</small></td><td>${esc(h.by || '–')}</td><td><span class="hst ${h.recvBy ? 'done' : 'todo'}">${h.recvBy ? 'รับกะแล้ว' : 'รอรับกะ'}</span></td>
        <td class="arvw"><button type="button" class="btn hico" title="ดูเอกสาร" aria-label="ดูเอกสาร">${AR_SVG('<path d="m9 5 7 7-7 7"/>')}</button></td></tr>`; };
  /* ตารางเอกสาร: แบบเดียวกับหน้าตรวจและติดตามเอกสาร */
  const table = (list, none) => { const per = 10, pages = Math.max(1, Math.ceil(list.length/per)); if (arPg >= pages) arPg = pages-1;
    return `<div class="tbwrap"><table class="tb htb"><thead><tr><th>วันที่</th><th>รหัส/ชื่อฟอร์ม</th><th>ผู้ที่กรอก</th><th>สถานะ / ขั้น</th><th class="arvw">ดู</th></tr></thead><tbody>
      ${list.length ? list.slice(arPg*per, arPg*per+per).map(([fo, x])=>fo===AR_HAND ? handRow(x) : `<tr class="hrow" data-view="${x.dt}"><td>${fmtDate(x.dt)}</td><td class="hwrap">${esc(docCode())}<small>${esc(fo.title)}</small></td><td title="${esc(recs(x.dt).join(', '))}">${recTxt(x.dt)}</td><td>${arStatus(x)}</td>
        <td class="arvw"><button type="button" class="btn hico" data-view="${x.dt}" title="ดูเอกสาร" aria-label="ดูเอกสาร">${AR_SVG('<path d="m9 5 7 7-7 7"/>')}</button></td></tr>`).join('')
        : `<tr><td colspan="5" class="muted" style="padding:40px;text-align:center">${none}</td></tr>`}</tbody></table></div>
      <div class="hfoot"><span class="muted">หน้า ${arPg+1} / ${pages}</span><div class="grow"></div><button type="button" class="btn" data-arpg="-1" ${arPg?'':'disabled'}>ก่อนหน้า</button><button type="button" class="btn" data-arpg="1" ${arPg<pages-1?'':'disabled'}>ถัดไป</button></div>`; };
  let left = '', panel = '';
  if (q){   /* ค้นหาทั้งคลัง หรือเฉพาะแบบฟอร์มที่เปิดอยู่ */
    const files = (f ? [f] : G.flatMap(x=>x.forms)).flatMap(fo=>arDocs(fo).filter(x=>[`${fo.name}_${x.dt}`, fo.title, x.dt, fmtDate(x.dt), monLabel(x.dt.slice(0,7)), docCode()].join(' ').toLowerCase().includes(q)).map(x=>[fo, x]));
    if (!f) files.push(...['op','sh'].flatMap(w=>arHands(w).map(k=>({ k, w, dt:k.split('|')[0] }))).filter(x=>[AR_HAND.name, AR_HAND.code, AR_HAND.title, 'ประวัติการส่งรับกะ', SHIFTS.find(y=>y.id===x.k.split('|')[1]).name, HH_WHO[x.w], hhSet(x.w)[x.k].by, hhSet(x.w)[x.k].recvBy, x.dt, fmtDate(x.dt), monLabel(x.dt.slice(0,7))].join(' ').toLowerCase().includes(q)).map(x=>[AR_HAND, x]));
    files.sort((a, b)=>b[1].dt.localeCompare(a[1].dt) || (a[1].k && b[1].k ? b[1].k.localeCompare(a[1].k) : 0));
    left = `${f ? arBack() : ''}<div><h2>ผลการค้นหา</h2><small>พบ ${files.length} ใบ${f ? ' ใน '+esc(f.name) : ''}</small></div>`;
    panel = `<div class="htools">${search}</div>${table(files, 'ไม่พบเอกสาร · ลองค้นด้วยวันที่ เช่น 2026/10/01')}`;
  } else if (!f){   /* หน้าแรก */
    const ALL = AR_GROUPS().map(x=>({ ...x, fs:x.forms.filter(fo=>arDocs(fo).length) })), has = ALL.filter(x=>x.fs.length), non = ALL.filter(x=>!x.fs.length);
    const tile = x => { const d = x.fs.flatMap(arDocs);
      return `<button type="button" class="atile" data-arg="${x.id}" data-arf="${x.fs[0].id}"><span class="ai">${AR_SVG('<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>', 1.8, 24)}</span>
        <span class="an"><b>${esc(x.name)}</b><small>${x.fs.length>1 ? x.fs.length+' แบบฟอร์ม' : esc(docCode())+' · '+esc(x.fs[0].title)}</small></span>
        <span class="as"><small>เอกสารทั้งหมด</small><b>${d.length}</b></span><span class="as"><small>ตรวจแล้ว</small><b>${d.filter(y=>adJobOf(y, 'done')).length}</b></span>
        <span class="ag">${AR_SVG('<path d="m9 6 6 6-6 6"/>', 2.2, 20)}</span></button>`; };
    left = `<div><h2>แผนกโรงน้ำเชื่อม</h2><small>เลือกแฟ้มเพื่อดูเอกสาร</small></div>`;
    const hk = ['op','sh'].flatMap(w=>arHands(w).map(k=>hhSet(w)[k])), handTile = !hk.length ? '' : `<button type="button" class="atile" data-arg="hand" data-arf="${AR_HAND.id}"><span class="ai">${AR_SVG('<path d="M7 7h11l-3-3M17 17H6l3 3"/>', 1.8, 24)}</span>
        <span class="an"><b>ประวัติการส่งรับกะ</b><small>${AR_HAND.code} · ${AR_HAND.title} · พนักงานและหัวหน้างาน</small></span>
        <span class="as"><small>เอกสารทั้งหมด</small><b>${hk.length}</b></span><span class="as"><small>รับกะแล้ว</small><b>${hk.filter(h=>h.recvBy).length}</b></span>
        <span class="ag">${AR_SVG('<path d="m9 6 6 6-6 6"/>', 2.2, 20)}</span></button>`;
    panel = `<div class="htools">${search}</div><div class="abody">${has.length || handTile ? `<div class="atiles"><div class="atileh" aria-hidden="true"><span>แฟ้มเอกสาร</span><span class="as">เอกสารทั้งหมด</span><span class="as">ตรวจ / รับกะแล้ว</span><span class="ag"></span></div>${has.map(tile).join('')}${handTile}</div>` : '<p class="muted" style="margin:0;padding:24px 0;text-align:center">ยังไม่มีเอกสารในคลัง</p>'}
      ${non.length ? `<div class="anone"><small>ยังไม่มีแบบฟอร์มในระบบ</small><div>${non.map(x=>`<span>${esc(x.name)}</span>`).join('')}</div></div>` : ''}</div>`;
  } else {   /* รายการเอกสารของแบบฟอร์ม + รายวัน/รายเดือน/รายปี/กำหนดเอง */
    const all = arDocs(f), pd = prodDateOf(now()), cust = arMode==='custom', keyOf = d => arMode==='month' ? d.slice(0,7) : arMode==='year' ? d.slice(0,4) : d;
    const keys = cust ? [] : [...new Set(all.map(x=>keyOf(x.dt)))].sort().reverse(); if (arPick && !keys.includes(arPick)) arPick = '';
    const plbl = k => arMode==='month' ? monLabel(k) : arMode==='year' ? 'ปี '+k : fmtDate(k)+(k===pd?' (วันนี้)':'');
    const d = all.filter(x=>cust ? (!arFrom || x.dt>=arFrom) && (!arTo || x.dt<=arTo) : (!arPick || keyOf(x.dt)===arPick));
    left = `${arBack()}<div><h2>${esc(f.title)}</h2><small>${esc(docCode())} · ทั้งหมด ${all.length} ใบ · ตรวจแล้ว ${all.filter(x=>adJobOf(x, 'done')).length} ใบ</small></div>`;
    panel = `<div class="htools">${search}
        ${g.forms.length>1 ? `<select id="arForm" aria-label="เลือกแบบฟอร์ม">${g.forms.map(x=>`<option value="${x.id}" ${x.id===f.id?'selected':''}>${esc(x.title)}</option>`).join('')}</select>` : ''}
        <div class="seg">${[['day','รายวัน'],['month','รายเดือน'],['year','รายปี'],['custom','กำหนดเอง']].map(([k,t])=>`<button type="button" class="${k===arMode?'on':''}" data-armode="${k}">${t}</button>`).join('')}</div>
        ${cust ? `<div class="hrange"><input type="date" id="arFrom" value="${arFrom}" max="${arTo || pd}" aria-label="ตั้งแต่วันที่"><span>ถึง</span><input type="date" id="arTo" value="${arTo}" min="${arFrom}" max="${pd}" aria-label="ถึงวันที่"></div>`
          : `<select id="arPick" aria-label="เลือกช่วงเวลา"><option value="">${{ day:'ทุกวัน', month:'ทุกเดือน', year:'ทุกปี' }[arMode]}</option>${keys.map(k=>`<option value="${k}" ${k===arPick?'selected':''}>${plbl(k)}</option>`).join('')}</select>`}
        <button type="button" class="btn hreload" data-arrl title="โหลดข้อมูลล่าสุด" aria-label="โหลดข้อมูลล่าสุด">${AR_SVG('<path d="M20 11a8 8 0 0 0-14.9-3M4 4v4h4M4 13a8 8 0 0 0 14.9 3M20 20v-4h-4"/>', 2)}</button></div>
      ${table(d.map(x=>[f, x]), 'ไม่มีเอกสารในช่วงที่เลือก')}`;
  }
  el.innerHTML = `<div class="ar">${arHead(left)}<div class="card hpanel">${panel}</div></div>`;
}
const arBack = () => `<button type="button" class="dvback" data-arnav="root" title="กลับ" aria-label="กลับ">${AR_SVG('<path d="M15 6l-6 6 6 6"/>', 2, 20)}</button>`;
document.addEventListener('click', e=>{
  const t = e.target; if (!t.closest('#adTrk .ar')) return;
  const am = t.closest('[data-armode]'); if (am){ if (am.dataset.armode!==arMode){ arMode = am.dataset.armode; arPick = ''; arPg = 0; } return renderArch(); }
  const pg = t.closest('[data-arpg]'); if (pg){ arPg += +pg.dataset.arpg; return renderArch(); }
  if (t.closest('[data-arrl]')){ toast('โหลดข้อมูลล่าสุดแล้ว'); return renderArch(); }
  if (t.closest('[data-arnav]')){ arQ = ''; arGroup = ''; arFolder = ''; arPg = 0; return renderArch(); }
  const go = t.closest('[data-arf]'); if (!go) return;   /* เปิด WIP → เห็นรายการเอกสารเลย */
  hhF = 'all'; hhMode = 'day'; hhPick = hhFrom = hhTo = ''; hhN = 7; hhWho = 'op'; arHandK = '';
  arGroup = go.dataset.arg; arFolder = go.dataset.arf; arMode = 'day'; arPick = ''; arFrom = ''; arTo = ''; arQ = ''; arPg = 0; renderArch(); window.scrollTo(0, 0);
});
document.addEventListener('change', e=>{ const id = e.target.id; if (id==='arForm'){ arFolder = e.target.value; arPick = ''; arPg = 0; renderArch(); } else if (id==='arPick'){ arPick = e.target.value; arPg = 0; renderArch(); } else if (id==='arFrom' || id==='arTo'){ if (id==='arFrom') arFrom = e.target.value; else arTo = e.target.value; if (arFrom && arTo && arFrom > arTo) [arFrom, arTo] = [arTo, arFrom]; renderArch(); } });
document.addEventListener('input', e=>{ if (e.target.id!=='arQ') return; arQ = e.target.value; arPg = 0; const pos = e.target.selectionStart; renderArch(); const i = $('#arQ'); i.focus(); i.setSelectionRange(pos, pos); });

/* ===== คลังเอกสาร ส่วนที่ 2: ดูเอกสารเต็มหน้า เพื่อสั่งพิมพ์ ===== */
const arHead = left => `<div class="ahd">${left || ''}<div class="grow"></div><div class="seg asw" role="tablist" aria-label="รูปแบบการดู">
  <button type="button" role="tab" class="${arView==='folder'?'on':''}" aria-selected="${arView==='folder'}" data-arview="folder">${AR_SVG('<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>', 2, 17)}รายการเอกสาร</button>
  <button type="button" role="tab" class="${arView==='print'?'on':''}" aria-selected="${arView==='print'}" data-arview="print">${AR_SVG('<path d="M7 9V3h10v6"/><rect x="3" y="9" width="18" height="8" rx="2"/><path d="M7 14h10v7H7z"/>', 2, 17)}ดูเต็มหน้า / พิมพ์</button></div></div>`;
const arPForms = () => arGroups().flatMap(g=>g.forms);
let arPmode = 'day', arPanchor = '', arPfrom = '', arPto = '';   /* ส่วนพิมพ์: วันนี้/สัปดาห์/เดือน/ปี/กำหนดเอง */
const AR_WD = ['อาทิตย์','จันทร์','อังคาร','พุธ','พฤหัสบดี','ศุกร์','เสาร์'], AR_MS = ['ม.ค.','ก.พ.','มี.ค.','เม.ย.','พ.ค.','มิ.ย.','ก.ค.','ส.ค.','ก.ย.','ต.ค.','พ.ย.','ธ.ค.'];
const arD = s => new Date(s+'T00:00:00');
function arRange(){   /* ช่วงวันของโหมดที่เลือก [from, to] */
  const pd = prodDateOf(now()); if (!arPanchor) arPanchor = pd;
  const d = arD(arPanchor), y = d.getFullYear(), m = d.getMonth();
  if (arPmode==='week'){ const s = new Date(d); s.setDate(d.getDate() - ((d.getDay()+6)%7)); const e = new Date(s); e.setDate(s.getDate()+6); return [ymd(s), ymd(e)]; }
  if (arPmode==='month') return [ymd(new Date(y, m, 1)), ymd(new Date(y, m+1, 0))];
  if (arPmode==='year') return [`${y}-01-01`, `${y}-12-31`];
  if (arPmode==='custom') return [arPfrom, arPto];
  return [arPanchor, arPanchor];
}
function arRangeLabel(){
  const pd = prodDateOf(now()), [f, t] = arRange(), a = arD(arPanchor);
  if (arPmode==='week'){ const A = arD(f), B = arD(t); return `${A.getDate()}${A.getMonth()!==B.getMonth() ? ' '+AR_MS[A.getMonth()] : ''} – ${B.getDate()} ${AR_MS[B.getMonth()]} ${B.getFullYear()}`; }
  if (arPmode==='month') return monLabel(arPanchor.slice(0,7));
  if (arPmode==='year') return 'ปี '+a.getFullYear();
  return `${fmtDate(arPanchor)} · วัน${AR_WD[a.getDay()]}${arPanchor===pd ? ' (วันนี้)' : ''}`;
}
/* ตัวเลือกช่วงเวลา (ดรอปดาวน์): เฉพาะช่วงที่มีเอกสาร + ช่วงปัจจุบัน · ใหม่ → เก่า · ค่า = วันล่าสุดที่มีเอกสารในช่วงนั้น */
const arPerKey = dt => { if (arPmode==='year') return dt.slice(0,4); if (arPmode==='month') return dt.slice(0,7); if (arPmode==='week'){ const d = arD(dt); d.setDate(d.getDate() - ((d.getDay()+6)%7)); return ymd(d); } return dt; };
function arPeriods(){
  const F = arPForms(), f = F.find(x=>x.id===arPform) || F[0], pd = prodDateOf(now()), m = new Map(); if (!arPanchor) arPanchor = pd;
  arDocs(f).map(x=>x.dt).sort().reverse().forEach(dt=>{ const k = arPerKey(dt); if (m.has(k)) m.get(k).n++; else m.set(k, { k, dt, n:1 }); });
  [pd, arPanchor].forEach(dt=>{ const k = arPerKey(dt); if (!m.has(k)) m.set(k, { k, dt, n:0 }); });
  return [...m.values()].sort((a,b)=>b.k.localeCompare(a.k));
}
const arLabelOf = dt => { const o = arPanchor; arPanchor = dt; try { return arRangeLabel(); } finally { arPanchor = o; } };
function arStep(dir){ const P = arPeriods(), i = P.findIndex(x=>x.k===arPerKey(arPanchor)), n = P[i - dir]; if (n) arPanchor = n.dt; }   /* ปุ่มลูกศรคีย์บอร์ดตอนเต็มหน้าจอ: ซ้าย = เก่ากว่า */
function arPState(){
  const F = arPForms(), f = F.find(x=>x.id===arPform) || F[0]; if (!f) return {};
  arPform = f.id; const [from, to] = arRange();
  const d = arDocs(f).filter(x=>(!from || x.dt>=from) && (!to || x.dt<=to)).sort((p,q)=>p.dt.localeCompare(q.dt));   /* เรียงวันเก่า → ใหม่ ตามลำดับพิมพ์ */
  return { F, f, d, from, to };
}
const arPaper = date => `<div class="arpg wdoc">${xlTable(date)}<div class="arsum">${summaryText(date)}</div><div class="arsig"><div class="hd">หัวหน้าแผนก</div></div></div>`;   /* ท้ายใบ: ลงนามหัวหน้าแผนกอย่างเดียว */
function arFit(box){   /* ย่อเอกสารทุกใบให้พอดีความกว้าง (ไม่ขยายเกินขนาดจริง) */
  if (!box) return; const cs = getComputedStyle(box), w = box.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - 2;
  box.querySelectorAll('.arpg').forEach(pg=>{ pg.style.zoom = 1; const z = Math.min(1, w / pg.scrollWidth); pg.style.zoom = z > 0 ? z : 1; });
}
const arFitObs = new ResizeObserver(es=>es.forEach(e=>arFit(e.target)));
function arPTools(st, full){
  const sfx = full ? 'F' : '', pd = prodDateOf(now()), cust = arPmode==='custom';
  const dmy = v => v ? `<span>${v.slice(8,10)}/${v.slice(5,7)}/${v.slice(0,4)}</span>` : '<span class="ph">วว/ดด/ปปปป</span>';
  const per = { day:'วัน', week:'สัปดาห์', month:'เดือน', year:'ปี' }[arPmode];
  return `<div class="arpt">
    <label class="fsel">แบบฟอร์ม<select id="arPform${sfx}">${st.F.map(f=>`<option value="${f.id}" ${f.id===st.f.id?'selected':''}>${esc(docCode())} · ${esc(f.title)}</option>`).join('')}</select></label>
    <div class="psel"><span class="lb">ช่วงเวลา</span><div class="pw"><div class="sg">${[['day','วัน'],['week','สัปดาห์'],['month','เดือน'],['year','ปี'],['custom','กำหนดเอง']].map(([k,t])=>`<button type="button" class="${k===arPmode?'on':''}" data-arpmode="${k}">${t}</button>`).join('')}</div>
      ${cust ? `<div class="rg"><label class="dfx">${dmy(arPfrom)}<input type="date" id="arPfrom${sfx}" value="${arPfrom}" max="${arPto || pd}" aria-label="ตั้งแต่วันที่">CI_</label><span class="to">ถึง</span><label class="dfx">${dmy(arPto)}<input type="date" id="arPto${sfx}" value="${arPto}" min="${arPfrom}" max="${pd}" aria-label="ถึงวันที่">CI_</label></div>`
        : `<select class="pdd" id="arPday${sfx}" aria-label="เลือก${per}">${arPeriods().map(x=>`<option value="${x.dt}" ${x.k===arPerKey(arPanchor)?'selected':''}>${arLabelOf(x.dt)}${arPmode==='day' ? (x.n ? '' : ' · ไม่มีเอกสาร') : ` · ${x.n} ใบ`}</option>`).join('')}</select>`}</div></div></div>
  <div class="arpi"><span>พบ <b>${st.d.length}</b> ใบ</span><span>ตรวจแล้ว <b>${st.d.filter(x=>x.adRv).length}</b></span><span class="sp"></span>
    <div class="act">${full ? '' : `<button type="button" class="ab" data-arfull ${st.d.length?'':'disabled'}><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>เต็มหน้าจอ</button>`}
      <button type="button" class="ab pr" data-arprintall ${st.d.length?'':'disabled'} title="${inArtifact ? 'บันทึกทุกใบในช่วงนี้เป็นไฟล์ PDF แล้วสั่งพิมพ์' : 'เปิดหน้าต่างพิมพ์ ทุกใบในช่วงนี้'}"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 9V3h10v6"/><rect x="3" y="9" width="18" height="8" rx="2"/><path d="M7 14h10v7H7z"/></svg>พิมพ์ทั้งหมด (${st.d.length} ใบ)${inArtifact ? ' · PDF' : ''}</button>
      ${full ? `<button type="button" class="ab cl" data-arfullx aria-label="ปิดเต็มหน้าจอ">✕ ปิด</button>` : ''}</div></div>`.replace(/CI_/g, '<svg class=\"ci\" width=\"18\" height=\"18\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.9\" stroke-linecap=\"round\"><rect x=\"3.5\" y=\"5\" width=\"17\" height=\"15\" rx=\"2\"/><path d=\"M3.5 10h17M8 3v4M16 3v4\"/></svg>');
}
function arPages(st){
  if (!st.d.length) return `<div class="emp"><b>ไม่มีเอกสารในช่วงนี้</b>เลือกช่วงอื่นจากรายการด้านบน</div>`;
  return st.d.map(x=>`<section class="arpp"><div class="arph"><b>${fmtDate(x.dt)}</b><span class="sp"></span>
    <span class="grp"><button type="button" data-arpdf="${x.dt}">PDF</button><button type="button" data-xlsx="${x.dt}">Excel</button></span></div>${arPaper(x.dt)}</section>`).join('');
}
function renderArPrint(){
  const el = $('#adTrk'), st = arPState();
  if (!st.f){ el.innerHTML = `<div class="adtk ar flat">${arHead('<div><h2>ดูเต็มหน้า / พิมพ์</h2><small>เลือกแบบฟอร์มและช่วงเวลา แล้วสั่งพิมพ์ได้ทั้งชุด</small></div>')}<div class="emp"><b>ยังไม่มีเอกสารในคลัง</b></div></div>`; return; }
  el.innerHTML = `<div class="adtk ar flat">${arHead('<div><h2>ดูเต็มหน้า / พิมพ์</h2><small>เลือกแบบฟอร์มและช่วงเวลา แล้วสั่งพิมพ์ได้ทั้งชุด</small></div>')}<div class="bx arpv">${arPTools(st, false)}<div class="arbox" id="arBox">${arPages(st)}</div></div></div>`;
  const b = $('#arBox'); arFit(b); arFitObs.observe(b);
}
function arFullRender(){
  let o = $('#arFull'); if (!o){ o = document.createElement('div'); o.id = 'arFull'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-label', 'ดูเอกสารเต็มหน้าจอ'); document.body.appendChild(o); }
  const st = arPState(); if (!st.f) return;
  o.innerHTML = `<div class="adtk ar arfx"><div class="arstk">${arPTools(st, true)}</div><div class="arbox" id="arFullBox">${arPages(st)}</div></div>`;
  o.classList.remove('hide'); document.body.classList.add('arfull-on');
  const b = $('#arFullBox'); arFit(b); arFitObs.observe(b);
}
function arFullClose(){ const o = $('#arFull'); if (o){ o.classList.add('hide'); o.innerHTML = ''; } document.body.classList.remove('arfull-on'); if (arView==='print' && $('#arBox')) renderArPrint(); }
const arRe = () => $('#arFull:not(.hide)') ? arFullRender() : renderArPrint();
/* พิมพ์หลายใบ: ในเครื่อง = หน้าต่างพิมพ์ (1 ใบ/หน้า) · ใน artifact = ไฟล์ PDF หลายหน้า */
function printMany(dates){
  $('#print').innerHTML = dates.map((d,i)=>`<div class="${i<dates.length-1?'pbrk':''}">${xlTable(d)}<div class="sum">${summaryText(d)}</div><div class="sign"><div></div><div></div><div>หัวหน้าแผนก</div></div></div>`).join('');
  const t = document.title; document.title = `WIP1_${docCode()}_${dates[0]}${dates.length>1 ? '_ถึง_'+dates[dates.length-1] : ''}`;
  window.print(); setTimeout(()=>{ document.title = t; }, 800);
}
async function exportPdfMany(dates){
  if (!inArtifact) return printMany(dates);
  if (pdfBusy) return; pdfBusy = true;
  try {
    await loadJs('https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js');
    await loadJs('https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js');
    const pdf = new window.jspdf.jsPDF({ orientation:'landscape', unit:'mm', format:'a3' }), W = 420-16, H = 297-16;
    for (let i = 0; i < dates.length; i++){
      toast(`กำลังสร้าง PDF… ใบที่ ${i+1}/${dates.length}`);
      const host = document.createElement('div'); host.className = 'ar'; host.style.cssText = 'position:absolute;left:-100000px;top:0;background:#fff;padding:24px;display:inline-block';
      host.innerHTML = arPaper(dates[i]); host.querySelector('.arpg').style.boxShadow = 'none'; document.body.appendChild(host);
      try { const cv = await html2canvas(host, { scale:2, backgroundColor:'#fff', useCORS:true }); let w = W, h = cv.height * W / cv.width; if (h > H){ h = H; w = cv.width * H / cv.height; } if (i) pdf.addPage(); pdf.addImage(cv, 'JPEG', 8, 8, w, h, undefined, 'FAST'); }
      finally { host.remove(); }
    }
    await saveFile(`WIP1_${docCode()}_${dates[0]}${dates.length>1 ? '_ถึง_'+dates[dates.length-1] : ''}.pdf`, pdf.output('blob'));
  } catch (e){ toast('สร้าง PDF ไม่สำเร็จ'); }
  finally { pdfBusy = false; }
}
document.addEventListener('click', e=>{
  const t = e.target;
  const sw = t.closest('#adTrk [data-arview]'); if (sw){ arView = sw.dataset.arview; arQ = ''; return renderArch(); }
  if (!t.closest('#adTrk .arpv, #arFull')) return;
  if (t.closest('[data-arfull]')) return arFullRender();
  if (t.closest('[data-arfullx]')) return arFullClose();
  const ap = t.closest('[data-arpdf]'); if (ap) return exportPdfMany([ap.dataset.arpdf]);
  if (t.closest('[data-arprintall]')){ const st = arPState(); if (st.d && st.d.length) exportPdfMany(st.d.map(x=>x.dt)); return; }
  const md = t.closest('[data-arpmode]'); if (md){ const k = md.dataset.arpmode; if (k==='custom' && arPmode!=='custom'){ const [f, to] = arRange(); arPfrom = f; arPto = to; } arPmode = k; return arRe(); }
});
document.addEventListener('change', e=>{
  const id = (e.target.id||'').replace(/F$/,''); if (!/^arP(form|from|to|day)$/.test(id)) return;
  if (id==='arPform') arPform = e.target.value; else if (id==='arPday'){ if (e.target.value) arPanchor = e.target.value; } else { if (id==='arPfrom') arPfrom = e.target.value; else arPto = e.target.value; if (arPfrom && arPto && arPfrom > arPto) [arPfrom, arPto] = [arPto, arPfrom]; }
  arRe();
});
document.addEventListener('keydown', e=>{
  if (!$('#arFull:not(.hide)')) return;
  if (e.key==='Escape') return arFullClose();
  if ((e.key==='ArrowLeft' || e.key==='ArrowRight') && arPmode!=='custom' && !/^(SELECT|INPUT)$/.test(e.target.tagName)){ arStep(e.key==='ArrowLeft' ? -1 : 1); arFullRender(); }
});

/* เอกสาร QC (อ่านจาก store.qc.sub ของ qc.js) · 22/12 ตามงานเพื่อน: เส้นทางเหลือ QC → หัวหน้าแผนก QC · ออฟฟิศไม่มีขั้นอนุมัติแล้ว ดูสถานะ/เปิดดูได้
   sent = รอหัวหน้าแผนก QC อนุมัติ · returned = ตีกลับให้ QC · final = อนุมัติครบแล้ว (approved/checked ของใบเก่า qc.js ย้ายเป็น sent ให้เอง) */
const QC_FORM = { code:'F-QC-02.1', name:'รายงานการควบคุมคุณภาพระหว่างกระบวนการผลิต โรงผลิตน้ำเชื่อม 2 (1)' };
function adQcDocs(){ const sb = (store.qc && store.qc.sub) || {};
  return Object.keys(sb).map(d=>({ dt:d, ...sb[d] })).filter(x=>['sent','approved','checked','returned','final'].includes(x.st)); }
const adQcJob = (x, j) => j==='sent' ? true : j==='rv' ? false : j==='done' ? x.st==='final' : j==='ret' ? x.st==='returned' && !x.recall : true;
/* เปิดเอกสาร QC ของวันนั้น: ใช้ปุ่มเปิดของหน้า QC เอง (ไม่ต้องแก้ qc.js) */
function adQcOpen(d){ const host = $('#v-qcreview'); if (!host) return setView('qc'); const b = document.createElement('button'); b.dataset.rqopen = d; host.appendChild(b); b.click(); b.remove(); }
/* จำนวนช่องที่ไม่ผ่าน Spec. ของแต่ละวัน: ใช้ตัวนับของ qc.js โดยตรง (23/12 · เดิมอ่านจากตารางหน้า QC แล้วได้ 0 ตลอด) */
function adQcBad(){ const m = {}, f = window.QC_EXT && window.QC_EXT.badCount; if (f) try { adQcDocs().forEach(x=>{ m[x.dt] = f(x.dt); }); } catch(e){ console.error('adQcBad', e); } return m; }
document.addEventListener('click', e=>{ const r = e.target.closest('#adTrk [data-qcopen]'); if (r) return adQcOpen(r.dataset.qcopen); if (e.target.closest('#qcBackAd button')) setView('dash'); });
/* ออฟฟิศกดตรวจรับ/ตีกลับเอกสาร QC เสร็จ → กลับมาที่รายการเอง (ไม่ค้างไปโชว์ใบของวันอื่น) */
document.addEventListener('click', e=>{ if (!e.target.closest('#v-qc [data-qsact]') || myRole().id!=='ad') return; const b4 = JSON.stringify((store.qc || {}).sub);
  setTimeout(()=>{ if (view==='qc' && myRole().id==='ad' && JSON.stringify((store.qc || {}).sub)!==b4) setView('dash'); }, 0); }, true);
