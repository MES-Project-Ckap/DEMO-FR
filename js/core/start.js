if (store.login && USERS.some(u=>u.id===store.user)) applyRole(); else showLogin();
tick();
/* แถบเมนูย่อ/ขยายอัตโนมัติแทนปุ่มย่อของ head.js */addEventListener('load',()=>setTimeout(()=>document.documentElement.classList.remove('hv-mini'),0));
/* อีกแท็บบันทึกข้อมูล (เช่น QC กับพนักงานเปิดคนละแท็บ) → แท็บนี้ใช้ข้อมูลใหม่ทันที · ไม่วาดหน้าใหม่ตอนกำลังพิมพ์หรือเปิดหน้าต่างอยู่ รอจนว่าง */
let tabNew = false;
function tabDraw(){
  if (!tabNew || !store.login || dirty || editing) return;
  if (/^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement || {}).tagName) || [...document.querySelectorAll('[id$="Pop"],[id$="pop"]')].some(p=>p.getClientRects().length)) return;
  tabNew = false; const y = scrollY, x = extViews().find(v=>v.id===view);
  if (view==='entry'){ draftKey = ''; renderEntry(); } else if (view==='dash') renderDash(); else if (view==='docs') renderDocs();
  else if (view==='qc') window.QC_EXT.page($('#v-qc')); else if (['qcdocs','qcreview'].includes(view) && x) x.render($('#v-'+view));
  updateQcBadge(); renderQcAlerts(); scrollTo(0, y);
}
addEventListener('storage', e=>{ if (e.key!==KEY || !e.newValue) return;
  const n = load(); n.user = store.user; n.login = store.login; if (JSON.stringify(n)===JSON.stringify(store)) return;
  store = n; tabNew = true; tabDraw(); });
setInterval(tabDraw, 1000);
if (qcSync()) save();
