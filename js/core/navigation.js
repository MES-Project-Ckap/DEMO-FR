let docCur = '', entFrom = '';   /* docCur = เอกสารที่เปิดอยู่ · entFrom = เข้าหน้ากรอกจากเอกสารวันไหน (ปุ่มย้อนกลับ) */
let view = 'entry', adArch = false;   /* ออฟฟิศ: true = อยู่ในคลังเอกสาร */
function setView(v){
  document.getElementById('qcBackChk')?.remove(); if (typeof qcPopClose==='function') qcPopClose();
  if (v!=='entry') jumpSel = null;
  if (v==='qcreview' && myRole().id==='ad') v = 'dash';   /* ออฟฟิศ: เอกสารรอตรวจรับของ QC รวมอยู่ในหน้าตรวจและติดตามเอกสาร */
  if (!canView(v)) v = myRole().views[0];
  if ($('#arFull:not(.hide)')) arFullClose();
  if (v==='arch' && view!=='docs'){ arHandK = ''; arGroup = ''; arFolder = ''; arMonth = ''; arQ = ''; }   /* กดเมนูคลังเอกสาร = กลับหน้าแรกของคลัง (กลับจากดูเอกสาร = อยู่โฟลเดอร์เดิม) */
  if (v==='arch' || v==='dash'){ if (adArch !== (v==='arch')){ hTab = v==='arch' ? 'all' : 'rv'; atJob = hTab; atPg = 0; } adArch = v==='arch'; }   /* คลังเอกสาร ใช้หน้ารายการเดียวกับ ตรวจและติดตามเอกสาร */
  const pv = v==='arch' ? 'dash' : v==='sum' && myRole().id==='ad' ? 'adrec' : v;   /* ออฟฟิศ: งานบันทึก = หน้าว่างไว้ก่อน (ไม่ใช้แดชบอร์ดสรุป) */
  if (v==='entry' && view!=='entry') entFrom = view==='docs' ? docCur : '';
  view = pv; setHrMeta();
  document.querySelectorAll('.nav a').forEach(a=>a.classList.toggle('on', a.dataset.go===v || (v==='docs' && a.dataset.go===(adArch ? 'arch' : 'dash')) || (v==='qc' && myRole().id==='ad' && a.dataset.go==='dash')));
  const xv = extViews().find(x=>x.id===v);
  ['home','dash','entry','docs','settings','qc','sum','biz','hand','adrec', ...extViews().map(x=>x.id)].forEach(x=>$('#v-'+x).classList.toggle('hide', x!==pv));
  const isAd = myRole().id==='ad'; $('#qcBackAd').classList.toggle('hide', !(isAd && v==='qc'));
  $('#pageTitle').textContent = v==='qcreview' ? ({ ad:'เอกสารรอตรวจรับ', qm:'เอกสารรออนุมัติ' }[myRole().id] || xv.label) : xv ? xv.label : isAd && ({ dash:1, arch:1, docs:1, sum:1 })[v] ? { dash:'ตรวจและติดตามเอกสาร', arch:'คลังเอกสาร', docs:adArch ? 'คลังเอกสาร' : 'ตรวจและติดตามเอกสาร', sum:'งานบันทึก' }[v] : { home:'แดชบอร์ด', dash:'เอกสาร WIP1', entry:'บันทึกการผลิต', docs:'เอกสาร WIP1', settings:'ตั้งค่า · เกณฑ์ควบคุม', qc:'ผลตรวจ QC', sum:'สรุปผล WIP1', biz:'แดชบอร์ดการผลิต', hand:'ส่งกะ · บันทึกส่งมอบงานระหว่างกะ' }[v];
  if (xv){ try { xv.render($('#v-'+v)); } catch(e){ console.error('ext render '+v, e); } }
  if (v==='qc' && window.QC_EXT && window.QC_EXT.page){ try { window.QC_EXT.page($('#v-qc')); } catch(e){ console.error('qc.js page', e); } }
  qcRetBar(v);
  if (v==='home'){ homeKey = ''; renderHome(); }
  if (v!=='hand') hPin = '';
  if (pv==='sum') renderSum(); if (v==='biz') renderBiz(); if (v==='hand') renderHand();
  if (pv==='dash') renderDash(); if (v==='entry') renderEntry(); if (v==='docs') renderDocs(); if (v==='settings') renderSettings();
  window.scrollTo(0,0);
}
document.querySelectorAll('.nav a').forEach(a=>a.onclick=()=>setView(a.dataset.go));
$('#v-dash').addEventListener('click', e=>{
  const t = e.target.closest('[data-ht]');
  if (t){ hTab = t.dataset.ht; hPick = ''; hQ = $('#hQ').value = ''; hFrom = hTo = ''; if (hMode==='custom') hMode = 'day'; hPg = 0; return renderDash(); }   /* กดการ์ด = โชว์ครบทุกวัน ตรงกับตัวเลขบนการ์ด */
  const m = e.target.closest('[data-hm]');
  if (m){ hMode = m.dataset.hm; hPick = null; hPg = 0; return renderDash(); }
  const hvw = e.target.closest('[data-hview]'); if (hvw){ setView('docs'); return viewDoc(hvw.dataset.hview); }
  const hr = (!e.target.closest('button') || e.target.closest('[data-hrowbtn]')) && e.target.closest('[data-hrow]');
  if (hr){ const v = hr.dataset.hrow; if (v==='entry' || v==='qc') return setView(v); setView('docs'); return viewDoc(v); }
  if (e.target.closest('#hQcGo')) return setView('qc');
  if (e.target.closest('#hBacklog') || e.target.closest('#hBackX')){ const go = !!e.target.closest('#hBacklog');
    store.backSeen = homeDocs().filter(x=>!x.open && x.s.filled<24).map(x=>x.dt); save();
    if (go){ hTab = 'back'; hPick = ''; hPg = 0; } return renderDash(); }
  if (e.target.closest('#btnNewDoc')) return setView('entry');
  if (e.target.closest('#hReload')){ renderDash(); return toast('โหลดข้อมูลล่าสุดแล้ว'); }
  if (e.target.closest('#hPrev')){ hPg--; return renderDash(); }
  if (e.target.closest('#hNext')){ hPg++; return renderDash(); }
});
$('#hQ').addEventListener('input', e=>{ hQ = e.target.value; hPg = 0; renderDash(); });
$('#hPick').addEventListener('change', e=>{ hPick = e.target.value; hPg = 0; renderDash(); });
$('#hFrom').addEventListener('change', e=>{ hFrom = e.target.value; if (hTo && hFrom > hTo) hTo = hFrom; hPg = 0; renderDash(); });
$('#hTo').addEventListener('change', e=>{ hTo = e.target.value; if (hFrom && hTo < hFrom) hFrom = hTo; hPg = 0; renderDash(); });

