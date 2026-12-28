/* ===== ออฟฟิศ: จัดการฟอร์มเอกสาร (เก็บใน store.adm) · จัดการบัญชีผู้ใช้ อยู่ใน js/core/account.js ===== */
window.ADM_EXT = (()=>{
  const A = () => { store.adm = store.adm || {}; const a = store.adm; a.users = a.users || {}; a.added = a.added || []; a.forms = a.forms || null; return a; };
  const ROLE_NM = r => (ROLES.find(x=>x.id===r)||{}).name || r;
  const shName = id => { const x = SHIFTS.find(y=>y.id===id); return x ? x.name : '–'; };
  const acct = id => (store.hvAcct || {})[id] || {};
  const IC = {
    form:'<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h6M9 12h6M9 16h3"/>',
    user:'<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14.8c1.9.7 3.1 2.4 3.5 5.2"/>',
  };
  function applyUsers(){
    const a = A();
    a.added.forEach(u=>{ const z = USERS.find(x=>x.id===u.id); if (z) Object.assign(z, u); else USERS.push({ ...u }); });   /* รหัสซ้ำกับผู้ใช้ตั้งต้นที่เพิ่มทีหลัง (เช่น qc3) = ใช้ข้อมูลที่ผู้ใช้เพิ่มไว้ */
    USERS.forEach(u=>{ const e = a.users[u.id]; if (!e) return; Object.assign(u, e); u.role = ROLE_NM(u.r); });
  }
  const defForms = () => [{ id:'wip1', code:'F-FR-XXX', name:'WIP1 บันทึกการควบคุม Work in-process 1', dept:'แผนกโรงน้ำเชื่อม', rev:'00', eff:'2026-12-01', freq:'รายชั่วโมง · 24 ชม./วัน', on:true, sys:true }];
  const forms = () => { const a = A(); if (!a.forms) a.forms = defForms(); return a.forms; };
  const pop = html => { let p = $('#admPop'); if (!p){ p = document.createElement('div'); p.id = 'admPop'; document.body.appendChild(p); } p.innerHTML = `<div class="box">${html}</div>`; p.classList.remove('hide'); };
  const popClose = () => { gD = null; UP = null; fDraft = null; fMove = null; fMode = ''; $('#admPop')?.classList.add('hide'); };
  const hd = (t, sub) => `<div class="hd"><div><h3>${t}</h3>${sub ? `<small>${sub}</small>` : ''}</div><button type="button" class="x" data-adx aria-label="ปิด">×</button></div>`;

  /* ---------- ฟอร์มเอกสาร ---------- */
  let fEl = null, fCard = 'all', fPick = '', fQ = '';   /* fCard = การ์ดที่กดไว้: all | on | draft | off */
  const fState = f => f.on ? 'on' : f.sys || f.was ? 'off' : 'draft';   /* ร่าง = ยังไม่เคยเปิดใช้งาน · ปิดใช้งาน = เคยเปิดแล้วปิด */
  const FIC = { view:'<path d="M2.5 12s3.5-6.5 9.5-6.5S21.5 12 21.5 12s-3.5 6.5-9.5 6.5S2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/>', edit:'<path d="M4 20l.9-4.1L16.2 4.6a1.8 1.8 0 0 1 2.6 0l.6.6a1.8 1.8 0 0 1 0 2.6L8.1 19.1 4 20z"/><path d="M14.5 6.3l3.2 3.2"/>', del:'<path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l.8 12.5h9.4L17.5 7M10.3 10.8v5.4M13.7 10.8v5.4"/>' };
  const fIc = (k, t, f, attr) => `<button type="button" class="fic ${k}" ${attr}="${f.id}" title="${t}" aria-label="${t} ${esc(f.code)}"><svg viewBox="0 0 24 24" aria-hidden="true">${FIC[k]}</svg></button>`;
  /* แก้ไข / ลบ อยู่ในหน้าต่างดูฟอร์ม (24/12): ต้องเปิดดูก่อน ในตารางมีแค่ปุ่มดู */
  const fAct = (k, t, attr, f) => `<button type="button" class="btn fact ${k}" ${attr}="${f.id}"><svg viewBox="0 0 24 24" aria-hidden="true">${FIC[k]}</svg>${t}</button>`;
  const fActs = f => fAct('del', 'ลบฟอร์ม', 'data-adfdel', f) + fAct('edit', 'แก้ไขฟอร์ม', 'data-adfedit', f);
  /* ประเภท (f.kind) = ชื่อแผ่นงานตอนอัปโหลด เช่น WIP 1 · IX Fx · "WIP1" กับ "WIP 1" นับเป็นประเภทเดียวกัน (26/12) */
  const kNorm = t => { const n = String(t || '').trim().replace(/\s+/g, ' '), m = n.match(/^wip[\s-]*(\d+)/i); return m ? 'WIP '+(+m[1]) : n; };
  const fGrp = f => kNorm(f.kind || f.name) || f.code, fGk = f => fGrp(f).toLowerCase(), fName = f => f.sys ? f.name.replace(/^WIP\s*1\s+(?=บันทึก)/, '') : f.name;
  /* ชื่อฟอร์มบนหัวเอกสาร: หาใน 5 แถวแรกของกระดาษ · ไม่เจอคืนค่าว่าง (ใช้ชื่อแผ่นงานแทน) */
  function docTitle(d){
    const NO = /บริษัท|แผนก|รหัสเอกสาร|วันผลิต|วันที่|Shift Date|^(ผู้|Date\b)|บันทึกโดย|^F-[A-Z]{2}-/i, TH = /^(แบบ|ใบ|การ)?(บันทึก|รายงาน|สรุป|ฟอร์ม|ตรวจ)/, EN = /\b(RECORD|REPORT|CHECK ?SHEET|LOG ?SHEET|FORM)\b/i;
    const pick = n => [...new Set(d.G.slice(0, n).flat())].map(k=>String((d.C[k] || {}).t || '').split('\n').map(x=>x.trim().replace(/\s+/g, ' ')).filter(x=>x && !NO.test(x)).join(' ').replace(/''/g, '"').replace(/[\s.…_]{3,}$/, '')).filter(x=>x && x.length <= 120 && !/^(true|false|(แบบ|ใบ|การ)?บันทึก(ข้อมูล)?)$/i.test(x)), ts = pick(5);
    const i = ts.findIndex(x=>TH.test(x) || EN.test(x));
    if (i < 0) return d.G.slice(0, 3).flat().some(k=>/บริษัท/.test((d.C[k] || {}).t || '')) ? pick(2).find(x=>/[A-Za-zก-ฮ]{4}/.test(x) && !/:$/.test(x)) || '' : '';   /* หัวไม่มีคำว่าบันทึก เช่น Rotary Vacuum Filter = ข้อความแรกบนหัวเอกสาร */
    const a = ts[i], b = ts[i+1] || '';
    return !/[A-Za-z]/.test(a) && EN.test(b) && !TH.test(b) ? a+' '+b : a;   /* ชื่อไทยกับอังกฤษอยู่คนละช่อง */
  }
  /* ฟอร์มที่อัปโหลดไว้ก่อน 26/12 ใช้ชื่อแผ่นงานเป็นชื่อฟอร์ม → ย้ายไปเป็นประเภท แล้วใช้ชื่อบนหัวเอกสาร (ทำครั้งเดียวต่อฟอร์ม) */
  function kindFix(){ let ch = false; forms().forEach(f=>{ if (f.kind) return; ch = true; f.kind = fGrp(f); const t = f.src && f.doc && !/บันทึก|record/i.test(f.name) ? docTitle(f.doc) : ''; if (t){ f.name = t; if (f.doc.C['h:name']) f.doc.C['h:name'].t = t; } }); if (ch) save(); }
  const fGroups = fs => { const o = []; fs.forEach(f=>{ const k = fGk(f); let g = o.find(x=>x.k===k); if (!g) o.push(g = { k, t:fGrp(f), fs:[] }); g.fs.push(f); }); const w = g => +(g.k.match(/^wip (\d+)$/) || [0, 1e9])[1]; return o.sort((a, b)=>w(a)-w(b)); };
  function renderForms(el){
    fEl = el = el || fEl; kindFix(); const fs = forms(); if (!fs.some(f=>fGk(f)===fPick)) fPick = ''; const nOf = k => fs.filter(f=>fState(f)===k).length;
    const ic = (d, w=1.8) => `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
    /* หน้าตาเดียวกับหน้า "ตรวจและติดตามเอกสาร": การ์ด .hstat + แถบเครื่องมือ .htools + ตาราง .htb */
    const CARDS = [['all','ทั้งหมด',fs.length,'<path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5"/>'], ['on','ใช้งานอยู่',nOf('on'),'<path d="M20 6 9 17l-5-5"/>'], ['draft','ร่าง',nOf('draft'),'<path d="M4 20l.9-4.1L16.2 4.6a1.8 1.8 0 0 1 2.6 0l.6.6a1.8 1.8 0 0 1 0 2.6L8.1 19.1 4 20z"/>'], ['off','ปิดใช้งาน',nOf('off'),'<circle cx="12" cy="12" r="9"/><path d="M5.8 5.8l12.4 12.4"/>']];
    el.innerHTML = `<div class="hstats fmstats">${CARDS.map(([k, t, n, d])=>`<button type="button" class="hstat ${fCard===k?'on':''}" data-fcard="${k}" aria-pressed="${fCard===k}"><span class="t">${ic(d)}${t}</span><b>${n}<span>ฟอร์ม</span></b></button>`).join('')}</div>
      <div class="card hpanel">
        <div class="htools">
          <label class="dsearch">${ic('<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>', 2)}<input id="fmQ" type="search" spellcheck="false" autocomplete="off" placeholder="ค้นหารหัสหรือชื่อฟอร์ม" aria-label="ค้นหาฟอร์ม" value="${esc(fQ)}"></label>
          <select id="fmPick" aria-label="เลือกประเภท"><option value="">ทุกประเภท</option>${fGroups(fs).map(g=>`<option value="${esc(g.k)}" ${g.k===fPick?'selected':''}>${esc(g.t)} (${g.fs.length})</option>`).join('')}</select>
          <button type="button" class="btn primary" data-adfadd>${ic('<path d="M12 16V4M7 9l5-5 5 5M4 20h16"/>', 2)}อัปโหลดฟอร์ม</button>
        </div>
        <div class="tbwrap"><table class="tb htb fmtb"><thead><tr><th>รหัส/ชื่อฟอร์ม</th><th>ประเภท</th><th>Rev.</th><th>วันที่มีผล</th><th>สถานะ</th><th class="fmc">เปิด/ปิด</th><th class="fmc">ดูฟอร์ม</th></tr></thead><tbody id="fmRows"></tbody></table></div>
      </div>
      <p class="admnote">ปิดใช้งาน WIP1 แล้วพนักงานจะบันทึกข้อมูลใหม่ไม่ได้จนกว่าจะเปิดอีกครั้ง · เอกสารเดิมยังดูได้ตามปกติ</p>`;
    fmRows();
  }
  function fmRows(){   /* วาดเฉพาะแถว: พิมพ์ค้นหาแล้วช่องค้นหาไม่หลุดโฟกัส */
    if (!$('#fmRows')) return; const q = fQ.trim().toLowerCase().split(/\s+/).filter(Boolean), all = forms(), list = all.filter(f=>{ const h = [f.code, fName(f), fGrp(f)].join(' ').toLowerCase(); return (fCard==='all' || fState(f)===fCard) && (!fPick || fGk(f)===fPick) && q.every(w=>h.includes(w)); }), on = !!(q.length || fPick);
    $('#fmRows').innerHTML = `${fGroups(list).map(g=>g.fs.map(f=>{
        return `<tr><td class="hwrap">${esc(f.code)}<small>${esc(fName(f))}</small></td><td>${esc(g.t)}</td><td>${esc(f.rev)}</td><td>${fmtDate(f.eff)}</td>
        <td><span class="hst ${{ on:'done', off:'ret', draft:'todo' }[fState(f)]}">${{ on:'ใช้งาน', off:'ปิดใช้งาน', draft:'ร่าง' }[fState(f)]}</span></td>
        <td class="fmc"><button type="button" class="fsw" role="switch" aria-checked="${!!f.on}" aria-label="เปิดใช้งาน ${esc(f.code)}" data-adfon="${f.id}" title="${f.on ? 'กดเพื่อปิดใช้งาน' : 'กดเพื่อเปิดใช้งาน'}"><i></i></button></td>
        <td class="fmc"><div class="dact">${fIc('view', 'ดู', f, 'data-adfview')}</div></td></tr>`; }).join('')).join('') || `<tr><td colspan="7" class="muted" style="padding:40px;text-align:center">${on ? 'ไม่พบเอกสารที่ค้นหา' : { on:'ยังไม่มีฟอร์มที่เปิดใช้งาน', draft:'ไม่มีฟอร์มที่เป็นร่าง', off:'ไม่มีฟอร์มที่ปิดใช้งาน' }[fCard] || 'ยังไม่มีฟอร์ม'}</td></tr>`}`;
  }
  document.addEventListener('input', e=>{ if (e.target.id==='fmQ'){ fQ = e.target.value; if (fCard!=='all' && fQ.trim()) fmCard(); fmRows(); } });
  document.addEventListener('change', e=>{ if (e.target.id==='fmPick'){ fPick = e.target.value; fmCard(); fmRows(); } });
  function fmCard(){ fCard = 'all'; fEl.querySelectorAll('[data-fcard]').forEach(b=>{ const on = b.dataset.fcard==='all'; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }); }   /* ค้นหา/เลือกเอกสาร = หาจากทุกฟอร์ม */
  /* ---------- แก้ไขฟอร์มหลัก: แสดงฟอร์มปัจจุบันเป็นเอกสาร · แก้ในเอกสารได้เลย · เพิ่มคอลัมน์/แถว ---------- */
  let fDraft = null, fFull = true, fDrag = null, fMove = null, fSel = [], fMode = '', fUndo = [], fTyp = null, fAt = null;   /* fSel = ช่องที่เลือก · fMove = โหมดย้าย { kind, sel:[] } · fMode = 'merge' | 'split' · fAt = กำลังลากคลุมช่อง */
  const afColName = i => String(i).startsWith('n') ? ((fDraft.cols[+String(i).slice(1)]||{}).name || 'คอลัมน์ใหม่') : ((FIELDS[i] && (FIELDS[i].short || FIELDS[i].label)) || ('คอลัมน์ '+(XL_COLS[i]||i)));
  const afRowName = h => { const t = fDraft && fDraft.hdr[h==='mm5' ? '5:0' : h==='mm6' ? '6:0' : 'h:'+h]; return t || (h==='mm5' ? 'Max' : h==='mm6' ? 'Min' : h); };
  function afDocHtml(){ const tpl = '1900-01-01', had = !!store.docs[tpl]; const h = xlTableBase(tpl); if (!had) delete store.docs[tpl]; return h; }
  function afRender(){
    const box = $('#admPop .afw'); if (!box || !fDraft) return;
    const pg = box.querySelector('.afpg'), bd = box.querySelector('.afdoc'), sx = bd.scrollLeft, sy = bd.scrollTop; pg.innerHTML = afDocHtml();
    applyFormLayout(pg.querySelector('table'), fDraft, !fMove);
    pg.querySelectorAll('tr[data-h] > td:first-child, td.sd').forEach(td=>{ td.textContent = ''; });
    pg.classList.toggle('fdelm', !!fMove); pg.classList.toggle('fmovem', !!fMove); afMark(pg.querySelector('table')); if (fMove) afPickers(pg.querySelector('table'));
    const nh = fDraft.hideCols.length + fDraft.hideRows.length, bk = $('#admPop [data-afundoall]'); bk.hidden = !nh; bk.textContent = `↺ กู้คืนที่ลบ (${nh})`;
    afMetaSync(); afBar(); afSelShow(); afFit(); bd.scrollLeft = sx; bd.scrollTop = sy;
  }
  function afMark(t){   /* ติดป้ายทุกช่อง: data-aid = รหัสช่อง · data-cis = คอลัมน์ที่หัวตารางครอบ · tr[data-rk] = แถว */
    const th = t.tHead, tb = t.tBodies[0], hid = new Set(fDraft.hideCols.map(Number)), cis = flColOrder(fDraft).filter(k=>!hid.has(+k));
    [...th.querySelectorAll('tr[data-mm]'), ...tb.rows].forEach(r=>{ const k = flRowKey(r); if (k && k!=='rundefined') r.dataset.rk = k; });
    const occ = []; [...th.rows].forEach((r, ri)=>{ occ[ri] = occ[ri] || []; let c = 0; [...r.cells].forEach(x=>{ while (occ[ri][c]) c++; for (let y = 0; y < x.rowSpan; y++){ occ[ri+y] = occ[ri+y] || []; for (let q = 0; q < x.colSpan; q++) occ[ri+y][c+q] = 1; } if (ri > 1) x.dataset.cis = cis.slice(c, c + x.colSpan).join(','); c += x.colSpan; }); });
    t.querySelectorAll('th,td').forEach(c=>{ const id = c.classList.contains('fe') ? afCellId(c) : c.dataset.ci!=null ? 'td|'+c.parentElement.dataset.rk+'|'+c.dataset.ci : ''; if (id) c.dataset.aid = id; });
  }
  const afKeys = () => [...document.querySelectorAll('#admPop .afpg [data-pk]')].map(e=>e.dataset.pk);
  function afPickers(t){   /* โหมดย้าย: ที่จับลากหน้าแถว / แถวที่จับเหนือคอลัมน์ */
    const tb = t.tBodies[0], box = k => `<span class="fgr" data-pk="${k}" title="ลากเพื่อย้าย">⠿</span>`;
    if (fMove.kind==='row') return t.querySelectorAll('tr[data-rk]').forEach(r=>r.cells[0].insertAdjacentHTML('afterbegin', box(r.dataset.rk)));
    const hid = new Set(fDraft.hideCols.map(Number)), tr = document.createElement('tr'); tr.className = 'fpr';
    tr.innerHTML = flColOrder(fDraft).filter(k=>!hid.has(+k)).map(k=>`<td data-ci="${k}" ${+k<=1 ? 'title="คอลัมน์วันที่/เวลา ย้ายไม่ได้"' : ''}>${+k<=1 ? '' : box(k)}</td>`).join('');
    tb.insertBefore(tr, tb.firstChild);
  }
  const afPickOf = el => {   /* ช่องที่ชี้ → คอลัมน์/แถวที่จะย้าย */
    const c = el && el.closest && el.closest('#admPop .fmovem td, #admPop .fmovem th'); if (!c || !fMove) return [];
    if (fMove.kind==='row'){ const r = c.parentElement.dataset.rk; return r ? [r] : []; }
    if (c.dataset.cis!=null) return c.dataset.cis.split(',').filter(k=>k && !(+k<=1));
    const k = c.dataset.ci; return c.colSpan > 1 || k==null || +k<=1 ? [] : [k];
  };
  /* ---------- โหมดย้าย: ลากแถว/คอลัมน์ไปวางตรงไหนก็ได้ · หรือคลิกเลือกแล้วกดลูกศร ---------- */
  const afFullOrder = kind => kind==='col' ? flColOrder(fDraft) : flOrder(fDraft.rowOrder, flAllRows(fDraft));
  function afMoveTo(ks, ref, after){
    const kind = fMove.kind, key = kind==='col' ? 'colOrder' : 'rowOrder', full = afFullOrder(kind); if (ks.includes(ref)) return;
    const mv = full.filter(k=>ks.includes(k)), rest = full.filter(k=>!ks.includes(k)); let i = rest.indexOf(ref) + (after ? 1 : 0); if (kind==='col') i = Math.max(2, i);
    afPush(); rest.splice(i, 0, ...mv); fDraft[key] = rest.join()===(kind==='col' ? flAllCols(fDraft) : flAllRows(fDraft)).join() ? null : rest; afRender();
  }
  function afStep(d, end){   /* ลูกศร: เลื่อนทีละ 1 หรือไปสุดทาง */
    const ks = fMove.sel, vis = afKeys(), ix = ks.map(k=>vis.indexOf(k)).filter(i=>i >= 0); if (!ix.length) return;
    const ref = end ? (d < 0 ? vis[0] : vis[vis.length-1]) : d < 0 ? vis[Math.min(...ix)-1] : vis[Math.max(...ix)+1];
    if (ref==null || ks.includes(ref)) return; afMoveTo(ks, ref, d > 0);
    const el = $(`#admPop .afpg [data-pk="${ks[0]}"]`); if (el) el.scrollIntoView({ block:'nearest', inline:'nearest' });
  }
  function afMvBar(b){
    const m = b.querySelector('.afmbar'); m.classList.toggle('hide', !fMove); if (!fMove) return;
    const col = fMove.kind==='col', n = fMove.sel.length, nm = fMove.sel.map(k=>col ? afColName(k) : k.startsWith('r') ? (fDraft.rows[+k.slice(1)]||{}).label : afRowName(k));
    m.querySelector('.afdt').innerHTML = `<b>ย้าย${col ? 'คอลัมน์' : 'แถว'}</b><span>${n ? `เลือกอยู่: ${esc(nm.slice(0, 4).join(', '))}${n > 4 ? ` และอีก ${n-4}` : ''} · ลากไปวาง หรือกดลูกศร` : `กดค้างที่${col ? 'คอลัมน์ (หรือหัวกลุ่ม เช่น T103 เพื่อย้ายทั้งกลุ่ม)' : 'แถว'} แล้วลากไปวางตำแหน่งใหม่`}</span>`;
    const lb = col ? ['⇤ ซ้ายสุด','← ซ้าย','ขวา →','ขวาสุด ⇥'] : ['⤒ บนสุด','↑ ขึ้น','↓ ลง','⤓ ล่างสุด'], vis = afKeys(), ix = fMove.sel.map(k=>vis.indexOf(k));
    m.querySelectorAll('[data-afstep]').forEach((x, i)=>{ x.textContent = lb[i]; x.disabled = !n || (i < 2 ? Math.min(...ix)===0 : Math.max(...ix)===vis.length-1); });
    const pg = b.querySelector('.afpg');
    if (col){ pg.querySelectorAll('tbody td').forEach(c=>c.classList.toggle('fmx', fMove.sel.includes(c.dataset.ci))); pg.querySelectorAll('[data-cis]').forEach(c=>{ const k = c.dataset.cis.split(',').filter(Boolean); c.classList.toggle('fmx', k.length>0 && k.every(x=>fMove.sel.includes(x))); }); }
    else pg.querySelectorAll('tr[data-rk]').forEach(r=>r.classList.toggle('fmx', fMove.sel.includes(r.dataset.rk)));
  }
  function afDropAt(x, y){   /* ตำแหน่งที่จะวาง: แถว/คอลัมน์ใต้เมาส์ + ก่อนหรือหลัง */
    const col = fMove.kind==='col', els = [...document.querySelectorAll(col ? '#admPop .fpr td' : '#admPop .afpg tr[data-rk]')]; let best = null;
    els.forEach(el=>{ const k = col ? el.dataset.ci : el.dataset.rk, r = el.getBoundingClientRect(), a = col ? r.left : r.top, z = col ? r.right : r.bottom, v = col ? x : y; const d = v < a ? a - v : v > z ? v - z : 0; if (!best || d < best.d) best = { k, d, after: v > (a + z) / 2 }; });
    if (best && col && +best.k <= 1) best = { k:'1', after:true }; return best;
  }
  function afDropShow(t){
    document.querySelectorAll('#admPop .fib,#admPop .fia').forEach(e=>e.classList.remove('fib', 'fia')); if (!t) return; const c = t.after ? 'fia' : 'fib';
    if (fMove.kind==='row') document.querySelector(`#admPop .afpg tr[data-rk="${t.k}"]`)?.classList.add(c);
    else { document.querySelectorAll(`#admPop .afpg tbody td[data-ci="${t.k}"]`).forEach(e=>e.classList.add(c)); document.querySelectorAll('#admPop .afpg [data-cis]').forEach(e=>{ const k = e.dataset.cis.split(','); if (k[t.after ? k.length-1 : 0]===t.k) e.classList.add(c); }); }
  }
  function afDragEnd(drop){ const d = fDrag; fDrag = null; if (!d || !d.mv) return; clearInterval(d.tm); afDropShow(null); $('#admPop .afpg')?.classList.remove('fdragging'); if (drop && d.on && d.at && fMove) afMoveTo(fMove.sel, d.at.k, d.at.after); }
  document.addEventListener('mousedown', e=>{ if (!fMove || e.button) return; const ks = afPickOf(e.target); if (!ks.length) return; e.preventDefault();
    fMove.sel = ks; afBar(); fDrag = { mv:1, x:e.clientX, y:e.clientY, cx:e.clientX, cy:e.clientY };
    fDrag.tm = setInterval(()=>{ const d = fDrag, bd = $('#admPop .afdoc'); if (!d || !d.on || !bd) return; const r = bd.getBoundingClientRect(), m = 46, st = 22;   /* ลากชิดขอบ = เลื่อนเอกสารให้เอง */
      const dx = d.cx < r.left+m ? -st : d.cx > r.right-m ? st : 0, dy = d.cy < r.top+m ? -st : d.cy > r.bottom-m ? st : 0; if (!dx && !dy) return; bd.scrollLeft += dx; bd.scrollTop += dy; d.at = afDropAt(d.cx, d.cy); afDropShow(d.at); }, 40); });
  document.addEventListener('mousemove', e=>{ const d = fDrag; if (!d || !d.mv || !fMove) return; if (!(e.buttons & 1)) return afDragEnd(false); d.cx = e.clientX; d.cy = e.clientY;
    if (!d.on && Math.hypot(d.cx - d.x, d.cy - d.y) < 5) return; d.on = 1; $('#admPop .afpg')?.classList.add('fdragging'); d.at = afDropAt(d.cx, d.cy); if (d.at && fMove.sel.includes(d.at.k)) d.at = null; afDropShow(d.at); });
  document.addEventListener('keydown', e=>{ if (!fMove || !fMove.sel.length || !$('#admPop .afw') || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return; const k = fMove.kind==='col' ? { ArrowLeft:-1, ArrowRight:1 } : { ArrowUp:-1, ArrowDown:1 }; if (k[e.key]){ e.preventDefault(); afStep(k[e.key]); } });
  const afDropAdded = (kind, i) => {   /* เอาคอลัมน์/แถวที่เพิ่มเองออก + ปรับเลขในลำดับที่ย้ายไว้ */
    const col = kind==='col', pf = col ? 'n' : 'r', key = col ? 'colOrder' : 'rowOrder'; (col ? fDraft.cols : fDraft.rows).splice(i, 1);
    if (fDraft[key]) fDraft[key] = fDraft[key].map(String).filter(k=>k!==pf+i).map(k=>k[0]===pf && +k.slice(1) > i ? pf+(+k.slice(1)-1) : k);
  };
  function afBar(){   /* แถบเครื่องมือ / แถบย้าย / แถบรวม-แยกช่อง */
    const b = $('#admPop .afw'); if (!b) return; b.querySelector('.aftool').classList.toggle('hide', !!(fMove || fMode)); afMvBar(b); b.querySelectorAll('[data-afop="undo"]').forEach(u=>{ u.disabled = !fUndo.length; });
    const d = b.querySelector('.afxbar'), pg = b.querySelector('.afpg'); d.classList.toggle('hide', !fMode); ['merge','split'].forEach(m=>pg.classList.toggle('am-'+m, fMode===m));
    if (fMode) d.querySelector('.afdt').innerHTML = fMode==='merge' ? `<b>รวมช่อง</b><span>${fAt && fAt.wait ? 'คลิกช่องสุดท้ายที่ต้องการรวม' : 'ลากเมาส์คลุมช่องหัวตารางที่ต้องการรวม แล้วปล่อย · หรือคลิกช่องแรก แล้วคลิกช่องสุดท้าย'}</span>` : '<b>แยกช่อง</b><span>คลิกช่องสีฟ้า (ช่องที่รวมอยู่) เพื่อแยกเป็นช่องย่อย</span>';
    pg.querySelectorAll('.gjoin').forEach(x=>x.classList.remove('gjoin')); if (fMode==='split') pg.querySelectorAll('th[data-aid]').forEach(x=>x.classList.toggle('gjoin', afJoined(x)));
  }
  document.addEventListener('mouseup', ()=>{ if (fDrag && fDrag.mv) afDragEnd(true); fDrag = null; });
  function afFit(){ const box = $('#admPop .afw'); if (!box) return; const pg = box.querySelector('.afpg'), bd = box.querySelector('.afdoc'); pg.style.zoom = 1; if (fFull) return; const cs = getComputedStyle(bd), w = bd.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - 2; pg.style.zoom = Math.min(1, w / pg.scrollWidth); }
  /* ---------- เลือกช่อง · แก้ช่องที่เลือก (หน้าตาและวิธีใช้เดียวกับฟอร์มที่อัปโหลด 26/12) ---------- */
  const AF_CLR = [['#000000','ดำ'], ['#E00000','แดง'], ['#1F4FBF','น้ำเงิน'], ['#1E7B34','เขียว'], ['#C75B00','ส้ม']];
  const afCellId = el => ['fk','fc','fg','fr','fd'].filter(a=>el.dataset[a]!=null).map(a=>a+'|'+el.dataset[a])[0];
  const afCells = id => [...document.querySelectorAll('#admPop .afpg [data-aid]')].filter(c=>c.dataset.aid===id);
  const afSelCells = () => { const S = new Set(fSel); return [...document.querySelectorAll('#admPop .afpg [data-aid]')].filter(c=>S.has(c.dataset.aid)); };
  const afColsOf = () => { const S = new Set(afSelCells().flatMap(c=>c.dataset.cis ? c.dataset.cis.split(',') : c.dataset.ci!=null ? [c.dataset.ci] : [])); return flColOrder(fDraft).filter(k=>S.has(k)); };
  const afRowsOf = () => { const S = new Set(afSelCells().map(c=>c.parentElement.dataset.rk).filter(Boolean)); return flOrder(fDraft.rowOrder, flAllRows(fDraft)).filter(k=>S.has(k)); };
  const afLock = c => (c.dataset.cis || '').split(',').some(k=>k==='0' || k==='1'), afJoined = c => c.tagName==='TH' && c.dataset.fg==null && (c.colSpan > 1 || c.rowSpan > 1) && !afLock(c);
  const afPush = s => { fUndo.push(s || JSON.stringify(fDraft)); if (fUndo.length > 50) fUndo.shift(); fTyp = null; document.querySelectorAll('#admPop [data-afop="undo"]').forEach(u=>{ u.disabled = false; }); };
  const afProp = (id, p) => { const i = id.indexOf('|'), a = id.slice(0, i), k = id.slice(i+1); return a==='fk' ? [fDraft[p], k] : a==='fc' ? [fDraft.cols[+k], p] : a==='fg' ? [fDraft.cols[+k], 'g'+p] : a==='fr' ? [fDraft.rows[+k], p] : a==='fd' ? [fDraft.rows[+k], 't'+p] : null; };   /* ที่เก็บสี/ตัวหนาของช่อง · ช่องข้อมูลพนักงานไม่มี */
  function afRange(ids){   /* ขยายเป็นสี่เหลี่ยมที่คลุมทุกช่อง */
    const all = [...document.querySelectorAll('#admPop .afpg [data-aid]')].map(c=>({ id:c.dataset.aid, r:c.getBoundingClientRect() })), S = new Set(ids); let n = -1;
    while (S.size!==n){ n = S.size; let l = 1e9, t = 1e9, r = -1e9, b = -1e9; all.forEach(x=>{ if (S.has(x.id)){ l = Math.min(l, x.r.left); t = Math.min(t, x.r.top); r = Math.max(r, x.r.right); b = Math.max(b, x.r.bottom); } }); all.forEach(x=>{ if (x.r.left < r-2 && x.r.right > l+2 && x.r.top < b-2 && x.r.bottom > t+2) S.add(x.id); }); }
    return [...S];
  }
  function afSelShow(){
    const b = $('#admPop .afw'); if (!b || !fDraft) return; b.querySelectorAll('.fcsel').forEach(e=>e.classList.remove('fcsel')); afSelCells().forEach(e=>e.classList.add('fcsel'));
    $('#admPop .gcnt').textContent = fSel.length > 1 ? `เลือกอยู่ ${fSel.length} ช่อง` : ''; afXcfg(b);
  }
  function afSetClr(c){
    const ps = fSel.map(id=>afProp(id, 'clr')).filter(p=>p && p[0]); if (!ps.length) return toast(fSel.length ? 'ช่องนี้เป็นข้อมูลที่พนักงานกรอก เปลี่ยนสีไม่ได้' : 'คลิกช่องที่ต้องการเปลี่ยนสีก่อน');
    afPush(); ps.forEach(([o, k])=>{ o[k] = c; }); afRender();
  }
  function afOp(op){
    if (op==='undo'){ fAt = null; if (fUndo.length){ fDraft = JSON.parse(fUndo.pop()); fSel = []; fTyp = null; if (fMove){ const ok = afFullOrder(fMove.kind); fMove.sel = fMove.sel.filter(k=>ok.includes(k)); } afRender(); } return; }   /* อยู่ในโหมดย้าย/รวม/แยก = ย้อนทีละขั้นโดยไม่ออกจากโหมด */
    if (op==='mcol' || op==='mrow'){ const pre = op==='mcol' ? afColsOf().filter(k=>!(+k<=1)) : afRowsOf(); if (document.activeElement && document.activeElement.closest('#admPop .fe')) document.activeElement.blur(); fSel = []; fMode = ''; fMove = { kind:op==='mcol' ? 'col' : 'row', sel:pre }; return afRender(); }
    if (op==='merge' && fSel.length < 2){ fMode = 'merge'; fSel = []; fAt = null; afBar(); return afSelShow(); }
    if (op==='split' && !afSelCells().some(afJoined)){ fMode = 'split'; fSel = []; afBar(); return afSelShow(); }
    fMode = ''; fAt = null; const cols = afColsOf(), rows = afRowsOf(), snap = JSON.stringify(fDraft), pick = 'คลิกเลือกช่องในตารางก่อน'; let foc = '';
    const put = (key, all, k, ref) => { const o = flOrder(fDraft[key], all).filter(x=>x!==k); o.splice(o.indexOf(ref)+1, 0, k); fDraft[key] = o.join()===all.join() ? null : o; };   /* แทรกต่อจากช่องที่เลือก */
    if (op==='row'){ if (fDraft.rows.length >= 60) return toast('เพิ่มแถวได้ไม่เกิน 60 แถว'); fDraft.rows.push({ label:'แถวใหม่ '+(fDraft.rows.length+1) }); const k = 'r'+(fDraft.rows.length-1); let ref = rows[rows.length-1]; if (ref==='mm5' && !fDraft.hideRows.includes('mm6')) ref = 'mm6'; if (ref) put('rowOrder', flAllRows(fDraft), k, ref); foc = `[data-fr="${fDraft.rows.length-1}"]`; }
    else if (op==='col' || op==='head'){ if (fDraft.cols.length >= 20) return toast('เพิ่มคอลัมน์ได้ไม่เกิน 20 คอลัมน์'); const E = flGrps(fDraft), hd = op==='head', nw = { k:'c'+Date.now().toString(36), name:'คอลัมน์ใหม่ '+(fDraft.cols.length+1) }; let ref = cols[cols.length-1], n = 1; if (ref==='0') ref = '1'; if (hd && ref) ref = afGrpEnd(ref);
      if (hd){ while (Object.values(E).includes('หัวข้อใหม่ '+n)) n++; nw.grp = 'หัวข้อใหม่ '+n; } else if (E[ref]) nw.grp = E[ref];   /* เพิ่มคอลัมน์ต่อจากช่องใต้หัวข้อ = อยู่ใต้หัวข้อเดียวกัน */
      fDraft.cols.push(nw); const k = 'n'+(fDraft.cols.length-1); if (ref) put('colOrder', flAllCols(fDraft), k, ref); foc = `[data-${hd ? 'fg' : 'fc'}="${fDraft.cols.length-1}"]`; }
    else if (op==='drow'){ if (!rows.length) return toast(fSel.length ? 'ลบแถวหัวตารางไม่ได้ เลือกช่องในแถวเวลาหรือ Max/Min' : pick); const left = flAllRows(fDraft).filter(k=>HOURS.includes(k) && !fDraft.hideRows.includes(k) && !rows.includes(k)); if (!left.length) return toast('ลบทั้งหมดไม่ได้ ต้องเหลืออย่างน้อย 1 แถวเวลา');
      rows.filter(k=>/^r\d+$/.test(k)).map(k=>+k.slice(1)).sort((a, b)=>b-a).forEach(i=>afDropAdded('row', i)); fDraft.hideRows = [...new Set([...fDraft.hideRows, ...rows.filter(k=>!/^r\d+$/.test(k))])]; fSel = []; }
    else if (op==='dcol'){ if (!cols.length) return toast(pick); const ks = cols.filter(k=>!(+k<=1)); if (!ks.length) return toast('คอลัมน์วันที่และเวลา ลบไม่ได้'); if (flAllCols(fDraft).filter(k=>!(+k<=1) && !ks.includes(k) && !fDraft.hideCols.map(String).includes(k)).length < 1) return toast('ลบทั้งหมดไม่ได้ ต้องเหลืออย่างน้อย 1 คอลัมน์');
      Object.entries(flGrps(fDraft)).forEach(([k, g])=>{ if (g) fDraft.cols[+k.slice(1)].grp = g; });   /* ลบคอลัมน์แรกใต้หัวข้อ หัวข้อต้องไม่หาย */
      ks.filter(k=>k[0]==='n').map(k=>+k.slice(1)).sort((a, b)=>b-a).forEach(i=>afDropAdded('col', i)); fDraft.hideCols = [...new Set([...fDraft.hideCols.map(Number), ...ks.filter(k=>k[0]!=='n').map(Number)])].sort((a, b)=>a-b); fSel = []; }
    else if (op==='thin' || op==='wide'){ if (!cols.length) return toast(pick); cols.forEach(k=>{ const w = Math.max(34, Math.min(600, Math.round(flColW(fDraft, k)*(op==='wide' ? 1.2 : 1/1.2)))); if (k[0]==='n') fDraft.cols[+k.slice(1)].w = w; else fDraft.cw[k] = w; }); }
    else if (op==='bold'){ const cs = afSelCells().filter(c=>c.classList.contains('fe')); if (!cs.length) return toast(fSel.length ? 'ช่องนี้เป็นข้อมูลที่พนักงานกรอก ทำตัวหนาไม่ได้' : pick); const on = !cs.every(c=>+getComputedStyle(c.querySelector('.xr,.xg') || c).fontWeight >= 600); cs.forEach(c=>{ const p = afProp(c.dataset.aid, 'bd'); p[0][p[1]] = on ? 1 : 0; }); }
    else if (op==='merge'){
      fSel = afRange(fSel); const cs = afSelCells(); if (!cs.every(c=>c.tagName==='TH')) return toast('รวมได้เฉพาะช่องหัวตาราง ช่องด้านล่างเป็นข้อมูลที่พนักงานกรอก'); if (cs.some(afLock)) return toast('คอลัมน์วันที่และเวลา รวมกับคอลัมน์อื่นไม่ได้'); if (cs.length < 2) return;
      const id = 'm:'+Date.now().toString(36), ts = cs.map(c=>c.innerText.trim()).filter(Boolean), own = ts.filter(x=>!/^คอลัมน์ใหม่ \d+$/.test(x)); fDraft.mg.push({ id, ids:cs.map(c=>c.dataset.mid) }); fDraft.hdr[id] = own.length ? own.join('\n') : ts[0] || ''; fSel = ['fk|'+id]; }
    else if (op==='split') afSelCells().filter(afJoined).forEach(c=>{ const id = c.dataset.mid, k = id.slice(3); if (id.startsWith('fk|m:')){ fDraft.mg = fDraft.mg.filter(o=>o.id!==k); ['hdr','clr','bd'].forEach(p=>delete fDraft[p][k]); } else fDraft.mg.push({ s:id }); });
    afPush(snap); afRender();
    if (op==='merge' && !afSelCells().length){ fDraft = JSON.parse(fUndo.pop()); fSel = []; afRender(); return toast('รวมช่องชุดนี้ไม่ได้'); }
    if (foc) setTimeout(()=>{ const el = $('#admPop '+foc); if (!el) return; el.scrollIntoView({ block:'nearest', inline:'center' }); el.focus(); const r = document.createRange(); r.selectNodeContents(el); const g = getSelection(); g.removeAllRanges(); g.addRange(r); }, 30);
  }
  document.addEventListener('focusin', e=>{ const el = e.target.closest && e.target.closest('#admPop .fe'); if (!el || !fDraft) return; fTyp = null; const id = afCellId(el); if (fSel.includes(id)) return; fSel = [id]; afSelShow(); });
  document.addEventListener('mousedown', e=>{ if (!fDraft || !e.target.closest) return;
    if (e.target.closest('#admPop [data-afclr],#admPop [data-afop]')) return e.preventDefault();   /* ไม่ให้ช่องที่กำลังแก้หลุดโฟกัส */
    const el = !fMove && !e.button && e.target.closest('#admPop .afpg [data-aid]'); if (!el) return; const id = el.dataset.aid;
    if (fMode==='split'){ e.preventDefault(); if (!afJoined(el)) return toast('ช่องนี้แยกไม่ได้ คลิกช่องสีฟ้า'); fSel = [id]; return afOp('split'); }
    if (fMode==='merge'){ e.preventDefault(); if (el.tagName!=='TH') return toast('รวมได้เฉพาะช่องหัวตาราง'); if (fAt && fAt.wait){ fSel = afRange([fAt.from, id]); fAt = null; if (fSel.length > 1) return afOp('merge'); } fAt = { from:id, on:1 }; fSel = [id]; return afSelShow(); }
    if (e.ctrlKey || e.metaKey){ e.preventDefault(); fSel = fSel.includes(id) ? fSel.filter(x=>x!==id) : [...fSel, id]; return afSelShow(); }
    if (e.shiftKey && fSel[0]){ e.preventDefault(); fSel = [fSel[0], ...afRange([fSel[0], id]).filter(x=>x!==fSel[0])]; return afSelShow(); }
    fSel = [id]; fAt = { from:id, on:1 }; afSelShow(); });
  function afDragTo(x, y){   /* ลากคลุมหลายช่อง · เมาส์เลยขอบก็ใช้ช่องที่ใกล้ที่สุด */
    const bd = $('#admPop .afw .afdoc'), tb = bd && bd.querySelector('table'); if (!tb || !fAt) return; const t = tb.getBoundingClientRect(), d = bd.getBoundingClientRect(), mid = (v, a, b) => Math.max(a, Math.min(b, v));
    const el = document.elementFromPoint(mid(x, Math.max(t.left, d.left)+3, Math.min(t.right, d.left+bd.clientWidth)-3), mid(y, Math.max(t.top, d.top)+3, Math.min(t.bottom, d.top+bd.clientHeight)-3)), c = el && el.closest('#admPop .afpg [data-aid]'), id = c && c.dataset.aid;
    if (!id || (id===fAt.from && !fAt.moved)) return; if (!fAt.moved){ fAt.moved = 1; const a = fAt; a.tm = setInterval(()=>{ if (fAt!==a) return clearInterval(a.tm); const r = bd.getBoundingClientRect(), v = (p, lo, hi) => p < lo+30 ? -22 : p > hi-30 ? 22 : 0, l = bd.scrollLeft, o = bd.scrollTop; bd.scrollLeft += v(a.x, r.left, r.left+bd.clientWidth); bd.scrollTop += v(a.y, r.top, r.top+bd.clientHeight); if (bd.scrollLeft!==l || bd.scrollTop!==o) afDragTo(a.x, a.y); }, 40); }
    const f = document.activeElement; if (f && f.closest('#admPop .fe')) f.blur(); getSelection().removeAllRanges(); if (id===fAt.last) return; fAt.last = id; fSel = id===fAt.from ? [id] : [fAt.from, ...afRange([fAt.from, id]).filter(q=>q!==fAt.from)]; afSelShow(); }
  const afDragStop = () => { if (fAt && fAt.tm) clearInterval(fAt.tm); const a = fAt; fAt = null; return a; };
  document.addEventListener('mousemove', e=>{ if (!fDraft || !fAt || !fAt.on) return; if (!(e.buttons & 1)) return void afDragStop(); fAt.x = e.clientX; fAt.y = e.clientY; if (fAt.moved) e.preventDefault(); afDragTo(e.clientX, e.clientY); });
  document.addEventListener('mouseup', ()=>{ if (!fDraft || !fAt || !fAt.on) return; const a = afDragStop(); if (a.moved) getSelection().removeAllRanges(); if (fMode!=='merge') return; if (fSel.length > 1) return afOp('merge'); fAt = { from:a.from, wait:1 }; afBar(); });
  document.addEventListener('dragstart', e=>{ const n = e.target.closest ? e.target : e.target.parentElement; if (fDraft && n && n.closest('#admPop .afpg')) e.preventDefault(); });
  document.addEventListener('keydown', e=>{ if (!fDraft || !$('#admPop .afw')) return; if (e.key==='Escape' && fMode){ fMode = ''; fAt = null; fSel = []; afBar(); return afSelShow(); }
    if ((e.key==='Delete' || e.key==='Backspace') && fSel.length > 1 && !e.target.closest('input,textarea,select,.fe')){ const ks = fSel.filter(id=>!id.startsWith('td|') && !FL_LIM[id.slice(3)] && id!=='fk|1:4'); if (!ks.length) return; e.preventDefault(); afPush(); ks.forEach(id=>afText(id, '')); afRender(); } });   /* คลุมหลายช่องแล้วกด Delete = ล้างข้อความ (เว้นเกณฑ์และรหัสเอกสาร) */
  document.addEventListener('input', e=>{ if (e.target.id==='afClrIn' && fDraft) afSetClr(e.target.value); });
  function afSetGrp(i, v){   /* เปลี่ยนชื่อหัวข้อ = เปลี่ยนทุกคอลัมน์ใต้หัวข้อนั้น · ลบชื่อจนว่าง = เอาหัวข้อออก */
    const h = [...document.querySelectorAll('#admPop .afpg [data-fgs]')].find(x=>x.dataset.fgs.split(',').includes(String(i)));
    (h ? h.dataset.fgs.split(',') : [i]).forEach(n=>{ const c = fDraft.cols[+n]; if (v) c.grp = v; else delete c.grp; }); return h;
  }
  function afGrpEnd(ref){   /* คอลัมน์สุดท้ายของกลุ่มเดียวกันในหน้ากรอก: หัวข้อใหม่ต่อท้ายกลุ่ม ไม่แทรกกลาง */
    const ks = flShown(fDraft), E = flGrps(fDraft), R = FORM.flatMap(s=>s.rows); let p = '';
    const own = ks.map(k=>p = k[0]==='n' ? (E[k] ? 'g:'+E[k] : p) : 'r'+(R.findIndex(r=>r.fields.some(f=>f.k===(FIELDS[+k] || {}).k))+1 || 'x'+k)); let i = ks.indexOf(ref); if (i < 0) return ref; while (own[i+1]===own[i]) i++; return ks[i];
  }
  function afText(id, t){ const k = id.slice(3), a = id.slice(0, 2); if (a==='fk') fDraft.hdr[k] = t; else if (a==='fc') fDraft.cols[+k].name = t; else if (a==='fg') afSetGrp(+k, t); else if (a==='fr') fDraft.rows[+k].label = t; else if (a==='fd') fDraft.rows[+k].time = t; }
  /* ช่องด้านบน ↔ หัวกระดาษ เปลี่ยนตามกัน */
  const AF_META = { amCode:'1:4', amName:'0:2', amDept:'1:0' }, AF_TITLE = 'บันทึกการควบคุม Work in-process 1', AF_DEPT = 'แผนกโรงน้ำเชื่อม';
  const afRevOf = t => { const f = forms().find(x=>x.sys); if (t==null) return { rev:f.rev, eff:f.eff }; const r = t.match(/Rev\.?\s*([\w.-]+)/i), d = t.match(/(\d{4})[\/-](\d{2})[\/-](\d{2})/); return { rev:r ? r[1] : f.rev, eff:d ? d.slice(1).join('-') : f.eff }; };
  function afMetaSync(){ const h = fDraft.hdr, r = afRevOf(h['1:3']), v = { amCode:h['1:4'] ?? docCode(), amName:h['0:2'] ?? AF_TITLE, amDept:h['1:0'] ?? AF_DEPT, amRev:r.rev, amEff:r.eff }; Object.entries(v).forEach(([i, t])=>{ const el = $('#'+i); if (el && el!==document.activeElement) el.value = String(t || '').replace(/\n/g, ' '); }); }
  document.addEventListener('input', e=>{ const id = e.target.id; if (!fDraft || (!AF_META[id] && id!=='amRev' && id!=='amEff')) return; if (fTyp!==id){ afPush(); fTyp = id; }
    const k = AF_META[id] || '1:3', v = AF_META[id] ? e.target.value.trim() : docRevGen({ rev:$('#amRev').value.trim(), eff:$('#amEff').value }); fDraft.hdr[k] = v; afCells('fk|'+k).forEach(c=>flSetText(c, v)); });
  /* คอลัมน์ที่เพิ่ม: หัวข้อ + คำอธิบาย ที่พนักงานเห็นในหน้ากรอก · col.grp / col.hint · แสดงเมื่อคลิกหัวคอลัมน์ที่เพิ่มเท่านั้น */
  function afXcfg(box){
    const el = box.querySelector('.afxcfg'), m = fSel.length===1 && fSel[0].match(/^fc\|(\d+)$/), c = m && fDraft.cols[+m[1]]; if (!el) return; el.classList.toggle('hide', !c);
    if (!c){ el.innerHTML = ''; el.dataset.k = ''; return; } if (el.dataset.k===c.k) return; el.dataset.k = c.k;
    el.innerHTML = `<label>หัวข้อในหน้ากรอกของพนักงาน<input data-afxg="${m[1]}" value="${esc(flGrps(fDraft)['n'+m[1]] || '')}" placeholder="ไม่ใส่ = กลุ่มเดียวกับช่องทางซ้าย" maxlength="60"></label><label class="w">คำอธิบายให้พนักงาน<input data-afxh="${m[1]}" value="${esc(c.hint || '')}" placeholder="เช่น ระบุงานที่ทำในชั่วโมงนี้" maxlength="120"></label>`;
  }
  document.addEventListener('input', e=>{ const t = e.target; if (!fDraft || !t.closest || !t.closest('#admPop .afxcfg')) return;
    const i = t.dataset.afxg ?? t.dataset.afxh, c = fDraft.cols[+i]; if (!c) return; if (fTyp!==t){ afPush(); fTyp = t; } const v = t.value.trim(), p = t.dataset.afxg != null ? 'grp' : 'hint'; if (p==='grp'){ const h = afSetGrp(+i, v); if (h) flSetText(h, v); else if (v) afRender(); } else if (v) c[p] = v; else delete c[p];
    if (p==='hint' && xDef(c)){ const h = document.querySelector(`#admPop [data-fc="${i}"]`); if (h) h.textContent = xName(c); } });
  document.addEventListener('change', e=>{ if (fDraft && e.target.closest && e.target.closest('#admPop [data-afxg]')) afRender(); });
  const afBlank = L => { const o = { hdr:{}, clr:{}, bd:{}, cw:{}, mg:[], cols:[], rows:[], hideCols:[], hideRows:[], colOrder:null, rowOrder:null }; Object.keys(o).forEach(k=>{ if (L && L[k]) o[k] = L[k]; }); return o; };
  function formEditDoc(f){
    formLayout(); fDraft = afBlank(JSON.parse(JSON.stringify(f.layout || {}))); gD = null; fSel = []; fFull = true; fDrag = null; fMove = null; fMode = ''; fUndo = []; fTyp = null; fAt = null; const b = (op, t, tip, cls) => `<button type="button" class="btn ${cls || ''}" data-afop="${op}" ${tip ? `title="${tip}" aria-label="${tip}"` : ''}>${t}</button>`, sep = '<span class="afsep"></span>';
    pop(`${hd('แก้ไขฟอร์ม · '+esc(f.code), 'คลิกช่องเพื่อพิมพ์ · ลากคลุมเพื่อเลือกหลายช่อง (ลากเลยขอบได้) หรือคลิกช่องแรกแล้ว Shift+คลิกช่องสุดท้าย · Shift+Enter = ขึ้นบรรทัดใหม่ · ตัวเลขแถว Max/Min คือเกณฑ์ที่ระบบใช้ตรวจจริง')}
      <div class="bd afed ged afw">
        <div class="gmeta"><label>รหัสเอกสาร<input id="amCode"></label><label class="w">ชื่อฟอร์ม<input id="amName"></label><label>ประเภท<input id="amKind" value="${esc(fGrp(f))}"></label><label>แผนก<input id="amDept"></label><label class="s">Rev.<input id="amRev"></label><label>วันที่มีผล<input id="amEff" type="date"></label></div>
        <div class="aftool">${b('row', '+ เพิ่มแถว')}${b('col', '+ เพิ่มคอลัมน์')}${b('head', '+ เพิ่มหัวข้อ')}${sep}${b('drow', 'ลบแถว', '', 'afdel')}${b('dcol', 'ลบคอลัมน์', '', 'afdel')}${sep}${b('merge', 'รวมช่อง')}${b('split', 'แยกช่อง')}${sep}
          ${b('mcol', '↔ ย้ายคอลัมน์')}${b('mrow', '↕ ย้ายแถว')}${sep}<span class="afclr"><b>กว้าง</b></span>${b('thin', '−', 'คอลัมน์แคบลง')}${b('wide', '+', 'คอลัมน์กว้างขึ้น')}${sep}${b('bold', '<b>B</b>', 'ตัวหนา')}
          <span class="afclr" role="group" aria-label="สีตัวหนังสือ">${AF_CLR.map(([c, n])=>`<button type="button" class="afsw" data-afclr="${c}" style="--c:${c}" title="${n}" aria-label="สี${n}"></button>`).join('')}<label class="afsw afcus" title="เลือกสีเอง"><input type="color" id="afClrIn" value="#7A3E9D" aria-label="เลือกสีเอง"></label></span>${sep}${b('undo', '↶ ย้อนกลับ')}
          <div class="grow"></div><button type="button" class="btn" data-afzoomed>↙ ย่อให้พอดี</button></div>
        <div class="afdbar afmbar hide"><div class="afdt"></div>${[-9, -1, 1, 9].map(v=>`<button type="button" class="btn" data-afstep="${v}"></button>`).join('')}${b('undo', '↶ ย้อนกลับ')}<button type="button" class="btn primary" data-afmvx>เสร็จ</button></div>
        <div class="afdbar afmbar afxbar hide" role="status"><div class="afdt"></div>${b('undo', '↶ ย้อนกลับ')}<button type="button" class="btn" data-afmx>ยกเลิก</button></div>
        <div class="afdoc"><div class="afpg wdoc fedit"></div></div>
        <div class="gmeta afxcfg hide"></div>
        <p class="aerr" id="afErr" role="alert"></p></div>
      <div class="ft"><button type="button" class="btn" data-afreset>↺ คืนค่าฟอร์มเดิม</button><button type="button" class="btn" data-afundoall hidden></button><span class="gcnt mu" role="status"></span><button type="button" class="btn" data-adx>ยกเลิก</button><button type="button" class="btn primary" data-adfsave="${f.id}">บันทึก</button></div>`);
    $('#admPop .box').classList.add('wide'); afRender();
  }
  document.addEventListener('input', e=>{ const el = e.target.closest && e.target.closest('#admPop .fe'); if (!el || !fDraft) return; const id = afCellId(el); if (fTyp!==id){ afPush(); fTyp = id; }
    afText(id, el.innerText.replace(/\u00a0/g, ' ').replace(/[ \t]*\n\s*/g, '\n').trim()); afMetaSync(); });
  document.addEventListener('focusout', e=>{ if (e.target.closest && e.target.closest('#admPop .fe') && fDraft) setTimeout(()=>{ if (fDraft && (!document.activeElement || !document.activeElement.closest('#admPop .fe'))) afRender(); }, 0); });
  document.addEventListener('keydown', e=>{ if (e.key==='Enter' && !e.shiftKey && fDraft && e.target.closest && e.target.closest('#admPop .fe')){ e.preventDefault(); e.target.blur(); } });
  document.addEventListener('click', e=>{
    const t = e.target; if (!fDraft || !t.closest('#admPop .box') || !$('#admPop .afw')) return;
    const op = t.closest('[data-afop]'); if (op) return afOp(op.dataset.afop); const cl = t.closest('[data-afclr]'); if (cl) return afSetClr(cl.dataset.afclr);
    if (t.closest('[data-afreset]')){ afPush(); fSel = []; fMove = null; fMode = ''; fDraft = { ...afBlank(), hdr:afDefHdr() }; afRender(); return toast('คืนค่าฟอร์มเดิมแล้ว (ยังไม่บันทึก)'); }
    if (t.closest('[data-afundoall]')){ afPush(); fSel = []; fDraft.hideCols = []; fDraft.hideRows = []; return afRender(); }
    if (t.closest('[data-afmx]')){ fMode = ''; fAt = null; fSel = []; afBar(); return afSelShow(); }
    if (t.closest('[data-afmvx]')){ fMove = null; return afRender(); }
    const sb = t.closest('[data-afstep]'); if (sb && fMove){ const v = +sb.dataset.afstep; return afStep(Math.sign(v), Math.abs(v) > 1); }
    const z = t.closest('[data-afzoomed]'); if (z){ fFull = !fFull; z.textContent = fFull ? '↙ ย่อให้พอดี' : '🔍 ดูขนาดจริง'; return afFit(); }
  });
  /* ค่าที่อยู่นอกรูปแบบฟอร์ม (เกณฑ์ · รหัสเอกสาร · Rev.): คืนค่าเดิม = ใส่ข้อความเดิมเฉพาะช่องที่ต่างจากตอนนี้ */
  function afDefHdr(){
    const h = {}, d = defForms()[0]; Object.keys(FL_LIM).forEach(k=>{ const t = flLimTxt(k, DEFAULT_SETTINGS); if (t!==flLimTxt(k, S())) h[k] = t; });
    if (docCode()!==d.code) h['1:4'] = d.code; if (docRevTxt()!==docRevGen(d)) h['1:3'] = docRevGen(d); return h;
  }
  /* ก่อนบันทึก: แยกช่องที่เป็นค่าจริงออกจากข้อความ · คืน { err, k } หรือ { form, set, hdr } */
  function afCollect(){
    const hdr = { ...fDraft.hdr }, set = {}, form = {}, f = forms().find(x=>x.sys);
    for (const k of Object.keys(FL_LIM)){ if (hdr[k]==null) continue; const ks = FL_LIM[k], n = hdr[k].match(/\d+(?:\.\d+)?/g) || [];
      if (hdr[k]!=='' && n.length!==ks.length) return { k, err:`ช่อง ${ks.length > 1 ? '%DS (GLS / อื่นๆ)' : FL_LIMNM[ks[0]]} ต้องมีตัวเลข ${ks.length} ตัว เพราะเป็นเกณฑ์ที่ระบบใช้ตรวจ` };
      ks.forEach((x, i)=>{ const v = hdr[k]==='' ? '' : x==='diffMax' ? String(+(n[i]/100).toFixed(6)) : n[i]; if (v!==String(S()[x] ?? '')) set[x] = v; }); }
    const all = { ...S(), ...set };
    for (const [a, b, k] of [['phsvMin','phsvMax','5:3'], ['phqcMin','phqcMax','5:7'], ['glsMin','glsMax','5:11'], ['othMin','othMax','5:11']]) if (num(all[a])!=null && num(all[b])!=null && num(all[a]) > num(all[b])) return { k, err:`${FL_LIMNM[a]} (${all[a]}) มากกว่า ${FL_LIMNM[b]} (${all[b]})` };
    Object.keys(FL_LIM).forEach(k=>{ if (hdr[k]===flLimTxt(k, all)) delete hdr[k]; });   /* ตรงกับเกณฑ์แล้ว ไม่ต้องเก็บข้อความซ้ำ */
    if (hdr['1:4']!=null){ const c = hdr['1:4'].replace(/\s+/g, ' '); if (!c) return { k:'1:4', err:'รหัสเอกสารเว้นว่างไม่ได้' }; if (forms().some(x=>x!==f && x.code===c)) return { k:'1:4', err:'รหัสเอกสารนี้มีอยู่แล้ว' }; form.code = c; delete hdr['1:4']; }
    if (hdr['1:3']!=null){ const t = hdr['1:3'], r = t.match(/Rev\.?\s*([\w.-]+)/i), d = t.match(/(\d{4})[\/-](\d{2})[\/-](\d{2})/); form.rev = r ? r[1] : f.rev; form.eff = d ? d.slice(1).join('-') : f.eff; form.revTxt = t===docRevGen(form) ? null : t; delete hdr['1:3']; }
    return { hdr, set, form };
  }
  function formSave(id){
    let limMsg = ''; if (id && !$('#afCode') && fDraft){ const r = afCollect(); if (r.err){ if (fMove || fMode){ fMove = null; fMode = ''; afRender(); } $('#afErr').textContent = r.err; const el = $(`#admPop [data-fk="${r.k}"]`); if (el){ el.scrollIntoView({ block:'nearest', inline:'center' }); el.focus(); } return; }
      const nm = $('#amName').value.trim(), fo = forms().find(x=>x.id===id); if (!nm){ $('#afErr').textContent = 'กรอกชื่อฟอร์มก่อนบันทึก'; return $('#amName').focus(); }
      if (r.hdr['0:2']===AF_TITLE) delete r.hdr['0:2']; if (r.hdr['1:0']===AF_DEPT) delete r.hdr['1:0']; if (nm!==fName(fo)) fo.name = nm===AF_TITLE ? defForms()[0].name : nm; fo.kind = kNorm($('#amKind').value) || fGrp(fo); fo.dept = $('#amDept').value.trim() || AF_DEPT;
      fDraft.hdr = r.hdr; Object.assign(fo, r.form); Object.assign(S(), r.set); const n = Object.keys(r.set); if (n.length) limMsg = ' · เกณฑ์ที่ใช้ตรวจเปลี่ยนเป็น '+n.map(x=>`${FL_LIMNM[x]} ${x==='diffMax' ? (flPct(r.set[x]) || 'ไม่กำหนด') : (r.set[x] || 'ไม่กำหนด')}`).join(', '); }
    if (id && !$('#afCode')){ const fo = forms().find(x=>x.id===id); if (fo && fDraft){ const L = fDraft; fo.layout = (Object.keys(L.hdr).length || L.cols.length || L.rows.length || L.hideCols.length || L.hideRows.length || L.colOrder || L.rowOrder || L.mg.length || [L.clr, L.bd, L.cw].some(o=>Object.keys(o).length)) ? L : null; } fDraft = null; fMove = null; save(); refreshDocCode(); popClose(); renderForms(); return toast('บันทึกฟอร์มแล้ว'+limMsg); }   /* แก้ไขฟอร์มหลักแบบเอกสาร: บันทึกเฉพาะรูปแบบฟอร์ม */
  }
  function formOn(f, on){ f.on = on; f.was = true; save(); renderForms(); document.querySelector(`[data-adfon="${f.id}"]`)?.focus({ preventScroll:true }); toast(on ? 'เปิดใช้งานฟอร์มแล้ว' : 'ปิดใช้งานฟอร์มแล้ว'); }
  /* ==================== ฟอร์มที่เพิ่มเอง: กรอกข้อมูล → สร้างตารางเอกสาร → แก้ต่อในกระดาษ ====================
     โครงเก็บใน form.doc = { w:[กว้างคอลัมน์], G:[[รหัสช่อง]], C:{รหัสช่อง:{t,b,c}}, n } · ช่องที่ผสานกัน = รหัสเดียวกันหลายตำแหน่ง
     หัวเอกสาร (โลโก้ บริษัท ชื่อ รหัส) แยกจากตาราง เก็บใน C['h:co'|'h:name'|'h:cl'|'h:dept'|'h:sd'|'h:code'] */
  let gD = null, gSel = [], gUndo = [], gId = null, gFull = true, gTyp = null, gMode = '', gDrag = null, gMv = null;   /* gMode = 'mcol' | 'mrow' จับลากย้าย (gMv = ช่วงที่เลือก {a,b}) · 'merge' รอลากคลุมช่องที่จะรวม · 'split' รอคลิกช่องที่จะแยก */
  const gHex = v => /^#[0-9a-f]{6}$/i.test(v || '') ? v : '';
  const G_FREQ = [['hour','รายชั่วโมง (24 แถว 08:00–07:00)'], ['shift','รายกะ (3 แถว)'], ['day','รายวัน (31 แถว)'], ['free','กำหนดจำนวนแถวเอง']];
  const gRevTxt = () => docRevGen({ rev:$('#gRev').value.trim(), eff:$('#gEff').value });
  function formEdit(id){
    const f = id ? forms().find(x=>x.id===id) : { code:'', name:'', dept:'แผนกโรงน้ำเชื่อม', rev:'00', eff:ymd(now()), freq:'' };
    if (f.sys) return formEditDoc(f); if (f.doc) return gEdit(f);
    fDraft = null;
    pop(`${hd(id ? 'สร้างตารางให้ฟอร์ม' : 'เพิ่มฟอร์มใหม่', 'กรอกข้อมูลแล้วระบบจะสร้างตารางเอกสารให้ แก้หัวตารางและเพิ่มช่องต่อได้ในกระดาษ')}
      <div class="bd admf"><label>รหัสเอกสาร<input id="afCode" value="${esc(f.code)}" placeholder="เช่น F-FR-012"></label>
      <label>ชื่อฟอร์ม<input id="afName" value="${esc(f.name)}" placeholder="เช่น บันทึกการตรวจถังเก็บ"></label>
      <label>ประเภท<input id="afKind" value="${esc(f.kind || '')}" placeholder="เช่น WIP 1"></label>
      <label>แผนก<input id="afDept" value="${esc(f.dept)}"></label>
      <div class="two"><label>ความถี่การบันทึก<select id="afFreq">${G_FREQ.map(([k, t])=>`<option value="${k}">${t}</option>`).join('')}</select></label><label>จำนวนคอลัมน์ที่ต้องกรอก<input id="afCols" type="number" min="1" max="40" value="8"></label></div>
      <label id="afRowsBox" hidden>จำนวนแถว<input id="afRows" type="number" min="1" max="150" value="10"></label>
      <div class="two"><label>ฉบับแก้ไข (Rev.)<input id="afRev" value="${esc(f.rev)}"></label><label>วันที่มีผล<input id="afEff" type="date" value="${esc(f.eff)}"></label></div>
      <p class="aerr" id="afErr" role="alert"></p></div>
      <div class="ft"><button type="button" class="btn" data-adx>ยกเลิก</button><button type="button" class="btn primary" data-gmake="${id||''}">สร้างตาราง</button></div>`);
    $('#afFreq').onchange = e=>{ $('#afRowsBox').hidden = e.target.value!=='free'; };
  }
  /* ---------- อัปโหลดฟอร์มจากไฟล์ Excel (24/12): เลือกไฟล์ → เลือกแผ่นงาน → บันทึกเป็นร่าง แล้วเปิดให้แก้ต่อในกระดาษ · ตัวอ่านไฟล์อยู่ใน form-import.js ---------- */
  let UP = null;   /* { x:ไฟล์ที่เปิด, file, doc, own:{ช่องที่พิมพ์เอง} } */
  function upOpen(){
    fDraft = null; UP = { own:{} };
    pop(`${hd('อัปโหลดฟอร์ม', 'เลือกไฟล์ Excel หรือ PDF ของฟอร์ม ระบบจะแปลงเป็นตารางให้ แล้วแก้ต่อได้')}
      <div class="bd admf"><label class="updrop"><input type="file" id="upFile" accept=".xlsx,.pdf" aria-label="เลือกไฟล์ Excel หรือ PDF"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 16V4M7 9l5-5 5 5M4 20h16"/></svg><b id="upName">กดเพื่อเลือกไฟล์ หรือลากไฟล์มาวาง</b><small id="upInfo">ไฟล์ Excel (.xlsx) หรือ PDF ไม่เกิน ${XLI_MAX.file} MB</small></label>
      <div id="upMore" hidden><label id="upShBox"><span id="upShT">แผ่นงานในไฟล์</span><select id="upSheet"></select></label>
      <div class="two"><label>รหัสเอกสาร<input id="afCode" placeholder="เช่น F-FR-012"></label><label>แผนก<input id="afDept" value="แผนกโรงน้ำเชื่อม"></label></div>
      <label>ชื่อฟอร์ม<input id="afName" placeholder="เช่น บันทึกการตรวจถังเก็บ"></label>
      <label>ประเภท<input id="afKind" placeholder="เช่น WIP 1"></label>
      <div class="two"><label>ฉบับแก้ไข (Rev.)<input id="afRev" value="00"></label><label>วันที่มีผล<input id="afEff" type="date" value="${ymd(now())}"></label></div></div>
      <p class="aerr" id="afErr" role="alert"></p></div>
      <div class="ft"><button type="button" class="btn" data-adx>ยกเลิก</button><button type="button" class="btn primary" data-upgo disabled>อัปโหลด</button></div>`);
  }
  const upErr = (U, e) => { if (UP!==U) return; U.doc = null; $('#afErr').textContent = e.user ? e.message : 'อ่านไฟล์ไม่ได้ · ต้องเป็นไฟล์ Excel (.xlsx) หรือ PDF'; if (!e.user) console.error('อัปโหลดฟอร์ม', e); };
  async function upFile(file){
    if (!UP || !file) return; const U = UP = { own:UP.own, file:file.name }; $('#afErr').textContent = ''; $('#upMore').hidden = true; $('#admPop [data-upgo]').disabled = true; $('#upName').textContent = file.name; $('#upInfo').textContent = 'กำลังอ่านไฟล์…';
    try { const x = (await file.slice(0, 1024).text()).includes('%PDF-') ? await pdfOpen(file) : await xlOpen(file); if (UP!==U) return; U.x = x; $('#upShT').textContent = x.pdf ? 'หน้าในไฟล์ (อัปโหลดทีละหน้า)' : 'แผ่นงานในไฟล์'; $('#upSheet').innerHTML = x.sheets.map((s, i)=>`<option value="${i}">${esc(s)}</option>`).join(''); $('#upShBox').hidden = x.sheets.length < 2; $('#upMore').hidden = false; await upSheet(0); }
    catch(e){ if (UP===U) $('#upInfo').textContent = 'กดเพื่อเลือกไฟล์ใหม่'; upErr(U, e); }
  }
  async function upSheet(i){
    const U = UP, go = $('#admPop [data-upgo]'), seq = U.seq = (U.seq || 0)+1; U.doc = null; go.disabled = true; $('#afErr').textContent = ''; $('#upInfo').textContent = 'กำลังอ่านไฟล์…';
    try { const d = await U.x.read(i); if (UP!==U || U.seq!==seq) return; U.doc = d; go.disabled = false; $('#upInfo').textContent = d.scan ? 'ไฟล์สแกน เก็บเป็นรูป แก้ตัวหนังสือในรูปไม่ได้ · กดเพื่อเปลี่ยนไฟล์' : `${d.G.length} แถว ${d.G[0].length} คอลัมน์ · กดเพื่อเปลี่ยนไฟล์`;
      const code = (d.texts.join('\n').match(/\bF-[A-Z]{2}-[\w.\/-]*\w/) || [''])[0], name = U.x.sheets.length > 1 && !U.x.pdf ? U.x.sheets[i] : U.file.replace(/\.(xlsx|pdf)$/i, ''); if (!U.own.afCode) $('#afCode').value = code; if (!U.own.afName) $('#afName').value = docTitle(d) || name; if (!U.own.afKind) $('#afKind').value = kNorm(name); }
    catch(e){ if (U.seq===seq){ if (UP===U) $('#upInfo').textContent = 'กดเพื่อเปลี่ยนไฟล์'; upErr(U, e); } }
  }
  function upGo(){
    if (!UP || !UP.doc) return; const v = k => $('#af'+k).value.trim(), er = (m, k) => { $('#afErr').textContent = m; $('#af'+k).focus(); }, code = v('Code'), name = v('Name');
    if (!code) return er('กรอกรหัสเอกสาร', 'Code'); if (!name) return er('กรอกชื่อฟอร์ม', 'Name'); if (forms().some(x=>x.code===code)) return er('รหัสเอกสารนี้มีอยู่แล้ว', 'Code');
    const { texts, scan, ...doc } = UP.doc, f = { id:'f'+Date.now(), code, name, kind:kNorm(v('Kind') || name), dept:v('Dept'), rev:v('Rev') || '00', eff:v('Eff'), freq:'', src:UP.file, on:false, doc };
    if (scan || texts.some(t=>/บริษัท/.test(t))) doc.nohd = 1;   /* ในไฟล์มีหัวเอกสารของตัวเองแล้ว ไม่ต้องใส่หัวของระบบซ้ำ */
    Object.entries({ co:'บริษัท เจ้าคุณเกษตรพืชผล จำกัด', name, cl:'รหัสเอกสาร', dept:f.dept, sd:'วันผลิต (Shift Date) (YYYY-MM-DD):', code }).forEach(([k, t])=>{ doc.C['h:'+k] = gCell({ t, b:1 }); });
    UP = null; forms().push(f); fCard = 'all'; fPick = ''; fQ = ''; save(); renderForms(); gEdit(f); toast('อัปโหลดฟอร์มแล้ว เก็บเป็นร่าง แก้ต่อในกระดาษได้เลย');
  }
  document.addEventListener('change', e=>{ if (e.target.id==='upFile') upFile(e.target.files[0]); else if (e.target.id==='upSheet' && UP) upSheet(+e.target.value); });
  document.addEventListener('input', e=>{ if (UP && /^af(Code|Name|Kind)$/.test(e.target.id)) UP.own[e.target.id] = !!e.target.value.trim(); });
  ['dragover','dragleave','drop'].forEach(n=>document.addEventListener(n, e=>{ if (!UP) return; const z = e.target.closest && e.target.closest('#admPop .updrop'); if (n!=='dragleave') e.preventDefault(); const b = $('#admPop .updrop'); if (b) b.classList.toggle('on', n==='dragover' && !!z); if (n==='drop' && z) upFile(e.dataTransfer.files[0]); }));
  const gCell = o => { const r = { t:o.t || '' }; ['b','c','nb','al','nw'].forEach(k=>{ if (o[k]) r[k] = o[k]; }); return r; };
  function gBuild(f, kind, nCol, nRow){   /* ตารางตั้งต้น: แถวหัว 1 แถว + แถวข้อมูลตามความถี่ */
    const lead = kind==='hour' ? [['วันที่ทางปฏิทิน\n(Calendar Date)', 130], ['Time', 70]] : kind==='shift' ? [['วันที่', 110], ['กะ', 90]] : kind==='day' ? [['วันที่', 80]] : [['ลำดับ', 70]];
    const rows = kind==='hour' ? HOURS.map(h=>['', h]) : kind==='shift' ? SHIFTS.map(x=>['', x.name]) : kind==='day' ? Array.from({ length:31 }, (_, i)=>[String(i+1)]) : Array.from({ length:nRow }, (_, i)=>[String(i+1)]);
    const d = { w:[...lead.map(x=>x[1]), ...Array(nCol).fill(Math.max(100, Math.round((960 - lead.reduce((a, x)=>a+x[1], 0))/nCol)))], G:[], C:{}, n:0 }, add = o => { const k = 'c'+(d.n++); d.C[k] = gCell(o); return k; };
    d.G.push([...lead.map(x=>add({ t:x[0], b:1 })), ...Array.from({ length:nCol }, (_, i)=>add({ t:'คอลัมน์ '+(i+1), b:1 }))]);
    rows.forEach(r=>d.G.push([...r.map(t=>add({ t })), ...Array.from({ length:nCol }, ()=>add({}))]));
    Object.entries({ co:'บริษัท เจ้าคุณเกษตรพืชผล จำกัด', name:f.name, cl:'รหัสเอกสาร', dept:f.dept, sd:'วันผลิต (Shift Date) (YYYY-MM-DD):', code:f.code }).forEach(([k, t])=>{ d.C['h:'+k] = gCell({ t, b:1 }); });
    return d;
  }
  function gMake(id){
    const v = k => $('#af'+k).value.trim(), er = (m, k) => { $('#afErr').textContent = m; $('#af'+k).focus(); }, code = v('Code'), name = v('Name'), kind = v('Freq'), nCol = Number(v('Cols')), nRow = Number(v('Rows'));
    if (!code) return er('กรอกรหัสเอกสาร', 'Code'); if (!name) return er('กรอกชื่อฟอร์ม', 'Name');
    if (forms().some(x=>x.code===code && x.id!==id)) return er('รหัสเอกสารนี้มีอยู่แล้ว', 'Code');
    if (!Number.isInteger(nCol) || nCol < 1 || nCol > 40) return er('จำนวนคอลัมน์ใส่ได้ 1–40', 'Cols');
    if (kind==='free' && (!Number.isInteger(nRow) || nRow < 1 || nRow > 150)) return er('จำนวนแถวใส่ได้ 1–150', 'Rows');
    const d = { code, name, kind:kNorm(v('Kind') || name), dept:v('Dept'), rev:v('Rev') || '00', eff:v('Eff'), freq:{ hour:'รายชั่วโมง', shift:'รายกะ', day:'รายวัน', free:'กำหนดเอง' }[kind] }; d.doc = gBuild(d, kind, nCol, nRow);
    let f = id && forms().find(x=>x.id===id); if (f) Object.assign(f, d); else { f = { id:'f'+Date.now(), ...d, on:false }; forms().push(f); fCard = 'all'; fPick = ''; fQ = ''; }
    save(); renderForms(); gEdit(f); toast('สร้างตารางแล้ว แก้ต่อในกระดาษได้เลย');   /* บันทึกเป็นร่างไว้ก่อน ปิดหน้าต่างแล้วฟอร์มไม่หาย */
  }
  function gTd(d, k, edit, attr){ const c = d.C[k] || { t:'' }, st = [c.b ? 'font-weight:700' : '', gHex(c.c) ? `color:${c.c}` : '', c.nb ? 'border-style:none' : '', c.nw ? 'white-space:nowrap' : '', c.al ? `text-align:${c.al==='r' ? 'right' : 'left'}` : ''].filter(Boolean).join(';'); return `<td data-g="${k}" ${attr || ''} style="${st}" ${edit ? 'contenteditable="true" spellcheck="false"' : ''}>${/^data:image\/(png|jpeg|gif);base64,[\w+\/=]+$/.test(c.img || '') ? `<img class="gimg${c.full ? ' full' : ''}" src="${c.img}" alt="รูปในฟอร์ม">` : ''}${esc(c.t).replace(/\n/g, '<br>')}</td>`; }
  function gPaper(d, f, edit){
    const seen = new Set(), W = d.w.reduce((a, b)=>a+b, 0), H = Math.max(W, 900), ge = edit ? ' ge' : '', h = (k, cls, sp) => gTd(d, 'h:'+k, edit, `class="${cls}${ge}" ${sp || ''}`);
    return (d.nohd ? '' : `<table class="gx ghd" style="width:${H}px"><colgroup>${[7, 19, 31, 13, 17, 13].map(p=>`<col style="width:${p}%">`).join('')}</colgroup><tbody>
      <tr><td rowspan="2"><img src="${XL_LOGO}" alt="โลโก้บริษัท"></td>${h('co', 'l')}${h('name', '', 'colspan="3"')}${h('cl', '')}</tr>
      <tr>${h('dept', 'l')}${h('sd', 'r')}<td class="sd"></td><td class="r" data-grev>${esc(docRevGen(f))}</td>${h('code', '')}</tr></tbody></table>`) + `
      <table class="gx gbd" style="width:${W}px"><colgroup>${d.w.map(w=>`<col style="width:${w}px">`).join('')}</colgroup><tbody>${d.G.map((r, ri)=>`<tr>${r.map((k, ci)=>{ if (seen.has(k)) return ''; seen.add(k);
      let cs = 1, rs = 1; while (r[ci+cs]===k) cs++; while (d.G[ri+rs] && d.G[ri+rs][ci]===k) rs++; return gTd(d, k, edit, `class="${ge}" ${cs > 1 ? `colspan="${cs}"` : ''} ${rs > 1 ? `rowspan="${rs}"` : ''}`); }).join('')}</tr>`).join('')}</tbody></table>`;
  }
  function gEdit(f){
    gId = f.id; gD = JSON.parse(JSON.stringify(f.doc)); gSel = []; gUndo = []; gTyp = null; gMode = ''; gDrag = null; gFull = true; fDraft = null; const b = (op, t, tip, cls) => `<button type="button" class="btn ${cls || ''}" data-gop="${op}" ${tip ? `title="${tip}" aria-label="${tip}"` : ''}>${t}</button>`, sep = '<span class="afsep"></span>';
    pop(`${hd('แก้ไขฟอร์ม · '+esc(f.code), 'คลิกช่องเพื่อพิมพ์ · ลากคลุมเพื่อเลือกหลายช่อง (ลากเลยขอบได้) หรือคลิกช่องแรกแล้ว Shift+คลิกช่องสุดท้าย · Shift+Enter = ขึ้นบรรทัดใหม่')}
      <div class="bd afed ged">
        <div class="gmeta"><label>รหัสเอกสาร<input id="gCode" value="${esc(f.code)}"></label><label class="w">ชื่อฟอร์ม<input id="gName" value="${esc(f.name)}"></label><label>ประเภท<input id="gKind" value="${esc(fGrp(f))}"></label><label>แผนก<input id="gDept" value="${esc(f.dept)}"></label><label class="s">Rev.<input id="gRev" value="${esc(f.rev)}"></label><label>วันที่มีผล<input id="gEff" type="date" value="${esc(f.eff)}"></label></div>
        <div class="aftool">${b('row', '+ เพิ่มแถว')}${b('col', '+ เพิ่มคอลัมน์')}${sep}${b('drow', 'ลบแถว', '', 'afdel')}${b('dcol', 'ลบคอลัมน์', '', 'afdel')}${sep}${b('merge', 'รวมช่อง')}${b('split', 'แยกช่อง')}${sep}
          ${b('mcol', '↔ ย้ายคอลัมน์')}${b('mrow', '↕ ย้ายแถว')}${sep}<span class="afclr"><b>กว้าง</b></span>${b('thin', '−', 'คอลัมน์แคบลง')}${b('wide', '+', 'คอลัมน์กว้างขึ้น')}${sep}${b('bold', '<b>B</b>', 'ตัวหนา')}
          <span class="afclr" role="group" aria-label="สีตัวหนังสือ">${AF_CLR.map(([c, n])=>`<button type="button" class="afsw" data-gclr="${c}" style="--c:${c}" title="${n}" aria-label="สี${n}"></button>`).join('')}<label class="afsw afcus" title="เลือกสีเอง"><input type="color" id="gClrIn" value="#7A3E9D" aria-label="เลือกสีเอง"></label></span>${sep}${b('undo', '↶ ย้อนกลับ')}
          <div class="grow"></div><button type="button" class="btn" data-gzoom></button></div>
        <div class="afdbar afmbar gbar hide" role="status"><div class="afdt"></div>${[-9, -1, 1, 9].map(v=>`<button type="button" class="btn" data-gmv="${v}"></button>`).join('')}${b('undo', '↶ ย้อนกลับ')}<button type="button" class="btn" data-gmx>ยกเลิก</button></div>
        <div class="afdoc"><div class="gpg"></div></div>
        <p class="aerr" id="gErr" role="alert"></p></div>
      <div class="ft"><span class="gcnt mu" role="status"></span><button type="button" class="btn" data-adx>ยกเลิก</button><button type="button" class="btn primary" data-gsave>บันทึก</button></div>`);
    $('#admPop .box').classList.add('wide'); gRender();
  }
  function gRender(){
    const b = $('#admPop .ged'); if (!b || !gD) return; const bd = b.querySelector('.afdoc'), sx = bd.scrollLeft, sy = bd.scrollTop; b.querySelector('.gpg').innerHTML = gPaper(gD, { rev:$('#gRev').value.trim(), eff:$('#gEff').value }, true);
    b.querySelector('[data-gzoom]').textContent = gFull ? '↙ ย่อให้พอดี' : '🔍 ดูขนาดจริง'; b.querySelectorAll('[data-gop="undo"]').forEach(u=>{ u.disabled = !gUndo.length; }); gFit(b); bd.scrollLeft = sx; bd.scrollTop = sy; gShow();
  }
  function gFit(root){ const pg = root.querySelector('.gpg'), bd = root.querySelector('.afdoc'); pg.style.zoom = 1; if (gFull) return; const cs = getComputedStyle(bd), w = bd.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - 2; pg.style.zoom = Math.max(.2, Math.min(1, w / pg.scrollWidth)); }
  function gShow(){
    const b = $('#admPop .ged'); if (!b) return; b.querySelectorAll('.gx td').forEach(t=>t.classList.toggle('fcsel', gSel.includes(t.dataset.g)));
    const n = gSel.filter(k=>!k.startsWith('h:')).length, z = n > 1 && gBox(gSel); $('#admPop .gcnt').textContent = z ? `เลือกอยู่ ${n} ช่อง (${z.r1-z.r0+1} แถว × ${z.c1-z.c0+1} คอลัมน์)` : '';
    const bar = b.querySelector('.gbar'); bar.classList.toggle('hide', !gMode); b.querySelector('.aftool').classList.toggle('hide', !!gMode); b.querySelector('.gpg').className = 'gpg '+(gMode ? 'gm gm-'+gMode : ''); ['merge','split'].forEach(m=>b.querySelector(`[data-gop="${m}"]`).setAttribute('aria-pressed', gMode===m));
    const mv = gMode==='mcol' || gMode==='mrow', col = gMode==='mcol'; bar.querySelectorAll('[data-gmv]').forEach((x, i)=>{ x.hidden = !mv; x.disabled = !gMv; if (mv) x.textContent = (col ? ['⇤ ซ้ายสุด','← ซ้าย','ขวา →','ขวาสุด ⇥'] : ['⤒ บนสุด','↑ ขึ้น','↓ ลง','⤓ ล่างสุด'])[i]; });
    const mx = bar.querySelector('[data-gmx]'); mx.textContent = mv ? 'เสร็จ' : 'ยกเลิก'; mx.classList.toggle('primary', mv); if (mv) gMvShow();
    if (mv) bar.querySelector('.afdt').innerHTML = `<b>${col ? 'ย้ายคอลัมน์' : 'ย้ายแถว'}</b><span>${gMv ? `เลือกอยู่ ${gMv.b-gMv.a+1} ${col ? 'คอลัมน์' : 'แถว'} · กดค้างแล้วลากไปวาง หรือกดลูกศร` : `กดค้างที่${col ? 'คอลัมน์' : 'แถว'} แล้วลากไปวางตำแหน่งใหม่`}</span>`;
    else if (gMode) bar.querySelector('.afdt').innerHTML = gMode==='merge' ? `<b>รวมช่อง</b><span>${gDrag && gDrag.wait ? 'คลิกช่องสุดท้ายที่ต้องการรวม' : 'ลากเมาส์คลุมช่องที่ต้องการรวม แล้วปล่อย · หรือคลิกช่องแรก แล้วคลิกช่องสุดท้าย'}</span>` : '<b>แยกช่อง</b><span>คลิกช่องสีฟ้า (ช่องที่รวมอยู่) เพื่อแยกกลับเป็นช่องเดิม</span>';
  }
  function gRange(ids){   /* ขยายให้ครอบช่องที่คาบเกี่ยวจนเป็นสี่เหลี่ยม → { B, ids } */
    const G = gD.G, S = new Set(ids.filter(k=>!k.startsWith('h:'))); let B = gBox([...S]), ch = !!B; while (ch){ ch = false; for (let y = B.r0; y <= B.r1; y++) for (let x = B.c0; x <= B.c1; x++) if (!S.has(G[y][x])){ S.add(G[y][x]); ch = true; } if (ch) B = gBox([...S]); }
    return { B, ids:[...S] };
  }
  const gJoined = k => { const b = gBox([k]); return !!b && (b.r1 > b.r0 || b.c1 > b.c0); };
  /* ---------- จับแถว/คอลัมน์ลากไปวาง ---------- */
  function gBoxes(){ const m = {}; gD.G.forEach((r, y)=>r.forEach((k, x)=>{ const o = m[k] = m[k] || { r0:y, r1:y, c0:x, c1:x }; o.r1 = Math.max(o.r1, y); o.c1 = Math.max(o.c1, x); })); return m; }
  function gMvShow(to){   /* ไฮไลต์ที่จับอยู่ + เส้นน้ำเงินตรงจุดที่จะวาง */
    const B = gBoxes(), col = gMode==='mcol', N = col ? gD.G[0].length : gD.G.length; document.querySelectorAll('#admPop .gbd td').forEach(t=>{ const o = B[t.dataset.g]; if (!o) return; const a = col ? o.c0 : o.r0, b = col ? o.c1 : o.r1;
      t.classList.toggle('gmvs', !!gMv && a <= gMv.b && b >= gMv.a); t.classList.toggle('gin', to!=null && a===to); t.classList.toggle('gina', to!=null && to===N && b===N-1); });
  }
  function gMoveCalc(a, b, to){   /* ลองย้ายช่วง a..b ไปก่อนตำแหน่ง to · คืน null ถ้าจะตัดผ่านช่องที่รวมไว้ */
    const col = gMode==='mcol', n = b-a+1, t = to > b ? to-n : to, G = gD.G.map(r=>[...r]), mv = r => { const M = r.splice(a, n); r.splice(t, 0, ...M); }; if (col) G.forEach(mv); else mv(G);
    if (gSquare(G)) return { G, t, n, fresh:{} };
    const inn = new Set(), out = new Set(), isIn = (y, x) => { const i = col ? x : y; return i >= t && i < t+n; }; G.forEach((r, y)=>r.forEach((k, x)=>(isIn(y, x) ? inn : out).add(k)));   /* ออกจากกลุ่มหัวตาราง: ได้ช่องหัวใหม่ว่างๆ */
    const fresh = {}; let i = 0; inn.forEach(k=>{ if (out.has(k)) fresh[k] = 'c'+(gD.n+i++); }); if (!i) return null; G.forEach((r, y)=>r.forEach((k, x)=>{ if (isIn(y, x) && fresh[k]) r[x] = fresh[k]; })); return gSquare(G) ? { G, t, n, fresh } : null;
  }
  const gMvN = () => gMode==='mcol' ? gD.G[0].length : gD.G.length;
  function gMvOk(to, memo = {}){ if (to < 0 || to > gMvN() || (to >= gMv.a && to <= gMv.b+1)) return false; if (!(to in memo)) memo[to] = !!gMoveCalc(gMv.a, gMv.b, to); return memo[to]; }
  function gMvApply(to){
    const r = gMoveCalc(gMv.a, gMv.b, to); if (!r) return; gPush(); gTyp = null; Object.entries(r.fresh).forEach(([k, nk])=>{ gD.C[nk] = gCell({ ...gD.C[k], t:'' }); gD.n++; }); gD.G = r.G;
    if (gMode==='mcol'){ const M = gD.w.splice(gMv.a, r.n); gD.w.splice(r.t, 0, ...M); } gMv = { a:r.t, b:r.t+r.n-1 }; gRender(); const c = document.querySelector('#admPop .gbd td.gmvs'); if (c && !gDrag) c.scrollIntoView({ block:gMode==='mcol' ? 'nearest' : 'nearest', inline:'nearest' });
  }
  function gMvStep(v){ if (!gMv) return; const N = gMvN(), d = Math.sign(v), memo = {}; if (Math.abs(v) > 1){ for (let p = d < 0 ? 0 : N; d < 0 ? p < gMv.a : p > gMv.b+1; p -= d) if (gMvOk(p, memo)) return gMvApply(p); }
    else for (let p = d < 0 ? gMv.a-1 : gMv.b+2; p >= 0 && p <= N; p += d) if (gMvOk(p, memo)) return gMvApply(p); toast(d < 0 ? (gMode==='mcol' ? 'อยู่ซ้ายสุดแล้ว' : 'อยู่บนสุดแล้ว') : (gMode==='mcol' ? 'อยู่ขวาสุดแล้ว' : 'อยู่ล่างสุดแล้ว')); }
  function gMvOver(){   /* เมาส์อยู่ตรงไหน → จุดวางที่ใกล้ที่สุดที่วางได้ */
    const D = gDrag, tb = $('#admPop .gbd'), N = gMvN(); if (!tb) return; let to = N;
    if (gMode==='mcol'){ const r = tb.getBoundingClientRect(), k = r.width/gD.w.reduce((a, b)=>a+b, 0); let x = r.left; for (let i = 0; i < N; i++){ if (D.x < x + gD.w[i]*k/2){ to = i; break; } x += gD.w[i]*k; } }
    else for (let i = 0; i < N; i++){ const r = tb.rows[i].getBoundingClientRect(); if (D.y < (r.top+r.bottom)/2){ to = i; break; } }
    D.to = null; if (to < gMv.a || to > gMv.b+1) for (let d = 0; d <= N && D.to==null; d++) for (const p of [to-d, to+d]) if (gMvOk(p, D.memo)){ D.to = p; break; }
    gMvShow(D.to); $('#admPop .gpg').classList.add('gdr');
  }
  function gSetMode(m){ const pre = gBox(gSel); gMv = m==='mcol' && pre ? { a:pre.c0, b:pre.c1 } : m==='mrow' && pre ? { a:pre.r0, b:pre.r1 } : null; gMode = m; gDrag = null; if (m){ gSel = []; if (document.activeElement && document.activeElement.closest('#admPop .ge')) document.activeElement.blur(); getSelection().removeAllRanges(); }
    document.querySelectorAll('#admPop .gbd td').forEach(t=>{ t.classList.toggle('gjoin', t.colSpan > 1 || t.rowSpan > 1); t.classList.remove('gmvs', 'gin', 'gina'); }); gShow(); }
  const gPush = s => { gUndo.push(s || JSON.stringify(gD)); if (gUndo.length > 50) gUndo.shift(); document.querySelectorAll('#admPop [data-gop="undo"]').forEach(u=>{ u.disabled = false; }); };
  const G_META = { gCode:'h:code', gName:'h:name', gDept:'h:dept' };
  const gMetaSync = () => Object.entries(G_META).forEach(([i, k])=>{ const v = gD.C[k].t.replace(/\n/g, ' '); if ($('#'+i).value!==v) $('#'+i).value = v; });
  function gBox(ids){ let r0 = 1e9, r1 = -1, c0 = 1e9, c1 = -1; gD.G.forEach((r, y)=>r.forEach((k, x)=>{ if (ids.includes(k)){ r0 = Math.min(r0, y); r1 = Math.max(r1, y); c0 = Math.min(c0, x); c1 = Math.max(c1, x); } })); return r1 < 0 ? null : { r0, r1, c0, c1 }; }
  const gNewCell = o => { const k = 'c'+(gD.n++); gD.C[k] = gCell(o || {}); return k; };
  function gSquare(G){   /* ทุกช่องผสานยังเป็นสี่เหลี่ยมติดกันไหม */
    const m = {}; G.forEach((r, y)=>r.forEach((k, x)=>{ const o = m[k] = m[k] || { y0:y, y1:y, x0:x, x1:x, n:0 }; o.y1 = Math.max(o.y1, y); o.x0 = Math.min(o.x0, x); o.x1 = Math.max(o.x1, x); o.n++; })); return Object.values(m).every(o=>(o.y1-o.y0+1)*(o.x1-o.x0+1)===o.n);
  }
  function gOp(op){
    if (op==='undo'){ gMv = null; gDrag = null; if (gUndo.length){ gD = JSON.parse(gUndo.pop()); gSel = []; gTyp = null; gMetaSync(); gRender(); if (gMode) gSetMode(gMode); } return; }
    if (op==='mcol' || op==='mrow') return gSetMode(op);
    if (gMode && op===gMode) return gSetMode('');   /* กดปุ่มเดิมซ้ำ = ยกเลิก */
    if (op==='merge' && gSel.filter(k=>!k.startsWith('h:')).length < 2) return gSetMode('merge');
    if (op==='split' && !gSel.some(gJoined)){ if (!gD.G.flat().some(gJoined)) return toast('ตารางนี้ยังไม่มีช่องที่รวมอยู่'); return gSetMode('split'); }
    gMode = ''; const G = gD.G, nr = G.length, nc = G[0].length, b = gBox(gSel);
    if (op==='bold' ? !gSel.length : !b && op!=='row' && op!=='col') return toast('คลิกเลือกช่องในตารางก่อน');
    if ((op==='drow' && b.r1-b.r0+1 >= nr) || (op==='dcol' && b.c1-b.c0+1 >= nc)) return toast('ลบทั้งหมดไม่ได้ ต้องเหลืออย่างน้อย 1 แถว 1 คอลัมน์');
    if ((op==='row' && nr >= 200) || (op==='col' && nc >= 60)) return toast('ตารางใหญ่สุดได้ 200 แถว 60 คอลัมน์');
    const snap = JSON.stringify(gD);
    if (op==='row'){ const y = b ? b.r1 : nr-1, R = G[y].map((k, x)=>G[y+1] && G[y+1][x]===k ? k : gNewCell()); G.splice(y+1, 0, R); gSel = [R[b ? b.c0 : 0]]; }
    if (op==='col'){ const x = b ? b.c1 : nc-1; G.forEach(r=>r.splice(x+1, 0, r[x+1]===r[x] ? r[x] : gNewCell({ b:(gD.C[r[x]]||{}).b }))); gD.w.splice(x+1, 0, 100); gSel = [G[b ? b.r0 : 0][x+1]]; }
    if (op==='drow'){ G.splice(b.r0, b.r1-b.r0+1); gSel = []; }
    if (op==='dcol'){ G.forEach(r=>r.splice(b.c0, b.c1-b.c0+1)); gD.w.splice(b.c0, b.c1-b.c0+1); gSel = []; }
    if (op==='thin' || op==='wide') for (let x = b.c0; x <= b.c1; x++) gD.w[x] = Math.max(34, Math.min(600, Math.round(gD.w[x]*(op==='wide' ? 1.2 : 1/1.2))));
    if (op==='merge'){ const B = gRange(gSel).B;
      const od = [...new Set(G.slice(B.r0, B.r1+1).flatMap(r=>r.slice(B.c0, B.c1+1)))], k = od[0]; { const ts = od.map(i=>gD.C[i].t).filter(Boolean), own = ts.filter(t=>!/^คอลัมน์ \d+$/.test(t)); gD.C[k].t = own.length ? own.join('\n') : ts[0] || ''; }   /* ชื่อตั้งต้น "คอลัมน์ N" ไม่ต้องเอามาต่อกัน */
      for (let y = B.r0; y <= B.r1; y++) for (let x = B.c0; x <= B.c1; x++) G[y][x] = k; gSel = [k]; }
    if (op==='split'){ const done = new Set(); let n = 0; G.forEach(r=>r.forEach((k, x)=>{ if (!gSel.includes(k)) return; if (!done.has(k)){ done.add(k); return; } r[x] = gNewCell({ ...gD.C[k], t:'' }); n++; })); if (!n) return; }
    if (op==='bold'){ const on = !gSel.every(k=>gD.C[k].b); gSel.forEach(k=>{ if (on) gD.C[k].b = 1; else delete gD.C[k].b; }); }
    const live = new Set(gD.G.flat()); Object.keys(gD.C).forEach(k=>{ if (!k.startsWith('h:') && !live.has(k)) delete gD.C[k]; }); gPush(snap); gTyp = null; gRender();
  }
  function gColor(c){ if (!gSel.length) return toast('คลิกช่องที่ต้องการเปลี่ยนสีก่อน'); gPush(); gTyp = null; gSel.forEach(i=>{ if (c==='#000000') delete gD.C[i].c; else gD.C[i].c = c; }); gRender(); }
  function gSave(){
    const v = k => $('#g'+k).value.trim(), code = v('Code'), name = v('Name'), er = (m, k) => { $('#gErr').textContent = m; $('#g'+k).focus(); };
    if (!code) return er('กรอกรหัสเอกสารก่อนบันทึก', 'Code'); if (!name) return er('กรอกชื่อฟอร์มก่อนบันทึก', 'Name');
    if (forms().some(x=>x.code===code && x.id!==gId)) return er('รหัสเอกสารนี้มีอยู่แล้ว', 'Code');
    Object.assign(forms().find(x=>x.id===gId), { code, name, kind:kNorm(v('Kind') || name), dept:v('Dept'), rev:v('Rev') || '00', eff:v('Eff'), doc:gD }); save(); popClose(); renderForms(); toast('บันทึกฟอร์มแล้ว');
  }
  function gView(f){
    gFull = false; pop(`${hd('ฟอร์ม · '+esc(f.code), `${esc(f.name)} · ${esc(docRevGen(f))}`)}<div class="bd afdoc"><div class="gpg">${gPaper(f.doc, f, false)}</div></div>
      <div class="ft"><button type="button" class="btn" data-gvz>🔍 ดูขนาดจริง</button><div style="flex:1"></div>${fActs(f)}<button type="button" class="btn" data-adx>ปิด</button></div>`);
    const p = $('#admPop'); p.querySelector('.box').classList.add('wide'); gFit(p); p.querySelector('[data-gvz]').onclick = e=>{ gFull = !gFull; gFit(p); e.currentTarget.textContent = gFull ? '↙ ย่อให้พอดี' : '🔍 ดูขนาดจริง'; };
  }
  document.addEventListener('click', e=>{ const t = e.target, c = s => t.closest && t.closest(s); if (!c('#admPop')) return; if (c('[data-gmake]')) return gMake(c('[data-gmake]').dataset.gmake); if (!gD) return; if (c('[data-gmx]')) return gSetMode(''); if (c('[data-gmv]')) return gMvStep(+c('[data-gmv]').dataset.gmv);
    if (c('[data-gop]')) return gOp(c('[data-gop]').dataset.gop); if (c('[data-gsave]')) return gSave(); if (c('[data-gzoom]')){ gFull = !gFull; return gRender(); } if (c('[data-gclr]')) return gColor(c('[data-gclr]').dataset.gclr); });
  document.addEventListener('mousedown', e=>{ if (!gD || !e.target.closest) return; if (e.target.closest('#admPop [data-gop],#admPop [data-gclr]')) return e.preventDefault(); const td = e.target.closest('#admPop .ged .ge'); if (!td || e.button) return; const k = td.dataset.g;
    const body = !k.startsWith('h:');
    if (gMode==='mcol' || gMode==='mrow'){ e.preventDefault(); if (!body) return; const z = gBox([k]), a = gMode==='mcol' ? z.c0 : z.r0, b = gMode==='mcol' ? z.c1 : z.r1; if (!gMv || a < gMv.a || b > gMv.b) gMv = { a, b }; gDrag = { on:true, mv:true, x0:e.clientX, y0:e.clientY, memo:{}, to:null }; return gShow(); }
    if (gMode==='split'){ e.preventDefault(); if (!body || !gJoined(k)) return toast('ช่องนี้ไม่ได้รวมอยู่ คลิกช่องสีฟ้า'); gSel = [k]; return gOp1('split'); }
    if (gMode==='merge'){ e.preventDefault(); if (!body) return toast('รวมได้เฉพาะช่องในตาราง'); if (gDrag && gDrag.wait){ gSel = gRange([gDrag.from, k]).ids; gDrag = null; if (gSel.length > 1) return gOp1('merge'); } gDrag = { from:k, on:true }; gSel = [k]; return gShow(); }
    if (e.ctrlKey || e.metaKey){ e.preventDefault(); gSel = gSel.includes(k) ? gSel.filter(x=>x!==k) : [...gSel, k]; return gShow(); }
    if (e.shiftKey && body && gSel[0] && !gSel[0].startsWith('h:')){ e.preventDefault(); gSel = [gSel[0], ...gRange([gSel[0], k]).ids.filter(x=>x!==gSel[0])]; return gShow(); }
    gSel = [k]; gDrag = body ? { from:k, on:true } : null; gShow(); });
  const gOp1 = op => { gMode = ''; gOp(op); };
  /* ลากคลุมหลายช่องแบบ Excel */
  function gDragTo(k){   /* ขยายพื้นที่ที่คลุมมาถึงช่อง k */
    if (!k || (k===gDrag.from && !gDrag.moved)) return; if (!gDrag.moved){ gDrag.moved = true; gDragScroll(); } const a = document.activeElement; if (a && a.closest('#admPop .ge')) a.blur(); getSelection().removeAllRanges();
    if (k===gDrag.last) return; gDrag.last = k; gSel = k===gDrag.from ? [k] : [gDrag.from, ...gRange([gDrag.from, k]).ids.filter(x=>x!==gDrag.from)]; gShow(); $('#admPop .gpg').classList.add('gdr');
  }
  function gCellAt(x, y){   /* ช่องที่ใกล้เมาส์ที่สุด แม้เมาส์ออกนอกตารางหรือนอกกรอบ */
    const tb = $('#admPop .gbd'), bd = $('#admPop .ged .afdoc'); if (!tb || !bd) return null; const t = tb.getBoundingClientRect(), d = bd.getBoundingClientRect(), R = d.left + bd.clientWidth, B = d.top + bd.clientHeight, mid = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
    const el = document.elementFromPoint(mid(x, Math.max(t.left, d.left)+3, Math.min(t.right, R)-3), mid(y, Math.max(t.top, d.top)+3, Math.min(t.bottom, B)-3)), td = el && el.closest('#admPop .gbd td'); return td ? td.dataset.g : null;
  }
  function gDragScroll(){   /* ลากไปชิดขอบหรือเลยขอบ → เลื่อนตารางให้ ยิ่งเลยไกลยิ่งเร็ว */
    const D = gDrag, step = () => { if (gDrag!==D || !D.on || !gD) return; const bd = $('#admPop .ged .afdoc'); if (!bd) return; const d = bd.getBoundingClientRect(), E = 36, v = (p, lo, hi) => p < lo+E ? -Math.min(26, 3 + (lo+E-p)/5) : p > hi-E ? Math.min(26, 3 + (p-hi+E)/5) : 0;
      const x0 = bd.scrollLeft, y0 = bd.scrollTop; bd.scrollLeft += v(D.x, d.left, d.left+bd.clientWidth); bd.scrollTop += v(D.y, d.top, d.top+bd.clientHeight); if (bd.scrollLeft!==x0 || bd.scrollTop!==y0){ if (D.mv) gMvOver(); else gDragTo(gCellAt(D.x, D.y)); } requestAnimationFrame(step); }; requestAnimationFrame(step);
  }
  document.addEventListener('mousemove', e=>{ if (!gD || !gDrag || !gDrag.on) return; if (!(e.buttons & 1)){ gDrag = null; const g = $('#admPop .gpg'); if (g) g.classList.remove('gdr'); return; } gDrag.x = e.clientX; gDrag.y = e.clientY;
    if (gDrag.mv){ e.preventDefault(); if (!gDrag.moved){ if (Math.hypot(e.clientX-gDrag.x0, e.clientY-gDrag.y0) < 5) return; gDrag.moved = true; gDragScroll(); } return gMvOver(); }
    const k = gCellAt(e.clientX, e.clientY); if (gDrag.moved || k!==gDrag.from) e.preventDefault(); gDragTo(k); });
  document.addEventListener('dragstart', e=>{ if (gD && e.target.nodeType && (e.target.closest || e.target.parentElement) && (e.target.closest ? e.target : e.target.parentElement).closest('#admPop .ged .gpg')) e.preventDefault(); });   /* ไม่ให้เบราว์เซอร์ลากข้อความแทนการคลุมช่อง */
  document.addEventListener('scroll', e=>{ if (gD && gDrag && gDrag.on && gDrag.moved && e.target.classList && e.target.classList.contains('afdoc')){ if (gDrag.mv) gMvOver(); else gDragTo(gCellAt(gDrag.x, gDrag.y)); } }, true);   /* หมุนล้อเมาส์ระหว่างลากก็คลุมต่อ */
  document.addEventListener('keydown', e=>{ if ((e.key==='Delete' || e.key==='Backspace') && gD && gSel.length > 1 && !e.target.closest('input,textarea,select,.ge') && gSel.some(k=>(gD.C[k]||{}).t && !k.startsWith('h:'))){ e.preventDefault(); gPush(); gTyp = null; gSel.forEach(k=>{ if (!k.startsWith('h:')) gD.C[k].t = ''; }); gRender(); } });   /* คลุมหลายช่องแล้วกด Delete = ล้างข้อความ */
  document.addEventListener('mouseup', ()=>{ if (!gD || !gDrag || !gDrag.on) return; const d = gDrag; gDrag = null; const pg = $('#admPop .gpg'); if (pg) pg.classList.remove('gdr'); if (d.mv){ if (d.moved && d.to!=null) gMvApply(d.to); else gMvShow(); return; } if (d.moved) getSelection().removeAllRanges();
    if (gMode!=='merge') return; if (gSel.length > 1) return gOp1('merge'); gDrag = { from:d.from, wait:true }; gShow(); });
  document.addEventListener('keydown', e=>{ if (!gD || !gMode) return; if (e.key==='Escape'){ e.stopPropagation(); if (gDrag && gDrag.mv && gDrag.moved){ gDrag = null; $('#admPop .gpg').classList.remove('gdr'); return gMvShow(); } return gSetMode(''); }
    const st = gMode==='mcol' ? { ArrowLeft:-1, ArrowRight:1 }[e.key] : gMode==='mrow' ? { ArrowUp:-1, ArrowDown:1 }[e.key] : 0; if (st && gMv && !e.target.closest('input,textarea,select')){ e.preventDefault(); gMvStep(st); } });
  document.addEventListener('focusin', e=>{ const td = gD && e.target.closest && e.target.closest('#admPop .ge'); if (!td) return; gTyp = null; if (!gSel.includes(td.dataset.g)){ gSel = [td.dataset.g]; gShow(); } });
  document.addEventListener('keydown', e=>{ if (e.key==='Enter' && !e.shiftKey && gD && e.target.closest && e.target.closest('#admPop .ge')){ e.preventDefault(); e.target.blur(); } });
  document.addEventListener('input', e=>{ if (!gD || !e.target.closest || !e.target.closest('#admPop')) return; const id = e.target.id;
    if (id==='gClrIn') return gColor(e.target.value);
    if (G_META[id]){ gD.C[G_META[id]].t = e.target.value; const td = $(`#admPop [data-g="${G_META[id]}"]`); if (td) td.textContent = e.target.value; return; }   /* ช่องด้านบน ↔ หัวกระดาษ เปลี่ยนตามกัน */
    if (id==='gRev' || id==='gEff'){ const g = $('#admPop [data-grev]'); if (g) g.textContent = gRevTxt(); return; }
    const td = e.target.closest('.ge'); if (!td) return; const k = td.dataset.g; if (gTyp!==k){ gPush(); gTyp = k; } gD.C[k].t = td.innerText.replace(/\u00a0/g, ' ').replace(/[ \t]*\n[ \t]*/g, '\n').trim(); if (k.startsWith('h:')) gMetaSync(); });

  function formInfo(f){   /* ฟอร์มที่เพิ่มเอง: ยังไม่มีตาราง แสดงข้อมูลที่กรอกไว้ */
    const r = [['รหัสเอกสาร', f.code], ['ชื่อฟอร์ม', f.name], ['ประเภท', fGrp(f)], ['แผนก', f.dept], ['ความถี่การบันทึก', f.freq], ['ฉบับแก้ไข (Rev.)', f.rev], ['วันที่มีผล', fmtDate(f.eff)], ['สถานะ', f.on ? 'ใช้งาน' : f.was ? 'ปิดใช้งาน' : 'ร่าง']];
    pop(`${hd('ข้อมูลฟอร์ม · '+esc(f.code))}<div class="bd"><dl class="finfo">${r.map(([a, b])=>`<dt>${a}</dt><dd>${esc(b || '–')}</dd>`).join('')}</dl><p class="finote">ฟอร์มนี้ยังไม่มีตาราง กด "สร้างตาราง" เพื่อสร้างแล้วแก้ต่อได้เลย</p></div><div class="ft">${fAct('del', 'ลบฟอร์ม', 'data-adfdel', f)}<div style="flex:1"></div><button type="button" class="btn" data-adx>ปิด</button><button type="button" class="btn primary" data-adfedit="${f.id}">สร้างตาราง</button></div>`);
  }
  function formView(){   /* แสดงฟอร์มปัจจุบันเป็นหน้าตาเอกสาร (ใบเปล่า พื้นขาว) */
    const f = forms().find(x=>x.sys), tpl = '1900-01-01', had = !!store.docs[tpl];
    const tbl = xlTable(tpl); if (!had) delete store.docs[tpl];   /* ใบตัวอย่าง: ไม่ทิ้งข้อมูลไว้ในระบบ */
    pop(`${hd('ฟอร์มปัจจุบัน · '+esc(f.code), `${esc(f.name)} · ${esc(docRevTxt())} · ${FORM.length} ขั้นตอน · ${FIELDS.length} ช่อง`)}
      <div class="bd afdoc"><div class="afpg wdoc">${tbl}</div></div>
      <div class="ft"><button type="button" class="btn" data-afzoom>🔍 ดูขนาดจริง</button><div style="flex:1"></div>${fActs(f)}<button type="button" class="btn" data-adx>ปิด</button></div>`);
    const p = $('#admPop'), pg = p.querySelector('.afpg'), bd = p.querySelector('.afdoc');
    p.querySelector('.box').classList.add('wide');
    pg.querySelectorAll('tr[data-h] > td:first-child, td.sd').forEach(td=>{ td.textContent = ''; });   /* ใบเปล่า: ไม่ใส่วันที่ */
    const fit = () => { pg.style.zoom = 1; const cs = getComputedStyle(bd), w = bd.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - 2; pg.style.zoom = Math.min(1, w / pg.scrollWidth); };
    fit(); requestAnimationFrame(fit);
    p.querySelector('[data-afzoom]').onclick = e=>{ const full = pg.style.zoom==='1'; if (full) fit(); else pg.style.zoom = 1; e.currentTarget.textContent = full ? '🔍 ดูขนาดจริง' : '↙ ย่อให้พอดี'; };   /* สลับ ย่อพอดีกล่อง / ขนาดจริง (เลื่อนดูได้) */
  }

  function confirmPop(t, msg, attr, okTxt, danger){
    pop(`${hd(t)}<div class="bd"><p class="acf">${msg}</p></div><div class="ft"><button type="button" class="btn" data-adx>ยกเลิก</button><button type="button" class="btn ${danger?'dangerf':'primary'}" ${attr}>${okTxt}</button></div>`);
  }

  function init(){
    applyUsers(); refreshDocCode();
    const R = ROLES.find(r=>r.id==='ad'); if (R){ R.views = ['dash','sum','arch','forms','qc']; R.start = 'dash'; R.desc = 'ตรวจและติดตามเอกสาร · งานบันทึก · คลังเอกสาร · ฟอร์มเอกสาร'; }   /* ออฟฟิศ: 4 เมนู (เอาตั้งค่า/บัญชีผู้ใช้ออก · จัดการกะยังไม่ทำ) */
    if (!$('#admCss')){ const st = document.createElement('style'); st.id = 'admCss'; st.textContent = CSS; document.head.appendChild(st); }
    document.addEventListener('click', e=>{
      const t = e.target, c = s => t.closest(s);
      if (t.id==='admPop' && gD) return;   /* กันกดพลาดนอกกล่องระหว่างแก้ตาราง */
      if (c('[data-adx]') || t.id==='admPop') return popClose();
      if (c('[data-adfadd]')) return upOpen(); if (c('[data-upgo]')) return upGo(); if (c('[data-adfedit]')) return formEdit(c('[data-adfedit]').dataset.adfedit);
      if (c('[data-adfsave]')) return formSave(c('[data-adfsave]').dataset.adfsave);
      if (c('[data-adfview]')){ const f = forms().find(x=>x.id===c('[data-adfview]').dataset.adfview); return f && f.doc ? gView(f) : f && !f.sys ? formInfo(f) : formView(); } if (c('[data-adcrit]')) return setView('settings');
      if (c('[data-adfon]')){ const f = forms().find(x=>x.id===c('[data-adfon]').dataset.adfon); if (f.sys && f.on) return confirmPop('ปิดใช้งานฟอร์ม WIP1', 'พนักงานจะบันทึกข้อมูล WIP1 ไม่ได้จนกว่าจะเปิดใช้งานอีกครั้ง · เอกสารเดิมยังดูได้ตามปกติ', `data-adfoff="${f.id}"`, 'ปิดใช้งาน', 1); return formOn(f, !f.on); }
      if (c('[data-adfoff]')){ popClose(); return formOn(forms().find(x=>x.id===c('[data-adfoff]').dataset.adfoff), false); }
      if (c('[data-fcard]')){ fCard = c('[data-fcard]').dataset.fcard; renderForms(); return document.querySelector(`[data-fcard="${fCard}"]`).focus({ preventScroll:true }); }
      if (c('[data-adfdel]')){ const f = forms().find(x=>x.id===c('[data-adfdel]').dataset.adfdel);
        if (f.sys) return f.on ? confirmPop('ลบฟอร์ม WIP1 ไม่ได้', 'ฟอร์มนี้มีข้อมูลที่พนักงานบันทึกไว้ จึงลบไม่ได้ · ถ้าไม่ต้องการใช้ ให้ปิดใช้งานแทน (พนักงานจะบันทึกข้อมูลใหม่ไม่ได้)', `data-adfoff="${f.id}"`, 'ปิดใช้งานแทน', 1) : toast('ฟอร์ม WIP1 มีข้อมูลที่บันทึกไว้ ลบไม่ได้ · ตอนนี้ปิดใช้งานอยู่แล้ว');
        return confirmPop('ลบฟอร์ม', `ลบฟอร์ม <b>${esc(f.code)} · ${esc(f.name)}</b> ออกจากระบบ?`, `data-adfdelok="${f.id}"`, 'ลบฟอร์ม', 1); }
      if (c('[data-adfdelok]')){ const a = A(); a.forms = forms().filter(x=>x.id!==c('[data-adfdelok]').dataset.adfdelok); save(); popClose(); renderForms(); return toast('ลบฟอร์มแล้ว'); }
    });
  }
  const CSS = `
  .admh{display:flex;align-items:flex-end;gap:16px;margin-bottom:16px}.admh>div{flex:1}.admh h2{margin:0;font-size:22px;color:var(--forest)}.admh p{margin:4px 0 0;color:var(--muted);font-size:14px}
  .admk{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:12px;margin-bottom:16px}.admk>div{background:#fff;border:1px solid var(--line-soft);border-radius:16px;padding:14px 18px}.admk small{display:block;color:var(--muted);font-size:13px}.admk b{font-size:26px;color:var(--forest)}
  .admt{overflow:auto}.admt table{width:100%;border-collapse:collapse;font-size:14px}
  .admt th{text-align:left;font-weight:600;font-size:12.5px;color:var(--green);background:var(--head);padding:10px 14px;white-space:nowrap;border-bottom:1px solid var(--line)}
  .admt td{white-space:nowrap;padding:11px 14px;border-bottom:1px solid var(--line-soft);vertical-align:middle}.admt tbody tr:last-child td{border-bottom:0}.admt tbody tr:hover td{background:var(--tint)}
  .admt td.w{white-space:normal;min-width:240px}.admt .c{text-align:center}.admt .r{text-align:right}.admt .mu,.afs .mu{color:var(--muted)}.admt .nm{font-weight:600;margin-right:8px}
  .admt tr.off td{color:var(--muted)}.admt tr.off .av{filter:grayscale(1);opacity:.6}
  .aact{display:inline-flex;gap:6px;justify-content:flex-end}.btn.sm{padding:5px 11px;font-size:13px;border-radius:9px}.btn.danger{color:var(--danger);border-color:#F2C6C1}.btn.danger:hover{background:var(--danger-bg)}
  .btn.dangerf{background:var(--danger);border-color:var(--danger);color:#fff}
  .ast{display:inline-block;font-size:12px;font-weight:600;padding:2px 10px;border-radius:99px;white-space:nowrap}.ast.on{background:var(--ok-bg);color:var(--ok)}.ast.off{background:var(--danger-bg);color:var(--danger)}.ast.draft{background:var(--warn-bg);color:var(--warn)}
  .ast.opt{background:var(--sunken);color:var(--muted)}.ast.req{background:#FFF1DE;color:#9A4A12}.ast.calc{background:var(--calc);color:var(--calc-ink)}
  .admsys{background:var(--tint);color:var(--green)}
  .admnote{font-size:13px;color:var(--muted);margin:12px 4px 0}
  .atools{display:flex;gap:12px;align-items:center;padding:12px 14px;border-bottom:1px solid var(--line-soft);flex-wrap:wrap}
  .atools .seg{display:flex;gap:4px;background:var(--sunken);padding:4px;border-radius:12px;flex-wrap:wrap}.atools .seg button{border:0;background:none;padding:6px 12px;border-radius:9px;cursor:pointer;font-size:13.5px;color:var(--muted)}
  .atools .seg button.on{background:#fff;color:var(--ink);font-weight:600;box-shadow:0 1px 3px rgba(0,0,0,.08)}.atools .seg i{font-style:normal;font-size:12px;opacity:.7}
  .atools input{margin-left:auto;min-width:240px;border:1px solid var(--line);border-radius:10px;padding:8px 12px}
  .aun{display:flex;align-items:center;gap:10px}.aun .av{width:32px;height:32px;border-radius:9px;background:var(--accent);color:var(--accent-text);display:grid;place-items:center;font-weight:700;flex:none}
  #admPop{position:fixed;inset:0;background:rgba(10,30,20,.38);display:flex;align-items:center;justify-content:center;z-index:80;padding:20px}#admPop.hide{display:none}
  #admPop .box{background:#fff;border-radius:18px;width:min(560px,100%);max-height:calc(100vh - 40px);display:flex;flex-direction:column;box-shadow:0 20px 60px rgba(0,0,0,.25)}
  #admPop .hd{display:flex;align-items:flex-start;gap:12px;padding:18px 22px 14px;border-bottom:1px solid var(--line-soft)}#admPop .hd>div{flex:1}#admPop h3{margin:0;font-size:18px;color:var(--forest)}#admPop .hd small{color:var(--muted);font-size:13px}
  #admPop .x{border:0;background:none;font-size:24px;line-height:1;cursor:pointer;color:var(--muted)}
  #admPop .bd{padding:18px 22px;overflow:auto}#admPop .ft{display:flex;justify-content:flex-end;gap:8px;padding:14px 22px;border-top:1px solid var(--line-soft)}
  .admf label{display:flex;flex-direction:column;gap:5px;font-size:13px;color:var(--muted);margin-bottom:12px}.admf input,.admf select{border:1px solid var(--line);border-radius:10px;padding:9px 12px;font-size:14.5px;color:var(--ink);background:#fff}
  .achk{display:flex !important;flex-direction:row !important;align-items:flex-start;gap:10px !important;padding:10px 12px;border:1px solid var(--line);border-radius:10px;color:var(--ink) !important;font-size:14px !important;cursor:pointer}.achk small{display:block;color:var(--muted);font-size:12.5px}.achk input{margin-top:4px}
  .admf .two{display:grid;grid-template-columns:1fr 1fr;gap:12px}.aerr{color:var(--danger);font-size:13px;margin:0;min-height:18px}.acf{margin:0;line-height:1.7}.acf small{color:var(--muted)}
  .afs{border:1px solid var(--line-soft);border-radius:12px;margin-bottom:12px;overflow:hidden}.afsh{display:flex;align-items:baseline;gap:10px;padding:10px 14px;background:var(--head)}.afsh b{color:var(--forest)}.afsh span{margin-left:auto;font-size:12.5px;color:var(--muted)}
  .afs table{width:100%;border-collapse:collapse;font-size:13.5px}.afs td{padding:7px 14px;border-top:1px solid var(--line-soft)}.afs td.r{text-align:right}
  `;
  return { init, views:[
    { id:'forms', label:'จัดการฟอร์มเอกสาร', roles:['ad'], icon:IC.form, render:renderForms },
  ] };
})();
