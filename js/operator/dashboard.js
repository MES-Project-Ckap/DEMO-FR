/* ---------- แดชบอร์ดพนักงาน (ออกแบบใหม่): ทำอะไรตอนนี้ · ชั่วโมงในกะ · ค่าคุณภาพ · หมายเหตุ ---------- */
let opDemo = false;
/* สรุปตามชีต Summary WIP1 แต่คิดเฉพาะชั่วโมงที่เลือก (กะนี้ หรือ ทั้งวันผลิต) */
const OPQ = ['phqc','ds245','ds104','diff'];
function opCalc(date, hours){
  _date = date;
  const rows = getDoc(date).rows, o = { n:0, tds103:0, tds104:0, m3_103:0, m3_104:0, actual:0, cal:0, rec:0, recMin:0, q:{} };
  OPQ.forEach(k=>o.q[k] = { n:0, last:null, h:'' });
  for (const h of hours){
    const r = rows[h]; if (!hasData(r)) continue; o.n++;
    for (const k of ['tds103','tds104','m3_103','m3_104','actual','cal']){ _h = h; o[k] += V(k, r) || 0; }
    if (r.recStatus==='ReCirculate'){ o.rec++; _h = h; o.recMin += V('recDur', r) || 0; }
    for (const k of OPQ){
      _h = h; const f = F[k], v = f.calc ? f.calc(r, h) : num(r[k]);
      if (typeof v==='number' && isFinite(v)){ o.q[k].last = v; o.q[k].h = h; }
      if (warnOf(f, r, h)) o.q[k].n++;
    }
  }
  o.yld = o.tds103 ? o.tds104 / o.tds103 * 100 : null;
  return o;
}
function renderHomeOp(){
  const { date:today, hour } = curSlot(), cs = shiftOf(hour);
  const st = shiftStat(today, cs), ho = handOf(today, cs.id);
  const p = prevShift(today, cs.id), ph = handOf(p.date, p.sh.id);
  const saved = hasData(getDoc(today).rows[hour]), lastHour = cs.hours[7]===hour, end = slotEnd(cs.hours[7]);
  const S_ = S(), crit = S_.crit, acts = S_.action || {};

  /* 1) ตอนนี้ต้องทำ: เลือกเรื่องสำคัญที่สุดเรื่องเดียว */
  let a;
  if (ph && !ph.recvBy && hcOk(ph)) a = { t:'warn', i:'⇄', k:'ตอนนี้ต้องทำ', b:`รับกะจาก${p.sh.name}`, s:`ส่งโดย ${ph.by} · อ่านหมายเหตุแล้วกดรับกะ`, btn:`<button class="btn primary big" data-ho="recv|${p.date}|${p.sh.id}">ดูและรับกะ ›</button>` };
  else if (!saved) a = { t:'warn', i:'✎', k:'ตอนนี้ต้องทำ', b:`บันทึกชั่วโมง ${hour}–${slotEnd(hour)}`, s:`เหลือเวลา ${minsLeft()} นาที`, btn:`<button class="btn primary big" data-go2="entry">บันทึกเลย ›</button>` };
  else if (lastHour && !ho) a = { t:'info', i:'⇆', k:'ตอนนี้ต้องทำ', b:'ส่งกะให้กะถัดไป', s:`กะจบเวลา ${end} น.`, btn:`<button class="btn primary big" data-ho="send|${today}|${cs.id}">ส่งกะ ›</button>` };
  else a = { t:'ok', i:'✓', k:'เรียบร้อย', b:`บันทึกชั่วโมง ${hour}–${slotEnd(hour)} แล้ว`, s:`แก้ไขได้ตลอดวัน`, btn:`<button class="btn big" data-go2="entry">ดู / แก้ไข</button>` };
  const act = `<div class="opact ${a.t}"><div class="oai">${a.i}</div><div class="oat"><small>${a.k}</small><b>${esc(a.b)}</b><span>${esc(a.s)}</span></div>${a.btn}</div>`;

  /* หมายเหตุจากกะก่อน */
  const note = `<div class="card opsec opnote"><div class="oph"><h3>หมายเหตุจากกะก่อน</h3><span class="muted">${esc(p.sh.name)}</span></div>
    ${ph ? `<div class="nbox">${ph.note ? esc(ph.note) : '<span class="muted">(ไม่มีหมายเหตุ)</span>'}</div><div class="nmeta">ส่งโดย ${esc(ph.by)}${ph.recvBy ? ' · ✓ รับกะโดย '+esc(ph.recvBy) : ''}</div>`
         : `<div class="empty">กะก่อนยังไม่ได้ส่งกะ</div>`}
    <div class="nact">${ho ? `<span class="chip ok">✓ ส่งกะแล้ว</span><button class="btn" data-ho="send|${today}|${cs.id}">แก้บันทึกส่งกะ</button>` : `<button class="btn" data-ho="send|${today}|${cs.id}">ส่งกะ</button>`}</div></div>`;

  /* ข้อมูลที่ใช้แสดง (เดโม: ถ้ากะนี้ยังไม่มีข้อมูล ดูตัวอย่างจาก Excel ได้) */
  const demoOk = !st.rec && store.docs[SAMPLE_DATE] && Object.values(store.docs[SAMPLE_DATE].rows).some(hasData);
  if (!demoOk) opDemo = false;
  const vDate = opDemo ? SAMPLE_DATE : today, vSh = opDemo ? SHIFTS[0] : cs, vst = opDemo ? shiftStat(SAMPLE_DATE, SHIFTS[0]) : st;
  const demo = opDemo ? `<div class="opdemo">กำลังดูตัวอย่างจาก Excel (วันผลิต ${fmtDate(SAMPLE_DATE)})<div class="grow"></div><button class="btn" data-opdemo="0">กลับไปข้อมูลจริง</button></div>`
    : demoOk ? `<div class="opdemo">กะนี้ยังไม่มีข้อมูล (เดโม)<div class="grow"></div><button class="btn" data-opdemo="1">ดูตัวอย่างจาก Excel</button></div>` : '';

  /* 4) ชั่วโมงในกะ */
  const tiles = vst.hours.map(x=>{
    if (x.has && x.iss.length) return `<div class="t bad"><span class="tm">${x.h}</span><span class="ic">!</span><small>${esc(x.iss.map(i=>i.f).join(', '))}</small></div>`;
    if (x.has) return `<div class="t ok${x.cur?' cur':''}" ${x.cur?'data-go2="entry"':''}><span class="tm">${x.h}</span><span class="ic">✓</span><small>${esc((x.r.recorder||'').split(' ')[0])}</small></div>`;
    if (x.cur) return `<button class="t cur" data-go2="entry"><span class="tm">${x.h}</span><span class="ic">●</span><small>บันทึกตอนนี้</small></button>`;
    if (x.past) return `<div class="t miss"><span class="tm">${x.h}</span><span class="ic">✕</span><small>ไม่ได้บันทึก</small></div>`;
    return `<div class="t fut"><span class="tm">${x.h}</span><span class="ic"></span><small>ยังไม่ถึง</small></div>`;
  }).join('');
  const badH = new Set(vst.issues.map(i=>i.h)).size;

  $('#v-home').innerHTML = `<div class="opd">
    ${bizHtml()}
    </div>`;
  $('#v-biz').innerHTML = '';
}

$('#v-home').addEventListener('click', e=>{
  const sj = e.target.closest('[data-scj]'); if (sj && !sj.disabled) return jumpHours(sj.dataset.hrs.split(','), sj.dataset.scj);
  const od = e.target.closest('[data-opdemo]'); if (od){ opDemo = od.dataset.opdemo==='1'; return renderHome(); }
  const g = e.target.closest('[data-go2]'); if (g) return setView(g.dataset.go2);
  const h = e.target.closest('[data-hs]'); if (h){ homeShift = h.dataset.hs; renderHome(); }
});
$('#v-home').addEventListener('change', e=>{ if (e.target.id==='homeDate'){ homeDate = e.target.value; homeShift = ''; renderHome(); } });

