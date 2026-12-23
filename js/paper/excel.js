/* =====================================================================
   ส่งออก Excel (.xlsx): สร้างจากตารางเอกสารแบบใบ WIP1 · ค่าตัวเลขเป็นตัวเลขจริงพร้อมรูปแบบตามไฟล์ต้นฉบับ
   ===================================================================== */
const CRC_T = (()=>{ const t = new Uint32Array(256); for (let n=0;n<256;n++){ let c=n; for (let k=0;k<8;k++) c = c&1 ? 0xEDB88320^(c>>>1) : c>>>1; t[n]=c>>>0; } return t; })();
function crc32(u){ let c = 0xFFFFFFFF; for (let i=0;i<u.length;i++) c = CRC_T[(c^u[i])&255]^(c>>>8); return (c^0xFFFFFFFF)>>>0; }
/* zip แบบไม่บีบอัด (store) เพียงพอสำหรับไฟล์ xlsx */
function zipStore(files){
  const enc = new TextEncoder(), parts = [], cen = []; let off = 0;
  for (const [name, data] of files){
    const nb = enc.encode(name), d = typeof data==='string' ? enc.encode(data) : data, crc = crc32(d);
    const lh = new DataView(new ArrayBuffer(30));
    lh.setUint32(0,0x04034b50,true); lh.setUint16(4,20,true); lh.setUint16(6,0x0800,true); lh.setUint16(8,0,true);
    lh.setUint16(10,0,true); lh.setUint16(12,0x21,true); lh.setUint32(14,crc,true); lh.setUint32(18,d.length,true); lh.setUint32(22,d.length,true);
    lh.setUint16(26,nb.length,true); lh.setUint16(28,0,true);
    parts.push(new Uint8Array(lh.buffer), nb, d);
    const ch = new DataView(new ArrayBuffer(46));
    ch.setUint32(0,0x02014b50,true); ch.setUint16(4,20,true); ch.setUint16(6,20,true); ch.setUint16(8,0x0800,true); ch.setUint16(10,0,true);
    ch.setUint16(12,0,true); ch.setUint16(14,0x21,true); ch.setUint32(16,crc,true); ch.setUint32(20,d.length,true); ch.setUint32(24,d.length,true);
    ch.setUint16(28,nb.length,true); ch.setUint32(42,off,true);
    cen.push(new Uint8Array(ch.buffer), nb);
    off += 30 + nb.length + d.length;
  }
  const csize = cen.reduce((a,b)=>a+b.length,0), end = new DataView(new ArrayBuffer(22));
  end.setUint32(0,0x06054b50,true); end.setUint16(8,files.length,true); end.setUint16(10,files.length,true);
  end.setUint32(12,csize,true); end.setUint32(16,off,true);
  return new Blob([...parts, ...cen, new Uint8Array(end.buffer)], { type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}
const xmlEsc = s => String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const colName = i => { let s=''; i++; while (i){ const m=(i-1)%26; s=String.fromCharCode(65+m)+s; i=Math.floor((i-1)/26); } return s; };
function argb(css){
  const m = css && css.match(/rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?/); if (!m) return '';
  if (m[4]!==undefined && +m[4]===0) return '';
  return 'FF' + [m[1],m[2],m[3]].map(x=>(+x).toString(16).padStart(2,'0')).join('').toUpperCase();
}
function xlNumFmt([dp, comma, acct]){
  const z = dp ? '.'+'0'.repeat(dp) : '';
  if (acct) return `_(* #,##0${z}_);_(* \\(#,##0${z}\\);_(* "-"?_);_(@_)`;
  return comma ? `#,##0${z}` : `0${z}`;
}
function logoPng(){
  return new Promise(res=>{
    const im = new Image();
    im.onload = ()=>{ const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight;
      c.getContext('2d').drawImage(im,0,0); c.toBlob(b=> b ? b.arrayBuffer().then(a=>res({ data:new Uint8Array(a), w:im.naturalWidth, h:im.naturalHeight })) : res(null), 'image/png'); };
    im.onerror = ()=>res(null); im.src = XL_LOGO;
  });
}
async function exportXlsx(date){
  /* วาดตารางไว้นอกจอเพื่ออ่านสี ตัวหนา ขนาดอักษร และความสูงแถวที่แสดงจริง */
  const host = document.createElement('div');
  host.style.cssText = 'position:absolute;left:-100000px;top:0';
  host.innerHTML = xlTable(date, { noLayout:true }); document.body.appendChild(host);
  const table = host.querySelector('table'), d = getDoc(date), N = XL_COLS.length;
  const fonts = ['<font><sz val="14"/><name val="Angsana New"/><family val="2"/></font>'], fills = ['<fill><patternFill patternType="none"/></fill>','<fill><patternFill patternType="gray125"/></fill>'];
  const numFmts = [], xfs = ['<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>'];
  const fontIx = {}, fillIx = {}, fmtIx = {}, xfIx = {};
  const fontId = (sz, bold, color) => { const k = `${sz}|${bold}|${color}`; if (fontIx[k]==null){ fontIx[k] = fonts.length;
    fonts.push(`<font>${bold?'<b/>':''}<sz val="${sz}"/>${color?`<color rgb="${color}"/>`:''}<name val="Angsana New"/><family val="2"/></font>`); } return fontIx[k]; };
  const fillId = c => { if (!c || c==='FFFFFFFF') return 0; if (fillIx[c]==null){ fillIx[c] = fills.length;
    fills.push(`<fill><patternFill patternType="solid"><fgColor rgb="${c}"/><bgColor indexed="64"/></patternFill></fill>`); } return fillIx[c]; };
  const fmtId = code => { if (!code) return 0; if (fmtIx[code]==null){ fmtIx[code] = 164 + numFmts.length; numFmts.push(`<numFmt numFmtId="${fmtIx[code]}" formatCode="${xmlEsc(code)}"/>`); } return fmtIx[code]; };
  const xfId = (fo, fi, bo, nf, ha, wrap) => { const k = [fo,fi,bo,nf,ha,wrap].join('|'); if (xfIx[k]==null){ xfIx[k] = xfs.length;
    xfs.push(`<xf numFmtId="${nf}" fontId="${fo}" fillId="${fi}" borderId="${bo}" xfId="0" applyFont="1" applyFill="1" applyBorder="1"${nf?' applyNumberFormat="1"':''} applyAlignment="1"><alignment horizontal="${ha}" vertical="center"${wrap?' wrapText="1"':''}/></xf>`); } return xfIx[k]; };

  const grid = [], merges = [], heights = [];
  const occupied = new Set();
  const trs = [...table.rows];
  trs.forEach((tr, ri)=>{
    heights[ri] = Math.round(tr.getBoundingClientRect().height * 0.75 * 4) / 4;
    grid[ri] = grid[ri] || [];
    const hr = tr.dataset.h, row = hr ? (d.rows[hr] || {}) : null, any = row && hasData(row);
    let c = 0;
    for (const cell of tr.cells){
      while (occupied.has(ri+','+c)) c++;
      const cs = cell.colSpan || 1, rs = cell.rowSpan || 1, st = getComputedStyle(cell);
      const red = cell.querySelector('.xr') ? 'FFFF0000' : '';
      const sz = Math.round(parseFloat(st.fontSize) * 0.75);
      const fo = fontId(sz, parseInt(st.fontWeight) >= 600, red || (argb(st.color)==='FF000000' ? '' : argb(st.color)));
      const fi = fillId(argb(st.backgroundColor));
      const bo = parseFloat(st.borderTopWidth) > 0 ? 1 : 0;
      const ha = /left|start/.test(st.textAlign) ? 'left' : /right|end/.test(st.textAlign) ? 'right' : 'center';
      const cl = cell.cloneNode(true); cl.querySelectorAll('br').forEach(b=>b.replaceWith('\n')); cl.querySelectorAll('img').forEach(i=>i.remove());
      let text = cl.textContent.replace(/ /g,' '), val = null, nf = 0;
      /* แถวข้อมูล: ใช้ค่าจริงเป็นตัวเลข (ไม่ใช่ข้อความที่ปัดแล้ว) */
      if (row && c < N){
        const f = FIELDS[c], col = XL_COLS[c]; _date = date; _h = hr;
        if (f.k==='calDate'){ const [y,m,dd] = calDate(date,hr).split('-').map(Number); val = (Date.UTC(y,m-1,dd) - Date.UTC(1899,11,30)) / 864e5; nf = fmtId('mm-dd-yy'); }
        else if (any && (XL_FMT[col] || col==='AB' || col==='AQ')){
          const v = f.calc ? f.calc(row,hr) : row[f.k], n = typeof v==='number' ? v : num(v);
          if (n!=null && isFinite(n)){ val = n; nf = XL_FMT[col] ? fmtId(xlNumFmt(XL_FMT[col])) : 0; }
        }
      }
      const s = xfId(fo, fi, bo, nf, ha, text.includes('\n') || st.whiteSpace==='normal' ? 1 : 0);
      for (let dr=0; dr<rs; dr++) for (let dc=0; dc<cs; dc++){
        const R = ri+dr, C = c+dc; occupied.add(R+','+C); grid[R] = grid[R] || [];
        grid[R][C] = (dr||dc) ? { s } : { s, text, val };
      }
      if (cs>1 || rs>1) merges.push(`${colName(c)}${ri+1}:${colName(c+cs-1)}${ri+rs}`);
      c += cs;
    }
  });
  host.remove();

  /* สรุป Out of Control / Take Action ใต้ตาราง (เหมือนท้ายเอกสาร PDF) */
  const tmp = document.createElement('div'); tmp.innerHTML = summaryText(date);
  const sumRows = [...tmp.children].map(e=>e.textContent.replace(/\s+/g,' ').trim());
  const sumStyle = xfId(fontId(14,0,''), 0, 0, 0, 'left', 0);
  grid.push([]); heights.push(0);
  sumRows.forEach(t=>{ grid.push([{ s:sumStyle, text:t }]); heights.push(0); });

  const rowsXml = grid.map((r, ri)=>{
    const cells = (r||[]).map((x, ci)=>{
      if (!x) return '';
      const ref = colName(ci)+(ri+1);
      if (x.val!=null) return `<c r="${ref}" s="${x.s}"><v>${x.val}</v></c>`;
      if (x.text) return `<c r="${ref}" s="${x.s}" t="inlineStr"><is><t xml:space="preserve">${xmlEsc(x.text)}</t></is></c>`;
      return `<c r="${ref}" s="${x.s}"/>`;
    }).join('');
    return `<row r="${ri+1}"${heights[ri]?` ht="${heights[ri]}" customHeight="1"`:''}>${cells}</row>`;
  }).join('');

  const logo = await logoPng();
  const sheet = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><dimension ref="A1:${colName(N-1)}${grid.length}"/>
<sheetViews><sheetView workbookViewId="0" zoomScale="85"><pane xSplit="2" ySplit="7" topLeftCell="C8" activePane="bottomRight" state="frozen"/></sheetView></sheetViews>
<sheetFormatPr defaultRowHeight="20.25"/>
<cols>${XL_W.map((w,i)=>`<col min="${i+1}" max="${i+1}" width="${w}" customWidth="1"/>`).join('')}</cols>
<sheetData>${rowsXml}</sheetData>
<mergeCells count="${merges.length}">${merges.map(m=>`<mergeCell ref="${m}"/>`).join('')}</mergeCells>
<pageMargins left="0.25" right="0.25" top="0.5" bottom="0.5" header="0.3" footer="0.3"/>
<pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/>
${logo?'<drawing r:id="rId1"/>':''}</worksheet>`;
  const styles = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
${numFmts.length?`<numFmts count="${numFmts.length}">${numFmts.join('')}</numFmts>`:''}
<fonts count="${fonts.length}">${fonts.join('')}</fonts>
<fills count="${fills.length}">${fills.join('')}</fills>
<borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left style="thin"><color auto="1"/></left><right style="thin"><color auto="1"/></right><top style="thin"><color auto="1"/></top><bottom style="thin"><color auto="1"/></bottom><diagonal/></border></borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="${xfs.length}">${xfs.join('')}</cellXfs>
<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`;
  const E = 9525, files = [
    ['[Content_Types].xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${logo?'<Override PartName="/xl/drawings/drawing1.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/>':''}</Types>`],
    ['_rels/.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ['xl/workbook.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="WIP1" sheetId="1" r:id="rId1"/></sheets><definedNames><definedName name="_xlnm.Print_Titles" localSheetId="0">WIP1!$1:$7</definedName></definedNames></workbook>`],
    ['xl/_rels/workbook.xml.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`],
    ['xl/styles.xml', styles],
    ['xl/worksheets/sheet1.xml', sheet],
  ];
  if (logo){
    files.push(['xl/worksheets/_rels/sheet1.xml.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/drawing" Target="../drawings/drawing1.xml"/></Relationships>`]);
    files.push(['xl/drawings/drawing1.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><xdr:oneCellAnchor><xdr:from><xdr:col>0</xdr:col><xdr:colOff>${22*E}</xdr:colOff><xdr:row>0</xdr:row><xdr:rowOff>${3*E}</xdr:rowOff></xdr:from><xdr:ext cx="${48*E}" cy="${57*E}"/><xdr:pic><xdr:nvPicPr><xdr:cNvPr id="2" name="Logo"/><xdr:cNvPicPr><a:picLocks noChangeAspect="1"/></xdr:cNvPicPr></xdr:nvPicPr><xdr:blipFill><a:blip r:embed="rId1"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill><xdr:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${48*E}" cy="${57*E}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr></xdr:pic><xdr:clientData/></xdr:oneCellAnchor></xdr:wsDr>`]);
    files.push(['xl/drawings/_rels/drawing1.xml.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/image1.png"/></Relationships>`]);
    files.push(['xl/media/image1.png', logo.data]);
  }
  await saveFile(`WIP1_${docCode()}_${date}.xlsx`, zipStore(files));
}

