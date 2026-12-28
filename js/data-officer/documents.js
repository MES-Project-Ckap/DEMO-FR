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
  const n = homeDocs().filter(x=>adJobOf(x, 'rv')).length + adQcDocs().filter(x=>x.st==='approved').length + hcTodo(), a = nav.querySelector('a[data-go="dash"]');
  if (n && a) a.insertAdjacentHTML('beforeend', `<span class="hv-badge adbdg">${n}</span>`);
  acqBadge();   /* ป้ายจำนวนคำขอที่เมนูจัดการบัญชีผู้ใช้ (ถูกล้างไปพร้อมป้ายอื่นด้านบน) */
}
/* ===== ออฟฟิศ: คลังเอกสาร (แบบตัวอย่างโรงแป้ง) · แผนก › หมวดเอกสาร › แบบฟอร์ม › เดือน › ใบรายวัน · แสดงเฉพาะที่มีข้อมูล ===== */
/* คลังเอกสารโรงน้ำเชื่อม แบ่งตาม WIP (เรียงเลขน้อย → มาก · Stock Sac ท้ายสุด) · ตอนนี้มีแบบฟอร์มในระบบแค่ WIP1 */
const AR_GROUPS = () => ['WIP1','WIP2','WIP A4','WIP A5','WIP A6','WIP B4','WIP B5','WIP B6','WIP B7','WIP B8','Stock Sac'].map(n=>({ id:n.replace(/\s/g,'').toLowerCase(), name:n,
  forms: n==='WIP1' ? [{ id:'wip1', name:'WIP1', title:(wipForm().name || 'WIP1 บันทึกการควบคุม Work in-process 1'), form:'wip1' }] : [] }));
