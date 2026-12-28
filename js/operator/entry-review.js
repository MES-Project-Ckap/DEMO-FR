/* ป๊อปอัปตรวจสอบข้อมูลก่อนบันทึก (ขั้นตอนที่ 2) */
function rvVal(f){
  if (f.lock || f.me) return sysVal(f);
  const v = draft[f.k];
  if (v==null || v==='') return '';
  if (f.type==='rec') return v==='ReCirculate' ? 'วนกลับ (ReCirculate)' : 'ปกติ (Normal)';
  if (f.type==='time' || f.type==='text' || f.type==='brand' || f.type==='material' || f.type==='target') return String(v);
  const t = fmtN(v, f.dp || 2);
  return f.unit ? `${t} ${f.unit}` : t;
}
/* หน้าตรวจสอบก่อนบันทึก (แก้ชั่วโมงที่บันทึกแล้ว): ค่าเดิม → ค่าใหม่ ของช่องที่จะเปลี่ยน · เทียบแบบเดียวกับ confirmSave (21/12) */
function chgHtml(date, hour){
  const old = getDoc(date).rows[hour]; if (!hasData(old)) return '';
  _date = date; const skip = ['recorder','reviewer','remark','calDate','time','runEnd'], cell = (f, i, r) => String(xlCell(f, XL_COLS[i], r, hour) ?? '');
  const L = FIELDS.map((f,i)=>({ f, i })).filter(({f,i})=>!skip.includes(f.k) && !f.calc && cell(f, i, old)!==cell(f, i, draft))
    .map(({f,i})=>({ k:f.k, o:cell(f, i, old), n:cell(f, i, draft), c:cellHistOf(date, hour, f.k).length }))
    .concat(xKeys().filter(k=>String(old[k] ?? '')!==String(draft[k] ?? '')).map(k=>({ k, o:String(old[k] ?? ''), n:String(draft[k] ?? ''), c:cellHistOf(date, hour, k).length })));
  const vv = s => s==='' ? '<span class="mu">ว่าง</span>' : esc(s);
  return `<div class="grp rchg"><div class="gh">ค่าที่จะแก้ ${L.length} ช่อง<small>ค่าเดิมเก็บไว้ในประวัติการแก้ไข ไม่หายไป</small></div>
    ${L.length ? `<table><thead><tr><th>ช่อง</th><th>ค่าเดิม</th><th></th><th>ค่าใหม่</th></tr></thead><tbody>${L.map(x=>`<tr><td>${esc(fieldName(x.k))}${x.c ? `<small>เคยแก้ ${x.c} ครั้ง</small>` : ''}</td><td><s>${vv(x.o)}</s></td><td class="ar">→</td><td><b>${vv(x.n)}</b></td></tr>`).join('')}</tbody></table>`
      : '<div class="rchg-0">ยังไม่มีช่องที่ค่าเปลี่ยนจากเดิม</div>'}</div>`;
}
function openReview(){
  const { date, hour } = entSlot();
  if (draftKey !== date+' '+hour){ renderEntry(); return; }
  /* ต้องแก้ค่าที่ผิดและกรอกเวลาเริ่ม Run ก่อน จึงเปิดหน้าตรวจสอบได้ */
  if (!draft.runStart){ touched.add('runStart'); etab = 0; renderEntry(); toast('ต้องกรอกเวลาเริ่ม Run ก่อน'); return; }
  if ((isLate() || isEditSaved()) && !String(draft._lateWhy||'').trim()){ const b = $('#lateBox'); if (b){ b.classList.add('err'); b.scrollIntoView({ block:'center', behavior:'smooth' }); $('#lateMore')?.focus(); } toast(isEditSaved() ? 'ใส่หมายเหตุการแก้ไขก่อน' : 'บันทึกย้อนหลัง: ระบุเหตุผลก่อน'); return; }
  const ebad = EF().findIndex((x,i)=>tabErrs(i).length);
  if (ebad >= 0){ tabErrs(ebad).forEach(f=>touched.add(f.k)); etab = ebad; renderEntry(); toast('มีค่าที่ผิด แก้ช่องสีแดงก่อนบันทึก'); return; }
  /* บังคับกรอกครบทุกช่องที่ต้องกรอก: พาไปช่องแรกที่ว่าง + ไฮไลต์ทุกช่องที่ว่าง */
  const missReq = reqK().filter(isEmptyReq);
  if (missReq.length){
    needSet = new Set(missReq);
    const ti = EF().findIndex(sec=>sec.rows.some(r=>r.fields.some(f=>missReq.includes(f.k))));
    etab = ti >= 0 ? ti : etab; renderEntry();
    const first = EF()[etab].rows.flatMap(r=>r.fields).find(f=>missReq.includes(f.k));
    const el = first && document.querySelector(`#v-entry [data-k="${first.k}"]`);
    if (el){ const box = el.closest('.f') || el; box.scrollIntoView({ block:'center', behavior:'smooth' }); setTimeout(()=>{ try { el.focus({ preventScroll:true }); } catch(e){} box.classList.remove('shake'); void box.offsetWidth; box.classList.add('shake'); }, 250); }
    toast(`ยังกรอกไม่ครบ ${missReq.length} ช่อง · กรอกให้ครบก่อนบันทึก`); return;
  }
  needSet = new Set();
  _date = date; _h = hour;
  const miss = reqK().filter(k=>draft[k]==null||draft[k]==='');
  let bad = 0;
  let filled = 0, total = 0;
  /* ตารางตรวจสอบ: 1 ช่องต่อ 1 บรรทัด · หัวข้อ | ช่อง | ค่าที่กรอก | สถานะ · ช่องไม่บังคับที่ว่างจะไม่แสดง */
  const grp = EF().map((sec,i)=>{
    const rows = [...sec.rows];
    const more = (sec.more||[]).filter(f=>!f.showIf || f.showIf(draft));
    if (more.length) rows.push({ label:'ข้อมูลเพิ่มเติม', fields:more });
    let nMiss = 0, nBad = 0;
    const body = rows.map(r=>{
      const fs = r.fields.filter(f=>!f.calc && !f.qc && (!f.showIf || f.showIf(draft)) && (f.req || f.lock || f.me || rvVal(f)));
      return fs.map((f,j)=>{
        const v = rvVal(f), w = f.lock || f.me ? '' : (F[f.k] ? warnOf(F[f.k], draft, hour) : '') || contMsg(f.k, draft);
        total++; if (v) filled++; if (w){ bad++; nBad++; } else if (!v) nMiss++;
        const m = v && f.unit && v.endsWith(' '+f.unit) ? [v.slice(0, -f.unit.length-1), f.unit] : [v, ''];
        return `<div class="rc ${w?'bad':!v?'miss':''}${f.k==='remark'?' full':''}"><span class="rl2">${esc(f.label)}</span><div class="rv"><b>${v?esc(m[0]):'ยังไม่กรอก'}</b>${m[1]?`<i>${esc(m[1])}</i>`:''}</div>${w?`<em>⚠ ${esc(w)}</em>`:''}</div>`;
      }).join('');
    }).map((cells,ri)=>cells ? `<div class="rr"><div class="rh">${esc(rows[ri].label)}</div><div class="rcs">${cells}</div></div>` : '').join('');
    const tag = nBad ? `<span class="tg bad">เกินเกณฑ์ ${nBad}</span>` : nMiss ? `<span class="tg miss">ยังไม่กรอก ${nMiss}</span>` : '<span class="tg ok">✓ ครบ</span>';
    return `<div class="grp"><div class="gh"><span class="no">${sec.no}</span>${esc(sec.short)}${tag}<button class="rvedit" data-rvtab="${i}"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M4 20h4L19 9l-4-4L4 16z"/></svg>แก้ไข</button></div>${body?`<div class="rvb">${body}</div>`:'<div class="none">ไม่มีข้อมูลที่ต้องกรอก</div>'}</div>`;
  }).join('');
  const stc = bad ? 'bad' : miss.length ? 'miss' : 'ok';
  const sum = `<div class="rban ${stc}"><span class="ri">${bad||miss.length?'!':'✓'}</span><div class="rt"><b>${bad ? `มีค่าเกินเกณฑ์ ${bad} ช่อง` : miss.length ? `ยังไม่กรอก ${miss.length} ช่อง` : 'ข้อมูลครบ พร้อมบันทึก'}</b><span>กรอกแล้ว ${filled}/${total} ช่อง · ยังไม่กรอก ${miss.length} · เกินเกณฑ์ ${bad}</span></div></div>`;
  const c = (k, l, u='') => { const v = V(k, draft); return `<div><span>${l}</span><b>${v==null?'–':esc(fx(v, F[k].dp ?? 2))}${u&&v!=null?` <small>${u}</small>`:''}</b></div>`; };
  const calc = `<div class="calc"><div class="gh">ค่าที่ระบบคำนวณจากที่กรอก</div><div class="kv">${c('m3_103','น้ำแป้งรับเข้า T245','m³')}${c('tds103','TDS T103')}${c('m3_104','ส่งออก T104','m³')}${c('tds104','TDS T104')}</div></div>`;
  const notes = [
    miss.length ? `ยังไม่ได้กรอก ${miss.length} ช่องที่ต้องกรอก · บันทึกเท่าที่มีได้ แต่ควรกลับไปกรอกให้ครบ` : '',
    bad ? `มี ${bad} ช่องที่ค่าเกินเกณฑ์หรือไม่ต่อเนื่อง (ตัวสีแดง) · ตรวจกับหน้างานอีกครั้ง` : '',
    getDoc(date).rows[hour] ? `ชั่วโมง ${hour} บันทึกไปแล้ว · ค่าใหม่จะแทนที่ในเอกสาร ส่วนค่าเดิมเก็บไว้ในประวัติการแก้ไข (กดสามเหลี่ยมที่มุมช่องเพื่อดู)` : '',
    isEditSaved() ? `หมายเหตุการแก้ไข: ${String(draft._lateWhy||'').trim()} · โดย ${me().name}` : isLate() ? `บันทึกย้อนหลัง (ขึ้นสีเหลืองในเอกสาร) · หมายเหตุ: ${String(draft._lateWhy||'').trim()}` : ''
  ].filter(Boolean).map(t=>`<div class="alert">⚠ ${esc(t)}</div>`).join('');
  $('#rvPop').innerHTML = `<div class="box" role="dialog" aria-modal="true" aria-labelledby="rvTitle">
    <div class="hd"><h3 id="rvTitle">ตรวจสอบข้อมูลก่อนบันทึก</h3><p>ชั่วโมง ${hour} – ${HOURS[(HOURS.indexOf(hour)+1)%24]} · วันผลิต ${fmtDate(date)} · ตรวจให้ถูกต้องแล้วกดยืนยัน</p></div>
    <div class="bd">${sum}${notes}${chgHtml(date, hour)}${grp}${calc}</div>
    <div class="ft"><button class="btn big" data-rvclose>‹ กลับไปแก้ไข</button><button class="btn big primary" data-rvok>ยืนยันบันทึกข้อมูล</button></div>
  </div>`;
  $('#rvPop').classList.remove('hide'); reviewOpen = true; renderNow();
  $('#rvPop [data-rvok]').focus();
}
function closeReview(){ $('#rvPop').classList.add('hide'); reviewOpen = false; renderNow(); }
function confirmSave(){
  if (wipOff()){ closeReview(); renderEntry(); return toast('ฟอร์ม WIP1 ปิดใช้งานอยู่ บันทึกไม่ได้'); }
  const { date, hour } = entSlot();
  if (draftKey !== date+' '+hour){ closeReview(); renderEntry(); return; }
  if (entLock(date, hour)){ closeReview(); renderEntry(); return toast(entRecv(date, hour) ? 'กะนี้มีคนรับกะแล้ว ดูได้อย่างเดียว' : entSent(date, hour) ? 'ส่งกะแล้ว ดูได้อย่างเดียว' : `ชั่วโมงนี้เป็นของ${shiftOf(hour, date).name} บันทึกไม่ได้`); }
  const n = now(), old = getDoc(date).rows[hour];
  draft._savedAt = ymd(n)+'T'+n.toTimeString().slice(0,8);
  draft.recorder = me().name; draft._by = me().id; draft.runEnd = slotEnd(hour);
  if (old && old.reviewer) draft.reviewer = old.reviewer;
  if (hasData(old)){ draft._edits = (old._edits||0) + 1; draft._editedAt = draft._savedAt; }
  const why = String(draft._lateWhy||'').trim(), wasEdit = hasData(old), lateNow = isLate();
  if (lateNow) draft._late = { at:draft._savedAt, by:me().name, why, edit:wasEdit };
  /* จำช่องที่ค่าเปลี่ยนจากของเดิม (เทียบค่าที่แสดงในเอกสาร) เพื่อไฮไลต์เฉพาะช่องที่แก้ */
  if (hasData(old)){ _date = date; const skip = ['recorder','reviewer','remark','calDate','time','runEnd'];
    const ch = FIELDS.filter((f,i)=>!skip.includes(f.k) && !f.calc && String(xlCell(f, XL_COLS[i], old, hour) ?? '') !== String(xlCell(f, XL_COLS[i], draft, hour) ?? '')).map(f=>f.k);
    draft._chg = [...new Set([...(old._chg||[]), ...ch])]; draft._lastChg = ch;
    draft._lastV = Object.fromEntries(ch.map(k=>{ const i = FIELDS.findIndex(f=>f.k===k); return [k, [String(xlCell(FIELDS[i], XL_COLS[i], old, hour) ?? ''), String(xlCell(FIELDS[i], XL_COLS[i], draft, hour) ?? '')]]; })); }   /* ค่าเดิม → ค่าใหม่ ของช่องที่แก้ (ออฟฟิศดูในการ์ดประวัติ) */
  if (hasData(old)){ const xk = xKeys().filter(k=>String(old[k] ?? '')!==String(draft[k] ?? ''));   /* คอลัมน์ที่ออฟฟิศเพิ่ม */
    if (xk.length){ draft._chg = [...new Set([...(draft._chg||[]), ...xk])]; draft._lastChg = [...(draft._lastChg||[]), ...xk]; draft._lastV = { ...(draft._lastV||{}), ...Object.fromEntries(xk.map(k=>[k, [String(old[k] ?? ''), String(draft[k] ?? '')]])) }; } }
  /* ประวัติการแก้ไข/บันทึกย้อนหลัง: ใคร เมื่อไร หมายเหตุ ช่องไหน (แยกจาก Remark ของชั่วโมง) */
  if (wasEdit || lateNow) draft._log = [...((old && old._log) || []), { at:draft._savedAt, by:me().name, type: wasEdit ? 'edit' : 'late', why, f: wasEdit ? (draft._lastChg||[]) : [], ...(wasEdit && draft._lastV ? { v:draft._lastV } : {}) }];
  if (old && old._retSh) docLog(date, 'op_fix', { hs:[hour], note:why, at:draft._savedAt });   /* ไทม์ไลน์: แก้แถวที่ถูกตีกลับ */
  delete draft._lastChg; delete draft._lastV; delete draft._lateWhy; delete draft._lateMore;
  /* ผล QC เป็นของ QC: ไม่ให้การบันทึกของพนักงานทับ · ส่งชั่วโมงนี้เข้าคิวตรวจของ QC */
  if (old) QC_FIELDS.forEach(k=>{ if (old[k]!=null && old[k]!=='') draft[k] = old[k]; });
  const sent = !draft.phqc && !(old && old._qcReq);
  draft._qcReq = (old && old._qcReq) || draft._savedAt;
  if (!hasData(old)) draft._first = { by:me().name, at:draft._savedAt };   /* ผู้บันทึกครั้งแรก (recorder เปลี่ยนตามคนแก้ล่าสุด) */
  else if (!old._first && !logOf(old).some(x=>x.type==='edit')) draft._first = { by:old.recorder || '', at:old._savedAt || '' };   /* แถวเดิมที่ยังไม่เคยแก้: เก็บก่อนถูกเขียนทับ */
  getDoc(date).rows[hour] = structuredClone(draft); save(); updateQcBadge();
  dirty = false; etab = 0; editing = false;
  closeReview(); toast((old ? `บันทึกการแก้ไขชั่วโมง ${hour} แล้ว` : `บันทึกชั่วโมง ${hour} เสร็จสิ้น`) + (sent ? ' · ส่งให้ QC ตรวจ pH แล้ว' : ''));
  renderEntry(); window.scrollTo(0,0);
}
document.addEventListener('click', e=>{
  if (!reviewOpen) return;
  if (e.target.closest('[data-rvok]')) return confirmSave();
  const t = e.target.closest('[data-rvtab]');
  if (t){ closeReview(); etab = Number(t.dataset.rvtab); renderEntry(); return; }
  if (e.target.closest('[data-rvclose]') || e.target.id==='rvPop') closeReview();
});
document.addEventListener('keydown', e=>{ if (reviewOpen && e.key==='Escape') closeReview(); });
/* เลือกชั่วโมงที่จะบันทึก/แก้ไข (ย้อนหลังได้ทั้งวัน) */
/* พนักงาน: แก้ไขเอกสารจากรายการ → หน้าบันทึกการผลิต วันนั้น (วันก่อน = ชั่วโมงล่าสุดที่บันทึกไว้) */
function editDay(dt){
  const c = curSlot(); setView('entry');
  { const rt = opRets(dt); if (rt.length) return pickHour(dt, rt[0]); }   /* มีชั่วโมงที่ถูกตีกลับ: เปิดชั่วโมงนั้นก่อน */
  if (dt===c.date){ if (entHeld()) return; if (entryPick) pickHour(c.date, c.hour); return; }
  const rows = getDoc(dt).rows || {}, back = [...HOURS].reverse(), last = back.find(h=>hasData(rows[h]) && !entLock(dt, h)) || back.find(h=>hasData(rows[h])) || HOURS[0];   /* เปิดชั่วโมงที่ตัวเองแก้ได้ก่อน */
  pickHour(dt, last);
}
function askHour(date, hour){   /* มีข้อมูลค้าง: ถามในหน้า (confirm() ใช้บนลิงก์ claude.ai ไม่ได้) */
  qcPop(`<div class="hd"><h3>ยังไม่ได้บันทึกข้อมูล</h3><span class="muted">ชั่วโมง ${entSlot().hour}–${slotEnd(entSlot().hour)} มีข้อมูลที่กรอกค้างไว้</span></div><div class="bd"><p style="margin:0;line-height:1.7">ถ้าไปชั่วโมง ${hour}–${slotEnd(hour)} ข้อมูลที่กรอกค้างไว้จะหาย</p></div>
    <div class="ft"><button class="btn" data-qcx>อยู่หน้านี้ต่อ</button><button class="btn danger" data-hhleave="${date}|${hour}">ไปโดยไม่บันทึก</button></div>`);
}
function pickHour(date, hour){
  const c = curSlot(); if (date===entSlot().date && hour===entSlot().hour) return;
  if (dirty) return askHour(date, hour);
  entryPick = (date===c.date && hour===c.hour) ? null : { date, hour }; editing = false; dirty = false; renderEntry(); window.scrollTo(0,0);
}
document.addEventListener('click', e=>{ const t = e.target; if (!t.closest) return;
  const lv = t.closest('[data-hhleave]'); if (lv){ dirty = false; qcPopClose(); return pickHour(...lv.dataset.hhleave.split('|')); }
  if (!$('#hrDd')) return; if (t.closest('[data-hhdd]')) return hrDd($('#hrDd .hxl').hidden); const g = t.closest('[data-hhgo]'); hrDd(false); if (g) pickHour(...g.dataset.hhgo.split('|')); });
