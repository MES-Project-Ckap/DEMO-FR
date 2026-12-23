/* =========================================================
   หน้าต่างพิมพ์ในแอป · 23/12 · ใช้ร่วมกันทุกบทบาท
   กด "ส่งออก PDF" → เห็นตัวอย่างเอกสาร → บันทึกเป็น PDF · พิมพ์ / Excel มีปุ่มอยู่ในหน้าเอกสารแล้ว ไม่ใส่ซ้ำในหน้าต่างนี้ (23/12 ผู้ใช้สั่ง)
   prtOpen({ title, sub, name:ชื่อไฟล์, pages:[HTML], print:ฟังก์ชันเติม #print, pdf:ฟังก์ชันบันทึก (ไม่ใส่ = prtPdf) })
   ลิงก์ claude.ai สั่งพิมพ์จากหน้าเว็บไม่ได้ (inArtifact) → ปุ่มพิมพ์เปิดหน้าต่างนี้แทน พร้อมข้อความบอก
   ========================================================= */
const PRT_I = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 9V3h10v6"/><rect x="3" y="9" width="18" height="8" rx="2"/><path d="M7 14h10v7H7z"/></svg>';
/* ปุ่ม "พิมพ์" ข้างปุ่มส่งออก: ใส่ attribute เดียวกับปุ่มส่งออก PDF ของหน้านั้น · data-prtnow = พิมพ์เลย ไม่ต้องผ่านตัวอย่าง */
const prtBtn = attr => `<button type="button" class="btn primary prt-b" data-prtnow ${attr}>${PRT_I}พิมพ์</button>`;
/* กลุ่มปุ่ม พิมพ์ | PDF | Excel กรอบเดียวกัน (หัวเอกสารทุกบทบาท · 23/12) · ปุ่มเขียวในหัวเอกสาร = งานที่ต้องทำ เช่น ตรวจสอบ */
const expBtns = (pdf, xls) => `<div class="dvex"><button type="button" data-prtnow ${pdf} title="สั่งพิมพ์">${PRT_I}พิมพ์</button><button type="button" class="x-pdf" ${pdf} title="ส่งออก PDF">${AR_SVG('<path d="M6 2.5h8.5L19.5 7.5V20a1.5 1.5 0 0 1-1.5 1.5H6A1.5 1.5 0 0 1 4.5 20V4A1.5 1.5 0 0 1 6 2.5z"/><path d="M14.5 2.5v5h5M8 13h8M8 16.5h5"/>')}PDF</button><button type="button" class="x-xls" ${xls} title="ส่งออก Excel">${AR_SVG('<rect x="3.5" y="3.5" width="17" height="17" rx="2"/><path d="M3.5 9h17M3.5 14.5h17M9.5 9v11.5"/>')}Excel</button></div>`;
let prtCur = null, prtFrom = null, prtNow = false;
document.addEventListener('click', e=>{ prtNow = !!(e.target.closest && e.target.closest('[data-prtnow]')); }, true);
function prtOpen(o){
  if (prtNow && !inArtifact){ prtNow = false; return o.print(); }
  prtCur = o; prtFrom = document.activeElement;
  let p = $('#prtPop'); if (!p){ p = document.createElement('div'); p.id = 'prtPop'; p.setAttribute('role', 'dialog'); p.setAttribute('aria-modal', 'true'); p.setAttribute('aria-label', 'ตัวอย่างก่อนพิมพ์'); document.body.appendChild(p); }
  p.innerHTML = `<div class="prt-bar"><div class="prt-t"><b>${esc(o.title)}</b><span>${esc(o.sub || '')}</span></div>
      <div class="prt-act"><button type="button" class="btn primary" data-prtpdf>บันทึกเป็น PDF</button><button type="button" class="btn" data-prtx>ปิด</button></div></div>
    ${prtNow ? '<div class="prt-nt">ลิงก์ออนไลน์สั่งพิมพ์โดยตรงไม่ได้ ให้บันทึกเป็น PDF แล้วเปิดไฟล์เพื่อพิมพ์</div>' : ''}
    <div class="prt-box">${o.pages.map(h=>`<div class="arpg">${h}</div>`).join('')}</div>`;
  p.classList.remove('hide'); document.body.classList.add('prt-on');
  const b = p.querySelector('.prt-box'); arFit(b); arFitObs.observe(b);
  p.querySelector('.btn.primary').focus();
}
function prtClose(){ const p = $('#prtPop'); if (p){ p.classList.add('hide'); p.innerHTML = ''; } document.body.classList.remove('prt-on'); prtCur = null; if (prtFrom && prtFrom.isConnected) prtFrom.focus(); prtFrom = null; }
/* เนื้อหาอยู่ใน #print แล้ว → เปิดหน้าต่างพิมพ์ของเครื่อง · ชื่อเอกสาร = ชื่อไฟล์ตอนเลือกบันทึกเป็น PDF */
function prtRun(name){
  const t = document.title; document.title = name;
  window.addEventListener('afterprint', ()=>{ document.title = t; $('#print').innerHTML = ''; }, { once:true });
  window.print();
}
/* บันทึกเป็น PDF จากตัวอย่างที่เห็น: 1 แผ่น ต่อ 1 หน้า A4 แนวนอน */
let prtBusy = false;
async function prtPdf(pages, name){
  if (prtBusy) return; prtBusy = true; toast('กำลังสร้างไฟล์ PDF…');
  try {
    await loadJs('https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js');
    await loadJs('https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js');
    const pdf = new window.jspdf.jsPDF({ orientation:'landscape', unit:'mm', format:'a4' }), W = 297-16, H = 210-16;
    for (let i = 0; i < pages.length; i++){
      const host = document.createElement('div'); host.className = 'prt-shot'; host.innerHTML = pages[i]; document.body.appendChild(host);
      try { const cv = await html2canvas(host, { scale:2, backgroundColor:'#fff', useCORS:true }), k = Math.min(W/cv.width, H/cv.height), w = cv.width*k, h = cv.height*k;
        if (i) pdf.addPage(); pdf.addImage(cv.toDataURL('image/jpeg', .92), 'JPEG', 8 + (W-w)/2, 8, w, h, undefined, 'FAST'); }
      finally { host.remove(); }
    }
    await saveFile(name + '.pdf', pdf.output('blob'));
  } catch (e){ console.error(e); toast('สร้าง PDF ไม่สำเร็จ'); }
  finally { prtBusy = false; }
}
document.addEventListener('click', e=>{
  const t = e.target; if (!prtCur || !t.closest || !t.closest('#prtPop')) return;
  if (t.closest('[data-prtpdf]')) return prtCur.pdf ? prtCur.pdf() : prtPdf(prtCur.pages, prtCur.name);
  if (t.closest('[data-prtx]')) return prtClose();
});
/* จับก่อนหน้าอื่น: Esc ปิดแค่หน้าต่างนี้ · Ctrl+P พิมพ์เอกสารที่เปิดอยู่ (ไม่ใช่ทั้งหน้าเว็บ) */
window.addEventListener('keydown', e=>{ if (!prtCur) return;
  if (e.key==='Escape'){ e.preventDefault(); e.stopImmediatePropagation(); return prtClose(); }
  if ((e.ctrlKey || e.metaKey) && e.code==='KeyP' && !inArtifact){ e.preventDefault(); e.stopImmediatePropagation(); return prtCur.print(); }
  if (e.key==='Tab'){ const b = [...$('#prtPop').querySelectorAll('button')], i = b.indexOf(document.activeElement); e.preventDefault(); b[(i + (e.shiftKey ? -1 : 1) + b.length) % b.length].focus(); }
}, true);
