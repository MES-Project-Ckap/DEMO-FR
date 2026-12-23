/* ===== ช่องวันที่ของพนักงานและออฟฟิศ (23/12): พิมพ์เองได้ หรือกดเลือกจากปฏิทิน =====
   ในปฏิทินเลือกได้ 3 แบบ: รายวัน / รายเดือน / กำหนดเอง (ช่วงวันที่)
   dayBox(id, ค่าที่เลือก, วันที่มีเอกสาร[], วันล่าสุดที่เลือกได้) → HTML
   เลือกแล้วใส่ค่าใน input ซ่อน #id แล้วส่ง event change เหมือน <select> เดิม
   ค่า: '' = ทุกวัน · YYYY-MM-DD = วันเดียว · YYYY-MM = ทั้งเดือน · YYYY-MM-DD~YYYY-MM-DD = ช่วงวันที่ */
const DPK = { box:null, ym:'', mode:'day', r:['',''], at:0, busy:false };   /* r = วันเริ่ม/วันสุดท้ายที่กำลังเลือก · at = ช่องที่กำลังเลือก */
const dpkRng = v => String(v || '').includes('~');
const dpkFmt = v => !v ? '' : dpkRng(v) ? v.split('~').map(fmtDate).join(' – ') : v.length===7 ? monLabel(v) : fmtDate(v);
const dayBox = (id, val, days, max) => `<div class="dpk${dpkRng(val) ? ' dpk-wide' : ''}" data-days="${days.join(',')}" data-max="${max}"><input type="hidden" id="${id}" value="${val}">
  <input type="text" class="dpk-i" value="${dpkFmt(val)}" placeholder="ทุกวัน" autocomplete="off" maxlength="30" aria-label="วันที่ พิมพ์แบบ ปี/เดือน/วัน หรือเลือกจากปฏิทิน" title="พิมพ์วันที่ เช่น 2026/12/23 หรือกดเลือกจากปฏิทิน">${val===max ? '<span class="dpk-t">วันนี้</span>' : ''}
  <button type="button" class="dpk-b" aria-label="เปิดปฏิทิน" title="เปิดปฏิทิน"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M8 3v4M16 3v4"/></svg></button></div>`;
/* ปุ่ม "ล้างค่า": ขึ้นเฉพาะตอนพิมพ์ค้นหาหรือเลือกวันที่อื่นไว้ · กดแล้วกลับไปที่ดูอยู่ก่อนค้นหา (home = วันนี้ หรือ '' ทุกวัน)
   แต่ละหน้าบอกวิธีล้างของตัวเองไว้ใน DPX[id] */