function hrDd(open, focus){ const d = $('#hrDd'); if (!d) return; const l = d.querySelector('.hxl'), b = d.querySelector('.hxs'); l.hidden = !open; b.setAttribute('aria-expanded', !!open);
  if (open){ const c = l.querySelector('[aria-selected="true"]') || l.querySelector('button'); c.focus({ preventScroll:true }); l.scrollTop = Math.max(0, c.offsetTop - 130); } else if (focus) b.focus({ preventScroll:true }); }
document.addEventListener('keydown', e=>{ const d = e.target.closest && e.target.closest('#hrDd'); if (!d) return; const open = !d.querySelector('.hxl').hidden;
  if (e.key==='Escape' && open){ e.preventDefault(); return hrDd(false, true); } if (e.key==='Tab' && open) return hrDd(false); if (!['ArrowDown','ArrowUp'].includes(e.key)) return; e.preventDefault(); if (!open) return hrDd(true);
  const it = [...d.querySelectorAll('.hxl button')], i = it.indexOf(document.activeElement); it[Math.max(0, Math.min(it.length-1, i + (e.key==='ArrowDown' ? 1 : -1)))].focus(); });
function lateSync(){ draft._lateWhy = String(draft._lateMore || '').trim(); }
document.addEventListener('input', e=>{ if (e.target.id==='lateMore'){ draft._lateMore = e.target.value; lateSync(); dirty = true; $('#lateBox')?.classList.remove('err'); updateDirty(); } });
document.addEventListener('click', e=>{
  if (view!=='entry') return; const tr = e.target.closest('#entryPaper tr[data-h]'); if (!tr) return;
  const c = curSlot(), h = tr.dataset.h; if (HOURS.indexOf(h) > HOURS.indexOf(c.hour)) return toast('ชั่วโมงนี้ยังไม่ถึง');
  pickHour(c.date, h);
});
