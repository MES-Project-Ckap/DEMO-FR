let flowOpen = false;
document.addEventListener('click', e=>{ const b = e.target.closest('[data-flowtog]'); if (!b) return;
  flowOpen = !flowOpen; const c = b.closest('.fold'); c.classList.toggle('open', flowOpen); b.setAttribute('aria-expanded', flowOpen); });
function renderBiz(){ $('#v-home').innerHTML = ''; $('#v-biz').innerHTML = bizHtml(); }
function bizHtml(){
  const today = curSlot().date, dates = [...new Set([...docDates(), SAC_X.date])].sort().reverse();
  if (!bizDate || !dates.includes(bizDate)) bizDate = dates.includes(SAC_X.date) ? SAC_X.date : dates[0];
  const w = opCalc(bizDate, HOURS), hasW = w.n > 0, X = bizDate === SAC_X.date ? SAC_X : null;

  /* ค่าที่ใช้ */
  const done = X ? X.done : [], dIn = done.reduce((a,d)=>a+d.in,0), dOut = done.reduce((a,d)=>a+d.out,0);
  const sYld = dIn ? dOut/dIn*100 : null, sl = dIn - dOut, ySpec = X && done[0] ? X.spec.find(p=>p.t===done[0].t) : null;
  const tk = X ? X.tanks : [], bal = t => t.st==='empty' ? 0 : t.in - t.out;
  const pulling = tk.filter(t=>t.st==='pull'), aging = tk.filter(t=>t.st==='age'), empty = tk.filter(t=>t.st==='empty');
  const inStock = tk.filter(t=>bal(t) > 0.0005), stock = inStock.reduce((a,t)=>a + bal(t), 0);

  /* 1) การ์ดตัวเลขหลัก 5 ใบ (แถบบนของชีต) */
  const K = (ic, kb, kc, t, en, v, u, cls, msg, tip) => `<div class="k" title="${esc(en+' · '+tip)}"><div class="kh"><span class="ki" style="--kb:${kb};--kc:${kc}">${icBz(ic)}</span><div class="kt">${t}</div></div>
    <div class="kv">${v}<small>${u}</small></div><div class="ks ${cls}">${msg}</div></div>`;
  let yMsg = ['', 'ยังไม่มีถังที่ดึงหมด'];
  if (sYld!=null && ySpec){ const a = ySpec.n - SAC_X.tol, b = ySpec.n + SAC_X.tol;
    const rg = '';
    yMsg = sYld > b ? ['warn', `▲ <b>สูงกว่าปกติ</b>${rg}`] : sYld < a ? ['bad', `▼ <b>ต่ำกว่าปกติ</b>${rg}`] : ['ok', `✓ <b>ปกติ</b>${rg}`]; }
  const slMsg = !X || !dIn ? ['', 'ยังไม่มีถังที่ดึงหมด'] : sl < 0 ? ['warn', '⚠ ติดลบ · ตรวจมิเตอร์'] : sl/dIn*100 >= SAC_X.sludgeMax ? ['bad', `▲ เกินเกณฑ์`] : ['ok', '✓ ปกติ'];
  const kpis = [
    K('dex', '#F0EBFC', '#6A4CE2', 'ผลได้ Dextrin', 'DEXTRIN YIELD', '–', '%', '', 'รอข้อมูล WIP2', `Dextrin ÷ T245 Input · ปกติ ${SAC_X.dexSpec[0]}–${SAC_X.dexSpec[1]}%`),
    K('yld', '#E3F6EF', '#0F8A6A', 'ผลได้ถังบ่ม', 'SAC YIELD (ดึงหมด)', X&&sYld!=null ? fx(sYld,1) : '–', '%', yMsg[0], yMsg[1], 'SAC OUT ÷ SAC IN ของถังที่ดึงหมดแล้ว' + (ySpec ? ` · ช่วงปกติ ${fx(ySpec.n-SAC_X.tol,1)}–${fx(ySpec.n+SAC_X.tol,1)}%` : '')),
    K('sl',  '#FFF1E4', '#B4500F', 'ตะกอนสูญเสีย', 'SLUDGE LOSS', X&&dIn ? fx(sl,2) : '–', 'TDS', slMsg[0], slMsg[1], 'SAC IN − SAC OUT ของถังที่ดึงหมด'),
    K('pull','#E6EFFB', '#2F6FD0', 'ถังที่กำลังดึง', 'ถังที่ยังดึงอยู่', X ? pulling.length : '–', 'ถัง', '', X ? (pulling.map(t=>`ถัง ${t.no} · ${t.t}`).join(', ') || 'ไม่มีถังที่กำลังดึง') : 'ไม่มีข้อมูล', 'ถังที่ดึงออกไปแล้วบางส่วน'),
    K('stk', '#E6F4EA', '#1E7A3C', 'คงเหลือในถังบ่ม', 'STOCK SAC', X ? fx(stock,2) : '–', 'TDS', '', X ? `${inStock.length} ถัง` : 'ไม่มีข้อมูล', 'ยอดคงเหลือรวมทุกถัง (ชีต Balance)'),
  ].join('');

  /* 2) เส้นทางน้ำแป้งของวัน */
  const ST = (n, l, sub, v, nx) => `<div class="step ${v!=null?'done':''} ${v!=null&&nx!=null?'lnk':''}"><span class="sn">${n}</span><span class="sl">${l}<small>${sub}</small></span><span class="sv ${v==null?'na':''}">${v==null?'รอข้อมูล':fx(v,2)+'<small>TDS</small>'}</span></div>`;
  const sv = [hasW ? w.tds103 : null, hasW ? w.tds104 : null, null, X ? X.sacIn : null, X ? X.sacOut : null];
  const steps = `<div class="steps">
    ${ST(1,'รับน้ำแป้ง','T245 Input', sv[0], sv[1])}
    ${ST(2,'ผ่านถัง T104','T104 Input', sv[1], sv[2])}
    ${ST(3,'Dextrin','WIP2 · มิเตอร์ 411', sv[2], sv[3])}
    ${ST(4,'เข้าถังบ่ม','SAC IN', sv[3], sv[4])}
    ${ST(5,'ดึงออกเป็นน้ำเชื่อม','SAC OUT', sv[4], null)}
  </div>`;

  /* 3) แยกตามชนิดน้ำเชื่อม: การ์ดละชนิด */
  const types = X ? X.types : [], tmx = Math.max(1, ...types.flatMap(t=>[t.in,t.out,t.stock]));
  const tyRows = `<div class="tyc">${types.map(t=>{ const sp = X.spec.find(p=>p.t===t.t), d = done.find(x=>x.t===t.t), a = sp.n - SAC_X.tol, b = sp.n + SAC_X.tol;
    const stt = !d ? ['na','รอข้อมูล'] : d.yld>b ? ['warn','▲ สูงกว่าปกติ'] : d.yld<a ? ['bad','▼ ต่ำกว่าปกติ'] : ['ok','✓ ปกติ'];
    const m = (c, l, v) => `<div class="vb" title="${l} ${v>0?fx(v,3):'–'} TDS"><span class="col"><b>${v>0?fx(v,2):'–'}</b>${v>0?`<i style="height:${Math.max(2,v/tmx*82)}%;background:var(${c})"></i>`:''}</span><span class="tl">${l}</span></div>`;
    return `<div class="tyk"><div class="tyh"><div><b>${esc(t.t)}</b><span>${esc(sp.p)}</span></div><span class="tyst ${stt[0]}">${stt[1]}</span></div>
      <div class="tym">${m('--s1','เข้าถัง',t.in)}${m('--s2','ดึงออก',t.out)}${m('--s3','คงเหลือ',t.stock)}</div>
      <div class="tyy"><span>ผลได้ <b>${d?fx(d.yld,1)+'%':'–'}</b></span><span>ปกติ ${fx(a,1)}–${fx(b,1)}%</span></div></div>`; }).join('')}</div>`;
  const tbl = '';

  /* 4) ถังบ่ม แบ่งตามสถานะ */
  const TS = { pull:['กำลังดึงออก','#8CC63F','#EEF8D8','#3F6212'], age:['บ่มอยู่','#145629','#E3EEE6','#145629'], empty:['ว่าง','#A9B4A3','#F1F3EF','#6B7466'] };
  const tks = X ? [...pulling, ...aging, ...empty] : [];
  const tkRow = t => { const [lbl, c, bg, fg] = TS[t.st], b = bal(t), pct = t.in ? Math.max(0, Math.min(100, b/t.in*100)) : 0;
    const note = t.st==='pull' ? `ดึงไปแล้ว ${fx(100-pct,0)}%` : t.st==='empty' ? `ผลได้ ${fx(t.yld,1)}%` : '–';
    return `<tr style="--tc:${c};--tb:${bg};--tc2:${fg}"><td class="tno">ถัง ${t.no}</td><td>${esc(t.t)}</td><td><span class="tst">${lbl}</span></td>
      <td class="n">${fx(b,2)}</td><td class="n">${fx(pct,0)}%</td>
      <td class="n">${t.m3}</td><td class="muted">${note}</td></tr>`; };
  const tkSum = X ? `<div class="tksum">${[['pull',pulling],['age',aging],['empty',empty]].map(([k,l])=>`<span style="--tc:${TS[k][1]}"><i></i>${TS[k][0]} <b>${l.length}</b></span>`).join('')}</div>` : '';
  const tankHtml = X ? `<table class="tkt"><thead><tr><th>ถัง</th><th>ชนิด</th><th>สถานะ</th><th class="n">คงเหลือ (TDS)</th><th class="n">คงเหลือ (%)</th><th class="n">ขนาด (m³)</th><th>หมายเหตุ</th></tr></thead><tbody>${tks.map(tkRow).join('')}</tbody></table>`
    : '<div class="dempty">ยังไม่มีข้อมูลถังบ่ม</div>';

  return `<div class="bz">
    <div class="bzk">${kpis}</div>
    <div class="card bzsec fold ${flowOpen?'open':''}"><button type="button" class="oph foldh" data-flowtog aria-expanded="${flowOpen}"><span class="secno">1</span><h3>น้ำแป้งวันนี้ไปไหนบ้าง</h3><span class="muted">จากโรงแป้ง → ถังบ่ม → น้ำเชื่อม</span><span class="grow"></span><span class="chev"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg></span></button><div class="foldb">${steps}</div></div>
    <div class="card bzsec"><div class="oph"><span class="secno">2</span><h3>แยกตามชนิดน้ำเชื่อม</h3><span class="muted">หน่วย TDS</span></div>
      ${X ? tyRows + tbl : '<div class="dempty">ยังไม่มีข้อมูลถังบ่มของวันนี้</div>'}</div>
    <div class="card bzsec"><div class="oph"><span class="secno">3</span><h3>ถังบ่ม</h3><span class="muted">${X?`${tk.length} ถัง`:''}</span><div class="grow"></div>${tkSum}</div>${tankHtml}</div>
  </div>`;
}
document.addEventListener('change', e=>{ if (e.target.id==='bizDate'){ bizDate = e.target.value; view==='home' ? renderHome() : renderBiz(); } });