const DPX = {};
const clrBtn = (id, q, pick, home = '') => String(q || '').trim() || (pick && pick!==home) ? `<button type="button" class="btn dpk-x" data-dpx="${id}"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>ล้างค่า</button>` : '';
document.addEventListener('click', e=>{ const b = e.target.closest && e.target.closest('[data-dpx]'); if (b && DPX[b.dataset.dpx]){ dpkClose(); DPX[b.dataset.dpx](); } });
/* วันของเอกสารตรงกับค่าที่เลือกไหม · q = มีคำค้นหา: หาทุกวัน ยกเว้นเลือกช่วงวันที่ไว้ */
const pickHit = (dt, pick, q) => { if (!pick) return true; if (!dpkRng(pick)) return !!q || dt.startsWith(pick); const [a, b] = pick.split('~'); return dt>=a && dt<=b; };
/* อ่านวันที่ที่พิมพ์: 2026/12/23 · 20261223 · 23/12/2026 · 23/12 · ปี พ.ศ. ก็ได้ · 2026/12 = ทั้งเดือน → ค่า หรือ null */
function dpkParse(txt, max){
  const s = String(txt).trim(); let y, m, d, a;
  if ((a = s.match(/^(\d{4})[\/\-. ]?(\d{1,2})[\/\-. ](\d{1,2})$/)) || (a = s.match(/^(\d{4})(\d{2})(\d{2})$/))) [, y, m, d] = a.map(Number);
  else if ((a = s.match(/^(\d{1,2})[\/\-. ](\d{1,2})(?:[\/\-. ](\d{4}))?$/))){ d = +a[1]; m = +a[2]; y = a[3] ? +a[3] : +max.slice(0,4); }
  else if ((a = s.match(/^(\d{4})[\/\-. ]?(\d{1,2})\/?$/)) || (a = s.match(/^(\d{1,2})[\/\-. ](\d{4})$/))){
    [y, m] = a[1].length===4 ? [+a[1], +a[2]] : [+a[2], +a[1]]; if (y > 2400) y -= 543; return m>=1 && m<=12 ? `${y}-${String(m).padStart(2,'0')}` : null; }
  else return null;
  if (y > 2400) y -= 543;
  const t = new Date(y, m-1, d); if (t.getFullYear()!==y || t.getMonth()!==m-1 || t.getDate()!==d) return null;
  return ymd(t);
}
const dpkJoin = (a, b) => a===b ? a : a < b ? a+'~'+b : b+'~'+a;
/* ช่องหลัก: วัน / เดือน / ช่วง เช่น 2026/09/26 - 2026/09/28 */
function dpkRead(box, t){
  const p = t.split(/\s*(?:–|~|ถึง)\s*|\s+-\s+/); if (p.length===1) return dpkParse(t, box.dataset.max);
  const v = p.map(x=>dpkParse(x, box.dataset.max)); return v.length===2 && v.every(x=>x && x.length===10) ? dpkJoin(...v) : null;
}
const dpkOver = (v, max) => v.slice(-10) > max;
const dpkVal = box => box.querySelector('input[type=hidden]').value;
function dpkClose(){ const p = $('#dpkPop'); DPK.busy = true; if (p) p.remove(); DPK.busy = false; DPK.box = null; }
function dpkSet(box, v, stay = true){   /* stay = ให้โฟกัสอยู่ที่ช่องเดิม */
  const h = box.querySelector('input[type=hidden]'), id = h.id; dpkClose(); if (h.value===v){ box.querySelector('.dpk-i').value = dpkFmt(v); return; }
  h.value = v; h.dispatchEvent(new Event('change', { bubbles:true }));
  if (!stay) return; const n = document.getElementById(id); if (n) n.closest('.dpk').querySelector('.dpk-i').focus({ preventScroll:true });
}
function dpkErr(box, msg){ box.classList.toggle('bad', !!msg); box.querySelector('.dpk-i').setAttribute('aria-invalid', !!msg); dpkMsg(msg); }
function dpkMsg(msg){ const e = $('#dpkPop .dpk-e'); if (e) e.textContent = msg; }
/* ใช้ค่าที่พิมพ์ในช่องหลัก → true ถ้าใช้ได้ */
function dpkTake(box){
  const t = box.querySelector('.dpk-i').value.trim(), max = box.dataset.max; if (!t){ dpkSet(box, ''); return true; }
  if (t===dpkFmt(dpkVal(box))){ dpkClose(); return true; }
  const v = dpkRead(box, t), msg = !v ? 'วันที่ไม่ถูกต้อง พิมพ์แบบ 2026/12/23' : dpkOver(v, max) ? 'เลือกได้ไม่เกินวันนี้' : '';
  if (msg){ if (!$('#dpkPop')) dpkOpen(box); dpkErr(box, msg); return false; }
  dpkErr(box, ''); dpkSet(box, v); return true;
}
/* กำหนดเอง: ใส่วันลงช่องที่กำลังเลือก · ครบ 2 วัน = ใช้เลย (ใส่กลับด้านกันสลับให้) */
function dpkRange(d, next){
  if (DPK.at===0 && DPK.r[0] && DPK.r[1] && !next) DPK.r = ['','']; DPK.r[DPK.at] = d;
  if (DPK.r[0] && DPK.r[1]) return dpkSet(DPK.box, dpkJoin(...DPK.r));
  const n = DPK.at = DPK.r[0] ? 1 : 0, typing = document.activeElement && document.activeElement.matches('.dpk-ri');
  dpkDraw(false); dpkPlace(); if (typing){ const i = $(`#dpkPop [data-dpr="${n}"]`); if (i) i.focus({ preventScroll:true }); }   /* พิมพ์อยู่ = ไปช่องถัดไปให้ */
}
/* อ่านช่องวันเริ่ม/วันสุดท้ายในปฏิทิน · enter = กด Enter หรือพิมพ์ครบแล้ว */
function dpkTakeR(i, enter){
  const n = +i.dataset.dpr, max = DPK.box.dataset.max, t = i.value.trim(), v = t ? dpkParse(t, max) : '', msg = !t ? '' : !v || v.length!==10 ? 'วันที่ไม่ถูกต้อง พิมพ์แบบ 2026/12/23' : v > max ? 'เลือกได้ไม่เกินวันนี้' : '';
  i.classList.toggle('bad', !!msg); dpkMsg(msg); if (msg) return;
  if (enter && v){ DPK.at = n; return dpkRange(v, true); }
  if (DPK.r[n]!==v){ DPK.r[n] = v; setTimeout(()=>{ if ($('#dpkPop') && DPK.mode==='range') dpkDraw(); }, 0); }
}
function dpkDraw(hold = true){   /* hold = วาดใหม่แล้วยังพิมพ์ต่อในช่องเดิมได้ */
  const p = $('#dpkPop'), box = DPK.box; if (!p || !box) return;
  const has = new Set(box.dataset.days.split(',')), max = box.dataset.max, val = dpkVal(box), [y, m] = DPK.ym.split('-').map(Number), rng = DPK.mode==='range', [r0, r1] = DPK.r;
  const act = document.activeElement, keep = hold && act && p.contains(act) && act.dataset.dpr ? { n:act.dataset.dpr, v:act.value, s:act.selectionStart } : null;
  const seg = `<div class="dpk-v" role="group" aria-label="เลือกเป็น">${[['day','รายวัน'],['month','รายเดือน'],['range','กำหนดเอง']].map(([k,t])=>`<button type="button" data-dpv="${k}" class="${k===DPK.mode ? 'dp-on' : ''}" aria-pressed="${k===DPK.mode}">${t}</button>`).join('')}</div>`;
  const head = (t, step, u, off) => `<div class="dpk-h"><button type="button" data-dpm="-${step}" aria-label="${u}ก่อนหน้า">‹</button><span aria-live="polite">${t}</span><button type="button" data-dpm="${step}" aria-label="${u}ถัดไป" ${off ? 'disabled' : ''}>›</button></div>`;
  const foot = (all, v, now) => `<p class="dpk-e" role="alert"></p><div class="dpk-f"><button type="button" data-dpd="">${all}</button><button type="button" data-dpd="${v}">${now}</button></div>`;
  let h;
  if (DPK.mode==='month'){
    const mx = max.slice(0,7), hm = new Set([...has].map(d=>d.slice(0,7))), sel = (val && !dpkRng(val) ? val : max).slice(0,7);
    h = `${head(y, 12, 'ปี', y >= +max.slice(0,4))}<div class="dpk-g dpk-gm">${TH_MON.map((t, i)=>{ const k = `${y}-${String(i+1).padStart(2,'0')}`;
      return `<button type="button" data-dpd="${k}" class="${hm.has(k) ? 'dp-has' : ''}${k===sel ? ' dp-on' : ''}${k===mx ? ' dp-now' : ''}" ${k > mx ? 'disabled' : ''} ${k===val ? 'aria-current="date"' : ''} aria-label="${t} ${y}${hm.has(k) ? ' มีเอกสาร' : ''}">${t}</button>`; }).join('')}</div>${foot('ทุกเดือน', mx, 'เดือนนี้')}`;
  } else {
    const lead = new Date(y, m-1, 1).getDay(), n = new Date(y, m, 0).getDate();
    const on = d => rng ? (r0 || r1 ? d===r0 || d===r1 : d===max) : d===(val && !dpkRng(val) ? val : max), mid = d => rng && r0 && r1 && d > r0 && d < r1;
    const ri = (i, ph) => `<input type="text" class="dpk-ri${DPK.at===i ? ' dp-at' : ''}" data-dpr="${i}" value="${dpkFmt(DPK.r[i])}" placeholder="${ph}" inputmode="numeric" autocomplete="off" maxlength="10" aria-label="${ph} พิมพ์แบบ ปี/เดือน/วัน">`;
    h = `${rng ? `<div class="dpk-r">${ri(0, 'วันเริ่ม')}<span>ถึง</span>${ri(1, 'วันสุดท้าย')}</div>` : ''}${head(monLabel(DPK.ym), 1, 'เดือน', DPK.ym >= max.slice(0,7))}
    <div class="dpk-g">${['อา','จ','อ','พ','พฤ','ศ','ส'].map(x=>`<i>${x}</i>`).join('')}${'<span></span>'.repeat(lead)}${Array.from({ length:n }, (_, i)=>{ const d = `${DPK.ym}-${String(i+1).padStart(2,'0')}`;
      return `<button type="button" data-dpd="${d}" class="${has.has(d) ? 'dp-has' : ''}${on(d) ? ' dp-on' : ''}${mid(d) ? ' dp-in' : ''}${d===max ? ' dp-now' : ''}" ${d > max ? 'disabled' : ''} ${d===val ? 'aria-current="date"' : ''} aria-label="${fmtDate(d)}${has.has(d) ? ' มีเอกสาร' : ''}">${i+1}</button>`; }).join('')}</div>${foot('ทุกวัน', max, 'วันนี้')}`;
  }
  DPK.busy = true; p.innerHTML = seg + h; DPK.busy = false;
  if (keep){ const i = p.querySelector(`[data-dpr="${keep.n}"]`); if (i){ i.value = keep.v; i.focus({ preventScroll:true }); i.setSelectionRange(keep.s, keep.s); } }
}
function dpkOpen(box){
  dpkClose(); DPK.box = box; const val = dpkVal(box); DPK.mode = dpkRng(val) ? 'range' : val.length===7 ? 'month' : 'day';
  DPK.r = dpkRng(val) ? val.split('~') : ['','']; DPK.at = 0; DPK.ym = (DPK.r[1] || val || box.dataset.max).slice(0,7);
  const p = document.createElement('div'); p.id = 'dpkPop'; p.setAttribute('role', 'dialog'); p.setAttribute('aria-label', 'เลือกวันที่'); document.body.appendChild(p); dpkDraw(); dpkPlace();
}
function dpkPlace(){
  const p = $('#dpkPop'), box = DPK.box; if (!p) return; if (!box || !box.isConnected || !box.offsetParent) return dpkClose();
  const r = box.getBoundingClientRect(), w = p.offsetWidth, h = p.offsetHeight, top = r.bottom + 6 + h <= innerHeight ? r.bottom + 6 : r.top >= h + 14 ? r.top - h - 6 : Math.max(8, innerHeight - h - 8);   /* ใต้ช่อง → เหนือช่อง → ชิดขอบล่างจอ */
  p.style.left = Math.max(8, Math.min(r.right - w, innerWidth - w - 8)) + 'px'; p.style.top = top + 'px';
}
addEventListener('scroll', dpkPlace, true); addEventListener('resize', dpkPlace);
/* กดในปฏิทินต้องไม่ทำให้ช่องพิมพ์เสียโฟกัส (ยกเว้นกดช่องพิมพ์ในปฏิทินเอง) */
document.addEventListener('mousedown', e=>{ if (e.target.closest && e.target.closest('#dpkPop,.dpk-b') && !e.target.matches('.dpk-ri')) e.preventDefault(); });
document.addEventListener('click', e=>{
  const t = e.target; if (!t.closest) return;
  const mv = t.closest('#dpkPop [data-dpm]'); if (mv){ const [y, m] = DPK.ym.split('-').map(Number), mx = DPK.box.dataset.max.slice(0,7); DPK.ym = ymd(new Date(y, m-1 + +mv.dataset.dpm, 1)).slice(0,7); if (DPK.ym > mx) DPK.ym = mx; dpkDraw(); return dpkPlace(); }
  const vw = t.closest('#dpkPop [data-dpv]'); if (vw){ DPK.mode = vw.dataset.dpv; DPK.at = 0; dpkDraw(); return dpkPlace(); }
  const d = t.closest('#dpkPop [data-dpd]'); if (d && DPK.box) return DPK.mode==='range' && d.dataset.dpd ? dpkRange(d.dataset.dpd) : dpkSet(DPK.box, d.dataset.dpd);
  const box = t.closest('.dpk'); if (box){ if (DPK.box===box && $('#dpkPop')){ if (t.closest('.dpk-b')) dpkClose(); return; } dpkOpen(box); if (t.closest('.dpk-i')) t.select(); return; }
  if (!t.closest('#dpkPop')) dpkClose();
});
/* ใส่ / ให้เองตอนพิมพ์ 20261223 */
function dpkSlash(i, e){
  if (/^delete/.test(e.inputType || '') || !/^(20|25)\d\d[\d\/]*$/.test(i.value) || i.selectionStart!==i.value.length) return;
  const n = i.value.replace(/\D/g,'').slice(0,8); if (/^\d{4}(\/?\d{0,2}(\/?\d{0,2})?)?$/.test(i.value) && !/\/\d\/$/.test(i.value)) i.value = n.slice(0,4) + '/' + n.slice(4,6) + (n.length>=6 ? '/' : '') + n.slice(6);
}
document.addEventListener('input', e=>{ const i = e.target; if (!i.matches) return; const full = () => /^\d{4}\/\d\d\/\d\d$/.test(i.value);
  if (i.matches('.dpk-ri')){ dpkSlash(i, e); i.classList.remove('bad'); dpkMsg(''); if (full()) dpkTakeR(i, true); return; }
  if (!i.matches('.dpk-i')) return; const box = i.closest('.dpk'); dpkSlash(i, e); dpkErr(box, ''); if (full()) dpkTake(box); });
