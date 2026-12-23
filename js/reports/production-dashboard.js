/* =====================================================================
   แดชบอร์ดการผลิต · ตามชีต "Dashboard Summary"
   - Section 1 (T245 → T104) คำนวณจากข้อมูล WIP1 ที่บันทึกจริง
   - Dextrin (WIP2) และถังบ่ม SAC ยังไม่มีหน้าบันทึก → ใช้ค่าตัวอย่างจาก Excel (วันผลิต 2026-10-01)
   ===================================================================== */
const SAC_X = {
  date:'2026-10-01', dextrin:null, sacIn:58.541, sacOut:36.521, dexSpec:[104,107], tol:2, sludgeMax:2,
  types:[ {t:'High DE', in:48.995, out:0, stock:124.214}, {t:'HMS', in:9.546, out:12.722, stock:71.967}, {t:'IMO', in:0, out:23.799, stock:36.000} ],
  done:[ {t:'IMO', in:23.087, out:23.799, yld:103.08, sludge:-0.712} ],
  spec:[ {t:'High DE', n:110.7, p:'HFS42, HFS55, LD, F75'}, {t:'HMS', n:100.6, p:'HMS50'}, {t:'IMO', n:100.6, p:'IMO14'}, {t:'GLS', n:101.3, p:'GLS2470'} ],
  tanks:[ /* ชีต Balance */
    {no:15, id:'69-0932', t:'HMS',     m3:90, in:36.000, out:12.722, st:'pull'},
    {no:1,  id:'69-0933', t:'High DE', m3:46, in:16.153, out:0, st:'age'},
    {no:2,  id:'69-0937', t:'High DE', m3:46, in:17.758, out:0, st:'age'},
    {no:3,  id:'69-0938', t:'High DE', m3:46, in:17.758, out:0, st:'age'},
    {no:4,  id:'69-0935', t:'HMS',     m3:46, in:13.480, out:0, st:'age'},
    {no:11, id:'69-0936', t:'High DE', m3:90, in:9.546,  out:0, st:'age'},
    {no:16, id:'69-0935', t:'HMS',     m3:90, in:35.209, out:0, st:'age'},
    {no:19, id:'69-0927', t:'High DE', m3:90, in:36.000, out:0, st:'age'},
    {no:20, id:'69-0928', t:'High DE', m3:90, in:27.000, out:0, st:'age'},
    {no:23, id:'69-0929', t:'IMO',     m3:90, in:36.000, out:0, st:'age'},
    {no:14, id:'69-0931', t:'IMO',     m3:90, in:23.087, out:23.799, st:'empty', yld:103.08, sludge:-0.712},
  ],
};
let bizDate = '';
const f3 = v => v==null ? '–' : fx(v, 3), f1p = v => v==null ? '–' : fx(v, 1);
const IC_BZ = {
  dex:'<path d="M12 3c3 4 6 7 6 11a6 6 0 0 1-12 0c0-4 3-7 6-11z"/>',
  yld:'<path d="M4 19h16"/><path d="M7 15l4-4 3 3 5-6"/>',
  sl:'<path d="M5 7h14l-1.5 12h-11z"/><path d="M9 11h6"/>',
  pull:'<path d="M12 4v12"/><path d="M7 11l5 5 5-5"/><path d="M5 20h14"/>',
  stk:'<rect x="5" y="4" width="14" height="16" rx="3"/><path d="M5 13h14"/>',
};
const icBz = k => `<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${IC_BZ[k]}</svg>`;
let jumpSel = null;   /* ชั่วโมงที่เลือกจากการ์ดสรุป: ไฮไลต์ค้างจนกว่าจะออกจากหน้าบันทึก */
function applyJump(){
  document.querySelectorAll('#v-entry tr.jump').forEach(r=>r.classList.remove('jump','ok','ed','no'));
  if (!jumpSel || view!=='entry') return [];
  const rows = jumpSel.hrs.map(h=>document.querySelector(`#v-entry tr[data-h="${h}"]`)).filter(Boolean);
  rows.forEach(r=>r.classList.add('jump', jumpSel.kind)); return rows;
}
new MutationObserver(()=>{ if (jumpSel && view==='entry' && !document.querySelector('#v-entry tr.jump')) applyJump(); })
  .observe(document.querySelector('#v-entry'), { childList:true, subtree:true });
function jumpHours(hrs, kind){
  jumpSel = { hrs, kind }; setView('entry');
  requestAnimationFrame(()=>{ const rows = applyJump(); if (rows[0]) rows[0].scrollIntoView({ block:'center', behavior:'smooth' }); });
}
