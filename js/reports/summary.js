/* =====================================================================
   สรุปผล WIP1 · ตามชีต "Summary WIP1" และ "Performance" ในไฟล์ Excel
   ===================================================================== */
const YIELD = { target:100, min:98, max:102 };   /* Performance!C2 = 100 · Summary WIP1!I11:J11 = 98–102 */
let sumDate = '';
function sumData(date){
  const s = summarize(date), rows = getDoc(date).rows;
  _date = date;
  const vals = k => HOURS.map(h=>{ const r = rows[h]; if (!hasData(r)) return null; _h = h; const f = F[k]; const v = f.calc ? f.calc(r, h) : num(r[k]); return typeof v==='number' && isFinite(v) ? v : null; });
  const mm = k => { const v = vals(k).filter(x=>x!=null && x>0); return v.length ? [Math.min(...v), Math.max(...v)] : [null, null]; };
  const batches = new Set(HOURS.map(h=>{ const r = rows[h]; if (!hasData(r)) return ''; _h = h; return V('frBatch', r); }).filter(Boolean));
  const yld = s.tds103 ? s.tds104 / s.tds103 * 100 : null;
  return { s, yld, batches: batches.size, mm, vals };
}
/* Performance!F2 */
function verdictOf(d){
  const s = d.s, ph = s.phqc, ds = s.ds245 + s.ds104;
  if (!s.filled || d.yld==null) return { c:'n', t:'ยังไม่มีข้อมูลการผลิตของวันนี้', sub:'' };
  if (d.yld >= YIELD.target) return ph + ds === 0 ? { c:'g', t:'คุณภาพน้ำแป้งดี', sub:`%Yield ${fx(d.yld,1)}% ผ่านเป้า และพารามิเตอร์อยู่ในเกณฑ์ทั้งหมด` }
    : { c:'y', t:'Yield ผ่าน แต่พารามิเตอร์เริ่มแกว่ง', sub:`%Yield ${fx(d.yld,1)}% ผ่านเป้า ${YIELD.target}% · pH หลุด ${ph} ครั้ง · %DS หลุด ${ds} ครั้ง` };
  const why = [ph>0 && `pH หลุด ${ph} ครั้ง`, ds>0 && `%DS แกว่ง ${ds} ครั้ง`, s.recCount>0 && `มีการ Recirculate ${s.recCount} ครั้ง`, s.enzyme>0 && 'การเติม Alpha Amylase ผิดปกติ'].filter(Boolean);
  return { c:'r', t:`Yield ต่ำกว่าเกณฑ์ (${fx(d.yld,1)}%)`, sub: why.length ? 'สาเหตุหลัก: '+why.join(', ') : `ต่ำกว่าเป้า ${YIELD.target}%` };
}
/* WIP1!BR11 */
function enzNote(s){
  const a = s.actual, c = s.cal;
  if (!a && !c) return '';
  return a > c ? `เติม ${fx(a,2)} ลิตร เกิน ${fx(a-c,2)} ลิตร` : a < c ? `เติม ${fx(a,2)} ลิตร ขาด ${fx(c-a,2)} ลิตร` : `เติม ${fx(a,2)} ลิตร ตรงตามที่กำหนด`;
}
/* WIP1!BI15 รายงานประจำวัน */
function reportText(date, d){
  const s = d.s, f1 = v => v==null ? '–' : fx(v,1), [pl,ph] = d.mm('phqc'), [al,ah] = d.mm('ds245'), [bl,bh] = d.mm('ds104');
  return `รายงานผลการปฏิบัติงานประจำวันที่ ${date}
1. การผลิตและสารเคมี: ผลิตทั้งหมด ${d.batches} Batch, ยอดใช้ Enzyme รวม ${fx(s.actual,2)} ลิตร
2. Input: ทั้งสิ้น ${fx(s.tds103,2)} TDS, Output: ทั้งสิ้น ${fx(s.tds104,2)} TDS คิดเป็น %YIELD : ${d.yld==null?'–':fx(d.yld,2)} %
3. เครื่องจักร: พบการ Recirculate ทั้งสิ้น ${s.recCount} ครั้ง รวมเวลา ${Math.round(s.recMin/60)} hr.
4. สรุปความผิดปกติ (Out of Control):
   • pH หลุดเกณฑ์ ${s.phqc} ครั้ง (Min: ${f1(pl)}, Max: ${f1(ph)})
   • %DS T103 หลุดเกณฑ์ ${s.ds245} ครั้ง (Min: ${f1(al)}, Max: ${f1(ah)})
   • %DS T104 หลุดเกณฑ์ ${s.ds104} ครั้ง (Min: ${f1(bl)}, Max: ${f1(bh)})
   • เติม Alpha amylase ผิดปกติ ${s.enzyme} ครั้ง (${enzNote(s)||'–'})`;
}
function renderSum(){
  const today = curSlot().date, dates = [...new Set([...docDates(), ...(Object.values(getDoc(today).rows).some(hasData)?[today]:[])])].sort().reverse();
  if (!sumDate || !dates.includes(sumDate)) sumDate = dates[0] || today;
  const d = sumData(sumDate), s = d.s, st = S(), v = verdictOf(d), crit = st.crit, act = st.action;
  const yOk = d.yld!=null && d.yld>=YIELD.min && d.yld<=YIELD.max;
  const kpi = (k, val, unit, sub, chip='', cls='') => `<div class="card kpi ${cls}"><div class="kk">${k}<div class="grow"></div>${chip}</div><div class="kv">${val}<small>${unit}</small></div><div class="ks">${sub}</div></div>`;
  const kpis = [
    kpi('%Yield (T104 / T245)', d.yld==null?'–':fx(d.yld,1), '%', `เป้า ≥ ${YIELD.target}% · ช่วงปกติ ${YIELD.min}–${YIELD.max}%`, d.yld==null?'':yOk?'<span class="chip ok">ปกติ</span>':'<span class="chip warn">ตรวจสอบ</span>', 'main'),
    kpi('Input TDS (โรงแป้ง ST)', fx(s.tds103,2), 'TDS', `ปริมาตรเข้า T103 ${fx(s.m3_103,1)} m³`),
    kpi('Output TDS (โรงน้ำเชื่อม FR)', fx(s.tds104,2), 'TDS', `ปริมาตรออก T104 ${fx(s.m3_104,2)} m³`),
    kpi('จำนวน Batch (FR)', d.batches, 'batch', `บันทึกแล้ว ${s.filled}/24 ชม.`),
    kpi('Alpha amylase', fx(s.actual,2), 'ลิตร', `ตามคำนวณ ${fx(s.cal,2)} ลิตร${enzNote(s)?' · '+(s.actual>s.cal?'เกิน ':s.actual<s.cal?'ขาด ':'ตรง ')+(s.actual!==s.cal?fx(Math.abs(s.actual-s.cal),2)+' ลิตร':''):''}`),
  ].join('');
  /* Out of control (Summary WIP1 ข้อ 2 + ข้อ 4 Take Action) */
  const mmTxt = k => { const [a,b] = d.mm(k); return a==null ? '–' : `${fx(a,2)} – ${fx(b,2)}`; };
  const P = [
    { t:'pH QC (pHQC)', n:s.phqc, mm:mmTxt('phqc'), spec:`${st.phqcMin}–${st.phqcMax}`, c:crit.phqc, a:act.phqc, who:'แผนก QC' },
    { t:'%DS T103 (T245)', n:s.ds245, mm:mmTxt('ds245'), spec:`≥ ${st.ds245Min}`, c:crit.ds245, a:act.ds245, who:'แผนก ST/FR' },
    { t:'%DS T104', n:s.ds104, mm:mmTxt('ds104'), spec:`GLS ${st.glsMin}–${st.glsMax} · อื่นๆ ${st.othMin}–${st.othMax}`, c:crit.ds104, a:act.ds104, who:'แผนก QC' },
    { t:'Alpha amylase Diff', n:s.enzyme, mm:'–', spec:`±${st.diffMax} ลิตร`, c:crit.enzyme, a:act.enzyme, who:'หัวหน้ากะ' },
  ];
  const stOf = (n, c) => n===0 ? ['ผ่าน','ok'] : n>=num(c) ? ['ALARM','danger'] : ['ตกเกณฑ์','warn'];
  const oocRows = P.map(p=>{ const [lbl, cl] = stOf(p.n, p.c), pct = Math.min(100, p.n/Math.max(1,num(p.c))*100);
    return `<tr><td><b>${p.t}</b><div class="muted" style="font-size:12.5px">เกณฑ์ ${esc(p.spec)}</div></td>
      <td><span class="cnt">${p.n}</span> <span class="muted">/ ${esc(p.c)}</span><div class="bar"><i style="width:${pct}%;background:var(--${cl==='ok'?'ok':cl})"></i></div></td>
      <td class="mono">${p.mm}</td>
      <td><span class="chip ${cl}">${lbl}</span></td></tr>${p.n && p.a && p.a!=='-' ? `<tr class="actr"><td colspan="4"><div class="act"><b>${esc(p.who)}:</b> ${esc(p.a)}</div></td></tr>`:''}`; }).join('');
  const recHr = s.recMin/60, recSt = stOf(s.recCount, crit.recCount), recHSt = recHr>=num(crit.recHours) ? ['ALARM','danger'] : ['ผ่าน','ok'];
  /* แยกตามกะ */
  const rows = getDoc(sumDate).rows;
  const shRows = SHIFTS.map(sh=>{ let a=0,b=0,n=0; _date = sumDate;
    for (const h of sh.hours){ const r = rows[h]; if (!hasData(r)) continue; n++; _h = h; a += V('tds103', r)||0; b += V('tds104', r)||0; }
    const ss = shiftStat(sumDate, sh), y = a ? b/a*100 : null;
    return `<tr><td><b>${sh.name}</b> <span class="muted mono">${shRange(sh)}</span></td><td>${n}/8</td><td class="mono">${n?fx(a,2):'–'}</td><td class="mono">${n?fx(b,2):'–'}</td><td class="mono">${y==null?'–':fx(y,1)+'%'}</td><td>${ss.issues.length?`<span class="chip warn">${ss.issues.length}</span>`:n?'<span class="chip ok">0</span>':'–'}</td></tr>`; }).join('');
  /* ย้อนหลัง (Performance ข้อ 1) */
  const hist = dates.map(dt=>{ const x = sumData(dt), vv = verdictOf(x);
    return `<tr><td><button class="btn" data-sumd="${dt}" style="padding:5px 10px">${fmtDate(dt)}</button></td><td class="mono">${x.yld==null?'–':fx(x.yld,1)+'%'}</td><td class="mono">${YIELD.target}%</td><td>${x.s.phqc}</td><td>${x.s.ds245+x.s.ds104}</td><td>${x.s.recCount}</td><td>${x.s.enzyme}</td><td><span class="chip ${({g:'ok',y:'warn',r:'danger',n:''})[vv.c]}">${esc(vv.t)}</span></td></tr>`; }).join('');

  const hrs = HOURS.map(h=>h.slice(0,2));
  const ch = { id:'chSumTds', title:'TDS เข้า–ออก รายชั่วโมง', type:'bar', unit:'TDS', dp:3,
    series:[ { name:'Input T245', color:'#9CCB5B', values:d.vals('tds103') }, { name:'Output T104', color:'#145629', values:d.vals('tds104') } ] };
  const hasCh = ch.series.some(x=>x.values.some(v=>v!=null));

  $('#v-sum').innerHTML = `<div class="sumv">
    <div class="sumbar"><div><h2>สรุปผลการปฏิบัติงาน WIP1 (T103 / T104)</h2><span class="muted">ตามชีต Summary WIP1 และ Performance ในไฟล์ Excel · คำนวณจากข้อมูลที่บันทึก</span></div><div class="grow"></div>
      <label class="muted" for="sumDate">วันผลิต</label><select id="sumDate">${(dates.length?dates:[today]).map(x=>`<option value="${x}" ${x===sumDate?'selected':''}>${fmtDate(x)}${x===today?' (วันนี้)':''}</option>`).join('')}</select>
      <button class="btn" data-view="${sumDate}">ดูเอกสาร</button></div>
    <div class="verdict ${v.c}"><div class="vi"></div><div><b>${esc(v.t)}</b><span>${esc(v.sub)}</span></div></div>
    <div class="kpis">${kpis}</div>
    <div class="sumg2">
      <div class="card chart" id="chSumTds"><h3>TDS เข้า–ออก รายชั่วโมง</h3>
        <div class="cs"><span class="lg"><i class="sq" style="background:#9CCB5B"></i>Input T245 (โรงแป้ง)</span><span class="lg"><i class="sq" style="background:#145629"></i>Output T104 (โรงน้ำเชื่อม)</span></div>
        ${hasCh ? chartSvg(ch, hrs) : '<div class="dempty">ยังไม่มีข้อมูล</div>'}<div class="tip"></div></div>
      <div class="card opsec"><div class="oph"><h3>พารามิเตอร์ที่ตกเกณฑ์ (Out of Control)</h3></div>
        <table class="tb ooct"><thead><tr><th>พารามิเตอร์</th><th>ครั้ง / Alarm</th><th>Min – Max</th><th>สถานะ</th></tr></thead><tbody>${oocRows}</tbody></table></div>
    </div>
    <div class="sumg2">
      <div class="card opsec"><div class="oph"><h3>แยกตามกะ</h3></div>
        <table class="tb"><thead><tr><th>กะ</th><th>บันทึก</th><th>Input TDS</th><th>Output TDS</th><th>%Yield</th><th>ตกเกณฑ์</th></tr></thead><tbody>${shRows}</tbody></table>
        <div class="oph" style="margin:18px 0 10px"><h3>เครื่องจักร (Recirculation)</h3></div>
        <div class="minis"><div><b>${s.recCount}</b><span>ครั้ง · Alarm ≥ ${esc(crit.recCount)} </span> <span class="chip ${recSt[1]}">${recSt[0]}</span></div><div><b>${fx(recHr,1)}</b><span>ชม. รวม · Alarm ≥ ${esc(crit.recHours)} </span> <span class="chip ${recHSt[1]}">${recHSt[0]}</span></div></div></div>
      <div class="card opsec"><div class="oph"><h3>สรุปรายงานประจำวัน</h3><div class="grow"></div><button class="btn" id="btnCopyRpt">คัดลอก</button></div>
        <pre class="rpt" id="sumRpt">${esc(reportText(sumDate, d))}</pre></div>
    </div>
    <div class="card opsec"><div class="oph"><h3>ผลย้อนหลังรายวัน</h3><span class="muted">ตามชีต Performance ข้อ 1 · กดวันที่เพื่อดูสรุป</span></div>
      <table class="tb"><thead><tr><th>วันผลิต</th><th>%Yield รวม</th><th>Target</th><th>pH หลุด</th><th>%DS แกว่ง</th><th>Recirculate</th><th>Amylase ผิดปกติ</th><th>วิเคราะห์</th></tr></thead><tbody>${hist || '<tr><td colspan="8" class="muted">ยังไม่มีข้อมูล</td></tr>'}</tbody></table></div>
  </div>`;
  if (hasCh) bindTip(ch, hrs);
}
$('#v-sum').addEventListener('change', e=>{ if (e.target.id==='sumDate'){ sumDate = e.target.value; renderSum(); } });
$('#v-sum').addEventListener('click', e=>{
  const b = e.target.closest('[data-sumd]'); if (b){ sumDate = b.dataset.sumd; renderSum(); return window.scrollTo(0,0); }
  if (e.target.id==='btnCopyRpt'){
    const t = $('#sumRpt').textContent;
    (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(()=>toast('คัดลอกรายงานแล้ว'), ()=>{ const r = document.createRange(); r.selectNodeContents($('#sumRpt')); const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r); toast('เลือกข้อความแล้ว กด Ctrl+C เพื่อคัดลอก'); });
  }
});

