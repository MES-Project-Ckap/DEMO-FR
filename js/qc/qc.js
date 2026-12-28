/* =====================================================================
   qc.js · ส่วนของ QC (บันทึกผลตรวจคุณภาพ)
   ---------------------------------------------------------------------
   ไฟล์นี้ถูกโหลดก่อนสคริปต์หลักใน wip1-demo.html (ต่อจาก head.js)
   - เขียนโค้ดทั้งหมดไว้ใน (function(){ ... })() เท่านั้น
   - เรียกใช้ฟังก์ชันของไฟล์หลักได้เฉพาะ "ตอนทำงาน" (ใน init/page/render) ไม่ใช่ตอนโหลดไฟล์
   - รายละเอียดข้อมูลและฟังก์ชันที่ใช้ได้: ดู HANDOFF-QC.md

   หน้า "ผลตรวจ QC" = ฟอร์มตามแบบ Excel ของ QC
   "รายงานการควบคุมคุณภาพระหว่างกระบวนการผลิต โรงผลิตน้ำเชื่อม 2 (1)" (ชีต โรงผลิต_2-1)
   คอลัมน์ตามเอกสาร QC เท่านั้น: T104 · U300 · F502/F505 · F504/F505 · U700 · T1000 · 24 ชั่วโมง (08:00–07:00)

   ที่เก็บข้อมูล (คีย์ใหม่)
     store.qc.sheet['YYYY-MM-DD']['HH:00'] = { t104ds, t104ph, u300ds, ..., t1000ca, _by, _at }
   T103 ไม่อยู่ในเอกสาร QC จึงไม่มีในฟอร์มนี้ · pHQC กรอกที่หน้าเอกสาร WIP1 (ไฟล์หลัก)
   ช่องที่ตรงกับฟอร์มพนักงาน → ส่งค่าไปที่เอกสาร WIP1 ด้วย (เฉพาะชั่วโมงที่พนักงานบันทึกแล้ว)
     T104 %DS → rows[h].ds104  (ช่อง %DS ของ T104 ในฟอร์มพนักงาน · ส่งเฉพาะค่าตัวเลข)
   กรอกทีละชั่วโมงในฟอร์มด้านบน (แบบฟอร์มพนักงาน) → กดบันทึก → ค่าลงคอลัมน์ในตาราง Excel ด้านล่าง (ดูอย่างเดียว)
   ช่องวัดค่ารับเฉพาะตัวเลข · ข้อความได้แค่ test Iodine และประเภทผลิตภัณฑ์
   ===================================================================== */
