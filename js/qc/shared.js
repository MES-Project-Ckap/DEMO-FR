/* ===== ส่วนกลางที่ qc.js ใช้ (คัดลอกจาก FR/wip1.js ของเพื่อน 22/12 · รวมงาน): ประวัติการแก้ไข / บันทึกย้อนหลัง / เหตุผลที่แก้ =====
/* ประวัติการแก้ไข (ใช้ทั้งหน้าพนักงานและหน้า QC): แก้เมื่อ · ผู้แก้ · ชั่วโมง · ช่อง · ค่าเดิม → ค่าใหม่ · เหตุผล */
/* เวลาในประวัติ: รับทั้งเวลาเครื่อง (YYYY-MM-DDTHH:MM:SS) และ ISO (…Z) → แสดงเวลาไทย */
const elogTime = at => { let s = String(at || ''); if (!s) return '';
  if (/Z$|[+-]\d\d:\d\d$/.test(s)){ const t = new Date(s); if (!isNaN(t)) s = ymd(t) + 'T' + t.toTimeString().slice(0,8); }
  return `${s.slice(8,10)}/${s.slice(5,7)}/${s.slice(0,4)} ${s.slice(11,16)} น.`; };
const roleByName = n => (USERS.find(u=>u.name===n) || {}).role || '';
/* เหตุผลที่แก้ไข: เลือกจากรายการ (สรุปสถิติได้) + รายละเอียด · "อื่น ๆ" ต้องพิมพ์รายละเอียด */
const EDIT_WHY = ['กรอกค่าผิด', 'อ่านค่าจากเครื่องผิด', 'วัดซ้ำ / ตรวจซ้ำ', 'เครื่องมือวัดผิดพลาด', 'กรอกผิดชั่วโมง / ผิดช่อง', 'อื่น ๆ'];
/* เหตุผลที่ QC บันทึกย้อนหลัง (22/12/2026) */
const QC_LATE_WHY = ['รอผลตรวจ', 'เก็บตัวอย่างช้า', 'เครื่องมือวัดไม่พร้อม', 'ลืมบันทึก', 'ระบบ / อินเทอร์เน็ตขัดข้อง', 'อื่น ๆ'];
/* ชื่อช่องพร้อมชื่อจุด เช่น "T103 · Meter เริ่ม" */
function nowStr(){ const n = now(); return ymd(n)+'T'+n.toTimeString().slice(0,8); }
function fldName(k, f){
  const q = FIELDS.find(x=>x.k===k), g = q && ({ 2:'T103', 3:'เอนไซม์', 4:'T104', 5:'Recirc.' })[q.g], n = f || (q ? q.short : k);
  return g && !n.includes(g) ? `${g} · ${n}` : n;
}
/* พนักงานแก้ชั่วโมงที่บันทึกแล้ว: ตารางค่าเดิม → ค่าใหม่ เฉพาะช่องที่เปลี่ยน (โชว์เหนือช่องเลือกเหตุผล) */
function whyPickHtml(pre, late){
  return `<div class="why-box"><div class="why-s why-r"><h4>${late ? 'เหตุผลที่บันทึกย้อนหลัง' : 'เหตุผลที่แก้ไข'} <b>*</b></h4>
      <div class="why-chips">${(late ? QC_LATE_WHY : EDIT_WHY).map(x=>`<label class="why-chip"><input type="radio" name="${pre}Cat" value="${esc(x)}"><span>${esc(x)}</span></label>`).join('')}</div></div>
    <div class="why-s"><h4>รายละเอียดเพิ่มเติม <small>(ถ้ามี · ต้องใส่ถ้าเลือก “อื่น ๆ”)</small></h4>
      <textarea class="why-note" id="${pre}Note" rows="2" maxlength="120" placeholder="ระบุรายละเอียดเพิ่มเติม..."></textarea></div></div>`;
}
/* ผูกตัวเลือกเหตุผล แล้วคืนฟังก์ชันอ่านค่า: { cat, note } หรือ null (แจ้งเตือนเอง) */
function whyPickBind(root, late){
  const box = root.querySelector('.why-box'), inp = box.querySelector('.why-note'), err = c => { box.classList.remove('err-c', 'err-n'); if (c) box.classList.add(c); };
  box.querySelectorAll('input[type=radio]').forEach(r=>r.onchange = () => { err(); if (r.value==='อื่น ๆ') inp.focus(); });
  inp.oninput = () => box.classList.remove('err-n');
  return () => { const c = box.querySelector('input[type=radio]:checked'), cat = c ? c.value : '', note = inp.value.replace(/\s+/g, ' ').trim();
    if (!cat){ err('err-c'); box.scrollIntoView({ block:'center' }); toast(late ? 'เลือกเหตุผลที่บันทึกย้อนหลังก่อนบันทึก' : 'เลือกเหตุผลที่แก้ไขก่อนบันทึก'); return null; }
    if (cat==='อื่น ๆ' && !note){ err('err-n'); inp.focus(); toast('เลือก “อื่น ๆ” ต้องพิมพ์รายละเอียด'); return null; }
    return { cat, note }; };
}
/* หน้าตาตารางประวัติ (22/12/2026): แถบหัวสีเขียว + ไอคอน + จำนวนรายการ · กดแถบหัวเพื่อพับ/กาง */
const elogSvg = (p, w) => `<svg width="${w || 18}" height="${w || 18}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
const ELOG_IC = { pen:'<path d="M4 20l1-5L16 4l4 4L9 19z" fill="currentColor"/>', db:'<g fill="currentColor" stroke="none"><ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 7.5c1.500 1.800 5 2.500 9 2.500s7.500-.7 9-2.500V11c0 1.700-4 3-9 3s-9-1.300-9-3z"/><path d="M3 14c1.500 1.800 5 2.500 9 2.500s7.500-.7 9-2.500v4.500c0 1.700-4 3-9 3s-9-1.300-9-3z"/></g>',
  hist:'<path d="M3 12a9 9 0 1 0 3-6.700L3 8"/><path d="M3 3v5h5M12 7v5l3 2"/>', list:'<path d="M9 6h12M9 12h12M9 18h12M4 6h.01M4 12h.01M4 18h.01"/>' };
const elogCard = (cls, ic, title, cic, n, head, body) => `<details class="elog ${cls}" open><summary>${elogSvg(ELOG_IC[ic], 24)}<span class="elog-t">${esc(title)}</span><span class="elog-n">${elogSvg(ELOG_IC[cic], 16)}${n} รายการ</span></summary>
    <div class="elog-w"><table><thead><tr>${head.map(t=>`<th>${t}</th>`).join('')}</tr></thead><tbody>${body}</tbody></table></div></details>`;
const elogDT = at => { const t = elogTime(at); return t ? `${t.slice(0,10)}<br>${t.slice(11)}` : '-'; };
const elogSort = list => list.map((x,i)=>[x,i]).sort((a,b)=>String(b[0].at).localeCompare(String(a[0].at)) || b[1]-a[1]).map(p=>p[0]);   // ใหม่สุดบน · เวลาเท่ากันเรียงตามลำดับที่บันทึก
const elogWho = x => `${esc(x.by || '-')}${x.role ? `<small>${esc(x.role)}</small>` : ''}`;
function editLogHtml(list, title){
  if (!list || !list.length) return '';
  const v = (x, c) => `<span class="elog-v ${c}">${x==='' || x==null ? 'ว่าง' : esc(x)}</span>`;
  const why = x => (x.cat ? `${esc(x.cat)}${x.note ? `<small>${esc(x.note)}</small>` : ''}` : x.why ? esc(x.why) : '-') + (x.st ? `<span class="elog-st ${x.stc || ''}">${esc(x.st)}</span>` : '');
  return elogCard('', 'pen', title || 'ประวัติการแก้ไข', 'hist', list.length, ['วันที่แก้ไข','ผู้แก้ไข','ช่องที่แก้','ค่าเดิม','ค่าใหม่','เหตุผล'],
    elogSort(list).map(x=>`<tr><td>${elogDT(x.at)}</td><td>${elogWho(x)}</td><td>${esc(x.f)}<small>ชั่วโมง ${esc(x.h)}</small></td><td>${v(x.from, 'old')}</td><td>${v(x.to, 'new')}</td><td class="elog-y">${why(x)}</td></tr>`).join(''));
}
/* ช้ากว่าเวลาสิ้นสุดชั่วโมงนั้นเท่าไร */
function lateBy(date, h, at){
  const end = new Date(`${calDate(date, h)}T${h}:00`); end.setHours(end.getHours() + 1);
  const m = Math.floor((new Date(at) - end) / 60000); if (!(m >= 0)) return '-';
  const d = Math.floor(m / 1440), hr = Math.floor(m % 1440 / 60), mi = m % 60;
  return [d ? `${d} วัน` : '', hr ? `${hr} ชม.` : '', !d && (mi || !hr) ? `${mi} นาที` : ''].filter(Boolean).join(' '); }
function lateLogHtml(date, list, title){
  if (!list || !list.length) return '';
  const hasWhy = list.some(x=>x.why);   // ข้อมูลเก่าของ QC ที่ไม่มีเหตุผล → ไม่ต้องมีคอลัมน์ว่าง
  /* ฟอร์มพนักงานมีชื่อช่องซ้ำกัน (Meter เริ่ม / Flow ของ T103 กับ T104) → ใส่ชื่อจุดนำหน้า */
  const nm = o => title ? o.f : fldName(o.k, o.f);
  const all = elogSort(list);
  /* ในตารางประวัติ: จำนวนช่อง + ปุ่ม · ตารางค่าที่กรอกแยกอยู่ข้างล่าง เปิดทีละรายการ */
  const vs = (x, i) => x.vals ? `<span class="late-c1">${x.vals.length} ช่อง</span> <button type="button" class="late-b" data-lated="${i}" aria-expanded="false">แสดงรายละเอียด</button>` : '<small>ไม่ได้เก็บรายการค่า (ข้อมูลเก่า)</small>';
  const det = (x, i) => { if (!x.vals) return '';
    /* ตารางค่าที่กรอก: จุด | รายการ | ค่า · จุดเดียวกันรวมช่องจุดเป็นช่องเดียว */
    const gs = []; x.vals.forEach(o=>{ const n = nm(o), sp = title ? ' ' : ' · ', c = n.indexOf(sp), g = c > 0 ? n.slice(0, c) : '', f = g ? n.slice(c+sp.length) : n;
      const last = gs[gs.length-1]; if (last && last.g===g) last.r.push([f, o.v]); else gs.push({ g, r:[[f, o.v]] }); });
    return `<div class="late-d" data-latep="${i}" hidden><div class="late-dh"><b>ค่าที่กรอก</b><span>ชั่วโมง ${esc(x.h)} · ${esc(x.by || '-')} · บันทึก ${elogTime(x.at)}</span><button type="button" data-latex aria-label="ปิด">✕</button></div>
      <div class="late-dw"><table class="late-vt"><thead><tr><th>จุด</th><th>รายการ</th><th>ค่าที่กรอก</th></tr></thead>${gs.map(q=>`<tbody>${q.r.map((r,ri)=>`<tr>${ri ? '' : `<th rowspan="${q.r.length}">${esc(q.g || 'ทั่วไป')}</th>`}<td>${esc(r[0])}</td><td><b>${esc(r[1])}</b></td></tr>`).join('')}</tbody>`).join('')}</table></div></div>`; };
  return '<div class="late-w">' + elogCard('late-log', 'db', title || 'ประวัติการบันทึกย้อนหลัง', 'list', list.length, ['วันที่บันทึก','ผู้บันทึก', title ? 'ชั่วโมงที่ตรวจ' : 'ชั่วโมงที่กรอก','ล่าช้า','ค่าที่กรอก', ...(hasWhy ? ['เหตุผล'] : [])],
    all.map((x,i)=>`<tr><td>${elogDT(x.at)}</td><td>${elogWho(x)}</td><td>${esc(x.h)}</td><td>${lateBy(date, x.h, x.at)}</td><td class="late-c">${vs(x, i)}</td>${hasWhy ? `<td class="elog-y">${x.why ? esc(x.why) : '-'}</td>` : ''}</tr>`).join('')) + all.map(det).join('') + '</div>';
}
/* เปิด / ปิดตารางค่าที่กรอก */
document.addEventListener('click', e=>{
  const b = e.target.closest('[data-lated],[data-latex]'); if (!b) return;
  const w = b.closest('.late-w'), on = b.dataset.lated!=null && b.getAttribute('aria-expanded')!=='true' ? b.dataset.lated : null;
  w.querySelectorAll('[data-lated]').forEach(q=>{ const o = q.dataset.lated===on; q.setAttribute('aria-expanded', o); q.textContent = o ? 'ซ่อนรายละเอียด' : 'แสดงรายละเอียด'; q.closest('tr').classList.toggle('late-on', o); });
  w.querySelectorAll('[data-latep]').forEach(q=>{ q.hidden = q.dataset.latep!==on; if (!q.hidden) q.scrollIntoView({ block:'nearest', behavior:'smooth' }); });
});
/* ===== จบส่วนที่คัดลอกจาก wip1.js ของเพื่อน ===== */
