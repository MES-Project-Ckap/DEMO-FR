/* =====================================================================
   ตั้งค่า
   ===================================================================== */
function renderSettings(){
  const s = S(), get = k => k.split('.').reduce((o,p)=>o[p], s);
  const inp = (k, lab, unit='') => `<div class="f"><label>${lab}</label><div class="in"><input data-s="${k}" value="${esc(get(k))}" class="mono">${unit?`<span class="u">${unit}</span>`:''}</div></div>`;
  const ta = (k, lab) => `<div class="f" style="margin-top:10px"><label>${lab}</label><textarea data-s="${k}">${esc(get(k))}</textarea></div>`;
  $('#setForm').innerHTML = `
    <div class="card"><h3>T103 · Max / Min</h3><div class="row2">${inp('ds245Min','%DS T245 ต่ำสุด','%')}${inp('phspStd','pHsp มาตรฐาน')}${inp('phsvMin','pHSV ต่ำสุด')}${inp('phsvMax','pHSV สูงสุด')}${inp('phqcMin','pHQC ต่ำสุด')}${inp('phqcMax','pHQC สูงสุด')}</div></div>
    <div class="card"><h3>เอนไซม์ · T104</h3><div class="row2">${inp('diffMax','Diff ไม่เกิน ±','ลิตร')}<div></div>${inp('glsMin','%DS GLS ต่ำสุด')}${inp('glsMax','%DS GLS สูงสุด')}${inp('othMin','%DS อื่นๆ ต่ำสุด')}${inp('othMax','%DS อื่นๆ สูงสุด')}</div></div>
    <div class="card"><h3>Criteria (ครั้งที่ต้องแจ้ง)</h3><div class="row2">${inp('crit.ds245','%DS T245','ครั้ง')}${inp('crit.phqc','pHQC','ครั้ง')}${inp('crit.enzyme','เติมเอนไซม์เกิน','ครั้ง')}${inp('crit.ds104','%DS T104','ครั้ง')}${inp('crit.recCount','Recirculated','ครั้ง')}${inp('crit.recHours','Recirculated','ชม.')}</div></div>
    <div class="card"><h3>Take Action</h3>${ta('action.ds245','%DS T245')}${ta('action.enzyme','เติม Alpha amylase เกิน')}${ta('action.ds104','%DS T104')}</div>
    <div class="card"><h3>Brand Alpha amylase · ค่า K · Dosage</h3><div class="brands">${s.brands.map((b,i)=>`<div class="b"><input data-b="${i}" data-p="name" value="${esc(b.name)}"><input data-b="${i}" data-p="k" value="${esc(b.k)}" class="mono" placeholder="ค่า K"><input data-b="${i}" data-p="dosage" value="${esc(b.dosage||'')}" class="mono" placeholder="Dosage"><button class="btn ghost danger" data-bdel="${i}">ลบ</button></div>`).join('')}</div>
      <button class="btn" id="btnAddBrand">+ เพิ่ม Brand</button>
      <div class="f" style="margin-top:14px"><label>Target Type (คั่นด้วย ,)</label><input class="plain" id="targets" value="${esc(s.targets.join(', '))}"></div>
      <div class="f" style="margin-top:14px"><label>วัตถุดิบ (คั่นด้วย ,)</label><input class="plain" id="materials" value="${esc(s.materials.join(', '))}"></div></div>
    <div class="card"><h3>เวลาจำลอง (ทดสอบเดโมเท่านั้น)</h3>
      <p class="muted" style="margin:0 0 10px;font-size:13.5px">ระบบจริงใช้เวลาจาก server · เปิดตัวนี้เพื่อลองว่าพ้นชั่วโมงแล้วล็อกจริง</p>
      <label style="display:flex;gap:8px;align-items:center;margin-bottom:10px"><input type="checkbox" id="simOn" ${s.sim.on?'checked':''}> ใช้เวลาจำลอง</label>
      <div class="row2"><input type="date" class="plain" id="simDate" value="${esc(s.sim.date)}">${timePick('id="simTime"', s.sim.time)}</div></div>`;
}
function readSettings(){
  const s = S();
  document.querySelectorAll('[data-s]').forEach(el=>{ const p = el.dataset.s.split('.'); let o = s; while (p.length>1) o = o[p.shift()]; o[p[0]] = el.value.trim(); });
  document.querySelectorAll('[data-b]').forEach(el=>{ s.brands[el.dataset.b][el.dataset.p] = el.value.trim(); });
  s.brands = s.brands.filter(b=>b.name);
  s.targets = $('#targets').value.split(',').map(x=>x.trim()).filter(Boolean);
  s.materials = $('#materials').value.split(',').map(x=>x.trim()).filter(Boolean);
  const on = $('#simOn').checked, dt = $('#simDate').value, tm = readPick($('#simTime'));
  if (on && dt && tm){ if (!s.sim.on || s.sim.date!==dt || s.sim.time!==tm) s.sim = { on:true, date:dt, time:tm, setAt:Date.now() }; }
  else s.sim = { on:false, date:dt, time:tm, setAt:0 };
}

/* =====================================================================
   EVENTS
   ===================================================================== */
const $ = s => document.querySelector(s);