document.addEventListener('focusin', e=>{ const i = e.target; if (!i.matches || !i.matches('.dpk-ri') || DPK.busy) return; DPK.at = +i.dataset.dpr; document.querySelectorAll('.dpk-ri').forEach(x=>x.classList.toggle('dp-at', x===i)); });
document.addEventListener('keydown', e=>{ if (e.key==='Escape' && $('#dpkPop')){ const b = DPK.box; dpkClose(); if (b){ b.querySelector('.dpk-i').value = dpkFmt(dpkVal(b)); b.classList.remove('bad'); } return; }
  if (!e.target.matches) return; if (e.target.matches('.dpk-ri')){ if (e.key==='Enter'){ e.preventDefault(); dpkTakeR(e.target, true); } return; }
  if (!e.target.matches('.dpk-i')) return; const box = e.target.closest('.dpk');
  if (e.key==='Enter'){ e.preventDefault(); dpkTake(box); } else if (e.key==='ArrowDown'){ e.preventDefault(); if (!$('#dpkPop')) dpkOpen(box); } });
/* ออกจากช่อง: ถูกต้อง = ใช้เลย · ไม่ถูกต้อง = กลับเป็นค่าเดิม */
document.addEventListener('focusout', e=>{ const i = e.target; if (!i.matches || DPK.busy || !i.isConnected) return;
  if (i.matches('.dpk-ri')) return DPK.box && dpkTakeR(i, false);
  if (!i.matches('.dpk-i')) return; const box = i.closest('.dpk'), was = dpkFmt(dpkVal(box)), t = i.value.trim();
  if (t===was) return; if (e.relatedTarget && e.relatedTarget.closest('#dpkPop')){ i.value = was; box.classList.remove('bad'); return; }
  const v = t ? dpkRead(box, t) : '';
  if (v===null || dpkOver(v, box.dataset.max)){ i.value = was; box.classList.remove('bad'); toast('วันที่ไม่ถูกต้อง · ใช้วันที่เดิม'); return; }
  setTimeout(()=>{ if (box.isConnected) dpkSet(box, v, false); }, 0); });
/* ค้นหาเอกสาร: วันที่ (หลายแบบ เช่น 2026/10/01 · 1/10/2026 · 1/10/2569 · ตุลาคม) + คำอื่น เช่น รหัส/ชื่อฟอร์ม · พิมพ์หลายคำเว้นวรรค = ต้องตรงทุกคำ */
const qHit = (q, dt, words) => {
  const qs = String(q || '').toLowerCase().split(/\s+/).filter(Boolean); if (!qs.length) return true;
  const txt = [dt, fmtDate(dt), dt ? monLabel(dt.slice(0,7)) : '', ...words].join(' ').toLowerCase(), flat = txt.replace(/-/g, '');
  return qs.every(k=>{ if (txt.includes(k) || flat.includes(k)) return true; const v = dpkParse(k, prodDateOf(now())); return !!v && !!dt && dt.startsWith(v); });
};
