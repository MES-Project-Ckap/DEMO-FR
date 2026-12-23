/* =====================================================================
   ฟอร์มรายงาน WIP 1 (ใช้ตอนส่งออก PDF / Excel / พิมพ์) · 23/12
   แบบตามไฟล์ "เอกสารโรง 1(ส่วนงาน Operate)รีพอด.xlsx" ชีต WIP 1 · A4 แนวนอน 15 คอลัมน์
   เอกสารที่ดู/ตรวจบนหน้าจอยังใช้ใบเต็ม (xlTable) เหมือนเดิม
   ===================================================================== */
/* ผู้ทวนสอบ: ชื่อในแถว · แถวที่ชื่อหาย (เช่น จำลองข้อมูลใหม่หลังตรวจแล้ว) ใช้ชื่อหัวหน้างานจากประวัติเอกสารที่ตรวจชั่วโมงนั้น · ถูกตีกลับหลังตรวจ = เว้นว่าง */
function rpReviewer(date, h, r){
  if ((r._ret || r._retSh) && ((store.headSign || {})[date] || {}).st!=='ok') return ''; if (r.reviewer) return r.reviewer;
  const e = docLogOf(date).filter(x=>/^sh_ok$|_ret$/.test(x.t) && (x.hs || []).includes(h)).sort((a, b)=>String(a.at).localeCompare(String(b.at))).pop();
  return e && e.t==='sh_ok' ? e.by : '';
}
const RP_COLS = [   /* w = ความกว้างตามไฟล์ · fmt = [ทศนิยม, ใส่จุลภาค] · ไม่มี v = ระบบยังไม่ได้เก็บค่านี้ เว้นว่างไว้ */
  { w:9,     v:(r,h)=>fmtDate(calDate(_date,h)), all:1 },
  { w:7.5,   v:(r,h)=>h, all:1 },
  { w:12.6,  v:r=>r.material },              /* ขยายวัตถุดิบ/ผู้ทวนสอบให้อยู่บรรทัดเดียว (ลดจาก Time, NaOH, HCl) ความกว้างรวมเท่าไฟล์เดิม */
  { w:11.89, v:r=>r.m1e, fmt:[3,1] },        /* Meter 1 (T245) = เลขมิเตอร์สิ้นสุดชั่วโมง */
  { w:8.33,  v:r=>r.flow103, fmt:[1,1] },
  { w:12.22, v:r=>r.brand },
  { w:11.11, v:r=>V('actual', r), fmt:[1,0] },   /* Alpha amylase ที่ใช้จริง (ก่อน − หลัง) */
  { w:9.31,  v:r=>r.naohL || V('naoh', r), fmt:[2,0] },   /* NaOH: ลิตรที่พนักงานกรอก · ยังไม่กรอก = แสดง Open/Close */
  { w:9.31,  v:r=>r.hclL || V('hcl', r), fmt:[2,0] },     /* HCl: เหมือน NaOH */
  { w:9,     v:r=>r.lvl104, fmt:[3,1] },
  { w:9,     v:r=>r.flow104, fmt:[1,1] },
  { w:9,     v:r=>r.m2e, fmt:[1,1] },        /* Meter 104 = เลขมิเตอร์สิ้นสุดชั่วโมง */
  { w:11.44, v:r=>r.recorder },
  { w:11.39, v:(r,h)=>rpReviewer(_date, h, r) },
  { w:9.89,  v:r=>r.remark },
];
const RP_H1 = ['Date','Time','วัตถุดิบ','Meter 1 (T245)','Flow','Alpha amylase','','NaOH','HCl','ระดับถัง','Flow','Meter 104','ผู้บันทึก','ผู้ทวนสอบ','Remark'];
const RP_H2 = ['','','','','m³ / hr','Brand','Liter','Liter','Liter','m3','(m³ / hr)','','','',''];
const rpFmt = (n, [dp, comma]) => comma ? n.toLocaleString('en-US', { minimumFractionDigits:dp, maximumFractionDigits:dp }) : n.toFixed(dp);
/* ค่า 24 ชั่วโมง: แต่ละช่อง = { t:ข้อความ, n:ตัวเลขจริง, fmt } */
function rpRows(date){
  const rows = getDoc(date).rows; _date = date;
  return HOURS.map(h=>{ const r = rows[h] || {}, any = hasData(r); _h = h;
    return RP_COLS.map(c=>{ const v = c.v && (any || c.all) ? c.v(r, h) : ''; if (v==null || v==='') return { t:'' };
      const n = c.fmt ? num(v) : null; return n==null ? { t:String(v) } : { t:rpFmt(n, c.fmt), n, fmt:c.fmt }; }); });
}
/* sig = { name, at, sig:ภาพลายเซ็น } ของหัวหน้าแผนกที่ตรวจแล้ว · ไม่มี = เว้นว่างให้ลงชื่อ */
function rpHtml(date, sig){
  const tot = RP_COLS.reduce((a,c)=>a+c.w,0), two = [0,1,2,3,11,12,13,14];
  const h1 = RP_H1.map((t,i)=> i===6 ? '' : `<th${two.includes(i) ? ' rowspan="2"' : i===5 ? ' colspan="2"' : ''}${i===9 || i===10 ? ' class="rp-nb"' : ''}>${t}</th>`).join('');
  const h2 = RP_H2.map((t,i)=> two.includes(i) ? '' : `<th${i===9 || i===10 ? ' class="rp-nt"' : ''}>${t}</th>`).join('');
  const mm = t => `<tr class="rp-mm"><td>${t}</td>${'<td></td>'.repeat(14)}</tr>`;
  return `<div class="rpg"><table class="rp"><colgroup>${RP_COLS.map(c=>`<col style="width:${(c.w/tot*100).toFixed(3)}%">`).join('')}</colgroup><thead>
    <tr class="rp-t"><td rowspan="2" class="rp-lg"><img src="${XL_LOGO}" alt="โลโก้บริษัท"></td><td colspan="3" class="rp-nb">บริษัท เจ้าคุณเกษตรพืชผล จำกัด</td><th colspan="10" class="rp-nb">บันทึกข้อมูล WIP 1</th><th class="rp-nb">รหัสเอกสาร</th></tr>
    <tr class="rp-t"><td colspan="3" class="rp-nt">แผนกโรงน้ำเชื่อม</td><th colspan="10" class="rp-nt">Date ${fmtDate(date)}</th><th class="rp-nt">${esc(docCode())}</th></tr>
    <tr>${h1}</tr><tr>${h2}</tr>${mm('Min')}${mm('Max')}</thead>
    <tbody>${rpRows(date).map(r=>`<tr>${r.map(c=>`<td>${esc(c.t)}</td>`).join('')}</tr>`).join('')}</tbody></table>
    <div class="rpf"><div class="rp-rem"><span>หมายเหตุ :</span><i></i><i></i></div>
      <div class="rp-sg"><b>ลงชื่อ</b><span class="rp-ln">${sig && sig.sig ? `<img src="${sig.sig}" alt="">` : ''}</span><b>หัวหน้าแผนก</b>${sig ? `<small>${esc(sig.name)}${sig.at ? ' · '+esc(sig.at) : ''}</small>` : ''}</div></div></div>`;
}
const rpName = dates => `WIP1_${docCode()}_${dates[0]}${dates.length>1 ? '_ถึง_'+dates[dates.length-1] : ''}`;
/* พิมพ์: 1 ใบ ต่อ 1 หน้า A4 แนวนอน */
function rpPrint(dates, sigOf){
  const box = document.createElement('div'); box.style.cssText = 'position:absolute;left:-100000px;top:0';
  box.innerHTML = dates.map(d=>rpHtml(d, sigOf && sigOf(d))).join(''); document.body.appendChild(box);
  box.querySelectorAll('.rpg').forEach(p=>{ const z = 715 / p.offsetHeight; if (z < 1) p.style.zoom = z.toFixed(3); });   /* หมายเหตุยาว: ย่อให้จบใน 1 หน้า */
  $('#print').innerHTML = box.innerHTML; box.remove();
  prtRun(rpName(dates));
}
/* กดส่งออก PDF → ตัวอย่างในแอปก่อน แล้วค่อยพิมพ์หรือบันทึก (js/paper/print.js) */
function rpOpen(dates, sigOf){
  prtOpen({ title:'บันทึกข้อมูล WIP 1', sub:`วันผลิต ${dates.map(fmtDate).join(', ')} · ${docCode()}`, name:rpName(dates), pages:dates.map(d=>rpHtml(d, sigOf && sigOf(d))),
    print:()=>rpPrint(dates, sigOf), pdf:()=>rpPdf(dates, sigOf) });
}
let rpBusy = false;
async function rpPdf(dates, sigOf){
  if (rpBusy) return; rpBusy = true; toast('กำลังสร้างไฟล์ PDF…');
  try {
    await loadJs('https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js');
    await loadJs('https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js');
    const pdf = new window.jspdf.jsPDF({ orientation:'landscape', unit:'mm', format:'a4' }), W = 297-16, H = 210-16;
    for (let i = 0; i < dates.length; i++){
      if (dates.length > 1) toast(`กำลังสร้าง PDF… ใบที่ ${i+1}/${dates.length}`);
      const host = document.createElement('div'); host.style.cssText = 'position:absolute;left:-100000px;top:0;background:#fff';
      host.innerHTML = rpHtml(dates[i], sigOf && sigOf(dates[i])); document.body.appendChild(host);
      try { const cv = await html2canvas(host, { scale:3, backgroundColor:'#fff', useCORS:true }); let w = W, h = cv.height * W / cv.width; if (h > H){ h = H; w = cv.width * H / cv.height; }
        if (i) pdf.addPage(); pdf.addImage(cv, 'JPEG', 8 + (W-w)/2, 8, w, h, undefined, 'FAST'); }
      finally { host.remove(); }
    }
    await saveFile(rpName(dates) + '.pdf', pdf.output('blob'));
  } catch (e){ console.error(e); toast('สร้าง PDF ไม่สำเร็จ'); }
  finally { rpBusy = false; }
}
/* Excel: ขนาดคอลัมน์ เส้น ตัวอักษร (Angsana New 14) ตามชีต WIP 1 */
async function rpXlsx(date, sig){
  const fonts = ['<font><sz val="14"/><name val="Angsana New"/><family val="1"/></font>', '<font><b/><sz val="14"/><name val="Angsana New"/><family val="1"/></font>', '<font><b/><sz val="14"/><color rgb="FFFF0000"/><name val="Angsana New"/><family val="1"/></font>'];
  const borders = ['<border><left/><right/><top/><bottom/><diagonal/></border>'], bIx = {}, xfs = ['<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>'], xIx = {}, fmts = [], fIx = {};
  const B = { m:'medium', t:'thin', h:'hair' };
  const bid = k => { if (k==='----') return 0; if (bIx[k]==null){ bIx[k] = borders.length; borders.push('<border>' + ['left','right','top','bottom'].map((s,i)=>k[i]==='-' ? `<${s}/>` : `<${s} style="${B[k[i]]}"><color auto="1"/></${s}>`).join('') + '<diagonal/></border>'); } return bIx[k]; };
  const nid = f => { if (!f) return 0; const c = (f[1] ? '#,##0' : '0') + (f[0] ? '.'+'0'.repeat(f[0]) : ''); if (fIx[c]==null){ fIx[c] = 164 + fmts.length; fmts.push(`<numFmt numFmtId="${fIx[c]}" formatCode="${c}"/>`); } return fIx[c]; };
  const S1 = (font, b, o={}) => { const k = [font, b, o.nf||'', o.ha||'center', o.wrap||0].join('|'); if (xIx[k]==null){ xIx[k] = xfs.length;
    xfs.push(`<xf numFmtId="${nid(o.nf)}" fontId="${font}" fillId="0" borderId="${bid(b)}" xfId="0" applyNumberFormat="1" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="${o.ha||'center'}" vertical="center"${o.wrap ? ' wrapText="1"' : ''}/></xf>`); } return xIx[k]; };
  const N = 15, g = [], put = (R, C, s, t, n) => { (g[R] = g[R] || [])[C] = { s, t, n }; };
  const span = (R, a, b, font, top, bot, t) => { for (let c=a; c<=b; c++) put(R, c, S1(font, (c===a?'m':'-')+(c===b?'m':'-')+top+bot), c===a ? t : ''); };
  put(0,0,S1(0,'m-m-')); put(1,0,S1(0,'m--m'));
  span(0,1,3,0,'m','-','บริษัท เจ้าคุณเกษตรพืชผล จำกัด'); span(1,1,3,0,'-','m','แผนกโรงน้ำเชื่อม');
  span(0,4,13,1,'m','-','บันทึกข้อมูล WIP 1'); span(1,4,13,1,'-','m','Date ' + fmtDate(date));
  span(0,14,14,1,'m','-','รหัสเอกสาร'); span(1,14,14,1,'-','m',docCode());
  RP_H1.forEach((t,c)=>{ const lv = c===9 || c===10; put(2,c,S1(1, lv ? 'mmm-' : 'mmmm'),t); put(3,c,S1(1, lv ? 'mm-m' : 'mmmm'),RP_H2[c]); });
  ['Min','Max'].forEach((t,i)=>{ for (let c=0;c<N;c++) put(4+i,c,S1(c ? 0 : 2,'mmmm'),c ? '' : t); });
  const rows = rpRows(date);
  rows.forEach((r,i)=>r.forEach((c,j)=>put(6+i,j,S1(0,(j===0?'m':'t')+(j===N-1?'m':'t')+(i?'h':'-')+(i===rows.length-1?'m':'h'),{ nf:c.fmt, wrap:j===N-1 }),c.t,c.n)));
  const L = 6 + rows.length, dot = '…' + '.'.repeat(155), left = S1(0,'----',{ ha:'left' }), bold = S1(1,'----'), line = S1(0,'---t');
  put(L,0,left,'หมายเหตุ :'); put(L,1,left,dot); put(L+1,1,left,dot);
  put(L+1,9,bold,'ลงชื่อ'); for (let c=10;c<14;c++) put(L+1,c,line,c===10 && sig ? `${sig.name}${sig.at ? ' ('+sig.at+')' : ''}` : ''); put(L+1,14,S1(1,'----',{ ha:'left' }),'หัวหน้าแผนก');
  const merges = ['B1:D1','E1:N1','B2:D2','E2:N2','F3:G3','A3:A4','B3:B4','C3:C4','D3:D4','L3:L4','M3:M4','N3:N4','O3:O4',`K${L+2}:N${L+2}`];
  const lines = ri => { const r = rows[ri-6]; return r ? Math.max(1, Math.ceil(r[N-1].t.length / 11)) : 1; };   /* หมายเหตุยาว: เพิ่มความสูงแถว */
  const xml = g.map((r,ri)=>`<row r="${ri+1}" ht="${ri<2 ? 20.1 : 18 * lines(ri)}" customHeight="1">${r.map((x,c)=>{ const ref = colName(c)+(ri+1);
    return x.n!=null ? `<c r="${ref}" s="${x.s}"><v>${x.n}</v></c>` : x.t ? `<c r="${ref}" s="${x.s}" t="inlineStr"><is><t xml:space="preserve">${xmlEsc(x.t)}</t></is></c>` : `<c r="${ref}" s="${x.s}"/>`; }).join('')}</row>`).join('');
  const X = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n', NS = 'http://schemas.openxmlformats.org/', RL = NS+'officeDocument/2006/relationships', CT = 'application/vnd.openxmlformats-officedocument.';
  const rel = a => X + `<Relationships xmlns="${NS}package/2006/relationships">${a.map(([t,to],i)=>`<Relationship Id="rId${i+1}" Type="${RL}/${t}" Target="${to}"/>`).join('')}</Relationships>`;
  const logo = await logoPng(), E = 9525;
  const files = [
    ['[Content_Types].xml', X + `<Types xmlns="${NS}package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Override PartName="/xl/workbook.xml" ContentType="${CT}spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="${CT}spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="${CT}spreadsheetml.styles+xml"/>${logo ? `<Override PartName="/xl/drawings/drawing1.xml" ContentType="${CT}drawing+xml"/>` : ''}</Types>`],
    ['_rels/.rels', rel([['officeDocument','xl/workbook.xml']])],
    ['xl/workbook.xml', X + `<workbook xmlns="${NS}spreadsheetml/2006/main" xmlns:r="${RL}"><sheets><sheet name="WIP 1" sheetId="1" r:id="rId1"/></sheets></workbook>`],
    ['xl/_rels/workbook.xml.rels', rel([['worksheet','worksheets/sheet1.xml'],['styles','styles.xml']])],
    ['xl/worksheets/sheet1.xml', X + `<worksheet xmlns="${NS}spreadsheetml/2006/main" xmlns:r="${RL}"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><dimension ref="A1:O${g.length}"/><sheetViews><sheetView showGridLines="0" workbookViewId="0"/></sheetViews><sheetFormatPr defaultRowHeight="18"/><cols>${RP_COLS.map((c,i)=>`<col min="${i+1}" max="${i+1}" width="${(c.w*1.25).toFixed(2)}" customWidth="1"/>`).join('')}</cols><sheetData>${xml}</sheetData><mergeCells count="${merges.length}">${merges.map(m=>`<mergeCell ref="${m}"/>`).join('')}</mergeCells><printOptions horizontalCentered="1"/><pageMargins left="0.3" right="0.3" top="0.3" bottom="0.3" header="0.2" footer="0.2"/><pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="1"/>${logo ? '<drawing r:id="rId1"/>' : ''}</worksheet>`],
  ];
  files.push(['xl/styles.xml', X + `<styleSheet xmlns="${NS}spreadsheetml/2006/main">${fmts.length ? `<numFmts count="${fmts.length}">${fmts.join('')}</numFmts>` : ''}<fonts count="${fonts.length}">${fonts.join('')}</fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="${borders.length}">${borders.join('')}</borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="${xfs.length}">${xfs.join('')}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`]);
  if (logo) files.push(['xl/worksheets/_rels/sheet1.xml.rels', rel([['drawing','../drawings/drawing1.xml']])], ['xl/drawings/_rels/drawing1.xml.rels', rel([['image','../media/image1.png']])], ['xl/media/image1.png', logo.data],
    ['xl/drawings/drawing1.xml', X + `<xdr:wsDr xmlns:xdr="${NS}drawingml/2006/spreadsheetDrawing" xmlns:a="${NS}drawingml/2006/main" xmlns:r="${RL}"><xdr:oneCellAnchor><xdr:from><xdr:col>0</xdr:col><xdr:colOff>${11*E}</xdr:colOff><xdr:row>0</xdr:row><xdr:rowOff>${2*E}</xdr:rowOff></xdr:from><xdr:ext cx="${Math.round(48*logo.w/logo.h)*E}" cy="${48*E}"/><xdr:pic><xdr:nvPicPr><xdr:cNvPr id="2" name="Logo"/><xdr:cNvPicPr><a:picLocks noChangeAspect="1"/></xdr:cNvPicPr></xdr:nvPicPr><xdr:blipFill><a:blip r:embed="rId1"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill><xdr:spPr><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr></xdr:pic><xdr:clientData/></xdr:oneCellAnchor></xdr:wsDr>`]);
  await saveFile(rpName([date]) + '.xlsx', zipStore(files));
}
/* ปุ่มเดิมทุกจุดเรียกชื่อเหล่านี้ */
const exportPdf = date => rpOpen([date]);
const exportPdfMany = dates => dates.length===1 ? rpOpen(dates) : inArtifact ? rpPdf(dates) : rpPrint(dates);   /* หลายใบ: กดจากหน้าดูเต็มหน้า/พิมพ์ ซึ่งเห็นตัวอย่างอยู่แล้ว */
const exportXlsx = date => rpXlsx(date);