(function(){
  'use strict';

  /* หน้า "ผลตรวจ QC" มี 2 แบบ แยกกันเหมือนพนักงาน (23/12): 'doc' = ดูเอกสาร (ปุ่มแก้ไข/ส่งอยู่หัวเอกสาร) · 'edit' = หน้ากรอก
     '' = กดจากเมนู: QC ไปหน้ากรอกของวันนี้ (ส่งแล้ว = ดูเอกสาร) · หัวหน้า ดูเอกสารก่อนเสมอ */
  let qcMode = '';
  const isEdit = d => canEdit(d) && (qcMode==='edit' || (!qcMode && !isHead()));
  let qcDate = '', selH = '', rEdit = null, qG = '', wOther = {};   const draft = {};   // selH = ชั่วโมงที่กำลังกรอก · draft = ค่าที่พิมพ์ในฟอร์มแต่ยังไม่บันทึก · rEdit = รอบตรวจที่กำลังตั้ง (ยังไม่บันทึก)
  const has = v => v!=null && v!=='';
  const isTxt = v => has(v) && num(v)==null;
  const nowIso = () => new Date().toISOString();
  const hm = iso => new Date(iso).toTimeString().slice(0,5);
  const dmy = d => { const [y,m,dd] = d.split('-'); return `${+dd}/${+m}/${y}`; };
  /* รหัสเอกสารตามใบ QC จริง (มุมขวาบน / มุมขวาล่าง = วันที่บังคับใช้ : แก้ไขครั้งที่) */
  const DOC = { code:'F-QC-02.1', rev:'01/07/69 : 02', co:'บริษัท เจ้าคุณเกษตรพืชผล จำกัด', title:'รายงานการควบคุมคุณภาพระหว่างกระบวนการผลิต โรงผลิตน้ำเชื่อม 2 (1)' };
  const PRODS = ['HFS','F75','MS50','GLS','IMO','MDS'];
  const NOTES = ['น้ำตาล'];
  const IODS = ['น้ำตาล'];   // ผล test Iodine มีแค่น้ำตาล (ตามเกณฑ์ใน Excel) · ค่าเก่าที่เคยบันทึกเป็นอย่างอื่นยังแสดงอยู่
    /* เหตุผลที่ QC เคยพิมพ์เอง (จำไว้ให้เลือกครั้งต่อไป) · store.qc.reasons */
  const reasons = () => [...new Set([...GNOTES, ...((store.qc && store.qc.reasons) || [])])];
  const GNOTES = ['โรงแป้งหยุดส่ง','รอระดับ','Cir','Off GLS2470','GLS 2470'];   // ข้อความแทนค่าที่ใช้บ่อย (ตาม Excel)
  /* ข้อความแทนค่าของกลุ่ม: ช่องตัวเลขที่เปิดในกลุ่มนั้นมีข้อความเดียวกันทุกช่อง */
  const numCols = (g, hi, r) => COLS.filter(c=>c.g===g && !c.text && isOpen(c, hi, r));
  const noteOf = (g, dr, hi, r) => { const cs = numCols(g, hi, r); const t = cs.length ? String(dr[cs[0].k] ?? '') : '';
    return t && isTxt(t) && cs.every(c=>String(dr[c.k] ?? '')===t) ? t : ''; };

  /* ---------- เกณฑ์ ---------- */
  const rng = (v, lo, hi) => rangeMsg(v, lo, hi);
  const U300PH = { HFS:[4.1,4.5], F75:[4.1,4.5], MS50:[5.5,6.0], IMO:[4.9,5.1] };
  const U300DE = { HFS:[10,15], F75:[10,15], MS50:[10,15], IMO:[10,15], GLS:[10,15], MDS:[15,20] };
  const max100 = v => num(v) > 100 ? 'เกิน 100.0' : '';

  /* ---------- คอลัมน์ (op = ช่องในฟอร์มพนักงานที่ส่งค่าไปด้วย) ---------- */
  const COLS = [
    { k:'t104ds',  g:'T104', h:'%DS', op:'ds104', spec:()=>{ const s=S(); return `Sac GLS ${esc(s.glsMin)} – ${esc(s.glsMax)}<br>อื่นๆ ${esc(s.othMin)}-${esc(s.othMax)}`; },
      chk:(v,c)=>{ const s=S(); return c.gls ? rng(v, num(s.glsMin), num(s.glsMax)) : rng(v, num(s.othMin), num(s.othMax)); } },
    { k:'t104ph',  g:'T104', h:'pH', op:'phqc', spec:()=>'5.1-6.0', chk:v=>rng(v, 5.1, 6.0) },
    { k:'u300ds',  g:'U300', h:'%DS', spec:()=>'-' },
    { k:'u300ph',  g:'U300', h:'pH', spec:()=>'HFS , F75 = 4.1-4.5<br>MS50 = 5.5-6.0<br>GLS = -<br>IMO = 4.9 – 5.1',
      chk:(v,c)=>{ const r = U300PH[c.prod]; return r ? rng(v, r[0], r[1]) : ''; } },
    { k:'u300de',  g:'U300', h:'%DE', spec:()=>'HFS,MS,IMO,F75 = 10-15<br>GLS = 10-15<br>MDS = 15 – 20',
      chk:(v,c)=>{ const r = U300DE[c.prod]; return r ? rng(v, r[0], r[1]) : ''; } },
    { k:'u300iod', g:'U300', h:'test Iodine', spec:()=>'น้ำตาล', text:1, list:'qcNotes', opts:()=>IODS, ph:'เลือกผล test Iodine' },
    { k:'u300prod',g:'U300', h:'ประเภท<br>ผลิตภัณฑ์', text:1, list:'qcProds', tall:1, opts:()=>PRODS, ph:'เลือกประเภทผลิตภัณฑ์' },
    { k:'f502ds',  g:'F502/F505', h:'%DS' }, { k:'f502cd', g:'F502/F505', h:'CD' }, { k:'f502color', g:'F502/F505', h:'Color' }, { k:'f502ac', g:'F502/F505', h:'Ac 720' },
    { k:'f504ds',  g:'F504/F505', h:'%DS' }, { k:'f504cd', g:'F504/F505', h:'CD' }, { k:'f504color', g:'F504/F505', h:'Color' }, { k:'f504ac', g:'F504/F505', h:'Ac 720' },
    { k:'u700ds',  g:'U700', h:'%DS', spec:()=>'-' },
    { k:'u700cd',  g:'U700', h:'CD', spec:()=>'≤100.0', chk:max100 },
    { k:'u700color',g:'U700', h:'Color', spec:()=>'≤100.0', chk:max100 },
    { k:'u700ac',  g:'U700', h:'Ac 720' },
    { k:'t1000ca', g:'T1000', h:'Ca++' },
  ];
  const CI = Object.fromEntries(COLS.map((c,i)=>[c.k, i]));
  /* รอบตรวจ (ช่องสีเทา = ไม่ใช่รอบ กรอกไม่ได้) · hi = ลำดับชั่วโมง 08:00 = 0
     QC ตั้งเองได้ที่ปุ่ม "ตั้งรอบตรวจ" ตามตาราง S-QC-02.2 (ทุกชั่วโมง / ทุก 2 ชม. / ทุก 4 ชม. 09,13,17,21,01,05 / 3 ครั้งต่อวัน 09,17,01 / เลือกเอง)
     ที่เก็บ: store.qc.rounds = { def:{ กลุ่ม:[hi,…] }, days:{ 'YYYY-MM-DD':{ กลุ่ม:[hi,…] } } }
       days[วัน] = รอบของวันนั้น · ไม่มี → ใช้ def (ค่าเริ่มต้น) · ไม่มี def → ใช้ RDEF (ตาม Excel เดิม)
     ค่าเริ่มต้นตาม Excel: T104/U300 ทุก 2 ชม. (09,11,…) · F502/F504 ทุก 4 ชม. (10,14,…) · U700 ทุก 4 ชม. (09,13,…) · T1000 ทุก 8 ชม. (09,17,01) */
  const GRPS = ['T104','U300','F502/F505','F504/F505','U700','T1000'];
  const every = (n, at) => HOURS.map((_, i)=>i).filter(i=>i%n===at);
  const RDEF = () => ({ T104:every(2,1), U300:every(2,1), 'F502/F505':every(4,2), 'F504/F505':every(4,2), U700:every(4,1), T1000:every(8,1) });
  const rStore = () => { store.qc = store.qc || {}; return store.qc.rounds = store.qc.rounds || { days:{} }; };
  const roundsOf = d => { const r = rStore(), x = r.days[d] || r.def || RDEF(); GRPS.forEach(g=>{ if (!x[g]) x[g] = RDEF()[g]; }); return x; };
  const isOpen = (c, hi) => roundsOf(qcDate)[c.g].includes(hi);
  /* ฟอร์มรอบตรวจ (21/12): QC สร้างฟอร์มเก็บไว้ได้หลายฟอร์ม แล้วเลือกว่าวันไหนใช้ฟอร์มไหน
     เช่น ใช้ฟอร์ม A → เปลี่ยนเป็นฟอร์ม B → กลับมาใช้ฟอร์ม A ได้ทันที · "ค่าตาม Excel" (RDEF) เป็นฟอร์มแรกเสมอ แก้/ลบไม่ได้
     ที่เก็บ: store.qc.rounds.sets = [{ id, name, hs:{ กลุ่ม:[hi,…] }, at, by }]
     การใช้ฟอร์ม = คัดลอกชั่วโมงของฟอร์มไปเป็นรอบของวัน (days/def) · แก้ฟอร์มทีหลังไม่ย้อนไปเปลี่ยนวันที่ใช้ไปแล้ว */
  const sameR = (a, b) => GRPS.every(g=>{ const x = a[g] || [], y = b[g] || []; return x.length===y.length && x.every((v,i)=>v===y[i]); });
  const pickR = x => Object.fromEntries(GRPS.map(g=>[g, [...(x[g] || [])].sort((p, q)=>p-q)]));
  const rSets = () => { const r = rStore(); return r.sets = r.sets || []; };
  const formOf = id => id==='excel' ? { id:'excel', name:'ค่าตาม Excel', hs:RDEF() } : rSets().find(t=>t.id===id);
  /* ชื่อฟอร์มที่ตรงกับรอบนี้ · ไม่ตรงฟอร์มไหน = '' */
  const setNameOf = x => sameR(x, RDEF()) ? 'ค่าตาม Excel' : (rSets().find(t=>sameR(t.hs, x)) || {}).name || '';
  /* ความถี่ตาม S-QC-02.2 · n = ทุก n ชม. · ชั่วโมงเริ่ม = ชั่วโมงแรกของรอบ */
  const FREQ = [[1,'ทุกชั่วโมง'],[2,'ทุก 2 ชม.'],[4,'ทุก 4 ชม.'],[8,'ทุก 8 ชม.'],[0,'เลือกเอง']];
  /* ดูว่าชุดชั่วโมงเป็นรอบแบบ "ทุก n ชม." หรือไม่ → [n, เริ่ม] · ไม่ใช่ → [0, 0] */
  const freqOf = hs => { for (const [n] of FREQ){ if (!n) continue; for (let a = 0; a < n; a++){ const e = every(n, a); if (e.length===hs.length && e.every((x,i)=>x===hs[i])) return [n, a]; } } return [0, 0]; };

  /* ---------- ข้อมูล ---------- */
  const qs = () => { store.qc = store.qc || {}; store.qc.sheet = store.qc.sheet || {}; return store.qc.sheet; };
  const sheetRow = (d, h, make) => { const s = qs(); if (!s[d]){ if (!make) return {}; s[d] = {}; }
    if (!s[d][h]){ if (!make) return {}; s[d][h] = {}; } return s[d][h]; };
  const docRow = (d, h) => store.docs[d] && store.docs[d].rows[h];
  const plainH = h => String(h || '').replace(/<br>/g, ' ');
  const qcLog = (d, make) => { store.qc.log = store.qc.log || {}; if (make && !store.qc.log[d]) store.qc.log[d] = []; return store.qc.log[d] || []; };
  const vals = (d, h) => Object.assign({}, sheetRow(d, h));
  /* ประเภทผลิตภัณฑ์ของ U300: ของชั่วโมงนั้น หรือชั่วโมงก่อนหน้าที่ใกล้ที่สุดในวันเดียวกัน */
  function prodAt(d, h){
    for (let i = HOURS.indexOf(h); i >= 0; i--){ const p = sheetRow(d, HOURS[i]).u300prod; if (has(p)) return String(p).trim().toUpperCase(); }
    return '';
  }
  const issued = () => { store.qc = store.qc || {}; return store.qc.issue = store.qc.issue || {}; };   // วันที่เคยเบิกไว้ (ปุ่มเบิกเอาออกแล้ว 23/12 · เก็บไว้ให้ใบเก่ายังเปิดได้): { วันที่: { at, by, uid } }
  const dates = () => [...new Set([...docDates(), ...Object.keys(qs()), ...Object.keys(issued()), curSlot().date])].sort().reverse();

  /* บันทึกค่าหลายช่องของชั่วโมงเดียว แล้วส่งค่าที่ตรงกับฟอร์มพนักงานไปด้วย · map = { key: value } */
  function setVals(d, h, map, why, lateWhy){
    const s = sheetRow(d, h, true), keys = Object.keys(map);
    /* ประวัติการแก้ไข: เปลี่ยนค่าที่เคยบันทึกไว้แล้ว → จด ช่อง/ชั่วโมง ค่าเดิม → ค่าใหม่ ใครแก้ เมื่อไร (เหตุผล = เหตุผลตอนดึงกลับมาแก้) */
    const n = now(), at = ymd(n) + 'T' + n.toTimeString().slice(0,8), sb = subOf(d);
    s._fb = s._fb || {};
    if (isHead() && sb && !sb.snap) sb.snap = JSON.parse(JSON.stringify(qs()[d] || {}));   // หัวหน้าแก้ → ช่องที่ต่างจากตอนส่งขึ้นสีเหลือง + "เดิม …"
    const st = isHead() ? [`ระหว่างตรวจ (${me().role} แก้)`, 'hi'] : !sb || !sb.st ? ['ก่อนส่ง', ''] : sb.recall ? ['หลังส่ง · ดึงกลับมาแก้', 'hi'] : sb.st==='returned' ? ['หลังถูกตีกลับ', 'mid'] : ['หลังส่ง', 'hi'];
    keys.forEach(k=>{ const was = s[k] ?? '', to = map[k] ?? '';
      if ((has(was) || isHead()) && String(was) !== String(to)){ const c = COLS.find(x=>x.k===k);
        /* คนที่บันทึกค่าเดิม: คนที่แก้ช่องนี้ครั้งล่าสุด → คนกรอกช่องนี้ครั้งแรก → คนบันทึกชั่วโมงนี้ล่าสุด (ข้อมูลก่อนมีการจดรายช่อง) */
        const prev = qcLog(d).filter(x=>x.h===h && x.k===k).pop();
        const first = prev ? { by: prev.by, role: prev.role || roleByName(prev.by), at: prev.at }
          : s._fb[k] || (s._by ? { by: s._by, role: roleByName(s._by), at: s._at } : null);
        qcLog(d, true).push({ h, k, f: c ? `${c.g} ${plainH(c.h)}` : k, from: String(was), to: String(to), by: me().name, uid: me().id, role: me().role, at,
          first, st: st[0], stc: st[1], cat: why ? why.cat : '', note: why ? why.note : '', why: !why && sb && sb.recall ? (sb.note || '') : '' }); }
      if (!has(was) && has(to)) s._fb[k] = { by: me().name, uid: me().id, r: myRole().id, role: me().role, at };   // คนที่บันทึกค่าช่องนี้ครั้งแรก
    });
    /* บันทึกย้อนหลัง: ช่องที่ยังว่าง แล้วมากรอกหลังหมดชั่วโมงนั้น → เก็บไว้ในประวัติ (หัวหน้าเติมช่องว่าง = อยู่ในประวัติการแก้ไขแล้ว) */
    const lt = lateKeys(d, h, map);
    if (lt.length){ store.qc.late = store.qc.late || {};
      (store.qc.late[d] = store.qc.late[d] || []).push({ h, at, by: me().name, uid: me().id, role: me().role, why: lateWhy ? [lateWhy.cat, lateWhy.note].filter(Boolean).join(' · ') : '',
        vals: lt.map(k=>{ const c = COLS.find(x=>x.k===k); return { k, f: c ? `${c.g} ${plainH(c.h)}` : k, v: String(map[k]) }; }) }); }
    keys.forEach(k=>{ if (map[k]==='') delete s[k]; else s[k] = map[k]; });
    s._by = me().name; s._at = nowIso();
    const r = docRow(d, h), sent = hasData(r) ? [['t104ds','%DS T104'],['t104ph','pHQC']].filter(([k])=>keys.includes(k) && has(map[k]) && !isTxt(map[k])).map(x=>x[1]) : [];   // ค่าไปถึงฟอร์มพนักงานใน save() → qcSync (production.js)
    save(); updateQcBadge(); renderQcAlerts();
    toast(`บันทึกผล QC ชั่วโมง ${h} แล้ว${sent.length ? ' · ส่ง '+sent.join(', ')+' ไปฟอร์มพนักงาน' : ''}`);
  }

  /* ---------- ตั้งรอบตรวจ (QC เลือกเองว่าจะกรอกชั่วโมงไหน) ---------- */
  /* ชั่วโมงที่กลุ่มนี้มีข้อมูลแล้ว (เอาออกจากรอบไม่ได้ ไม่งั้นค่าที่บันทึกจะซ่อน) */
  const usedHrs = (d, g) => HOURS.map((h, i)=>i).filter(i=>COLS.some(c=>c.g===g && has(sheetRow(d, HOURS[i])[c.k])));
  const SHN = [['กะเช้า','08:00–15:00'],['กะบ่าย','16:00–23:00'],['กะดึก','00:00–07:00']];
  /* rEdit._f = ฟอร์มที่กำลังเปิด: '' = รอบของวันที่เลือก · 'excel' / id = ฟอร์มที่สร้างไว้ · 'new' = กำลังสร้างฟอร์มใหม่
     rEdit._base = ชั่วโมงตั้งต้น (ไว้ดูว่าแก้อะไรไปบ้าง) */
  /* หน้าแบบง่าย (22/12): เลือกวันที่ + ฟอร์มจากดรอปดาวน์ · 1 จุดตรวจ = 1 บรรทัด (ความถี่ · เริ่ม · ชั่วโมงที่ตรวจ)
     ตารางกดทีละชั่วโมงเปิดเฉพาะจุดที่กด "เลือกชั่วโมง" (rEdit._o) */
  function roundPanel(d){
    const ed = rEdit, fm = ed._f, saved = ed._base || roundsOf(d), cust = ed._c || {}, opn = ed._o || {}, form = fm && fm!=='new' ? formOf(fm) : null;
    const forms = [formOf('excel'), ...rSets()], live = forms.find(t=>sameR(t.hs, roundsOf(d))), own = form && fm!=='excel';
    let nChg = 0;
    const row = g => {
      const hs = ed[g], used = fm ? [] : usedHrs(d, g), [n0, a] = freqOf(hs), n = cust[g] ? 0 : n0, was = saved[g];
      const chg = hs.length!==was.length || hs.some((x,k)=>x!==was[k]); if (chg) nChg++;
      const pick = !opn[g] ? '' : `<div class="rsp-pick"><p>กดชั่วโมงเพื่อเลือกหรือเอาออก · ช่องเข้ม = ตรวจ${used.length ? ' · จุดเขียว = มีผลแล้ว เอาออกไม่ได้' : ''}</p>${SHN.map(([nm], si)=>`<div class="rsp-sh"><span>${nm}</span><div class="qr-cs">${HOURS.map((h, i)=>Math.floor(i/8)!==si ? '' : `<button type="button" class="qr-c ${hs.includes(i) ? 'on' : ''} ${used.includes(i) ? 'used' : ''}" data-qrh="${g}|${i}" aria-pressed="${hs.includes(i)}" aria-label="${esc(g)} ${h}">${h.slice(0,2)}</button>`).join('')}</div></div>`).join('')}</div>`;
      return `<div class="rsp-g ${opn[g] ? 'open' : ''}"><div class="rsp-r">
          <b class="rsp-n">${esc(g)}</b>
          <select data-qrf="${esc(g)}" aria-label="ความถี่ ${esc(g)}">${FREQ.map(([k, t])=>`<option value="${k}" ${k===n?'selected':''}>${t}</option>`).join('')}</select>
          ${n > 1 ? `<label class="rsp-st">เริ่ม <select data-qra="${esc(g)}" aria-label="เริ่ม ${esc(g)}">${HOURS.slice(0, n).map((h, k)=>`<option value="${k}" ${k===a?'selected':''}>${h}</option>`).join('')}</select></label>` : '<span class="rsp-st"></span>'}
          <span class="rsp-h">${hs.length===24 ? 'ทุกชั่วโมง' : hs.length ? hs.map(k=>HOURS[k].slice(0,2)).join('&ensp;') : 'ไม่ตรวจ'}</span>
          <span class="rsp-c">${hs.length} ครั้ง${chg ? '<i>แก้แล้ว</i>' : ''}</span>
          <button type="button" class="rsp-b" data-qropen="${esc(g)}" aria-expanded="${!!opn[g]}">${opn[g] ? 'ปิด' : 'เลือกชั่วโมง'}</button></div>${pick}</div>`; };
    const list = GRPS.map(row).join(''), mode = ed._m || 'day', del = ed._del===fm;
    const useSel = `<label class="qr-mode"><span>ใช้กับ</span><select name="qrm"><option value="day" ${mode==='day'?'selected':''}>เฉพาะวันที่ ${dmy(d)}</option><option value="def" ${mode==='def'?'selected':''}>วันนี้และวันต่อไป</option></select></label>`;
    const cancel = '<button class="btn" data-qrx>ยกเลิก</button>', asNew = c => `<button class="btn ${c}" data-qrnew>บันทึกเป็นฟอร์มใหม่</button>`;
    const msg = nChg ? `<span class="qr-dirty">แก้ ${nChg} จุด ยังไม่บันทึก</span>` : '';
    /* แถบล่าง: แสดงเฉพาะปุ่มที่ใช้ได้ตอนนั้น */
    const foot = fm==='new' ? `<div class="grow"></div>${cancel}<button class="btn primary qr-sv" data-qrcreate>สร้างฟอร์ม</button>`
      : form && nChg ? `${msg}<div class="grow"></div>${cancel}${own ? asNew('') + '<button class="btn primary qr-sv" data-qrfsave>บันทึกฟอร์ม</button>' : asNew('primary')}`
      : form ? `<div class="grow"></div>${useSel}<button class="btn primary qr-sv" data-qrapply>ใช้ฟอร์มนี้</button>`
      : `${msg}<div class="grow"></div>${nChg ? cancel + asNew('') : ''}${useSel}<button class="btn primary qr-sv" data-qrsave ${nChg || mode==='def' ? '' : 'disabled'}>บันทึก</button>`;
    /* บรรทัดชื่อฟอร์ม: เฉพาะตอนสร้าง หรือเปิดฟอร์มที่สร้างเอง */
    const name = fm==='new' || own ? `<div class="rsp-nm"><label><span>${fm==='new' ? 'ตั้งชื่อฟอร์ม' : 'ชื่อฟอร์ม'}</span><input class="qr-nm" data-qrname maxlength="40" placeholder="ฟอร์มที่ ${rSets().length + 1}" value="${esc(ed._n || '')}"></label>
        ${own ? `<button type="button" class="btn" data-qrfsave>บันทึกชื่อ</button><button type="button" class="btn rsp-del ${del ? 'sure' : ''}" data-qrdel="${fm}">${del ? 'กดอีกครั้งเพื่อลบ' : 'ลบฟอร์ม'}</button>` : ''}</div>` : '';
    return `<div class="rsp-top">
        <label><span>วันที่</span><select id="qrDate">${dates().map(x=>`<option value="${x}" ${x===d?'selected':''}>${dmy(x)}${x===curSlot().date?' (วันนี้)':''}</option>`).join('')}</select></label>
        <label><span>ฟอร์ม</span><select id="qrForm">${fm==='new' ? '<option value="new" selected>ฟอร์มใหม่</option>' : ''}${!live ? `<option value="" ${fm ? '' : 'selected'}>ตั้งเองเฉพาะวันนี้ (ใช้อยู่)</option>` : ''}${forms.map(t=>`<option value="${t.id}" ${(fm || (live || {}).id)===t.id ? 'selected' : ''}>${esc(t.name)}${t===live || (live && t.id===live.id) ? ' (ใช้อยู่)' : ''}</option>`).join('')}</select></label>
        ${!fm && live && live.id!=='excel' ? `<button type="button" class="btn" data-qrset="${live.id}">แก้ฟอร์มนี้</button>` : ''}
        ${fm ? `<button type="button" class="btn" data-qrx>‹ กลับไปวันที่ ${dmy(d)}</button>` : ''}
        <div class="grow"></div>${fm==='new' ? '' : '<button type="button" class="btn" data-qrnew>＋ สร้างฟอร์มใหม่</button>'}</div>
      ${name}
      <div class="rsp-list"><div class="rsp-r rsp-hd"><span>จุดตรวจ</span><span>ความถี่</span><span></span><span>ชั่วโมงที่ตรวจ</span><span>ต่อวัน</span><span></span></div>${list}</div>
      <div class="qr-save ${nChg ? 'has' : ''}">${foot}</div>`;
  }
  /* หน้าเมนู "ตั้งรอบตรวจ" (view แยกในแถบข้าง) */
  function roundPage(rel){
    const ds = dates(); if (!qcDate || !ds.includes(qcDate)) qcDate = ds[0];
    if (!rEdit || rEdit._d !== qcDate) rEdit = Object.assign(JSON.parse(JSON.stringify(roundsOf(qcDate))), { _d:qcDate, _c:{} });
    rel.innerHTML = `<div class="card opsec qx-card qr-page">${roundPanel(qcDate)}</div>`;
  }
  /* เปิดฟอร์ม/เริ่มฟอร์มใหม่ในตาราง · hs = ชั่วโมงตั้งต้น */
  const openForm = (f, hs, name) => { rEdit = Object.assign(pickR(hs), { _d:qcDate, _c:{}, _f:f, _base:pickR(hs), _n:name || '', _m:(rEdit && rEdit._m) || 'day' });
    GRPS.forEach(g=>{ rEdit._c[g] = freqOf(rEdit[g])[0] === 0; }); };
  function bindRound(rel){
    const re = () => { const y = window.scrollY; roundPage(rel); window.scrollTo(0, y); };
    rel.addEventListener('input', e=>{ if (e.target.dataset && 'qrname' in e.target.dataset) rEdit._n = e.target.value; });   // ไม่วาดใหม่ระหว่างพิมพ์
    rel.addEventListener('change', e=>{
      if (e.target.id==='qrDate'){ qcDate = e.target.value; selH = ''; rEdit = null; return re(); }
      if (e.target.id==='qrForm'){ const t = formOf(e.target.value); if (!t || sameR(t.hs, roundsOf(qcDate))) rEdit = null; else openForm(t.id, t.hs, t.id==='excel' ? '' : t.name); return re(); }   // เลือกฟอร์มที่ใช้อยู่ = กลับไปรอบของวันนั้น
      if (e.target.name==='qrm'){ rEdit._m = e.target.value; return re(); }
      const gf = e.target.dataset && e.target.dataset.qrf;
      if (gf){ const n = +e.target.value; if (!n){ rEdit._c[gf] = true; (rEdit._o = rEdit._o || {})[gf] = true; } else { delete rEdit._c[gf]; rEdit[gf] = every(n, n > 1 ? 1 : 0); } return re(); }   // เริ่ม 09:00 ตาม S-QC-02.2
      const g = e.target.dataset && e.target.dataset.qra; if (!g) return;
      rEdit[g] = every(freqOf(rEdit[g])[0], +e.target.value); re();
    });
    rel.addEventListener('click', e=>{
      const op = e.target.closest('[data-qropen]'); if (op){ const g = op.dataset.qropen, o = rEdit._o = rEdit._o || {}; o[g] = !o[g]; return re(); }
      if (e.target.closest('[data-qrx]')){ rEdit = null; return re(); }
      const sb = e.target.closest('[data-qrset]'); if (sb){ const t = formOf(sb.dataset.qrset); if (!t) return; openForm(t.id, t.hs, t.id==='excel' ? '' : t.name); return re(); }
      if (e.target.closest('[data-qrnew]')){   // เริ่มจากชั่วโมงที่เห็นอยู่ในตาราง (หรือจากรอบของวันนี้)
        openForm('new', rEdit ? pickR(rEdit) : roundsOf(qcDate), ''); rEdit._base = pickR(rEdit); return re(); }
      if (e.target.closest('[data-qrcreate]')){
        const sets = rSets(), name = (rEdit._n || '').trim() || `ฟอร์มที่ ${sets.length+1}`;
        if (sets.some(t=>t.name===name)){ toast(`มีฟอร์มชื่อ “${name}” แล้ว ตั้งชื่ออื่น`); return; }
        const t = { id:'s'+Date.now(), name, hs:pickR(rEdit), at:nowIso(), by:me().name }; sets.push(t); save();
        openForm(t.id, t.hs, t.name); toast(`สร้างฟอร์ม “${name}” แล้ว · เลือก “ใช้กับ” แล้วกด “ใช้ฟอร์มนี้”`); return re(); }
      if (e.target.closest('[data-qrfsave]')){
        const t = formOf(rEdit._f), name = (rEdit._n || '').trim() || t.name;
        if (rSets().some(x=>x.id!==t.id && x.name===name)){ toast(`มีฟอร์มชื่อ “${name}” แล้ว ตั้งชื่ออื่น`); return; }
        Object.assign(t, { name, hs:pickR(rEdit), at:nowIso(), by:me().name }); save();
        openForm(t.id, t.hs, t.name); toast(`บันทึกฟอร์ม “${name}” แล้ว · วันที่ใช้ฟอร์มนี้ไปแล้วยังเป็นรอบเดิม`); return re(); }
      if (e.target.closest('[data-qrapply]')){ const t = formOf(rEdit._f); saveRounds(qcDate, rEdit._m || 'day', t.name); return re(); }
      const xb = e.target.closest('[data-qrdel]'); if (xb){ const id = xb.dataset.qrdel;
        if (rEdit._del !== id){ rEdit._del = id; return re(); }   // กดซ้ำเพื่อยืนยัน (หน้าเว็บบน claude.ai ใช้ confirm() ไม่ได้)
        const r = rStore(), t = r.sets.find(x=>x.id===id); r.sets = r.sets.filter(x=>x.id!==id); save();
        if (rEdit._f===id) rEdit = null; else delete rEdit._del;
        toast(`ลบฟอร์ม “${t ? t.name : ''}” แล้ว · วันที่เคยใช้ฟอร์มนี้ยังคงรอบเดิม`); return re(); }
      if (e.target.closest('[data-qrsave]')){ saveRounds(qcDate, rEdit._m || 'day'); return re(); }
      const qh = e.target.closest('[data-qrh]'); if (qh){ const [g, i0] = qh.dataset.qrh.split('|'), i = +i0, hs = rEdit[g];
        if (hs.includes(i)){ if (!rEdit._f && usedHrs(qcDate, g).includes(i)){ toast(`${g} ${HOURS[i]} มีผลบันทึกแล้ว เอาออกจากรอบไม่ได้`); return; } hs.splice(hs.indexOf(i), 1); }
        else { hs.push(i); hs.sort((a,b)=>a-b); }
        rEdit._c[g] = true; return re(); }
    });
  }
  const roundSum = d => { const r = rStore(), nm = setNameOf(roundsOf(d));
    return (r.days[d] ? 'รอบตรวจ: ตั้งเฉพาะวันนี้' : r.def ? 'รอบตรวจ: ตามที่ QC ตั้งไว้' : 'รอบตรวจ: ค่าเริ่มต้น') + (nm && (r.days[d] || r.def) ? ` · “${nm}”` : ''); };
  /* บันทึกรอบ · day = เฉพาะวันนี้ · def = วันนี้และวันต่อไป (วันก่อนหน้าคงรอบเดิมไว้) · ชั่วโมงที่มีผลแล้วคงไว้เสมอ · form = ชื่อฟอร์มที่ใช้ (ไว้บอกใน toast) */
  function saveRounds(d, mode, form){
    const r = rStore(), ed = pickR(rEdit);
    GRPS.forEach(g=>{ ed[g] = [...new Set([...ed[g], ...usedHrs(d, g)])].sort((a,b)=>a-b); });
    if (mode==='def'){
      dates().filter(x=>x < d && !r.days[x]).forEach(x=>{ r.days[x] = JSON.parse(JSON.stringify(roundsOf(x))); });   // วันก่อนหน้าไม่เปลี่ยนตาม
      Object.keys(r.days).filter(x=>x > d).forEach(x=>delete r.days[x]);   // วันต่อไปใช้ค่าใหม่
      r.def = ed; delete r.days[d];
    } else r.days[d] = ed;
    rEdit = null; save(); updateQcBadge && updateQcBadge();
    const what = form ? `ใช้ฟอร์ม “${form}”` : 'บันทึกรอบตรวจ';
    toast(mode==='def' ? `${what}แล้ว · วันนี้และวันต่อไป` : `${what}แล้ว · วันที่ ${dmy(d)}`);
  }

  /* เปิดหน้า QC: ให้ค่าในเอกสารพนักงานตรงกับใบ QC (qcSync ใน production.js) */
  function syncLate(){ if (qcSync()){ save(); updateQcBadge(); renderQcAlerts(); } }

  /* ---------- ฟอร์มกรอกทีละชั่วโมง (แบบฟอร์มพนักงาน) ---------- */
  const plain = h => String(h || '').replace(/<br>/g, ' ');
  const anyOpen = (hi, r) => COLS.some(c=>isOpen(c, hi, r));
  /* ชั่วโมงที่ยังไม่ถึงเวลา (หลังชั่วโมงปัจจุบันของวันผลิต) กรอกไม่ได้ */
  const isPast = (d, h) => { const c = curSlot(); return d < c.date || (d===c.date && HOURS.indexOf(h) < HOURS.indexOf(c.hour)); };   // หมดชั่วโมงนั้นแล้ว
  const lateKeys = (d, h, map) => { const s = sheetRow(d, h); return isHead() || !isPast(d, h) ? [] : Object.keys(map).filter(k=>!has(s[k]) && has(map[k])); };   // ช่องว่างที่มากรอกย้อนหลัง
  const isFuture = (d, h) => { const c = curSlot(); return d > c.date || (d===c.date && HOURS.indexOf(h) > HOURS.indexOf(c.hour)); };
  const canEnter = (d, h) => anyOpen(HOURS.indexOf(h), docRow(d, h)) && !isFuture(d, h);
  const dk = (d, h) => d+'|'+h;
  const getDraft = (d, h) => draft[dk(d, h)] || (draft[dk(d, h)] = Object.assign({}, vals(d, h)));
  const ctxOf = (d, h, dr) => { const r = docRow(d, h); return { gls: r && r.target==='GLS', prod: has(dr.u300prod) ? String(dr.u300prod).trim().toUpperCase() : prodAt(d, h) }; };
  function defHour(d){
    const c = curSlot();
    if (c.date===d){ for (let k = HOURS.indexOf(c.hour); k >= 0; k--) if (canEnter(d, HOURS[k])) return HOURS[k]; }   // รอบล่าสุดที่ถึงเวลาแล้ว
    return HOURS.find(h=>canEnter(d, h) && !Object.keys(sheetRow(d, h)).some(k=>k[0]!=='_')) || HOURS.find(h=>canEnter(d, h)) || '';
  }
  function fieldMsg(c, v, ctx){
    if (!has(v)) return '';
    if (!c.text && num(v)==null) return 'กรอกเป็นตัวเลข';
    if (/ph$/.test(c.k) && (num(v) < 0 || num(v) > 14)) return 'pH ต้องอยู่ระหว่าง 0–14';
    return c.chk ? c.chk(v, ctx) : '';
  }
  /* เกณฑ์แบบสั้นของช่อง ตามบริบทชั่วโมงนั้น (GLS/อื่นๆ, ประเภทผลิตภัณฑ์) */
  function specShort(c, ctx){
    const st = S(), rr = a => a ? `${a[0]}–${a[1]}` : '';
    switch (c.k){
      case 't104ds': return ctx.gls ? rr([st.glsMin, st.glsMax]) : rr([st.othMin, st.othMax]);
      case 't104ph': return '5.1–6.0';
      case 'u300ph': return ctx.prod ? (rr(U300PH[ctx.prod]) || '–') : 'ตามประเภทฯ';
      case 'u300de': return ctx.prod ? (rr(U300DE[ctx.prod]) || '–') : 'ตามประเภทฯ';
      case 'u700cd': case 'u700color': return '≤ 100';
    }
    return '';
  }
  /* "ไม่ได้ตรวจ" รายจุด: skip = กดไม่ได้ตรวจแล้วแต่ยังไม่เลือกเหตุผล · bak = ค่าตัวเลขที่พิมพ์ไว้ก่อนกด (กดตรวจกลับมาได้ค่าคืน) */
  const skip = {}, bak = {};
  const sk = (d, h, g) => dk(d, h)+'|'+g;
  const isSkip = (d, h, g, dr, hi, r) => !!noteOf(g, dr, hi, r) || !!skip[sk(d, h, g)];
  const subHtml = (c, v, ctx) => { const m = fieldMsg(c, v, ctx); return m ? esc(m) : ''; };
  /* หัวหน้ากรอก: แบบเดียวกับหน้า "บันทึกการผลิต" ของพนักงาน (.hx) · รายการชั่วโมงมีเฉพาะรอบตรวจ */
  function entryHead(d, h){
    const c = curSlot(), last = defHour(c.date), late = h && !(d===c.date && h===last), R0 = roundsOf(d), ch = new Set(Object.keys(editMap(d)).map(k=>k.split('|')[0]));
    const hs = HOURS.filter(x=>canEnter(d, x));
    const st = x => { const hi = HOURS.indexOf(x), g = GRPS.filter(q=>R0[q].includes(hi)), has1 = Object.keys(sheetRow(d, x)).some(q=>q[0]!=='_');
      return ch.has(x) ? ['hyl','แก้ไขแล้ว'] : !has1 ? ['hno','ยังไม่บันทึก'] : g.every(q=>groupDone(d, q, x)) ? ['hok','บันทึกแล้ว'] : ['hno','บันทึกบางส่วน']; };
    const opt = x => { const t = st(x); return `<button type="button" role="option" aria-selected="${x===h}" class="${t[0]==='hyl' ? 'yl' : ''}" data-qchour="${x}"><b>${x} – ${slotEnd(x)}</b><span class="${t[0]}">${t[1]}</span></button>`; };
    return `<div class="hx ${late ? 'late' : ''}"><div class="hxt"><button type="button" class="dvback" data-qcback title="กลับไปเอกสารวันผลิต ${fmtDate(d)}" aria-label="ย้อนกลับ"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 6l-6 6 6 6"/></svg></button><span class="hxi"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg></span>
      <div><small>${late ? 'บันทึกย้อนหลัง' : 'บันทึกชั่วโมง'}</small><h2>${h ? `${h} – ${slotEnd(h)}` : 'ยังไม่ถึงรอบตรวจ'}</h2></div>
      <div class="hxr">${late && last && canEdit(c.date) ? `<button type="button" class="hxb" data-qcnow>กลับรอบปัจจุบัน (${last})</button>` : ''}<span>${h ? esc(shiftOf(h).name) + ' · ' : ''}วันผลิต ${fmtDate(d)}</span>
      ${hs.length ? `<div class="hxd" id="qcHrDd"><button type="button" class="hxs" data-qcdd aria-haspopup="listbox" aria-expanded="false">เลือกชั่วโมง<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9.5l6 6 6-6"/></svg></button>
        <div class="hxl" role="listbox" aria-label="เลือกชั่วโมง" hidden>${[...SHIFTS].reverse().map(z=>{ const q = z.hours.filter(x=>hs.includes(x)).reverse(); return q.length ? `<small>${esc(z.name)}</small>${q.map(opt).join('')}` : ''; }).join('')}</div></div>` : ''}</div></div></div>`;
  }
  const hourMeta = (d, h) => { const r = docRow(d, h), s = sheetRow(d, h);
    return `${hasData(r) ? `พนักงานบันทึกแล้ว (${esc(r.recorder || '–')})` : 'พนักงานยังไม่บันทึกชั่วโมงนี้'}${s._by ? ` · QC บันทึกล่าสุด ${esc(s._by)} ${hm(s._at)} น.` : ''}`; };
  /* ปุ่มหัวเอกสาร: แก้ไข + ส่ง · ปุ่มเขียวมีปุ่มเดียว = งานที่ต้องทำต่อ */
  function docBtns(d){
    const x = subOf(d) || {}, pen = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13 7l4 4"/></svg>แก้ไข`;
    if (isQM()) return x.st==='sent' ? `<button type="button" class="btn primary" data-qmchk>${OKI}ตรวจสอบ</button>` : '';   /* แบบหัวหน้าแผนกโรงน้ำเชื่อม */
    if (isHead()) return canEdit(d) ? `<button type="button" class="btn" data-qcedit>${pen}</button>` : '';
    if (!canEdit(d)) return '';
    if (x.st==='sent') return `<button type="button" class="btn primary" data-qcedit>${pen}</button>`;   /* ส่งแล้ว: แก้ได้จนกว่าจะอนุมัติ */
    const can = !canSubmit(d), rdy = can && (x.st==='returned' ? HOURS.some(h=>(sheetRow(d, h)._at || '') > (x.rvAt || '')) : !gaps(d).length);
    return `<button type="button" class="btn ${rdy ? '' : 'primary'}" data-qcedit>${pen}</button>${can ? `<button type="button" class="btn ${rdy ? 'primary' : ''}" data-qsact="sent">${x.st==='returned' ? 'ส่งอีกครั้ง' : 'ส่งหัวหน้าแผนก QC'}</button>` : ''}`;
  }
  /* กล่องเหตุผลบนหน้ากรอก (23/12): แบบเดียวกับพนักงาน (.latebox ใน js/operator/entry.js) · ขึ้นเมื่อบันทึกย้อนหลัง หรือแก้ค่าที่บันทึกแล้ว */
  const whyTx = {};   // เหตุผลที่พิมพ์ไว้ของแต่ละชั่วโมง (ยังไม่บันทึก)
  function whyNeed(d, h){ const cur = vals(d, h), dr = getDraft(d, h), hi = HOURS.indexOf(h), r = docRow(d, h), map = {};
    COLS.forEach(c=>{ if (!isOpen(c, hi, r)) return; const v = String(dr[c.k] ?? '').trim(); if (v !== String(cur[c.k] ?? '')) map[c.k] = v; });
    return { edits: Object.keys(map).filter(k=>isHead() || has(cur[k])), late: lateKeys(d, h, map), saved: COLS.some(c=>has(cur[c.k])) }; }
  function whyBox(d, h){ if (!h) return '';
    const w = whyNeed(d, h), ed = w.saved || isHead(), t = `ชั่วโมง ${h}–${slotEnd(h)}`;
    return `<div class="latebox" id="qcWhy" ${isPast(d, h) || w.edits.length ? '' : 'hidden'}>
      <div class="lbh"><span class="lbi">!</span><div><b>${ed ? 'แก้ไขข้อมูลที่บันทึกแล้ว' : 'บันทึกย้อนหลัง'}</b><small>${ed ? `${t} · ช่องที่แก้จะขึ้น<mark>สีเหลือง</mark>ในเอกสาร QC · เก็บชื่อผู้แก้และหมายเหตุไว้ในประวัติ` : `${t} ผ่านไปแล้ว · เก็บชื่อผู้บันทึกและเหตุผลไว้ในประวัติ`}</small></div></div>
      <div class="lbb"><label class="lbl" for="qcWhyIn">${ed ? 'หมายเหตุการแก้ไข' : 'เหตุผลที่บันทึกย้อนหลัง'} <span class="req">*</span></label>
        <input id="qcWhyIn" data-qcrs maxlength="200" autocomplete="off" value="${esc(whyTx[dk(d, h)] || '')}" placeholder="${ed ? 'เช่น กรอกค่าผิด / ตรวจซ้ำแล้วได้ค่าใหม่' : 'เช่น รอผลตรวจ / เครื่องมือวัดไม่พร้อม'}"></div></div>`; }
  function formHtml(d, h){
    if (!h) return `<div class="qf-card qf-none muted">วันนี้ยังไม่ถึงรอบตรวจแรก · รอบแรก 09:00 น.</div>`;
    const hi = HOURS.indexOf(h), r = docRow(d, h), dr = getDraft(d, h), ctx = ctxOf(d, h, dr), s = sheetRow(d, h);
    const groups = []; COLS.forEach(c=>{ const g = groups.find(x=>x.g===c.g); if (g) g.cs.push(c); else groups.push({ g:c.g, cs:[c] }); });
    const openG = groups.filter(g=>g.cs.some(c=>isOpen(c, hi, r))), offG = groups.filter(g=>!openG.includes(g));
    const fld = c => { const nt = !c.text && noteOf(c.g, dr, hi, r), v = nt ? '' : (dr[c.k] ?? ''), m = nt ? '' : fieldMsg(c, v, ctx), sp = specShort(c, ctx);
      return `<div class="qf ${m ? 'bad' : ''}" data-ff="${c.k}"><label><span>${plain(c.h)}${c.op ? ' <i class="qf-op" title="ค่านี้ส่งไปฟอร์มพนักงานด้วย">⇄</i>' : ''}</span><em class="qf-sp">${esc(sp)}</em></label>
        ${c.opts ? `<select data-fk="${c.k}" class="qf-sel ${v ? '' : 'ph'}" ${nt ? 'disabled' : ''}><option value="">${esc(c.ph || 'เลือก')}</option>${[...c.opts(), ...(v && !c.opts().map(x=>x.toUpperCase()).includes(String(v).toUpperCase()) ? [v] : [])].map(n=>`<option value="${esc(n)}" ${String(v).toUpperCase()===String(n).toUpperCase() ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>` :
        `<input data-fk="${c.k}" value="${esc(v)}" ${c.list ? `list="${c.list}"` : ''} ${c.text ? '' : 'inputmode="decimal"'} autocomplete="off" placeholder="${nt ? esc(nt) : (c.text ? 'เลือก' : '')}" ${nt ? 'disabled' : ''}>`}
        <div class="qf-sub">${subHtml(c, v, ctx)}</div></div>`; };
    const dirty = COLS.some(c=>(dr[c.k] ?? '') !== (vals(d, h)[c.k] ?? '')) || GRPS.some(g=>skip[sk(d, h, g)] && !noteOf(g, dr, hi, r));
    return `<div class="qf-card">
      ${(()=>{ if (!openG.length) return '<div class="qf-none muted">ชั่วโมงนี้ไม่มีจุดที่ต้องตรวจ</div>';
        const gs = openG.filter(g=>numCols(g.g, hi, r).length), offs = gs.filter(g=>isSkip(d, h, g.g, dr, hi, r));
        const cg = openG.find(g=>g.g===qG) || openG[0], ci = openG.indexOf(cg), nx = openG[ci + 1];
        /* สถานะของแต่ละจุด (ใช้กับแถบขั้นตอนด้านบน) */
        const gst = g => { const cs = g.cs.filter(c=>isOpen(c, hi, r)), t = noteOf(g.g, dr, hi, r);
          if (numCols(g.g, hi, r).length && isSkip(d, h, g.g, dr, hi, r)) return t ? { c:'skip', t:'ไม่ได้ตรวจ · ' + t, i:'⊘' } : { c:'need', t:'ยังไม่ใส่เหตุผล', i:'!' };
          const n = cs.filter(c=>has(dr[c.k])).length, bad = cs.some(c=>has(dr[c.k]) && fieldMsg(c, dr[c.k], ctx));
          if (bad) return { c:'bad', t:'มีค่าเกินเกณฑ์', i:'!' };
          return n===cs.length ? { c:'done', t:'กรอกครบแล้ว', i:'✓' } : n ? { c:'part', t:'กรอกบางส่วน' } : { c:'', t:'ยังไม่กรอก' }; };
        const steps = openG.map((g, k)=>{ const x = gst(g);
          return `<button class="qs-st ${g===cg ? 'on' : ''} ${x.c}" data-qcg="${esc(g.g)}"><span class="qs-n">${x.i || k + 1}</span><span class="qs-tx"><b>${esc(g.g)}</b><small>${esc(x.t)}</small></span></button>`; }).join('');
        /* แผงของจุดที่เลือก: แถวซ้าย = หัวข้อ · ขวา = ช่องกรอก */
        const nc = numCols(cg.g, hi, r).length, off = nc && isSkip(d, h, cg.g, dr, hi, r), t = noteOf(cg.g, dr, hi, r), cs = cg.cs.filter(c=>isOpen(c, hi, r));
        const row = (lb, sub, body) => `<div class="qp-r"><div class="qp-l"><b>${lb}</b>${sub ? `<small>${sub}</small>` : ''}</div><div class="qp-b">${body}</div></div>`;
        const tg = nc ? `<div class="qf-tg big"><button class="${off ? '' : 'on'}" data-qcmode="${esc(cg.g)}|on">✓ ตรวจ</button><button class="${off ? 'on off' : ''}" data-qcmode="${esc(cg.g)}|off">⊘ ไม่ได้ตรวจ</button></div>` : '';
        const why = off ? `<div class="qf-skipbox ${t ? '' : 'need'}"><span class="qf-sl">ไม่ได้ตรวจเพราะ</span>
              ${(()=>{ const oth = wOther[cg.g] || (t && !reasons().includes(t));
                return `<select data-qcwhysel="${esc(cg.g)}" class="qf-sel ${t || oth ? '' : 'ph'}"><option value="">เลือกเหตุผล</option>${reasons().map(n=>`<option value="${esc(n)}" ${!oth && n===t ? 'selected' : ''}>${esc(n)}</option>`).join('')}<option value="__other" ${oth ? 'selected' : ''}>อื่นๆ (พิมพ์เอง)</option></select>
                ${oth ? `<input data-qcwhyin="${esc(cg.g)}" value="${esc(t)}" autocomplete="off" placeholder="พิมพ์เหตุผล">` : ''}`; })()}</div>` : '';
        const numF = cs.filter(c=>!c.text), txtF = cs.filter(c=>c.text);
        const panel = row('การตรวจ', `จุด ${esc(cg.g)}`, `<div class="qp-tgw">${tg}${why}</div>`)
          + (off ? '' : row('ค่าที่ตรวจ', 'เกณฑ์อยู่มุมขวาของแต่ละช่อง', `<div class="qp-g">${numF.map(fld).join('')}</div>`))
          + (txtF.length ? row('ผลิตภัณฑ์', 'ตามที่หน้างานผลิต', `<div class="qp-g">${txtF.map(fld).join('')}</div>`) : '');
        return `<div class="qs-top"><div class="qs-steps">${steps}</div>
            ${gs.length > 1 ? (offs.length===gs.length ? '<button class="qf-allbtn" data-qcmode="*|on">↺ กลับมาตรวจทุกจุด</button>' : '<button class="qf-allbtn" data-qcmode="*|off">⊘ ไม่ได้ตรวจทั้งชั่วโมง</button>') : ''}</div>
          ${offs.length > 1 ? `<div class="qf-allwhy"><span class="qf-sl">ใช้เหตุผลเดียวกันทุกจุดที่ไม่ได้ตรวจ</span><select data-qcwhysel="*" class="qf-sel ph"><option value="">เลือกเหตุผล</option>${reasons().map(n=>`<option value="${esc(n)}">${esc(n)}</option>`).join('')}</select></div>` : ''}
          <div class="qp">${panel}</div>
          <div class="qf-bar"><span id="qfDirty">${dirty ? '<span class="qf-dirty">● มีค่าที่ยังไม่บันทึก</span>' : ''}</span>
            ${offG.length ? `<span class="qf-off">ไม่ใช่รอบตรวจ: ${offG.map(g=>g.g).join(', ')}</span>` : ''}
            <button class="btn qf-smp" data-qcsample title="เดโม: สุ่มค่าตัวอย่างทุกจุดของชั่วโมงนี้ (ยังไม่บันทึก) · กดซ้ำเพื่อสุ่มใหม่">🎲 สุ่มค่าตัวอย่าง</button><div class="grow"></div>
            ${dirty ? '<button class="btn" data-qcreset>ยกเลิก</button>' : ''}
            ${ci > 0 ? `<button class="btn" data-qcg="${esc(openG[ci - 1].g)}">‹ ${esc(openG[ci - 1].g)}</button>` : ''}
            ${nx ? `<button class="btn" data-qcsave>บันทึก ${h}</button><button class="btn primary qf-next" data-qcg="${esc(nx.g)}">ต่อไป: ${esc(nx.g)} ›</button>` : `<button class="btn primary qf-next" data-qcsave>บันทึก ${h}</button>`}</div>`; })()}
    </div>`;
  }

  /* ---------- วาดหน้า ---------- */
  /* ช่องสีเหลือง = แก้ค่าที่เคยบันทึกไว้แล้ว หลังหมดชั่วโมงนั้น เท่านั้น
     ไม่เหลือง: กรอกครั้งแรก (เดิมว่าง แม้กรอกย้อนหลังหรือกรอกหลังส่ง) · แก้ภายในชั่วโมงนั้นเอง · แก้กลับเป็นค่าเดิม */
  function editMap(d){ const m = {};
    qcLog(d).forEach(x=>{ if (!has(x.from)) return; const end = new Date(calDate(d, x.h) + 'T' + x.h + ':00').getTime() + 36e5; if (new Date(x.at).getTime() < end) return;
      const k = x.h + '|' + x.k; m[k] = { was: (m[k] || x).was ?? x.from, by: x.by, at: x.at }; });
    return m; }
  function page(el){
    /* หัวหน้า QC: เห็นเฉพาะเอกสารที่ QC ส่งมาแล้ว (รอตรวจ / เซ็นแล้ว / ตีกลับ) */
    const ds = isHead() ? seeDates() : dates();
    if (isHead() && !ds.length){
      el.innerHTML = `<div class="qx-empty"><div class="qs"><div class="qs-h"><span class="qs-ic">·</span><div><b>ยังไม่มีเอกสารที่ส่งมาถึงคุณ</b><small>เอกสารจะแสดงที่นี่เมื่อ QC กด "ส่งให้หัวหน้าแผนก QC อนุมัติ"</small></div><div class="grow"></div><button class="btn" data-qhback>ไปที่${esc(rt().menu)} →</button></div></div></div>`;
      const b = el.querySelector('[data-qhback]'); if (b) b.onclick = () => setView('qcreview');
      return; }
    if (!qcDate || !ds.includes(qcDate)) qcDate = ds[0];
    const d = qcDate; syncLate(); _date = d;
    if (!selH || !canEnter(d, selH)) selH = defHour(d);
    const h0 = selH;

    /* หัวตาราง 3 แถว เหมือน Excel */
    const groups = []; COLS.forEach(c=>{ const g = groups[groups.length-1]; if (g && g.g===c.g) g.n++; else groups.push({ g:c.g, n:1 }); });
    let i0 = 0, r1 = '';
    groups.forEach(g=>{ const cs = COLS.slice(i0, i0 += g.n), t = cs.filter(c=>c.tall);
      r1 += `<th colspan="${g.n - t.length}" class="${cs.some(c=>c.op)?'qx-op':''}">${g.g}</th>`;
      t.forEach(c=>{ r1 += `<th rowspan="3" class="qx-tall">${c.h}</th>`; }); });
    const r2 = COLS.map(c=> c.tall ? '' : `<th class="${c.op?'qx-op':''}" ${c.op?'title="ค่าส่งไปฟอร์มพนักงานด้วย"':''}>${c.h}${c.op?' <span class="qx-link">⇄</span>':''}</th>`).join('');
    const r3 = COLS.map(c=> c.tall ? '' : `<td>${c.spec ? c.spec() : ''}</td>`).join('');
    const head = `<tr><th rowspan="2" class="qx-time">เวลา</th>${r1}</tr><tr>${r2}</tr><tr class="qx-spec"><td class="qx-time qx-spl">Spec.</td>${r3}</tr>`;

    const edM = editMap(d), snap = (subOf(d) || {}).snap, logged = new Set(qcLog(d).map(x=>x.h + '|' + x.k));
    const body = HOURS.map((h, hi)=>{
      const v = vals(d, h), r = docRow(d, h), ctx = { gls: r && r.target==='GLS', prod: prodAt(d, h) };
      const s = sheetRow(d, h);
      let tds = '', i0 = 0;
      for (let i = i0; i < COLS.length; ){
        const c = COLS[i], val = v[c.k] ?? '';
        let span = 1;
        const open = isOpen(c, hi, r);
        if (open && isTxt(val) && !c.text){ while (i+span < COLS.length && !COLS[i+span].text && isOpen(COLS[i+span], hi, r) && (v[COLS[i+span].k] ?? '')===val) span++; }
        const bad = !isTxt(val) && has(val) && c.chk ? c.chk(val, ctx) : '';
        const note = !has(val) && COLS.some(x=>x.g===c.g && !x.text && isTxt(v[x.k]));   // กลุ่มนี้มีข้อความ (เช่น โรงแป้งหยุดส่ง / Cir) → ช่องว่างในกลุ่มเป็นสีฟ้าตาม Excel
        const ek = h + '|' + c.k, ed = edM[ek], was = ed ? ed.was : snap && !logged.has(ek) ? ((snap[h] || {})[c.k] ?? '') : '', chg = has(was) && String(was) !== String(val);   // snap = ข้อมูลเก่าก่อนมีประวัติรายช่อง
        const cls = ['qx-c', chg ? 'qx-chg' : '', !open ? 'qx-gray qx-lock' : '', (isTxt(val) && !c.text) || note ? 'qx-txt' : '', bad ? 'qx-bad' : ''].join(' ');
        tds += !open ? `<td class="${cls}" ${isFuture(d, h) ? '' : 'title="ไม่ใช่รอบตรวจ"'}>${esc(val)}</td>`
          : `<td class="${cls}" data-qck="${c.k}" data-qkk="${c.k}" ${span>1?`colspan="${span}"`:''} ${bad || chg ? `title="${esc([bad, chg ? `แก้ค่า · เดิม ${was}${ed ? ` · แก้ล่าสุดโดย ${ed.by} ${elogTime(ed.at)}` : ''}` : ''].filter(Boolean).join(' · '))}"` : ''}>${esc(val)}</td>`;
        i += span;
      }
      const who = s._by ? `${s._by} · ${hm(s._at)} น.` : '';
      const op = hasData(r);
      const fut = isFuture(d, h), can = canEnter(d, h);
      return `<tr class="${h===h0 ? 'qx-sel' : ''} ${can ? 'qx-pick' : ''} ${fut ? 'qx-fut' : ''}" ${can ? `data-qcsel="${h}"` : ''} data-qhr="${h}" title="${fut ? 'ยังไม่ถึงเวลา กรอกไม่ได้' : can ? 'กดเพื่อกรอก/แก้ชั่วโมงนี้ในฟอร์มด้านบน' : 'ไม่มีรอบตรวจชั่วโมงนี้'}"><td class="qx-time mono ${op?'qx-has':''}" title="${op ? 'พนักงานบันทึกแล้ว' : 'พนักงานยังไม่บันทึก'}${who ? ' · QC บันทึกล่าสุด '+esc(who) : ''}">${h}</td>${tds}</tr>`;
    }).join('');

    /* ชั่วโมงที่ยังรอ pHQC · pHQC กรอกที่หน้าเอกสาร WIP1 (กดเพื่อไปหน้านั้น) */
    const qq = qcQueue();
    /* คิวรอ pHQC: จัดกลุ่มตามวันผลิต (วันนี้ก่อน) · กดชั่วโมงเพื่อไปกรอกที่เอกสาร WIP1 */
    const today = curSlot().date, byD = {};
    qq.forEach(x=>{ (byD[x.date] = byD[x.date] || []).push(x.hour); });
    const dLbl = x => x===today ? 'วันนี้' : `${dmy(x)}`;
    const queue = qq.length
      ? `<div class="qx-queue"><div class="qq-h"><span class="qq-ic">!</span><div><b>รอกรอก pHQC <span class="qq-n">${qq.length}</span> ชั่วโมง</b><small>กดชั่วโมงเพื่อไปกรอกที่เอกสาร WIP1</small></div></div>
          <div class="qq-ds">${Object.keys(byD).sort().reverse().map(x=>`<div class="qq-d"><span class="qq-dl ${x===today?'qq-today':''}">${dLbl(x)}<i>${byD[x].length}</i></span><div class="qq-hs">${byD[x].map(h=>`<button class="qx-qi" data-qcgo="${x}|${h}">${h}</button>`).join('')}</div></div>`).join('')}</div></div>`
      : `<div class="qx-queue ok"><div class="qq-h"><span class="qq-ic">✓</span><div><b>ไม่มีชั่วโมงที่รอ pHQC</b><small>ทุกชั่วโมงที่พนักงานบันทึก มีผล pHQC แล้ว</small></div></div></div>`;
    /* สรุปรายกะ: pHQC ไม่ผ่านเกณฑ์ และการแจ้งหัวหน้ากะ */
    const st = S(), crit = num(st.crit.phqc) || 3, als = store.qcAlerts || {};
    const AST = { open:['แจ้งหัวหน้ากะแล้ว','danger'], returned:['หัวหน้าตีกลับพนักงานแล้ว','warn'], ack:['พนักงานรับทราบแล้ว','ok'] };
    const shSum = store.docs[d] ? SHIFTS.map(sh=>{ const n = qcFails(d, sh).length, a = als[d+'|'+sh.id]; if (!n && !a) return '';
      return `<span class="qx-sh ${n>=crit?'over':''}">${esc(sh.name)} · pHQC ไม่ผ่าน <span class="mono">${n}/${crit}</span>${a && AST[a.status] ? ` <span class="chip ${AST[a.status][1]}">${AST[a.status][0]}</span>` : ''}</span>`; }).join('') : '';

    const edit = isEdit(d), dst = docStat(d);
    const lists = `<datalist id="qcNotes">${NOTES.map(n=>`<option value="${esc(n)}">`).join('')}</datalist>
      <datalist id="qcGNotes">${reasons().map(n=>`<option value="${esc(n)}">`).join('')}</datalist>
      <datalist id="qcProds">${PRODS.map(n=>`<option value="${n}">`).join('')}</datalist>`;
    const paper = `<div class="qx-paper">
          <div class="qp-code">${DOC.code}</div>
          <div class="qp-h"><div>${DOC.co}</div><b>${DOC.title}</b><div>วันที่ ${dmy(d)}</div></div>
          <div class="qx-wrap"><table class="qx">${head}${body}</table></div>
          ${signFoot(d, edit)}
          <div class="qp-f"><span></span><span>${DOC.rev}</span></div>
        </div>`;
    if (edit) el.innerHTML = `${lists}${entryHead(d, h0)}${retBan(d)}${isHead() ? `<div class="qx-hdedit">✎ ${esc(String(me().role).replace(/^แอดมิน \((พนักงานสำนักงาน)\)$/, '$1'))} แก้ผลตรวจได้ระหว่างรออนุมัติ · ทุกการแก้ต้องใส่หมายเหตุ และขึ้นในประวัติการแก้ไขพร้อมตำแหน่ง</div>` : ''}
      ${whyBox(d, h0)}${formHtml(d, h0)}
      <div class="sectitle"><h2>ตัวอย่างเอกสารที่บันทึก</h2>${h0 ? `<span class="qf-meta">${hourMeta(d, h0)}</span>` : ''}<div class="grow"></div><button type="button" class="btn pillbtn" data-qcfull>ดูเอกสารเต็ม</button></div>
      <div class="card qx-doc">${paper}
      </div>`;
    else {
      const work = [shSum ? `<div class="qx-bar">${shSum}</div>` : '', headBar(d)].join('').trim(), btns = docBtns(d);
      el.innerHTML = `<div class="dvh"><button class="dvback" data-qcback title="กลับไปรายการเอกสาร" aria-label="กลับ"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 6l-6 6 6 6"/></svg></button>
        <div class="dvt"><h2>เอกสารวันผลิต ${fmtDate(d)}</h2><span>${DOC.code} · ${DOC.title}</span></div><div style="flex:1"></div>
        ${isHead() ? expBtns('data-qcpdf', 'data-qcxlsx') : ''}
        ${isQM() && btns ? `<div class="dvact">${btns}</div>` : ''}<div class="dvst"><small>บันทึกแล้ว</small><b>${dst.fill}<i>/${dst.total} รอบ</i></b></div>${!isQM() && btns ? `<div class="dvact">${btns}</div>` : ''}</div>
      ${retBan(d)}${docTrack(d)}
      ${work ? `<div class="card opsec qx-card">${work}</div>` : ''}
      <div class="card qx-doc">${LEG}${paper}
        ${editLogHtml(qcLog(d), 'ประวัติการแก้ไขผล QC')}
      </div>`;
      /* ดูเอกสาร: กดตารางเพื่อกรอกไม่ได้ (ต้องกดแก้ไขก่อน) */
      el.querySelectorAll('[data-qcsel],[data-qck]').forEach(x=>{ x.removeAttribute('data-qcsel'); x.removeAttribute('data-qck'); x.classList.remove('qx-pick'); x.removeAttribute('title'); });
      el.querySelectorAll('tr.qx-sel').forEach(x=>x.classList.remove('qx-sel'));
      if (isQM()) el.querySelectorAll('tr[data-qhr]').forEach(x=>{ if (hasRow(d, x.dataset.qhr)){ x.classList.add('qx-rowv'); x.title = 'กดเพื่อดูข้อมูลของแถวนี้'; } else x.removeAttribute('title'); });
    }
    /* เมนูซ้าย + ชื่อหน้า: ดูเอกสารจากรายการ = อยู่ใต้เมนูเอกสาร แบบพนักงาน */
    if (view==='qc' && myRole().id!=='ad'){ const lv = isHead() ? 'qcreview' : 'qcdocs', inList = qcMode==='doc';
      document.querySelectorAll('.nav a').forEach(a=>{ if (a.dataset.go==='qc') a.classList.toggle('on', !inList); if (a.dataset.go===lv) a.classList.toggle('on', inList); });
      const t = document.getElementById('pageTitle'), n = edit ? 'บันทึกผลตรวจ QC' : 'เอกสาร QC'; if (t && t.textContent!==n) t.textContent = n; }
  }
  /* ---------- หัวหน้า: พิมพ์ / PDF และ Excel (ใบเดียวกับที่เห็นบนจอ รวมช่องลงนาม) ---------- */
  function paperCopy(){
    const src = document.querySelector('#v-qc .qx-paper'); if (!src) return null;
    const p = src.cloneNode(true);
    p.querySelectorAll('tr').forEach(t=>t.classList.remove('qx-sel', 'qx-pick', 'qx-fut', 'qx-rowv')); p.querySelectorAll('.qfocus').forEach(t=>{ t.className = t.className.replace(/\s?q(focus|first|f-\w+)/g, ''); }); p.querySelectorAll('.tlhit').forEach(t=>t.classList.remove('tlhit', 'one', 'r'));
    p.querySelectorAll('[title],[data-qck],[data-qcsel]').forEach(x=>['title','data-qck','data-qcsel'].forEach(a=>x.removeAttribute(a)));
    p.querySelectorAll('.qx-link').forEach(x=>x.remove());
    return p; }
  const expName = d => `QC_${DOC.code}_${d}`;
  /* 23/12: เปิดตัวอย่างในแอปก่อน แล้วพิมพ์หรือบันทึกเป็น PDF (js/paper/print.js) */
  function qcPrint(d){
    const p = paperCopy(); if (!p) return; const pg = p.outerHTML;
    prtOpen({ title:DOC.title, sub:`วันที่ ${dmy(d)} · ${DOC.code}`, name:expName(d), pages:[pg], print:()=>{ document.getElementById('print').innerHTML = pg; prtRun(expName(d)); } }); }
  async function qcXlsx(d){
    const p = paperCopy(); if (!p) return;
    /* วางไว้นอกจอเพื่ออ่านสี ตัวหนา และขนาดช่องที่แสดงจริง */
    const host = document.createElement('div'); host.style.cssText = 'position:absolute;left:-100000px;top:0;width:1600px'; host.appendChild(p); document.body.appendChild(host);
    const N = COLS.length + 1, fonts = ['<font><sz val="14"/><name val="Angsana New"/><family val="2"/></font>'], fills = ['<fill><patternFill patternType="none"/></fill>', '<fill><patternFill patternType="gray125"/></fill>'];
    const fmts = [], xfs = ['<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>'], ix = {};
    const idx = (k, arr, xml) => { if (ix[k]==null){ ix[k] = arr.length; arr.push(xml); } return ix[k]; };
    const font = (sz, b, col) => idx(`f${sz}|${b}|${col}`, fonts, `<font>${b ? '<b/>' : ''}<sz val="${sz}"/>${col ? `<color rgb="${col}"/>` : ''}<name val="Angsana New"/><family val="2"/></font>`);
    const fill = c => !c || c==='FFFFFFFF' ? 0 : idx('b' + c, fills, `<fill><patternFill patternType="solid"><fgColor rgb="${c}"/><bgColor indexed="64"/></patternFill></fill>`);
    const fmt = dp => 164 + idx('n' + dp, fmts, `<numFmt numFmtId="${164 + fmts.length}" formatCode="${dp ? '0.' + '0'.repeat(dp) : '0'}"/>`);
    const xf = (fo, fi, bo, nf, ha) => idx(`x${[fo, fi, bo, nf, ha]}`, xfs, `<xf numFmtId="${nf}" fontId="${fo}" fillId="${fi}" borderId="${bo}" xfId="0" applyFont="1" applyFill="1" applyBorder="1"${nf ? ' applyNumberFormat="1"' : ''} applyAlignment="1"><alignment horizontal="${ha}" vertical="center"${bo ? ' wrapText="1"' : ''}/></xf>`);
    const grid = [], hts = [], merges = [], widths = Array(N).fill(8), used = new Set(), full = r => merges.push(`A${r}:${colName(N - 1)}${r}`);
    const line = (text, sz, b, ha, m) => { grid.push([{ s: xf(font(sz, b, ''), 0, 0, 0, ha), text }]); hts.push(Math.round(sz * 1.6)); if (m) full(grid.length); };
    line(DOC.code, 14, 1, 'right', 1); line(DOC.co, 14, 0, 'center', 1); line(DOC.title, 16, 1, 'center', 1); line('วันที่ ' + dmy(d), 14, 0, 'center', 1);
    const T0 = grid.length;
    [...p.querySelector('table.qx').rows].forEach((tr, ri)=>{ const R0 = T0 + ri; grid[R0] = grid[R0] || []; hts[R0] = Math.max(21, Math.round(tr.getBoundingClientRect().height * .85)); let c = 0;
      for (const cell of tr.cells){ while (used.has(R0 + ',' + c)) c++;
        const cs = cell.colSpan || 1, rs = cell.rowSpan || 1, st = getComputedStyle(cell), cl = cell.cloneNode(true); cl.querySelectorAll('br').forEach(b=>b.replaceWith('\n'));
        const text = cl.textContent.trim(), isNum = ri > 2 && c > 0 && !COLS[c - 1].text && /^-?\d+(\.\d+)?$/.test(text), col = argb(st.color);
        const s = xf(font(14, parseInt(st.fontWeight) >= 600, ['FF000000', 'FF111111'].includes(col) ? '' : col), fill(argb(st.backgroundColor)), 1, isNum ? fmt((text.split('.')[1] || '').length) : 0, 'center');
        if (cs===1) widths[c] = Math.max(widths[c], Math.round(cell.getBoundingClientRect().width / 6.5));
        for (let a = 0; a < rs; a++) for (let b = 0; b < cs; b++){ used.add((R0 + a) + ',' + (c + b)); (grid[R0 + a] = grid[R0 + a] || [])[c + b] = a || b ? { s } : { s, text, val: isNum ? +text : null }; }
        if (cs > 1 || rs > 1) merges.push(`${colName(c)}${R0 + 1}:${colName(c + cs - 1)}${R0 + rs}`);
        c += cs; } });
    /* ท้ายฟอร์ม: หมายเหตุ · ผู้วิเคราะห์กะ 1–3 · ผู้ตรวจสอบ · ว/ด/ป (ลายเซ็นรูปภาพ → ใส่ชื่อแทน) */
    grid.push([]); hts.push(16);
    const x = subOf(d) || {}, fin = x.st==='final', W3 = Math.floor(N / 3), dot = '................................................', ft = xf(font(14, 0, ''), 0, 0, 0, 'left');
    const foot = cells => { const r = [], R = grid.length + 1; cells.forEach(([t, v], k)=>{ const a = k * W3, b = cells.length===1 ? N - 1 : k===2 ? N - 1 : a + W3 - 1; r[a] = { s: ft, text:`${t}  ${v || dot}` }; merges.push(`${colName(a)}${R}:${colName(b)}${R}`); }); grid.push(r); hts.push(27); };
    foot([['หมายเหตุ :', noteOfDay(d)]]); foot(SHIFTS.map((sh, k)=>[`ผู้วิเคราะห์กะ ${k + 1}`, signName(d, sh)])); foot([['ผู้ตรวจสอบ', fin ? x.mgBy : ''], ['ว/ด/ป', fin && x.mgAt ? dmy(x.mgAt.slice(0,10)) : '']]);
    const of = p.querySelector('.qp-of'); if (of) line(of.textContent.trim(), 14, 0, 'right', 1);
    line(DOC.rev, 12, 0, 'right', 1);
    host.remove();
    const rows = grid.map((r, i)=>`<row r="${i + 1}" ht="${hts[i]}" customHeight="1">${Array.from(r, (x, c)=>!x ? '' : x.val != null ? `<c r="${colName(c)}${i + 1}" s="${x.s}"><v>${x.val}</v></c>` : x.text ? `<c r="${colName(c)}${i + 1}" s="${x.s}" t="inlineStr"><is><t xml:space="preserve">${xmlEsc(x.text)}</t></is></c>` : `<c r="${colName(c)}${i + 1}" s="${x.s}"/>`).join('')}</row>`).join('');
    const H = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n', M = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main', OR = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', PR = 'http://schemas.openxmlformats.org/package/2006/relationships', CT = 'application/vnd.openxmlformats-officedocument.spreadsheetml.', TH = T0 + 3;
    const side = n => `<${n} style="thin"><color auto="1"/></${n}>`;
    await saveFile(expName(d) + '.xlsx', zipStore([
      ['[Content_Types].xml', `${H}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${CT}sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="${CT}worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="${CT}styles+xml"/></Types>`],
      ['_rels/.rels', `${H}<Relationships xmlns="${PR}"><Relationship Id="rId1" Type="${OR}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
      ['xl/workbook.xml', `${H}<workbook xmlns="${M}" xmlns:r="${OR}"><sheets><sheet name="${DOC.code}" sheetId="1" r:id="rId1"/></sheets><definedNames><definedName name="_xlnm.Print_Titles" localSheetId="0">'${DOC.code}'!$1:$${TH}</definedName></definedNames></workbook>`],
      ['xl/_rels/workbook.xml.rels', `${H}<Relationships xmlns="${PR}"><Relationship Id="rId1" Type="${OR}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${OR}/styles" Target="styles.xml"/></Relationships>`],
      ['xl/styles.xml', `${H}<styleSheet xmlns="${M}">${fmts.length ? `<numFmts count="${fmts.length}">${fmts.join('')}</numFmts>` : ''}<fonts count="${fonts.length}">${fonts.join('')}</fonts><fills count="${fills.length}">${fills.join('')}</fills><borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border>${['left', 'right', 'top', 'bottom'].map(side).join('')}<diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="${xfs.length}">${xfs.join('')}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`],
      ['xl/worksheets/sheet1.xml', `${H}<worksheet xmlns="${M}"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><dimension ref="A1:${colName(N - 1)}${grid.length}"/><sheetViews><sheetView workbookViewId="0" zoomScale="85"><pane xSplit="1" ySplit="${TH}" topLeftCell="B${TH + 1}" activePane="bottomRight" state="frozen"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="20.25"/><cols>${widths.map((w, i)=>`<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols><sheetData>${rows}</sheetData><mergeCells count="${merges.length}">${merges.map(m=>`<mergeCell ref="${m}"/>`).join('')}</mergeCells><pageMargins left="0.25" right="0.25" top="0.4" bottom="0.4" header="0.3" footer="0.3"/><pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="1"/></worksheet>`] ]));
    toast('ส่งออก Excel แล้ว'); }
  /* แถบบนสุดของโหมดดูอย่างเดียว */
  const LEG = `<div class="dlegend"><b>ความหมายของสี</b>${[['#E01010','ค่าเกินเกณฑ์ (ตัวแดง)'],['#FFFDC2','ช่องที่แก้ไข','#d8d07a'],['#CCFFFF','เหตุผลที่ไม่มีผลตรวจ','#9FD8D8'],['#D4D4D4','ไม่ใช่รอบตรวจ']].map(([c, t, b])=>`<span><i style="background:${c};${b ? 'border:1px solid '+b : ''}"></i>${t}</span>`).join('')}</div>`;


  /* ---------- event ---------- */
  function init(){
    oneStep(); qmBind();
    const el = document.getElementById('v-qc');
    const css = document.createElement('style');
    css.textContent = `
      .qx-card{padding-bottom:12px}
      @page qcform{size:A4 landscape;margin:7mm}
      @media print{ #print .qx-paper{page:qcform;border:0;padding:0;margin:0}#print .qx-wrap{overflow:visible;max-height:none;border:0}
        #print .qp-code,#print .qp-h{font-size:8.5pt}#print .qp-h{margin:0 0 4px;line-height:1.4}#print .qp-h b{font-size:10.5pt}
        #print table.qx{min-width:0;width:100%;font-size:7pt}#print table.qx th,#print table.qx td{position:static;padding:1px 2px;-webkit-print-color-adjust:exact;print-color-adjust:exact}
        #print table.qx td.qx-c{height:4.3mm}#print table.qx tr.qx-spec td{font-size:6pt;line-height:1.3}#print table.qx tr.qx-spec td.qx-spl{font-size:7pt}
        #print .qp-ft{margin-top:8px;font-size:8.5pt;gap:9px 6mm}#print .qp-fl{min-height:7mm}#print .qp-fl img{max-height:10mm}#print .qp-f,#print .qp-of{font-size:7.5pt} }
      .qt-chs{display:flex;flex-wrap:wrap;gap:8px;margin:7px 0 4px}.qt-ch1{display:grid;grid-template-columns:auto 1fr;gap:3px 12px;min-width:230px;max-width:100%;padding:8px 12px;border:1px solid var(--line);border-radius:8px;background:#FAFBF7;font-size:13.5px}
      .qt-ch1 b{grid-column:1/-1;color:var(--ink)}.qt-ch1 span{color:var(--muted)}.qt-ch1 i{font-style:normal;color:#5E6B64;overflow-wrap:anywhere}.qt-ch1 i.n{font-weight:700;color:var(--forest)}
      .qt-hist .qt-tl{max-height:460px;overflow:auto}.qt-no{margin:8px 0 0;font-size:13.5px;color:var(--muted)}.qt-pill.g{background:#E6F2E3;color:#1E6B34}
      .qx-bar{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:0 0 10px}
      .qx-queue{display:grid;grid-template-columns:260px minmax(0,1fr);border:1px solid #F2D9A8;background:#FFF9EC;border-radius:14px;overflow:hidden;margin:0 0 12px}
      .qx-queue .qq-h{display:flex;align-items:center;gap:12px;padding:12px 16px;border-right:1px solid #F2D9A8;background:#FFF3D6}
      .qx-queue .qq-ic{width:32px;height:32px;border-radius:50%;display:grid;place-items:center;background:#D98B0B;color:#fff;font-weight:700;flex:none}
      .qx-queue .qq-h b{display:block;font-size:14.5px;color:#8A5A00}.qx-queue .qq-n{font-size:18px}
      .qx-queue .qq-h small{font-size:12px;color:#9A7A40}
      .qx-queue .qq-ds{display:flex;flex-direction:column}
      .qx-queue .qq-d{display:flex;align-items:center;gap:12px;padding:9px 16px}
      .qx-queue .qq-d+.qq-d{border-top:1px dashed #F2D9A8}
      .qx-queue .qq-dl{width:118px;flex:none;font-size:13px;font-weight:600;color:#6b5320;display:flex;align-items:center;gap:6px}
      .qx-queue .qq-dl.qq-today{color:var(--forest)}
      .qx-queue .qq-dl i{font-style:normal;font-size:11.5px;font-weight:600;padding:0 7px;border-radius:999px;background:#fff;border:1px solid #F2D9A8}
      .qx-queue .qq-hs{display:flex;flex-wrap:wrap;gap:6px}
      .qx-qi{all:unset;box-sizing:border-box;cursor:pointer;height:30px;padding:0 12px;display:inline-flex;align-items:center;border-radius:999px;background:#fff;border:1px solid #E7C65A;font-size:13px;font-weight:600;color:#6b5320}
      .qx-qi:hover{background:var(--forest);border-color:var(--forest);color:#fff}
      .qx-queue.ok{display:block;border-color:#D3E6C6;background:#F3F9EE}.qx-queue.ok .qq-h{border:0;background:none}.qx-queue.ok .qq-ic{background:var(--forest);color:var(--accent)}.qx-queue.ok .qq-h b{color:var(--forest)}.qx-queue.ok .qq-h small{color:var(--muted)}
      @media (max-width:800px){ .qx-queue{grid-template-columns:1fr} .qx-queue .qq-h{border-right:0;border-bottom:1px solid #F2D9A8} }
      .qx-sh{padding:5px 10px;border:1px solid var(--line);border-radius:10px;background:#fff;font-size:13px}.qx-sh.over{border-color:#F3B7AE;background:#FFF4F2}
      .qx-wrap{overflow:auto;max-height:calc(100vh - 230px);border:1px solid #8E9AA6}
      table.qx{border-collapse:collapse;font-size:12.5px;min-width:1560px;width:100%;color:#111}
      table.qx th,table.qx td{border:1px solid #8E9AA6;text-align:center;padding:0}
      table.qx th{background:#CCFFFF;font-weight:600;padding:6px 4px;white-space:nowrap;position:sticky}
      table.qx tr:first-child th{top:0;z-index:2}
      table.qx tr:nth-child(2) th{top:31px;z-index:2}
      table.qx th.qx-op{background:#CCFFFF;border:1px solid #8E9AA6;border-radius:0;padding:6px 4px;margin:0}
      table.qx .qx-link{font-weight:400;color:#2E7D32}
      table.qx tr.qx-spec td{background:#CCCCFF;font-size:11px;line-height:1.5;padding:6px 3px;white-space:nowrap;position:sticky;top:62px;z-index:2}
      table.qx .qx-time{background:#fff;font-weight:400;width:62px;position:sticky;left:0;z-index:1}
      table.qx th.qx-time{background:#CCFFFF;font-weight:600}
      table.qx tr:first-child .qx-time{z-index:3}
      table.qx .qx-tall{line-height:1.5}
      table.qx td.qx-c{background:#fff;height:30px}
      table.qx td.qx-gray{background:#D4D4D4;cursor:not-allowed;color:#555}
      table.qx td.qx-txt{background:#CCFFFF;color:#1F2FD0}
      table.qx td.qx-txt input{color:#1F2FD0}
      table.qx td.qx-bad input{color:#E01010}
      table.qx td input{all:unset;box-sizing:border-box;width:100%;min-width:52px;height:30px;text-align:center;font-family:inherit;font-size:12.5px}
      table.qx td input:focus{background:#FFFDE6;box-shadow:inset 0 0 0 2px #2E7D32}
      .qx-foot{font-size:12px;margin:0 16px 12px}
      .qx-doc{overflow:hidden}.qx-doc .qx-paper{border:0;border-radius:0;margin:0}.qx-doc>:not(.dlegend,.qx-paper,.qx-foot){margin-left:16px;margin-right:16px}.qx-doc>:last-child:not(.qx-paper){margin-bottom:16px}
      #v-qc>.qx-card{margin-bottom:14px}#v-qc>.qf-card{padding:16px 18px 14px;margin:0 0 14px}#v-qc .qx-doc>.qx-foot{margin-top:4px}
      #v-qc>.qf-card .qs-top{margin-top:0}
      @media (max-width:640px){#v-qc>.qf-card .qf-bar{flex-wrap:wrap}#v-qc>.qf-card .qf-bar .grow{flex-basis:100%;height:0}#v-qc>.qf-card .qf-bar .btn:not(.qf-smp){flex:1 1 auto;white-space:nowrap}#v-qc>.qf-card .qs-top{flex-wrap:wrap}#v-qc>.qf-card .qs-steps{flex:1 1 100%;width:100%;flex-direction:column}#v-qc>.qf-card .qs-st{width:100%;box-sizing:border-box}#v-qc>.qf-card .qf-allbtn{width:100%;box-sizing:border-box;justify-content:center;text-align:center}#v-qc .qf-tg.big{display:flex;width:100%}#v-qc .qf-tg.big button{flex:1 1 auto;padding:0 6px;white-space:nowrap;min-width:0;text-align:center}}
      .qf-card{border:1px solid var(--line);border-radius:14px;background:#fff;padding:14px 18px 12px;margin:0 0 10px}
      .qf-meta{font-size:12.5px;color:var(--muted)}
      .qf-r{display:flex;gap:16px;align-items:flex-start;padding:12px 0 2px;border-bottom:1px dashed #E3E8DF}
      .qf-gh{width:64px;flex:none;font-weight:700;font-size:13.5px;color:var(--forest);padding-top:3px}
      .qf-fs{display:flex;flex-wrap:wrap;gap:2px 14px;flex:1}
      .qf{width:128px}
      .qf label{display:flex;justify-content:space-between;gap:6px;font-size:12.5px;color:#3B4A42;margin-bottom:4px;white-space:nowrap}
      .qf-sp{font-style:normal;color:#8A968F;font-size:11.5px;font-family:var(--mono,monospace)}
      .qf-op{font-style:normal;color:#2E7D32;font-weight:700}
      .qf input{box-sizing:border-box;width:100%;height:38px;border:1px solid #D3DBCF;border-radius:9px;padding:0 10px;font-size:15px;font-family:var(--mono,monospace);background:#fff}
      .qf input:focus{outline:none;border-color:#2E7D32;box-shadow:0 0 0 3px rgba(46,125,50,.15)}
      .qf input::placeholder{color:#B5BEB8;font-family:inherit}
      .qf.bad input{border-color:#E01010;color:#E01010;background:#FFF6F5}
      .qf-sub{font-size:11px;color:#E01010;min-height:15px;margin-top:2px;line-height:1.3}
      html.qx-role #pageMeta{display:none!important}
      html.qx-qh #qcNb{display:none!important}
      html.qx-of #qcNb{display:none!important}
      .qs{border:1px solid var(--line);border-radius:14px;background:#FAFBF9;padding:12px 16px;margin:0 0 12px}
      .qt-ret{display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin:0 0 12px;padding:14px 16px 14px 20px;background:#FDECEA;border:1px solid #F6C9C3;border-radius:16px}
      .qt-rt{flex:1;min-width:240px;display:flex;flex-direction:column;gap:4px}.qt-rt b{color:#B42318;font-size:15.5px}
      .qt-rt small{font-size:14px;color:#7A2E26}.qt-rt small span{font-weight:700}.qt-rt small em{font-style:normal;color:#A0625B;font-size:12.5px}
      .qt-ret .btn{display:inline-flex;align-items:center;gap:8px;min-height:44px;padding:0 20px}
      .qt-pill{font-size:13px;padding:5px 12px;border-radius:99px;background:#EEF0EC;color:#5E6B64;white-space:nowrap}.qt-pill.r{background:#FDECEA;color:#B42318}
      details.qt-hist{margin-top:10px}details.qt-hist summary{cursor:pointer;color:#5E6B64;font-size:14px;list-style:none}details.qt-hist summary:before{content:'▸ '}details.qt-hist[open] summary:before{content:'▾ '}
      .qt-tl{list-style:none;margin:8px 0 0;padding:0 0 0 4px}
      .qt-tl li{position:relative;display:flex;gap:16px;padding:8px 0 8px 22px;border-left:2px solid #E3E6E0;margin-left:5px}
      .qt-tl li:before{content:'';position:absolute;left:-7px;top:13px;width:12px;height:12px;border-radius:50%;background:#B5BAB2}
      .qt-tl li.r:before{background:#C62828}.qt-tl li.g:before{background:#1E6B34}.qt-tl li.o:before{background:#E0A800}
      .qt-at{flex:0 0 150px;color:var(--muted);font-size:13.5px}.qt-ev{flex:1;font-size:14px;color:#3B4A42}.qt-ev em{font-style:normal;color:var(--muted)}
      .qt-tl li.r .qt-ev b{color:#B42318}.qt-ev small{display:block;margin-top:3px;color:var(--muted);font-size:13px}
      @media (max-width:700px){.qt-tl li{flex-direction:column;gap:2px}.qt-at{flex-basis:auto}}
      .qs-h{display:flex;align-items:center;gap:12px;flex-wrap:wrap}.qs-h .grow{flex:1}
      .qs-h b{display:block;font-size:14.5px}.qs-h small{display:block;font-size:12.5px;color:var(--muted)}
      .qs-ic{width:32px;height:32px;border-radius:50%;display:grid;place-items:center;background:#E8EEE5;color:var(--forest);font-weight:700;flex:none}
      .qs-ok{background:#EFF8EA;border-color:#C9E4BC}.qs-ok .qs-ic{background:var(--forest);color:#fff}.qs-ok b{color:var(--forest)}
      .qs-warn{background:#FFF7EC;border-color:#F2D3A8}.qs-warn .qs-ic{background:#D98B0B;color:#fff}
      .qs-rv{background:#fff;border:2px solid #2456A6}.qs-rv .qs-ic{background:#2456A6;color:#fff}
      select.qf-sel{width:100%;box-sizing:border-box;font:inherit;height:44px;border:1px solid #D3DBCF;border-radius:9px;padding:0 10px;font-size:16px;color:#16241C;-webkit-appearance:none;appearance:none;cursor:pointer;padding-right:40px!important;
        background:#fff url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='14' height='14' viewBox='0 0 24 24' fill='none' stroke='%235E6B64' stroke-width='2.2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E") no-repeat right 14px center}
      select.qf-sel:focus{outline:none;border-color:#2E7D32;box-shadow:0 0 0 3px rgba(46,125,50,.15)}select.qf-sel:disabled{background-color:#E6FAFA;border-color:#B9E5E5;cursor:default}select.qf-sel.ph{color:#A3ABA6}select.qf-sel option{color:#16241C}
      .qf-skipbox select.qf-sel,.qf-allwhy select.qf-sel{width:auto;min-width:240px;height:40px;font-size:14.5px}
      .qf-skipbox.need select.qf-sel{border-color:#E01010}
      .qs-rv2{background:none;border:0;padding:0;box-shadow:none}.qs-rv2 .qr-act{margin-top:0}
      .qr-hd{display:flex;align-items:flex-start;gap:16px}.qr-tt{flex:1;min-width:0}.qr-tt>b{font-size:17px;display:block}
      .qr-tt .qs-flow{margin-top:8px}
      .qr-st{display:flex;gap:8px}.qr-st span{display:flex;flex-direction:column;align-items:center;min-width:92px;padding:6px 12px;border-radius:12px;background:#F4F6F3;font-size:11.5px;color:var(--muted)}
      .qr-st b{font-size:20px;color:var(--ink);font-family:var(--mono,monospace)}.qr-st .bad{background:#FDECEA}.qr-st .bad b{color:#C62828}.qr-st .ok b{color:#2E7D32}
      .qr-meta{margin-top:10px;font-size:13px;color:var(--muted);display:flex;flex-wrap:wrap;gap:4px 10px;align-items:center}.qr-meta b{color:var(--ink)}
      .qr-sg{color:#2E7D32;font-weight:600}
      .qr-al{display:flex;flex-direction:column;gap:6px;margin-top:12px}
      .qr-a{display:flex;gap:10px;align-items:flex-start;padding:8px 12px;border-radius:10px;font-size:13.5px}.qr-a>span{font-weight:700}
      .qr-a small{display:block;font-size:12px;opacity:.8}
      .qr-a.ret{background:#FDECEA;color:#9B2C22}.qr-a.warn{background:#FFF5E3;color:#8A5300}
      .qr-act{display:flex;gap:10px;margin-top:14px;align-items:stretch;flex-wrap:wrap}
      .qr-act input{flex:1;min-width:240px;height:44px;border:1px solid var(--line);border-radius:10px;padding:0 14px;font:inherit;font-size:14px}
      .qr-act input.need{border-color:#E01010;box-shadow:0 0 0 3px rgba(224,16,16,.12)}
      .qr-act .btn{height:44px;padding:0 18px;white-space:nowrap}
      details.qs-hist{display:block}details.qs-hist summary{cursor:pointer;font-weight:600;color:#5E6B64;list-style:none}details.qs-hist summary:before{content:'▸ '}details.qs-hist[open] summary:before{content:'▾ '}
      details.qs-hist span{display:block;margin-top:3px}
      .qs-flow{display:flex;align-items:center;gap:6px;margin-top:10px;font-size:12.5px;color:#8A968F;flex-wrap:wrap}.qs-flow i{font-style:normal}
      .qs-flow span{padding:3px 10px;border-radius:999px;background:#fff;border:1px solid #DCE3EE}.qs-flow span.on{color:#1E4A90;border-color:#AFC6EA}.qs-flow span.ok{color:#2E7D32;border-color:#BFDDB0;background:#F1F8EC}.qs-flow span.cur{background:#2456A6;color:#fff;border-color:#2456A6}
      .qs-h+.qs-h{margin-top:10px;padding-top:10px;border-top:1px dashed var(--line)}
      .qp-ft{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:20px 32px;margin-top:22px;color:#111;font-size:14.5px}
      .qp-fl{display:flex;align-items:flex-end;gap:8px;min-height:34px;min-width:0}.qp-fl>span{white-space:nowrap}.qp-fl>span b{text-decoration:underline;text-underline-offset:3px}
      .qp-fl>i{flex:1;min-width:0;font-style:normal;text-align:center;border-bottom:1.5px dotted #555;padding-bottom:4px;min-height:22px;line-height:1.4;overflow-wrap:anywhere}
      .qp-fl.nt{grid-column:1/-1;margin-right:40%}.qp-fl.nt>i{text-align:left}.qp-fl.an>i{color:#1A2B6D}.qp-fl:nth-child(5){grid-column:1}.qp-fl img{display:block;margin:0 auto -2px;max-height:52px;max-width:90%}
      #rvPop .qrv .tg{white-space:nowrap;flex:none}@media (max-width:640px){#rvPop .qrv .ft{padding:12px 14px;gap:8px}#rvPop .qrv .ft .btn{flex:1 1 auto;min-width:0;min-height:48px;justify-content:center;text-align:center;padding:0 10px;font-size:14.5px;white-space:nowrap}#rvPop .qrv .bd{padding:12px 14px 16px}#rvPop .qrv .gh{gap:8px;padding:10px 12px}#rvPop .qrv .rvedit{padding:0 11px}}
      #v-qc tr.qx-rowv{cursor:pointer}#v-qc tr.qx-rowv:hover td:not(.qx-gray){background:#F1F6EE}
      #rvPop .qrv .rc.jump .rv{border-color:var(--forest);box-shadow:0 0 0 2px rgba(8,47,36,.18)}#rvPop .qrv .qrn{padding:10px 14px;font-size:14px;line-height:1.6;overflow-wrap:anywhere}
      body.qcdock #v-qc{margin-right:412px}@media (max-width:820px){body.qcdock #v-qc{margin-right:0;margin-bottom:60vh}html.qx-role #qcPop.dock{padding:0;align-items:flex-end;justify-content:stretch}html.qx-role #qcPop.dock .box{width:100%;height:58vh;border-radius:18px 18px 0 0;box-shadow:0 -10px 30px rgba(0,0,0,.18)}html.qx-role #qcPop.hv-chk .ft{flex-wrap:wrap}html.qx-role #qcPop.hv-chk .ft .btn{flex:1 1 auto;justify-content:center}}
      #v-qc .latebox[hidden]{display:none}
      .qp-fl input{all:unset;box-sizing:border-box;width:100%;font-size:14.5px;color:#111}.qp-fl input::placeholder{color:#9AA39D}.qp-fl i:has(input:focus){border-bottom-color:#2E7D32;background:#F6FAF4}
      @media (max-width:700px){.qx-doc .qp-ft{grid-template-columns:minmax(0,1fr)}.qx-doc .qp-fl.nt{grid-column:auto;margin-right:0}.qx-doc .qp-fl.an{flex-wrap:wrap}.qx-doc .qp-fl.an>i{min-width:120px}}
      .qp-of{text-align:right;font-size:12px;color:#444;margin-top:6px}
      .qs-next{margin-top:8px;font-size:13px;color:#1E4A90;font-weight:600}
      .qs-ok .qs-h+.qs-h{margin-top:10px;padding-top:10px;border-top:1px dashed #C9E4BC}
      .qs-kpi{display:flex;gap:10px;margin-left:auto}.qs-kpi span{display:flex;flex-direction:column;align-items:center;padding:6px 14px;border-radius:10px;background:#F4F6F3;font-size:11.5px;color:var(--muted)}
      .qs-kpi b{font-size:18px;color:var(--ink)}.qs-kpi .bad b{color:#E01010}
      .qs-act{display:flex;gap:10px;align-items:stretch;margin-top:12px;flex-wrap:wrap}
      .qs-act textarea{flex:1;min-width:260px;border:1px solid var(--line);border-radius:10px;padding:8px 12px;font:inherit;font-size:14px;resize:vertical}
      .qs-act textarea.need{border-color:#E01010;box-shadow:0 0 0 3px rgba(224,16,16,.12)}
      .qs-act .btn{height:auto;min-height:42px;padding:0 18px}.qs-ret{color:#A3271C;border-color:#F0C4BE}
      .qs-hist{display:flex;flex-direction:column;gap:2px;margin-top:10px;padding-top:8px;border-top:1px dashed var(--line);font-size:12px;color:var(--muted)}.qs-hist b{color:#3B4A42}
      .qd-st.bad{background:#FDECEA;color:#A3271C}.qd-bad{color:#E01010}
      .qd-open.pri{background:var(--forest);color:#fff;border-color:var(--forest)}
      .qs-sig{height:44px;margin-left:auto;background:#fff;border:1px solid #C9E4BC;border-radius:8px;padding:2px 8px}
      .qsg-bg{position:fixed;inset:0;background:rgba(15,25,20,.45);display:grid;place-items:center;z-index:9999}
      .qsg{background:#fff;border-radius:18px;padding:22px 24px;width:min(620px,94vw);box-shadow:0 20px 60px rgba(0,0,0,.25)}
      .qsg h3{margin:0 0 4px;font-size:19px}.qsg-doc{margin:0 0 10px;color:var(--muted);font-size:13.5px}
      .qsg-k{display:flex;gap:8px;margin-bottom:12px}.qsg-k span{padding:5px 12px;border-radius:999px;background:#F2F5F0;font-size:13px}.qsg-k .bad{background:#FDECEA;color:#A3271C}
      .qsg-padw{position:relative;border:1.5px dashed #B8C6BE;border-radius:12px;background:#FCFDFB}
      .qsg-padw.need{border-color:#E01010}
      .qsg-padw canvas{display:block;width:100%;height:170px;touch-action:none;cursor:crosshair;position:relative;z-index:1}
      .qsg-ph{position:absolute;left:0;right:0;top:62px;text-align:center;color:#AAB7AF;font-size:15px;pointer-events:none}
      .qsg-line{position:absolute;left:30px;right:30px;bottom:34px;border-bottom:1px solid #C9D3CD;pointer-events:none}
      .qsg-tools{display:flex;align-items:center;gap:12px;margin:8px 0 12px;font-size:13px;color:var(--muted)}.qsg-tools .grow{flex:1}
      .qsg-lk{all:unset;cursor:pointer;color:#2456A6;font-weight:600;font-size:13px}
      .qsg-ok{display:flex;gap:10px;align-items:flex-start;padding:10px 12px;border-radius:10px;background:#F4F8F1;font-size:14px;cursor:pointer}
      .qsg-ok.need{box-shadow:0 0 0 2px #E01010}.qsg-ok input{margin-top:3px;width:17px;height:17px}
      .qsg-who{margin-top:10px;font-size:13px;color:var(--muted)}.qsg-note{margin-top:4px;font-size:13px}
      html.qx-qh #meBox > div:not(.av){flex:1;min-width:0;text-align:left}
      html.qx-qh #meBox b,html.qx-qh #meBox small{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
      #hvPop .qsg-k{display:flex;gap:8px;flex-wrap:wrap}#hvPop .qsg-k span{padding:5px 12px;border-radius:999px;background:#F2F5F0;font-size:13px}#hvPop .qsg-k .bad{background:#FDECEA;color:#A3271C}
      #hvPop .qsg-who{margin-top:6px;font-size:12.5px;color:var(--muted)}#hvPop .qsg-note{font-size:13.5px}
      .qf-smp{border-style:dashed;color:#6B5B00;background:#FFFBEA;border-color:#E9D27A}.qf-smp:hover{background:#FFF4C9}
      .qsg-gap{margin:6px 0 10px;padding:10px 14px 10px 30px;border-radius:10px;background:#FFF7EC;color:#8A5300;font-size:14px}
      .qsg textarea{width:100%;box-sizing:border-box;border:1px solid var(--line);border-radius:10px;padding:8px 12px;font:inherit;font-size:14px}
      .qs-part{color:#A86400!important;font-weight:600}
      .qsg{max-height:92vh;overflow:auto;box-sizing:border-box}.qsg-an{margin:0 0 12px;padding:12px 16px;border-radius:10px;background:#F0F7EC;font-size:15px;color:#1B2A22;display:grid;grid-template-columns:auto minmax(0,1fr);gap:8px 16px}.qsg-an>b{color:#14532D;grid-column:1/-1}
      .qsg-p{display:contents}.qsg-p small{font-size:13.5px;color:var(--muted)}.qsg-p>div>div+div{margin-top:6px}.qsg-p>div>div>small{display:block}
      @media(max-width:480px){.qsg-an{grid-template-columns:minmax(0,1fr);row-gap:4px}}
      .qsg-f{display:flex;justify-content:flex-end;gap:10px;margin-top:16px}
      .qd{display:flex;flex-direction:column;gap:16px}
      .qd-hero .grow{flex:1}
      .qk-row{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:12px}
      .qk{all:unset;box-sizing:border-box;border:1px solid var(--line);border-radius:18px;background:#fff;padding:16px 18px;display:flex;flex-direction:column;gap:4px;min-height:118px}
      button.qk{cursor:pointer}button.qk:hover{border-color:var(--forest)}
      .qk-t{display:flex;align-items:center;gap:8px;font-size:14px;font-weight:600}.qk-t i{margin-left:auto;font-style:normal}
      .qk-n{font-size:34px;font-weight:700;line-height:1.1}.qk-n small{font-size:14px;font-weight:500;margin-left:4px;color:var(--muted)}
      .qk-s{font-size:12.5px;color:var(--muted)}
      .qk.dark{background:var(--forest);color:#fff;border-color:var(--forest)}.qk.dark .qk-n{color:var(--accent,#C5EB6A)}.qk.dark .qk-s,.qk.dark small{color:#CFE0D4}
      .qk.good .qk-n{color:#2E7D32}.qk.warn .qk-n{color:#B7791F}.qk.bad .qk-n{color:#C62828}.qk.info .qk-n{color:#1F2FD0}
      .qdb-grid{display:grid;grid-template-columns:minmax(0,1.6fr) minmax(0,1fr);gap:14px}
      .qdb .qd-bh .qlg{font-size:12px;color:var(--muted);display:inline-flex;align-items:center;gap:5px;margin-left:10px}
      .qlg i{width:10px;height:10px;border-radius:3px;display:inline-block}.qlg i.f{background:#4E9A3C}.qlg i.m{background:#F2C38B}.qlg i.b{background:#E04B3B;border-radius:50%}
      .qbs{display:flex;align-items:flex-end;gap:6px;height:220px;padding:16px 20px 8px;overflow-x:auto}
      .qb{all:unset;cursor:pointer;flex:1;min-width:26px;height:100%;display:flex;flex-direction:column;align-items:center;gap:4px}
      .qb:hover .qb-col{background:#EEF3EA}
      .qb-bad{height:18px;min-width:18px;font-size:11px;font-weight:700;color:#fff;background:#E04B3B;border-radius:9px;display:grid;place-items:center;padding:0 4px}.qb-bad:empty{background:none}
      .qb-col{flex:1;width:100%;max-width:34px;display:flex;flex-direction:column;justify-content:flex-end;border-radius:6px;background:#F6F8F4}
      .qb-f{background:#4E9A3C;border-radius:0 0 6px 6px}.qb-m{background:#F2C38B;border-radius:6px 6px 0 0}
      .qb-d{font-size:11px;color:var(--muted);font-family:var(--mono,monospace)}
      .qb-s{display:inline-block;width:18px;height:3px;border-radius:2px;background:transparent;vertical-align:middle;margin:0 4px 0 10px}
      .qb-s.sent{background:#2456A6}.qb-s.approved{background:#8E6BBF}.qb-s.checked{background:#7FB86B}.qb-s.final{background:#1B5E20}.qb-s.returned{background:#C62828}
      .qbs-note{font-size:12px;color:var(--muted);padding:0 20px 14px}
      .qwy{padding:14px 20px;display:flex;flex-direction:column;gap:10px}
      .qwy-r{display:grid;grid-template-columns:110px 1fr 30px;align-items:center;gap:10px;font-size:13.5px}.qwy-r b{text-align:right}
      .qwy-b{height:10px;border-radius:5px;background:#EEF2EB;overflow:hidden}.qwy-b i{display:block;height:100%;background:#4FB6C9;border-radius:5px}
      .qz{padding:22px 28px 40px;max-width:1400px;margin:0 auto}
      .qz .grow{flex:1}
      .qz-top{display:flex;align-items:flex-end;gap:16px;margin-bottom:20px}
      .qz-top small{font-size:12.5px;color:var(--muted);letter-spacing:.02em}.qz-top h2{margin:4px 0 4px;font-size:28px;letter-spacing:-.01em}
      .qz-top p{margin:0;color:var(--muted);font-size:14.5px}.qz-top p b{color:#B5411F}
      .qz-seg{display:flex;background:#EDF0EA;border-radius:12px;padding:4px}
      .qz-seg button{all:unset;cursor:pointer;padding:8px 16px;border-radius:9px;font-size:13.5px;font-weight:600;color:#4D5A52}.qz-seg button.on{background:#fff;color:#123B2A;box-shadow:0 1px 3px rgba(0,0,0,.1)}
      .qz-kpis{display:grid;grid-template-columns:1fr 1.15fr 1fr;gap:16px;margin-bottom:18px}
      .qz-k{all:unset;box-sizing:border-box;display:flex;flex-direction:column;gap:10px;background:#fff;border:1px solid #E4E8E1;border-radius:18px;padding:18px 20px;min-height:150px}
      .qz-k.hero{cursor:pointer;color:#fff;background:linear-gradient(135deg,#0F3D2A 0%,#1C5A3C 100%);border:0;box-shadow:0 8px 24px rgba(15,61,42,.22);transition:transform .15s}
      .qz-k.hero:hover{transform:translateY(-2px)}
      .qz-kh{display:flex;align-items:center;gap:10px;font-weight:600;font-size:14px}
      .qz-ic{width:34px;height:34px;border-radius:10px;display:grid;place-items:center;background:rgba(255,255,255,.14)}.qz-ic svg{width:18px;height:18px}
      .qz-ic.red{background:#FDECEA;color:#C62828}.qz-ic.grn{background:#E9F5E6;color:#2E7D32}
      .qz-kn{font-size:40px;font-weight:700;line-height:1;font-family:var(--mono,ui-monospace,monospace);letter-spacing:-.02em}
      .qz-kn small{font-size:14px;font-weight:500;margin-left:6px;font-family:inherit;opacity:.7}
      .qz-k.hero .qz-kn{font-size:52px;color:#C8F07A}.qz-kn.red{color:#C62828}.qz-kn.grn{color:#2E7D32}
      .qz-kf{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:auto;font-size:13px;opacity:.9}
      .qz-kf i{font-style:normal;background:rgba(255,255,255,.14);padding:6px 12px;border-radius:999px;font-weight:600}
      .qz-kr{display:flex;align-items:center;gap:14px;flex:1}.qz-kr>div:first-child{flex:1;display:flex;flex-direction:column;gap:8px}
      .qz-ks{font-size:13px;color:var(--muted)}
      .qz-spark{display:flex;justify-content:flex-end;align-items:flex-end;gap:3px;height:64px;width:46%;max-width:180px}
      .qz-spark i{flex:1;max-width:14px;background:#E4EAE1;border-radius:3px 3px 1px 1px;min-height:4px;cursor:pointer}.qz-spark i.b{background:#E2584B}.qz-spark i:hover{opacity:.7}
      .qz-ring{width:86px;height:86px;flex:none}.qz-ring text{font-size:17px;font-weight:700;fill:#16241C;font-family:var(--mono,ui-monospace,monospace)}
      .qz-grid{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,1fr);gap:16px;align-items:start}
      .qz-card{background:#fff;border:1px solid #E4E8E1;border-radius:18px;overflow:hidden}
      .qz-card>header{display:flex;align-items:center;gap:10px;padding:16px 20px;border-bottom:1px solid #EEF1EC}.qz-card>header b{font-size:15.5px}
      .qz-pill{min-width:24px;text-align:center;padding:2px 9px;border-radius:999px;background:#EDF0EA;font-size:12.5px;font-weight:700}.qz-pill.r{background:#FDECEA;color:#C62828}
      .qz-link{all:unset;cursor:pointer;font-size:13px;font-weight:600;color:#1C5A3C;padding:6px 10px;border-radius:8px}.qz-link:hover{background:#F1F5EF}
      .qz-rg{color:var(--muted);font-size:12.5px}
      .qz-list{display:flex;flex-direction:column;padding:8px}
      .qz-doc{all:unset;box-sizing:border-box;cursor:pointer;display:flex;align-items:center;gap:14px;padding:12px;border-radius:14px;transition:background .12s}
      .qz-doc:hover{background:#F5F8F3}.qz-doc+.qz-doc{border-top:1px dashed #EEF1EC}
      .qz-date{width:52px;height:56px;flex:none;border-radius:12px;background:#F1F5EF;display:flex;flex-direction:column;align-items:center;justify-content:center;font-size:11.5px;color:#4D5A52}
      .qz-date b{font-size:21px;color:#123B2A;line-height:1.05}
      .qz-dm{flex:1;min-width:0;display:flex;flex-direction:column;gap:3px}.qz-dm>b{font-size:14.5px}.qz-dm small{color:var(--muted);font-size:12.5px}
      .qz-tags{display:flex;flex-wrap:wrap;gap:5px;margin-top:3px}.qz-tags em{font-style:normal;font-size:11.5px;font-weight:600;padding:2px 9px;border-radius:999px}
      .qz-tags .r{background:#FDECEA;color:#B3261E}.qz-tags .g{background:#E9F5E6;color:#2E7D32}.qz-tags .o{background:#FFF3DC;color:#8A5300}
      .qz-go{flex:none;background:#123B2A;color:#fff;font-weight:600;font-size:13px;padding:9px 14px;border-radius:10px;white-space:nowrap}
      .qz-bars{display:flex;flex-direction:column;padding:6px 20px}
      .qz-bar{padding:12px 0;display:flex;flex-direction:column;gap:6px}.qz-bar+.qz-bar{border-top:1px solid #F1F3EF}
      .qz-bl{display:flex;align-items:center;gap:8px;font-size:14px}
      .qz-g{font-size:11px;font-weight:700;padding:2px 7px;border-radius:6px;background:#EEF2F8;color:#34507A;font-family:var(--mono,ui-monospace,monospace)}
      .qz-bn{font-size:12.5px;color:var(--muted);font-family:var(--mono,ui-monospace,monospace)}.qz-bn b{font-size:15px;color:#C62828}
      .qz-track{height:8px;border-radius:99px;background:#F1F3EF;overflow:hidden}.qz-track i{display:block;height:100%;border-radius:99px;background:linear-gradient(90deg,#F08A5D,#D93A2B)}
      .qz-bar small{font-size:12px;color:var(--muted)}
      .qz-card>footer{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:12px 20px;border-top:1px solid #EEF1EC;background:#FBFCFA;font-size:12.5px;color:var(--muted)}
      .qz-card>footer button{all:unset;cursor:pointer;padding:4px 10px;border-radius:999px;background:#FDECEA;color:#A3271C;font-size:12.5px}.qz-card>footer button b{margin-left:4px}
      .qz-empty{display:flex;flex-direction:column;align-items:center;gap:4px;padding:40px 20px;color:var(--muted)}.qz-empty svg{width:40px;height:40px;color:#3E9B4F;margin-bottom:6px}
      .qz-empty b{color:#16241C;font-size:15px}
      @media (max-width:1150px){.qz-kpis{grid-template-columns:1fr 1fr}.qz-k.hero{grid-column:1/-1}.qz-grid{grid-template-columns:1fr}}
      @media (max-width:700px){.qz{padding:16px}.qz-kpis{grid-template-columns:1fr}.qz-top{flex-wrap:wrap}}
      .qt{margin-top:16px;position:relative;overflow:visible}
      .qt-dl{display:flex;align-items:center;gap:8px;font-size:13px;color:var(--muted)}.qt-dl select{font:inherit;font-size:13.5px;padding:6px 10px;border:1px solid #DDE2DA;border-radius:9px;background:#fff;color:var(--ink)}
      .qt-prod{display:flex;align-items:center;gap:14px;padding:14px 20px 4px}.qt-pl{font-size:12.5px;color:var(--muted);white-space:nowrap}
      .qt-ps{flex:1;display:flex;gap:2px}.qt-ps>div{display:flex;flex-direction:column;gap:4px;min-width:0}
      .qt-ps i{display:block;height:8px;border-radius:4px}.qt-ps span{font-size:11.5px;font-weight:600;color:#3B4740;white-space:nowrap;overflow:hidden}
      .qt-key{display:flex;align-items:center;gap:16px;padding:8px 20px 0;font-size:12px;color:#4D5A52;flex-wrap:wrap}.qt-key span{display:flex;align-items:center;gap:6px}
      .qt-key small{margin-left:auto;color:var(--muted)}
      .qt-key i{display:inline-block}.k-band{width:14px;height:10px;background:#DDEFD9;border-radius:2px}.k-d{width:8px;height:8px;border-radius:50%;border:2px solid #1F6B47;background:#fff}.k-db{width:10px;height:10px;border-radius:50%;background:#D93A2B}
      .qt-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;padding:14px 20px 18px}
      .qt-c{border:1px solid #EEF1EC;border-radius:14px;padding:12px 14px 10px;background:#FCFDFB}
      .qt-ch{display:flex;align-items:flex-start;gap:10px}.qt-ch b{font-size:14px}.qt-ch small{display:block;font-size:11.5px;color:var(--muted);margin-top:2px;line-height:1.35}
      .qt-last{text-align:right}.qt-last b{display:block;font-size:20px;font-family:var(--mono,ui-monospace,monospace);line-height:1.1}.qt-last b.r{color:#C62828}.qt-last small{font-size:11px;color:var(--muted)}
      .qt .qt-svg{width:100%!important;height:auto!important;aspect-ratio:380/150;display:block;margin-top:6px}
      .qt-band{fill:#DDEFD9}.qt-gr{stroke:#EEF1EC;stroke-width:1}.qt-yl{font-size:10px;fill:#8A948E;text-anchor:end;font-family:var(--mono,ui-monospace,monospace)}
      .qt-xl{font-size:10px;fill:#8A948E;text-anchor:middle;font-family:var(--mono,ui-monospace,monospace)}
      .qt-ln{fill:none;stroke:#1F6B47;stroke-width:2;stroke-linejoin:round;stroke-linecap:round}
      .qt-d{fill:#fff;stroke:#1F6B47;stroke-width:2}.qt-db{fill:#D93A2B;stroke:#fff;stroke-width:2}
      .qt-hit{fill:transparent;cursor:pointer}.qt-hit:hover{fill:rgba(31,107,71,.12)}
      .qt-cf{display:flex;justify-content:flex-end;margin-top:2px}
      .qt-st{font-size:11.5px;font-weight:600;padding:2px 9px;border-radius:999px;white-space:nowrap}.qt-st.r{background:#FDECEA;color:#B3261E}.qt-st.g{background:#E9F5E6;color:#2E7D32}
      .qt-none{padding:40px 0;text-align:center;color:var(--muted);font-size:13px}
      .qt-tbl{border-top:1px solid #EEF1EC}.qt-tbl summary{cursor:pointer;padding:12px 20px;font-weight:600;font-size:14px}
      .qt-tbl td,.qt-tbl th{padding:8px 20px;white-space:nowrap}.qt-sp{font-size:12px;color:var(--muted);white-space:normal!important;max-width:320px}
      .qt-tip{position:absolute;z-index:20;pointer-events:none;background:#16241C;color:#fff;font-size:12.5px;padding:7px 11px;border-radius:8px;box-shadow:0 6px 18px rgba(0,0,0,.18);white-space:nowrap}
      @media (max-width:1250px){.qt-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}
      @media (max-width:760px){.qt-grid{grid-template-columns:1fr}}
      .qk-row.k3{grid-template-columns:repeat(3,minmax(0,1fr))}
      .qd-days{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:12px 20px;border-top:1px solid var(--line);font-size:13px;color:var(--muted)}
      .qd-days button{all:unset;cursor:pointer;padding:4px 10px;border-radius:999px;background:#FDECEA;color:#A3271C;font-size:12.5px}.qd-days button b{margin-left:4px}
      @media (min-width:1251px){ .qdb-grid{grid-template-columns:minmax(0,1.3fr) minmax(0,1fr)} }
      @media (max-width:900px){ .qk-row.k3{grid-template-columns:1fr} }
      .qdr td{padding:10px 14px;white-space:nowrap}.qdr .qd-st{white-space:nowrap}.qdr small{display:block}
      .qpb{display:inline-block;width:80px;height:8px;border-radius:4px;background:#EEF2EB;overflow:hidden;vertical-align:middle}.qpb i{display:block;height:100%;background:#E04B3B}
      @media (max-width:1250px){ .qk-row{grid-template-columns:repeat(3,minmax(0,1fr))} .qdb-grid{grid-template-columns:1fr} }
      .qd-hero{display:flex;align-items:flex-end;gap:16px}.qd-hero small{font-size:13px;color:var(--muted)}
      .qd-hero h2{margin:2px 0 4px;font-size:30px;color:var(--forest);letter-spacing:-.5px}.qd-hero p{margin:0;color:var(--muted);font-size:14px}
      .ql-st{grid-template-columns:repeat(4,minmax(0,1fr))}@media (max-width:1100px){.ql-st{grid-template-columns:repeat(2,minmax(0,1fr))}}
      .htb tr:has(.ql-nm) td:last-child{position:sticky;right:0;background:#fff}
      .htb td.ql-nm{white-space:normal;min-width:220px}.htb td.ql-nm small{display:block;margin-top:1px;font-size:13.5px}:is(#v-qcdocs,#v-qcreview) .htb .hst{background:none;padding:0;border-radius:0;font-size:14.5px}
      :is(#v-qcdocs,#v-qcreview) .hpanel.hpanel{border-radius:18px}html.qx-role .top h1{margin-right:auto}
      .qd-cards{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px}
      .qd-card.ret{background:#FFF3F1;border-color:#F0C4BE}.qd-card.ret .qd-n,.qd-card.ret .qd-ct{color:#B3261E}.qd-card.ret.on{outline-color:#B3261E}
      @media (max-width:1250px){ .qd-cards{grid-template-columns:repeat(2,minmax(0,1fr))} }
      .qd-card{all:unset;box-sizing:border-box;cursor:pointer;border:1px solid var(--line);border-radius:18px;background:#fff;padding:18px 22px;min-height:132px;display:flex;flex-direction:column;gap:6px;position:relative;overflow:hidden}
      .qd-card:hover{box-shadow:0 4px 18px rgba(0,0,0,.06)}
      .qd-card.on{outline:2px solid var(--forest);outline-offset:-2px}
      .qd-card.dark{background:var(--forest);color:#fff;border-color:var(--forest)}
      .qd-card.dark:after{content:'';position:absolute;right:-40px;top:-40px;width:150px;height:150px;border-radius:50%;border:30px solid rgba(255,255,255,.05)}
      .qd-card.dark.on{outline-color:var(--accent,#C5EB6A)}
      .qd-ct{display:flex;align-items:center;gap:8px;font-size:15px;font-weight:600}.qd-ct i{margin-left:auto;font-style:normal;opacity:.7}
      .qd-n{font-size:40px;font-weight:700;line-height:1.1}.qd-n small{font-size:14px;font-weight:400;margin-left:6px;opacity:.7}
      .qd-card.dark .qd-n{color:var(--accent,#C5EB6A)}
      .qd-sub{font-size:13px;opacity:.75}
      .qd-back{display:flex;align-items:center;gap:12px;padding:14px 20px;border:1px solid #F2D9A8;background:#FFF6E2;border-radius:16px;color:#8A5A00}
      .qd-back b{font-size:15px}.qd-back .grow{flex:1}
      .qd-back button{all:unset;cursor:pointer;height:38px;padding:0 18px;border-radius:12px;border:1px solid #E7C65A;background:#fff;font-weight:600;color:#6b5320}
      .qd-box{border:1px solid var(--line);border-radius:18px;background:#fff;overflow:hidden}
      .qd-bh{display:flex;align-items:center;gap:10px;padding:14px 20px;border-bottom:1px solid var(--line)}.qd-bh b{font-size:16px}.qd-bh .grow{flex:1}.qd-bh .muted{font-size:12.5px}
      .qd-cnt{font-size:12px;font-weight:600;padding:3px 10px;border-radius:999px;background:var(--sunken,#EEF1EC);color:#3B4A42}
      .qd-fil{display:flex;align-items:flex-end;gap:12px;flex-wrap:wrap;padding:16px 20px}
      .qd-q{flex:1;min-width:240px;display:flex;align-items:center;gap:8px;height:44px;padding:0 14px;border-radius:12px;background:#F4F6F3;color:var(--muted)}
      .qd-q input{all:unset;flex:1;font-size:14px;color:var(--ink)}
      .qd-seg{display:flex;background:#F4F6F3;border-radius:12px;padding:3px}
      .qd-seg button{all:unset;cursor:pointer;height:38px;padding:0 18px;border-radius:10px;font-weight:600;font-size:14px;color:#3B4A42}
      .qd-seg button.on{background:var(--forest);color:#fff}
      .qd-pick{display:flex;flex-direction:column;gap:4px;font-size:12px;color:var(--muted)}
      .qd-pick input{height:42px;border:1px solid var(--line);border-radius:12px;padding:0 12px;font-size:14px;font-family:inherit;color:var(--ink)}
      .qd-rl{all:unset;cursor:pointer;height:44px;padding:0 18px;border-radius:14px;border:1px solid var(--line);font-weight:600;font-size:14px}
      .qd-rl:hover{background:#F4F6F3}
      .qd-t{width:100%;border-collapse:collapse;font-size:14px}
      .qd-t th{text-align:left;font-size:12.5px;font-weight:600;color:#5E6B64;background:#F4F6F3;padding:10px 20px}
      .qd-t td{padding:14px 20px;border-top:1px solid var(--line);vertical-align:middle}
      .qd-t td small{display:block;font-size:12px;color:var(--muted);margin-top:2px}
      .qd-t td b.mono{color:var(--forest);font-size:14.5px}
      .qd-today{font-family:inherit;font-size:11.5px;padding:1px 8px;border-radius:999px;background:#EEF5EA;color:var(--forest);margin-left:4px}
      .qd-st{display:inline-block;font-size:12.5px;font-weight:600;padding:4px 12px;border-radius:999px;background:#EAF1FB;color:#2456A6}
      .qd-st.warn{background:#FFF1D6;color:#9A5B00}.qd-st.ok{background:#E8F5E2;color:#2E7D32}
      .qd-miss{font-family:var(--mono,monospace)}.qd-t td.qd-d{white-space:nowrap}
      .qd-open{all:unset;cursor:pointer;height:40px;padding:0 16px;border-radius:12px;border:1px solid var(--line);font-weight:600;font-size:14px;color:var(--forest);white-space:nowrap}
      .qd-open:hover{background:var(--forest);color:#fff;border-color:var(--forest)}
      .qd-empty{text-align:center;color:var(--muted);padding:28px!important}
      @media (max-width:900px){ .qd-cards{grid-template-columns:1fr} .qd-hero{flex-wrap:wrap} }
      .qf-sum{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:12px 0 0;padding:10px 12px;border-radius:12px;background:#F6F8F4}
      .qf-sl{font-size:12.5px;font-weight:600;color:#5E6B64;white-space:nowrap}
      .qf-pl{font-size:12.5px;font-weight:600;padding:4px 10px;border-radius:999px}
      .qf-pl.ok{background:#E8F5E2;color:#2E7D32}.qf-pl.skip{background:#E6FAFA;color:#1F2FD0}.qf-pl.need{background:#FFF1D6;color:#9A5B00}
      .qf-sum .grow{flex:1}
      .qf-allbtn{all:unset;cursor:pointer;height:34px;padding:0 14px;border-radius:10px;border:1px solid #B9E5E5;background:#fff;color:#1F2FD0;font-size:13px;font-weight:600}
      .qf-allbtn:hover{background:#E6FAFA}
      .qf-allwhy{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin:8px 0 0;padding:8px 12px;border:1px dashed #9ED9D9;border-radius:12px;background:#F2FCFC}
      .qs-top{display:flex;align-items:center;gap:12px;margin:14px 0 0}
      .qs-steps{flex:1;display:flex;gap:6px;background:#F3F6F1;border:1px solid #E3E8DF;border-radius:16px;padding:6px;overflow-x:auto}
      .qs-st{all:unset;cursor:pointer;flex:1;min-width:150px;display:flex;align-items:center;gap:10px;padding:8px 12px;border-radius:12px;position:relative}
      .qs-st:hover{background:#fff}
      .qs-st+.qs-st:before{content:'';position:absolute;left:-4px;top:22%;bottom:22%;border-left:1px solid #D9E0D5}
      .qs-n{width:30px;height:30px;border-radius:50%;display:grid;place-items:center;background:#E6EBE3;color:#56635B;font-weight:700;font-size:14px;flex:none}
      .qs-tx b{display:block;font-size:15px;color:var(--ink)}.qs-tx small{display:block;font-size:12.5px;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:170px}
      .qs-st.done .qs-n{background:#E2F2DA;color:#2E7D32}.qs-st.done small{color:#2E7D32}
      .qs-st.part small{color:#B7791F}
      .qs-st.skip .qs-n{background:#E6FAFA;color:#1F2FD0}.qs-st.skip small{color:#1F2FD0}
      .qs-st.need .qs-n,.qs-st.bad .qs-n{background:#FDECEA;color:#B3261E}.qs-st.need small,.qs-st.bad small{color:#B3261E}
      .qs-st.on{background:var(--forest)}.qs-st.on .qs-n{background:var(--accent,#C5EB6A);color:var(--forest)}.qs-st.on b,.qs-st.on small{color:#fff!important}
      .qs-st.on+.qs-st:before,.qs-st.on:before{display:none}
      .qp{margin-top:12px;border:1px solid #E3E8DF;border-radius:16px;overflow:hidden}
      .qp-r{display:grid;grid-template-columns:200px 1fr;border-top:1px solid #E9EDE6}.qp-r:first-child{border-top:0}
      .qp-l{background:#F7F9F5;padding:18px 20px;border-right:1px solid #E9EDE6;display:flex;flex-direction:column;justify-content:center}
      .qp-l b{font-size:15px;color:var(--forest)}.qp-l small{font-size:12px;color:var(--muted);margin-top:2px}
      .qp-b{padding:14px 20px 6px}
      .qp-g{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:4px 18px}
      .qp-g .qf{width:auto}.qp-g .qf input{height:44px;font-size:16px}
      .qp-tgw{display:flex;align-items:center;gap:14px;flex-wrap:wrap;padding-bottom:8px}.qp-tgw .qf-skipbox{margin:0}
      .qf-tg.big button{height:38px;line-height:38px;padding:0 18px;font-size:14px}
      .qf-next{min-width:170px;justify-content:center}
      @media (max-width:1000px){ .qp-r{grid-template-columns:1fr}.qp-l{border-right:0;border-bottom:1px solid #E9EDE6;padding:10px 16px}.qp-g{grid-template-columns:repeat(2,minmax(0,1fr))} }
      .qf-gh{display:flex;flex-direction:column;gap:6px;width:auto!important;min-width:110px}
      .qf-gst{align-self:flex-start;font-size:12px;font-weight:600;color:#1F2FD0;background:#E6FAFA;border-radius:999px;padding:2px 9px}
      .qf-sum{display:block!important}
      .qf-sumh{display:flex;align-items:center;gap:10px;margin-bottom:10px}.qf-sumh .grow{flex:1}
      .qf-tcs{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:10px}
      .qf-tc{display:flex;align-items:center;justify-content:space-between;gap:10px;background:#fff;border:1px solid var(--line);border-left:4px solid #6FB45A;border-radius:12px;padding:10px 12px}
      .qf-tc.skip{border-left-color:#1F2FD0;background:#F7FDFD}.qf-tc.need{border-left-color:#E0A43A;background:#FFFCF5}
      .qf-tch{min-width:0}.qf-tch b{display:block;font-size:15px;color:var(--forest)}
      .qf-tch small{display:block;font-size:12px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:110px}
      .qf-tc.ok small{color:#2E7D32}.qf-tc.skip small{color:#1F2FD0}.qf-tc.need small{color:#9A5B00}
      .qf-tc .qf-tg{align-self:center;flex:none}
      .qf-gh b{font-size:14px;color:var(--forest)}
      .qf-tg{display:inline-flex;border:1px solid var(--line);border-radius:9px;overflow:hidden;align-self:flex-start}
      .qf-tg button{all:unset;cursor:pointer;padding:0 10px;height:28px;line-height:28px;font-size:12.5px;font-weight:600;color:#6B7A72;background:#fff}
      .qf-tg button+button{border-left:1px solid var(--line)}
      .qf-tg button.on{background:var(--forest);color:#fff}.qf-tg button.on.off{background:#1F2FD0}
      .qf-r.skip{background:#F7FDFD;border-radius:10px;padding-left:8px;padding-right:8px}
      .qf-skipbox{display:flex;align-items:center;gap:10px;flex-wrap:wrap;flex:1 1 420px;padding:8px 12px;border:1px solid #B9E5E5;border-radius:12px;background:#fff;margin-bottom:14px}
      .qf-skipbox.need{border-color:#F0C27A;background:#FFFCF5}
      .qf-skipbox input{height:32px;border:1px solid #B9E5E5;border-radius:8px;padding:0 10px;font-size:13.5px;color:#1F2FD0;min-width:180px;font-family:inherit}
      .qf-why{display:grid;grid-template-columns:230px minmax(220px,320px) minmax(0,1fr);gap:12px;align-items:center;margin:12px 0 0;padding:10px 12px;border:1px dashed #9ED9D9;border-radius:12px;background:#F2FCFC}
      .qf-why-t b{display:block;font-size:13.5px;color:#1F2FD0}.qf-why-t small{display:block;font-size:11.5px;color:var(--muted);line-height:1.35}
      .qf-why input{box-sizing:border-box;width:100%;height:38px;border:1px solid #9ED9D9;border-radius:9px;padding:0 10px;font-size:14px;color:#1F2FD0;background:#fff}
      .qf-why input:focus{outline:none;border-color:#1F2FD0;box-shadow:0 0 0 3px rgba(31,47,208,.12)}
      .qf-why-cs{display:flex;flex-wrap:wrap;gap:6px}
      .qf-why-cs button{all:unset;cursor:pointer;height:28px;padding:0 11px;border-radius:999px;border:1px solid #B9E5E5;background:#fff;font-size:12.5px;color:#1F2FD0}
      .qf-why-cs button:hover{background:#E6FAFA}.qf-why-cs button.on{background:#1F2FD0;border-color:#1F2FD0;color:#fff}
      .qf-why-cs .qf-why-x{color:#9A4A3A;border-color:#E8CFC8}
      @media (max-width:1100px){ .qf-why{grid-template-columns:1fr} }
      .qf.qf-nt input{border-style:dashed;color:#1F2FD0;font-family:inherit;font-size:14px}
      .qf input:disabled{background:#E6FAFA;border-color:#B9E5E5}.qf input:disabled::placeholder{color:#1F2FD0}
      .qf.qf-ping input{animation:qfping 1s ease-out 2}
      @keyframes qfping{0%{box-shadow:0 0 0 0 rgba(46,125,50,.55)}100%{box-shadow:0 0 0 10px rgba(46,125,50,0)}}
      table.qx td[data-qck]{cursor:pointer}table.qx tr.qx-pick td[data-qck]:hover{outline:2px solid #2E7D32;outline-offset:-2px}
      .qf-bar{display:flex;align-items:center;gap:10px;margin-top:12px;font-size:12.5px}.qf-bar .grow{flex:1}.qx-opbar .grow{flex:1}
      .qf-off{color:#9AA59F;font-size:12px}
      .qf-dirty{color:#B26A00}
      .qx-opbar{all:unset;box-sizing:border-box;cursor:pointer;display:flex;gap:10px;align-items:center;width:100%;padding:9px 14px;margin:0 0 12px;border:1px solid var(--line);border-radius:12px;background:#FAFCF8;font-size:13px}
      .qx-opbar:hover{background:#F1F6EE}
      .qx-dot{font-size:12px}.qx-dot:before{content:'';display:inline-block;width:7px;height:7px;border-radius:50%;margin-right:5px;vertical-align:1px}
      .qx-dot.bad{color:#C2281F}.qx-dot.bad:before{background:#E01010}.qx-dot.ok{color:#2E7D32}.qx-dot.ok:before{background:#2E7D32}
      .qx-tg{all:unset;cursor:pointer;color:var(--forest);font-size:12.5px;font-weight:600}
      .qx-tt{font-weight:600;font-size:13.5px;margin:4px 0 6px}
      table.qx td.qx-c{font-family:var(--mono,monospace)}
      table.qx tr.qx-pick{cursor:pointer}table.qx tr.qx-pick:hover td.qx-c:not(.qx-gray){background:#F3FBEF}
      table.qx td.qx-bad{color:#E01010}
      table.qx tr.qx-fut td.qx-c:not(.qx-gray){background:#fff;cursor:not-allowed}
      table.qx tr.qx-fut td.qx-c.qx-txt:not(.qx-gray){background:#CCFFFF}
      table.qx tr.qx-fut td.qx-time{background:#fff;color:#9AA59F}
      .qf-none{padding:16px 18px;font-size:13.5px}
      .qx-paper{border:1px solid var(--line);border-radius:12px;background:#fff;padding:14px 16px 10px;margin-top:4px}
      .qp-code{text-align:right;font-size:13px;font-weight:600;color:#111;font-family:var(--mono,monospace)}
      .qp-h{text-align:center;line-height:1.6;color:#111;margin:0 0 10px;font-size:13.5px}.qp-h b{display:block;font-size:15px}
      .qp-f{display:flex;justify-content:space-between;font-size:12px;color:#111;margin-top:6px;font-family:var(--mono,monospace)}
      table.qx tr.qx-spec td.qx-spl{z-index:3;background:#CCCCFF;font-weight:600;font-size:12.5px}
      .qr-page{padding:20px 22px 0}
      .rsp-top,.rsp-nm{display:flex;align-items:center;gap:10px 14px;flex-wrap:wrap;margin-bottom:14px}.rsp-top .grow{flex:1}
      .rsp-top label,.rsp-nm label{display:flex;align-items:center;gap:8px;font-size:14px;color:var(--muted)}
      .rsp-top select,.rsp-r select{height:42px;padding:0 10px;border:1px solid var(--line);border-radius:10px;font:inherit;font-size:14.5px;background:#fff;color:var(--ink)}.rsp-top select{min-width:170px;max-width:300px}
      .rsp-nm .qr-nm{height:42px;width:220px}.rsp-del{color:#B3261E}.rsp-del.sure{background:#B3261E;border-color:#B3261E;color:#fff}
      .rsp-list{border:1px solid var(--line);border-radius:14px;overflow:hidden}
      .rsp-r{display:grid;grid-template-columns:120px 140px 150px minmax(0,1fr) 84px 116px;align-items:center;gap:12px;padding:11px 18px}
      .rsp-hd{padding:10px 18px;background:#F3F6EF;font-size:13.5px;color:var(--muted)}.rsp-g{border-top:1px solid var(--line-soft)}.rsp-g.open{background:#FBFCF9}
      .rsp-n{font-size:15.5px;color:var(--ink)}.rsp-st{font-size:13.5px;color:var(--muted);white-space:nowrap}.rsp-h{font-size:14.5px;color:#3B4A42;line-height:1.6}
      .rsp-c{font-size:14.5px;color:var(--ink)}.rsp-c i{display:block;font-style:normal;font-size:12px;color:#9A5B00}
      .rsp-b{all:unset;box-sizing:border-box;cursor:pointer;min-height:42px;display:inline-flex;align-items:center;justify-content:flex-end;font-size:14px;color:var(--green);text-decoration:underline;text-underline-offset:3px}.rsp-b:focus-visible{outline:2px solid var(--focus);border-radius:6px}
      .rsp-pick{padding:2px 18px 16px}.rsp-pick p{margin:0 0 10px;font-size:13px;color:var(--muted)}.rsp-sh{display:flex;align-items:center;gap:12px;margin-top:6px;max-width:640px}.rsp-sh>span{flex:0 0 56px;font-size:13.5px;color:var(--muted)}.rsp-sh .qr-cs{flex:1;gap:6px}
      .rsp-sh .qr-c{height:42px;line-height:40px;font-size:14px}
      @media (max-width:1100px){.rsp-hd{display:none}.rsp-r{grid-template-columns:110px 1fr 1fr auto}.rsp-h{grid-column:1/4;grid-row:2}.rsp-c{grid-column:4;grid-row:1;text-align:right}.rsp-b{grid-column:4;grid-row:2}}
      @media (max-width:560px){.qr-page{padding:14px 12px 0}.qr-page .qr-save{margin:14px -12px 0;padding:12px}.rsp-top label{width:100%}.rsp-top label>span{flex:0 0 42px;white-space:nowrap}.rsp-top select{flex:1;min-width:0;max-width:none}
        .rsp-r{padding:11px 12px;gap:8px}.rsp-r select{min-width:0;padding:0 6px}.rsp-r>select{width:100%}.rsp-st{display:flex;align-items:center;gap:6px;min-width:0}.rsp-st select{flex:1}.rsp-c{text-align:right}
        .rsp-pick{padding:2px 12px 14px}.rsp-sh{display:block;margin-top:10px}.rsp-sh>span{display:block;margin-bottom:4px}.rsp-sh .qr-cs{grid-template-columns:repeat(4,minmax(0,1fr))}
        .rsp-r{grid-template-columns:minmax(0,1fr) minmax(0,1fr)}.rsp-h{grid-column:1/-1;grid-row:3}.rsp-c{grid-column:2;grid-row:1}.rsp-st{grid-column:2;grid-row:2}.rsp-b{grid-column:1/-1;grid-row:4;justify-content:flex-start}.rsp-top .grow{display:none}}
      .qr-top{display:flex;align-items:center;gap:14px;flex-wrap:wrap;margin-bottom:14px}
      .qr-top h3{margin:0;font-size:19px;color:var(--forest)}
      .qr-top .qt-d{display:flex;align-items:center;gap:8px;font-size:13.5px;color:var(--muted)}
      .qr-top select,.qr-f select,.qr-mode select{height:38px;padding:0 10px;border:1px solid var(--line);border-radius:10px;font-size:14px;background:#fff;color:var(--ink);font-family:inherit}
      .qr-pill{font-size:12.5px;padding:5px 12px;border-radius:999px;background:#EEF5EA;color:var(--forest);font-weight:600}
      .qr-sets{display:flex;align-items:stretch;gap:8px;flex-wrap:wrap;margin:0 0 12px;padding:10px 14px;border-radius:12px;border:1px solid var(--line);background:#fff}
      .qr-sets .qr-lt{align-self:center;font-size:13px;font-weight:600;color:var(--muted);margin-right:4px}
      .qr-sets .qr-tip{align-self:center;margin-left:auto;color:var(--muted);font-size:12.5px}
      .qr-set{display:flex;align-items:stretch;border:1px solid #DDE3D9;border-radius:12px;background:#FAFCF8;overflow:hidden}
      .qr-set.on{border-color:var(--forest);box-shadow:0 0 0 2px #CDE8B5;background:#F1FADF}
      .qr-setb{all:unset;box-sizing:border-box;cursor:pointer;display:grid;grid-template-columns:auto auto;align-items:center;column-gap:8px;min-height:44px;padding:6px 12px}
      .qr-setb b{font-size:14px;color:var(--forest)}.qr-setb small{grid-column:1/-1;font-size:11.5px;color:var(--muted)}
      .qr-live{font-style:normal;font-size:11px;font-weight:700;padding:1px 8px;border-radius:999px;background:var(--forest);color:#fff;justify-self:start}
      .qr-setx{all:unset;box-sizing:border-box;cursor:pointer;min-width:36px;padding:0 10px;display:grid;place-items:center;border-left:1px solid #E6EBE2;color:#9AA59F;font-size:16px}
      .qr-setx:hover{color:#C62828;background:#FDECEA}.qr-setx.sure{color:#fff;background:#C62828;font-size:12px;font-weight:600}
      table.qx td.qx-chg:not(.qx-bad){background:#FFFDC2 !important}
      /* กดรายการในประวัติการแก้ไข: กรอบเหลืองบางเฉพาะช่องที่แก้ แบบเดียวกับหัวหน้าแผนกโรงน้ำเชื่อม (27/12) */
      table.qx tr td.qfocus.qf-edit{outline:1.5px solid #D4B200 !important;outline-offset:-1.5px;box-shadow:none}table.qx tr td.qfocus.qf-edit.qfirst{animation:none}
      table.qx td .qx-was{display:block;font-size:10.5px;line-height:1.15;color:#8a6d00;font-weight:500;white-space:nowrap}
      .qx-hdedit{margin:0 0 10px;padding:10px 14px;border-radius:12px;background:#FFF4D6;border:1px solid #E0A21B;color:#6b4a00;font-size:14px}
      .htb .hst.ret{background:#FDECEA;color:#C62828}
      .htb .hico:disabled{opacity:.4;cursor:not-allowed}
      .qr-new{all:unset;box-sizing:border-box;cursor:pointer;min-height:44px;padding:0 16px;display:grid;place-items:center;border:1.5px dashed #9CC48A;border-radius:12px;color:var(--forest);font-weight:600;font-size:14px}
      .qr-new:hover,.qr-new.on{background:#F1FADF;border-style:solid}
      .qr-back{all:unset;box-sizing:border-box;cursor:pointer;min-height:44px;padding:0 12px;margin-left:auto;display:grid;place-items:center;color:var(--muted);font-size:13px;text-decoration:underline}
      .qr-edhd{display:flex;align-items:baseline;gap:12px;flex-wrap:wrap;margin:0 0 12px;padding:10px 14px;border-radius:12px;background:#EEF5EA;border-left:4px solid var(--forest)}
      .qr-edhd b{font-size:16px;color:var(--forest)}.qr-edhd span{font-size:13px;color:var(--muted)}
      .qr-edhd.new{background:#FFF7E8;border-left-color:#E08A00}.qr-edhd.day{background:#F6F8F4;border-left-color:#C9D3C2}
      .qr-nm{height:38px;width:170px;padding:0 10px;border:1px solid var(--line);border-radius:10px;font-size:14px;font-family:inherit}
      .qr-leg2{display:flex;align-items:center;gap:18px;flex-wrap:wrap;margin:0 0 12px;padding:9px 14px;border-radius:12px;background:#F6F8F4;font-size:13px;color:#3B4A42}
      .qr-leg2 span{display:flex;align-items:center;gap:7px}
      .qr-leg2 .qr-lt{font-weight:600;color:var(--muted)}
      .qr-leg2 .qr-c{display:inline-block;width:30px;cursor:default;pointer-events:none}
      .qr-leg2 .qr-tip{margin-left:auto;color:var(--muted);font-size:12.5px}
      .qr-k{display:inline-block;width:12px;height:12px;border-radius:3px;border:1px solid #D3DBCF;position:relative;margin-left:6px}
      .qr-k.on{background:var(--forest);border-color:var(--forest)}
      .qr-k.used:after{content:'';position:absolute;top:2px;left:2px;width:6px;height:6px;border-radius:50%;background:#7BD35A}
      .qr-list{display:flex;flex-direction:column;border:1px solid var(--line);border-radius:14px;overflow:hidden}
      .qr-th,.qr-g{display:grid;grid-template-columns:150px 150px 104px 84px repeat(3,minmax(0,1fr));align-items:center}
      .qr-th{background:var(--forest);color:#fff;border-radius:14px;margin:0 0 8px;min-height:56px}
      .qr-th>span{padding:8px 12px;font-size:14px;font-weight:600;white-space:nowrap;border-left:1px solid rgba(255,255,255,.14)}
      .qr-th>span:first-child{border-left:0;padding-left:18px}
      .qr-th>span:nth-child(2),.qr-th>span:nth-child(3),.qr-th>span:nth-child(4){text-align:center}
      .qr-th .qr-thsh{text-align:center;line-height:1.35}.qr-th .qr-thsh small{display:block;font-size:12px;font-weight:500;opacity:.85}
      .qr-th .qr-thsh:nth-child(5){border-left-color:rgba(255,255,255,.3)}
      .qr-g{padding:10px 0;background:#fff;border-top:1px solid var(--line)}
      .qr-g>*{padding:0 10px}.qr-g>.qr-name{padding-left:18px}
      .qr-g>.qr-sh{padding:0 6px;border-left:1px solid #EEF1EC;align-self:stretch;display:flex;align-items:center}
      .qr-g>.qr-sh .qr-cs{width:100%}
      .qr-g:first-child{border-top:0}
      .qr-g.dirty{background:#FFFBF2;box-shadow:inset 3px 0 0 #E08A00}
      .qr-name b{display:block;font-size:16px;color:var(--forest)}
      .qr-name small{display:block;font-size:11.5px;color:var(--muted);line-height:1.35;margin-top:2px}
      .qr-f{display:flex;flex-direction:column;gap:3px;font-size:11.5px;color:var(--muted)}
      .qr-f select{width:100%}.qr-f.off{opacity:.45}
      .qr-cnt{display:flex;flex-direction:column;align-items:center;line-height:1.15;padding:0 4px!important}
      .qr-cnt b{font-size:22px;color:var(--forest)}.qr-cnt span{font-size:11px;color:var(--muted)}
      .qr-cnt i{font-style:normal;font-size:10.5px;color:#B26A00;margin-top:3px;white-space:nowrap}
      .qr-shs{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
      .qr-sh .qr-shh{display:flex;justify-content:space-between;font-size:11.5px;color:var(--muted);margin:0 2px 4px}
      .qr-sh .qr-shh b{color:#3B4A42;font-weight:600}
      .qr-cs{display:grid;grid-template-columns:repeat(8,minmax(0,1fr));gap:3px}
      .qr-c{all:unset;box-sizing:border-box;cursor:pointer;height:30px;min-width:0;border:1px solid #DDE3D9;border-radius:7px;text-align:center;line-height:28px;font-size:12.5px;font-family:var(--mono,monospace);color:#9AA59F;background:#fff;position:relative}
      .qr-c:hover{border-color:#2E7D32;color:#2E7D32}
      .qr-c.on{background:var(--forest);border-color:var(--forest);color:#fff;font-weight:600}
      .qr-c.chg{outline:2px dashed #E08A00;outline-offset:1px}
      .qr-c.on.fut{background:#E4F0DF;border-color:#9CC48A;color:#2E6B2E}
      .qr-c.used:after{content:'';position:absolute;top:3px;right:3px;width:5px;height:5px;border-radius:50%;background:#7BD35A}
      .qr-save{position:sticky;bottom:0;z-index:5;display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin:14px -22px 0;padding:12px 22px;background:#fff;border-top:1px solid var(--line);border-radius:0 0 16px 16px}
      .qr-save.has{background:#FFF7E8;border-top-color:#F0C27A}
      .qr-save .grow{flex:1}
      .qr-dirty{font-size:14px;font-weight:700;color:#9A5B00}.qr-ok{font-size:13px;color:var(--muted)}
      .qr-mode{display:flex;align-items:center;gap:8px;font-size:13px;color:var(--muted)}
      .qr-sv{justify-content:center;text-align:center;min-width:120px;height:42px;font-size:15px}
      @media (max-width:1250px){ .qr-th,.qr-g{grid-template-columns:140px 150px 100px 60px repeat(3,minmax(0,1fr))} .qr-c{font-size:11px} .qr-cs{gap:2px} }
      @media (max-width:980px){ .qr-th{display:none} .qr-g{grid-template-columns:1fr 1fr;row-gap:8px} .qr-g>.qr-sh{grid-column:1/-1;border-left:0} .qr-leg2 .qr-tip{margin-left:0} }
      .qx-note{font-size:12.5px;margin:0 0 8px}
      .qx-op{border:1px solid var(--line);border-radius:12px;background:#FAFCF8;padding:10px 12px;margin:0 0 10px}
      .qx-op-empty{font-size:13px}
      .qx-op-h{display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-bottom:8px;font-size:13.5px}
      .qx-secs{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:12px}
      .qx-sec{background:#fff;border:1px solid var(--line);border-radius:12px;padding:10px 14px 6px}
      .qx-sh2{font-weight:700;font-size:14.5px;color:var(--forest);padding-bottom:6px;border-bottom:1px solid var(--line)}
      .qx-row{padding:8px 0;border-top:1px dashed #E6EBE3}.qx-row:first-of-type{border-top:0}
      .qx-rl{font-size:13px;font-weight:600;color:#6B7A72;margin-bottom:5px}
      .qx-fs{display:grid;grid-template-columns:repeat(auto-fill,minmax(110px,1fr));gap:6px 14px}
      .qx-f{display:flex;flex-direction:column;min-width:0}
      .qx-f span{font-size:12.5px;color:#7A877F;line-height:1.35}
      .qx-f b{font-size:16px;font-weight:600;color:#17251E;font-variant-numeric:tabular-nums;line-height:1.35;overflow-wrap:anywhere}
      .qx-f i{font-style:normal;font-weight:400;color:#8A968F;margin-left:3px;font-size:11.5px}
      .qx-f.bad b{color:#E01010}.qx-f.qc b{color:#2E7D32}
      table.qx td.qx-has{background:#fff;cursor:pointer}table.qx td.qx-has:hover{background:#E6FAFA}
      table.qx tr.qx-sel td{box-shadow:inset 0 2px 0 #2E7D32,inset 0 -2px 0 #2E7D32}`;
    document.head.appendChild(css);

    const fIn = k => el.querySelector(`[data-fk="${k}"]`);
    const focusF = (k, sel) => { const i = fIn(k); if (i){ i.focus(); if (sel) try { i.select(); } catch(e){} } };
    const fInputs = () => [...el.querySelectorAll('input[data-fk]:not(:disabled),select[data-fk]:not(:disabled)')];
    const go = (h, k) => { if (isFuture(qcDate, h)){ toast('ยังไม่ถึงเวลา กรอกไม่ได้'); return; } if (!canEdit(qcDate)) return; selH = h; qG = k && CI[k]!=null ? COLS[CI[k]].g : ''; page(el); focusF(k || (fInputs()[0] || {}).dataset?.fk, true); };
    const markDirty = () => { { const b = el.querySelector('#qcWhy'); if (b && !isPast(qcDate, selH)) b.hidden = !whyNeed(qcDate, selH).edits.length; } const n = el.querySelector('#qfDirty'), dr = getDraft(qcDate, selH), v = vals(qcDate, selH);
      if (n) n.innerHTML = COLS.some(c=>(dr[c.k] ?? '') !== (v[c.k] ?? '')) ? '<span class="qf-dirty">● มีค่าที่ยังไม่บันทึก</span>' : ''; };

    /* พิมพ์ในฟอร์ม: เก็บลง draft + ตรวจเกณฑ์ทันที (ยังไม่บันทึก) */
    el.addEventListener('input', e=>{
      if (e.target.dataset && e.target.dataset.qcrs!==undefined){ whyTx[dk(qcDate, selH)] = e.target.value; el.querySelector('#qcWhy').classList.remove('err'); return; }
      const wg = e.target.dataset && e.target.dataset.qcwhyin;
      if (wg){ const t = e.target.value.trim(); setWhy(wg, t);
        e.target.closest('.qf-skipbox').classList.toggle('need', !(t && num(t)==null));
        e.target.closest('.qf-skipbox').querySelectorAll('[data-qcwhy]').forEach(b=>b.classList.toggle('on', b.dataset.qcwhy.split('|').slice(1).join('|')===t));
        return markDirty(); }
      const i = e.target, k = i.dataset && i.dataset.fk; if (!k) return;
      const d = qcDate, h = selH, dr = getDraft(d, h); dr[k] = i.value.trim();
      const ctx = ctxOf(d, h, dr);
      COLS.forEach(c=>{ const box = el.querySelector(`[data-ff="${c.k}"]`); if (!box) return;
        box.classList.toggle('bad', !!fieldMsg(c, dr[c.k] ?? '', ctx));
        box.querySelector('.qf-sub').innerHTML = subHtml(c, dr[c.k] ?? '', ctx);
        box.querySelector('.qf-sp').textContent = specShort(c, ctx); });
      markDirty();
    });

    /* เดโม: สุ่มค่าตัวอย่างของชั่วโมงนี้ (ใส่ใน draft ยังไม่บันทึก) · กดซ้ำ = สุ่มใหม่
       ส่วนใหญ่อยู่ในเกณฑ์ · ~15% เกินเกณฑ์เล็กน้อย · ~12% ต่อจุด สุ่มเป็น "ไม่ได้ตรวจ" พร้อมเหตุผล
       ไม่ทับค่าที่ผู้ใช้พิมพ์เอง (ทับเฉพาะช่องว่าง และช่องที่มาจากการสุ่มรอบก่อน) */
    const smp = {};
    function sample(){
      const d = qcDate, h = selH, hi = HOURS.indexOf(h), r = docRow(d, h), dr = getDraft(d, h), st = S(), key = dk(d, h), mine = smp[key] = smp[key] || {};
      const own = k => !has(dr[k]) || mine[k]===dr[k];
      const R = Math.random, pick = a => a[Math.floor(R() * a.length)];
      const rnd = (a, b, dp, out) => { let lo = a, hi2 = b; if (out && R() < .15){ const w = (b - a) * .25 || .2; if (R() < .5){ lo = a - w; hi2 = a - w * .1; } else { lo = b + w * .1; hi2 = b + w; } } return (lo + R() * (hi2 - lo)).toFixed(dp); };
      /* สุ่ม "ไม่ได้ตรวจ" รายจุด (เฉพาะจุดที่ยังไม่ได้พิมพ์เอง) */
      GRPS.forEach(g=>{ const cs = numCols(g, hi, r); if (!cs.length) return;
        const was = noteOf(g, dr, hi, r), byMe = cs.every(c=>own(c.k));
        if (!byMe) return;
        if (R() < .12){ const why = pick(reasons()); cs.forEach(c=>{ dr[c.k] = why; mine[c.k] = why; }); skip[sk(d, h, g)] = true; }
        else { if (was) delete skip[sk(d, h, g)]; cs.forEach(c=>{ if (isTxt(dr[c.k])){ dr[c.k] = ''; delete mine[c.k]; } }); } });
      if (own('u300prod') && COLS.some(c=>c.k==='u300prod' && isOpen(c, hi, r))){ dr.u300prod = prodAt(d, h) || pick(['HFS','F75','MS50','IMO','GLS','MDS']); mine.u300prod = dr.u300prod; }
      const ctx = ctxOf(d, h, dr), pr = U300PH[ctx.prod] || [4.1, 4.5], de = U300DE[ctx.prod] || [10, 15];
      const ds = ctx.gls ? [num(st.glsMin), num(st.glsMax)] : [num(st.othMin), num(st.othMax)];
      const V = { t104ds:()=>rnd(ds[0], ds[1], 2, 1), t104ph:()=>rnd(5.1, 6.0, 2, 1), u300ds:()=>rnd(32.5, 36, 2), u300ph:()=>rnd(pr[0], pr[1], 2, 1),
        u300de:()=>rnd(de[0], de[1], 2, 1), u300iod:()=>'น้ำตาล', f502ds:()=>rnd(33.5, 35.5, 2), f502cd:()=>rnd(350, 480, 1), f502color:()=>rnd(40, 110, 2), f502ac:()=>rnd(.008, .04, 3),
        f504ds:()=>rnd(33.5, 37.5, 2), f504cd:()=>rnd(350, 500, 1), f504color:()=>rnd(40, 110, 2), f504ac:()=>rnd(.008, .04, 3), u700ds:()=>rnd(68, 76, 2), u700cd:()=>rnd(30, 100, 1, 1),
        u700color:()=>rnd(30, 100, 1, 1), u700ac:()=>rnd(.008, .04, 3), t1000ca:()=>rnd(.3, 2.5, 2) };
      let n = 0, sk0 = 0;
      COLS.forEach(c=>{ if (!isOpen(c, hi, r) || !V[c.k] || !own(c.k)) return; if (!c.text && isSkip(d, h, c.g, dr, hi, r)) return; dr[c.k] = V[c.k](); mine[c.k] = dr[c.k]; n++; });
      GRPS.forEach(g=>{ if (numCols(g, hi, r).length && noteOf(g, dr, hi, r)) sk0++; });
      page(el);
      const bad = el.querySelectorAll('.qf.bad').length;
      toast(`สุ่มค่าตัวอย่าง ${n} ช่อง${bad ? ` · เกินเกณฑ์ ${bad}` : ''}${sk0 ? ` · ไม่ได้ตรวจ ${sk0} จุด` : ''} · กดซ้ำเพื่อสุ่มใหม่`);
    }
    /* เหตุผลที่ไม่ได้ตรวจ: g = กลุ่ม หรือ * (ทุกกลุ่มที่ไม่ได้ตรวจ) */
    function setWhy(g, t){
      const d = qcDate, h = selH, hi = HOURS.indexOf(h), r = docRow(d, h), dr = getDraft(d, h), ok = t && num(t)==null;
      const gs = g==='*' ? GRPS.filter(x=>numCols(x, hi, r).length && isSkip(d, h, x, dr, hi, r)) : [g];
      gs.forEach(x=>{ skip[sk(d, h, x)] = true; numCols(x, hi, r).forEach(c=>{ dr[c.k] = ok ? t : ''; }); });
    }
    /* สลับ ตรวจ / ไม่ได้ตรวจ ของกลุ่ม (หรือ * ทุกกลุ่ม) */
    function setMode(g, on){
      const d = qcDate, h = selH, hi = HOURS.indexOf(h), r = docRow(d, h), dr = getDraft(d, h);
      (g==='*' ? GRPS.filter(x=>numCols(x, hi, r).length) : [g]).forEach(x=>{ const key = sk(d, h, x), cs = numCols(x, hi, r);
        if (on){ if (!isSkip(d, h, x, dr, hi, r)) return; delete skip[key]; cs.forEach(c=>{ dr[c.k] = (bak[key] || {})[c.k] ?? ''; }); delete bak[key]; }
        else { if (isSkip(d, h, x, dr, hi, r)) return; bak[key] = {}; cs.forEach(c=>{ if (has(dr[c.k])) bak[key][c.k] = dr[c.k]; dr[c.k] = ''; }); skip[key] = true; } });
    }

    /* กดบันทึกชั่วโมงนี้ */
    function saveForm(){
      const d = qcDate, h = selH;
      if (!h || isFuture(d, h)){ toast('ยังไม่ถึงเวลา กรอกไม่ได้'); return; }
      if (!canEdit(d)){ toast(isHead() ? 'แก้ได้เฉพาะใบที่รออนุมัติ' : 'หัวหน้าแผนก QC อนุมัติแล้ว แก้ไขไม่ได้'); return; }
      const hi = HOURS.indexOf(h), r = docRow(d, h), dr = getDraft(d, h), cur = vals(d, h), map = {};
      const need = GRPS.find(g=>numCols(g, hi, r).length && skip[sk(d, h, g)] && !noteOf(g, dr, hi, r));
      if (need){ toast(`${need}: เลือกเหตุผลที่ไม่ได้ตรวจก่อนบันทึก`); const b = el.querySelector(`[data-qcwhyin="${need}"]`); if (b) b.focus(); return; }
      for (const c of COLS){
        if (!isOpen(c, hi, r)) continue;
        const v = String(dr[c.k] ?? '').trim();
        if (!c.text && v!=='' && num(v)==null && v!==noteOf(c.g, dr, hi, r)){ toast(`${c.g} ${plain(c.h)}: กรอกเป็นตัวเลข`); return focusF(c.k, true); }
        if (/ph$/.test(c.k) && v!=='' && (num(v) < 0 || num(v) > 14)){ toast(`${c.g} pH ต้องอยู่ระหว่าง 0–14`); return focusF(c.k, true); }
        if (v !== String(cur[c.k] ?? '')) map[c.k] = v;
      }
      if (!Object.keys(map).length){ toast('ไม่มีค่าที่เปลี่ยน'); return; }
      const nr = [...new Set(Object.keys(map).filter(k=>!COLS[CI[k]].text && isTxt(map[k])).map(k=>map[k]))].filter(t=>!reasons().includes(t));
      if (nr.length){ store.qc.reasons = [...((store.qc.reasons) || []), ...nr]; }   // จำเหตุผลใหม่ไว้ให้เลือกครั้งต่อไป
      const commit = (why, lateWhy) => { setVals(d, h, map, why, lateWhy); delete draft[dk(d, h)]; GRPS.forEach(g=>{ delete skip[sk(d, h, g)]; delete bak[sk(d, h, g)]; }); delete smp[dk(d, h)]; page(el); };   // บันทึกแล้วอยู่ชั่วโมงเดิม (กด › ไปรอบถัดไป)
      /* แก้ค่าที่บันทึกแล้ว: บังคับใส่เหตุผลก่อนบันทึก (เก็บในประวัติการแก้ไขผล QC) */
      const edits = Object.keys(map).filter(k=>(isHead() || has(cur[k])) && String(cur[k] ?? '') !== String(map[k]));
      const whyRow = k => ({ f:`${COLS[CI[k]].g} ${plain(COLS[CI[k]].h)}`, from: has(cur[k]) ? String(cur[k]) : 'ว่าง', to: map[k]==='' ? 'ว่าง' : String(map[k]) });
      /* กรอกครั้งแรกหลังหมดชั่วโมงนั้น / แก้ค่าเดิม: ต้องใส่เหตุผลในกล่องเหลืองก่อน (เก็บในประวัติ) */
      const late = lateKeys(d, h, map), rs = String(whyTx[dk(d, h)] || '').replace(/\s+/g, ' ').trim();
      if ((late.length || edits.length) && !rs){ const b = el.querySelector('#qcWhy'); b.hidden = false; b.classList.add('err'); b.scrollIntoView({ block:'center', behavior:'smooth' }); b.querySelector('input').focus({ preventScroll:true });
        return toast(edits.length ? 'ใส่หมายเหตุการแก้ไขก่อน' : 'บันทึกย้อนหลัง: ระบุเหตุผลก่อน'); }
      const w = rs ? { cat: rs, note: '' } : null;
      reviewPop(d, h, dr, late, edits.map(whyRow), rs, () => { delete whyTx[dk(d, h)]; commit(edits.length ? w : null, late.length ? w : null); });
    }
    /* ตรวจสอบข้อมูลก่อนบันทึก (23/12): หน้าต่างเดียวกับของพนักงาน (js/operator/entry-review.js ใช้ #rvPop และสไตล์ชุดเดียวกัน) */
    function reviewPop(d, h, dr, late, edits, rs, done){
      const pen = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M4 20h4L19 9l-4-4L4 16z"/></svg>';
      const { grp, total, filled, miss, bad } = rowGrps(d, h, dr, g=>`<button class="rvedit" data-rq="${esc(g)}">${pen}แก้ไข</button>`);
      const chg = edits.length ? `<div class="grp rchg"><div class="gh">ค่าที่จะแก้ ${edits.length} ช่อง</div><table><thead><tr><th>ช่อง</th><th>ค่าเดิม</th><th></th><th>ค่าใหม่</th></tr></thead><tbody>${edits.map(x=>`<tr><td>${esc(x.f)}</td><td>${esc(x.from)}</td><td class="ar">→</td><td><b>${esc(x.to)}</b></td></tr>`).join('')}</tbody></table></div>` : '';
      const p = document.getElementById('rvPop');
      p.innerHTML = `<div class="box qrv" role="dialog" aria-modal="true" aria-labelledby="qrvT">
        <div class="hd"><h3 id="qrvT">ตรวจสอบข้อมูลก่อนบันทึก</h3><p>ชั่วโมง ${h} – ${slotEnd(h)} · วันผลิต ${fmtDate(d)}${late.length ? ` · บันทึกย้อนหลัง ล่าช้า ${lateBy(d, h, nowIso())}` : ' · ตรวจให้ถูกต้องแล้วกดยืนยัน'}</p></div>
        <div class="bd"><div class="rban ${bad ? 'bad' : miss ? 'miss' : 'ok'}"><span class="ri">${bad || miss ? '!' : '✓'}</span><div class="rt"><b>${bad ? `มีค่าเกินเกณฑ์ ${bad} ช่อง` : miss ? `ยังไม่กรอก ${miss} ช่อง` : 'ข้อมูลครบ พร้อมบันทึก'}</b><span>กรอกแล้ว ${filled}/${total} ช่อง · ยังไม่กรอก ${miss} · เกินเกณฑ์ ${bad}</span></div></div>
          ${late.length || edits.length ? `<div class="alert">${edits.length ? 'หมายเหตุการแก้ไข' : 'เหตุผลที่บันทึกย้อนหลัง'}: ${esc(rs)} · โดย ${esc(me().name)}</div>` : ''}${chg}${grp}</div>
        <div class="ft"><button class="btn big" data-rqx>‹ กลับไปแก้ไข</button><button class="btn big primary" data-rqok>ยืนยันบันทึกข้อมูล</button></div></div>`;
      const close = () => { p.classList.add('hide'); p.innerHTML = ''; p.onclick = null; document.removeEventListener('keydown', key); };
      const key = e => { if (e.key==='Escape') close(); };
      document.addEventListener('keydown', key);
      p.onclick = e => {
        if (e.target===p || e.target.closest('[data-rqx]')) return close();
        const g = e.target.closest('[data-rq]'); if (g){ qG = g.dataset.rq; close(); page(el); const f = fInputs()[0]; if (f) f.focus(); return; }
        if (e.target.closest('[data-rqok]')){ close(); done(); } };
      p.classList.remove('hide'); p.querySelector('.bd').scrollTop = 0;
      p.querySelector('[data-rqok]').focus({ preventScroll:true });
    }

    el.addEventListener('toggle', e=>{ const t = e.target; if (t.dataset && t.dataset.qthist) hOpen[t.dataset.qthist] = t.open; }, true);
    el.addEventListener('input', e=>{ if (e.target.dataset && e.target.dataset.qcnote!==undefined && canEdit(qcDate)){ const q = store.qc.note = store.qc.note || {}, v = e.target.value; if (v.trim()) q[qcDate] = v; else delete q[qcDate]; save(); } });   // หมายเหตุท้ายเอกสาร: เก็บทันทีที่พิมพ์
    el.addEventListener('change', e=>{
      if (e.target.matches && e.target.matches('select[data-fk]')) e.target.classList.toggle('ph', !e.target.value);
      const ws = e.target.closest && e.target.closest('[data-qcwhysel]');
      if (ws){ const g = ws.dataset.qcwhysel, v = ws.value; if (!v) return;
        if (v==='__other'){ wOther[g] = true; setWhy(g, ''); page(el); const i = el.querySelector(`[data-qcwhyin="${g}"]`); if (i) i.focus(); return; }
        if (g==='*') Object.keys(wOther).forEach(k=>{ wOther[k] = false; }); else wOther[g] = false;
        setWhy(g, v); return page(el); }
    });
    /* Enter = ช่องถัดไป · ช่องสุดท้าย Enter = บันทึก */
    el.addEventListener('keydown', e=>{
      const i = e.target; if (!i.dataset || !i.dataset.fk || e.key!=='Enter') return;
      e.preventDefault();
      const all = fInputs(), n = all[all.indexOf(i) + 1];
      if (n){ n.focus(); if (n.select) n.select(); return; }
      const nb = el.querySelector('.qf-next[data-qcg]'); if (nb){ nb.click(); return; }
      saveForm();
    });
    document.addEventListener('click', e=>{ const a = e.target.closest('.nav a'); if (a){ qcMode = ''; if (a.dataset.go==='qc' && store.login && !isHead()){ qcDate = curSlot().date; selH = ''; } } }, true);   // เข้าจากเมนู = หน้ากรอกของวันนี้
    /* เลือกชั่วโมง: กดนอกกล่อง / Esc = ปิด */
    const dd = open => { const x = document.getElementById('qcHrDd'); if (!x) return; x.querySelector('.hxl').hidden = !open; x.querySelector('.hxs').setAttribute('aria-expanded', open);
      if (open){ const o = x.querySelector('[aria-selected="true"]'); if (o) o.scrollIntoView({ block:'nearest' }); } };
    document.addEventListener('click', e=>{ if (!e.target.closest('#qcHrDd')) dd(false); });
    document.addEventListener('keydown', e=>{ if (e.key==='Escape' && e.target.closest && e.target.closest('#qcHrDd')){ dd(false); document.querySelector('#qcHrDd .hxs').focus(); } });
    el.addEventListener('click', e=>{
      if (e.target.closest('[data-qcedit]')){ qcMode = 'edit'; selH = ''; return setView('qc'); }
      if (e.target.closest('[data-qmchk]')) return qmChk(qcDate);
      if (isQM()){ const tr = e.target.closest('.qx-paper tr[data-qhr]'); if (tr){ if (!hasRow(qcDate, tr.dataset.qhr)) return; return qmRow(qcDate, tr.dataset.qhr, (e.target.closest('td') || {}).dataset?.qkk); } }
      if (e.target.closest('[data-qcfull]')){ qcMode = 'doc'; return setView('qc'); }
      if (e.target.closest('[data-qcdd]')) return dd(document.querySelector('#qcHrDd .hxl').hidden);
      if (e.target.closest('[data-qcnow]')){ qcDate = curSlot().date; selH = ''; qG = ''; return page(el); }
      const hr = e.target.closest('[data-qchour]'); if (hr) return go(hr.dataset.qchour);
      if (e.target.closest('[data-qcpdf]')) return isHead() ? qcPrint(qcDate) : undefined;
      if (e.target.closest('[data-qcxlsx]')) return isHead() ? qcXlsx(qcDate).catch(err=>{ console.error(err); toast('ส่งออก Excel ไม่สำเร็จ'); }) : undefined;
      if (e.target.closest('[data-qcback]')){ if (isEdit(qcDate)){ qcMode = 'doc'; return setView('qc'); } return setView(isHead() ? 'qcreview' : 'qcdocs'); }   // หน้ากรอก → เอกสารของวันนั้น → รายการ
      const sa = e.target.closest('[data-qsact]'); if (sa){ const t = sa.dataset.qsact, d = qcDate;
        if (t==='sent'){ const w = canSubmit(d); if (w){ toast(w); return; }
          return sendBox(d, gaps(d), () => page(el)); }
        return page(el); }
      const md = e.target.closest('[data-qcmode]'); if (md){ const [g, m] = md.dataset.qcmode.split('|'); setMode(g, m==='on'); page(el);
        if (m==='off'){ const b = el.querySelector(g==='*' ? '.qf-allwhy, .qf-skipbox' : `[data-qcwhyin="${g}"]`); if (b) b.closest('.qf-r, .qf-allwhy, .qf-sum')?.scrollIntoView({ block:'nearest', behavior:'smooth' }); }
        return; }
      const wy = e.target.closest('[data-qcwhy]'); if (wy){ const [g, ...t] = wy.dataset.qcwhy.split('|'); setWhy(g, t.join('|')); return page(el); }
      const sg = e.target.closest('[data-qcg]'); if (sg){ qG = sg.dataset.qcg; page(el); const f = fInputs()[0]; if (f) f.focus(); el.querySelector('.qs-top')?.scrollIntoView({ block:'nearest', behavior:'smooth' }); return; }
      if (e.target.closest('[data-qcsave]')) return saveForm();
      if (e.target.closest('[data-qcsample]')) return sample();
      if (e.target.closest('[data-qcreset]')){ delete whyTx[dk(qcDate, selH)]; delete draft[dk(qcDate, selH)]; GRPS.forEach(g=>{ delete skip[sk(qcDate, selH, g)]; delete bak[sk(qcDate, selH, g)]; }); delete smp[dk(qcDate, selH)]; return page(el); }
      const g = e.target.closest('[data-qcgo]'); if (g){ setView('docs'); return viewDoc(g.dataset.qcgo.split('|')[0]); }   // ไปกรอก pHQC ที่เอกสาร WIP1
      const row = e.target.closest('[data-qcsel]'); if (row){   /* กดช่องในตาราง → ไปชั่วโมงนั้น แล้วเด้งเข้าช่องกรอกของคอลัมน์นั้นเลย */
        const cell = e.target.closest('[data-qck]'), k = cell && cell.dataset.qck;
        go(row.dataset.qcsel, k && fIn(k) !== undefined ? k : undefined);
        const inp = (k && fIn(k)) || null, box = inp && inp.closest('.qf');
        if (inp && !inp.disabled){ inp.scrollIntoView({ block:'center', behavior:'smooth' }); setTimeout(()=>{ inp.focus({ preventScroll:true }); try { inp.select(); } catch(_){} }, 300);
          if (box){ box.classList.remove('qf-ping'); void box.offsetWidth; box.classList.add('qf-ping'); } }
        else { const fc = el.querySelector('.qf-card'); if (fc) fc.scrollIntoView({ block:'nearest', behavior:'smooth' }); } }
    });

    const rel = document.getElementById('v-qcround'); if (rel) bindRound(rel);
    const dl = document.getElementById('v-qcdocs'); if (dl) bindDocs(dl);
    /* QC: ไม่ต้องแสดงคำอธิบายเอกสาร WIP1 (F-FR-XXX) ที่หัวหน้า · เช็กทุกครั้งที่เปลี่ยนหน้า (setView เขียน #pageTitle ใหม่) */
    { const t = document.getElementById('pageTitle'), sync = () => { qhMe(); document.documentElement.classList.toggle('qx-role', !!store.login && ['qc','qh','qm'].includes(myRole().id)); document.documentElement.classList.toggle('qx-qh', !!store.login && ['qh','qm'].includes(myRole().id)); document.documentElement.classList.toggle('qx-of', !!store.login && myRole().id==='ad');
      { const a = document.querySelector('.nav a[data-go="qcreview"] span'); if (a && store.login && RT[myRole().id]) a.textContent = rt().menu; if (store.login && RT[myRole().id] && t && t.textContent.trim()==='เอกสารรอตรวจสอบ') t.textContent = rt().menu; } updRvBadge(); };
      if (t) new MutationObserver(sync).observe(t, { childList:true, characterData:true, subtree:true }); sync(); }
    { const nav = document.querySelector('.nav'), a = nav && nav.querySelector('a[data-go="qcdocs"]'), q = nav && nav.querySelector('a[data-go="qc"]'); if (a && q) nav.insertBefore(a, q); const v = nav && nav.querySelector('a[data-go="qcreview"]'); if (v && q) nav.insertBefore(v, q); const db = nav && nav.querySelector('a[data-go="qcdash"]'); if (db && v) nav.insertBefore(db, v); const sm = nav && nav.querySelector('a[data-go="qcsum"]'); if (sm && v) nav.insertBefore(sm, v); }
    const dv = document.getElementById('v-qcdash'); if (dv) bindDash(dv);
    const rv = document.getElementById('v-qcreview'); if (rv) bindRv(rv);
    try { const ad = ROLES.find(r=>r.id==='ad'); if (ad && !ad.views.includes('qc')) ad.views.push('qc'); } catch(e){}
    { const mb = document.getElementById('meBox'); if (mb){ new MutationObserver(qhMe).observe(mb, { childList:true }); qhMe(); } }   // เอกสาร QC อยู่บนสุดของเมนู QC
    seedSample();
  }

  /* ข้อมูลตัวอย่างจาก Excel (วันที่ 14/11/2026) ใส่ครั้งเดียว ไว้ดูหน้าตาฟอร์ม */
  function seedSample(){
    const s = qs();
    if (store.qc.fixMig !== 1){   // เดิมแถว 09:00/11:00 ขึ้นเองทุกวัน → ตอนนี้ QC ใส่เหตุผลเอง · ข้อมูลตัวอย่าง 14/11 ใส่ไว้เป็นเหตุผลจริงตาม Excel
      [['09:00','โรงแป้งหยุดส่ง'],['11:00','รอระดับ']].forEach(([h, t])=>{ const D = '2026-11-14'; if (!s[D]) return; const o = s[D][h] = s[D][h] || {};
        if (!['t104ds','t104ph','u300ds','u300ph','u300de'].some(k=>has(o[k]))) ['t104ds','t104ph','u300ds','u300ph','u300de'].forEach(k=>{ o[k] = t; }); });
      store.qc.fixMig = 1; save();
    } if (store.qc.seeded === 7) return;
    const K = COLS.map(c=>c.k), D = '2026-11-14'; s[D] = {}; 
    const A = (h, arr) => { const o = {}; arr.forEach((v,i)=>{ if (v!=='' && v!=null) o[K[i]] = String(v); }); if (Object.keys(o).length) s[D][h] = o; };
    const T = 'โรงแป้งหยุดส่ง', W = 'รอระดับ', C = 'Cir', O = 'Off GLS2470', G = 'GLS 2470', _ = '';   // ข้อความตาม Excel · ช่องติดกันที่ข้อความเหมือนกันรวมเป็นช่องเดียว
    /*           T104 %DS, pH | U300 %DS, pH, %DE, Iodine, ประเภท | F502 x4 | F504 x4 | U700 x4 | T1000 */
    A('09:00', [_,_,_,_,_,_,_, _,_,_,_, _,_,_,_, '32.86','67.6','17.80','0.011',G]);
    A('10:00', [_,_,_,_,_,_,_, '34.39','440.0','90.78','0.017', '34.39','476.0','107.68','0.007']);
    
    A('13:00', ['36.20','6.51','33.46','4.89','12.53',_,'HFS', _,_,_,_, _,_,_,_, '33.63','90.0','17.33','0.067']);
    A('14:00', [_,_,_,_,_,_,_, _,C,C,_, _,C,C,_]);
    A('15:00', ['36.20','5.64','34.50','4.17','12.26',_,'HFS']);
    A('17:00', ['36.50','5.50','35.07','4.18','12.73',_,'HFS', _,_,_,_, _,_,_,_, '33.53','146.3','20.00','0.006',G]);
    A('18:00', [_,_,_,_,_,_,_, _,C,C,_, _,C,C,_]);
    A('19:00', ['36.00','5.17','35.36','4.28','13.04','น้ำตาล','HFS']);
    A('21:00', ['36.40','5.61','34.88','4.35','14.11',_,'HFS', _,_,_,_, _,_,_,_, O,O,O,O]);
    A('22:00', [_,_,_,_,_,_,_, _,C,C,_, _,C,C,_]);
    A('23:00', ['36.20','5.75','35.74','4.40','13.67',_,'F75']);
    A('01:00', ['36.20','5.89','34.88','4.29','13.52',_,'F75', _,_,_,_, _,_,_,_, _,W,W,_,_]);
    A('02:00', [_,_,_,_,_,_,_, '34.30','376.0','324.62','0.075', '36.80','453.0','455.74','0.046']);
    A('03:00', ['36.00','5.87','37.83','5.28','12.00','น้ำตาล','F75']);
    A('05:00', ['35.50','5.69','34.50','4.90','13.33',_,'F75', _,_,_,_, _,_,_,_, '17.00','60.8','88.71','0.012']);
    A('06:00', [_,_,_,_,_,_,_, '37.20','283.0','256.29','0.038', '34.80','387.0','149.01','0.015']);
    A('07:00', ['35.30','5.62','34.50','4.49','13.30',_,'F75']);
    store.qc.seeded = 7; save();
  }

  /* ---------- ส่งเอกสารให้หัวหน้าแผนก QC อนุมัติ ----------
     store.qc.sub['YYYY-MM-DD'] = { st:'sent'|'final'|'returned', by, at, rvBy, rvAt, note, hist:[{t, by, at, note}] }
     sent = รออนุมัติ QC ยังแก้ได้เลย ไม่ต้องส่งใหม่ (23/12) · final = ล็อก · returned = QC แก้แล้วส่งใหม่ · recall = ใบเก่าที่เคยดึงกลับมาแก้ */
  const subs = () => { store.qc = store.qc || {}; return store.qc.sub = store.qc.sub || {}; };
  const subOf = d => subs()[d] || null;
  const isLocked = d => { const x = subOf(d); return !!x && ['approved','checked','final'].includes(x.st); };   // ส่งแล้ว (sent) QC ยังแก้ได้จนกว่าหัวหน้าแผนก QC จะอนุมัติ
  const isQH = () => myRole().id==='qh', isQM = () => myRole().id==='qm', isOF = () => myRole().id==='ad', isHead = () => isQH() || isQM() || isOF();
  /* ขั้นตอน: QC ส่ง (sent: รอหัวหน้าแผนก QC) → หัวหน้าแผนก QC เซ็นอนุมัติ (final) · ตีกลับ = กลับไป QC โดยตรง
     หัวหน้า QC / Office ไม่มีขั้นตรวจแล้ว: ดูได้ทุกใบ และแก้ค่าได้ระหว่างรออนุมัติ (ต้องเลือกเหตุผลทุกครั้ง) */
  const waitKey = () => 'sent';
  /* เอกสารเก่าที่ค้างอยู่ขั้นหัวหน้า QC / Office → ย้ายไปรอหัวหน้าแผนก QC · ใบที่ถูกตีกลับค้างกลางทาง → กลับไป QC (จำสถานะเดิมไว้ใน st0) */
  function oneStep(){ let n = 0; Object.values(subs()).forEach(x=>{ const mid = ['approved','checked'].includes(x.st); if (!mid && !(x.st==='sent' && x.back)) return;
      n++; x.st0 = x.st; const b = x.back; x.back = null;
      if (b) Object.assign(x, { st:'returned', recall:false, rvBy:b.by, rvAt:b.at, retRole:b.role, note:b.note || '' }); else x.st = 'sent'; });
    if (n) save(); }
  const headEdit = d => isHead() && !isQM() && (subOf(d) || {}).st === waitKey();
  const canEdit = d => isHead() ? headEdit(d) : !isLocked(d);
  const AT = { sent:'หัวหน้าแผนก QC' };
  const RT0 = { wait:'รออนุมัติ', done:'อนุมัติแล้ว', dn:['final'], ret:'ตีกลับให้ QC แก้ไข' };
  const RT = { qh:{ ...RT0, btn:'ดู', menu:'เอกสาร QC' }, ad:{ ...RT0, btn:'ดู', menu:'เอกสาร QC' }, qm:{ ...RT0, btn:'อนุมัติ', menu:'เอกสารรออนุมัติ' } };
  const rt = () => RT[myRole().id] || RT.qh;
  /* หัวหน้า QC / Office / หัวหน้าแผนก QC เห็นทุกใบที่ QC เคยส่ง (รวมที่ตีกลับ) */
  const seeSub = x => !!x && !!x.st;
  const seeDates = () => Object.keys(subs()).filter(d=>seeSub(subOf(d))).sort().reverse();
  const when = iso => `${dmy(iso.slice(0,10))} ${hm(iso)} น.`;
  function badCount(d){ let n = 0;
    HOURS.forEach(h=>{ const v = vals(d, h), r = docRow(d, h), ctx = { gls: r && r.target==='GLS', prod: prodAt(d, h) };
      COLS.forEach(c=>{ const x = v[c.k]; if (has(x) && !isTxt(x) && c.chk && c.chk(x, ctx)) n++; }); });
    return n; }
  /* ส่งได้เมื่อทุกรอบของวันถึงเวลาแล้วและมีผลครบ (ค่า หรือ เหตุผล) */
  function canSubmit(d){ return docStat(d).fill ? '' : 'ยังไม่มีผลตรวจ กรอกอย่างน้อย 1 รอบก่อนส่ง'; }
  /* สิ่งที่ยังไม่ครบ (ส่งได้ แต่ต้องยืนยัน) */
  function gaps(d){ const st = docStat(d), g = [];
    if (st.miss.length) g.push(`ยังขาดผล ${st.miss.length} ชั่วโมง (${st.miss.slice(0,6).join(', ')}${st.miss.length > 6 ? ' …' : ''})`);
    if (st.due < st.total) g.push(`ยังไม่ถึงเวลา ${st.total - st.due} รอบ`);
    return g; }
  function subAct(d, t, note, sig){
    const x = subs()[d] = subs()[d] || { hist:[] }, at = nowIso(), by = me().name, role = me().role;
    x.hist = x.hist || []; x.hist.push({ t: t==='returned' ? 'ret_qc' : t, by, at, note: note || '' });
    const clr = (...ks) => ks.forEach(k=>{ x[k] = ''; });
    if (t==='sent'){ delete x.retHs; x.st = 'sent'; x.by = by; x.at = at; x.partial = null; x.back = null; clr('sig','rvBy','rvAt','ofBy','ofAt','ofNote','mgBy','mgAt','mgSig','mgNote'); }
    if (t==='recall'){ x.st = 'returned'; x.recall = true; x.note = note || ''; x.rvBy = by; x.rvAt = at; x.retRole = ''; x.back = null;
      clr('sig','ofBy','ofAt','ofNote','mgBy','mgAt','mgSig','mgNote');   // แก้หลังส่ง = ต้องผ่านการตรวจใหม่ทุกขั้น
      if (!x.snap) x.snap = JSON.parse(JSON.stringify(qs()[d] || {})); }   // ค่าตอนส่งครั้งแรก
    if (t==='final'){ x.st = 'final'; x.mgBy = by; x.mgAt = at; x.mgSig = sig || ''; x.mgNote = note || ''; x.back = null; }
    if (t==='returned'){ x.st = 'returned'; x.recall = false; x.rvBy = by; x.rvAt = at; x.note = note || ''; x.retRole = role; x.back = null; clr('sig','ofBy','ofAt','mgBy','mgAt','mgSig'); }   // → กลับไป QC
    save(); updRvBadge();
  }
  const HT = { sent:'QC ส่งเอกสาร', recall:'QC ดึงกลับมาแก้', approved:'หัวหน้า QC ตรวจแล้ว · ส่ง พนักงานสำนักงาน', checked:'พนักงานสำนักงาน ตรวจรับ · ส่งหัวหน้าแผนก QC', final:'หัวหน้าแผนก QC เซ็นอนุมัติ',
    returned:'ตีกลับ', ret_qc:'ตีกลับให้ QC', ret_qh:'หัวหน้า QC ตีกลับให้ QC', ret_ad:'พนักงานสำนักงาน ตีกลับให้หัวหน้า QC', ret_qm:'หัวหน้าแผนก QC ตีกลับให้ พนักงานสำนักงาน' };
  /* ---------- เอกสารตีกลับ (แบบหน้า "ตรวจและติดตามเอกสาร"): แถบแดงตีกลับ + ปุ่มแก้ไข · ขั้นตอน 2 ขั้น · ประวัติเอกสารเป็นเส้นเวลา ---------- */
  const isRetT = t => t==='returned' || /^ret_/.test(t);
  const STEPS = [['QC บันทึก', 'returned'], ['หัวหน้าแผนก QC อนุมัติ', 'sent']];
  /* ตีกลับล่าสุดของใบนี้: ไปถึง QC (st=returned) หรือย้อนไปขั้นก่อนหน้า (x.back) · ไม่นับ QC ดึงกลับมาแก้เอง */
  function retInfo(x){
    if (!x) return null;
    if (x.st==='returned' && !(x.recall || x.note==='QC ดึงกลับมาแก้ไข')) return { to:'QC', by:x.rvBy, role:x.retRole || 'หัวหน้า', at:x.rvAt, note:x.note, hs:x.retHs };
    if (x.back && AT[x.st]) return { to:AT[x.st], by:x.back.by, role:x.back.role, at:x.back.at, note:x.back.note };
    return null; }
  const OKI = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>';
  const isRecall = x => !!x && x.st==='returned' && (x.recall || x.note==='QC ดึงกลับมาแก้ไข');
  /* แถบแดงตีกลับ (อยู่เหนือขั้นตอน) */
  function retBan(d){
    const x = subOf(d), r = retInfo(x); if (!r) return '';
    return `<div class="qt-ret"><div class="qt-rt"><b>↩ ตีกลับให้ ${esc(r.to)} · ${tlAt(r.at)}</b><small>${r.hs && r.hs.length ? `<span>แถวที่ต้องแก้:</span> ${r.hs.join(', ')} · ` : ''}<span>หมายเหตุที่ตีกลับ:</span> ${esc(r.note || '–')} <em>· โดย ${esc(r.by || '–')} (${esc(r.role || '')})</em></small></div></div>`; }
  const tlAt = at => { const t = elogTime(at); return t ? `${t.slice(6,10)}/${t.slice(3,5)}/${t.slice(0,2)}${t.slice(10)}` : '–'; };   // 2026/12/21 16:22 น.
  const hOpen = {};   // เปิด/ปิดประวัติเอกสารที่ผู้ใช้กดไว้ (แยกตามใบ)
  /* ประวัติเอกสาร (23/12): แบบเดียวกับ WIP1 ใช้ tlList() ใน js/data-officer/history.js · ส่ง / ดึงกลับ / ตีกลับ / อนุมัติ + แก้ค่า + บันทึกย้อนหลัง ใหม่สุดก่อน */
  function docEvents(d){
    const T = { sent:['k-go','ส่ง','→ หัวหน้าแผนก QC'], recall:['k-edit','ดึงกลับมาแก้',''], approved:['k-ck','ตรวจ',''], checked:['k-ck','ตรวจ',''], final:['k-ok','อนุมัติ',''],
      returned:['k-ret','ตีกลับ','→ QC'], ret_qc:['k-ret','ตีกลับ','→ QC'], ret_qh:['k-ret','ตีกลับ','→ QC'], ret_ad:['k-ret','ตีกลับ','→ หัวหน้า QC'], ret_qm:['k-ret','ตีกลับ','→ พนักงานสำนักงาน'] };
    const ev = ((subOf(d) || {}).hist || []).filter(e=>T[e.t]).map(e=>({ iso:e.at, cls:T[e.t][0], act:T[e.t][1], to:T[e.t][2], by:e.by, ro:roleByName(e.by), hs:e.hs, nl:e.t==='recall' ? 'เหตุผล' : 'หมายเหตุ', nt:e.note==='QC ดึงกลับมาแก้ไข' ? '' : e.note }));
    const g = new Map(); qcLog(d).forEach(x=>{ const k = [x.at, x.h, x.by].join('|'); if (!g.has(k)) g.set(k, { iso:x.at, cls:'k-edit', act:'แก้ไข', to:`ที่ชั่วโมง ${x.h}`, by:x.by, ro:x.role || roleByName(x.by), hs:[x.h], nl:'เหตุผลที่แก้', nt:[x.cat, x.note].filter(Boolean).join(' · ') || x.why || '', ch:[] }); g.get(k).ch.push({ f:x.f, k:x.k, v:[x.from, x.to] }); });
    const lt = ((store.qc.late || {})[d] || []).map(x=>({ iso:x.at, cls:'k-late', act:'บันทึกย้อนหลัง', to:`ที่ชั่วโมง ${x.h}`, by:x.by, ro:x.role || roleByName(x.by), hs:[x.h], nl:'เหตุผล', nt:x.why }));
    return [...ev, ...g.values(), ...lt].map((x, i)=>({ ...x, i, at:tlAt(x.iso), t:new Date(x.iso).getTime() || 0 })).sort((a, b)=>b.t - a.t || b.i - a.i);
  }
  function docTrack(d){
    const x = subOf(d) || {}, fin = x.st==='final', cur = fin ? STEPS.length : Math.max(0, STEPS.findIndex(s=>s[1]===x.st)), ev = docEvents(d);
    const steps = STEPS.map((s, i)=>{ const ok = i < cur; return `${i ? `<s class="${ok ? 'd' : ''}"></s>` : ''}<span class="tl-s ${ok ? 'd' : i===cur ? 'c' : ''}"><i>${ok ? '✓' : i + 1}</i><span><b>${s[0]}</b>${i===cur ? '<small>ขั้นปัจจุบัน</small>' : ''}</span></span>`; }).join('');
    return `<div class="dtl"><div class="tl-st">${steps}</div>
        ${ev.length ? `<details class="tl-ls" data-qthist="${d}" ${hOpen[d] ? 'open' : ''}><summary>ประวัติเอกสาร (${ev.length})</summary>${tlList(ev)}</details>` : ''}</div>`;
  }
  /* ---------- บัญชี/ลายเซ็นของหัวหน้า QC: ใช้ระบบ "บัญชีของฉัน" ของ head.js (store.hvAcct[userId]) ----------
     ไม่แก้ head.js: ใส่ปุ่ม data-hvacct / data-hvout ในกล่องผู้ใช้ แล้ว head.js เปิดหน้าบัญชี/เปลี่ยนลายเซ็น (รหัสผ่าน + PIN → อัปโหลดรูป) ให้เอง */
  const ACC = () => ((store.hvAcct || {})[store.user]) || {};
  async function hsh(x){ const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('hv|'+x)); return [...new Uint8Array(b)].map(v=>v.toString(16).padStart(2,'0')).join(''); }
  const pinOk = async x => { const a = ACC(); return a.pin ? (await hsh(x))===a.pin : x===(typeof DEMO_PIN!=='undefined' ? DEMO_PIN : '1234'); };
  const hvPop = () => document.getElementById('hvPop');
  const popOpen = html => { const p = hvPop(); if (!p) return null; p.innerHTML = `<div class="box" role="dialog" aria-modal="true">${html}</div>`; p.classList.remove('hide'); return p; };
  const popClose = () => { const p = hvPop(); if (p){ p.classList.add('hide'); p.innerHTML = ''; } };
  function qhMe(){
    const b = document.getElementById('meBox'); if (!b || !store.login || !isQM() || b.querySelector('.hv-mi')) return;   // ลงทะเบียนลายเซ็น: เฉพาะหัวหน้าแผนก QC (เซ็นคนเดียว)
    const sv = b.querySelector(':scope > svg'); if (sv) sv.remove();
    const sm = b.querySelector('small'); if (sm) sm.textContent = me().role;
    const I = p => `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
    b.insertAdjacentHTML('beforeend', `<span class="hv-mi" data-hvacct title="บัญชีของฉัน" role="button" aria-label="บัญชีของฉัน">${I('<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="11" r="2"/><path d="M6 16c.6-1.4 1.7-2 3-2s2.4.6 3 2M14 10h4M14 13h3"/>')}</span><span class="hv-mi" data-hvout title="ออกจากระบบ" role="button" aria-label="ออกจากระบบ">${I('<path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3"/><path d="M10 17l5-5-5-5M15 12H4"/>')}</span>`);
  }
  /* ค่าของ 1 ชั่วโมง แยกตามจุดตรวจ (ใช้ทั้งหน้าต่างก่อนบันทึกของ QC และหน้าต่างแถวของหัวหน้าแผนก QC) */
  function rowGrps(d, h, dr, btn){
    const hi = HOURS.indexOf(h), r = docRow(d, h), ctx = ctxOf(d, h, dr), bads = [];
    let total = 0, filled = 0, miss = 0, bad = 0, no = 0;
    const grp = GRPS.map(g=>{ const cs = COLS.filter(c=>c.g===g && isOpen(c, hi, r)); if (!cs.length) return '';
      const nt = noteOf(g, dr, hi, r); let gm = 0, gb = 0;
      const cell = c => { const v = dr[c.k] ?? '', w = has(v) ? fieldMsg(c, v, ctx) : ''; total++; if (has(v)) filled++; if (w){ bad++; gb++; bads.push(`${c.g} ${plain(c.h)}`); } else if (!has(v)){ miss++; gm++; }
        return `<div class="rc ${w ? 'bad' : has(v) ? '' : 'miss'}" data-rk="${c.k}"><span class="rl2">${plain(c.h)}</span><div class="rv"><b>${has(v) ? esc(v) : 'ยังไม่กรอก'}</b></div>${w ? `<em>⚠ ${esc(w)}</em>` : ''}</div>`; };
      const rr = (t, b) => b ? `<div class="rr"><div class="rh">${t}</div><div class="rcs">${b}</div></div>` : '';
      const nc = cs.filter(c=>!c.text), body = rr('ค่าที่ตรวจ', nt ? `<div class="rc full"><span class="rl2">ไม่ได้ตรวจเพราะ</span><div class="rv"><b>${esc(nt)}</b></div></div>` : nc.map(cell).join('')) + rr('ผลิตภัณฑ์', cs.filter(c=>c.text).map(cell).join(''));
      const tag = gb ? `<span class="tg bad">เกินเกณฑ์ ${gb}</span>` : gm ? `<span class="tg miss">ยังไม่กรอก ${gm}</span>` : `<span class="tg ok">✓ ${nt ? 'ไม่ได้ตรวจ' : 'ครบ'}</span>`;
      return `<div class="grp"><div class="gh"><span class="no">${++no}</span>${esc(g)}${tag}${btn ? btn(g) : ''}</div><div class="rvb">${body}</div></div>`; }).join('');
    return { grp, total, filled, miss, bad, bads };
  }
  /* ---------- หัวหน้าแผนก QC (23/12): แบบเดียวกับหัวหน้าแผนกโรงน้ำเชื่อมใน head.js (rowPop / chkOpen / retPop / signOk) ---------- */
  const hasRow = (d, h) => COLS.some(c=>has(sheetRow(d, h)[c.k]));
  /* กดแถวในตาราง = ดูค่าของชั่วโมงนั้น (ดูอย่างเดียว) · k = ช่องที่กด */
  function qmRow(d, h, k){
    const v = vals(d, h), s0 = sheetRow(d, h), x = subOf(d) || {}, q = rowGrps(d, h, v), p = document.getElementById('rvPop');
    const by = [...new Set(Object.values(s0._fb || {}).map(o=>o && o.by).filter(Boolean))].join(', ') || s0._by || '–';
    const nt = [...((store.qc.late || {})[d] || []).filter(o=>o.h===h && o.why).map(o=>['บันทึกย้อนหลัง', o.why]), ...qcLog(d).filter(o=>o.h===h && (o.cat || o.note || o.why)).map(o=>['การแก้ไข', [o.cat, o.note].filter(Boolean).join(' · ') || o.why])];
    const nk = [...new Set(nt.map(o=>o[0]))];
    p.innerHTML = `<div class="box qrv" role="dialog" aria-modal="true" aria-labelledby="qrvT">
      <div class="hd"><h3 id="qrvT">แถว ${h} – ${slotEnd(h)}</h3><p>วันผลิต ${fmtDate(d)} · ผู้บันทึก ${esc(by)}${x.st==='final' ? ` · ตรวจแล้วโดย ${esc(x.mgBy)} ${tlAt(x.mgAt)}` : ''}</p></div>
      <div class="bd"><div class="rban ${q.bad ? 'bad' : q.miss ? 'miss' : 'ok'}"><span class="ri">${q.bad || q.miss ? '!' : '✓'}</span><div class="rt"><b>${q.bad ? `มีค่าเกินเกณฑ์ ${q.bad} ช่อง: ${esc(q.bads.join(', '))}` : q.miss ? `ยังไม่กรอก ${q.miss} ช่อง` : 'ข้อมูลครบ ไม่มีค่าเกินเกณฑ์'}</b><span>กรอกแล้ว ${q.filled}/${q.total} ช่อง · ยังไม่กรอก ${q.miss} · เกินเกณฑ์ ${q.bad}</span></div></div>${q.grp}
        ${nk.length ? `<div class="grp"><div class="gh">หมายเหตุ</div><div class="rvb">${nk.map(n=>`<div class="rr"><div class="rh">${n}</div><div class="qrn">${[...new Set(nt.filter(o=>o[0]===n).map(o=>o[1]))].map(t=>`<div>${esc(t)}</div>`).join('')}</div></div>`).join('')}</div></div>` : ''}</div>
      <div class="ft"><button class="btn big" data-rqx>ปิด</button></div></div>`;
    const close = () => { p.classList.add('hide'); p.innerHTML = ''; p.onclick = null; document.removeEventListener('keydown', key); }, key = e => { if (e.key==='Escape') close(); };
    document.addEventListener('keydown', key); p.onclick = e => { if (e.target===p || e.target.closest('[data-rqx]')) close(); };
    p.classList.remove('hide'); p.querySelector('[data-rqx]').focus({ preventScroll:true });
    const c = k && p.querySelector(`[data-rk="${k}"]`); if (c){ c.scrollIntoView({ block:'center' }); c.classList.add('jump'); }
  }
  /* สิ่งที่ระบบตรวจเจอในใบ */
  function qmCheck(d){ const bad = [], miss = [], none = [], st = docStat(d), saved = HOURS.filter(h=>hasRow(d, h));
    st.miss.filter(h=>!hasRow(d, h)).forEach(h=>none.push(h));
    saved.forEach(h=>{ const hi = HOURS.indexOf(h), r = docRow(d, h), v = vals(d, h), ctx = ctxOf(d, h, v);
      COLS.forEach(c=>{ if (!isOpen(c, hi, r)) return; const x = v[c.k], f = `${c.g} ${plain(c.h)}`;
        if (!has(x)) miss.push({ h, k:c.k, f, w:'ยังไม่กรอก' }); else if (!isTxt(x) || c.text){ const w = fieldMsg(c, x, ctx); if (w) bad.push({ h, k:c.k, f, w }); } }); });
    return { saved, bad, miss, none, ok: !bad.length && !miss.length && !none.length }; }
  const EYE = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
  function qmChk(d){
    const c = qmCheck(d), go = a => `<button type="button" class="qgo" data-qcgo="${a}">${EYE}ดูทั้งหมด</button>`;
    const grp = (t, cls, L) => { if (!L.length) return ''; const m = new Map(); L.forEach(x=>{ const k = x.k + '|' + x.w; if (!m.has(k)) m.set(k, { ...x, hs:[] }); m.get(k).hs.push(x.h); });
      return `<div class="qcg ${cls}"><div class="qch">${t} <b>${L.length}</b>${go(L.map(x=>x.h + '|' + x.k).join(';'))}</div>${[...m.values()].sort((a, b)=>b.hs.length - a.hs.length).map(x=>`<div class="qgi"><div class="qgt"><b>${esc(x.f)}</b><span>${esc(x.w)}</span><div class="qga"><em>${x.hs.length} ชม.</em></div></div><div class="qgh">${x.hs.map(h=>`<i data-qcgo="${h}|${x.k}" title="ดูในเอกสาร">${h}</i>`).join('')}</div></div>`).join('')}</div>`; };
    const nn = c.none.length ? `<div class="qcg none"><div class="qch">รอบที่ยังไม่บันทึก <b>${c.none.length}</b>${go(c.none.map(h=>h + '|').join(';'))}</div><div class="qgi"><div class="qgt"><span>ยังไม่มีข้อมูล</span><div class="qga"><em>${c.none.length} ชม.</em></div></div><div class="qgh">${c.none.map(h=>`<i data-qcgo="${h}|" title="ดูในเอกสาร">${h}</i>`).join('')}</div></div></div>` : '';
    const ed = new Map(); qcLog(d).forEach(x=>{ const k = [x.at, x.h, x.by].join('|'); if (!ed.has(k)) ed.set(k, { h:x.h, at:x.at, by:x.by, t:'edit', f:[], k:[], why:[x.cat, x.note].filter(Boolean).join(' · ') || x.why }); const o = ed.get(k); o.f.push(x.f); o.k.push(x.k); });
    const E = [...ed.values(), ...((store.qc.late || {})[d] || []).map(x=>({ h:x.h, at:x.at, by:x.by, t:'late', f:x.vals.map(v=>v.f), k:x.vals.map(v=>v.k), why:x.why }))].sort((a, b)=>HOURS.indexOf(a.h) - HOURS.indexOf(b.h) || String(a.at).localeCompare(String(b.at)));
    const pr = x => x.k.map(k=>x.h + '|' + k).join(';'), mu = '<span class="mu">–</span>';
    const eh = E.length ? `<div class="qcg edit"><div class="qch">ประวัติการแก้ไข <b>${E.length}</b>${go(E.map(pr).join(';'))}</div>
      <table class="qedt"><thead><tr><th>ชั่วโมง</th><th>ประเภท</th><th>ผู้แก้</th><th>ช่องที่แก้</th><th>หมายเหตุ</th><th>วันที่</th><th class="t">เวลา</th></tr></thead><tbody>
      ${E.map(x=>{ const t = tlAt(x.at); return `<tr data-qcgo="${pr(x)}" title="กดเพื่อดูในเอกสาร"><td class="h">${x.h}</td><td><span class="qet ${x.t}">${x.t==='edit' ? 'แก้ไข' : 'ย้อนหลัง'}</span></td><td>${esc(x.by || '–')}</td><td>${esc([...new Set(x.f)].join(', ')) || mu}</td><td>${esc(x.why || '') || mu}</td><td class="d">${t.slice(0, 10)}</td><td class="t">${t.slice(11)}</td></tr>`; }).join('')}</tbody></table></div>` : '';
    qcPop(`<div class="hd"><button type="button" class="qcexp" data-qcexp title="ขยายหน้าต่าง">⤢ ขยาย</button><h3>ผลการตรวจสอบเอกสาร ${fmtDate(d)}</h3><span class="muted">ระบบตรวจ ${c.saved.length} ชั่วโมงที่บันทึก · ค่าเกินเกณฑ์ · ช่องที่ยังว่าง</span></div>
      <div class="bd"><div class="qcv ${c.ok ? 'ok' : 'bare'}">${c.ok ? `<span>✓</span><div><b>ปกติ · ไม่พบสิ่งผิดปกติ</b><small>ค่าทุกชั่วโมงอยู่ในเกณฑ์และกรอกครบ</small></div>` : ''}${!c.ok || E.length ? `<button type="button" class="qcall" data-qcall title="ตีกรอบทุกจุดที่ระบบตรวจเจอในเอกสาร แยกสีตามหมวด">${EYE}แสดงทั้งหมดในเอกสาร</button>` : ''}</div>
        ${grp('ค่าเกินเกณฑ์', 'bad', c.bad)}${grp('ช่องที่ยังไม่กรอก', 'miss', c.miss)}${nn}${eh}</div>
      <div class="ft"><button class="btn" data-qcx>ปิด</button><button class="btn" data-qmret="${d}">ตีกลับเอกสาร</button><button class="btn primary" data-qmok="${d}">✓ ตรวจสอบสำเร็จ · บันทึก</button></div>`);
    const p = document.getElementById('qcPop'); p.classList.add('dock', 'hv-chk'); document.body.classList.add('qcdock');
  }
  /* ตีกลับ: เลือกแถว + เหตุผล */
  function qmRet(d){
    const c = qmCheck(d), n = h => c.bad.filter(x=>x.h===h).length, m = h => c.miss.filter(x=>x.h===h).length, L = HOURS.filter(h=>c.saved.includes(h) || c.none.includes(h)), sel = new Set(L.filter(h=>n(h) || m(h)));
    const p = popOpen(`<div class="hd"><small>${DOC.code} · วันผลิต ${fmtDate(d)}</small><h3>ตีกลับให้ QC</h3><p>ส่งกลับไปยัง QC เพื่อแก้ไข พร้อมเหตุผลและแถวที่เลือก</p><button class="xb" data-hclose aria-label="ปิด">✕</button></div>
      <div class="bd"><div class="muted" data-rn></div><div class="hv-pick">${L.map(h=>`<label class="${sel.has(h) ? 'on' : ''}"><input type="checkbox" value="${h}" ${sel.has(h) ? 'checked' : ''}><div><b>แถว ${h}${n(h) ? ` <span class="chip danger">เกินเกณฑ์ ${n(h)}</span>` : ''}</b><small>${c.none.includes(h) ? 'ยังไม่บันทึก' : `ผู้บันทึก ${esc(sheetRow(d, h)._by || '–')}${m(h) ? ` · ยังไม่กรอก ${m(h)} ช่อง` : ''}`}</small></div></label>`).join('')}</div>
        <div style="margin-top:14px;font-weight:600">เหตุผลที่ตีกลับ <span style="color:var(--danger)">*</span></div><textarea id="qmRetR" rows="3" maxlength="1000" aria-label="เหตุผลที่ตีกลับ" placeholder="เช่น ค่า pH ต่ำกว่าเกณฑ์ ให้ตรวจซ้ำ"></textarea></div>
      <div class="ft"><button class="btn" data-hclose>กลับ</button><div class="grow"></div><button class="btn hv-ret" data-qmretok></button></div>`);
    if (!p) return; const ok = p.querySelector('[data-qmretok]'), upd = () => { p.querySelector('[data-rn]').textContent = `เลือก ${sel.size} แถว`; ok.textContent = `« ตีกลับ ${sel.size} แถว`; ok.disabled = !sel.size; }; upd();
    p.querySelectorAll('.hv-pick input').forEach(i=>i.onchange = () => { sel[i.checked ? 'add' : 'delete'](i.value); i.closest('label').classList.toggle('on', i.checked); upd(); });
    ok.onclick = () => { const t = p.querySelector('#qmRetR'), w = t.value.trim(); if (!w){ toast('กรุณาใส่เหตุผลที่ตีกลับ'); return t.focus(); }
      if ((subOf(d) || {}).st!=='sent'){ popClose(); return toast('เอกสารนี้ไม่ได้อยู่ขั้นรออนุมัติแล้ว'); }
      const hs = HOURS.filter(h=>sel.has(h)); subAct(d, 'returned', w); const x = subOf(d); x.retHs = hs; x.hist[x.hist.length - 1].hs = hs; save(); popClose(); toast(`ตีกลับ ${hs.length} แถวแล้ว`); setView('qcreview'); };
  }
  function qmBind(){
    document.addEventListener('click', e=>{ const t = e.target; if (!t.closest || !isQM()) return;
      const o = t.closest('[data-qmok]'); if (o){ const d = o.dataset.qmok; qcPopClose(); if ((subOf(d) || {}).st!=='sent') return toast('เอกสารนี้ไม่ได้อยู่ขั้นรออนุมัติแล้ว');
        if (!ACC().sig) return void popOpen(`<div class="hd"><h3>ยังไม่มีลายเซ็น</h3><p>ต้องตั้งลายเซ็นก่อน เพราะใบนี้ต้องมีลายเซ็นในช่องผู้ตรวจสอบ</p><button class="xb" data-hclose aria-label="ปิด">✕</button></div>
          <div class="ft hv-ft2"><button class="btn" data-hclose>ไว้ทีหลัง</button><button class="btn hv-ok" data-hvsig>ตั้งลายเซ็น</button></div>`);
        subAct(d, 'final', '', ACC().sig); toast('ตรวจแล้ว · ใบนี้จบ'); return setView('qcreview'); }
      const r = t.closest('[data-qmret]'); if (r){ qcPopClose(); return qmRet(r.dataset.qmret); } });
    /* "ดูในเอกสาร" ของไฟล์หลักหาแถวใน #docDetail · ใบ QC อยู่ที่ #v-qc */
    const o = window.qcGoCells; window.qcGoCells = function(pairs, cat, src){
      const pp = document.querySelector('#v-qc:not(.hide) .qx-paper'); if (!pp || !isQM()) return o.apply(this, arguments);
      qcClearFocus(); const p = document.getElementById('qcPop'); if (p){ p.classList.add('dock'); document.body.classList.add('qcdock'); }
      document.querySelectorAll('#qcPop .on').forEach(x=>x.classList.remove('on')); if (src) src.classList.add('on');
      const cells = []; pairs.forEach(([h, k, pc])=>{ const c0 = pc || cat, tr = pp.querySelector(`tr[data-qhr="${h}"]`); if (!tr) return; const td = k ? tr.querySelector(`td[data-qkk="${k}"]`) : null;
        if (k && !td && pairs.some(([h2, k2])=>h2===h && k2 && tr.querySelector(`td[data-qkk="${k2}"]`))) return;   /* ช่องนี้ไม่มีในแถว (ไม่ใช่รอบตรวจ) แต่ช่องอื่นมี → ไม่ตีกรอบทั้งแถว */
        (td ? [td] : [...tr.children]).forEach(c=>{ cells.push(c); if (!/\bqf-/.test(c.className)) c.classList.add('qfocus', 'qf-' + (c0==='none' ? 'nos' : c0 || 'bad')); }); });
      if (!cells.length) return toast('ไม่พบช่องนี้ในเอกสาร');
      cells[0].classList.add('qfirst'); setTimeout(()=>cells[0].scrollIntoView({ block:'center', inline:'center', behavior:'smooth' }), 60); };
  }
  /* ยืนยันก่อนส่ง: ชื่อผู้วิเคราะห์ที่ระบบลงให้ + ชั่วโมงที่บันทึก · g = สิ่งที่ยังขาด (ว่าง = ครบ) */
  function sendBox(d, g, done){
    const m = document.createElement('div'), rw = signRows(d), ppl = [...new Set(rw.map(x=>x.by))].map(by=>[by, rw.filter(x=>x.by===by)]); m.className = 'qsg-bg';
    m.innerHTML = `<div class="qsg"><h3>${g.length ? 'ส่งเอกสารที่ยังไม่ครบ?' : 'ส่งเอกสารให้หัวหน้าแผนก QC?'}</h3>
      <p class="qsg-doc"><b class="mono">${DOC.code}</b> · วันที่ ${dmy(d)}</p>
      <div class="qsg-an"><b>ระบบจะเซ็นชื่อตามบัญชีผู้ใช้</b>${ppl.length ? ppl.map(([by, L])=>`<div class="qsg-p"><div><b>${esc(by)}</b>${by===me().name ? ' <small>(คุณ)</small>' : ''}</div><div>${L.map(x=>`<div>ผู้วิเคราะห์กะ ${x.n}${x.hs.length ? `<small>บันทึก ${x.hs.length} ชั่วโมง: ${x.hs.join(', ')}</small>` : ''}</div>`).join('')}</div></div>`).join('') : '<div class="qsg-p"><small>ยังไม่มีชื่อผู้วิเคราะห์</small></div>'}</div>
      ${g.length ? `<ul class="qsg-gap">${g.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>` : ''}
      <p class="qsg-doc">${g.length ? 'หัวหน้าแผนก QC จะเห็นว่าเอกสารนี้ส่งแบบยังไม่ครบ · ' : ''}ระหว่างรออนุมัติยังแก้ไขได้ (ใส่เหตุผล)</p>
      <textarea id="qsgWhy" rows="2" placeholder="หมายเหตุถึงหัวหน้าแผนก QC (ไม่บังคับ) เช่น ส่งตรวจกะเช้าก่อน"></textarea>
      <div class="qsg-f"><button class="btn" data-sg="x">ยกเลิก</button><button class="btn primary" data-sg="ok">ส่งให้หัวหน้าแผนก QC →</button></div></div>`;
    document.body.appendChild(m);
    m.addEventListener('click', e=>{ const b = e.target.closest('[data-sg]'); if (!b){ if (e.target===m) m.remove(); return; }
      if (b.dataset.sg==='x') return m.remove();
      const n = m.querySelector('#qsgWhy').value.trim();
      subAct(d, 'sent', [g.length ? 'ส่งแบบยังไม่ครบ: ' + g.join(' · ') : '', n].filter(Boolean).join(' — ')); if (g.length) subs()[d].partial = g; save();
      m.remove(); toast('ส่งเอกสารให้หัวหน้าแผนก QC แล้ว'); done(); });
  }
  /* ท้ายฟอร์มตามแบบจริง (23/12): หมายเหตุ · ผู้วิเคราะห์กะ 1–3 · ผู้ตรวจสอบ · ว/ด/ป */
  /* ผู้วิเคราะห์กะ (27/12): ระบบลงชื่อให้เองจากคนที่ล็อกอินและบันทึกผล ไม่มีปุ่มเซ็นชื่อ
     กะที่ลงชื่อ = กะตามเวลาที่กดบันทึก (คนกะ 1 บันทึกหลัง 16:00 → ชื่อขึ้นช่องกะ 2) · บันทึกหลังจบวันผลิตนั้นแล้ว = กะของแถวที่กรอก
     หนึ่งกะลงได้หลายคน ไม่ซ้ำ (แบบเดียวกับระบบโรงแป้ง) · store.qc.sign = ชื่อที่เคยกดเซ็นไว้ก่อน 27/12 ยังแสดงอยู่ */
  const isAn = o => o && o.by && (o.r ? o.r==='qc' : /^QC/.test(o.role || roleByName(o.by) || ''));
  const signSh = (d, h, at) => { const t = new Date(at); return shiftOf(!isNaN(t) && prodDateOf(t)===d ? slotOf(t) : h); };
  function signsOf(d, sh){ const L = [], o = (((store.qc || {}).sign || {})[d] || {})[sh.id]; if (o && o.by) L.push(o);
    Object.entries(qs()[d] || {}).forEach(([h, s])=>{ if (!HOURS.includes(h) || !s) return; const fb = s._fb || {};
      Object.keys(s).filter(k=>k[0]!=='_' && has(s[k])).forEach(k=>{ const x = fb[k] || (s._by ? { by:s._by, at:s._at } : null); if (isAn(x) && (signSh(d, h, x.at) || {}).id===sh.id) L.push({ by:x.by, at:x.at, h }); }); });
    return L.sort((a, b)=>String(a.at || '').localeCompare(String(b.at || ''))); }
  const signName = (d, sh) => [...new Set(signsOf(d, sh).map(x=>x.by))].join(', ');
  /* ป๊อปอัปก่อนส่ง (27/12): ใครลงชื่อกะไหน และบันทึกชั่วโมงไหนไปแล้ว */
  const signRows = d => SHIFTS.flatMap((sh, k)=>{ const m = new Map(); signsOf(d, sh).forEach(x=>{ if (!m.has(x.by)) m.set(x.by, new Set()); if (x.h) m.get(x.by).add(x.h); });
    return [...m].map(([by, hs])=>({ n:k + 1, by, hs:HOURS.filter(h=>hs.has(h)) })); });
  const noteOfDay = d => ((store.qc || {}).note || {})[d] || '';
  function signFoot(d, edit){
    const x = subOf(d) || {}, fin = x.st==='final';
    const f = (t, v, c) => `<div class="qp-fl ${c || ''}"><span>${t}</span><i>${v || ''}</i></div>`;
    return `<div class="qp-ft">${f('<b>หมายเหตุ :</b>', edit && !isHead() ? `<input data-qcnote maxlength="200" autocomplete="off" aria-label="หมายเหตุท้ายเอกสาร" placeholder="พิมพ์หมายเหตุ (ถ้ามี)" value="${esc(noteOfDay(d))}">` : esc(noteOfDay(d)), 'nt')}
      ${SHIFTS.map((sh, k)=>f(`ผู้วิเคราะห์กะ ${k + 1}`, esc(signName(d, sh)), 'an')).join('')}
      ${f('ผู้ตรวจสอบ', !fin ? '' : x.mgSig ? `<img src="${x.mgSig}" alt="ลายเซ็น ${esc(x.mgBy)}" title="${esc(x.mgBy)}">` : esc(x.mgBy), 'an')}${f('ว/ด/ป', fin && x.mgAt ? dmy(x.mgAt.slice(0,10)) : '')}</div>`;
  }
  /* แถบสถานะเอกสาร (บนหน้าผลตรวจ QC) */
  function headBar(d){   /* เฉพาะหัวหน้า · ของ QC ปุ่มส่ง/แก้ไขอยู่หัวเอกสาร (docBtns) */
    if (!isHead()) return '';
    const x = subOf(d), st = x && x.st;
    const retH = () => `<div class="qs qs-warn"><div class="qs-h"><span class="qs-ic">↩</span><div><b>ตีกลับให้ QC แล้ว · รอ QC แก้ไขและส่งใหม่</b><small>${esc(x.retRole || '')} ${esc(x.rvBy)} · ${when(x.rvAt)}${x.note ? ' · “'+esc(x.note)+'”' : ''}</small></div></div></div>`;
    if (st==='sent' || st==='final') return '';   /* อนุมัติครบแล้ว: ไม่ต้องมีกล่องสถานะ (ดูลายเซ็นท้ายเอกสาร) */
    if (st==='returned') return retInfo(x) ? '' : retH();
    return '';
  }
  /* ป้ายจำนวนรอตรวจ บนเมนูของหัวหน้า QC */
  function updRvBadge(){ const a = document.querySelector('.nav a[data-go="qcreview"]'); if (!a) return;
    let b = a.querySelector('.qcnb'); if (!b){ b = document.createElement('b'); b.className = 'qcnb'; a.appendChild(b); }
    const n = store.login && isQM() ? Object.values(subs()).filter(x=>x.st===waitKey()).length : 0; b.textContent = n; b.classList.toggle('hide', !n); }

  /* ---------- แดชบอร์ด QC (หัวหน้า QC) ---------- */
  let qdRange = 7;   // 7 | 30 | 0 (ทั้งหมด)
  function dashData(){
    const today = curSlot().date, ds = dates().filter(d=>d <= today && seeSub(subOf(d))).filter(d=>!qdRange || (new Date(today) - new Date(d)) / 864e5 < qdRange).sort();
    const per = [], badBy = {}, why = {}; let due = 0, fill = 0, nv = 0, nb = 0, nskip = 0;
    ds.forEach(d=>{ const st = docStat(d); due += st.due; fill += st.fill; let b = 0;
      const R0 = roundsOf(d);
      HOURS.forEach((h, hi)=>{ const v = vals(d, h), r = docRow(d, h), ctx = { gls: r && r.target==='GLS', prod: prodAt(d, h) };
        COLS.forEach(c=>{ const x = v[c.k]; if (!has(x) || c.text) return;
          if (isTxt(x)) return; nv++;
          if (c.chk && c.chk(x, ctx)){ nb++; b++; const k = c.g + ' ' + plain(c.h); const o = badBy[k] = badBy[k] || { n:0, tot:0, last:'' }; o.n++; if (!o.last || d + h > o.last) o.last = d + ' ' + h; } });
        GRPS.forEach(g=>{ if (!R0[g].includes(hi)) return; const t = noteOf(g, v, hi, r); if (t){ nskip++; why[t] = (why[t] || 0) + 1; } }); });
      COLS.forEach(c=>{ if (c.text || !c.chk) return; const k = c.g + ' ' + plain(c.h); const o = badBy[k] = badBy[k] || { n:0, tot:0, last:'' };
        HOURS.forEach(h=>{ const x = vals(d, h)[c.k]; if (has(x) && !isTxt(x)) o.tot++; }); });
      per.push({ d, due: st.due, fill: st.fill, miss: st.miss.length, bad: b, sub: subOf(d) }); });
    const sb = Object.values(subs()).filter(seeSub);
    return { ds, per, badBy, why, due, fill, nv, nb, nskip,
      sent: sb.filter(x=>x.st===waitKey()).length, ok: sb.filter(x=>rt().dn.includes(x.st)).length, fin: sb.filter(x=>x.st==='final').length, ret: sb.filter(x=>x.st==='returned').length,
      notSent: ds.filter(d=>!subOf(d) && docStat(d).fill).length };
  }
  /* แดชบอร์ด QC (ออกแบบใหม่): หัว + 3 การ์ด (รอคุณ · ไม่ผ่าน Spec. + กราฟรายวัน · ความครบถ้วน วงแหวน) · งานที่รอคุณ · จุดที่ไม่ผ่านบ่อย */
  function dashPage(rel){
    const D = dashData(), pct = (a, b) => b ? Math.round(a * 100 / b) : 0, W = waitKey();
    const ic = p => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
    const fp = pct(D.fill, D.due), bp = pct(D.nb, D.nv);
    const bad = Object.entries(D.badBy).filter(([, o])=>o.n).sort((a, b)=>b[1].n - a[1].n);
    const wait = seeDates().filter(d=>subOf(d).st===W);
    const badDays = D.per.filter(x=>x.bad).sort((a, b)=>b.bad - a.bad).slice(0, 4);
    const sp = D.per.slice(-14), mx = Math.max(1, ...sp.map(x=>x.bad));
    const R = 30, C = 2 * Math.PI * R, ringCol = fp >= 90 ? '#3E9B4F' : '#E39A1E';
    const nm = (me().name || '').split(' ')[0], rng = qdRange ? `${qdRange} วันล่าสุด` : 'ทั้งหมด';
    const th = dd => { const [y, m, dy] = dd.split('-'); return { d: +dy, m: ['ม.ค.','ก.พ.','มี.ค.','เม.ย.','พ.ค.','มิ.ย.','ก.ค.','ส.ค.','ก.ย.','ต.ค.','พ.ย.','ธ.ค.'][+m - 1], y }; };
    rel.innerHTML = `<div class="qz">
      <div class="qz-top"><div><small>${esc(me().role)} · ${DOC.code}</small><h2>สวัสดี${nm ? ' คุณ' + esc(nm) : ''}</h2>
        <p>${wait.length ? `มีเอกสาร <b>${wait.length} ใบ</b> ${esc(rt().wait)}` : 'ไม่มีเอกสารค้างที่ขั้นของคุณ'}</p></div><div class="grow"></div>
        <div class="qz-seg">${[[7,'7 วัน'],[30,'30 วัน'],[0,'ทั้งหมด']].map(([v, t])=>`<button class="${qdRange===v ? 'on' : ''}" data-qdr="${v}">${t}</button>`).join('')}</div></div>

      <div class="qz-kpis">
        <button class="qz-k hero" data-qdgo="qcreview">
          <div class="qz-kh"><span class="qz-ic">${ic('<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/>')}</span>${esc(rt().wait)}</div>
          <div class="qz-kn">${wait.length}<small>ใบ</small></div>
          <div class="qz-kf"><span>${wait.length ? 'ถึงขั้นของคุณแล้ว' : 'ไม่มีงานค้าง 🎉'}</span><i>ไปที่${esc(rt().menu)} →</i></div></button>
        <div class="qz-k">
          <div class="qz-kh"><span class="qz-ic red">${ic('<path d="M12 9v4M12 17h.01"/><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/>')}</span>ค่าไม่ผ่าน Spec.</div>
          <div class="qz-kr"><div><div class="qz-kn ${D.nb ? 'red' : 'grn'}">${D.nb}<small>ช่อง</small></div><div class="qz-ks">${D.nv ? `${bp}% จาก ${D.nv} ค่าที่ตรวจ` : 'ยังไม่มีค่าที่ตรวจ'}</div></div>
            <div class="qz-spark" title="ค่าไม่ผ่านรายวัน">${sp.map(x=>`<i data-qdday="${x.d}" class="${x.bad ? 'b' : ''}" style="height:${x.bad ? 18 + 82 * x.bad / mx : 8}%" title="${dmy(x.d)} · ไม่ผ่าน ${x.bad}"></i>`).join('')}</div></div></div>
        <div class="qz-k">
          <div class="qz-kh"><span class="qz-ic grn">${ic('<path d="M9 12l2 2 4-4"/><circle cx="12" cy="12" r="9"/>')}</span>ความครบถ้วน</div>
          <div class="qz-kr"><div><div class="qz-kn">${D.fill}<small>/ ${D.due} รอบ</small></div><div class="qz-ks">${D.nskip ? `ไม่ได้ตรวจ (มีเหตุผล) ${D.nskip} จุด` : 'ตรวจครบทุกจุด'}</div></div>
            <svg class="qz-ring" viewBox="0 0 80 80"><circle cx="40" cy="40" r="${R}" stroke="#EEF1EC" stroke-width="9" fill="none"/>
              <circle cx="40" cy="40" r="${R}" stroke="${ringCol}" stroke-width="9" fill="none" stroke-linecap="${fp ? 'round' : 'butt'}" stroke-dasharray="${C * fp / 100} ${C}" transform="rotate(-90 40 40)"/>
              <text x="40" y="45" text-anchor="middle">${fp}%</text></svg></div></div>
      </div>

      <div class="qz-grid">
        <section class="qz-card">
          <header><b>${esc(rt().wait)}</b><span class="qz-pill">${wait.length}</span><div class="grow"></div><button class="qz-link" data-qdgo="qcreview">ดูทั้งหมด →</button></header>
          ${wait.length ? `<div class="qz-list">${wait.slice(0, 6).map(d=>{ const x = subOf(d), b = badCount(d), t = th(d), ds = docStat(d);
            return `<button class="qz-doc" data-qdday="${d}"><span class="qz-date"><b>${t.d}</b>${t.m}</span>
              <span class="qz-dm"><b>รายงาน ${dmy(d)}</b><small>QC: ${esc(x.by || '-')} · กรอก ${ds.fill}/${ds.total} รอบ</small>
                <span class="qz-tags">${b ? `<em class="r">ไม่ผ่าน ${b}</em>` : '<em class="g">ผ่านเกณฑ์</em>'}${x.back ? `<em class="r">↩ ${esc(String(x.back.role).replace(/^แอดมิน \((พนักงานสำนักงาน)\)$/, '$1'))} ตีกลับมา</em>` : ''}${x.partial ? '<em class="o">⚠ ส่งไม่ครบ</em>' : ''}</span></span>
              <span class="qz-go">${esc(rt().btn)} →</span></button>`; }).join('')}</div>`
            : `<div class="qz-empty">${ic('<path d="M9 12l2 2 4-4"/><circle cx="12" cy="12" r="9"/>')}<b>เคลียร์งานครบแล้ว</b><small>ยังไม่มีเอกสารรอคุณ</small></div>`}
        </section>
        <section class="qz-card">
          <header><b>จุดที่ไม่ผ่าน Spec.</b><span class="qz-pill ${D.nb ? 'r' : ''}">${D.nb}</span><div class="grow"></div><small class="qz-rg">${rng}</small></header>
          ${bad.length ? `<div class="qz-bars">${bad.map(([k, o])=>{ const [g, ...rest] = k.split(' ');
              return `<div class="qz-bar"><div class="qz-bl"><span class="qz-g">${esc(g)}</span><b>${esc(rest.join(' '))}</b><div class="grow"></div><span class="qz-bn"><b>${o.n}</b> / ${o.tot}</span></div>
                <div class="qz-track"><i style="width:${Math.max(4, pct(o.n, o.tot))}%"></i></div><small>ล่าสุด ${dmy(o.last.slice(0,10))} · ${o.last.slice(11)} น.</small></div>`; }).join('')}</div>
            ${badDays.length ? `<footer><span>วันที่ไม่ผ่านมากสุด</span>${badDays.map(x=>`<button data-qdday="${x.d}">${dmy(x.d)} <b>${x.bad}</b></button>`).join('')}</footer>` : ''}`
            : `<div class="qz-empty">${ic('<path d="M9 12l2 2 4-4"/><circle cx="12" cy="12" r="9"/>')}<b>ทุกค่าอยู่ในเกณฑ์</b><small>${rng}</small></div>`}
        </section>
      </div>${trendHtml()}</div>`;
  }

  /* ---------- ค่าตรวจรายชั่วโมงตาม F-QC-02.1 (WIP1 · โรงผลิตน้ำเชื่อม 2 (1)) ----------
     กราฟเฉพาะค่าที่มีเกณฑ์ใน Excel (แถบเขียว = ช่วงเกณฑ์ของชั่วโมงนั้น ตามประเภทผลิตภัณฑ์/เป้าหมาย GLS) · จุดแดง = ไม่ผ่าน
     + แถบประเภทผลิตภัณฑ์ทั้งวัน + ตารางสรุปทุกค่า (ต่ำสุด/เฉลี่ย/สูงสุด) */
  let qtDate = '';
  const T_SER = [
    { k:'t104ds', band:c=>{ const s = S(); return c.gls ? [num(s.glsMin), num(s.glsMax)] : [num(s.othMin), num(s.othMax)]; } },
    { k:'t104ph', band:()=>[5.1, 6.0] },
    { k:'u300ph', band:c=>U300PH[c.prod] || null },
    { k:'u300de', band:c=>U300DE[c.prod] || null },
    { k:'u700cd', band:()=>[null, 100] },
    { k:'u700color', band:()=>[null, 100] },
  ];
  const P_COL = { HFS:'#257de0', F75:'#f47230', MS50:'#00b894', GLS:'#f2a600', IMO:'#ee7fac', MDS:'#008a17' };
  const fmt = (v, ref) => { const a = Math.abs(ref); return v.toFixed(a >= 100 ? 0 : a >= 10 ? 1 : 2); };
  function trendHtml(){
    const hasNum = d => HOURS.some(h=>COLS.some(c=>!c.text && num(vals(d, h)[c.k])!=null));
    const ds = seeDates().filter(hasNum);
    if (!ds.length) return '';
    if (!ds.includes(qtDate)) qtDate = ds[0];
    const d = qtDate;
    const pts = HOURS.map((h, i)=>{ const r = docRow(d, h); return { h, i, v: vals(d, h), ctx: { gls: !!r && r.target==='GLS', prod: prodAt(d, h) } }; });
    /* แถบประเภทผลิตภัณฑ์ */
    const runs = []; pts.forEach(p=>{ const k = p.ctx.prod || ''; const l = runs[runs.length - 1]; if (l && l.k===k) l.n++; else runs.push({ k, n:1, h:p.h }); });
    const strip = `<div class="qt-prod"><span class="qt-pl">ประเภทผลิตภัณฑ์</span><div class="qt-ps">${runs.map(r=>`<div style="flex:${r.n}" data-qt="${r.k ? esc(r.k) : 'ยังไม่ระบุ'} · ${r.h} – ${HOURS[(HOURS.indexOf(r.h) + r.n - 1)]} (${r.n} ชม.)"><i style="background:${r.k ? (P_COL[r.k] || '#8A948E') : '#E4E8E1'}"></i><span>${r.k ? esc(r.k) : ''}</span></div>`).join('')}</div></div>`;
    /* กราฟเล็กต่อค่า */
    const W = 380, H = 150, L = 38, RP = 12, T = 10, B = 22, xw = (W - L - RP) / 23, X = i => L + i * xw;
    const chart = sr => { const c = COLS[CI[sr.k]], P = pts.map(p=>({ ...p, y: num(p.v[sr.k]), b: sr.band(p.ctx) }));
      const m = P.filter(p=>p.y!=null), title = `${c.g} · ${plain(c.h)}`, spec = (c.spec ? c.spec() : '').replace(/<br>/g, ' · ');
      if (!m.length) return `<div class="qt-c"><div class="qt-ch"><div><b>${esc(title)}</b><small>${spec}</small></div></div><div class="qt-none">ไม่มีค่าที่ตรวจในวันนี้</div></div>`;
      m.forEach(p=>{ p.bad = !!(c.chk && c.chk(p.v[sr.k], p.ctx)); });
      const dom = m.map(p=>p.y); P.forEach(p=>{ if (p.b){ if (p.b[0]!=null) dom.push(p.b[0]); if (p.b[1]!=null) dom.push(p.b[1]); } });
      let lo = Math.min(...dom), hi = Math.max(...dom); if (hi===lo){ lo -= 1; hi += 1; } const pd = (hi - lo) * .14; lo -= pd; hi += pd;
      const Y = v => T + (H - T - B) * (1 - (v - lo) / (hi - lo));
      const bands = []; P.forEach(p=>{ if (!p.b) return; const l = bands[bands.length - 1]; if (l && l.b[0]===p.b[0] && l.b[1]===p.b[1] && l.e===p.i - 1) l.e = p.i; else bands.push({ b:p.b, s:p.i, e:p.i }); });
      const bandSvg = bands.map(r=>{ const x1 = Math.max(L, X(r.s) - xw / 2), x2 = Math.min(W - RP, X(r.e) + xw / 2), y1 = Y(r.b[1]!=null ? Math.min(r.b[1], hi) : hi), y2 = Y(r.b[0]!=null ? Math.max(r.b[0], lo) : lo);
        return `<rect x="${x1}" y="${y1}" width="${x2 - x1}" height="${Math.max(0, y2 - y1)}" class="qt-band"/>`; }).join('');
      const ticks = [lo + (hi - lo) * .14, (lo + hi) / 2, hi - (hi - lo) * .14];
      const grid = ticks.map(v=>`<line x1="${L}" x2="${W - RP}" y1="${Y(v)}" y2="${Y(v)}" class="qt-gr"/><text x="${L - 6}" y="${Y(v) + 3.5}" class="qt-yl">${fmt(v, hi)}</text>`).join('');
      const xl = HOURS.map((h, i)=>i % 4===0 ? `<text x="${X(i)}" y="${H - 6}" class="qt-xl">${h.slice(0, 2)}</text>` : '').join('');
      const line = `<path d="${m.map((p, k)=>`${k ? 'L' : 'M'}${X(p.i).toFixed(1)},${Y(p.y).toFixed(1)}`).join('')}" class="qt-ln"/>`;
      const dots = m.map(p=>`<circle cx="${X(p.i)}" cy="${Y(p.y)}" r="${p.bad ? 5 : 4}" class="${p.bad ? 'qt-db' : 'qt-d'}"/>`).join('');
      const hits = m.map(p=>{ const b = p.b ? (p.b[0]==null ? `≤ ${p.b[1]}` : `${p.b[0]} – ${p.b[1]}`) : 'ไม่มีเกณฑ์';
        return `<circle cx="${X(p.i)}" cy="${Y(p.y)}" r="11" class="qt-hit" data-qt="${p.h} · ${esc(title)} = ${p.v[sr.k]}${p.ctx.prod ? ' · ' + esc(p.ctx.prod) : ''} · เกณฑ์ ${b} · ${p.bad ? '⚠ ไม่ผ่าน' : '✓ ผ่าน'}" data-qdday="${d}"/>`; }).join('');
      const nb = m.filter(p=>p.bad).length, last = m[m.length - 1];
      return `<div class="qt-c"><div class="qt-ch"><div><b>${esc(title)}</b><small>เกณฑ์ ${spec}</small></div><div class="grow"></div>
          <div class="qt-last"><b class="${last.bad ? 'r' : ''}">${esc(String(last.v[sr.k]))}</b><small>ล่าสุด ${last.h}</small></div></div>
        <svg viewBox="0 0 ${W} ${H}" class="qt-svg" role="img" aria-label="${esc(title)} รายชั่วโมง">${bandSvg}${grid}${xl}${line}${dots}${hits}</svg>
        <div class="qt-cf">${nb ? `<span class="qt-st r">⚠ ไม่ผ่าน ${nb} จาก ${m.length} ค่า</span>` : `<span class="qt-st g">✓ ผ่านทั้ง ${m.length} ค่า</span>`}</div></div>`; };
    /* ตารางสรุปทุกค่า */
    const rows = COLS.filter(c=>!c.text).map(c=>{ const xs = pts.map(p=>({ y: num(p.v[c.k]), p })).filter(o=>o.y!=null); if (!xs.length) return '';
      const ys = xs.map(o=>o.y), av = ys.reduce((a, b)=>a + b, 0) / ys.length, mx = Math.max(...ys), nb = c.chk ? xs.filter(o=>c.chk(o.p.v[c.k], o.p.ctx)).length : 0;
      return `<tr><td><span class="qz-g">${esc(c.g)}</span> <b>${esc(plain(c.h))}</b></td><td class="mono">${ys.length}</td><td class="mono">${fmt(Math.min(...ys), mx)}</td><td class="mono"><b>${fmt(av, mx)}</b></td><td class="mono">${fmt(mx, mx)}</td>
        <td class="qt-sp">${c.spec ? c.spec().replace(/<br>/g, ' · ') : '<span class="muted">-</span>'}</td><td>${c.chk ? (nb ? `<span class="qt-st r">⚠ ${nb}</span>` : '<span class="qt-st g">✓ 0</span>') : '<span class="muted">-</span>'}</td></tr>`; }).join('');
    return `<section class="qz-card qt">
      <header><b>ค่าตรวจรายชั่วโมง</b><span class="qz-pill">${DOC.code}</span><div class="grow"></div>
        <label class="qt-dl">วันที่ <select data-qtd>${ds.map(x=>`<option value="${x}" ${x===d ? 'selected' : ''}>${dmy(x)}</option>`).join('')}</select></label>
        <button class="qz-link" data-qdday="${d}">เปิดเอกสาร →</button></header>
      ${strip}
      <div class="qt-key"><span><i class="k-band"></i>ช่วงเกณฑ์</span><span><i class="k-d"></i>ผ่าน</span><span><i class="k-db"></i>ไม่ผ่าน</span><small>ชี้ที่จุดเพื่อดูค่า · กดเพื่อเปิดเอกสาร</small></div>
      <div class="qt-grid">${T_SER.map(chart).join('')}</div>
      <details class="qt-tbl" open><summary>สรุปค่าตรวจทุกจุด (${dmy(d)})</summary>
        <table class="qd-t"><thead><tr><th>จุด / ค่า</th><th>จำนวน</th><th>ต่ำสุด</th><th>เฉลี่ย</th><th>สูงสุด</th><th>เกณฑ์</th><th>ไม่ผ่าน</th></tr></thead><tbody>${rows}</tbody></table></details>
      <div class="qt-tip" hidden></div></section>`;
  }
  function bindDash(rel){
    rel.addEventListener('click', e=>{
      const r = e.target.closest('[data-qdr]'); if (r){ qdRange = +r.dataset.qdr; return dashPage(rel); }
      const g = e.target.closest('[data-qdgo]'); if (g) return setView(g.dataset.qdgo);
      const d = e.target.closest('[data-qdday]'); if (d){ qcDate = d.dataset.qdday; selH = ''; qcMode = 'doc'; return setView('qc'); }
    });
    rel.addEventListener('change', e=>{ const s = e.target.closest('[data-qtd]'); if (s){ qtDate = s.value; dashPage(rel); } });
    rel.addEventListener('mouseover', e=>{ const t = e.target.closest('[data-qt]'), tip = rel.querySelector('.qt-tip'), box = rel.querySelector('.qt'); if (!tip || !box) return;
      if (!t){ tip.hidden = true; return; }
      const a = t.getBoundingClientRect(), b = box.getBoundingClientRect(); tip.textContent = t.dataset.qt; tip.hidden = false;
      const x = Math.min(Math.max(8, a.left - b.left + a.width / 2 - tip.offsetWidth / 2), b.width - tip.offsetWidth - 8);
      tip.style.left = x + 'px'; tip.style.top = (a.top - b.top - tip.offsetHeight - 8) + 'px'; });
    rel.addEventListener('mouseleave', ()=>{ const tip = rel.querySelector('.qt-tip'); if (tip) tip.hidden = true; });
  }

  const stChip = x => x.st==='sent' ? '<span class="qd-st">รอหัวหน้าแผนก QC อนุมัติ</span>'
    : x.st==='final' ? '<span class="qd-st ok">✓ อนุมัติครบแล้ว</span>' : '<span class="qd-st bad">↩ ตีกลับ · รอ QC แก้</span>';
  /* ---------- หน้า "เอกสารรอตรวจสอบ" ของหัวหน้า QC / รออนุมัติ ของหัวหน้าแผนก QC ---------- */
  let rq = { id:'rq', st:'wait', q:'', pick:'', pg:0 };
  /* รายการเอกสารแบบเดียวกับหน้า "เอกสาร WIP1": การ์ด 4 ใบ · ค้นหา + ปฏิทินแบบเดียวกันทั้งระบบ (js/core/day-picker.js) · ตาราง · แบ่งหน้า
     S = สถานะตัวกรอง · cards = [[key, ชื่อ, ไอคอน]] · grp(key) = เอกสารในการ์ด · row(x) = แถว · extra = ปุ่มเพิ่ม */
  const LI = { doc:'<path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5"/>', pen:'<path d="M4 20h4L19 9l-4-4L4 16z"/>', ok:'<path d="M20 6 9 17l-5-5"/>', ret:'<path d="M9 14 4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/>', hist:'<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l3 2"/>', wait:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>' };
  function listHtml(S, cards, grp, row, find, extra, none){
    const today = curSlot().date, tab = grp(S.st), q = S.q.trim();   /* พิมพ์ค้นหา = หาทุกวัน */
    const list = tab.filter(x=>pickHit(x.d, S.pick, q) && qHit(q, x.d, [DOC.code, DOC.title, 'QC', find(x)]));
    const per = 10, pages = Math.max(1, Math.ceil(list.length / per)); if (S.pg >= pages) S.pg = pages - 1;
    const svg = (p, w) => `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w || 1.8}">${p}</svg>`;
    return `<div class="hstats ql-st">${cards.map(([k, t, ic])=>`<button class="hstat ${S.st===k ? 'on' : ''}" data-lst="${k}"><span class="t">${svg(LI[ic])}${t}</span><b>${grp(k).length}<span>ใบ</span></b></button>`).join('')}</div>
      <div class="card hpanel"><div class="htools">
          <label class="dsearch">${svg('<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>', 2)}<input data-lq type="search" value="${esc(S.q)}" placeholder="ค้นหาวันที่ ชื่อฟอร์ม หรือรหัสฟอร์ม" aria-label="ค้นหาเอกสาร" autocomplete="off"></label>
          ${dayBox(S.id+'Pick', S.pick, tab.map(x=>x.d), today)}${clrBtn(S.id, q, S.pick)}${extra || ''}</div>
        <div class="tbwrap"><table class="tb htb"><thead><tr><th>วันที่</th><th>รหัส/ชื่อฟอร์ม</th><th>บันทึก</th><th>เกินเกณฑ์</th><th>สถานะ / ขั้น</th><th>ส่งเมื่อ</th><th>เวลา</th><th style="text-align:right">เปิด</th></tr></thead>
          <tbody>${list.slice(S.pg * per, S.pg * per + per).map(row).join('') || `<tr><td colspan="8" class="muted" style="padding:40px;text-align:center">${none || 'ไม่พบเอกสาร'}</td></tr>`}</tbody></table></div>
        <div class="hfoot"><span class="muted">หน้า ${S.pg + 1} / ${pages}</span><div class="grow"></div><button class="btn" data-lpg="-1" ${S.pg===0 ? 'disabled' : ''}>ก่อนหน้า</button><button class="btn" data-lpg="1" ${S.pg >= pages - 1 ? 'disabled' : ''}>ถัดไป</button></div></div>`;
  }
  /* แถวแบบเดียวกับหน้า "ตรวจและติดตามเอกสาร" ของออฟฟิศ (23/12): รหัส+ชื่อช่องเดียว · บันทึก = รอบที่มีผล/รอบทั้งวัน · ปุ่มลูกศรปุ่มเดียว (แก้ไข/ตรวจ อยู่ในเอกสาร) */
  const rowHtml = (x, at, st, open, by) => { const s = x.total===undefined ? docStat(x.d) : x, bad = badCount(x.d);
    return `<tr class="hrow" ${open}="${x.d}"><td>${fmtDate(x.d)}</td><td class="ql-nm">${DOC.code}<small>${esc(DOC.title)}</small></td><td title="${s.miss.length ? `ขาด ${s.miss.length} ชม. · ${s.miss.join(', ')}` : 'รอบที่มีผลตรวจ / รอบทั้งวัน'}">${s.fill}/${s.total}</td><td>${bad || '–'}</td><td class="ql-stt">${st}</td><td${by ? ` title="ส่งโดย ${esc(by)}"` : ''}>${at ? tlAt(at).slice(0,10) : '–'}</td><td>${at ? hm(at) : '–'}</td><td><div class="dact"><button type="button" class="btn hico" ${open}="${x.d}" title="ดูเอกสาร" aria-label="ดูเอกสาร"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="m9 5 7 7-7 7"/></svg></button></div></td></tr>`; };
  function listBind(rel, S, re){
    rel.addEventListener('click', e=>{ const g = a => e.target.closest('[' + a + ']'); let b;
      if ((b = g('data-lst'))){ S.st = b.dataset.lst; S.pick = ''; S.pg = 0; return re(); }
      if ((b = g('data-lpg')) && !b.disabled){ S.pg += +b.dataset.lpg; re(); } });
    DPX[S.id] = () => { S.q = S.pick = ''; S.pg = 0; re(); };
    rel.addEventListener('input', e=>{ if (!e.target.matches('[data-lq]')) return; S.q = e.target.value; S.pg = 0; const c = e.target.selectionStart; re(); const i = rel.querySelector('[data-lq]'); i.focus(); try { i.setSelectionRange(c, c); } catch(_){} });
    rel.addEventListener('change', e=>{ if (e.target.id===S.id+'Pick'){ S.pick = e.target.value; S.pg = 0; re(); } });
  }
  /* หน้าเอกสารรอตรวจสอบ: ตารางแบบเดียวกับหน้าเอกสาร QC / พนักงาน (21/12/2026) · ลูกศร = เปิดเอกสาร (ปุ่มอนุมัติ/ตีกลับอยู่ในเอกสาร) */
  const rvPill = x => x.st==='sent' ? '<span class="hst sent">รอหัวหน้าแผนก QC</span>' : x.st==='final' ? '<span class="hst done">เสร็จสมบูรณ์</span>'
    : x.st==='returned' ? '<span class="hst ret">ตีกลับให้ QC</span>' : '<span class="hst todo">–</span>';
  function rvPage(rel){
    const all = seeDates().map(d=>Object.assign({ d }, subOf(d)));
    const W = waitKey(), DN = rt().dn;
    const grp = { wait: all.filter(x=>x.st===W), done: all.filter(x=>DN.includes(x.st)), returned: all.filter(x=>x.st==='returned') };
    rel.innerHTML = listHtml(rq, [['wait', rt().wait, 'wait'], ['done', rt().done, 'ok'], ['returned','เอกสารตีกลับ','ret'], ['all','ประวัติ','hist']], k=>k==='all' ? all : grp[k] || [], x=>rowHtml(x, x.at, rvPill(x), 'data-rqopen', x.by),
      x=>[x.by, x.st==='final' ? 'เสร็จสมบูรณ์' : x.st==='returned' ? 'ตีกลับ' : 'รอ ' + (AT[x.st] || '')].join(' '), '', rq.st==='wait' ? 'ไม่มีเอกสาร' + rt().wait : '');
    updRvBadge();
  }
  function bindRv(rel){
    rel.addEventListener('click', e=>{
      const o = e.target.closest('[data-rqopen]'); if (o){ if (o.disabled) return; qcDate = o.dataset.rqopen; selH = ''; qcMode = 'doc'; setView('qc');
        if (o.closest('tr')) return window.scrollTo(0, 0);   // จากรายการ: เริ่มที่หัวเอกสาร
return; }
    });
    listBind(rel, rq, () => rvPage(rel));
  }

  /* ---------- หน้า "เอกสาร QC" (เมนูแรกของ QC · ดูเฉพาะเอกสารของ QC) ----------
     1 วันผลิต = เอกสาร F-QC-02.1 หนึ่งใบ · สถานะคิดจากรอบตรวจที่ถึงเวลาแล้วแต่ยังไม่มีผล (ค่า หรือ เหตุผล) */
  let dq = { id:'dq', st:'todo', q:'', pick:'', pg:0 };   // st: todo | done | ret | all (= ประวัติ · เรียงและเริ่มที่ ยังไม่กรอก แบบพนักงาน 23/12)
  const groupDone = (d, g, h) => COLS.some(c=>c.g===g && !c.text && has(sheetRow(d, h)[c.k]));
  function docStat(d){
    const R0 = roundsOf(d), c = curSlot();
    let due = 0, fill = 0; const miss = [];
    HOURS.forEach((h, hi)=>{ if (d > c.date || (d===c.date && hi > HOURS.indexOf(c.hour))) return;
      const gs = GRPS.filter(g=>R0[g].includes(hi)); if (!gs.length) return;
      due++; if (gs.every(g=>groupDone(d, g, h))) fill++; else miss.push(h); });
    const rows = HOURS.map(h=>sheetRow(d, h)).filter(o=>o._at).sort((a,b)=>a._at < b._at ? 1 : -1);
    const total = HOURS.filter((h, hi)=>GRPS.some(g=>R0[g].includes(hi))).length;
    return { due, fill, miss, total, last: rows[0], started: HOURS.some(h=>Object.keys(sheetRow(d, h)).some(k=>k[0]!=='_')), done: d < c.date ? miss.length===0 && fill>0 : false };
  }
  function docsPage(rel){
    const today = curSlot().date, all = dates().map(d=>Object.assign({ d }, docStat(d)));
    all.forEach(x=>{ x.sub = subOf(x.d); });
    const sentL = x => x.sub && ['sent','approved','checked','final'].includes(x.sub.st);
    const isRet = x => x.sub && x.sub.st==='returned';
    const grp = { all, todo: all.filter(x=>!sentL(x) && !isRet(x)), done: all.filter(sentL), ret: all.filter(isRet) };
    /* ตารางแบบเดียวกับ "เอกสาร WIP1" ของพนักงาน (21/12/2026): วันที่ · รหัส/ชื่อฟอร์ม · สถานะ/ขั้น · ส่งเมื่อ · เวลา · ลูกศรเปิดเอกสาร */
    const pill = x => x.sub && x.sub.st==='sent' ? '<span class="hst sent">รอหัวหน้าแผนก QC</span>'
      : x.sub && x.sub.st==='final' ? '<span class="hst done">เสร็จสมบูรณ์</span>'
      : isRet(x) && x.sub.recall ? '<span class="hst todo">ดึงกลับมาแก้ · รอส่งใหม่</span>'
      : isRet(x) ? '<span class="hst ret">ถูกตีกลับ</span>'
      : !x.started ? `<span class="hst todo">ยังไม่เริ่ม</span>`
      : x.fill && !x.miss.length && x.d < today ? '<span class="hst todo">ครบแล้ว · รอส่ง</span>'
      : `<span class="hst todo">กำลังบันทึก</span>`;
    rel.innerHTML = listHtml(dq, [['todo','ยังไม่กรอก','pen'], ['done','ส่งแล้ว','ok'], ['ret','เอกสารตีกลับ','ret'], ['all','ประวัติ','hist']], k=>grp[k] || all, x=>rowHtml(x, sentL(x) && x.sub.at, pill(x), 'data-qdopen', sentL(x) && x.sub.by),
      x=>pill(x).replace(/<[^>]*>/g, ' '));
  }
  function bindDocs(rel){
    const re = () => docsPage(rel);
    rel.addEventListener('click', e=>{
      if (e.target.closest('button[disabled]')) return;
      const o = e.target.closest('[data-qdopen]'); if (o){ qcDate = o.dataset.qdopen; selH = ''; qcMode = 'doc'; setView('qc');
        return window.scrollTo(0, 0); }
    });
    listBind(rel, dq, re);
  }

  /* ---------- แดชบอร์ด QC ของหัวหน้าแผนก QC (21/12/2026) ----------
     สรุปผลตรวจในตารางของแต่ละฟอร์ม · ดูรายวัน (แยกชั่วโมง) / รายเดือน (แยกวัน) / รายปี (แยกเดือน)
     การ์ดภาพรวม · กราฟค่าเฉลี่ยของค่าที่เลือก · สถานะพารามิเตอร์ (ไม่ผ่าน Spec. / ที่ตรวจ) · ตารางสรุปทุกค่า
     อ่านอย่างเดียว ไม่แก้ข้อมูล · ฟอร์มที่มีตอนนี้: F-QC-02.1 (เพิ่มฟอร์มใหม่ได้ที่ SFORMS) */
  const SFORMS = [{ id:'qc021', code: DOC.code, title: DOC.title }];
  const MON = ['ม.ค.','ก.พ.','มี.ค.','เม.ย.','พ.ค.','มิ.ย.','ก.ค.','ส.ค.','ก.ย.','ต.ค.','พ.ย.','ธ.ค.'];
  const NCOLS = COLS.filter(c=>!c.text);
  let sq = { form:'qc021', per:'day', day:'', mon:'', year:'', k:'t104ds' };
  /* นับเฉพาะเอกสารที่หัวหน้าแผนก QC อนุมัติแล้ว (st = final) · ใบที่ยังไม่อนุมัติไม่ขึ้นในรายการและไม่รวมในตัวเลข */
  const finDays = () => { const today = curSlot().date; return Object.keys(subs()).filter(d=>d <= today && subOf(d).st==='final').sort().reverse(); };
  function sumData(){
    const fin = finDays();
    const today = curSlot().date;
    if (!fin.includes(sq.day)) sq.day = fin[0] || today; if (!sq.mon) sq.mon = today.slice(0,7); if (!sq.year) sq.year = today.slice(0,4);
    const key = sq.per==='day' ? sq.day : sq.per==='mon' ? sq.mon : sq.year;
    const ds = fin.filter(d=>d.startsWith(key)).sort();
    /* ช่วงของกราฟ: วัน = 24 ชม. · เดือน = ทุกวันของเดือน · ปี = 12 เดือน */
    const bk = sq.per==='day' ? HOURS.map(h=>({ id:h, l:h.slice(0,2) }))
      : sq.per==='mon' ? Array.from({ length: new Date(+key.slice(0,4), +key.slice(5,7), 0).getDate() }, (_, i)=>({ id: key + '-' + String(i+1).padStart(2,'0'), l: String(i+1) }))
      : MON.map((m, i)=>({ id: key + '-' + String(i+1).padStart(2,'0'), l: m }));
    const bOf = (d, h) => sq.per==='day' ? h : sq.per==='mon' ? d : d.slice(0,7);
    const st = Object.fromEntries(NCOLS.map(c=>[c.k, { n:0, bad:0, sum:0, min:null, max:null, b:{} }]));
    let due = 0, fill = 0;
    ds.forEach(d=>{ const s = docStat(d); due += s.due; fill += s.fill;
      HOURS.forEach(h=>{ const v = vals(d, h), r = docRow(d, h), ctx = { gls: r && r.target==='GLS', prod: prodAt(d, h) };
        NCOLS.forEach(c=>{ const x = v[c.k]; if (!has(x) || isTxt(x)) return; const n = num(x), o = st[c.k], bad = !!(c.chk && c.chk(x, ctx));
          o.n++; o.sum += n; o.min = o.min==null ? n : Math.min(o.min, n); o.max = o.max==null ? n : Math.max(o.max, n); if (bad) o.bad++;
          const b = o.b[bOf(d, h)] = o.b[bOf(d, h)] || { n:0, sum:0, bad:0 }; b.n++; b.sum += n; if (bad) b.bad++; }); }); });
    const wait = [...new Set([...Object.keys(qs()), ...Object.keys(subs())])].filter(d=>d <= today && !fin.includes(d) && (sq.per==='day' || d.startsWith(key)) && (subOf(d) || docStat(d).started)).length;
    return { key, ds, bk, st, due, fill, nv: Object.values(st).reduce((a, o)=>a + o.n, 0), nb: Object.values(st).reduce((a, o)=>a + o.bad, 0), wait };
  }
  function dayStat(d){
    let n = 0, bad = 0;
    HOURS.forEach(h=>{ const v = vals(d, h), r = docRow(d, h), ctx = { gls: r && r.target==='GLS', prod: prodAt(d, h) };
      NCOLS.forEach(c=>{ const x = v[c.k]; if (!has(x) || isTxt(x)) return; n++; if (c.chk && c.chk(x, ctx)) bad++; }); });
    const s = docStat(d); return { d, n, bad, due:s.due, fill:s.fill };
  }
  /* ตัวเลือกในดรอปดาวน์เอกสารที่อนุมัติแล้ว · แยกกลุ่มตามเดือน ใหม่สุดก่อน */
  function dayOpts(ds, cur){
    const ms = [...new Set(ds.map(d=>d.slice(0,7)))];
    return ms.map(m=>`<optgroup label="${MON[+m.slice(5,7)-1]} ${m.slice(0,4)}">${ds.filter(d=>d.startsWith(m)).map(d=>{ const o = dayStat(d); return `<option value="${d}" ${d===cur ? 'selected' : ''}>${dmy(d)} · รอบตรวจ ${o.fill}/${o.due} · ไม่ผ่าน ${o.bad}</option>`; }).join('')}</optgroup>`).join('');
  }
  const fx = (v, p) => v==null ? '–' : Number(v).toFixed(p==null ? 2 : p);
  const perL = () => sq.per==='day' ? 'รายชั่วโมง' : sq.per==='mon' ? 'รายวัน' : 'รายเดือน';
  const keyL = k => sq.per==='day' ? dmy(k) + (k===curSlot().date ? ' (วันนี้)' : '') : sq.per==='mon' ? MON[+k.slice(5,7)-1] + ' ' + k.slice(0,4) : 'ปี ' + k;
  function sumChart(D){
    const c = NCOLS.find(x=>x.k===sq.k) || NCOLS[0], o = D.st[c.k], pts = D.bk.map(b=>{ const x = o.b[b.id]; return x ? { l:b.l, v:x.sum / x.n, bad:x.bad, n:x.n } : { l:b.l, v:null }; });
    const vs = pts.filter(p=>p.v!=null).map(p=>p.v);
    const W = 760, H = 260, L = 44, R = 10, T = 26, B = 28, n = pts.length, bw = (W - L - R) / n;
    if (!vs.length) return `<div class="qm-empty">ยังไม่มีผล ${esc(c.g)} ${esc(plain(c.h))} ของ ${esc(keyL(D.key))}</div>`;
    let lo = Math.min(...vs), hi = Math.max(...vs); const pad = (hi - lo) * 0.15 || Math.abs(hi) * 0.05 || 1; lo = Math.max(0, lo - pad); hi = hi + pad;
    const y = v => T + (H - T - B) * (1 - (v - lo) / (hi - lo));
    const ticks = [0, 1, 2, 3].map(i=>lo + (hi - lo) * i / 3);
    const grid = ticks.map(t=>`<line x1="${L}" x2="${W - R}" y1="${y(t)}" y2="${y(t)}" class="qm-g"/><text x="${L - 6}" y="${y(t) + 4}" text-anchor="end" class="qm-ax">${fx(t, hi - lo < 3 ? 2 : 1)}</text>`).join('');
    const bars = pts.map((p, i)=>{ const x = L + i * bw, lab = n <= 24 || i % 2===0 ? `<text x="${x + bw/2}" y="${H - 8}" text-anchor="middle" class="qm-ax">${esc(p.l)}</text>` : '';
      if (p.v==null) return lab;
      return `<rect x="${x + bw*0.18}" y="${y(p.v)}" width="${bw*0.64}" height="${H - B - y(p.v)}" rx="3" class="${p.bad ? 'qm-bb' : 'qm-bg'}"><title>${esc(p.l)} · เฉลี่ย ${fx(p.v)} · ${p.n} ค่า${p.bad ? ` · ไม่ผ่าน ${p.bad}` : ''}</title></rect>${lab}`; }).join('');
    const line = pts.map((p, i)=>p.v==null ? null : `${L + i*bw + bw/2},${y(p.v)}`).filter(Boolean);
    const last = [...pts].reverse().find(p=>p.v!=null), li = pts.lastIndexOf(last);
    return `<svg viewBox="0 0 ${W} ${H}" class="qm-svg" role="img" aria-label="กราฟค่าเฉลี่ย ${esc(plain(c.h))}">${grid}${bars}
      ${line.length > 1 ? `<polyline points="${line.join(' ')}" class="qm-ln"/>` : ''}${line.map(s=>`<circle cx="${s.split(',')[0]}" cy="${s.split(',')[1]}" r="3.5" class="qm-dot"/>`).join('')}
      <text x="${L + li*bw + bw/2 + (li > n - 3 ? -6 : 8)}" y="${y(last.v) - 10}" text-anchor="${li > n - 3 ? 'end' : 'start'}" class="qm-lv">${fx(last.v)}</text></svg>`;
  }
  function sumPage(rel){
    const D = sumData(), F = SFORMS.find(f=>f.id===sq.form) || SFORMS[0], pct = (a, b) => b ? Math.round(a * 1000 / b) / 10 : 0;
    const today = curSlot().date, days = finDays(), yrs = [...new Set([...days.map(d=>d.slice(0,4)), today.slice(0,4)])].sort().reverse();
    const chkC = NCOLS.filter(c=>c.chk);
    const kpi = (t, v, sub, cls) => `<div class="qm-k"><b>${t}</b><div class="qm-kv ${cls || ''}">${v}</div><small>${sub}</small></div>`;
    const status = chkC.map(c=>{ const o = D.st[c.k], p = o.n ? o.bad / o.n : 0, cls = !o.n ? '' : !o.bad ? 'ok' : p >= 0.3 ? 'bad' : 'warn';
      return `<div class="qm-ps"><div class="qm-pt"><span>${esc(c.g)} ${esc(plain(c.h))} <small>(${String(c.spec ? c.spec() : '').replace(/<br>/g, ' · ')})</small></span><b class="${cls}">${!o.n ? 'ยังไม่มีผล' : !o.bad ? 'ผ่าน' : p >= 0.3 ? 'ตกเกณฑ์บ่อย' : 'ตกเกณฑ์'}</b></div>
        <div class="qm-pb"><i class="${cls}" style="width:${Math.max(o.bad ? 3 : 0, p * 100)}%"></i></div><div class="qm-pn">${o.bad}/${o.n}</div></div>`; }).join('');
    const rows = GRPS.map(g=>{ const cs = NCOLS.filter(c=>c.g===g); return cs.map((c, i)=>{ const o = D.st[c.k];
      return `<tr class="${sq.k===c.k ? 'on' : ''}" data-qmk="${c.k}">${i===0 ? `<td rowspan="${cs.length}" class="qm-gc">${esc(g)}</td>` : ''}<td>${esc(plain(c.h))}</td><td class="qm-sp">${String(c.spec ? c.spec() : '–').replace(/<br>/g, '<br>')}</td>
        <td class="num">${o.n || '–'}</td><td class="num">${o.n ? fx(o.sum / o.n) : '–'}</td><td class="num">${fx(o.min)}</td><td class="num">${fx(o.max)}</td>
        <td class="num ${o.bad ? 'bad' : ''}">${c.chk ? (o.n ? `${o.bad} <small>(${pct(o.bad, o.n)}%)</small>` : '–') : '<small>ไม่มีเกณฑ์</small>'}</td></tr>`; }).join(''); }).join('');
    const step = (d, t, l) => `<button type="button" class="qm-nv" ${d ? `data-qmday="${d}"` : 'disabled'} aria-label="${l}" title="${l}">${t}</button>`, di = days.indexOf(sq.day);
    const pick = sq.per==='day' ? (days.length ? `${step(days[di+1], '‹', 'เอกสารก่อนหน้า')}<select id="qmDay" aria-label="เอกสารที่อนุมัติแล้ว">${dayOpts(days, sq.day)}</select>${step(days[di-1], '›', 'เอกสารถัดไป')}` : '<b>–</b>')
      : sq.per==='mon' ? `<input type="month" id="qmMon" value="${sq.mon}" max="${today.slice(0,7)}">`
      : `<select id="qmYear">${yrs.map(y=>`<option ${y===sq.year ? 'selected' : ''}>${y}</option>`).join('')}</select>`;
    rel.innerHTML = `<div class="qm">
      <div class="qm-hd"><h2>แดชบอร์ดสรุปผล QC</h2><div class="grow"></div>
        <label class="qm-f"><span>ฟอร์ม</span><select id="qmForm">${SFORMS.map(f=>`<option value="${f.id}" ${f.id===sq.form ? 'selected' : ''}>${esc(f.code)} · ${esc(f.title)}</option>`).join('')}</select></label>
        <div class="qm-seg">${[['day','รายวัน'],['mon','รายเดือน'],['year','รายปี']].map(([k, t])=>`<button class="${sq.per===k ? 'on' : ''}" data-qmper="${k}">${t}</button>`).join('')}</div>
        <div class="qm-f"><span>${sq.per==='day' ? 'เอกสารวันที่' : sq.per==='mon' ? 'เดือน' : 'ปี'}</span>${pick}</div>
        ${sq.per!=='day' && D.ds.length ? `<div class="qm-f"><span>ดูรายวัน</span><select id="qmGo" aria-label="เลือกเอกสารเพื่อดูสรุปรายวัน"><option value="">เลือกเอกสาร (${D.ds.length} ใบ)</option>${dayOpts([...D.ds].reverse())}</select></div>` : ''}</div>
      <div class="qm-sub"><b class="mono">${esc(F.code)}</b> · ${esc(F.title)} · นับเฉพาะเอกสารที่หัวหน้าแผนก QC อนุมัติแล้ว</div>
      ${!D.ds.length ? `<div class="qm-p qm-dl0">${sq.per==='day' ? '' : esc(keyL(D.key)) + ' '}ยังไม่มีเอกสารที่หัวหน้าแผนก QC อนุมัติแล้ว</div></div>` : `<div class="qm-cap">ภาพรวม · ${esc(keyL(D.key))}</div>
      <div class="qm-ks">
        ${kpi('รอบตรวจที่มีผล', `${D.fill}<small>/${D.due}</small>`, `ครบ ${pct(D.fill, D.due)}% ของรอบที่ถึงเวลา`, D.due && D.fill < D.due ? 'warn' : '')}
        ${kpi('ค่าที่ตรวจทั้งหมด', D.nv.toLocaleString(), `${NCOLS.length} รายการตรวจ · ${GRPS.length} จุด`)}
        ${kpi('ไม่ผ่าน Spec.', D.nb, D.nv ? `${pct(D.nb, D.nv)}% ของค่าที่ตรวจ` : 'ยังไม่มีผล', D.nb ? 'bad' : '')}
        ${sq.per==='day' ? kpi('เอกสาร', '<span class="qm-ok">อนุมัติแล้ว</span>', `${esc(subOf(sq.day).mgBy || '')} · ${subOf(sq.day).mgAt ? elogTime(subOf(sq.day).mgAt) : ''}`)
          : kpi('เอกสารอนุมัติแล้ว', `${D.ds.length}<small> ใบ</small>`, D.wait ? `ยังไม่อนุมัติ ${D.wait} ใบ (ไม่นับรวม)` : 'อนุมัติครบทุกใบ')}
      </div>
      <div class="qm-cap">ผลตรวจ${perL()}</div>
      <div class="qm-grid">
        <div class="qm-p"><div class="qm-ph"><h3>ค่าเฉลี่ย${perL()}</h3><select id="qmK">${GRPS.map(g=>`<optgroup label="${esc(g)}">${NCOLS.filter(c=>c.g===g).map(c=>`<option value="${c.k}" ${c.k===sq.k ? 'selected' : ''}>${esc(g)} ${esc(plain(c.h))}</option>`).join('')}</optgroup>`).join('')}</select></div>
          <div class="qm-lg"><span><i class="g"></i>ผ่าน Spec.</span><span><i class="r"></i>มีค่าไม่ผ่าน</span><span><i class="l"></i>ค่าเฉลี่ย</span></div>${sumChart(D)}</div>
        <div class="qm-p"><div class="qm-ph"><h3>สถานะพารามิเตอร์</h3></div>${status}<div class="qm-note">แถบ = สัดส่วนค่าที่ไม่ผ่าน Spec. · ตัวเลข = ไม่ผ่าน / ที่ตรวจ</div></div>
      </div>
      <div class="qm-cap">สรุปผลตรวจในตาราง</div>
      <div class="qm-p"><div class="tbwrap"><table class="tb qm-tb"><thead><tr><th>จุดตรวจ</th><th>รายการ</th><th>Spec.</th><th class="num">จำนวนค่า</th><th class="num">เฉลี่ย</th><th class="num">ต่ำสุด</th><th class="num">สูงสุด</th><th class="num">ไม่ผ่าน Spec.</th></tr></thead><tbody>${rows}</tbody></table></div>
        <div class="qm-note">กดแถวเพื่อดูกราฟของรายการนั้น</div></div>
    </div>`}`;
    if (rel.dataset.qmb) return; rel.dataset.qmb = 1;
    const re = () => sumPage(rel);
    rel.addEventListener('click', e=>{ const p = e.target.closest('[data-qmper]'); if (p){ sq.per = p.dataset.qmper; return re(); }
      const dy = e.target.closest('[data-qmday]'); if (dy){ sq.day = dy.dataset.qmday; return re(); }
      const r = e.target.closest('[data-qmk]'); if (r){ sq.k = r.dataset.qmk; re(); const s = rel.querySelector('.qm-svg, .qm-empty'); if (s) s.scrollIntoView({ behavior:'smooth', block:'center' }); } });
    rel.addEventListener('change', e=>{ const t = e.target, v = t.value;
      if (t.id==='qmForm') sq.form = v; else if (t.id==='qmDay' && v) sq.day = v; else if (t.id==='qmGo' && v){ sq.per = 'day'; sq.day = v; } else if (t.id==='qmMon' && v) sq.mon = v; else if (t.id==='qmYear') sq.year = v; else if (t.id==='qmK') sq.k = v; else return;
      re(); });
  }
  const SUM_CSS = `
    .qi{display:flex;flex-direction:column;gap:12px;padding-bottom:10px}
    .qm{display:flex;flex-direction:column;gap:12px}
    .qm-hd{display:flex;align-items:center;gap:12px;flex-wrap:wrap}.qm-hd h2{margin:0;font-size:22px;color:var(--forest)}
    .qm-f{display:flex;align-items:center;gap:8px;font-size:14px;color:var(--muted)}.qm-f select,.qm-f input{height:42px;padding:0 12px;border:1px solid var(--line);border-radius:10px;font-size:14.5px;background:#fff;color:var(--ink);max-width:320px}
    .qm-seg{display:flex;background:#EEF0EC;border-radius:12px;padding:3px}.qm-seg button{min-height:38px;padding:0 16px;border:0;background:none;border-radius:9px;font:inherit;font-size:14px;color:#5E6B64;cursor:pointer}.qm-seg button.on{background:#fff;color:var(--forest);font-weight:700;box-shadow:0 1px 3px rgba(0,0,0,.08)}
    .qm-sub{font-size:13.5px;color:var(--muted)}
    .qm-cap{margin-top:6px;font-weight:700;font-size:14.5px;color:#5E6B64}
    .qm-ks{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px}
    .qm-k{background:#fff;border:1px solid var(--line);border-radius:16px;padding:16px;text-align:center;display:flex;flex-direction:column;gap:4px}.qm-k b{font-size:15.5px;color:var(--ink)}
    .qm-kv{font:700 38px/1.15 var(--mono, ui-monospace, monospace);color:#1E6B34}.qm-kv small{font-size:18px;color:var(--muted)}.qm-kv.bad{color:#C62828}.qm-kv.warn{color:#B86E00}.qm-k>small{font-size:13.5px;color:var(--muted)}
    .qm-grid{display:grid;grid-template-columns:minmax(0,1.7fr) minmax(0,1fr);gap:14px}
    .qm-p{background:#fff;border:1px solid var(--line);border-radius:16px;padding:16px 18px}
    .qm-ph{display:flex;align-items:center;gap:10px;justify-content:center;flex-wrap:wrap;margin-bottom:8px}.qm-ph h3{margin:0;font-size:17px}.qm-ph select{height:38px;border:1px solid var(--line);border-radius:10px;padding:0 10px;font-size:14px;background:#fff}
    .qm-lg{display:flex;gap:16px;justify-content:center;font-size:13px;color:#4B5A52;margin-bottom:4px}.qm-lg i{display:inline-block;width:12px;height:12px;border-radius:3px;margin-right:6px;vertical-align:-1px}.qm-lg i.g{background:#9BCB6C}.qm-lg i.r{background:#E57373}.qm-lg i.l{height:3px;background:#1E5631;vertical-align:3px}
    .qm-svg{width:100%;height:auto;display:block}.qm-g{stroke:#ECEEE9}.qm-ax{font-size:11.5px;fill:#7A847E}.qm-bg{fill:#9BCB6C}.qm-bb{fill:#E57373}.qm-ln{fill:none;stroke:#1E5631;stroke-width:2.2}.qm-dot{fill:#fff;stroke:#1E5631;stroke-width:2}.qm-lv{font-size:13px;font-weight:700;fill:#1E5631}
    .qm-empty{padding:60px 10px;text-align:center;color:var(--muted)}
    .qm-ps{display:grid;grid-template-columns:1fr auto;gap:4px 12px;align-items:center;margin:10px 0 14px}.qm-pt{grid-column:1/-1;display:flex;justify-content:space-between;gap:8px;font-size:14px}.qm-pt small{color:var(--muted);font-size:12px}
    .qm-pt b{font-size:13.5px;color:var(--muted);white-space:nowrap}.qm-pt b.ok{color:#1E6B34}.qm-pt b.warn{color:#B86E00}.qm-pt b.bad{color:#C62828}
    .qm-pb{height:18px;background:#F0F1EE;border-radius:4px;overflow:hidden}.qm-pb i{display:block;height:100%}.qm-pb i.warn{background:#D08A00}.qm-pb i.bad{background:#C62828}
    .qm-pn{font:700 14px var(--mono, ui-monospace, monospace);min-width:56px;text-align:right}
    .qm-note{font-size:12.5px;color:var(--muted);margin-top:6px}
    .qm-tb td,.qm-tb th{font-size:14px}.qm-tb .num{text-align:right;font-variant-numeric:tabular-nums}.qm-tb td.bad{color:#C62828;font-weight:700}.qm-tb td small{color:var(--muted);font-weight:400}
    .qm-tb .qm-gc{font-weight:700;color:var(--forest);background:#F7F9F5;vertical-align:top}.qm-tb .qm-sp{font-size:12.5px;color:var(--muted)}
    .qm-tb tr[data-qmk]{cursor:pointer}.qm-tb tr[data-qmk]:hover td{background:#F7FAF3}.qm-tb tr.on td:not(.qm-gc){background:#EEF6E5}
    .qm-ok{font-family:'Plex Thai',sans-serif;font-size:24px;line-height:44px}
    .qm-dl0{color:var(--muted);text-align:center;font-size:14px;padding:28px}
    .qm-nv{width:38px;height:42px;border:1px solid var(--line);border-radius:10px;background:#fff;font-size:18px;color:var(--ink);cursor:pointer}.qm-nv[disabled]{opacity:.35;cursor:default}
    @media (max-width:1100px){.qm-ks{grid-template-columns:repeat(2,minmax(0,1fr))}.qm-grid{grid-template-columns:1fr}}`;
  { const st = document.createElement('style'); st.textContent = SUM_CSS; document.head.appendChild(st); }

  /* เมนูแยกในแถบข้าง (เฉพาะ QC) · ไอคอนนาฬิกา */
  const ROUND_VIEW = { id:'qcround', label:'ตั้งรอบตรวจ', roles:['qc'], render: roundPage,
    icon:'<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2.5M9 2h6"/>' };
  const DOCS_VIEW = { id:'qcdocs', label:'เอกสาร QC', roles:['qc'], render: docsPage,
    icon:'<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h6"/>' };
  const RV_VIEW = { id:'qcreview', label:'เอกสารรอตรวจสอบ', roles:['qh','ad','qm'], render: rvPage,
    icon:'<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h6"/>' };
  const DASH_VIEW = { id:'qcdash', label:'แดชบอร์ด QC', roles:['qh','ad','qm'], render: dashPage,
    icon:'<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>' };
  const SUM_VIEW = { id:'qcsum', label:'แดชบอร์ด QC', roles:['qm'], render: sumPage,
    icon:'<path d="M3 21h18"/><path d="M6 17V11M11 17V6M16 17v-4M20 17V9"/>' };
  window.QC_EXT = { init, page, due: (d, h) => roundsOf(d).T104.includes(HOURS.indexOf(h)), open: m => { if (view==='qc' && qcMode===m) return; qcMode = m; setView('qc'); }, badCount, views: [DOCS_VIEW, RV_VIEW, ROUND_VIEW]   /* แดชบอร์ด QC เอาออกแล้ว (DASH_VIEW, SUM_VIEW ไม่ได้ใช้ · อยากได้คืนให้ใส่ SUM_VIEW ไว้ตัวแรก) */ };
})();