let arGroup = '', arFolder = '', arMonth = '', arQ = '', arOpenSet = null, arPick = '', arView = 'folder', arPform = '';   /* arView: folder = เอกสารตามแบบฟอร์ม · print = ดูเอกสารเต็มหน้า/พิมพ์ */   /* arOpenSet = WIP ที่กางอยู่ (เริ่มต้นหุบทั้งหมด) */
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
  const [c, t] = x.adRv ? ['done', getDoc(x.dt).adFwd ? 'ส่งหัวหน้าแผนกแล้ว' : 'ตรวจแล้ว'] : x.adRet ? ['ret', 'ตีกลับ → '+x.adRet.toName] : x.retAny ? ['ret', 'ถูกตีกลับ']
    : x.open && !x.hsent ? ['todo', 'กำลังบันทึก'] : !x.hsent ? ['wait', 'รอหัวหน้ากะส่ง'] : ['sent', 'รอพนักงานสำนักงานตรวจ'];
  return `<span class="hst ${c}">${esc(t)}</span>`;
}
const AR_SVG = (d, w=1.9, z=18) => `<svg width="${z}" height="${z}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
let arPg = 0;
/* แฟ้ม F-FR-19 บันทึกส่งมอบงานระหว่างกะ (22/12): ประวัติการส่งรับกะของพนักงาน · รายการ = handHistCard · เปิดใบ = f19Paper ดูอย่างเดียว */
const AR_HAND = { id:'f19', name:'ส่งรับกะ', code:'F-FR-19', title:'บันทึกส่งมอบงานระหว่างกะ' };
let arHandK = '';   /* ใบที่เปิดอยู่ 'วันผลิต|กะ' */
let arHandTab = '';   /* แท็บในแฟ้ม F-FR-19: '' = ประวัติกะ | 'ask' = ตามส่งกะของหัวหน้างาน (27/12 ผู้ใช้สั่ง) */
const arHands = w => { const H = hhSet(w); return Object.keys(H).filter(k=>H[k].at); };
function renderArHand(){
  const el = $('#adTrk'), H = hhSrc(), ks = arHands(hhWho);
  if (arHandK && !(H[arHandK] || {}).at) arHandK = '';
  if (!arHandK){
    if (arHandTab==='ask' && adHandOpen(el)) return;   /* เปิดดูกะที่ตามอยู่ */
    const nAsk = hcItems().filter(x=>x.st==='miss').length, tab = (v, t, n) => `<button type="button" role="tab" data-artab="${v}" aria-selected="${arHandTab===v}" class="${arHandTab===v ? 'on' : ''}">${t}${n ? `<i class="hcn">${n}</i>` : ''}</button>`;
    const tabs = `<div><div class="hhtabs" role="tablist">${tab('ask', 'ตามส่งกะ', nAsk)}${tab('', 'ประวัติกะ')}</div></div>`;
    if (arHandTab==='ask'){ el.innerHTML = `<div class="ar"><div class="ahd">${arBack()}<div><h2>${AR_HAND.title}</h2><small>${AR_HAND.code} · ${HH_WHO.sh}</small></div></div>${tabs}${hcAskCard()}</div>`; return; }
    const left = `${arBack()}<div><h2>${AR_HAND.title}</h2><small>${AR_HAND.code} · ${HH_WHO[hhWho]} · ทั้งหมด ${ks.length} ใบ · รับกะแล้ว ${ks.filter(k=>H[k].recvBy).length} ใบ</small></div><div class="grow"></div>
      <div class="seg asw" role="group" aria-label="เลือกดูของใคร">${Object.entries(HH_WHO).map(([w, t])=>`<button type="button" data-srwho="${w}" aria-pressed="${w===hhWho}" class="${w===hhWho ? 'on' : ''}">${t}</button>`).join('')}</div>`;
    el.innerHTML = `<div class="ar"><div class="ahd">${left}</div>${tabs}${handHistCard()}</div>`; return; }
  el.innerHTML = `<div class="ar">${handRO(H, arHandK, 'data-arhback')}</div>`;   /* handover.js */
}
document.addEventListener('click', e=>{ if (!e.target.closest) return;
  const r = e.target.closest('#adTrk [data-arhand]'); if (r){ if (r.dataset.arwho) hhWho = r.dataset.arwho; arGroup = 'hand'; arHandK = r.dataset.arhand; renderArch(); return window.scrollTo(0, 0); }
  const tb = e.target.closest('#adTrk [data-artab]'); if (tb){ arHandTab = tb.dataset.artab; hcDoc = ''; hcRet = false; renderArch(); return window.scrollTo(0, 0); }
  const w = e.target.closest('#adTrk [data-srwho]'); if (w){ if (w.dataset.srwho!==hhWho){ hhWho = w.dataset.srwho; hhF = 'all'; hhPick = ''; hhN = 7; } return renderArch(); }
  if (e.target.closest('#adTrk [data-arhback]')){ arHandK = ''; if (arQ) arGroup = ''; renderArch(); window.scrollTo(0, 0); } });
/* คลังเอกสาร (ดูตามแบบฟอร์ม): หน้าแรก = WIP ที่มีเอกสาร + ป้ายเล็กของ WIP ที่ยังไม่มีแบบฟอร์ม · กด WIP แล้วเห็นรายการเอกสารเลย */
function renderArch(){
  if (arView==='print') return renderArPrint();
  if (arGroup==='hand') return renderArHand();
  const el = $('#adTrk'), G = arGroups(), g0 = G.find(x=>x.id===arGroup), f = g0 && g0.forms.find(x=>x.id===arFolder), g = f ? g0 : null, q = arQ.trim().toLowerCase();
  if (!f){ arGroup = ''; arFolder = ''; }
  const recs = dt => [...new Set(Object.values(getDoc(dt).rows || {}).filter(hasData).map(r=>r.recorder).filter(Boolean))];
  const search = `<label class="dsearch">${AR_SVG('<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>', 2)}<input id="arQ" type="search" placeholder="ค้นหาวันที่ ชื่อฟอร์ม หรือรหัสฟอร์ม" value="${esc(arQ)}" aria-label="ค้นหาเอกสาร"></label>`;
  const sentAt = a => { const d = a ? new Date(a) : null; return d && !isNaN(d) ? [fmtDate(ymd(d)), d.toTimeString().slice(0,5)] : ['–', '–']; };
  const handRow = x => { const h = hhSet(x.w)[x.k], sh = SH_ALL.find(y=>y.id===x.k.split('|')[1]); return `<tr class="hrow" data-arhand="${x.k}" data-arwho="${x.w}"><td>${fmtDate(x.dt)}</td><td class="hwrap">${AR_HAND.code}<small>${AR_HAND.title} · ${esc(sh.name)} · ${HH_WHO[x.w]}</small></td><td>–</td><td>–</td><td><span class="hst ${h.recvBy ? 'done' : 'todo'}">${hcTx(h, x.w)}</span></td><td title="ส่งโดย ${esc(h.by || '–')}">${sentAt(h.at)[0]}</td><td>${sentAt(h.at)[1]}</td>
        <td class="arvw"><div class="dact"><button type="button" class="btn hico" title="ดูเอกสาร" aria-label="ดูเอกสาร">${AR_SVG('<path d="m9 5 7 7-7 7"/>')}</button></div></td></tr>`; };
  /* ตารางเอกสาร: แบบเดียวกับหน้าตรวจและติดตามเอกสาร */
  const table = (list, none) => { const per = 10, pages = Math.max(1, Math.ceil(list.length/per)); if (arPg >= pages) arPg = pages-1;
    return `<div class="tbwrap"><table class="tb htb"><thead><tr><th>วันที่</th><th>รหัส/ชื่อฟอร์ม</th><th>บันทึก</th><th>เกินเกณฑ์</th><th>สถานะ / ขั้น</th><th>ส่งเมื่อ</th><th>เวลา</th><th style="text-align:right">เปิด</th></tr></thead><tbody>
      ${list.length ? list.slice(arPg*per, arPg*per+per).map(([fo, x])=>fo===AR_HAND ? handRow(x) : `<tr class="hrow" data-view="${x.dt}"><td>${fmtDate(x.dt)}</td><td class="hwrap">${esc(docCode())}<small>${esc(fo.title)}</small></td><td title="ผู้ที่กรอก ${esc(recs(x.dt).join(', ') || '–')}">${x.s.filled}/24</td><td>${x.s.warnHours || '–'}</td><td>${arStatus(x)}</td><td>${sentAt(!x.open && x.s.last)[0]}</td><td>${sentAt(!x.open && x.s.last)[1]}</td>
        <td class="arvw"><div class="dact"><button type="button" class="btn hico" data-view="${x.dt}" title="ดูเอกสาร" aria-label="ดูเอกสาร">${AR_SVG('<path d="m9 5 7 7-7 7"/>')}</button></div></td></tr>`).join('')
        : `<tr><td colspan="8" class="muted" style="padding:40px;text-align:center">${none}</td></tr>`}</tbody></table></div>
      <div class="hfoot"><span class="muted">หน้า ${arPg+1} / ${pages}</span><div class="grow"></div><button type="button" class="btn" data-arpg="-1" ${arPg?'':'disabled'}>ก่อนหน้า</button><button type="button" class="btn" data-arpg="1" ${arPg<pages-1?'':'disabled'}>ถัดไป</button></div>`; };
  let left = '', panel = '';
  const tools = f ? '' : search + clrBtn('ar', arQ, '');   /* หน้าแรกและผลค้นหาทั้งคลัง: ช่องค้นหาอยู่แถวเดียวกับปุ่มสลับ (24/12) */
  if (q){   /* ค้นหาทั้งคลัง หรือเฉพาะแบบฟอร์มที่เปิดอยู่ */
    const files = (f ? [f] : G.flatMap(x=>x.forms)).flatMap(fo=>arDocs(fo).filter(x=>qHit(q, x.dt, [`${fo.name}_${x.dt}`, fo.title, docCode()])).map(x=>[fo, x]));
    if (!f) files.push(...['op','sh'].flatMap(w=>arHands(w).map(k=>({ k, w, dt:k.split('|')[0] }))).filter(x=>qHit(q, x.dt, [AR_HAND.name, AR_HAND.code, AR_HAND.title, 'ประวัติกะ', SH_ALL.find(y=>y.id===x.k.split('|')[1]).name, HH_WHO[x.w], hhSet(x.w)[x.k].by, hhSet(x.w)[x.k].recvBy])).map(x=>[AR_HAND, x]));
    files.sort((a, b)=>b[1].dt.localeCompare(a[1].dt) || (a[1].k && b[1].k ? b[1].k.localeCompare(a[1].k) : 0));
    left = `${f ? arBack() : ''}<div><h2>ผลการค้นหา</h2><small>พบ ${files.length} ใบ${f ? ' ใน '+esc(f.name) : ''}</small></div>`;
    panel = `${f ? `<div class="htools">${search}${clrBtn('ar', arQ, '')}</div>` : ''}${table(files, 'ไม่พบเอกสาร · ลองค้นด้วยวันที่ เช่น 2026/10/01')}`;
  } else if (!f){   /* หน้าแรก */
    const ALL = AR_GROUPS().map(x=>({ ...x, fs:x.forms.filter(fo=>arDocs(fo).length) })), has = ALL.filter(x=>x.fs.length), non = ALL.filter(x=>!x.fs.length);
    const tile = x => { const d = x.fs.flatMap(arDocs);
      return `<button type="button" class="atile" data-arg="${x.id}" data-arf="${x.fs[0].id}"><span class="ai">${AR_SVG('<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>', 1.8, 24)}</span>
        <span class="an"><b>${esc(x.name)}</b><small>${x.fs.length>1 ? x.fs.length+' แบบฟอร์ม' : esc(docCode())+' · '+esc(x.fs[0].title)}</small></span>
        <span class="as"><small>เอกสารทั้งหมด</small><b>${d.length}</b></span><span class="as"><small>ตรวจแล้ว</small><b>${d.filter(y=>adJobOf(y, 'done')).length}</b></span>
        <span class="ag">${AR_SVG('<path d="m9 6 6 6-6 6"/>', 2.2, 20)}</span></button>`; };
    left = `<div><h2>แผนกโรงน้ำเชื่อม</h2><small>เลือกแฟ้มเพื่อดูเอกสาร</small></div>`;
    const hk = ['op','sh'].flatMap(w=>arHands(w).map(k=>hhSet(w)[k])), handTile = !hk.length ? '' : `<button type="button" class="atile" data-arg="hand" data-arf="${AR_HAND.id}"><span class="ai">${AR_SVG('<path d="M7 7h11l-3-3M17 17H6l3 3"/>', 1.8, 24)}</span>
        <span class="an"><b>ประวัติกะ</b><small>${AR_HAND.code} · ${AR_HAND.title} · พนักงานและหัวหน้างาน</small></span>
        <span class="as"><small>เอกสารทั้งหมด</small><b>${hk.length}</b></span><span class="as"><small>รับกะแล้ว</small><b>${hk.filter(h=>h.recvBy).length}</b></span>
        <span class="ag">${AR_SVG('<path d="m9 6 6 6-6 6"/>', 2.2, 20)}</span></button>`;
    panel = `<div class="abody">${has.length || handTile ? `<div class="atiles"><div class="atileh" aria-hidden="true"><span>แฟ้มเอกสาร</span><span class="as">เอกสารทั้งหมด</span><span class="as">ตรวจ / รับกะแล้ว</span><span class="ag"></span></div>${has.map(tile).join('')}${handTile}</div>` : '<p class="muted" style="margin:0;padding:24px 0;text-align:center">ยังไม่มีเอกสารในคลัง</p>'}
      ${non.length ? `<div class="anone"><small>ยังไม่มีแบบฟอร์มในระบบ</small><div>${non.map(x=>`<span>${esc(x.name)}</span>`).join('')}</div></div>` : ''}</div>`;
  } else {   /* รายการเอกสารของแบบฟอร์ม + ช่องวันที่ (รายวัน/รายเดือน/กำหนดเอง) */
    const all = arDocs(f), pd = prodDateOf(now()), d = all.filter(x=>pickHit(x.dt, arPick));
    left = `${arBack()}<div><h2>${esc(f.title)}</h2><small>${esc(docCode())} · ทั้งหมด ${all.length} ใบ · ตรวจแล้ว ${all.filter(x=>adJobOf(x, 'done')).length} ใบ</small></div>`;
    panel = `<div class="htools">${search}
        ${g.forms.length>1 ? `<select id="arForm" aria-label="เลือกแบบฟอร์ม">${g.forms.map(x=>`<option value="${x.id}" ${x.id===f.id?'selected':''}>${esc(x.title)}</option>`).join('')}</select>` : ''}
        ${clrBtn('ar', arQ, arPick)}${dayBox('arPick', arPick, all.map(x=>x.dt), pd)}</div>
      ${table(d.map(x=>[f, x]), 'ไม่มีเอกสารในช่วงที่เลือก')}`;
  }
  el.innerHTML = `<div class="ar">${arHead(left, tools)}<div class="card hpanel">${panel}</div></div>`;
}
const arBack = () => `<button type="button" class="dvback" data-arnav="root" title="กลับ" aria-label="กลับ">${AR_SVG('<path d="M15 6l-6 6 6 6"/>', 2, 20)}</button>`;
document.addEventListener('click', e=>{
  const t = e.target; if (!t.closest('#adTrk .ar')) return;
  const pg = t.closest('[data-arpg]'); if (pg){ arPg += +pg.dataset.arpg; return renderArch(); }
  if (t.closest('[data-arnav]')){ arQ = ''; arGroup = ''; arFolder = ''; arPg = 0; return renderArch(); }
  const go = t.closest('[data-arf]'); if (!go) return;   /* เปิด WIP → เห็นรายการเอกสารเลย */
  hhF = 'all'; hhPick = ''; hhN = 7; hhWho = 'op'; arHandK = ''; arHandTab = '';
  arGroup = go.dataset.arg; arFolder = go.dataset.arf; arPick = ''; arQ = ''; arPg = 0; renderArch(); window.scrollTo(0, 0);
});
document.addEventListener('change', e=>{ const id = e.target.id; if (id==='arForm'){ arFolder = e.target.value; arPick = ''; arPg = 0; renderArch(); } else if (id==='arPick'){ arPick = e.target.value; arPg = 0; renderArch(); } });
DPX.ar = () => { arQ = ''; arPick = ''; arPg = 0; renderArch(); };
document.addEventListener('input', e=>{ if (e.target.id!=='arQ') return; arQ = e.target.value; arPg = 0; const pos = e.target.selectionStart; renderArch(); const i = $('#arQ'); i.focus(); i.setSelectionRange(pos, pos); });

/* ===== คลังเอกสาร ส่วนที่ 2: ดูเอกสารเต็มหน้า เพื่อสั่งพิมพ์ ===== */
const arHead = (left, tools = '') => `<div class="ahd arhd">${left || ''}<div class="grow"></div>${tools}<div class="seg asw" role="tablist" aria-label="รูปแบบการดู">
  <button type="button" role="tab" class="${arView==='folder'?'on':''}" aria-selected="${arView==='folder'}" data-arview="folder">${AR_SVG('<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>', 2, 17)}รายการเอกสาร</button>
  <button type="button" role="tab" class="${arView==='print'?'on':''}" aria-selected="${arView==='print'}" data-arview="print">${AR_SVG('<path d="M7 9V3h10v6"/><rect x="3" y="9" width="18" height="8" rx="2"/><path d="M7 14h10v7H7z"/>', 2, 17)}ดูเต็มหน้า / พิมพ์</button></div></div>`;
const arPForms = () => arGroups().flatMap(g=>g.forms);
let arPpick = null, arPq = '';   /* ส่วนพิมพ์ (24/12): วันที่จากปฏิทินชุดเดียวกับหน้าอื่น (ค่าแบบ dayBox · null = ยังไม่เคยเปิด → วันนี้) + คำค้นหา */
function arStep(dir){   /* ปุ่มลูกศรคีย์บอร์ดตอนเต็มหน้าจอ: ซ้าย = เก่ากว่า · ไปวัน/เดือนถัดไปที่มีเอกสาร */
  if (!arPpick || dpkRng(arPpick)) return; const st = arPState(), K = [...new Set(st.all.map(x=>x.dt.slice(0, arPpick.length)))].sort();
  const n = dir < 0 ? K.filter(k=>k < arPpick).pop() : K.find(k=>k > arPpick); if (n) arPpick = n;
}
function arPState(){
  const F = arPForms(), f = F.find(x=>x.id===arPform) || F[0]; if (!f) return {};
  if (arPpick===null) arPpick = prodDateOf(now()); arPform = f.id; const all = arDocs(f);
  const d = all.filter(x=>pickHit(x.dt, arPpick, arPq.trim()) && qHit(arPq, x.dt, [f.title, f.name, docCode()])).sort((p,q)=>p.dt.localeCompare(q.dt));   /* เรียงวันเก่า → ใหม่ ตามลำดับพิมพ์ */
  return { F, f, all, d };
}
const arPaper = date => `<div class="arpg">${rpHtml(date)}</div>`;   /* ฟอร์มรายงาน WIP 1 (js/paper/report.js) */
function arFit(box){   /* ย่อเอกสารทุกใบให้พอดีความกว้าง (ไม่ขยายเกินขนาดจริง) */
  if (!box) return; const cs = getComputedStyle(box), w = box.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - 2;
  box.querySelectorAll('.arpg').forEach(pg=>{ pg.style.zoom = 1; const z = Math.min(1, w / pg.scrollWidth); pg.style.zoom = z > 0 ? z : 1; });
}
const arFitObs = new ResizeObserver(es=>es.forEach(e=>arFit(e.target)));
function arPTools(st, full){
  const sfx = full ? 'F' : '', pd = prodDateOf(now());
  return `<div class="htools">
    <label class="dsearch">${AR_SVG('<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>', 2)}<input id="arPq${sfx}" type="search" placeholder="ค้นหาวันที่ ชื่อฟอร์ม หรือรหัสฟอร์ม" value="${esc(arPq)}" aria-label="ค้นหาเอกสาร"></label>
    <select id="arPform${sfx}" class="arpfs" title="${esc(st.f.title)}" aria-label="เลือกแบบฟอร์ม">${st.F.map(f=>`<option value="${f.id}" ${f.id===st.f.id?'selected':''}>${esc(f.name)}</option>`).join('')}</select>
    ${clrBtn('arp', arPq, arPpick, pd)}${dayBox('arPpick'+sfx, arPpick, st.all.map(x=>x.dt), pd)}</div>
  <div class="arpi"><span>พบ <b>${st.d.length}</b> ใบ</span><span>ตรวจแล้ว <b>${st.d.filter(x=>x.adRv).length}</b></span><span class="sp"></span>
    <div class="act">${full ? '' : `<button type="button" class="ab" data-arfull ${st.d.length?'':'disabled'}><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>เต็มหน้าจอ</button>`}
      <button type="button" class="ab pr" data-arprintall ${st.d.length?'':'disabled'} title="${inArtifact ? 'บันทึกทุกใบในช่วงนี้เป็นไฟล์ PDF แล้วสั่งพิมพ์' : 'เปิดหน้าต่างพิมพ์ ทุกใบในช่วงนี้'}"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 9V3h10v6"/><rect x="3" y="9" width="18" height="8" rx="2"/><path d="M7 14h10v7H7z"/></svg>พิมพ์ทั้งหมด (${st.d.length} ใบ)${inArtifact ? ' · PDF' : ''}</button>
      ${full ? `<button type="button" class="ab cl" data-arfullx aria-label="ปิดเต็มหน้าจอ">✕ ปิด</button>` : ''}</div></div>`;
}
function arPages(st){
  if (!st.d.length) return `<div class="emp"><b>ไม่มีเอกสารในช่วงนี้</b>เลือกวันอื่นจากปฏิทินด้านบน</div>`;
  return st.d.map(x=>`<section class="arpp"><div class="arph"><b>${fmtDate(x.dt)}</b><span class="sp"></span>
    <span class="grp"><button type="button" class="prt-s" data-prtnow data-arpdf="${x.dt}">${PRT_I}พิมพ์</button><button type="button" data-arpdf="${x.dt}">PDF</button><button type="button" data-xlsx="${x.dt}">Excel</button></span></div>${arPaper(x.dt)}</section>`).join('');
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
document.addEventListener('click', e=>{
  const t = e.target;
  const sw = t.closest('#adTrk [data-arview]'); if (sw){ arView = sw.dataset.arview; arQ = ''; arPq = ''; return renderArch(); }
  if (!t.closest('#adTrk .arpv, #arFull')) return;
  if (t.closest('[data-arfull]')) return arFullRender();
  if (t.closest('[data-arfullx]')) return arFullClose();
  const ap = t.closest('[data-arpdf]'); if (ap) return exportPdfMany([ap.dataset.arpdf]);
  if (t.closest('[data-arprintall]')){ const st = arPState(); if (st.d && st.d.length) exportPdfMany(st.d.map(x=>x.dt)); return; }
});
document.addEventListener('change', e=>{
  const id = (e.target.id||'').replace(/F$/,''); if (id==='arPform') arPform = e.target.value; else if (id==='arPpick') arPpick = e.target.value; else return;
  arRe();
});
DPX.arp = () => { arPq = ''; arPpick = prodDateOf(now()); arRe(); };
let arPqT = 0;   /* เอกสารเต็มใบวาดช้ากว่าตาราง: รอพิมพ์หยุดแล้วค่อยค้นหา */
document.addEventListener('input', e=>{ if (!/^arPqF?$/.test(e.target.id)) return; arPq = e.target.value; clearTimeout(arPqT);
  arPqT = setTimeout(()=>{ const o = document.activeElement, id = o && /^arPqF?$/.test(o.id) ? o.id : '', pos = id ? o.selectionStart : 0; if (arView!=='print' || !$('#arPq')) return;
    arRe(); const n = id && document.getElementById(id); if (n){ n.focus({ preventScroll:true }); n.setSelectionRange(pos, pos); } }, 250); });
document.addEventListener('keydown', e=>{
  if (!$('#arFull:not(.hide)') || $('#dpkPop')) return;   /* ปฏิทินเปิดอยู่: Esc ปิดปฏิทินก่อน */
  if (e.key==='Escape') return arFullClose();
  if ((e.key==='ArrowLeft' || e.key==='ArrowRight') && !/^(SELECT|INPUT)$/.test(e.target.tagName)){ arStep(e.key==='ArrowLeft' ? -1 : 1); arFullRender(); }
}, true);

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