/* ออกจากช่อง: จัดทศนิยม แล้วตรวจค่า ถ้าผิดขึ้นเตือนที่ช่องทันที */
$('#formArea').addEventListener('focusout', e=>{
  const el = e.target, k = el.dataset && el.dataset.k; if (!k) return;
  if (el.dataset.num){ const v = fmtN(el.value, Number(el.dataset.dp)||2); if (v !== el.value){ el.value = v; draft[k] = v; } }
  if (el.value !== '' || touched.has(k)){ const was = touched.has(k) && errOf(k, draft); touched.add(k); refreshForm(); const er = errOf(k, draft); if (er && er !== was){ toast('⚠ '+(FF[k]?.label||k)+': '+er); el.closest('.f')?.classList.add('shake'); setTimeout(()=>el.closest('.f')?.classList.remove('shake'), 400); } }
});
$('#formArea').addEventListener('input', e=>{
  const k = e.target.dataset.k; if (!k) return;
  if (e.target.dataset.num){ const c = cut2(e.target.value, Number(e.target.dataset.dp)||2); if (c !== e.target.value) e.target.value = c; }
  draft[k] = e.target.value; dirty = true;
  if (k==='brand'){ const b = brandOf(draft.brand); if (b){ draft.k = b.k; const ki = $('#formArea [data-k="k"]'); if (ki) ki.value = b.k; } }
  if (e.target.tagName==='SELECT') touched.add(k);
  refreshForm(); updateDirty();
});
$('#formArea').addEventListener('click', e=>{
  const tb = e.target.closest('[data-etab]');
  if (tb){ const to = Number(tb.dataset.etab);
    if (to > etab){ for (let i = etab; i < to; i++){ const er = tabErrs(i); if (er.length){ er.forEach(f=>touched.add(f.k)); if (i!==etab){ etab = i; renderEntry(); } else refreshForm(); toast(`แก้ค่าที่ผิดก่อน: ${er.map(f=>f.label).join(', ')}`); document.querySelector(`#formArea .f.err input, #formArea .f.err .tpbtn`)?.focus(); return; } } }
    etab = to; renderEntry(); window.scrollTo(0,0); return; }
  if (e.target.closest('#btnEdit')){ draft = structuredClone(getDoc(entSlot().date).rows[entSlot().hour]); delete draft._lateWhy; delete draft._lateMore; editing = true; dirty = false; etab = 0; touched = new Set(); renderEntry(); return; }
  if (e.target.closest('[data-hrnow]')){ if (dirty){ const c = curSlot(); return askHour(c.date, c.hour); } entryPick = null; editing = false; dirty = false; renderEntry(); window.scrollTo(0,0); return; }
  const lw = e.target.closest('[data-latewhy]'); if (lw){ draft._lateCat = lw.dataset.latewhy; lateSync(); dirty = true; const y = window.scrollY; renderEntry(); window.scrollTo(0, y); if (draft._lateCat==='อื่น ๆ') $('#lateMore')?.focus(); return; }
  if (e.target.closest('#btnCancelEdit')){ editing = false; dirty = false; draftKey = ''; renderEntry(); return; }
  const rec = e.target.closest('[data-rec]');
  if (rec){ draft.recStatus = rec.dataset.rec; if (rec.dataset.rec==='Normal') draft.recTime=''; dirty = true; const keep = window.scrollY; renderEntry(); window.scrollTo(0,keep); return; }
  if (e.target.id==='btnSave') openReview();
});
document.addEventListener('click', e=>{
  const pdf = e.target.closest('[data-pdf]')?.dataset.pdf; if (pdf) return exportPdf(pdf);
  const dp = e.target.closest('[data-docpdf]')?.dataset.docpdf; if (dp) return exportPdfMany([dp]);   /* จากคลัง: ใบเดียวกับหน้าดูเต็มหน้า / พิมพ์ */
  const xls = e.target.closest('[data-xlsx]')?.dataset.xlsx; if (xls) return exportXlsx(xls);
  const vw = e.target.closest('[data-view]')?.dataset.view; if (vw){ if (view!=='docs') setView('docs'); return viewDoc(vw); }
  if (e.target.closest('[data-entback]')){ const d = entFrom; if (!d) return setView('dash'); setView('docs'); return viewDoc(d); }   /* ค่าที่กรอกค้างไว้ยังอยู่ (draft) เหมือนกดเปลี่ยนเมนู */
  const dve = e.target.closest('[data-dvedit]'); if (dve) return editDay(dve.dataset.dvedit);   /* พนักงาน: ปุ่มแก้ไขอยู่ในหน้าเอกสาร (ย้ายจากตาราง 23/12) */
  if (e.target.closest('#btnBack')) return setView(adArch && myRole().id==='ad' ? 'arch' : 'dash');
  if (e.target.id==='btnFullDoc'){ const d = curSlot().date; setView('docs'); return viewDoc(d); }
  if (e.target.id==='btnEntryPdf') return exportPdf(curSlot().date);
  if (e.target.id==='btnEntryXlsx') return exportXlsx(curSlot().date);
  if (e.target.id==='btnAddBrand'){ readSettings(); S().brands.push({name:'',k:'',dosage:''}); renderSettings(); }
  if (e.target.dataset.bdel){ readSettings(); S().brands.splice(Number(e.target.dataset.bdel),1); renderSettings(); }
});
$('#docQ').addEventListener('input', e=>{ docQ = e.target.value; renderDocs(); });
$('#docPick').addEventListener('change', e=>{ docPick = e.target.value; renderDocs(); });
$('#docMode').addEventListener('click', e=>{ const b = e.target.closest('[data-dm]'); if (!b) return; docMode = b.dataset.dm; docPick = ''; renderDocs(); });
$('#btnSaveSet').onclick = ()=>{ readSettings(); save(); renderSettings(); draftKey=''; dirty=false; toast('บันทึกการตั้งค่าแล้ว'); };
$('#btnReset').onclick = e=>{ const b = e.currentTarget; if (!b.dataset.armed){ b.dataset.armed = '1'; b.dataset.txt = b.textContent; b.textContent = 'กดอีกครั้งเพื่อยืนยันล้างข้อมูล'; setTimeout(()=>{ delete b.dataset.armed; b.textContent = b.dataset.txt; }, 4000); return; } { delete b.dataset.armed; b.textContent = b.dataset.txt; ls.del(KEY); store = load(); draftKey=''; dirty=false; setView('entry'); toast('รีเซ็ตแล้ว'); } };
window.addEventListener('beforeunload', e=>{ if (dirty){ e.preventDefault(); e.returnValue=''; } });

