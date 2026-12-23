/* =====================================================================
   head.js · ส่วนของหัวหน้างาน / หัวหน้าแผนก  (v2 · อิงระบบโรงแป้ง)
   ---------------------------------------------------------------------
   ขั้นตอนเอกสาร WIP1 (แบบเดียวกับใบ F-ST ของโรงแป้ง)
     ขั้น 1  หัวหน้างาน "ตรวจทาน" ทีละแถว (ชั่วโมง) บนใบ → ลายเซ็นขึ้นช่อง "ผู้ทบทวน"
             แก้ค่าในแถวได้ก่อนตรวจทาน ระบบเก็บประวัติการแก้ (แก้ N ครั้ง · เดิม → ใหม่)
             ตีกลับแถวให้พนักงานผู้บันทึกได้ (เลือกแถว + เหตุผล) → rows[h]._retSh
     ขั้น 2  หัวหน้าแผนก "งานรอลงนาม" → ตรวจใบ แล้ว
               - ลงนาม (ใส่ PIN) → ใบถูกล็อก หัวหน้างานแก้ไม่ได้อีก
               - ตีกลับ (เลือกแถว + เหตุผล) → แถวนั้นกลับไปให้หัวหน้างานตรวจทานใหม่
   ---------------------------------------------------------------------
   กติกา: แก้เฉพาะไฟล์นี้ · โค้ดอยู่ใน IIFE · เรียกฟังก์ชันไฟล์หลักเฉพาะตอนทำงาน
   ข้อมูลที่เพิ่ม (ไม่เปลี่ยนโครงสร้างเดิม):
     rows[h].reviewer          ชื่อหัวหน้างานที่ตรวจทาน (ฟิลด์เดิม)
     rows[h]._rvAt             เวลาตรวจทาน
     rows[h]._ret              { by, at, reason }  แถวที่หัวหน้าแผนกตีกลับ (ไปหัวหน้างาน)
     rows[h]._retSh            { by, at, reason, sig }  แถวที่หัวหน้างานตีกลับ (ไปพนักงาน)
     rows[h]._hist             [{ at, by, k, f, from, to }]  ประวัติการแก้โดยหัวหน้างาน
     store.headSign[date]      { st:'ok'|'ret', by, at, reason, rows, hist:[...] }
     store.headSent[date]      { by, at }  หัวหน้างานกด "ส่งหัวหน้าแผนก" (ลบเมื่อหัวหน้าแผนกตีกลับ)
   ===================================================================== */
(function(){
  'use strict';

  const DOCF = { get code(){ return typeof docCode==='function' ? docCode() : 'F-FR-XXX'; }, name:'บันทึกการควบคุม Work in-process 1' };   /* รหัสเอกสารแก้ได้ที่เมนู จัดการฟอร์มเอกสาร (ออฟฟิศ) */
  const STEPS = ['หัวหน้างานตรวจและส่ง', 'หัวหน้าแผนกตรวจ'];
  const GROUPS = { 1:'เวลา Run', 2:'T103 รับน้ำแป้ง', 3:'เอนไซม์ Alpha amylase', 4:'T104 ส่งออก', 5:'Recirculation', 6:'หมายเหตุ' };
  const st = { review:{ open:null, q:'', tab:'todo', day:'all', date:'', page:0 }, sign:{ open:null, q:'', tab:'hd', day:'today', date:'', page:0 }, home:{ date:'' } };

  /* ---------- ตัวช่วย ---------- */
  const SIGN = () => (store.headSign = store.headSign || {});
  const SENT = () => (store.headSent = store.headSent || {});   /* หัวหน้างานกดส่งใบให้หัวหน้าแผนก */
  const tlog = (...a) => { if (typeof docLog==='function') docLog(...a); };   /* ไทม์ไลน์เอกสาร (ไฟล์หลัก · เพิ่ม 21/12) */
  const rowsOf = d => getDoc(d).rows;
  const stamp = () => { const n = now(); return ymd(n)+'T'+n.toTimeString().slice(0,8); };
  const tfmt = at => at ? fmtDate(at.slice(0,10)) + ' ' + at.slice(11,16) : '–';
  const isHeadName = n => !!n && USERS.some(u=>u.name===n && (u.r==='sh' || u.r==='hd'));
  const rvd = r => !!r && isHeadName(r.reviewer) && !r._ret && !r._retSh;
  const role = () => { try { return myRole().id; } catch(e){ return ''; } };
  const isHd = () => role()==='hd';
  const isHead = () => role()==='hd' || role()==='sh';
  const rowSig = r => Object.keys(r||{}).filter(k=>!k.startsWith('_') && k!=='reviewer').sort().map(k=>k+'='+r[k]).join('|');
  const opFixed = r => !!(r && r._retSh && rowSig(r) !== r._retSh.sig);
  const needOne = r => !!(r._ret || r._retSh);   /* แถวที่ต้องตรวจทานทีละแถว */
  const editable = f => !f.calc && !['recorder','reviewer'].includes(f.k);

  function warnsOf(date, h){
    _date = date; const r = rowsOf(date)[h]; if (!hasData(r)) return [];
    return FIELDS.filter(f=>f.k!=='phqc' && warnOf(f, r, h)).map(f=>({ h, f:f.short, v:show(f, r, h), w:warnOf(f, r, h) }));
  }

  /* Office ตรวจและส่งต่อหัวหน้าแผนกแล้ว (docs[date].adFwd มาจากหน้าออฟฟิศในไฟล์หลัก) */
  const ofOk = date => !!((store.docs||{})[date]||{}).adFwd;
  /* สถานะเอกสารของวันผลิต */
  function info(date){
    const rows = rowsOf(date), hs = HOURS.filter(h=>hasData(rows[h]));
    if (!hs.length) return null;
    const pend = hs.filter(h=>!rvd(rows[h])), ret = hs.filter(h=>rows[h]._ret), retSh = hs.filter(h=>rows[h]._retSh);
    const sg = SIGN()[date], closed = date < curSlot().date;
    const warns = hs.flatMap(h=>warnsOf(date, h));
    const empty = closed ? HOURS.filter(h=>!hasData(rows[h])) : [];
    const sent = hs.map(h=>rows[h]._rvAt||'').sort().pop() || '';
    const people = [...new Set(hs.map(h=>rows[h].recorder).filter(Boolean))];
    const snd = SENT()[date] || null;
    let s = 'sh';
    if (sg && sg.st==='ok') s = 'signed';
    else if (ret.length) s = 'ret';
    else if (!pend.length) s = !snd ? 'send' : ofOk(date) ? 'hd' : 'of';   /* ส่งแล้ว → อยู่ที่ Office ก่อน · Office ส่งต่อแล้วจึงถึงหัวหน้าแผนก (รวมกับไฟล์หลัก 19/12) */
    return { date, rows, hs, pend, ret, retSh, sg, snd, closed, warns, empty, sent, people, s, step: s==='signed' ? 3 : s==='hd' || s==='of' ? 2 : 1 };
  }
  const allDocs = () => docDates().map(info).filter(Boolean);

  const ST = {
    sh:     x => `<span class="chip warn">${ico('pen')} รอตรวจ ${x.pend.length} แถว</span>`,
    send:   () => `<span class="chip lock">${ico('pen')} ตรวจครบ รอส่ง</span>`,
    ret:    x => `<span class="chip danger">« ตีกลับ ${x.ret.length} แถว</span>`,
    of:     () => `<span class="chip lock">${ico('send')} รอสำนักงานตรวจ</span>`,
    hd:     () => `<span class="chip hv-purple">${ico('sign')} รอหัวหน้าแผนกตรวจ</span>`,
    signed: () => `<span class="chip ok">${ico('ok')} ตรวจแล้ว (จบ)</span>`,
  };
  /* สถานะใบ (มุมขวาบนของหัวเอกสาร) · ไม่มีไอคอน */
  function stBig(x){
    const m = { sh:['w', `รอตรวจ ${x.pend.length} แถว`], send:['b', 'ตรวจครบ รอส่ง'], ret:['r', `ตีกลับ ${x.ret.length} แถว`], of:['b', 'รอสำนักงานตรวจ'], hd:['p', 'รอหัวหน้าแผนก'], signed:['g', 'เสร็จสมบูรณ์'] }[x.s] || ['', ''];
    return m[1] ? `<span class="hv-stbig ${m[0]}">${m[1]}</span>` : '';
  }
  /* สถานะใต้รหัสฟอร์ม · ข้อความสีอย่างเดียว ไม่มีกรอบ */
  function stTxt(x){
    if (x.s==='hd' && role()==='hd') return '<div class="hv-sttxt p">รอตรวจ</div>';
    { const w = waitOp(x).length; if (w && (x.s==='sh' || x.s==='ret')) return `<div class="hv-sttxt w">${x.pend.length > w ? `รอตรวจ ${x.pend.length-w} แถว` : 'รอพนักงานแก้'}</div><div class="hv-stsub">${x.pend.length > w ? `รอพนักงานแก้ ${w} แถว` : `${w} แถว`}</div>`; }
    const m = { sh:['w', `รอตรวจ ${x.pend.length} แถว`], send:['b', 'ตรวจครบ รอส่ง'], ret:['r', `ตีกลับ ${x.ret.length} แถว`], of:['b', 'รอสำนักงานตรวจ'], hd:['p', 'รอหัวหน้าแผนก'], signed:['g', 'เสร็จสมบูรณ์'] }[x.s] || ['', ''];
    return m[1] ? `<div class="hv-sttxt ${m[0]}">${m[1]}</div>` : '';
  }
  function ico(n){
    const p = { pen:'<path d="M4 20h4L19 9l-4-4L4 16z"/>', sign:'<path d="M3 17c3-6 5-6 6-2s3 4 5-1 4-3 7 1"/><path d="M3 21h18"/>', ok:'<path d="M5 12l5 5L20 7"/>',
      lock:'<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>', back:'<path d="M15 6l-6 6 6 6"/>', exp:'<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
    hist:'<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5M12 7v5l3 2"/>', x:'<path d="M6 6l12 12M18 6L6 18"/>', send:'<path d="M22 2L11 13"/><path d="M22 2l-7 20-4-9-9-4z"/>' }[n];
    return `<svg class="hv-i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
  }

  /* ---------- CSS ---------- */
  function css(){
    if (document.getElementById('headCss')) return;
    const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'https://fonts.googleapis.com/css2?family=Sriracha&display=swap'; document.head.appendChild(l);
    const s = document.createElement('style'); s.id = 'headCss';
    s.textContent = `
      /* ช่องกรอกอ่านง่าย: บังคับโหมดสว่าง (กันเบราว์เซอร์/หน้าต่างที่เปิดโหมดมืดทำช่องเป็นสีเทาทึบ) */
      html{color-scheme:light!important}
      .hv-pshd{overflow-x:auto}.hv-vis .hv-pshd table,.hv-pdfd .hv-pshd table{width:100%!important}.hv-pshd table{width:auto!important;min-width:0!important;margin:0 auto;border-collapse:collapse;font:12.5px 'Plex Thai',sans-serif!important;color:#1d2a20}
      .hv-pshd th{background:#F3F6F0!important;color:#5E6B61!important;text-align:left;font-weight:600!important;padding:5px 12px!important;font-size:12px!important;border-bottom:1px solid #E3E8DF;white-space:nowrap}
      .hv-pshd td{padding:5px 12px!important;border-top:1px solid #EEF1EC;font-size:12.5px!important;white-space:nowrap}.hv-pshd td *{font-size:12.5px!important}.hv-pshd td b{font-weight:600}
      .hv-vis{margin-bottom:14px}.hv-vis>div{background:none!important;padding:0!important}
      .hv-vis .hv-pn,.hv-vis .hv-kp{border-radius:12px!important;transition:transform .18s ease,box-shadow .18s ease,border-color .18s}
      .hv-vis .hv-pn{padding:14px 16px!important}
      .hv-vis .hv-kp{cursor:pointer}
      .hv-vis .hv-kp:hover{transform:translateY(-3px);box-shadow:0 8px 20px rgba(20,86,41,.12);border-color:#9CCB5B!important}
      .hv-vis .hv-kp:active,.hv-vis .hv-tap{transform:scale(.97)!important}
      .hv-vis .hv-pn:hover{box-shadow:0 6px 18px rgba(20,86,41,.08)}
      .hv-vis .hv-gr{transform-box:fill-box;transform-origin:bottom;animation:hvGrow .6s cubic-bezier(.2,.8,.2,1) both}
      .hv-vis .hv-gw{animation:hvGrowX .7s cubic-bezier(.2,.8,.2,1) both;transform-origin:left}
      .hv-vis .hv-seg{transition:transform .2s ease,opacity .2s;cursor:pointer;animation:hvFade .6s ease both}
      .hv-vis .hv-seg:hover,.hv-vis .hv-seg.on{transform:scale(1.07)}
      .hv-vis svg:has(.hv-seg:hover) .hv-seg:not(:hover){opacity:.45}
      .hv-vis .hv-sb{cursor:pointer;transition:opacity .2s}.hv-vis svg:has(.hv-sb:hover) .hv-sb:not(:hover){opacity:.4}
      .hv-vis .hv-hit{cursor:crosshair}.hv-vis .hv-hit:hover{fill:rgba(20,86,41,.07)}
      .hv-vis .hv-row{cursor:default;border-radius:6px;transition:background .15s;padding:2px 4px;margin:0 -4px}.hv-vis .hv-row:hover{background:#F3F7EF}
      @keyframes hvGrow{from{transform:scaleY(0)}}@keyframes hvGrowX{from{transform:scaleX(0)}}@keyframes hvFade{from{opacity:0}}
      #hvTip{position:fixed;z-index:90;pointer-events:none;background:#16301F;color:#fff;font:13px/1.45 'Plex Thai',sans-serif;padding:8px 11px;border-radius:8px;max-width:280px;box-shadow:0 8px 20px rgba(0,0,0,.2);opacity:0;transform:translateY(4px);transition:opacity .12s,transform .12s}
      #hvTip.on{opacity:1;transform:none}
      @media (prefers-reduced-motion:reduce){.hv-vis *{animation:none!important;transition:none!important}}
      .hv-vis .hv-shd table{font-size:13px}.hv-vis .hv-shd th,.hv-vis .hv-shd td{padding:6px 8px}
      .hv-filt .hv-rl{width:44px;height:44px;padding:0;justify-content:center;border-radius:10px}
      #v-sign #hvPaper table.xl tr:not(.rh-row) td:not(.bad){background:#fff!important}
      div.hv-xw table.xl td,div.hv-xw table.xl th{background:#fff!important}
      div.hv-xw table.xl td,div.hv-xw table.xl th,div.hv-xw table.xl td *,div.hv-xw table.xl th *{color:#000!important}
      div.hv-xw table.xl tbody td.bad,div.hv-xw table.xl tbody td.bad *{color:#FF0000!important}
      div.hv-xw table.xl tbody td.ok,div.hv-xw table.xl tbody td.ok *{color:#008000!important}
      div.hv-xw table.xl .sa,div.hv-xw table.xl .sb{position:static!important;left:auto!important}
      .hv-exps .hv-sign{background:var(--forest)!important;color:var(--accent)!important;border-color:var(--forest)!important;font-weight:700;padding:8px 16px;font-size:14.5px}
      .hv-exps .btn.hv-expb{background:#fff!important;color:var(--forest)!important;border:1.5px solid var(--forest)!important}
      .hv-exps .btn.hv-expb:hover{background:#EEF5E8!important}
      .hv-exps .btn.hv-expg{background:none;border-color:transparent;color:var(--muted);text-decoration:underline;padding:6px 8px}
      .hv-vsep{width:1px;height:26px;background:var(--line);margin:0 4px}
      .f19 .hsend.hv-idle{background:#E6EBE3;color:#7A867E;cursor:default}
      .f19 .hsend.hv-idle:hover{filter:none}
      .f19 .hsend.hv-edit{background:#fff;color:var(--forest);border:1.5px solid var(--forest)}
      .f19.hv-lock .sec .tg,.f19.hv-lock .sec .tpw{pointer-events:none}
      .setgrid textarea,.setgrid input,.setgrid select,.brands input{background-color:#fff;color:var(--ink)}
      .hv-i{width:15px;height:15px;flex:none;vertical-align:-2px}
      .chip.hv-purple{background:#EEEAFB;color:#5B45B0}
      .hv-crumb{font-size:13px;color:var(--muted);margin:2px 0 4px}
      .hv-h1{display:flex;align-items:flex-end;gap:12px;flex-wrap:wrap;margin-bottom:18px}
      .hv-h1 h2{margin:0;font-size:30px;line-height:1.15}.hv-h1 p{margin:6px 0 0;color:var(--muted)}.hv-h1 .grow{flex:1}
      .hv-box{padding:0;overflow:hidden}
      .hv-boxh{display:flex;align-items:center;gap:10px;padding:16px 20px;border-bottom:1px solid var(--line-soft)}
      .hv-boxh h3{margin:0;font-size:17px}.hv-boxh .grow{flex:1}
      .hv-cnt{background:var(--sunken);border-radius:999px;padding:2px 10px;font-size:13px;font-weight:700}
      .hv-filt{display:flex;gap:12px;flex-wrap:wrap;align-items:center;padding:14px 20px;background:var(--tint);border-bottom:1px solid var(--line-soft)}
      .hv-filt label{display:flex;flex-direction:column;gap:6px;font-size:13px;font-weight:600}
      .hv-filt input{border:1px solid var(--line);border-radius:10px;padding:10px 12px;font:inherit;min-width:260px;background:#fff}
      .hv-seg{display:flex;background:#fff;border:1px solid var(--line);border-radius:12px;padding:3px}
      .hv-seg button{border:0;background:transparent;font:inherit;font-size:14px;padding:7px 14px;border-radius:9px;cursor:pointer;color:var(--muted)}
      .hv-seg button.on{background:var(--forest);color:var(--accent);font-weight:600}
      .hv-tb td{vertical-align:middle}.hv-tb tr[data-hopen]{cursor:pointer}.hv-tb tr[data-hopen]:hover td{background:var(--tint)}
      .hv-tb .code{font-family:"Plex Mono",monospace;font-weight:600;color:var(--green)}.hv-tb .nm{font-size:13.5px}
      .hv-empty{padding:40px;text-align:center;color:var(--muted)}
      .hv-top{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
      .hv-stbig{font-size:15px;font-weight:700;border-radius:999px;padding:8px 16px;white-space:nowrap}
      .hv-stbig.w{background:#E0A21B;color:#fff}.hv-stbig.b{background:#145629;color:#fff}.hv-stbig.r{background:#D0473B;color:#fff}.hv-stbig.p{background:#5B3FA8;color:#fff}.hv-stbig.g{background:#E6F4EA;color:#1E6B3A}
      .hv-edc{background:#FFEE9E!important;box-shadow:inset 0 0 0 1px #D9B84A}
      .hv-fields .kv.hv-edf,.hv-fields label.hv-edf input,.hv-fields label.hv-edf select{background:#FFF8D6!important}
      .hv-hint{margin-top:6px;font-size:13.5px;color:#1D4C8F}
      .hv-exps{display:flex;gap:8px;align-items:center}.hv-sttxt{font-size:13.5px;font-weight:700;margin-top:3px}.hv-sttxt.w{color:#B7791F}.hv-sttxt.b{color:var(--forest)}.hv-sttxt.p{color:#6B46C1}.hv-sttxt.g{color:#2F855A}.hv-sttxt.r{color:#C53030}
      .hv-expb{background:#fff!important;color:var(--forest)!important;border:1.5px solid var(--forest)!important;font-weight:600}.hv-exps .btn,.btn.hv-expb{padding:6px 12px;font-size:13.5px;border-radius:10px}.hv-sttxt.ls{margin-top:0;font-size:13.5px;white-space:nowrap}.hv-stsub{font-size:12.5px;color:var(--muted);margin-top:2px}
      .hv-stbig.sm{font-size:13px;padding:4px 12px}
      .hv-top h2{margin:0;font-size:20px}.hv-top .grow{flex:1}
      .hv-codechip{font-family:"Plex Mono",monospace;font-size:13px;background:var(--sunken);border-radius:8px;padding:4px 9px}
      .hv-dh{padding:0 0 12px;margin-bottom:12px;border-bottom:1px solid var(--line)}
      .hv-row2{display:flex;align-items:center;gap:10px;flex-wrap:wrap}.hv-row2 .grow{flex:1}
      .hv-date{display:inline-flex;align-items:center;gap:8px;background:#F3F8E8;border:1px solid #DCE9C2;border-radius:12px;padding:9px 14px;color:var(--muted)}
      .hv-date b{font-size:19px;color:var(--ink)}
      .hv-grid2{display:grid;grid-template-columns:1fr 1fr;gap:14px}
      .hv-infob{background:#EAF2FD;border:1px solid #BDD3F2;border-radius:14px;padding:14px 18px;color:#1D4C8F;display:flex;flex-direction:column;gap:4px;justify-content:center;font-size:14px}
      .hv-infob b{font-size:15px}
      .hv-step{background:#FFF8E6;border:1px solid #F2D58A;border-radius:14px;padding:14px 18px;display:flex;align-items:center;gap:12px;flex-wrap:wrap}
      .hv-step.ok{background:var(--ok-bg);border-color:#B7DEC2}
      .hv-step .t{flex:1;min-width:220px}.hv-step h4{margin:0;font-size:16px}.hv-step p{margin:4px 0 8px;color:var(--muted);font-size:14px}
      .hv-dots{display:flex;align-items:center}
      .hv-dots i{width:26px;height:26px;border-radius:50%;border:2px solid var(--line);display:grid;place-items:center;font-style:normal;font-size:12.5px;font-weight:700;color:var(--muted);background:#fff}
      .hv-dots i.d{background:var(--leaf);border-color:var(--leaf);color:#fff}.hv-dots i.c{border-color:#E0A21B;color:#B07400}
      .hv-dots s{width:22px;height:2px;background:var(--line)}
      .hv-dots span{margin-left:10px;font-size:13px;color:var(--muted)}
      .btn.hv-ret{background:#FDECEC;border-color:#F3B4B4;color:#B42318}
      .btn.hv-sign{background:var(--forest);border-color:var(--forest);color:#fff}
      table.xl tr.hv-click{cursor:pointer}
      table.xl tr.hv-click:hover td{filter:brightness(.94)}
      
      table.xl td.hv-sigc{padding:0 2px}
      .hv-sig{font-family:"Sriracha",cursive;font-size:17px;color:#0E2A6B;white-space:nowrap}
      table.xl tr.hv-retr td{background:#FFF4F4!important}
      table.xl tr.hv-note td{text-align:left;font:13.5px "Plex Thai",sans-serif;padding:6px 12px;height:auto;border-color:#E9C9A8;background:#FFF6EC;color:#7A4A12;white-space:normal}
      table.xl tr.hv-note.r td{background:#FFF0F0;color:#B42318;border-color:#F0C0C0}
      table.xl tr.hv-note .more{margin-left:10px;cursor:pointer;text-decoration:underline}
      table.xl tr.hv-note ul{margin:6px 0 0;padding-left:20px}
      .hv-signs{display:grid;grid-template-columns:repeat(3,1fr);gap:40px;padding:46px 30px 10px;text-align:center;font-size:14px}
      .hv-signs div{border-top:1px solid #000;padding-top:6px;min-height:20px;position:relative}
      .hv-signs .hv-sig{position:absolute;left:0;right:0;top:-36px;font-size:22px}
      .hv-signs small{display:block;color:var(--muted);font-size:12px}
      #hvPop{position:fixed;inset:0;background:rgba(10,30,20,.45);display:flex;align-items:center;justify-content:center;z-index:70;padding:20px}
      #hvPop.hide{display:none}
      #hvPop .box{background:#fff;border-radius:20px;width:min(560px,100%);max-height:92vh;display:flex;flex-direction:column;box-shadow:0 20px 50px rgba(0,0,0,.25)}
      #hvPop .box.wide{width:min(760px,100%)}
      #hvPop .hd{padding:22px 80px 10px 26px;position:relative}
      #hvPop .hd small{font-family:"Plex Mono",monospace;font-size:12.5px;letter-spacing:.04em;color:var(--muted)}
      #hvPop .hd h3{margin:4px 0 0;font-size:24px}#hvPop .hd p{margin:6px 0 0;color:var(--muted);font-size:14px}
      #hvPop .xb{position:absolute;right:20px;top:20px;width:44px;height:44px;border-radius:12px;border:1px solid var(--line);background:#fff;display:grid;place-items:center;cursor:pointer}
      #hvPop .bd{padding:8px 26px 16px;overflow:auto}
      #hvPop .ft{display:flex;justify-content:flex-end;gap:10px;padding:14px 26px;border-top:1px solid var(--line-soft)}
      #hvPop .ft .btn{padding:12px 22px;font-size:15px}
      .hv-fg{margin-top:14px}.hv-fg h5{margin:0 0 8px;font-size:13px;color:var(--muted);font-weight:600}
      .hv-fields{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}
      .hv-fields label{display:flex;flex-direction:column;gap:4px;font-size:13.5px;font-weight:600}
      .hv-fields label em{font-style:normal;font-weight:400;font-size:11.5px;color:var(--muted)}
      .hv-fields input,.hv-fields select{border:1px solid var(--control);border-radius:10px;padding:10px;font:inherit;font-size:16px;text-align:center;background:#fff;min-width:0}
      .hv-fields input[readonly]{background:var(--sunken);border-color:transparent}
      .hv-fields input.ch,.hv-fields select.ch{border-color:#E0A21B;background:#FFF9EA}
      .hv-fields .calc{background:var(--sunken);border-radius:10px;padding:10px;text-align:center;font-family:"Plex Mono",monospace;font-size:15px;min-height:22px}
      .hv-fields .calc.bad,.hv-fields input.bad{color:var(--danger);font-weight:700}
      .hv-alert{border-radius:12px;padding:10px 14px;font-size:14px;margin-top:10px}
      .hv-alert.r{background:#FDECEC;color:#B42318}.hv-alert.y{background:#FFF3D6;color:#8A5A00}.hv-alert.b{background:#EAF2FD;color:#1D4C8F}
      .hv-sum{border:1px solid var(--line);border-radius:14px;padding:12px 16px;display:grid;grid-template-columns:120px 1fr;gap:8px 14px;font-size:14.5px}
      .hv-sum span{color:var(--muted)}.hv-sum .w{color:#9A5B00;font-weight:700}.hv-sum ul{margin:4px 0 0;padding-left:16px;color:#9A5B00;font-size:13.5px}
      .hv-sigbox{border:1px solid var(--line);border-radius:14px;height:110px;display:grid;place-items:center;margin-top:6px}
      .hv-sigbox .hv-sig{font-size:40px}
      .hv-pin{display:flex;align-items:center;gap:8px;border:1px solid var(--control);border-radius:12px;padding:4px 8px;width:240px;margin-top:6px}
      .hv-pin input{border:0;font:inherit;font-size:18px;letter-spacing:.3em;padding:8px;width:100%;outline:none}
      .hv-pick{border:1px solid var(--line);border-radius:14px;max-height:320px;overflow:auto;margin-top:8px}
      .hv-pick label{display:flex;gap:12px;padding:12px 14px;border-top:1px solid var(--line-soft);cursor:pointer}
      .hv-pick label:first-child{border-top:0}.hv-pick label.on{background:#E8F0FB}
      .hv-pick input{width:22px;height:22px;accent-color:var(--forest);flex:none;margin-top:2px}
      .hv-pick b{display:block;font-size:16px}.hv-pick small{color:var(--muted);font-size:13px}
      #hvPop textarea{width:100%;box-sizing:border-box;border:1px solid var(--control);border-radius:12px;padding:10px 12px;font:inherit;font-size:15px;resize:vertical}
      .nav a .hv-badge{margin-left:auto;background:#C2410C;color:#fff;border-radius:999px;font-size:11.5px;font-weight:700;padding:1px 8px;min-width:18px;text-align:center}
      .hv-banner{display:flex;align-items:center;gap:12px;padding:14px 18px;margin-bottom:16px;border-left:5px solid #E0A21B}
      .hv-banner.ok{border-left-color:var(--ok)}.hv-banner .grow{flex:1}
      .hv-banner b.n{font-size:24px;font-family:"Plex Mono",monospace;color:#B07400}
      .hv-q{border:1px solid var(--line);border-radius:10px;padding:9px 12px;font:inherit;font-size:15px;width:220px;background:#fff}
      .hv-q.wide{width:100%;box-sizing:border-box}
      .hv-tt h2{margin:0;font-size:19px}.hv-tt .muted{font-size:13.5px;margin-top:2px}
      .hv-top .btn.ghost{width:44px;height:44px;padding:0;justify-content:center}
      .hv-top .hv-back{width:38px;height:38px;flex:none;display:inline-flex;align-items:center;justify-content:center;padding:0;border-radius:50%;background:#fff;border:1px solid var(--line);color:var(--ink);cursor:pointer;box-shadow:0 1px 2px rgba(20,40,25,.08);transition:background .15s,color .15s,border-color .15s}
      .hv-top .hv-back:hover{background:var(--tint,#EEF4E6);border-color:var(--forest);color:var(--forest)}
      .hv-top .hv-back svg{width:18px;height:18px}
      .hv-cfm{padding:26px 26px 20px;text-align:center}
      .hv-cfm .ic{width:52px;height:52px;border-radius:50%;background:var(--tint,#EEF4E6);color:var(--forest);display:flex;align-items:center;justify-content:center;margin:0 auto 12px}
      .hv-cfm .ic svg{width:24px;height:24px}
      .hv-cfm h3{margin:0 0 6px;font-size:20px}
      .hv-cfm p{margin:0 0 18px;color:var(--muted);font-size:14.5px;line-height:1.6}
      .hv-cfm .bt{display:grid;grid-template-columns:1fr 1fr;gap:10px}.hv-cfm .bt .btn{justify-content:center}
      #hvPop .box:has(.hv-cfm){max-width:400px}
      .hv-bar{display:flex;align-items:center;gap:12px;flex-wrap:wrap;padding-top:12px;border-top:1px solid var(--line-soft);font-size:14px}
      .hv-bar .grow{flex:1}
      .hv-bar .linkbtn{border:0;background:none;font:inherit;font-size:14px;color:var(--green);text-decoration:underline;cursor:pointer;padding:6px}
      .hv-hint{background:#FFF8E6;border-radius:10px;padding:9px 14px;font-size:14px;color:#7A5200}
      .hv-hint.ok{background:var(--ok-bg);color:var(--ok)}
      .hv-fields.ro{grid-template-columns:repeat(4,minmax(0,1fr));gap:8px}
      .hv-fields .kv{background:var(--sunken);border-radius:10px;padding:8px 10px;display:flex;flex-direction:column;gap:2px;min-width:0}
      .hv-fields .kv span{font-size:12px;color:var(--muted)}.hv-fields .kv b{font-family:"Plex Mono",monospace;font-size:15px;overflow-wrap:anywhere}
      .hv-fields .kv.bad{background:#FDECEC}.hv-fields .kv.bad b{color:var(--danger)}.hv-fields .kv em{font-style:normal;font-size:11.5px;color:var(--danger)}
      #hvPop .ft .grow{flex:1}
      table.xl tr.hv-note td{padding:0;height:auto}
      table.xl tr.hv-note .in{position:sticky;left:0;display:inline-block;max-width:900px;padding:6px 12px}
      table.xl tr.hv-note.y td{background:#FFF8E1;color:#7A5200}
      html.hv-head .nav a[data-go="entry"],html.hv-head .nav a[data-go="dash"]{display:none!important}
      html.hv-sh .nav a[data-go="biz"]{display:none!important}
      html.hv-nop header.top .clock,html.hv-nop header.top .demo-tag{display:none!important}
      .hv-opret{border-left:5px solid var(--danger);padding:14px 18px;margin-bottom:16px}
      .hv-opret ul{margin:6px 0 0;padding-left:18px}.hv-opret li{margin:6px 0}.hv-opret li .btn{margin-left:8px;padding:4px 12px}
      .hstats.hv-2{grid-template-columns:repeat(2,minmax(0,1fr))}

      /* แบบรายงาน เรียบ ๆ (เฉพาะหน้าของหัวหน้า) */
      .hv-hm .card,#v-review .card,#v-sign .card{border-radius:6px;box-shadow:none}
      #v-review .chip,#v-sign .chip{background:none!important;padding:0;font-weight:600}
      #v-review .chip svg,#v-sign .chip svg{display:none}
      .hv-seg button{padding:6px 12px}
      /* แดชบอร์ดการผลิต (หน้าหลัก) แบบรายงานเรียบ เฉพาะหัวหน้า: ซ่อนป้ายแหล่งข้อมูล เลขหัวข้อ กราฟที่ซ้ำกับตาราง และการ์ดที่ซ้ำ */
      html.hv-head #v-biz .src,html.hv-head #v-biz .secno,html.hv-head #v-biz .lgd,html.hv-head #v-biz #bzBars,html.hv-head #v-biz .yb svg,html.hv-head #v-biz .tank .tb2,html.hv-head #v-biz .bznote{display:none!important}
      html.hv-head #v-biz .bzk{grid-template-columns:repeat(3,minmax(0,1fr))}
      html.hv-head #v-biz .bzk .k:nth-child(4),html.hv-head #v-biz .bzk .k:nth-child(5){display:none}
      html.hv-head #v-biz .bzk .k,html.hv-head #v-biz .card,html.hv-head #v-biz .pnode,html.hv-head #v-biz .tank{border:1px solid var(--line)!important;border-radius:6px;background:#fff;box-shadow:none}
      html.hv-head #v-biz .bzk .kv{font-size:24px}
      html.hv-head #v-biz .pnode.stock{color:var(--ink)}html.hv-head #v-biz .pnode.stock .pl,html.hv-head #v-biz .pnode.stock .pw,html.hv-head #v-biz .pnode.stock .pv small{color:var(--muted)}
      html.hv-head #v-biz .pnode .pv{font-size:20px}
      html.hv-head #v-biz .chip{background:none!important;padding:0;font-weight:600}
      html.hv-head #v-biz .yb{grid-template-columns:1fr auto}
      html.hv-head #v-biz .bzt{margin-top:0}
      html.hv-head #v-biz .tank.empty{border-style:dashed!important;background:#fff}
      /* ตัด T245/T104 ออกจากเส้นทาง TDS (ซ้ำกับสรุปผล WIP1) */
      html.hv-head #v-biz .pflow>:nth-child(-n+4){display:none}
      /* สรุปผล WIP1 ให้โครงเดียวกับแดชบอร์ดการผลิต */
      html.hv-head #v-sum .card,html.hv-head #v-sum .kpi,html.hv-head #v-sum .minis div{border:1px solid var(--line)!important;border-radius:6px;background:#fff;box-shadow:none}
      html.hv-head #v-sum .kpi.main{color:var(--ink)}html.hv-head #v-sum .kpi.main .kk,html.hv-head #v-sum .kpi.main .ks,html.hv-head #v-sum .kpi.main .kv small{color:var(--muted)}
      html.hv-head #v-sum .kpi .kv,html.hv-head #v-biz .bzk .kv{font-size:24px}
      html.hv-head #v-sum .kpi .kk,html.hv-head #v-biz .bzk .kt{font-size:13px;font-weight:700;color:var(--muted);letter-spacing:0;text-transform:none}
      html.hv-head #v-sum .kpis{gap:12px}
      html.hv-head #v-sum .verdict{border:1px solid var(--line)!important;border-radius:6px;background:#fff!important;padding:12px 16px}
      html.hv-head #v-sum .verdict .vi{width:12px;height:12px}
      html.hv-head #v-sum .verdict b{font-size:16px}
      html.hv-head #v-sum .chip{background:none!important;padding:0;font-weight:600}
      html.hv-head #v-sum .ooct .bar{display:none}
      html.hv-head #v-sum .ooct .act{background:none;padding:0}
      html.hv-head #v-sum .rpt{border-radius:6px;background:#fff}
      html.hv-head #v-sum .sumbar select,html.hv-head #v-biz .bzhead select{border-radius:6px}
      html.hv-head #v-sum h3,html.hv-head #v-biz h3{font-size:16px}
      .hv-crumb{font-size:13px;color:var(--muted);margin:0 0 2px}
      .hv-tiles{display:grid;gap:12px;margin-bottom:16px}
      .hv-tile{text-align:left;border:1px solid var(--line-soft);background:#fff;border-radius:14px;padding:14px 18px;display:flex;flex-direction:column;gap:4px;cursor:pointer;font:inherit;color:var(--ink)}
      .hv-tile .t{font-weight:600;font-size:14.5px}.hv-tile b{font:600 28px "Plex Mono",monospace;line-height:1.2}.hv-tile b small{font:400 13px "Plex Thai",sans-serif;margin-left:6px;color:var(--muted)}
      .hv-tile .s{font-size:13px;color:var(--muted)}
      .hv-why{font-size:12.5px;white-space:normal;max-width:340px;margin-top:2px}@media (max-width:760px){.hv-tiles{grid-template-columns:repeat(2,minmax(0,1fr))!important}}
      .hv-tile:hover{border-color:var(--strong)}
      .hv-tile.on{background:var(--forest);border-color:var(--forest);color:#fff}.hv-tile.on b{color:var(--accent)}.hv-tile.on .s,.hv-tile.on b small{color:#CFE3C4}
      .hv-older{display:flex;align-items:center;gap:12px;background:#FFF1D6;border:1px solid #F2C46B;border-radius:14px;padding:12px 18px;margin-bottom:16px;color:#8A5A00}
      .hv-older .grow{flex:1}
      .hv-filt input.hv-q{min-width:0}
      .hv-pg{display:flex;align-items:center;gap:8px;padding:12px 20px;border-top:1px solid var(--line-soft);font-size:13.5px}.hv-pg .grow{flex:1}
      .hv-tb .code{font-family:"Plex Mono",monospace;font-weight:600}
      .hv-backl{border:0;background:none;font:inherit;font-size:14px;color:var(--muted);cursor:pointer;padding:0;margin-bottom:14px}
      .hv-fl{font-weight:600;font-size:14px;margin-bottom:8px}
      .hv-zones{display:inline-flex;gap:4px;flex-wrap:wrap;background:#fff;border:1px solid var(--line-soft);border-radius:14px;padding:5px}
      .hv-zones button{border:0;background:none;font:inherit;font-size:14px;padding:8px 14px;border-radius:10px;cursor:pointer;color:var(--ink)}
      .hv-zones button .n{display:inline-block;background:var(--sunken);border-radius:7px;padding:1px 8px;margin-left:6px;font-size:13px}
      .hv-zones button.on{background:var(--forest);color:#fff;font-weight:600}.hv-zones button.on .n{background:rgba(255,255,255,.15);color:var(--accent)}
      .hv-fgh{display:flex;align-items:center;gap:10px;margin:22px 0 10px}.hv-fgh b{font-size:17px}
      .hv-fcards{display:grid;grid-template-columns:repeat(auto-fill,minmax(420px,1fr));gap:12px}
      .hv-fcard{display:flex;align-items:center;gap:14px;text-align:left;background:#fff;border:1px solid var(--line-soft);border-radius:16px;padding:18px 20px;font:inherit;cursor:pointer}
      .hv-fcard:hover{border-color:var(--strong)}
      .hv-fcard .ic{width:44px;height:44px;border-radius:12px;background:var(--sunken);display:grid;place-items:center;flex:none}
      .hv-fcard .tx{flex:1;display:flex;flex-direction:column;gap:4px}.hv-fcard .code{font-family:"Plex Mono",monospace;font-size:17px}
      .hv-fcard .tag{font-size:12px;border:1px solid var(--line);border-radius:8px;padding:2px 8px;color:var(--muted)}
      .hv-fcard .ar{width:36px;height:36px;border-radius:10px;background:var(--tint);display:grid;place-items:center}
      .hv-biz{display:flex;flex-direction:column;gap:14px}
      .hv-bhead{display:flex;align-items:center;gap:12px;flex-wrap:wrap}.hv-bhead h2{margin:0;font-size:20px}.hv-bhead .grow{flex:1}
      .hv-kts{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:12px}
      .hv-kt{background:#fff;border:1px solid var(--line);border-radius:6px;padding:12px 14px;display:flex;flex-direction:column;gap:4px}
      .hv-kt span{font-size:13px;font-weight:700;color:var(--muted)}.hv-kt b{font:600 24px "Plex Mono",monospace}.hv-kt b small{font:400 13px "Plex Thai",sans-serif;color:var(--muted);margin-left:4px}
      .hv-kt em{font-style:normal;font-size:12.5px;color:var(--muted)}
      .hv-bsec{padding:14px 16px;border-radius:6px}.hv-bsec h3{margin:0 0 10px;font-size:16px}.hv-bsec h3 .muted{font-weight:400;font-size:13px}
      .hv-num td:first-child{width:auto}.hv-num td,.hv-num th{white-space:nowrap}
      .hv-num td:not(:first-child),.hv-num th:not(:first-child){text-align:right}
      .hv-num td{font-family:"Plex Mono",monospace;font-size:13.5px}.hv-num td:first-child{font-family:inherit}
      .hv-kv tr.hv-tot td{font-weight:700;background:var(--sunken)}
      .hv-kv .warn{color:var(--warn);font-weight:600}
      @media (max-width:1100px){.hv-kts{grid-template-columns:repeat(3,minmax(0,1fr))}}
      .hv-shinfo{background:#EAF2FD;border:1px solid #BDD3F2;color:#1D4C8F;border-radius:12px;padding:10px 14px;font-size:14px}
      .hv-noteline{display:flex;gap:12px;align-items:center;border:1px dashed var(--line);border-radius:12px;padding:10px 14px;cursor:pointer;font-size:14px}
      .hv-noteline:hover{background:var(--tint)}.hv-noteline span:nth-child(2){flex:1}
      .hv-fab{position:fixed;right:28px;bottom:28px;z-index:30;background:#fff;border:1px solid var(--line);border-radius:16px;padding:14px 26px;font:inherit;font-size:17px;font-weight:600;box-shadow:0 8px 24px rgba(0,0,0,.15);cursor:pointer}
      .hv-ft2{display:grid!important;grid-template-columns:1fr 1fr;gap:12px}
      .btn.hv-ok{background:var(--accent);border-color:var(--accent);color:var(--accent-text);font-weight:700;justify-content:center}
      .hv-ft2 .btn{justify-content:center}
      .hv-retlink{display:block;margin:16px 0 0;border:0;background:none;color:var(--danger);font:inherit;font-size:14px;text-decoration:underline;cursor:pointer;padding:0}
      .hv-fields label em{color:var(--danger)}
      .hv-pick label[data-hpickrow]:hover{background:var(--tint)}
      .hv-steps{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}
      .hv-steps li{border:1px solid var(--line-soft);border-radius:12px;padding:10px 14px;display:flex;flex-direction:column;gap:3px;font-size:13.5px;color:var(--muted)}
      .hv-steps li b{color:var(--ink);font-size:14.5px}
      .hv-steps li.on{border-color:var(--forest);background:#F3F8E8;box-shadow:inset 4px 0 0 var(--forest)}
      .hv-steps li.ok b::after{content:" ✓";color:var(--ok)}
      .hv-steps li.warn{border-color:#F3B4B4;background:#FFF4F4}
      .hv-mk{font-style:normal;display:inline-block;width:16px;margin-right:2px;color:#B07400;font-weight:700}.hv-mk.ok{color:var(--ok)}
      /* หน้าเอกสารของหัวหน้า: ใบขาวทั้งหมด · แถวที่ตรวจแล้วเทาอ่อน · ช่องที่แก้ไขเหลือง · ค่าเกินเกณฑ์แดง */
      #hvPaper table.xl tr:not(.hv-note) td:not(.bad):not(.hv-edc){background:#fff!important}
      #hvPaper table.xl tr.hv-rok:not(.hv-note) td:not(.bad):not(.hv-edc){background:#EEF0ED!important}
      #hvPaper table.xl tr.rh-row td:not(.bad):not(.hv-edc){background:#FFF8EC!important}
      .hv-tap{font:12px "Plex Thai",sans-serif;color:#2F6FD0;white-space:nowrap}
      /* หัวหน้างาน: หน้าตรวจทานแบบหน้าพนักงาน */
      .hv-now{gap:16px}
      .hv-hrs{padding:14px 18px;margin-top:14px}
      .hv-hrsh{display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:10px}.hv-hrsh b{font-size:15px}.hv-hrsh .grow{flex:1}
      .hv-lg{display:inline-flex;align-items:center;gap:6px;font-size:12.5px;color:var(--muted)}.hv-lg i{width:12px;height:12px;border-radius:4px;margin-left:8px}
      .hv-lg i.pend,.hv-hr.pend{background:#FFE3A3;border-color:#D99A12}.hv-lg i.ok,.hv-hr.ok{background:#C9EBD1;border-color:#3E9B57}.hv-lg i.ret,.hv-hr.ret{background:#F9CDC8;border-color:#D0473B}.hv-lg i{border:1.5px solid}
      .hv-hrl{display:flex;flex-wrap:wrap;gap:8px}
      .hv-hr{position:relative;border:1.5px solid;border-radius:10px;padding:8px 12px;font:600 14px "Plex Mono",monospace;cursor:pointer;color:var(--ink);min-width:70px}
      .hv-hr.on{outline:3px solid var(--forest);outline-offset:1px}
      .hv-hr i{position:absolute;top:-8px;right:-6px;font:600 10px "Plex Thai",sans-serif;background:var(--ink);color:#fff;border-radius:99px;padding:1px 6px;font-style:normal}
      .f.hv-ch .in{border-color:#2F6FD0;background:#EEF4FD}.f.hv-ch .msg{color:#1D4C8F}
      .hv-docbar{padding:14px 18px;margin-top:18px;display:flex;flex-direction:column;gap:12px}
      .hv-docacts{display:flex;align-items:center;gap:12px;flex-wrap:wrap}.hv-docacts .grow{flex:1}
      .entry>.hv-alert{margin:0}
      /* ตัดช่องลายเซ็น (ผู้บันทึก/ผู้ทบทวน) ในเอกสารบนหน้าจอ */
      .page table.xl col:nth-child(44),.page table.xl col:nth-child(45){visibility:collapse}
      html.hv-nop #v-sum .sumbar [data-view]{display:none}
      .hv-dashx{display:flex;flex-direction:column;gap:14px;margin-top:18px}.hv-dashx .hv-bhead{display:none}
      .hv-dsec .hv-biz{display:flex;flex-direction:column;gap:14px}
      .hv-ordr{display:flex;align-items:center;gap:10px;padding:8px 0;border-top:1px solid var(--line-soft)}.hv-ordr .grow{flex:1}
      .hv-ordr .no{width:24px;height:24px;border-radius:7px;background:var(--forest);color:var(--accent);font-size:12.5px;display:grid;place-items:center;font-weight:700}
      .hv-ordr .btn{padding:4px 12px}
      .hv-g2{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:14px;align-items:start}.hv-col{display:flex;flex-direction:column;gap:14px}
      .hv-bigs{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:10px}
      .hv-big{border:1px solid var(--line);border-radius:6px;padding:10px 14px;display:flex;flex-direction:column;gap:2px}
      .hv-big span{font-size:13px;font-weight:700;color:var(--muted)}.hv-big b{font:600 26px "Plex Mono",monospace;color:var(--ink)}.hv-big em{font-style:normal;font-size:12px;color:var(--muted)}
      .hv-chart{width:100%;height:auto;display:block}
      .hv-dlrec{display:flex;flex-wrap:wrap;gap:6px 14px;font-size:13.5px;padding:12px 0 4px;color:var(--muted)}.hv-dlrec b{color:var(--ink)}
      .hv-dlt{width:100%;border-collapse:collapse;margin-top:8px;font-size:14px}.hv-dlt th{text-align:left;font-size:12.5px;font-weight:600;color:var(--muted);padding:8px 10px;border-bottom:1px solid var(--line)}
      .hv-dlt td{padding:10px;border-bottom:1px solid var(--line);vertical-align:top}.hv-dlt tr:last-child td{border-bottom:0}
      .hv-dlt td.t{font-weight:600;white-space:nowrap;width:90px}.hv-dlt small{display:block;font-size:12px;color:var(--muted);font-weight:400;margin-top:2px}
      .hv-dlt td:nth-child(2){width:320px}.hv-dlt .a{display:inline;margin-left:8px}.hv-dlt td:nth-child(3){width:170px}
      .hv-dlt .d .c span{color:var(--muted)}.hv-dlt .d s{color:#8A8F86}.hv-dlt .d ins{text-decoration:none;font-weight:600;background:#FFF6C9;padding:0 4px;border-radius:4px}.hv-dlt .d .n{margin-top:2px}.hv-dlt .d .c+.n{margin-top:4px}
      .hv-dlt tr.hl td{background:#FFFBE6}@media (max-width:760px){.hv-dlt tr.hl{background:#FFFBE6}.hv-dlt tr.hl td{background:none}}
      @media (max-width:760px){.hv-dlt thead{display:none}.hv-dlt,.hv-dlt tbody,.hv-dlt tr,.hv-dlt td{display:block;width:auto!important}.hv-dlt tr{display:grid;grid-template-columns:64px minmax(0,1fr);gap:2px 10px;padding:10px 0;border-bottom:1px solid var(--line)}
        .hv-dlt td{border:0!important;padding:0!important}.hv-dlt td.t{grid-row:1 / 4}.hv-dlt td.d.e{display:none}.hv-dlt td:nth-child(3) small{display:inline;margin-left:6px}}
      .hv-rban{display:flex;align-items:center;gap:14px;background:#FDECEC;border:1px solid #F3C4C0;border-radius:14px;padding:14px 18px;margin-bottom:12px;color:#7A2B21}.hv-rban>div{flex:1}.hv-rban b{color:#B42318}.hv-rban>div>div{margin-top:4px;font-size:14px}
      .hv-dcard{display:flex;align-items:center;gap:14px;flex-wrap:wrap;padding:14px 18px;margin-bottom:12px}.hv-dcard h2{margin:0;font-size:22px}.hv-dcard .grow{flex:1}.hv-dcard .hv-exps{flex-wrap:wrap;row-gap:8px}.hv-dcard .hv-back{width:48px;height:48px;border:1px solid var(--line);border-radius:12px;background:#fff;display:grid;place-items:center}.hv-steps .grow{flex:1}.hv-dcard .muted{font-size:13.5px;margin-top:2px}
      .hv-dcnt{border-left:1px solid var(--line);padding-left:16px;text-align:right;line-height:1.2}.hv-dcnt small{display:block;font-size:12.5px;color:var(--muted)}.hv-dcnt b{font-size:22px}.hv-dcnt span{font-size:13px;color:var(--muted)}
      .hv-scard{padding:14px 18px;margin-bottom:12px}.hv-steps{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
      .hv-steps .st{display:flex;align-items:center;gap:8px;font-weight:600;font-size:14px}.hv-steps .st i{width:28px;height:28px;border-radius:50%;display:grid;place-items:center;font-style:normal;border:2px solid #9AA095;color:#5B6157;font-size:13px}
      .hv-steps .st.d i{background:var(--forest);border-color:var(--forest);color:#fff}.hv-steps .st.c i{background:#2F6FDB;border-color:#2F6FDB;color:#fff}.hv-steps .st.c>span{color:#2F6FDB}.hv-steps .st small{display:block;font-size:11.5px;font-weight:400;color:var(--muted)}
      .hv-steps>s{flex:0 1 50px;height:2px;background:var(--line);text-decoration:none}
      .hv-schip{font-size:13px;font-weight:600;padding:5px 12px;border-radius:999px;background:#EEF0EB;color:#5B6157}.hv-schip.r{background:#FDE2DF;color:#B42318}
      .hv-dhist{margin-top:12px;border-top:1px dashed var(--line);padding-top:10px}.hv-dhist summary{cursor:pointer;font-size:14px;color:#5B6157;font-weight:600}
      .hv-dhist ul{list-style:none;margin:8px 0 0;padding:0 0 0 18px;border-left:2px solid var(--line);margin-left:6px}
      .hv-dhist li{position:relative;display:grid;grid-template-columns:150px minmax(0,1fr);gap:14px;padding:7px 6px;font-size:14px;border-radius:6px}
      .hv-dhist li::before{content:"";position:absolute;left:-25px;top:13px;width:10px;height:10px;border-radius:50%;background:#A3A89E}.hv-dhist li.r::before{background:#C53030}.hv-dhist li.b::before{background:var(--forest)}.hv-dhist li.y::before{background:#D69E2E}
      .hv-dch{display:grid;grid-template-columns:auto minmax(0,1fr);gap:2px 12px;margin-top:6px;padding:8px 12px;background:#FAFBF7;border:1px solid var(--line);border-radius:8px;font-size:13.5px;width:fit-content;min-width:260px;max-width:100%}
      .hv-dch .f{grid-column:1 / -1;font-weight:600;margin-bottom:2px}.hv-dch .l{color:var(--muted)}.hv-dch .o{color:#5B6157}.hv-dch b{font-weight:600;color:var(--forest)}
      .hv-dhist .t{color:var(--muted)}.hv-dhist b.r{color:#C53030}.hv-dhist .n{font-size:13px;color:#5B6157;margin-top:3px}.hv-dhist li.hl{background:#FFFBE6}
      @media (max-width:760px){.hv-dhist li{grid-template-columns:1fr;gap:2px}.hv-dcnt{border:0;padding:0;text-align:left}.hv-steps>s{display:none}.hv-rban{flex-direction:column;align-items:stretch}}
      table.xl tr.hv-note.e .in{display:block;width:min(1060px,calc(100vw - 340px));max-width:none;padding:0}@media (max-width:900px){table.xl tr.hv-note.e .in{width:calc(100vw - 130px)}}
      table.xl tr.hv-note.e td{background:#fff;border-color:#E3C9A6;color:var(--ink);padding:0}
      .hv-eb{font:14px "Plex Thai",sans-serif;text-align:left}.hv-ebh{all:unset;box-sizing:border-box;display:flex;align-items:center;gap:8px;width:100%;padding:8px 14px;background:#FFF6EC;cursor:pointer;color:#7A4A12}
      .hv-ebh svg{width:16px;height:16px}.hv-ebh s,.hv-ebb s{color:#8A8F86}.hv-ebh b,.hv-ebb b{color:var(--forest)}.hv-ebh .grow{flex:1}.hv-ebh .t{font-weight:600;white-space:nowrap}.hv-ebh .c{display:none}.hv-eb.on .hv-ebh .o{display:none}.hv-eb.on .hv-ebh .c{display:inline}
      .hv-ebb{display:none;padding:4px 14px 0}.hv-eb.on .hv-ebb{display:block}
      .hv-ebb .it{display:grid;grid-template-columns:14px 1fr;gap:10px;padding:10px 0;border-bottom:1px solid var(--line)}.hv-ebb .it>i{width:10px;height:10px;border-radius:50%;background:#C98A3C;margin-top:6px}
      .hv-ebb .m{font-size:13.5px;color:#5B6157}.hv-ebb .c{font-size:15px;margin-top:3px}.hv-ebb .fr{padding:10px 0 12px 24px;font-size:13.5px;color:#5B6157}
      .hv-afd{font-size:12px;font-weight:700;color:var(--muted);margin:10px 0 4px}.hv-afd:first-child{margin-top:0}
      .hv-af{list-style:none;margin:0;padding:0}.hv-af li{display:grid;grid-template-columns:24px minmax(0,1fr);gap:10px;padding:9px 6px;border-bottom:1px solid var(--line);border-radius:6px}.hv-af li:last-child{border-bottom:0}
      .hv-af .av{width:24px;height:24px;border-radius:50%;display:grid;place-items:center;font-size:12px;font-weight:700;background:#E8F1E0;color:#2F5B17}
      .hv-af li.b .av{background:#E3ECF8;color:#24518F}.hv-af li.r .av{background:#FDE2DF;color:#A0281C}.hv-af li.y .av{background:#FFF1C2;color:#7A5A00}
      .hv-af .s{display:flex;align-items:baseline;gap:8px;font-size:13.5px}.hv-af .s b{font-weight:600}.hv-af .tm{margin-left:auto;font-size:12.5px;color:var(--muted)}
      .hv-af .by{font-size:12.5px;color:var(--muted);margin-top:1px}
      .hv-af .ch{font-size:12.5px;margin-top:4px;cursor:pointer}.hv-af .ch:hover{text-decoration:underline}.hv-af .ch s{color:#8A8F86}.hv-af .ch b{font-weight:600}
      .hv-af .q{font-size:12.5px;color:#4A5046;margin-top:3px}
      .hv-chf{display:block;font-weight:600;color:var(--ink)}.hv-chl{display:block;padding-left:10px}.hv-af .ch+.ch,.hv-hchg div+div{margin-top:5px}.hv-af li.hl{background:#FFFBE6}.hv-lgn{font-weight:600;margin-left:2px;color:var(--muted)}
      .hv-lgd{display:flex;gap:16px;font-size:13px;color:var(--muted);margin-bottom:6px}.hv-lgd i{display:inline-block;width:12px;height:12px;border-radius:3px;margin-right:6px;vertical-align:-1px}
      .hv-pb{display:inline-block;vertical-align:middle;width:140px;height:12px;border-radius:99px;background:#E8ECE5;overflow:hidden}.hv-pb i{display:block;height:100%;border-radius:99px}
      .hv-pbv{display:inline-block;width:44px;text-align:right;margin-left:8px;font:600 13px "Plex Mono",monospace}
      .hv-tp{display:grid;grid-template-columns:80px 1fr auto;align-items:center;gap:10px;padding:6px 0;font-size:14px}.hv-tp>span{font-weight:600}.hv-tp>div{display:flex;align-items:center}.hv-tp .hv-pb{flex:1;width:auto}.hv-tp em{font-style:normal;font-size:12.5px}
      @media (max-width:1100px){.hv-g2{grid-template-columns:1fr}}
      .hv-tks{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:10px}
      .hv-tk{border:1px solid var(--line);border-radius:8px;padding:8px 10px;display:flex;flex-direction:column;gap:6px;background:#fff}
      .hv-tk.dim{opacity:.3}
      .hv-tkh{display:flex;justify-content:space-between;align-items:baseline;font-size:13px}.hv-tkh span{color:var(--muted);font-size:12px}
      .hv-tk.pull .hv-tkh span{color:#B07400;font-weight:600}
      .hv-tkb{position:relative;height:70px;border:2px solid #9AA596;border-top-width:1px;border-radius:4px 4px 12px 12px;background:#F4F6F2;overflow:hidden}
      .hv-tkb i{position:absolute;left:0;right:0;bottom:0;background:#9CCB5B}
      .hv-tk.pull .hv-tkb i{background:#E0A21B}.hv-tk.full .hv-tkb i{background:#D0473B}
      .hv-tkb em{position:absolute;inset:0;display:grid;place-items:center;font:600 14px "Plex Mono",monospace;font-style:normal;color:var(--ink)}
      .hv-tk.empty .hv-tkb{border-style:dashed}
      .hv-tkr{display:flex;align-items:center;gap:10px}.hv-tsv{flex:none;overflow:visible}
      .hv-tki{display:flex;flex-direction:column;gap:2px;font-size:12px;color:var(--muted);min-width:0;white-space:nowrap;overflow:hidden}.hv-tki span{overflow:hidden;text-overflow:ellipsis}.hv-tki b{font-size:18px;color:var(--ink)}.hv-tki .mono{color:var(--ink)}
      .hv-tlq{animation:hvFade .7s ease both}
      .hv-tk{transition:transform .18s,box-shadow .18s}.hv-tk:hover{transform:translateY(-2px);box-shadow:0 6px 16px rgba(20,86,41,.1)}
      .hv-tkf{font-size:12.5px;color:var(--muted);line-height:1.35}.hv-tkf .mono{color:var(--ink);font-weight:600}
      .hv-tkl{font-size:12.5px;color:var(--muted);margin-top:10px}
      @media (max-width:1100px){.hv-tks{grid-template-columns:repeat(4,minmax(0,1fr))}}
      .hv-leg{display:flex;flex-wrap:wrap;align-items:center;gap:8px 18px;font-size:13.5px;margin:0 0 12px;padding:8px 12px;background:var(--sunken);border-radius:8px}
      .hv-leg i{display:inline-block;width:14px;height:14px;border-radius:4px;margin-right:6px;vertical-align:-2px}.hv-leg i.e{border:2px dashed #9AA596;background:#F4F6F2}
      .hv-leg .muted{font-size:12.5px}
      .hv-dot{display:inline-block;width:9px;height:9px;border-radius:50%;margin-right:5px;vertical-align:0;background:#9CCB5B}
      .hv-dot.pull{background:#E0A21B}.hv-dot.full{background:#D0473B}.hv-dot.empty{background:#fff;border:1.5px dashed #9AA596}
      .hv-ks{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:12px}
      .hv-k{background:#fff;border:1px solid var(--line);border-radius:8px;padding:12px 14px;display:flex;flex-direction:column;gap:4px}
      .hv-k .t{font-size:13px;font-weight:700;color:var(--muted);display:flex;justify-content:space-between;gap:6px;align-items:flex-start}
      .hv-k b{font:600 26px "Plex Mono",monospace;color:var(--ink)}.hv-k b small{font:400 13px "Plex Thai",sans-serif;color:var(--muted);margin-left:4px}.hv-k em{font-style:normal;font-size:12.5px;color:var(--muted)}
      .hv-st{font-size:11.5px;font-weight:700;border-radius:99px;padding:1px 8px;white-space:nowrap}.hv-st.ok{background:#E3F2E6;color:#1E7A3C}.hv-st.bad{background:#FDECEC;color:#B42318}
      .hv-flow{display:flex;align-items:stretch;gap:6px}.hv-fn{flex:1;border:1px solid var(--line);border-radius:8px;padding:10px 12px;display:flex;flex-direction:column;gap:2px;min-width:0}
      .hv-fn span{font-size:12.5px;font-weight:700;color:var(--muted)}.hv-fn b{font:600 20px "Plex Mono",monospace}.hv-fn em{font-style:normal;font-size:12px;color:var(--muted)}
      .hv-fa{display:grid;place-items:center;color:var(--muted);font-size:18px}
      .hv-dashx .hv-g2{grid-template-columns:minmax(0,1fr) minmax(0,1.4fr)}.hv-dashx .hv-g2>.card{margin:0}.hv-chw{max-width:820px}
      .hv-eq{display:flex;align-items:stretch;gap:10px}.hv-eq>.hv-k{flex:1}.hv-eq>span{align-self:center;font:600 22px 'Plex Mono',monospace;color:var(--muted)}
      .hv-oocw .card{margin-top:12px}
      .hv-dashx .ooct tr.actr{display:none}
      .hv-tyt{margin-top:14px}.hv-tyt tr.hv-tot td{border-top:2px solid var(--line);font-weight:700}
      .hv-al{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:8px}.hv-al li{border-radius:8px;padding:8px 12px;font-size:13.5px;border-left:4px solid}
      .hv-al li.r{background:#FDF1F0;border-color:#D0473B;color:#8E1F16}.hv-al li.y{background:#FFF7E6;border-color:#E0A21B;color:#7A5200}
      @media (max-width:1200px){.hv-ks{grid-template-columns:repeat(3,minmax(0,1fr))}.hv-g3{grid-template-columns:1fr!important}.hv-flow{flex-wrap:wrap}}
      #hvPop .btn[disabled]{opacity:.45;cursor:not-allowed}
      /* หน้าแรกแบบเรียบ */
      .hv-hm{display:flex;flex-direction:column;gap:12px;max-width:980px}
      .hv-hm .card{padding:14px 16px}
      .hv-hm h3{margin:0 0 10px;font-size:15.5px;font-weight:700}
      .hv-hm .lbl{font-size:12.5px;color:var(--muted);margin-bottom:6px}
      .hv-hm .dt{display:flex;gap:10px;align-items:center;flex-wrap:wrap}
      .hv-hm .dt input{width:200px}
      .hv-hm .stl{font-size:13px;color:var(--muted);margin-top:10px}
      .hv-kv{width:100%;border-collapse:collapse;font-size:13.5px}
      .hv-kv td,.hv-kv th{border:1px solid var(--line);padding:6px 9px;text-align:left;font-weight:400;vertical-align:top}
      .hv-kv td:first-child{width:50%}
      .hv-kv th{background:var(--head);color:var(--ink);font-weight:600}
      .hv-kv .bad{color:var(--danger);font-weight:600}.hv-kv .ok{color:var(--ok)}
      .hv-kv tr[data-hgoto]{cursor:pointer}.hv-kv tr[data-hgoto]:hover td{background:var(--tint)}
      .hv-none{font-size:13px;color:var(--muted)}
      .hv-nts{display:grid;gap:8px}
      .hv-ftw{grid-column:1/-1;border:0;background:#FFF1EF;color:var(--danger);font-family:inherit;font-size:14px;font-weight:600;border-radius:8px;padding:8px 10px;cursor:pointer;text-align:center}.hv-ftw.hide{display:none}
      .hv-nt{border:1px solid var(--line);border-radius:10px;padding:8px 12px;background:#fff}
      .hv-nt>span{display:block;font-size:12.5px;font-weight:600;color:var(--muted);margin-bottom:3px}
      .hv-nt>div{font-size:14px;white-space:pre-wrap}
      .hv-nt.e{background:#FFFBEA;border-color:#F0DC9A}.hv-lg+.hv-lg{margin-top:3px}.hv-lg b{font-weight:600}
      .hv-nt.hide{display:none}
      .hv-ednew textarea{width:100%;box-sizing:border-box;font:inherit;border:1px solid var(--line);border-radius:8px;padding:7px 10px}
      .hv-edwarn{display:none;font-style:normal;color:var(--danger);font-size:13px;font-weight:600;margin-top:4px}
      .hv-ednew.bad{border-color:var(--danger);background:#FFF5F4}
      .hv-ednew.bad textarea{border-color:var(--danger)}
      .hv-ednew.bad .hv-edwarn{display:block}
      .dtl li.hl{background:#FFFBE6;border-radius:6px}
      @media (max-width:640px){:is(#v-review,#v-sign) .qcbar .qct{min-width:0;flex:1 1 100%}}
      /* หน้าต่างแถวแบบเดียวกับหน้าตรวจสอบของพนักงาน (23/12) */
      #hvPop .box.hv-rv{width:min(880px,100%)}
      #hvPop .hv-rv .hd{padding:20px 24px 12px;border-bottom:1px solid var(--line-soft)}#hvPop .hv-rv .hd h3{margin:0;font-size:20px}#hvPop .hv-rv .hd p{margin:4px 0 0;font-size:13.5px}#hvPop .hv-rv .bd{padding:14px 24px 18px;background:#F6F8F4}
      #hvPop .hv-rv .rban{display:flex;align-items:center;gap:12px;padding:12px 16px;border-radius:14px;background:#E9F3E1;border:1px solid #D3E6C6}#hvPop .hv-rv .rban .ri{width:32px;height:32px;border-radius:50%;display:grid;place-items:center;font-weight:700;background:var(--forest);color:var(--accent);flex:none}#hvPop .hv-rv .rban .rt{display:flex;flex-direction:column;line-height:1.35}#hvPop .hv-rv .rban .rt b{font-size:15px;color:var(--forest)}#hvPop .hv-rv .rban .rt span{font-size:12.5px;color:var(--muted)}
      #hvPop .hv-rv .rban.miss{background:var(--warn-bg);border-color:#F2D9A8}#hvPop .hv-rv .rban.miss .ri{background:var(--warn);color:#fff}#hvPop .hv-rv .rban.miss .rt b{color:var(--warn)}#hvPop .hv-rv .rban.bad{background:var(--danger-bg);border-color:#F3C4BD}#hvPop .hv-rv .rban.bad .ri{background:var(--danger);color:#fff}#hvPop .hv-rv .rban.bad .rt b{color:var(--danger)}
      #hvPop .hv-rv .grp{margin-top:12px;border:1px solid var(--line-soft);border-radius:14px;overflow:hidden;background:#fff}#hvPop .hv-rv .gh{display:flex;align-items:center;gap:8px;font-weight:600;padding:10px 14px;border-bottom:1px solid var(--line-soft);min-height:32px}#hvPop .hv-rv .gh .no{width:24px;height:24px;border-radius:50%;background:var(--forest);color:var(--accent);display:grid;place-items:center;font-size:12.5px}#hvPop .hv-rv .gh small{margin-left:auto;font:400 12.5px "Plex Thai",sans-serif;letter-spacing:0;color:var(--muted)}
      #hvPop .hv-rv .tg{font-size:12px;font-weight:600;border-radius:99px;padding:2px 10px}#hvPop .hv-rv .tg.ok{background:var(--ok-bg);color:var(--ok)}#hvPop .hv-rv .tg.miss{background:var(--warn-bg);color:var(--warn)}#hvPop .hv-rv .tg.bad{background:var(--danger-bg);color:var(--danger)}
      #hvPop .hv-rv .rvedit{all:unset;box-sizing:border-box;margin-left:auto;cursor:pointer;display:inline-flex;align-items:center;gap:6px;height:32px;padding:0 14px;border-radius:999px;border:1.5px solid var(--forest);color:var(--forest);font-size:13.5px;font-weight:600;background:#fff}#hvPop .hv-rv .rvedit:hover,#hvPop .hv-rv .rvedit:focus-visible{background:var(--forest);color:#fff}
      #hvPop .hv-rv .rr{display:grid;grid-template-columns:150px minmax(0,1fr);border-top:1px solid var(--line-soft)}#hvPop .hv-rv .rr:first-child{border-top:0}#hvPop .hv-rv .rr.hide,#hvPop .hv-rv .rc.hide,#hvPop .hv-rv .grp.hide{display:none}#hvPop .hv-rv .rh{background:#F4F7F1;padding:10px 14px;font-size:14px;font-weight:600;color:var(--forest);border-right:1px solid var(--line-soft);display:flex;align-items:center}#hvPop .hv-rv .rcs{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px 12px;padding:10px 14px}
      #hvPop .hv-rv .rc{display:flex;flex-direction:column;gap:4px;min-width:0}#hvPop .hv-rv .rl2{font-size:12.5px;color:var(--muted)}#hvPop .hv-rv .rv{display:flex;align-items:center;justify-content:space-between;gap:6px;box-sizing:border-box;height:40px;padding:0 12px;border-radius:10px;background:#F6F8F4;border:1px solid #E2E8DD}#hvPop .hv-rv .rv b{font-size:15px;font-weight:600;color:var(--ink);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#hvPop .hv-rv .rv i{font-style:normal;font-size:12px;color:var(--muted);white-space:nowrap}#hvPop .hv-rv .rc em{font-style:normal;font-size:11.5px;color:var(--danger);line-height:1.3}#hvPop .hv-rv .rc em:empty{display:none}
      #hvPop .hv-rv .rc.calc .rv{background:#fff;border-style:dashed}#hvPop .hv-rv .rc.calc .rv b{font-weight:400}#hvPop .hv-rv .rc.wait .rv b{font-weight:400;font-size:13.5px;color:var(--muted)}#hvPop .hv-rv .rc.miss .rv{background:var(--warn-bg);border-color:#F2D9A8}#hvPop .hv-rv .rc.miss .rv b{color:var(--warn);font-weight:500;font-size:13.5px}
      #hvPop .hv-rv .rc [data-hf]{display:none;box-sizing:border-box;width:100%;height:40px;border:1px solid var(--control);border-radius:10px;padding:0 12px;font:inherit;font-size:15px;background:#fff;color:var(--ink);min-width:0}#hvPop .hv-rv .rc.typ [data-hf]{display:block}#hvPop .hv-rv .rc.typ .rv{display:none}
      #hvPop .hv-rv .rc.chg .rv,#hvPop .hv-rv .rc.chg [data-hf]{background:#FFF8D6;border-color:#E8D48A}#hvPop .hv-rv .rc.bad .rv{background:var(--danger-bg);border-color:#F3C4BD}#hvPop .hv-rv .rc.bad .rv b,#hvPop .hv-rv .rc.bad [data-hf]{color:var(--danger)}#hvPop .hv-rv .rc.bad [data-hf]{border-color:var(--danger)}
      #hvPop .hv-rv .nt{padding:10px 14px;font-size:14px;overflow-wrap:anywhere}#hvPop .hv-rv .mu{color:var(--muted)}#hvPop .hv-rv .rchg table{width:100%;border-collapse:collapse;font-size:14px}#hvPop .hv-rv .rchg th{text-align:left;font-weight:600;font-size:12.5px;color:var(--muted);padding:8px 14px 4px}#hvPop .hv-rv .rchg td{padding:7px 14px;border-top:1px solid var(--line-soft)}#hvPop .hv-rv .rchg td.ar{color:var(--muted);width:20px;padding:7px 0}
      #hvPop .hv-rv .hv-ednew{padding:12px 14px;border-top:1px solid var(--line-soft)}#hvPop .hv-rv .hv-ednew.hide{display:none}#hvPop .hv-rv .hv-ednew label{display:block;font-size:13.5px;font-weight:600;margin-bottom:6px}#hvPop .hv-rv .ft{gap:12px;padding:14px 24px;align-items:center}#hvPop .hv-rv .hv-ftw{margin-right:auto;text-align:left}
      #hvPop .hv-rv .rc.jump .rv,#hvPop .hv-rv .rc.jump [data-hf]{border:1px solid var(--forest);box-shadow:0 0 0 2px rgba(8,47,36,.18)}#hvPop .hv-rv .rr.jump{box-shadow:inset 0 0 0 2px rgba(8,47,36,.35)}
      @media (max-width:700px){#hvPop .hv-rv .rr{grid-template-columns:1fr}#hvPop .hv-rv .rh{border-right:0;padding:6px 14px}#hvPop .hv-rv .rcs{grid-template-columns:repeat(2,minmax(0,1fr))}#hvPop .hv-rv .bd{padding:12px 14px}#hvPop .hv-rv .ft{flex-wrap:wrap}#hvPop .hv-rv .ft .btn{flex:1;justify-content:center}#hvPop .hv-rv .hv-ftw{flex:1 0 100%}}
      .hv-hm .acts{display:flex;gap:8px;margin-top:10px;flex-wrap:wrap}
      @media (max-width:1000px){.hv-fields,.hv-fields.ro{grid-template-columns:repeat(2,minmax(0,1fr))}}
    `;
    document.head.appendChild(s);
    if (!document.getElementById('hvPop')){ const p = document.createElement('div'); p.id = 'hvPop'; p.className = 'hide'; document.body.appendChild(p); }
  }

  /* =================== รายการเอกสาร =================== */
  /* ใบที่ตีกลับ (เพิ่ม 20/12): หัวหน้างาน = ใบที่ถูกตีกลับมาให้แก้ + ใบที่ตีกลับให้พนักงานแล้วยังไม่แก้ · หัวหน้าแผนก = ใบที่ตัวเองตีกลับไปแล้วยังไม่กลับมาถึง */
  const waitOp = x => x.retSh.filter(h=>!opFixed(x.rows[h]));
  const backSh = x => x.s==='ret' || (x.s==='sh' && waitOp(x).length > 0);
  const backHd = x => !!(x.sg && x.sg.st==='ret') && x.s!=='hd' && x.s!=='signed';
  function retInfo(x, vid){   /* → { c:สี, t:ข้อความสถานะ, at, by, why } */
    if (vid==='sign') return { c:x.s==='of' ? 'b' : 'r', t:({ of:'แก้แล้ว รอสำนักงานตรวจ', send:'แก้แล้ว รอหัวหน้างานส่ง' })[x.s] || 'รอหัวหน้างานแก้', at:x.sg.at, by:x.sg.by, why:x.sg.reason };
    const up = x.ret.length > 0 && !waitOp(x).length, hs = up ? x.ret : waitOp(x), r = x.rows[hs[0]][up ? '_ret' : '_retSh'], u = USERS.find(y=>y.name===r.by);
    return { c:up ? 'r' : 'w', t:up ? `${u && u.r==='hd' ? 'หัวหน้าแผนก' : 'สำนักงาน'}ตีกลับ ${hs.length} แถว` : `รอพนักงานแก้ ${hs.length} แถว`, at:r.at, by:r.by, why:r.reason };
  }
  /* การ์ดรายการ (21/12): ทั้งหมด · รอตรวจ · ตรวจแล้ว (บอกขั้นถัดไป) · ประวัติ (เหตุการณ์ ส่ง/แก้ไข/ตีกลับ/เสร็จสมบูรณ์) */
  const TILES = {
    review: [
      { id:'todo', t:'รอตรวจ',   f:x=>x.s==='sh' || x.s==='ret' },
      { id:'done', t:'ตรวจแล้ว / รอส่ง', f:x=>x.s==='send', stt:()=>['b', 'รอส่งให้พนักงานสำนักงาน'] },
      { id:'ret',  t:'ตีกลับ',   f:backSh },
      { id:'hist', t:'ประวัติ',   hist:true },
    ],
    sign: [
      { id:'hd',    t:'รอตรวจ',   f:x=>x.s==='hd' },
      { id:'signed',t:'ตรวจแล้ว', f:x=>x.s==='signed', stt:()=>['g', 'เสร็จสมบูรณ์'] },
      { id:'ret',   t:'ตีกลับ',   f:backHd },
      { id:'hist',  t:'ประวัติ',   hist:true },
    ],
  };

  /* งานรอตรวจ / รอส่ง ของหัวหน้างาน (23/12): หน้าตาเดียวกับ "ตรวจและติดตามเอกสาร" ของออฟฟิศ
     การ์ด .hstat + แถบค้นหา .htools + ตาราง .htb · ประวัติ = ตาราง .hyt · ใช้ร่วมกันทั้งหัวหน้างาน (review) และหัวหน้าแผนก (sign) */
  const LS_NONE = { todo:'ไม่มีเอกสารรอตรวจ', hd:'ไม่มีเอกสารรอตรวจ', done:'ไม่มีเอกสารรอส่ง', signed:'ยังไม่มีเอกสารที่ตรวจแล้ว', ret:'ไม่มีเอกสารที่ตีกลับ', hist:'ยังไม่มีประวัติ' };
  const SH_IC = { todo:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>', done:'<path d="M20 6 9 17l-5-5"/>', ret:'<path d="M9 14 4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/>', hist:'<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l3 2"/>' };
  SH_IC.hd = SH_IC.todo; SH_IC.signed = SH_IC.done;
  function shList(el, vid){
    const wf = ((store.adm && store.adm.forms) || []).find(f=>f.id==='wip1') || {}, fName = wf.name || 'WIP1 '+DOCF.name;   /* ชื่อฟอร์มเดียวกับหน้าออฟฟิศ */
    const S0 = st[vid], tiles = TILES[vid], tile = tiles.find(t=>t.id===S0.tab) || tiles[0], docs = allDocs(), today = curSlot().date;
    const itemsOf = t => t.hist ? histEvents() : docs.filter(t.f), all = itemsOf(tile), isH = !!tile.hist, isRet = tile.id==='ret';
    const mode = S0.mode || 'day', cust = mode==='custom', keyOf = d => mode==='month' ? d.slice(0,7) : mode==='year' ? d.slice(0,4) : d;
    const keys = cust ? [] : [...new Set(all.map(x=>keyOf(x.date)))].sort().reverse(); if (S0.pick && !keys.includes(S0.pick)) S0.pick = '';
    const plbl = k => mode==='month' ? monLabel(k) : mode==='year' ? 'ปี '+k : fmtDate(k)+(k===today ? ' (วันนี้)' : '');
    const inRange = x => cust ? (!S0.from || x.date>=S0.from) && (!S0.to || x.date<=S0.to) : (!S0.pick || keyOf(x.date)===S0.pick);
    const q = S0.q.trim().toLowerCase(), txt = x => [DOCF.code, DOCF.name, 'WIP1', x.date, fmtDate(x.date), ...(isH ? [x.st, x.d, x.by, x.note, ...(x.ch||[]).map(c=>c.f+' '+c.from+' '+c.to)] : [])].join(' ').toLowerCase();
    const list = all.filter(inRange).filter(x=>!q || txt(x).includes(q));
    const pages = Math.max(1, Math.ceil(list.length/10)); S0.page = Math.min(S0.page, pages-1);
    const view = list.slice(S0.page*10, S0.page*10+10);
    const ic = (d, w=1.8) => `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
    const open = `<button type="button" class="btn hico" title="ดูเอกสาร" aria-label="ดูเอกสาร">${ic('<path d="m9 5 7 7-7 7"/>', 1.9)}</button>`;
    const when = a => { const d = a ? new Date(a) : null; return d && !isNaN(d) ? [fmtDate(ymd(d)), d.toTimeString().slice(0,5)] : ['–', '–']; };
    const none = `<tr><td colspan="8" class="muted" style="padding:40px;text-align:center">${all.length ? 'ไม่พบเอกสารในช่วงที่เลือก' : LS_NONE[tile.id]}</td></tr>`;
    const CL = { w:'todo', b:'sent', p:'sent', r:'ret', g:'done' };
    const stOf = x => { if (isRet){ const r = retInfo(x, vid); return { c:r.c, t:r.t, sub:'เหตุผล: '+(r.why || '–'), at:r.at, by:r.by }; }
      if (vid==='sign') return { ...(x.s==='signed' ? { c:'g', t:'เสร็จสมบูรณ์' } : { c:'w', t:'รอตรวจ' }), at:x.snd && x.snd.at, by:x.snd && x.snd.by };
      const w = waitOp(x).length, s = summarize(x.date), at = x.date < today ? s.last : '';
      if (tile.id==='done') return { c:'b', t:'รอส่งให้พนักงานสำนักงาน', at };
      if (w) return x.pend.length > w ? { c:'w', t:`รอตรวจ ${x.pend.length-w} แถว`, sub:`รอพนักงานแก้ ${w} แถว`, at } : { c:'w', t:`รอพนักงานแก้ ${w} แถว`, at };
      return x.s==='ret' ? { c:'r', t:`ตีกลับ ${x.ret.length} แถว`, at } : { c:'w', t:`รอตรวจ ${x.pend.length} แถว`, at }; };
    const two = (a, b) => `${a}${b ? `<small>${b}</small>` : ''}`;
    const table = isH ? `<table class="hyt"><colgroup><col style="width:116px"><col style="width:20%"><col style="width:108px"><col style="width:15%"><col><col style="width:112px"><col style="width:64px"></colgroup>
        <thead><tr><th class="hyd">วันที่</th><th>รหัส/ชื่อฟอร์ม</th><th>ประเภท</th><th>ผู้ทำ</th><th>หมายเหตุ</th><th>เมื่อ</th><th class="hygo">เปิด</th></tr></thead><tbody>
        ${view.map(x=>{ const a = when(x.at), fwd = String(x.st).startsWith('ส่งให้'), nt = fwd ? esc(x.st) : x.st==='แก้ไข' || x.st==='ตีกลับ' ? esc(x.d || '') : '';   /* ส่งให้ใคร → อยู่ช่องหมายเหตุ */
          return `<tr class="hyr" data-hopen="${x.date}" data-hev="${esc(x.at)}"><td class="hyd">${fmtDate(x.date)}</td><td class="hyc" title="${esc(fName)}">${two(esc(DOCF.code), esc(fName))}</td>
          <td class="hys sh ${CL[x.c] || (x.c==='y' ? 'todo' : 'sent')}">${fwd ? 'ส่งต่อ' : esc(x.st)}</td><td class="hyw">${two(esc(x.by || '–'), esc(x.rl || ''))}</td><td class="hyn">${nt || x.note ? two(nt || esc(x.note), nt && x.note && x.note!==x.d ? esc(x.note) : '') : '–'}</td><td class="hyw hyat">${two(a[0], a[1])}</td><td class="hygo">${open}</td></tr>`; }).join('') || none.replace('class="muted"', 'class="hyx"')}</tbody></table>`
      : `<table class="tb htb"><thead><tr><th>วันที่</th><th>รหัส/ชื่อฟอร์ม</th><th>บันทึก</th><th>เกินเกณฑ์</th><th>สถานะ / ขั้น</th><th>${isRet ? 'ตีกลับเมื่อ' : 'ส่งเมื่อ'}</th><th>เวลา</th><th style="text-align:right">เปิด</th></tr></thead><tbody>
        ${view.map(x=>{ const s = stOf(x), a = when(s.at), m = missAll(x.date);
          return `<tr class="hrow" data-hopen="${x.date}"><td>${fmtDate(x.date)}</td><td class="hwrap">${two(esc(DOCF.code), esc(fName))}</td><td${m.length ? ` title="ยังไม่กรอก ${m.length} ชม. · ${m.join(', ')}"` : ''}>${x.hs.length}/24</td><td>${summarize(x.date).warnHours || '–'}</td>
          <td><span class="hst ${CL[s.c]}">${s.t}</span>${s.sub ? `<small class="shsub">${esc(s.sub)}</small>` : ''}</td><td${s.by ? ` title="โดย ${esc(s.by)}"` : ''}>${a[0]}</td><td>${a[1]}</td><td><div class="dact">${open}</div></td></tr>`; }).join('') || none}</tbody></table>`;
    el.innerHTML = `<div class="hstats">${tiles.map(t=>`<button type="button" class="hstat ${t.id===tile.id?'on':''}" data-htab="${t.id}"><span class="t">${ic(SH_IC[t.id])}${t.t}</span><b>${itemsOf(t).length}<span>${t.hist ? 'รายการ' : 'ใบ'}</span></b></button>`).join('')}</div>
      <div class="card hpanel">
        <div class="htools">
          <label class="dsearch">${ic('<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>', 2)}<input id="hvQ" type="search" value="${esc(S0.q)}" placeholder="ค้นหาวันที่ เช่น 2026/10/01" aria-label="ค้นหาเอกสาร"></label>
          <div class="seg">${[['day','รายวัน'],['month','รายเดือน'],['year','รายปี'],['custom','กำหนดเอง']].map(([k,t])=>`<button type="button" class="${k===mode?'on':''}" data-shmode="${k}">${t}</button>`).join('')}</div>
          ${cust ? `<div class="hrange"><input type="date" id="shFrom" value="${S0.from || ''}" max="${S0.to || today}" aria-label="ตั้งแต่วันที่"><span>ถึง</span><input type="date" id="shTo" value="${S0.to || ''}" min="${S0.from || ''}" max="${today}" aria-label="ถึงวันที่"></div>`
            : `<select id="shPick" aria-label="เลือกช่วงเวลา"><option value="">${{ day:'ทุกวัน', month:'ทุกเดือน', year:'ทุกปี' }[mode]}</option>${keys.map(k=>`<option value="${k}" ${k===S0.pick?'selected':''}>${plbl(k)}</option>`).join('')}</select>`}
          <button type="button" class="btn hreload" data-hreload title="โหลดข้อมูลล่าสุด" aria-label="โหลดข้อมูลล่าสุด">${ic('<path d="M20 11a8 8 0 0 0-14.9-3M4 4v4h4M4 13a8 8 0 0 0 14.9 3M20 20v-4h-4"/>', 2)}</button>
        </div>
        <div class="tbwrap">${table}</div>
        <div class="hfoot"><span class="muted">หน้า ${S0.page+1} / ${pages}</span><div class="grow"></div><button type="button" class="btn" data-hpg="-1" ${S0.page?'':'disabled'}>ก่อนหน้า</button><button type="button" class="btn" data-hpg="1" ${S0.page<pages-1?'':'disabled'}>ถัดไป</button></div>
      </div>`;
  }
  const listPage = (el, vid) => shList(el, vid);

  /* =================== หน้าเอกสาร =================== */
  function docPage(el, vid){
    const date = st[vid].open, x = info(date);
    if (!x){ st[vid].open = null; return listPage(el, vid); }
    el.innerHTML = `
      ${shTop(date, x, vid)}
      <div class="hv-paper">
        <div class="paperwrap xlwrap" id="hvPaper">${xlTable(date)}</div>
        <div class="sumbox">${summaryText(date)}</div>
      </div>`;
    shHev(el, st[vid].hev);
    decorate(el.querySelector('#hvPaper'), x, true);   /* ทุกบทบาทกดดูแถวได้ · แก้ได้เฉพาะหัวหน้างาน */
    if (typeof cellHistMark==='function') cellHistMark(el.querySelector('#hvPaper'), date);   /* ประวัติรายช่อง (ไฟล์หลัก · เพิ่ม 21/12) */
  }


  /* ช่องที่หัวหน้างานแก้ = สีเหลือง (rows[h]._hvEd) */
  /* ช่องของคอลัมน์ที่ i: ถ้าออฟฟิศแก้ฟอร์ม (ลบ/ย้ายคอลัมน์) หาจาก data-ci ไม่ใช่ลำดับช่อง (แก้จากไฟล์หลัก 19/12) */
  const cellAt = (tr, i) => tr.querySelector(`td[data-ci="${i}"]`) || (tr.querySelector('td[data-ci]') ? null : tr.children[i]);
  function edMark(tr, r){ const ed = r && r._hvEd; if (!ed) return;
    for (const k of Object.keys(ed)){ const i = FIELDS.findIndex(f=>f.k===k), td = i>=0 ? cellAt(tr, i) : null; if (!td || String(r[k] ?? '').trim()==='') continue;
      td.classList.add('hv-edc'); td.title = `แก้โดย ${ed[k].by} · ${tfmt(ed[k].at)} · เดิม: ${ed[k].from===''?'ว่าง':ed[k].from}`; } }
  function edMarkAll(root, date){ const rows = rowsOf(date); root.querySelectorAll('tbody tr[data-h]').forEach(tr=>edMark(tr, rows[tr.dataset.h])); }
  /* แต่งกระดาษ: ลายเซ็นช่องผู้ทบทวน · แถวรอตรวจทาน · แถวตีกลับ · ประวัติการแก้ */
  function decorate(paper, x, clickable){
    const ri = FIELDS.findIndex(f=>f.k==='reviewer'), N = FIELDS.length;
    paper.querySelectorAll('tbody tr[data-h]').forEach(tr=>{
      const h = tr.dataset.h, r = x.rows[h]; if (!hasData(r)) return;
      edMark(tr, r);
      const td = cellAt(tr, ri);
      if (td){ if (rvd(r)){ td.classList.add('hv-sigc'); td.innerHTML = `<span class="hv-sig">${esc(r.reviewer)}</span>`; } else { td.innerHTML = ''; td.classList.add('hv-pend'); } }
      tr.classList.add(rvd(r) ? 'hv-rok' : 'hv-rpend');
      if (clickable){ tr.classList.add('hv-click'); tr.dataset.hrow2 = h; }
      const notes = [];
      if (r._ret) notes.push(['r', `« หัวหน้าแผนกตีกลับ (${esc(r._ret.by)} · ${tfmt(r._ret.at)}): “${esc(r._ret.reason)}”`]);
      if (r._retSh) notes.push([opFixed(r)?'y':'r', `« ตีกลับให้พนักงาน (${esc(r._retSh.by)} · ${tfmt(r._retSh.at)}): “${esc(r._retSh.reason)}” · ${opFixed(r)?'<b>พนักงานแก้แล้ว รอตรวจทาน</b>':'รอพนักงานแก้'}`]);
      if (r._ret || (r._retSh && !opFixed(r))) tr.classList.add('hv-retr');
      let after = tr;
      for (const [c, t] of notes){ const n = document.createElement('tr'); n.className = 'hv-note ' + c; n.innerHTML = `<td colspan="${N}"><div class="in">${t}</div></td>`; after.after(n); after = n; }
    });
    if (typeof rowHistMark==='function') rowHistMark(paper, x.date);   /* แถบประวัติใต้แถวที่ถูกแก้ แบบเดียวกับออฟฟิศ (23/12 · หัวหน้างาน + หัวหน้าแผนก) */
  }


  /* =================== ป๊อปอัป =================== */
  const pop = () => document.getElementById('hvPop');
  function openPop(html, wide){ pop().classList.remove('hv-sheet'); pop().innerHTML = `<div class="box ${wide?'wide':''}" role="dialog" aria-modal="true">${html}</div>`; pop().classList.remove('hide'); }
  function closePop(){ pop().classList.remove('hv-sheet'); pop().classList.add('hide'); pop().innerHTML = ''; }
  const head = (date, title, sub) => `<div class="hd"><small>${DOCF.code} · วันผลิต ${fmtDate(date)}</small><h3>${title}</h3>${sub?`<p>${sub}</p>`:''}<button class="xb" data-hclose aria-label="ปิด">${ico('x')}</button></div>`;

  /* หัวหน้างาน: แถว HH:00 → ดูค่า (แก้ได้ถ้ากด "แก้ค่า") → ตรวจทาน หรือ ตีกลับแถวนี้ */
  let rowCtx = null;
  /* หน้าต่างแถว: หน้าตาเดียวกับ "ตรวจสอบข้อมูลก่อนบันทึก" ของพนักงาน (23/12)
     ใช้หัวข้อ/ชื่อช่อง/หน่วยจาก EF() ของไฟล์หลัก · กด "แก้ไข" ที่หัวข้อก่อนจึงพิมพ์ได้ · rowLive() คำนวณค่าและสถานะใหม่ทันทีที่แก้ */
  const RV_PEN = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M4 20h4L19 9l-4-4L4 16z"/></svg>';
  const rvSecs = () => EF().map(s=>({ ...s, rows:[...s.rows, ...((s.more||[]).length ? [{ label:'ข้อมูลเพิ่มเติม', fields:s.more }] : [])].map(w=>({ ...w, fields:w.fields.filter(f=>!['recorder','reviewer','remark'].includes(f.k)) })).filter(w=>w.fields.length) })).filter(s=>s.rows.length);
  const rvCan = f => !!F[f.k] && editable(F[f.k]) && !['phqc','runEnd'].includes(f.k);
  function rvTxt(f, r, h){   /* [ค่าที่แสดง, หน่วย] */
    const v = F[f.k] ? show(F[f.k], r, h) : (r[f.k] ?? ''); if (v==='' || v==null) return ['', ''];
    if (f.type==='rec') return [v==='ReCirculate' ? 'วนกลับ (ReCirculate)' : 'ปกติ (Normal)', ''];
    return [f.calc || f.lock || f.type ? String(v) : fmtN(v, f.dp || 2), f.unit || ''];
  }
  function fieldsHtml(r, edit){
    const ctl = f => { const k = f.k, v = r[k] ?? '', L = k==='brand' ? S().brands.map(b=>b.name) : k==='material' ? S().materials : k==='target' ? S().targets : k==='recStatus' ? ['Normal','ReCirculate'] : null;
      return L ? `<select data-hf="${k}" aria-label="${esc(f.label)}"><option value="">–</option>${[...new Set([...L, v].filter(Boolean))].map(o=>`<option ${o===v?'selected':''}>${esc(o)}</option>`).join('')}</select>`
        : `<input data-hf="${k}" value="${esc(v)}" aria-label="${esc(f.label)}" autocomplete="off">`; };
    return rvSecs().map((s, i)=>`<div class="grp" data-rvs="${i}"><div class="gh"><span class="no">${s.no}</span>${esc(s.short)}<span class="tg"></span>${edit && s.rows.some(w=>w.fields.some(rvCan)) ? `<button type="button" class="rvedit" data-hrvedit>${RV_PEN}แก้ไข</button>` : ''}</div>
      <div class="rvb">${s.rows.map(w=>`<div class="rr"><div class="rh">${esc(w.label)}</div><div class="rcs">${w.fields.map(f=>{ const ed = r._hvEd && r._hvEd[f.k];
        return `<div class="rc" data-rvk="${f.k}"${ed ? ` title="${esc(`แก้โดย ${ed.by} · เดิม: ${ed.from===''?'ว่าง':ed.from}${ed.note?` · หมายเหตุ: ${ed.note}`:''}`)}"` : ''}><span class="rl2">${esc(f.label)}</span><div class="rv"><b></b><i></i></div>${edit && rvCan(f) ? ctl(f) : ''}<em></em></div>`; }).join('')}</div></div>`).join('')}</div></div>`).join('');
  }
  function rowLive(){
    const root = pop().querySelector('.hv-rv'); if (!root || !rowCtx) return;
    const { date, h } = rowCtx, r = rowsOf(date)[h] || {}, t = { ...r }; _date = date;
    root.querySelectorAll('[data-hf][data-tch]').forEach(i=>{ const v = i.value.trim(); if (v !== String(r[i.dataset.hf] ?? '').trim()) t[i.dataset.hf] = v; });
    const chg = k => String(t[k] ?? '') !== String(r[k] ?? ''), bad = []; let miss = 0, filled = 0, total = 0;
    rvSecs().forEach((s, i)=>{ const g = root.querySelector(`[data-rvs="${i}"]`); if (!g) return; const on = g.classList.contains('ed'); let nB = 0, nM = 0;
      s.rows.forEach(w=>{ let vis = 0, rr = null;
        w.fields.forEach(f=>{ const c = g.querySelector(`[data-rvk="${f.k}"]`); if (!c) return; rr = c.closest('.rr');
          const [v, u] = rvTxt(f, t, h), wn = F[f.k] ? warnOf(F[f.k], t, h) : '', off = !!f.showIf && !f.showIf(t), typ = on && !!c.querySelector('[data-hf]');
          const hid = off || (!v && !f.req && !f.qc && !typ); c.classList.toggle('hide', hid); if (hid) return; vis++;
          const m = !v && !!f.req; if (!f.calc && (f.req || v)){ total++; if (v) filled++; }
          if (wn){ nB++; bad.push(f.label==='เริ่มต้น' || f.label==='สิ้นสุด' ? w.label+' '+f.label : f.label); } if (m){ nM++; miss++; }
          c.classList.toggle('bad', !!wn); c.classList.toggle('miss', m); c.classList.toggle('wait', !v && !m); c.classList.toggle('calc', !!f.calc); c.classList.toggle('typ', typ); c.classList.toggle('chg', chg(f.k) || !!(r._hvEd && r._hvEd[f.k]));
          c.querySelector('.rv b').textContent = v || (m ? 'ยังไม่กรอก' : f.qc ? 'รอผล QC' : '–'); c.querySelector('.rv i').textContent = v ? u : ''; c.querySelector('em').textContent = wn ? '⚠ '+wn : ''; });
        if (rr) rr.classList.toggle('hide', !vis); });
      const tg = g.querySelector('.tg'); tg.className = 'tg '+(nB ? 'bad' : nM ? 'miss' : 'ok'); tg.textContent = nB ? `เกินเกณฑ์ ${nB}` : nM ? `ยังไม่กรอก ${nM}` : '✓ ครบ'; });
    const b = root.querySelector('.rban'); b.className = 'rban '+(bad.length ? 'bad' : miss ? 'miss' : 'ok'); b.querySelector('.ri').textContent = bad.length || miss ? '!' : '✓';
    b.querySelector('b').textContent = bad.length ? `มีค่าเกินเกณฑ์ ${bad.length} ช่อง: ${bad.join(', ')}` : miss ? `ยังไม่กรอก ${miss} ช่อง` : 'ข้อมูลครบ ไม่มีค่าเกินเกณฑ์';
    b.querySelector('.rt span').textContent = `กรอกแล้ว ${filled}/${total} ช่อง · ยังไม่กรอก ${miss} · เกินเกณฑ์ ${bad.length}`;
    const cd = root.querySelector('.rchg'); if (!cd) return; const ks = Object.keys(t).filter(chg), vv = s => s==='' ? '<span class="mu">ว่าง</span>' : esc(s);
    cd.classList.toggle('hide', !ks.length); cd.querySelector('.gh span').textContent = `ค่าที่จะแก้ ${ks.length} ช่อง`;
    cd.querySelector('tbody').innerHTML = ks.map(k=>`<tr><td>${esc(typeof fieldName==='function' ? fieldName(k) : fldName(k))}</td><td>${vv(String(r[k] ?? ''))}</td><td class="ar">→</td><td>${vv(String(t[k] ?? ''))}</td></tr>`).join('');
  }
  /* หมายเหตุของแถว แยกช่องชัดเจน: Remark (พนักงาน) · หมายเหตุที่แก้ไข (พนักงาน ถ้ากลับมาแก้) · หมายเหตุที่แก้ไข (หัวหน้างาน) */
  /* ประวัติแก้ไข/ย้อนหลังของแถว (ใช้ logOf ของไฟล์หลัก ถ้ามี) */
  const logsOf = r => typeof logOf==='function' ? logOf(r) : (r._late ? [{ at:r._late.at, by:r._late.by, type:r._late.edit?'edit':'late', why:r._late.why }] : []);
  /* หมายเหตุของแถว 2 ช่องแบบในฟอร์ม: หมายเหตุการทำงาน · หมายเหตุการแก้ไข / บันทึกย้อนหลัง (มีเมื่อมีการแก้หรือบันทึกย้อนหลัง) */
  function notesHtml(r, ed){
    const lg = logsOf(r);
    const why = lg.filter(x=>x.why).map(x=>`<div>${esc(x.why)}</div>`).join('');
    return `<div class="grp"><div class="gh">หมายเหตุ</div><div class="rvb"><div class="rr" data-rvn="remark"><div class="rh">การทำงาน</div><div class="nt">${r.remark ? esc(r.remark) : '<span class="mu">ไม่มี</span>'}</div></div>
      ${why ? `<div class="rr" data-rvn="editNote"><div class="rh">การแก้ไข / บันทึกย้อนหลัง</div><div class="nt">${why}</div></div>` : ''}</div></div>
      ${ed ? `<div class="grp rchg hide"><div class="gh"><span></span><small>ค่าเดิมเก็บไว้ในประวัติการแก้ไข ไม่หายไป</small></div>
        <table><thead><tr><th>ช่อง</th><th>ค่าเดิม</th><th></th><th>ค่าใหม่</th></tr></thead><tbody></tbody></table>
        <div class="hv-ednew hide"><label for="hvEdNote">หมายเหตุการแก้ไข *</label><textarea id="hvEdNote" rows="2" maxlength="300" placeholder="เช่น พนักงานกรอกผิด แก้ตามค่าที่อ่านได้จริง"></textarea><em class="hv-edwarn">⚠ ต้องกรอกหมายเหตุการแก้ไขก่อน จึงจะบันทึกได้</em></div></div>` : ''}`;
  }
  /* คลิกช่องไหนในเอกสาร → หน้าต่างแถวเด้งไปที่ช่องนั้น (23/12) · ช่องที่แก้ได้ = เปิดแก้ไขหัวข้อนั้นและวางเคอร์เซอร์ให้ */
  function cellKey(td){ const tr = td && td.parentElement; if (!tr) return '';
    if (td.dataset.ci!=null){ const f = FIELDS[+td.dataset.ci]; return f ? f.k : ''; }
    if (tr.querySelector('td[data-ci]')) return ''; const f = FIELDS[td.cellIndex]; return f ? f.k : ''; }
  function rowJump(k){
    const root = pop().querySelector('.hv-rv'); if (!root || !k) return;
    let c = root.querySelector(['remark','editNote'].includes(k) ? `[data-rvn="${k}"]` : `[data-rvk="${k}"]`); if (!c) return;
    const g = c.closest('.grp'), inp = c.querySelector('[data-hf]'), eb = inp && g.querySelector('[data-hrvedit]');
    if (eb){ g.classList.add('ed'); eb.remove(); rowLive(); }
    if (c.classList.contains('hide')) c = c.closest('.rr').classList.contains('hide') ? g : c.closest('.rr');
    c.scrollIntoView({ block:'center' }); c.classList.add('jump');
    if (inp && c.contains(inp) && !inp.closest('.hide')){ inp.focus({ preventScroll:true }); if (inp.select) inp.select(); }
  }
  function rowPop(date, h, k){
    _date = date; const r = rowsOf(date)[h], x = info(date); rowCtx = { date, h };
    const ok = rvd(r);
    const ed = role()==='sh' && !(SIGN()[date] && SIGN()[date].st==='ok');
    openPop(`<div class="hd"><h3>แถว ${h} – ${slotEnd(h)}</h3><p>วันผลิต ${fmtDate(date)} · ผู้บันทึก ${esc(r.recorder||'–')}${ok ? ` · ตรวจแล้วโดย ${esc(r.reviewer)} ${tfmt(r._rvAt)}` : ''}</p></div>
      <div class="bd"><div class="rban"><span class="ri"></span><div class="rt"><b></b><span></span></div></div>${fieldsHtml(r, ed)}${notesHtml(r, ed)}</div>
      <div class="ft">${ed ? '<button type="button" class="hv-ftw hide" data-hgonote>⚠ ต้องกรอกหมายเหตุการแก้ไขก่อนบันทึก · กดเพื่อไปที่ช่อง</button>' : ''}<button class="btn big" data-hclose>ปิด</button>${ed ? '<button class="btn big primary" data-hrowsave disabled>บันทึกการแก้ไข</button>' : ''}</div>`, true);
    pop().querySelector('.box').classList.add('hv-rv'); rowLive(); rowJump(k);
  }
  /* ปิด (เก็บร่างไว้): เก็บค่าที่แก้ไว้ยังไม่ตรวจทาน */
  function rowDraft(){
    const { date, h } = rowCtx, r = rowsOf(date)[h], d = {};
    pop().querySelectorAll('[data-hf]').forEach(i=>{ const k = i.dataset.hf, v = i.value.trim(); if (v !== String(r[k] ?? '')) d[k] = v; });
    if (Object.keys(d).length) r._draft = d; else delete r._draft;
    save(); closePop(); if (r._draft) toast('เก็บร่างแถว ' + h + ' ไว้แล้ว'); rerender();
  }
  /* บันทึกค่าที่หัวหน้างานแก้ · เก็บค่าเดิมไว้ที่ rows[h]._hvEd[k] = { from, to, by, at } */
  function rowEdits(){
    const { date, h } = rowCtx, r = rowsOf(date)[h], at = stamp(), note = (document.getElementById('hvEdNote')?.value||'').trim(), ks = []; let n = 0;
    const ch = []; pop().querySelectorAll('[data-hf][data-tch]').forEach(i=>{ const k = i.dataset.hf, v = i.value.trim(), old = String(r[k] ?? ''); if (v === old.trim()) return; ch.push({ k, from: dispVal(k, r, h, date) });
      r._hvEd = r._hvEd || {}; const e = r._hvEd[k] || { from: old };
      if (v === e.from) delete r._hvEd[k]; else r._hvEd[k] = { from: e.from, to: v, by: me().name, at, note };
      if (r._hvEd && !Object.keys(r._hvEd).length) delete r._hvEd;
      r[k] = v; n++; ks.push(k); });
    ch.forEach(c=>c.to = dispVal(c.k, r, h, date));
    /* ลงประวัติแบบเดียวกับพนักงาน → ไปแสดงในคอลัมน์ "หมายเหตุการแก้ไข / บันทึกย้อนหลัง" ของฟอร์ม */
    if (n && !r._firstAt && r._savedAt && !logsOf(r).length) r._firstAt = r._savedAt;   /* เวลาบันทึกครั้งแรก (ก่อนมีการแก้) */
    const vv = Object.fromEntries(ch.map(c=>[c.k, [c.from, c.to]]));   /* v = ค่าเดิม→ค่าใหม่ รูปแบบไฟล์หลัก (ไทม์ไลน์/ประวัติใต้แถวของออฟฟิศ · 22/12 รวมงาน) */
    if (n) r._log = [...logsOf(r), { at, by: me().name, type:'edit', why: note, f: ks, sh: 1, ch, v: vv }];
    return n;
  }
  /* นับเป็นการแก้ไขเฉพาะช่องที่ผู้ใช้พิมพ์/เลือกจริง */
  /* ปุ่ม "บันทึก" กดได้เมื่อมีช่องที่ค่าต่างจากเดิมจริง */
  const rowDirty = () => { if (!rowCtx) return false; const r = rowsOf(rowCtx.date)[rowCtx.h] || {};
    return [...pop().querySelectorAll('[data-hf][data-tch]')].some(i=>i.value.trim() !== String(r[i.dataset.hf] ?? '').trim()); };
  /* ต้องกรอกหมายเหตุการแก้ไขก่อนจึงจะบันทึกได้ */
  const rowMark = e => { const i = e.target; if (!(i.closest && i.closest('#hvPop'))) return;
    if (i.dataset && i.dataset.hf) i.dataset.tch = 1; else if (i.id!=='hvEdNote') return;
    const dirty = rowDirty(), nt = (document.getElementById('hvEdNote')?.value||'').trim(), bx = pop().querySelector('.hv-ednew');
    if (bx){ bx.classList.toggle('hide', !dirty); bx.classList.toggle('bad', dirty && !nt); }
    rowLive();
    const fw = pop().querySelector('.hv-ftw'); if (fw) fw.classList.toggle('hide', !(dirty && !nt));
    const b = pop().querySelector('[data-hrowsave]'); if (b){ b.disabled = !(dirty && nt); b.title = dirty && !nt ? 'กรอกหมายเหตุการแก้ไขก่อน' : ''; } };
  document.addEventListener('input', rowMark, true);
  document.addEventListener('change', rowMark, true);
  function rowSave(){ if (rowDirty() && !(document.getElementById('hvEdNote')?.value||'').trim()) return toast('กรุณากรอกหมายเหตุการแก้ไขก่อนบันทึก'); const n = rowEdits(); save(); closePop(); toast(n ? `บันทึกการแก้ไข ${n} ช่องแล้ว` : 'ไม่มีการแก้ไข'); rerender(); }
  function rowOk(){
    const { date, h } = rowCtx, r = rowsOf(date)[h];
    if (SIGN()[date] && SIGN()[date].st==='ok') return toast('ใบนี้ตรวจจบแล้ว');
    if (role()==='sh') rowEdits();
    r.reviewer = me().name; r._rvAt = stamp(); delete r._ret; delete r._retSh; delete r._draft;
    tlog(date, 'sh_ok', { hs:[h], at:r._rvAt });
    save(); closePop(); toast('ตรวจแถว ' + h + ' แล้ว'); rerender();
  }

  /* หัวหน้างาน: ตรวจทานที่เหลือทั้งหมด (ไม่รวมแถวที่ถูกตีกลับ ซึ่งต้องดูทีละแถว) */
  function bulkPop(date){
    const x = info(date), hs = x.pend.filter(h=>!needOne(x.rows[h])), w = hs.flatMap(h=>warnsOf(date, h));
    openPop(`${head(date, `รับรอง ${hs.length} แถว?`, 'ลงชื่อหัวหน้างานในทุกแถวที่ยังรออยู่ ด้วย PIN ของคุณ')}
      <div class="bd"><div class="hv-sum"><span>แถว</span><b>${hs.join(', ')}</b><span>ค่าเกินเกณฑ์</span><div>${w.length?`<span class="w">${w.length} ช่อง</span><ul>${w.slice(0,4).map(e=>`<li>แถว ${e.h} · ${esc(e.f)} ${esc(e.v)} ${esc(e.w)}</li>`).join('')}${w.length>4?`<li>และอีก ${w.length-4} ช่อง</li>`:''}</ul>`:'ไม่มี'}</div></div>
        ${w.length?'<div class="hv-alert y">มีค่าเกินเกณฑ์ ถ้ายังไม่ได้แก้หรือเขียน Remark ให้กด "ตีกลับ" แทน</div>':''}</div>
        <div style="margin-top:14px;font-weight:600;font-size:14px">PIN ของคุณ <span class="muted" style="font-weight:400">(เดโม: 1234)</span></div>
        <div class="hv-pin"><input id="hvPin" type="password" inputmode="numeric" maxlength="6" autocomplete="off" aria-label="PIN"><button class="btn ghost" data-heye type="button" aria-label="แสดง PIN">👁</button></div></div>
      <div class="ft"><button class="btn" data-hclose>กลับ</button><div class="grow"></div><button class="btn hv-sign" data-hbulkok="${date}">${ico('sign')} รับรอง ${hs.length} แถว</button></div>`);
    setTimeout(()=>document.getElementById('hvPin')?.focus(), 30);
  }
  function bulkOk(date){
    if ((document.getElementById('hvPin')?.value||'') !== DEMO_PIN) return toast('PIN ไม่ถูกต้อง');
    const x = info(date), at = stamp();
    for (const h of x.pend.filter(h=>!needOne(x.rows[h]))){ x.rows[h].reviewer = me().name; x.rows[h]._rvAt = at; }
    save(); closePop(); toast('รับรองแล้ว'); rerender();
  }

  /* ตีกลับ (เลือกแถว + เหตุผล) · หัวหน้างาน → พนักงาน · หัวหน้าแผนก → หัวหน้างาน */
  let retSel = new Set(), retQ = '', retDate = '';
  function retPop(date){
    const x = info(date); _date = date; retDate = date;
    const toOp = !isHd();
    const wt = toOp ? waitOp(x) : [], items = x.hs.filter(h=>!wt.includes(h)).filter(h=>!retQ || (h+' '+(x.rows[h].recorder||'')+' '+FIELDS.map(f=>show(f,x.rows[h],h)).join(' ')).toLowerCase().includes(retQ.toLowerCase()));
    openPop(`${head(date, toOp ? 'ตีกลับให้พนักงานแก้' : 'ตีกลับให้หัวหน้างาน', toOp ? 'ส่งกลับไปยังพนักงานผู้บันทึกเพื่อแก้ไข พร้อมเหตุผลและแถวที่เลือก' : 'ส่งกลับไปยังหัวหน้างานเพื่อแก้ไข พร้อมเหตุผลและแถวที่เลือก')}
      <div class="bd">
        <input id="hvRetQ" class="hv-q wide" value="${esc(retQ)}" placeholder="ค้นหาแถว: เวลา ค่า หรือผู้กรอก" aria-label="ค้นหาแถว">
        <div class="muted" style="margin-top:10px">เลือก ${retSel.size} แถว</div>
        <div class="hv-pick">${items.map(h=>{ const r = x.rows[h], w = warnsOf(date,h);
          return `<label class="${retSel.has(h)?'on':''}"><input type="checkbox" data-hpick="${h}" ${retSel.has(h)?'checked':''}><div><b>แถว ${h}${w.length?` <span class="chip danger">เกินเกณฑ์ ${w.length}</span>`:''}</b>
            <small>%DS T245 ${esc(r.ds245||'–')} · %DS T104 ${esc(r.ds104||'–')} · ผู้กรอก ${esc(r.recorder||'–')}</small></div></label>`; }).join('') || '<div class="hv-empty">ไม่พบแถว</div>'}</div>
        <div style="margin-top:14px;font-weight:600">เหตุผลที่ตีกลับ <span style="color:var(--danger)">*</span></div>
        <textarea id="hvRetR" rows="3" maxlength="1000" placeholder="เช่น %DS ต่ำกว่าเกณฑ์ ไม่มี Remark"></textarea>
      </div>
      <div class="ft"><button class="btn" data-hclose>กลับ</button><div class="grow"></div><button class="btn hv-ret" data-hretok="${date}" ${retSel.size?'':'disabled'}>« ตีกลับ ${retSel.size} แถว</button></div>`);
  }
  function retOk(date){
    const reason = (document.getElementById('hvRetR')?.value||'').trim();
    if (!retSel.size) return toast('เลือกแถวที่จะตีกลับ');
    if (!reason){ toast('กรุณาใส่เหตุผลที่ตีกลับ'); return document.getElementById('hvRetR')?.focus(); }
    const rows = rowsOf(date), at = stamp(), hs = [...retSel];
    if (isHd()){
      for (const h of hs){ rows[h]._ret = { by:me().name, at, reason }; rows[h].reviewer = ''; }
      const old = SIGN()[date];
      SIGN()[date] = { st:'ret', by:me().name, at, reason, rows:hs, hist:[...(old&&old.hist||[]), { st:'ret', by:me().name, at, reason, rows:hs }] };
      delete SENT()[date]; { const d = (store.docs||{})[date]; if (d){ delete d.adFwd; delete d.adRv; } } st.sign.open = null;
      tlog(date, 'hd_ret', { hs, note:reason, to:'sh', at });
    } else {
      for (const h of hs){ rows[h].reviewer = ''; rows[h]._retSh = { by:me().name, at, reason, sig:rowSig(rows[h]) }; }
      tlog(date, 'sh_ret', { hs, note:reason, to:'op', at });
    }
    save(); closePop(); toast('ตีกลับ ' + hs.length + ' แถวแล้ว'); rerender();
  }

  /* หัวหน้างาน: ส่งใบที่รับรองครบให้หัวหน้าแผนก */
  function sendPop(date){
    const x = info(date);
    openPop(`<div class="hv-cfm"><div class="ic">${ico('send')}</div><h3>ยืนยันการส่งใบนี้?</h3>
      <p>${DOCF.code} · วันผลิต ${fmtDate(date)}<br>ส่งให้พนักงานสำนักงาน</p>
      <div class="bt"><button class="btn" data-hclose>ยกเลิก</button><button class="btn hv-sign" data-hsendok="${date}">ยืนยันส่ง</button></div></div>`);
  }
  function sendOk(date){
    SENT()[date] = { by:me().name, at:stamp() }; tlog(date, 'sh_send', { at:SENT()[date].at }); { const d = (store.docs||{})[date]; if (d){ delete d.adFwd; delete d.adRv; delete d.adRet; } }   /* ส่งรอบใหม่ = Office ตรวจใหม่ */
    save(); closePop(); toast('ส่งให้พนักงานสำนักงานแล้ว'); st.review.open = null; rerender();
  }

  /* หัวหน้างาน: ส่วนหัวเอกสาร · หมายเหตุของใบ */
  function notePop(date){
    const d = getDoc(date), v = d._hvNoteDraft ?? d._hvNote ?? '';
    openPop(`<div class="hd"><small>ส่วนหัวเอกสาร</small><h3>หมายเหตุ</h3>${d._hvNoteRv?`<p>ตรวจทานแล้วโดย ${esc(d._hvNoteRv.by)} · ${tfmt(d._hvNoteRv.at)}</p>`:''}<button class="xb" data-hclose aria-label="ปิด">${ico('x')}</button></div>
      <div class="bd"><div style="font-weight:600;margin-bottom:6px">หมายเหตุ</div><textarea id="hvNote" rows="4" maxlength="1000">${esc(v)}</textarea><div class="muted" style="text-align:right;font-size:13px"><span id="hvNoteN">${v.length}</span> / 1,000</div></div>
      <div class="ft hv-ft2"><button class="btn" data-hnotedraft="${date}">ปิด (เก็บร่างไว้)</button><button class="btn hv-ok" data-hnoteok="${date}">ตรวจทาน</button></div>`);
  }
  function noteSave(date, ok){
    const d = getDoc(date), v = (document.getElementById('hvNote')?.value||'').trim();
    if (ok){ d._hvNote = v; d._hvNoteRv = { by:me().name, at:stamp() }; delete d._hvNoteDraft; toast('ตรวจทานหมายเหตุแล้ว'); }
    else { if (v !== (d._hvNote||'')) d._hvNoteDraft = v; else delete d._hvNoteDraft; }
    save(); closePop(); rerender();
  }
  /* หัวหน้างาน: ปุ่มลอย "แก้แถว" → เลือกแถว */
  function pickPop(date){
    const x = info(date);
    openPop(`${head(date, 'เลือกแถวที่จะตรวจ / แก้', 'แถวที่ยังรอตรวจทานอยู่ด้านบน')}
      <div class="bd"><div class="hv-pick">${[...x.pend, ...x.hs.filter(h=>!x.pend.includes(h))].map(h=>{ const r = x.rows[h], w = warnsOf(date,h);
        return `<label data-hpickrow="${h}"><div><b>แถว ${h} ${rvd(r)?'<span class="chip ok">ตรวจทานแล้ว</span>':r._retSh?'<span class="chip danger">ตีกลับพนักงาน</span>':r._ret?'<span class="chip danger">หัวหน้าแผนกตีกลับ</span>':'<span class="chip warn">รอตรวจทาน</span>'}${r._draft?' <span class="chip">มีร่าง</span>':''}${w.length?` <span class="chip danger">เกินเกณฑ์ ${w.length}</span>`:''}</b>
          <small>ผู้บันทึก ${esc(r.recorder||'–')}</small></div></label>`; }).join('')}</div></div>`);
  }

  /* หัวหน้างาน: ตรวจทั้งใบครั้งเดียว (ป๊อปอัพยืนยันแบบเดียวกับหัวหน้าแผนก) */
  function shAllPop(date){
    const x = info(date), wt = waitOp(x), pd = x.pend.filter(h=>!wt.includes(h));
    openPop(`${head(date, 'ยืนยันตรวจใบนี้?', 'ระบบลงชื่อหัวหน้างานในทุกแถวที่รอตรวจ ตามผู้ใช้ที่เข้าระบบ')}
      <div class="bd"><div class="hv-sum"><span>แถวที่รอตรวจ</span><b>${pd.length} แถว</b>${wt.length ? `<span>รอพนักงานแก้</span><b>${wt.length} แถว (ยังไม่ตรวจ)</b>` : ''}<span>ค่าเกินเกณฑ์</span><div>${x.warns.length?`<span class="w">${x.warns.length} ช่อง</span>`:'ไม่มี'}</div></div></div>
      <div class="ft"><button class="btn" data-hclose>กลับ</button><div class="grow"></div><button class="btn hv-sign" data-hshallok="${date}">✓ ตรวจ</button></div>`);
  }
  function shAllOk(date){
    if (SIGN()[date] && SIGN()[date].st==='ok') return toast('ใบนี้ตรวจจบแล้ว');
    const x = info(date), at = stamp(), wt = waitOp(x), pd = x.pend.filter(h=>!wt.includes(h));   /* แถวที่ตีกลับให้พนักงานแล้วยังไม่แก้ ไม่ตรวจให้ */
    pd.forEach(h=>{ const r = x.rows[h]; r.reviewer = me().name; r._rvAt = at; delete r._ret; delete r._retSh; delete r._draft; });
    if (pd.length) tlog(date, 'sh_ok', { hs:pd, at });
    save(); closePop(); toast(`ตรวจแล้ว ${pd.length} แถว · ${wt.length ? `รอพนักงานแก้อีก ${wt.length} แถว` : 'กดส่งให้พนักงานสำนักงานได้เลย'}`); rerender();
  }

  /* หัวหน้าแผนก: ลงนามด้วย PIN */
  function signPop(date){
    const x = info(date);
    openPop(`${head(date, 'ยืนยันตรวจใบนี้?', 'หลังกดตรวจ ใบนี้ถือว่าจบ')}
      <div class="bd"><div class="hv-sum"><span>แถวในใบ</span><b>${x.hs.length} แถว</b><span>ค่าเกินเกณฑ์</span><div>${x.warns.length?`<span class="w">${x.warns.length} ช่อง</span>`:'ไม่มี'}</div>
        <span>ส่งมาจาก</span><div>${x.snd?`Office · ${tfmt(x.snd.at)}`:'–'}</div></div></div>
      <div class="ft"><button class="btn" data-hclose>กลับ</button><div class="grow"></div><button class="btn hv-sign" data-hsignok="${date}">✓ ตรวจ</button></div>`);
  }
  function signOk(date){
    const at = stamp(), old = SIGN()[date];
    SIGN()[date] = { st:'ok', by:me().name, byId:me().id, at, hist:[...(old&&old.hist||[]), { st:'ok', by:me().name, at }] };
    tlog(date, 'hd_sign', { at });
    save(); closePop(); toast('ตรวจแล้ว · ใบนี้จบ'); st.sign.open = null; rerender();
  }


  /* ส่งออกจากหน้าหัวหน้า: ใส่ชื่อหัวหน้างาน (ผู้ส่ง) และหัวหน้าแผนก (ผู้ตรวจ) ใต้ฟอร์ม · ยังไม่ตรวจ = เว้นว่าง */
  /* ใต้ฟอร์มมีแค่ช่องหัวหน้าแผนก เว้นว่างไว้เสมอ (ห้ามเซ็นชื่อให้ล่วงหน้า) · ไม่มีชื่อผู้บันทึก/หัวหน้างาน */
  /* ตรวจแล้ว (หัวหน้าแผนก) → ใส่ภาพลายเซ็นของผู้ตรวจในช่องหัวหน้าแผนก · ยังไม่ตรวจ = เว้นว่าง */
  function hdSig(date){ const g = SIGN()[date]; if (!g || g.st!=='ok') return null;
    const id = g.byId || ((typeof USERS!=='undefined' ? USERS : []).find(u=>u.name===g.by)||{}).id, a = (store.hvAcct||{})[id] || {};
    const at = String(g.at||''), dt = /^\d{4}-\d\d-\d\d/.test(at) ? fmtDate(at.slice(0,10)) : at;
    return { name:g.by, at:dt, sig:a.sig || '' }; }
  function signers(date){ const h = hdSig(date); return [ ['หัวหน้าแผนก', h ? h.name : '', h ? h.at : '', h ? h.sig : ''] ]; }
  function signLine(date){ return signers(date).map(([t, n, at])=>`${t}: ${n ? `ลงนามแล้ว ${n}` : '................................'}${at?` (${at})`:''}`).join('    '); }
  let hpBusy = false;
  async function headPdf(date){
    if (hpBusy) return; hpBusy = true; toast('กำลังสร้างไฟล์ PDF…');
    const sg = signers(date).map(([t, n, at, sig])=>`<div><div style="height:86px;display:flex;align-items:flex-end;justify-content:center">${sig ? `<img src="${sig}" style="max-height:82px;max-width:100%">` : ''}</div><div style="border-top:1px solid #000;padding-top:6px">${t}${n ? ` · ${esc(n)}` : ''}</div><div style="font-size:13px;color:#333">${at?'วันที่ '+esc(at):'&nbsp;'}</div></div>`).join('');
    const host = document.createElement('div'); host.className = 'hv-xw';
    host.style.cssText = 'position:absolute;left:-100000px;top:0;background:#fff;padding:24px;display:inline-block';
    host.innerHTML = `${xlTable(date)}<div style="margin-top:10px;border:1px solid #000;padding:8px 12px;font:15px 'Plex Thai';color:#000">${summaryText(date)}</div>
      <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:60px;margin-top:40px;font:15px 'Plex Thai';text-align:center;color:#000"><div></div><div></div>${sg}</div>`;
    document.body.appendChild(host);
    try {
      await loadJs('https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js');
      await loadJs('https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js');
      const cv = await html2canvas(host, { scale:2, backgroundColor:'#fff', useCORS:true });
      const pdf = new window.jspdf.jsPDF({ orientation:'landscape', unit:'mm', format:'a3' });
      const W = 420-16, H = 297-16, sl = Math.floor(cv.width * H / W);
      for (let y = 0, i = 0; y < cv.height; y += sl, i++){ const c = document.createElement('canvas'); c.width = cv.width; c.height = Math.min(sl, cv.height-y); c.getContext('2d').drawImage(cv, 0, -y); if (i) pdf.addPage(); pdf.addImage(c, 'JPEG', 8, 8, W, c.height * W / cv.width, undefined, 'FAST'); }
      await saveFile(`WIP1_${DOCF.code}_${date}.pdf`, pdf.output('blob'));
    } catch(e){ console.error(e); toast('สร้าง PDF ไม่สำเร็จ'); }
    finally { host.remove(); hpBusy = false; }
  }
  function headXlsx(date){
    const orig = window.summaryText;
    window.summaryText = d => orig(d) + `<div>${esc(signLine(d))}</div>`;
    const ws = document.createElement('style'); ws.textContent = 'body>div[style*="-100000px"] table.xl td,body>div[style*="-100000px"] table.xl th{background:#fff!important}body>div[style*="-100000px"] table.xl td,body>div[style*="-100000px"] table.xl th,body>div[style*="-100000px"] table.xl td *,body>div[style*="-100000px"] table.xl th *{color:#000!important}body>div[style*="-100000px"] table.xl tbody td.bad,body>div[style*="-100000px"] table.xl tbody td.bad *{color:#FF0000!important}body>div[style*="-100000px"] table.xl tbody td.ok,body>div[style*="-100000px"] table.xl tbody td.ok *{color:#008000!important}'; document.head.appendChild(ws);
    /* ตัวอักษรสีบนหัวตาราง (span .xr/.xg) = สีดำในไฟล์ส่งออก · ค่าเกินเกณฑ์ในช่องข้อมูลยังเป็นสีแดง (CSS ด้านบน) */
    const oX = window.xlTable; window.xlTable = function(){ return String(oX.apply(this, arguments)).replace(/class="x[rg]"/g, 'class="xk"'); };
    let p; try { p = exportXlsx(date); } finally { window.summaryText = orig; window.xlTable = oX; }
    Promise.resolve(p).finally(()=>ws.remove());
  }


  /* =================== หัวหน้างาน: ส่งมอบกะ (F-FR-19 แบบเดียวกับของพนักงาน) ===================
     ใช้หน้า "ส่งกะ" ของไฟล์หลักทั้งหน้า แต่ข้อมูลแยกเก็บที่ store.hvHand['date|A'] (โครงสร้างเดียวกับ store.hand)
     วิธี: ตอนหัวหน้างานอยู่หน้า hand ให้ store.hand ชี้ไปที่ store.hvHand ชั่วคราว · save() ห่อไว้ให้เขียนลงคีย์ที่ถูกเสมอ */
  const HH = () => (store.hvHand = store.hvHand || {});
  const hsw = { real:null };
  const shHandMode = () => { try { return myRole().id==='sh' && view==='hand'; } catch(e){ return false; } };
  function swapOn(){ if (hsw.real) return; hsw.real = store.hand; store.hand = HH(); }
  function swapOff(){ if (!hsw.real) return; store.hvHand = store.hand; store.hand = hsw.real; hsw.real = null; }
  function swapSync(){ shHandMode() ? swapOn() : swapOff(); }
  /* หัวหน้างานแต่ละคนประจำกะของตัวเอง (เดโม) · ไม่มีข้อมูลตัวอย่างรอไว้ คนแรกเริ่มกรอกเอง */
  function handReset(){ if (store._hvHandV===4) return; store.hvHand = {}; store._hvHandV = 4;
    /* ตัวอย่าง: กะก่อนหน้าส่งกะไว้แล้ว (เพิ่ม 21/12) · กะที่ทำงานแล้วยังไม่ส่งจะขึ้นให้ "ส่งกะย้อนหลัง" แบบเดียวกับพนักงาน */
    try { const c = curSlot(), p = prevShift(c.date, shiftOf(c.hour).id), u = USERS.find(x=>x.r==='sh' && x.sh===p.sh.id), f = demoF19(), end = slotEnd(p.sh.hours[7]);
      if (u) store.hvHand[p.date+'|'+p.sh.id] = { f19:f, by:u.name, byRole:u.role, at:`${calDate(p.date, p.sh.hours[7])}T${end.slice(0,2)==='00' ? '23:58' : String(+end.slice(0,2)-1).padStart(2,'0')+':55'}:00`, note:f.p5.map(r=>r.topic).filter(Boolean).join(' · ') }; } catch(e){}
    save(); }
  const nextKey = k => { const [d, id] = k.split('|'), i = SHIFTS.findIndex(x=>x.id===id);
    if (i < SHIFTS.length-1) return d+'|'+SHIFTS[i+1].id; const n = new Date(d+'T00:00:00'); n.setDate(n.getDate()+1); return ymd(n)+'|'+SHIFTS[0].id; };
  /* เลือกใบที่หัวหน้างานคนนี้ต้องเห็น: 1) มีกะก่อนส่งมาถึงกะเรา รอรับ → ใบฟอร์มให้อ่าน + รับกะ  2) ใบของเราที่ยังไม่ถูกรับ  3) รับกะแล้ว → กรอกของกะเรา  4) เริ่มใหม่ */
  function shTarget(){
    const H = HH(), mine = me().sh, ks = Object.keys(H).sort().reverse(), sid = k => k.split('|')[1];
    if (!mine) return null;
    const inc = ks.find(k=>H[k].at && !H[k].recvBy && sid(nextKey(k))===mine); if (inc) return nextKey(inc);
    const own = ks.find(k=>sid(k)===mine && !H[k].recvBy); if (own) return own;
    const got = ks.find(k=>H[k].recvBy===me().name); if (got && !H[nextKey(got)]) return nextKey(got);
    let k = curSlot().date+'|'+mine; for (let i = 0; i < 400 && H[k] && H[k].recvBy; i++){ k = nextKey(k); while (sid(k)!==mine) k = nextKey(k); }
    return k;
  }
  const hed = { k:null };   /* ใบที่กด "แก้ไข" อยู่ */
  /* ฉบับหัวหน้างาน: ระบบกรอกแบบเดียวกับพนักงาน เหลือ ตอนที่ 1 กระบวนการผลิต + ตอนที่ 2 งานที่ส่งมอบ (เดิมตอนที่ 4) · ตัดเรซิน/แผ่นกรอง/ถุงกรอง */
  function handTweak(){
    if (!hsw.real) return;
    const v = document.getElementById('v-hand'); if (!v) return;
    try { sysBox(); } catch(e){ console.error('head.js sys', e); }
  }
  /* ปุ่มส่ง: สีเข้มเฉพาะตอนมีอะไรให้ส่ง · ข้อมูลเดิม/ยังไม่กรอก = สีเทา */
  function sendBtn(){
    const b = document.querySelector('#v-hand .f19 .hsend[data-hsend]'); if (!b) return;
    const ho = store.hand[hSel] || {}, f = ho.f19 || {}, sent = !!ho.at;
    const filled = !!(f.proc || (f.p5||[]).some(r=>r.topic) || (f.p1||[]).some(r=>r.t||r.cause||r.fix));
    const dirty = sent ? JSON.stringify(f)!==ho._snap : filled;
    b.textContent = sent ? 'บันทึกการแก้ไข' : 'ส่งมอบกะ';
    b.classList.toggle('hv-idle', !dirty); b.disabled = sent && !dirty;
  }
  function handHooks(){
    if (typeof renderHand!=='function' || window.__hvHand) return; window.__hvHand = true;
    handReset();
    const oSave = save, oSet = setView, oRender = renderHand, oMiss = f19Missing;
    window.f19Missing = function(f){ const m = oMiss.apply(this, arguments); return hsw.real ? m.filter(p=>!/^(filt|bags|resin)\./.test(p)) : m; };
    window.save = function(){ if (!hsw.real) return oSave.apply(this, arguments);
      const cur = store.hand; store.hvHand = cur; store.hand = hsw.real; try { return oSave.apply(this, arguments); } finally { store.hand = cur; } };
    window.setView = function(v){ swapOff(); hed.k = null; const r = oSet.apply(this, arguments); return r; };
    window.renderHand = function(){
      swapSync();
      /* 21/12: หัวหน้างานใช้กะตามเวลาจริงแบบเดียวกับพนักงาน (มีส่งกะย้อนหลังเมื่อลืมส่ง) · เดิมเลือกใบตามลำดับงานด้วย shTarget() */
      const r = oRender.apply(this, arguments); handTweak(); return r;
    };
    const vh = document.getElementById('v-hand');
    
    if (vh) vh.addEventListener('click', e=>{ if (!hsw.real) return;
      if (e.target.closest('[data-hsend]')) hsw.sending = true;
      if (e.target.closest('[data-hvedit]')){ e.stopImmediatePropagation(); hed.k = hSel; renderHand(); } }, true);
    /* รับกะของหัวหน้างาน: ลงชื่อรับกะอย่างเดียว ไม่เซ็นผู้ทบทวนในเอกสารแทน แล้วเปิดระบบกรอกของกะตัวเอง */
    if (vh) vh.addEventListener('click', e=>{ if (!hsw.real || !e.target.closest('[data-hrecv]')) return;
      e.stopImmediatePropagation(); const ho = store.hand[hSel]; if (!ho) return;
      Object.assign(ho, { recvBy:me().name, recvAt:stamp() }); recvDone('รับกะแล้ว · เริ่มทำงานได้เลย'); }, true);   /* 23/12: รับแล้วไปหน้างานรอตรวจเลย แบบเดียวกับพนักงาน */
    /* ออกจากหน้า / สลับผู้ใช้: คืนค่าเดิมเสมอ */
    document.addEventListener('click', ()=>setTimeout(()=>{ if (hsw.real && !shHandMode()) swapOff(); }, 0));
  }



  /* =====================================================================
     v72 (21/12/2026) · รายการแก้ของหัวหน้างาน / หัวหน้าแผนก
       1) ชั่วโมงที่พนักงานยังไม่กรอก (แถบ 24 ชม. แยกกะ)
       2) ผลการตรวจสอบเอกสาร (แบบเดียวกับออฟฟิศ) ก่อนหัวหน้างานตรวจ / หัวหน้าแผนกตรวจ
       3) ส่งกะของหัวหน้างาน: ข้อมูลจากระบบให้ติ๊กแล้วใส่ลงบันทึก
       4) บังคับอ่านบันทึกส่งกะและรับกะตั้งแต่เข้าระบบ
       5) ประวัติการแก้ไข (ค่าเดิม → ค่าใหม่) + ประวัติการส่งฟอร์ม (store.hvFlow[date])
       6) แดชบอร์ด: แตะถัง SAC ดูรายละเอียด (คอม / แท็บเล็ต / มือถือ)
     ===================================================================== */
  const hhm = at => at ? String(at).slice(11,16)+' น.' : '–';
  const ROLE_TH = { op:'พนักงาน', sh:'หัวหน้างาน', hd:'หัวหน้าแผนก', ad:'ออฟฟิศ', qc:'QC', qh:'หัวหน้า QC', qm:'หัวหน้าแผนก QC' };
  const roleOfName = n => { const u = USERS.find(x=>x.name===n); return u ? (ROLE_TH[u.r] || u.role || '') : ''; };
  const fldName = k => { const f = FIELDS.find(x=>x.k===k); if (!f) return k; const g = GROUPS[f.g] ? GROUPS[f.g].replace(/ .*/, '') : ''; return (['m1s','m1e','m2s','m2e','flow103','flow104','ds104','lvl104'].includes(k) && g ? g+' ' : '') + (f.short || k); };
  function dispVal(k, r, h, date){ if (!r) return ''; _date = date; const f = FIELDS.find(x=>x.k===k); try { return f ? String(show(f, r, h) ?? '') : String(r[k] ?? ''); } catch(e){ return String(r[k] ?? ''); } }
  const opsOf = (date, sh) => { const rows = rowsOf(date), w = [...new Set(sh.hours.filter(h=>hasData(rows[h])).map(h=>rows[h].recorder).filter(Boolean))];
    return w.length ? w : USERS.filter(u=>u.r==='op' && u.sh===sh.id && !u.off).map(u=>u.name); };

  /* ---------- 1) ชั่วโมงที่ยังไม่กรอก ---------- */
  function missAll(date){ return SHIFTS.flatMap(sh=>shiftStat(date, sh).miss); }
  function missStrip(date, tap){
    const rows = rowsOf(date);
    const body = SHIFTS.map(sh=>{
      const s = shiftStat(date, sh), none = s.grade==='none', ops = opsOf(date, sh);
      const cells = s.hours.map(o=>{
        const c = o.has ? 'ok' : none ? 'na' : o.past ? 'miss' : o.cur ? 'cur' : 'wait';
        const lb = { ok:`กรอกแล้ว · ${rows[o.h] && rows[o.h].recorder || ''}`, miss:'ยังไม่กรอก', na:'ไม่มีการผลิต', cur:'ชั่วโมงปัจจุบัน', wait:'ยังไม่ถึงเวลา' }[c];
        return `<button type="button" class="hv-mh ${c}" data-hmiss="${date}|${o.h}|${sh.id}|${tap?1:0}" title="${o.h}–${slotEnd(o.h)} · ${esc(lb)}" aria-label="${o.h} ${esc(lb)}">${o.h.slice(0,2)}</button>`; }).join('');
      const tx = none ? '<em>ไม่มีการผลิต</em>' : s.miss.length ? `<em class="bad">ยังไม่กรอก ${s.miss.length} ชม.</em>` : !s.started ? '<em>ยังไม่ถึงกะ</em>' : s.rec===8 ? '<em class="ok">กรอกครบ</em>' : '<em class="ok">กรอกครบถึงตอนนี้</em>';
      return `<div class="hv-msh"><div class="hv-msn"><b>${esc(sh.name)}</b><span class="muted mono">${shRange(sh)}</span>${tx}</div>
        <div class="hv-mhs">${cells}</div><div class="hv-mwho">พนักงาน: ${ops.map(esc).join(', ') || '–'}${s.miss.length ? ` · <b class="bad">ขาด ${s.miss.join(', ')}</b>` : ''}</div></div>`; }).join('');
    return `<div class="hv-mleg"><span><i class="ok"></i>กรอกแล้ว</span><span><i class="miss"></i>ยังไม่กรอก</span><span><i class="cur"></i>ชั่วโมงปัจจุบัน</span><span><i class="wait"></i>ยังไม่ถึงเวลา</span></div><div class="hv-mgrid">${body}</div>`;
  }
  function missTap(v){
    const [date, h, sid, tap] = v.split('|'), r = rowsOf(date)[h], sh = SHIFTS.find(x=>x.id===sid);
    if (hasData(r)){ if (tap==='1') return rowPop(date, h); return toast(`${h}–${slotEnd(h)} กรอกแล้วโดย ${r.recorder||'–'}`); }
    const s = shiftStat(date, sh);
    if (s.miss.includes(h)) return toast(`${h}–${slotEnd(h)} ยังไม่กรอก · พนักงาน${sh.name}: ${opsOf(date, sh).join(', ') || '–'}`);
    toast(`${h}–${slotEnd(h)} ${s.grade==='none' ? 'ไม่มีการผลิต' : 'ยังไม่ถึงเวลา'}`);
  }

  /* ---------- 2) ผลการตรวจสอบเอกสาร (ใช้หน้าต่างและการตรวจเดียวกับออฟฟิศ qcCheck/editHist ในไฟล์หลัก) ---------- */
  let chkCtx = null;
  const eyeI = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
  function chkOpen(date, act){
    if (typeof qcCheck!=='function' || typeof qcPop!=='function') return act ? (isHd() ? signPop(date) : shAllPop(date)) : toast('ไม่พบระบบตรวจเอกสาร');
    chkCtx = { date, act };
    const c = qcCheck(date), edH = typeof editHist==='function' ? editHist(date) : '', nEd = (edH.match(/<tr data-qcgo/g) || []).length;   /* มีประวัติการแก้ไขแบบเดียวกับออฟฟิศ ทั้งหัวหน้างานและหัวหน้าแผนก (23/12) */
    const goBtn = pairs => `<button type="button" class="qgo" data-qcgo="${pairs}">${eyeI}ดูทั้งหมด</button>`;
    const grp = (t, cls, list) => { if (!list.length) return ''; const m = new Map();
      list.forEach(x=>{ const key = x.k+'|'+x.w; if (!m.has(key)) m.set(key, { k:x.k, f:x.f, w:x.w, hs:[] }); m.get(key).hs.push(x.h); });
      const g = [...m.values()].sort((a,b)=>b.hs.length-a.hs.length);
      return `<div class="qcg ${cls}"><div class="qch">${t} <b>${list.length}</b>${goBtn(list.map(x=>x.h+'|'+x.k).join(';'))}</div>${g.map(x=>`<div class="qgi"><div class="qgt"><b>${esc(x.f)}</b><span>${esc(x.w)}</span><div class="qga"><em>${x.hs.length} ชม.</em></div></div><div class="qgh">${x.hs.map(h=>`<i data-qcgo="${h}|${x.k}" title="ดูในเอกสาร">${h}</i>`).join('')}</div></div>`).join('')}</div>`; };
    const hrs = (t, cls, list, w, k) => list.length ? `<div class="qcg ${cls}"><div class="qch">${t} <b>${list.length}</b>${goBtn(list.map(h=>h+'|'+k).join(';'))}</div><div class="qgi"><div class="qgt"><span>${w}</span><div class="qga"><em>${list.length} ชม.</em></div></div><div class="qgh">${list.map(h=>`<i data-qcgo="${h}|${k}" title="ดูในเอกสาร">${h}</i>`).join('')}</div></div></div>` : '';
    const x = info(date), sh = !isHd();
    const ft = !act ? '<button class="btn" data-qcx>ปิด</button>'
      : sh ? `<button class="btn" data-qcx>ปิด</button><button class="btn" data-hchkret="${date}">ตีกลับให้พนักงาน</button><button class="btn primary" data-hchkok="${date}">✓ ตรวจทั้งใบ</button>`
      : `<button class="btn" data-qcx>ปิด</button><button class="btn" data-hchkret="${date}">ตีกลับเอกสาร</button><button class="btn primary" data-hchkok="${date}">✓ ตรวจสอบสำเร็จ · บันทึก</button>`;
    const wt = sh && x ? waitOp(x) : [];
    qcPop(`<div class="hd"><button type="button" class="qcexp" data-qcexp title="ขยายหน้าต่าง">⤢ ขยาย</button><h3>ผลการตรวจสอบเอกสาร ${fmtDate(date)}</h3><span class="muted">ระบบตรวจ ${c.saved.length} ชั่วโมงที่บันทึก · ค่าเกินเกณฑ์ · ช่องที่ยังว่าง · ผล pHQC</span></div>
      <div class="bd">
        <div class="qcv ${c.ok ? 'ok' : 'warn'}"><span>${c.ok ? '✓' : '!'}</span><div><b>${c.ok ? 'ปกติ · ไม่พบสิ่งผิดปกติ' : 'พบสิ่งที่ผิดปกติ'}</b><small>${c.ok ? 'ค่าทุกชั่วโมงอยู่ในเกณฑ์และกรอกครบ' : `ค่าเกินเกณฑ์ ${c.bad.length} · ช่องว่าง ${c.miss.length} · ยังไม่มี pHQC ${c.noQc.length} ชม. · ยังไม่บันทึก ${c.noSave.length} ชม.`}${nEd ? ` · แก้ไข/ย้อนหลัง ${nEd} รายการ` : ''}</small></div>${(!c.ok || nEd) ? `<button type="button" class="qcall" data-qcall title="ตีกรอบทุกจุดที่ระบบตรวจเจอในเอกสาร แยกสีตามหมวด">${eyeI}แสดงทั้งหมดในเอกสาร</button>` : ''}</div>
        ${wt.length ? `<div class="hv-alert y">รอพนักงานแก้ ${wt.length} แถว (${wt.join(', ')}) · กดตรวจทั้งใบแล้วแถวเหล่านี้ยังไม่ถูกตรวจ</div>` : ''}
        ${grp('ค่าเกินเกณฑ์', 'bad', c.bad)}
        ${grp('ช่องที่ยังไม่กรอก', 'miss', c.miss)}
        ${hrs('ยังไม่มีผล pHQC', 'qc', c.noQc, 'รอผลตรวจ pHQC', 'phqc')}
        ${hrs('ชั่วโมงที่ยังไม่บันทึก', 'none', c.noSave, 'ยังไม่มีข้อมูล', '')}
        ${edH}
      </div>
      <div class="ft">${ft}</div>`);
    const p = document.getElementById('qcPop'); if (p){ p.classList.add('dock', 'hv-chk'); document.body.classList.add('qcdock'); }
  }
  /* "ดูในเอกสาร" ของไฟล์หลักหาแถวใน #docDetail · หน้าเอกสารของหัวหน้าใช้ #hvPaper */
  const headPaper = () => { const v = document.querySelector('#v-review:not(.hide) #hvPaper, #v-sign:not(.hide) #hvPaper'); return v; };
  function goHook(){
    if (typeof qcGoCells!=='function' || window.__hvGo) return; window.__hvGo = 1; const o = qcGoCells;
    window.qcGoCells = function(pairs, cat, src){
      const hp = headPaper(); if (!hp) return o.apply(this, arguments);
      qcClearFocus();
      const p = document.getElementById('qcPop'); if (p && innerWidth > 820){ p.classList.add('dock'); document.body.classList.add('qcdock'); }
      document.querySelectorAll('#qcPop .on').forEach(e=>e.classList.remove('on')); src?.classList.add('on');
      const cells = [];
      pairs.forEach(([h, k, pc])=>{ const c0 = pc || cat, fi = k ? FIELDS.findIndex(f=>f.k===k) : -1, tr = hp.querySelector(`tr[data-h="${h}"]`); if (!tr) return;
        if (c0==='edit') tr.classList.add('qrowf');
        const td = fi >= 0 ? cellAt(tr, fi) : null;
        (td ? [td] : [...tr.children]).forEach(c=>{ cells.push(c); if (!/\bqf-/.test(c.className)) c.classList.add('qfocus', 'qf-'+(c0==='none' ? 'nos' : (c0||'bad'))); }); });
      if (!cells.length) return toast('ไม่พบช่องนี้ในเอกสาร');
      cells[0].classList.add('qfirst');
      setTimeout(()=>cells[0].scrollIntoView({ block:'center', inline:'center', behavior:'smooth' }), 60);
    };
  }
  function chkBind(){
    document.addEventListener('click', e=>{
      const t = e.target;
      const ok = t.closest('[data-hchkok]'); if (ok){ const d = ok.dataset.hchkok; qcPopClose(); return isHd() ? signOk(d) : shAllOk(d); }
      const rt = t.closest('[data-hchkret]'); if (rt){ const d = rt.dataset.hchkret, x = info(d); qcPopClose();
        const c = qcCheck(d), bad = new Set([...c.bad, ...c.miss].map(y=>y.h)), wt = isHd() ? [] : waitOp(x);
        retSel = new Set(x.hs.filter(h=>bad.has(h) && !wt.includes(h))); retQ = ''; return retPop(d); }
      const mh = t.closest('[data-hmiss]'); if (mh){ return missTap(mh.dataset.hmiss); }
      const hi = t.closest('[data-hhist]'); if (hi) return histPop(hi.dataset.hhist, 'edit');
      const ht = t.closest('[data-hhtab]'); if (ht) return histPop(ht.dataset.hhtab.split('|')[0], ht.dataset.hhtab.split('|')[1]);
      const ck = t.closest('[data-hchk]'); if (ck) return chkOpen(ck.dataset.hchk, false);
      const tk = t.closest('[data-htank]'); if (tk) return tankPop(+tk.dataset.htank);
    });
    document.addEventListener('keydown', e=>{ if ((e.key==='Enter' || e.key===' ') && e.target.dataset && e.target.dataset.htank){ e.preventDefault(); tankPop(+e.target.dataset.htank); } });
  }

  /* ---------- 5) ประวัติการแก้ไข + ประวัติการส่งฟอร์ม ---------- */
  const FLOW = () => (store.hvFlow = store.hvFlow || {});
  /* เก็บเหตุการณ์ของใบทุกครั้งที่บันทึก (ค่าในระบบเดิมเก็บแค่ครั้งล่าสุด ส่งซ้ำแล้วของเดิมหาย) */
  function flowSync(date){
    const d = (store.docs||{})[date]; if (!d || !d.rows) return;
    const L = FLOW()[date] = FLOW()[date] || [], has = new Set(L.map(e=>e.act+'|'+e.at));
    const add = e => { if (!e.at || has.has(e.act+'|'+e.at)) return; has.add(e.act+'|'+e.at); L.push(e); };
    const rows = d.rows, hs = HOURS.filter(h=>hasData(rows[h]));
    const by = new Map(); hs.forEach(h=>{ const r = rows[h]; if (r._rvAt && isHeadName(r.reviewer)){ const k = r._rvAt+'|'+r.reviewer; by.set(k, [...(by.get(k)||[]), h]); } });
    by.forEach((v, k)=>{ const [at, n] = k.split('|'); add({ act:'shok', at, by:n, hrs:v }); });
    const rs = new Map(); hs.forEach(h=>{ const x = rows[h]._retSh; if (x && x.at){ const k = x.at+'|'+x.by; if (!rs.has(k)) rs.set(k, { x, hrs:[] }); rs.get(k).hrs.push(h); } });
    rs.forEach(({ x, hrs })=>add({ act: x.qc ? 'qcret' : 'shret', at:x.at, by:x.by, note:x.reason, hrs }));
    const sn = SENT()[date]; if (sn) add({ act:'send', at:sn.at, by:sn.by });
    if (d.adRv) add({ act:'adok', at:d.adRv.at, by:d.adRv.by, note:d.adRv.note || '' });
    if (d.adRet) add({ act:'adret', at:d.adRet.at, by:d.adRet.by, note:d.adRet.reason, hrs:d.adRet.hours || [], to:d.adRet.toName });
    if (d.adFwd) add({ act:'adfwd', at:d.adFwd.at, by:d.adFwd.by });
    const sg = SIGN()[date]; ((sg && sg.hist) || (sg ? [sg] : [])).forEach(g=>add({ act: g.st==='ok' ? 'hdok' : 'hdret', at:g.at, by:g.by, note:g.reason || '', hrs:g.rows || [] }));
    L.sort((a,b)=>String(a.at).localeCompare(String(b.at)));
  }
  function flowAll(){ try { Object.keys(store.docs||{}).forEach(flowSync); } catch(e){ console.error('head.js flow', e); } }
  function saveHook(){
    if (window.__hvSave) return; window.__hvSave = 1; const o = window.save;
    window.save = function(){ flowAll(); return o.apply(this, arguments); };
  }
  /* ค่าเดิมของการแก้ไขโดยพนักงาน: ไฟล์หลักเก็บแค่ชื่อช่อง (f) จึงเติม ch:[{k,from,to}] ให้ตอนบันทึก */
  function opEditHook(){
    if (typeof confirmSave!=='function' || window.__hvCS) return; window.__hvCS = 1; const o = confirmSave;
    window.confirmSave = function(){
      let s = null, old = null; try { s = entSlot(); old = structuredClone(getDoc(s.date).rows[s.hour] || null); } catch(e){}
      const res = o.apply(this, arguments);
      try { if (s && hasData(old)){ const nr = getDoc(s.date).rows[s.hour], lg = nr && nr._log, last = lg && lg[lg.length-1];
        if (old._savedAt && !nr._firstAt && !logsOf(old).length){ nr._firstAt = old._savedAt; save(); }
        if (last && !last.ch && last.at===nr._savedAt && (last.f||[]).length){ last.ch = last.f.map(k=>({ k, from:dispVal(k, old, s.hour, s.date), to:dispVal(k, nr, s.hour, s.date) })); save(); } } } catch(e){ console.error('head.js op edit', e); }
      return res;
    };
  }
  function editItems(date){
    const rows = rowsOf(date), out = [];
    HOURS.forEach(h=>{ const r = rows[h]; if (!hasData(r)) return;
      const lg = logsOf(r);
      lg.forEach(x=>{
        const who = x.by || r.recorder || '–', rl = x.sh ? 'หัวหน้างาน' : (roleOfName(who) || 'พนักงาน');
        if (x.type==='late' && !(x.f||[]).length) return out.push({ at:x.at, h, by:who, rl, k:'', fld:'บันทึกย้อนหลัง', from:'', to:'', why:x.why, type:'late' });
        const fk = (x.f||[]).length ? x.f : (x.type==='edit' && !x.ch && r._chg ? r._chg : []);
        const ch = x.ch || fk.map(k=>{ const e = x.sh && r._hvEd && r._hvEd[k]; return { k, from: e ? e.from : null, to: e ? e.to : dispVal(k, r, h, date) }; });
        if (!ch.length) out.push({ at:x.at, h, by:who, rl, k:'', fld:'–', from:null, to:'', why:x.why, type:'nof' });
        ch.forEach(c=>out.push({ at:x.at, h, by:who, rl, k:c.k, fld:fldName(c.k), from:c.from, to:c.to, why:x.why, type:x.type }));
      });
    });
    return out.sort((a,b)=>String(b.at).localeCompare(String(a.at)));
  }
  function flowItems(date){
    flowSync(date);
    const rows = rowsOf(date), L = (FLOW()[date] || []).slice();
    /* พนักงานบันทึก (สรุปต่อกะ จากเวลาบันทึกของแต่ละชั่วโมง) */
    SHIFTS.forEach(sh=>{ const hs = sh.hours.filter(h=>hasData(rows[h])); if (!hs.length) return;
      const ts = hs.map(h=>rows[h]._savedAt).filter(Boolean).sort(), who = [...new Set(hs.map(h=>rows[h].recorder).filter(Boolean))];
      let at = ts[ts.length-1] || ''; const lh = hs[hs.length-1], cd = calDate(date, lh);
      if (!at || (at.slice(0,10)!==date && at.slice(0,10)!==cd)) at = `${cd}T${slotEnd(lh)==='00:00' ? '23:59' : slotEnd(lh)}:00`;   /* ข้อมูลตัวอย่างที่คัดลอกมาจากวันอื่น: ใช้เวลาท้ายชั่วโมงสุดท้ายแทน */
      L.push({ act:'oprec', at, by: who.join(', '), hrs: hs, sh: sh.name }); });
    const T = {
      oprec:['g', x=>`พนักงานบันทึก ${x.sh} ${x.hrs.length} ชม.`, 'พนักงาน'],
      shok:['g', x=>`หัวหน้างานตรวจ ${x.hrs.length} แถว`, 'หัวหน้างาน'],
      shret:['r', x=>`หัวหน้างานตีกลับให้พนักงาน ${x.hrs.length} แถว`, 'หัวหน้างาน'],
      qcret:['r', x=>`ตีกลับให้พนักงาน ${x.hrs.length} แถว`, ''],
      send:['b', ()=>'หัวหน้างานส่งให้ออฟฟิศ', 'หัวหน้างาน'],
      adok:['g', ()=>'ออฟฟิศตรวจสอบแล้ว', 'ออฟฟิศ'],
      adret:['r', x=>`ออฟฟิศตีกลับให้${x.to || ''}${(x.hrs||[]).length ? ` ${x.hrs.length} ชม.` : ''}`, 'ออฟฟิศ'],
      adfwd:['b', ()=>'ออฟฟิศส่งต่อหัวหน้าแผนก', 'ออฟฟิศ'],
      hdok:['g', ()=>'หัวหน้าแผนกตรวจ (จบใบ)', 'หัวหน้าแผนก'],
      hdret:['r', x=>`หัวหน้าแผนกตีกลับให้หัวหน้างาน${(x.hrs||[]).length ? ` ${x.hrs.length} แถว` : ''}`, 'หัวหน้าแผนก'],
    };
    return L.filter(x=>T[x.act]).sort((a,b)=>String(a.at).localeCompare(String(b.at))).map(x=>({ ...x, c:T[x.act][0], t:T[x.act][1](x), rl:T[x.act][2] || roleOfName(x.by) }));
  }
  function histPop(date, tab){
    const E = editItems(date), Fl = flowItems(date), dt = at => at ? `${fmtDate(String(at).slice(0,10))} ${hhm(at)}` : '–';
    const v = s => s==null ? '<span class="muted">ไม่มีข้อมูลค่าเดิม</span>' : s==='' ? '<span class="muted">ว่าง</span>' : esc(s);
    const edit = E.length ? `<div class="hv-hst"><table class="tb hv-hsttb"><thead><tr><th>วันเวลาที่แก้</th><th>ชั่วโมง</th><th>ผู้แก้</th><th>ช่อง</th><th>ค่าเดิม</th><th>ค่าใหม่</th><th>เหตุผลที่แก้</th></tr></thead><tbody>
      ${E.map(x=>`<tr><td data-l="วันเวลาที่แก้" class="mono">${dt(x.at)}</td><td data-l="ชั่วโมง" class="mono">${x.h}</td><td data-l="ผู้แก้">${esc(x.by)}<div class="muted">${esc(x.rl)}</div></td>
        <td data-l="ช่อง">${x.type==='late' ? '<span class="hv-hlate">บันทึกย้อนหลัง</span>' : esc(x.fld)}</td><td data-l="ค่าเดิม" class="hv-hfrom">${x.type==='late' || x.type==='nof' ? '–' : v(x.from)}</td><td data-l="ค่าใหม่" class="hv-hto">${x.type==='late' || x.type==='nof' ? '–' : v(x.to)}</td><td data-l="เหตุผลที่แก้">${x.why ? esc(x.why) : '<span class="muted">–</span>'}</td></tr>`).join('')}</tbody></table></div>`
      : '<div class="hv-empty">ยังไม่มีการแก้ไขในใบนี้</div>';
    const flow = Fl.length ? `<ol class="hv-tl">${Fl.map(x=>`<li class="${x.c}"><i></i><div><b>${esc(x.t)}</b><div class="muted">${esc(x.by || '–')}${x.rl ? ` · ${esc(x.rl)}` : ''} · ${dt(x.at)}</div>
        ${x.hrs && x.hrs.length && x.act!=='oprec' && x.act!=='shok' ? `<div class="hv-tlh">ชั่วโมง ${x.hrs.map(esc).join(', ')}</div>` : ''}${x.note ? `<div class="hv-tln">เหตุผล / หมายเหตุ: ${esc(x.note)}</div>` : ''}</div></li>`).join('')}</ol>`
      : '<div class="hv-empty">ยังไม่มีประวัติการส่ง</div>';
    openPop(`<div class="hd"><small>${DOCF.code} · วันผลิต ${fmtDate(date)}</small><h3>ประวัติเอกสาร</h3><button class="xb" data-hclose aria-label="ปิด">${ico('x')}</button></div>
      <div class="hv-htabs" role="tablist"><button role="tab" class="${tab==='edit'?'on':''}" data-hhtab="${date}|edit">การแก้ไข <b>${E.length}</b></button><button role="tab" class="${tab==='flow'?'on':''}" data-hhtab="${date}|flow">การส่งฟอร์ม <b>${Fl.length}</b></button></div>
      <div class="bd">${tab==='flow' ? flow : edit}</div>
      <div class="ft"><button class="btn" data-hclose style="flex:1;justify-content:center">ปิด</button></div>`, true);
  }


  /* ---------- การ์ด "ประวัติ" ในหน้ารายการ: ส่ง / แก้ไข / ตีกลับ / เสร็จสมบูรณ์ ทุกใบ เรียงล่าสุดก่อน ---------- */
  function histEvents(){
    const out = [], M = { send:'ส่งให้พนักงานสำนักงาน', adfwd:'ส่งให้หัวหน้าแผนก', shret:'ตีกลับ', qcret:'ตีกลับ', hdret:'ตีกลับ', adret:'ตีกลับ', hdok:'เสร็จสมบูรณ์' };
    docDates().forEach(date=>{ if (!info(date)) return;
      flowItems(date).forEach(x=>{ const m = M[x.act]; if (!m) return;
        const d = x.act==='send' ? 'หัวหน้างานส่งให้พนักงานสำนักงาน' : x.act==='adfwd' ? 'ออฟฟิศส่งต่อให้หัวหน้าแผนก' : x.act==='hdok' ? 'หัวหน้าแผนกตรวจ ใบนี้จบแล้ว' : x.t;
        out.push({ date, at:x.at, st:m, c: m==='ตีกลับ' ? 'r' : m==='เสร็จสมบูรณ์' ? 'g' : 'b', by:x.by, rl:x.rl, d, hrs:x.hrs || [], note:x.note || '' }); });
      const g = new Map(); editItems(date).forEach(e=>{ const k = e.at+'|'+e.h+'|'+e.by; if (!g.has(k)) g.set(k, { ...e, ch:[] }); if (e.type!=='late' && e.type!=='nof') g.get(k).ch.push(e); });
      g.forEach(e=>{ const v = x => x==null ? 'ไม่มีข้อมูลค่าเดิม' : x==='' ? 'ว่าง' : x;
        out.push({ date, at:e.at, st:'แก้ไข', c:'y', by:e.by, rl:e.rl, d: e.type==='late' ? `บันทึกย้อนหลังที่ชั่วโมง ${e.h}` : `แก้ค่าที่ชั่วโมง ${e.h}${e.ch.length > 1 ? ` (${e.ch.length} ช่อง)` : ''}`, ch:e.ch.map(c=>({ f:c.fld, from:v(c.from), to:v(c.to) })), noch: e.type!=='late' && !e.ch.length, note:e.why || '' }); });
    });
    return out.sort((a,b)=>String(b.at).localeCompare(String(a.at)));
  }

  /* ---------- ประวัติใบนี้ (แสดงเหนือฟอร์ม กดอ่าน) : ใครบันทึก ส่ง ตีกลับ แก้ไข เวลาไหน ---------- */
  /* ข้อความการเปลี่ยนค่า อ่านง่าย ไม่ขีดทับ: "วัตถุดิบ: เปลี่ยนจาก หัวมัน เป็น แป้งมัน" */
  const chTxt = c => { const e = v => v==='ว่าง' || v==='' || v==null, nd = String(c.from).startsWith('ไม่มีข้อมูล');
    return `<span class="hv-chf">${esc(c.f)}</span><span class="hv-chl">เดิม: ${e(c.from) ? '(ว่าง)' : nd ? '(ไม่มีข้อมูล)' : esc(c.from)}</span><span class="hv-chl">แก้: <b>${e(c.to) ? '(ว่าง)' : esc(c.to)}</b></span>`; };
  function logItems(date){
    const T = { oprec:'บันทึก', shok:'ตรวจ', adok:'ตรวจ', send:'ส่ง', adfwd:'ส่ง', shret:'ตีกลับ', qcret:'ตีกลับ', adret:'ตีกลับ', hdret:'ตีกลับ', hdok:'เสร็จสมบูรณ์' };
    const D = { send:'ส่งให้พนักงานสำนักงาน', adfwd:'ส่งต่อให้หัวหน้าแผนก', adok:'พนักงานสำนักงานตรวจแล้ว', hdok:'หัวหน้าแผนกตรวจ ใบนี้จบแล้ว' };
    const out = flowItems(date).map(x=>({ at:x.at, c: T[x.act]==='แก้ไข' ? 'y' : x.c, tag:T[x.act] || '', t: D[x.act] || x.t, by:x.by, rl:x.rl, hrs: x.act==='oprec' ? [] : (x.hrs||[]), note:x.note || '', ret: T[x.act]==='ตีกลับ' }));
    const g = new Map(); editItems(date).forEach(e=>{ const k = e.at+'|'+e.h+'|'+e.by; if (!g.has(k)) g.set(k, { ...e, ch:[] }); if (e.type!=='late' && e.type!=='nof') g.get(k).ch.push(e); });
    const v = x => x==null ? 'ไม่มีข้อมูลค่าเดิม' : x==='' ? 'ว่าง' : x;
    g.forEach(e=>out.push({ at:e.at, c:'y', tag:'แก้ไข', t: e.type==='late' ? `บันทึกย้อนหลังที่ชั่วโมง ${e.h}` : `แก้ค่าที่ชั่วโมง ${e.h}`, by:e.by, rl:e.rl, hrs:[], note:e.why || '', ch:e.ch.map(c=>({ f:c.fld, k:c.k, from:v(c.from), to:v(c.to) })), h:e.h, noch: e.type!=='late' && !e.ch.length }));
    return out.sort((a,b)=>String(a.at).localeCompare(String(b.at)));
  }
  function logPop(date, hev){
    const L = logItems(date).filter(x=>x.tag!=='บันทึก').reverse();
    const IC = { 'ส่ง':'→', 'ตีกลับ':'↩', 'แก้ไข':'✎', 'ตรวจ':'✓', 'เสร็จสมบูรณ์':'✓' };
    const verb = x => String(x.t).replace(/^(หัวหน้างาน|หัวหน้าแผนก|ออฟฟิศ|พนักงานสำนักงาน)\s*/, '');
    const days = [...new Set(L.map(x=>String(x.at).slice(0,10)))];
    const item = x => `<li class="${x.c}${hev && x.at===hev ? ' hl' : ''}"><span class="av" aria-hidden="true">${IC[x.tag] || '•'}</span><div class="m">
        <div class="s"><b>${esc(verb(x))}</b><span class="tm">${String(x.at).slice(11,16)}</span></div>
        <div class="by">${esc(x.by || '–')}${x.rl ? ` · ${esc(x.rl)}` : ''}</div>
        ${(x.ch||[]).map(c=>`<div class="ch" data-qcgo="${x.h}|${c.k}" title="ดูในเอกสาร">${chTxt(c)}</div>`).join('')}
        ${x.note ? `<div class="q">${x.ret || x.tag==='แก้ไข' ? 'เหตุผล' : 'หมายเหตุ'}: ${esc(x.note)}</div>` : ''}</div></li>`;
    qcPop(`<div class="hd"><h3>ประวัติเอกสาร ${fmtDate(date)}</h3><span class="muted">${L.length} รายการ · ล่าสุดอยู่บน</span></div>
      <div class="bd">${L.length ? days.map(d=>`<div class="hv-afd">${fmtDate(d)}</div><ul class="hv-af">${L.filter(x=>String(x.at).slice(0,10)===d).map(item).join('')}</ul>`).join('') : '<div class="hv-empty">ยังไม่มีประวัติ</div>'}</div>
      <div class="ft"><button class="btn" data-qcx>ปิด</button></div>`);
    const p = document.getElementById('qcPop'); if (p){ p.classList.add('dock', 'hv-chk', 'hv-logp'); document.body.classList.add('qcdock'); const hl = p.querySelector('li.hl'); if (hl) hl.scrollIntoView({ block:'center' }); }
  }

  /* ---------- หัวหน้าเอกสาร แบบหน้าออฟฟิศ: แถบตีกลับ · การ์ดหัวเอกสาร · ขั้นตอน 1–4 · ประวัติเอกสาร ---------- */
  const hrRange = hs => { const L = [...new Set(hs)].sort((a,b)=>HOURS.indexOf(a)-HOURS.indexOf(b)); if (!L.length) return '';
    const out = []; let st = L[0], pv = L[0];
    L.slice(1).concat([null]).forEach(h=>{ if (h && HOURS.indexOf(h)===HOURS.indexOf(pv)+1){ pv = h; return; } out.push(st===pv ? st : `${st}–${pv}`); st = pv = h; });
    return out.join(', '); };
  /* หัวเอกสารของหัวหน้างาน + หัวหน้าแผนก (vid='sign') = แบบเดียวกับออฟฟิศ (23/12): .dvh + แถบตรวจสอบ .qcbar + ไทม์ไลน์ docTimeline ของไฟล์หลัก · ปุ่มส่งออกยังอยู่ */
  function shTop(date, x, vid){
    const tm = at => at ? ` · ${fmtDate(String(at).slice(0,10))} ${String(at).slice(11,16)} น.` : '';
    const wt = waitOp(x).length, todo = x.pend.length - wt, OK = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M20 6 9 17l-5-5"/></svg>';
    const bRet = '<button type="button" class="btn" data-hretopen>ตีกลับ</button>', bChk = t => `<button type="button" class="btn primary" data-hshall>${OK}${t}</button>`;
    let c = '', t = '', sub = '', b = '';
    if (x.s==='signed'){ c = 'ok'; t = `✓ หัวหน้าแผนกลงนามแล้ว · ${esc(x.sg.by)}${tm(x.sg.at)}`; }
    else if (vid==='sign'){
      if (x.s==='hd'){ t = 'ยังไม่ได้ตรวจสอบ'; sub = 'กด "ตรวจสอบ" ให้ระบบเช็คเอกสาร แล้วกดตรวจสอบสำเร็จ หรือตีกลับพร้อมหมายเหตุ'; b = bChk('ตรวจสอบ').replace('data-hshall', 'data-hsignopen'); }
      else if (backHd(x)){ c = 'ret'; t = `↩ ตีกลับให้หัวหน้างาน · ${esc(x.sg.by || '–')}${tm(x.sg.at)}`; sub = `<span class="qcrn">หมายเหตุที่ตีกลับ:</span> ${esc(x.sg.reason || '–')} · ${retInfo(x, 'sign').t}`; }
      else { t = 'ยังไม่ถึงขั้นของคุณ'; sub = { of:'รอสำนักงานตรวจ', send:'รอหัวหน้างานส่ง' }[x.s] || 'รอหัวหน้างานตรวจ'; } }
    else if (x.ret.length){ const r = x.rows[x.ret[0]]._ret || {}; c = 'ret'; t = `↩ ตีกลับให้หัวหน้างาน ${x.ret.length} แถว${r.by ? ` · ${esc(r.by)}` : ''}${tm(r.at)}`; sub = `<span class="qcrn">หมายเหตุที่ตีกลับ:</span> ${esc(r.reason || '–')}`; b = bChk('แก้ไขการตรวจสอบ'); }
    else if (todo > 0){ t = 'ยังไม่ได้ตรวจสอบ'; sub = 'กด "ตรวจสอบ" ให้ระบบเช็คเอกสาร แล้วกดตรวจทั้งใบ หรือตีกลับพร้อมหมายเหตุ'; b = bChk('ตรวจสอบ'); }
    else if (wt){ c = 'ret'; t = `↩ ตีกลับให้พนักงาน ${wt} แถว`; sub = 'รอพนักงานแก้ แล้วใบจะกลับมาให้ตรวจ'; b = x.hs.length > wt ? bRet : ''; }
    else if (x.s==='send'){ const L = x.hs.map(k=>x.rows[k]).filter(rvd).sort((a, z)=>String(z._rvAt||'').localeCompare(String(a._rvAt||'')))[0]; c = 'ok'; t = `✓ ตรวจสอบแล้ว${L ? ` · ${esc(L.reviewer)}${tm(L._rvAt)}` : ''}`; sub = 'กดส่งให้พนักงานสำนักงานตรวจต่อ';
      b = bRet + '<button type="button" class="btn primary" data-hsend><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>ส่งให้พนักงานสำนักงาน</button>'; }
    else { c = 'ok'; t = x.snd ? `✓ ส่งให้พนักงานสำนักงานแล้ว · ${esc(x.snd.by || '–')}${tm(x.snd.at)}` : '✓ ตรวจสอบแล้ว'; }
    return `<div class="dvh"><button type="button" class="dvback" data-hback title="กลับไปรายการเอกสาร" aria-label="กลับ"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 6l-6 6 6 6"/></svg></button>
        <div class="dvt"><h2>เอกสารวันผลิต ${fmtDate(date)}</h2><span>${esc(docCode())} · ${esc(docRevTxt())} · WIP1 บันทึกการควบคุม Work in-process 1</span></div><div style="flex:1"></div>
        <div class="dvex"><button type="button" class="btn" data-pdf="${date}">${AR_SVG('<path d="M6 2.5h8.5L19.5 7.5V20a1.5 1.5 0 0 1-1.5 1.5H6A1.5 1.5 0 0 1 4.5 20V4A1.5 1.5 0 0 1 6 2.5z"/><path d="M14.5 2.5v5h5M8 13h8M8 16.5h5"/>')}ส่งออก PDF</button><button type="button" class="btn" data-xlsx="${date}">${AR_SVG('<rect x="3.5" y="3.5" width="17" height="17" rx="2"/><path d="M3.5 9h17M3.5 14.5h17M9.5 9v11.5"/>')}ส่งออก Excel</button></div>
        <div class="dvst"><small>บันทึกแล้ว</small><b>${x.hs.length}<i>/24 ชม.</i></b></div></div>
      <div class="qcbar ${c}"><div class="qct"><span class="qcst ${c}">${t}</span>${sub ? `<small>${sub}</small>` : ''}</div>${b}</div>
      ${docTimeline(date)}`;
  }
  /* เปิดจากหน้าประวัติ: กางประวัติเอกสารและเน้นรายการนั้น */
  function shHev(el, at){ const d = el.querySelector('.dtl details'); if (!d || !at) return; const k = `${fmtDate(String(at).slice(0,10))} ${String(at).slice(11,16)} น.`;
    const li = [...d.querySelectorAll('li')].find(x=>x.querySelector('time')?.textContent===k); if (li){ d.open = true; li.classList.add('hl'); } }
  /* ---------- 3) ส่งกะของหัวหน้างาน: ข้อมูลจากระบบ ---------- */
  const sysSel = new Set();
  function sysItems(sd, sid){   /* ข้อมูลของหัวหน้างานกะนี้ (22/12): งานที่ทำ → สิ่งที่ทำวันนี้ · งานที่ยังไม่เสร็จ → งานค้าง */
    const sh = SHIFTS.find(x=>x.id===sid); if (!sh) return [];
    _date = sd; const rows = rowsOf(sd), s = shiftStat(sd, sh), hs = sh.hours.filter(h=>hasData(rows[h])), out = [];
    const add = (t, to) => out.push({ t, to }), rg = L => hrRange(L);
    const x = info(sd), inSh = at => { if (!at) return false; const h = String(at).slice(11,13)+':00'; return sh.hours.includes(h) || (String(at).slice(0,10) > sd && sh.id===SHIFTS[SHIFTS.length-1].id && h < '08:00'); };
    /* สิ่งที่ทำวันนี้ */
    const rv = hs.filter(h=>isHeadName(rows[h].reviewer));
    if (rv.length) add(`ตรวจเอกสาร WIP1 ${rv.length} แถว (ชม. ${rg(rv)})`, 'did');
    hs.forEach(h=>logsOf(rows[h]).filter(l=>l.sh || isHeadName(l.by)).forEach(l=>{ const ks = (l.ch||[]).map(c=>fldName(c.k)).concat((l.ch||[]).length ? [] : (l.f||[]).map(fldName));
      add(`แก้บันทึกชั่วโมง ${h}${ks.length ? ` · ${[...new Set(ks)].join(', ')}` : ''}${l.why ? ` (${l.why})` : ''}`, 'did'); }));
    const rs = new Map(); hs.forEach(h=>{ const r = rows[h]._retSh; if (r && r.at){ const k = r.at+'|'+(r.reason||''); if (!rs.has(k)) rs.set(k, { r, hs:[] }); rs.get(k).hs.push(h); } });
    rs.forEach(({ r, hs:H })=>add(`ตีกลับให้พนักงานแก้ ชม. ${rg(H)}${r.reason ? ` (${r.reason})` : ''}`, 'did'));
    if (x && x.snd) add(`ส่งเอกสาร WIP1 วันผลิต ${fmtDate(sd)} ให้พนักงานสำนักงาน ${hhm(x.snd.at)}`, 'did');
    if (hs.length) add(`ติดตามการบันทึก WIP1 ของพนักงาน ${hs.length}/8 ชม.${s.people.length ? ` (${s.people.join(', ')})` : ''}`, 'did');
    /* งานค้าง */
    if (x){ const wt = waitOp(x).filter(h=>sh.hours.includes(h)); if (wt.length) add(`รอพนักงานแก้ ชม. ${rg(wt)} แล้วตรวจอีกครั้ง`, 'p5');
      const pd = x.pend.filter(h=>sh.hours.includes(h) && !wt.includes(h)); if (pd.length) add(`ยังไม่ได้ตรวจ ${pd.length} แถว (ชม. ${rg(pd)})`, 'p5');
      if (x.ret.length) add(`ใบถูกตีกลับมา ${x.ret.length} แถว ต้องแก้และตรวจใหม่`, 'p5');
      if (!x.snd && !x.pend.length) add(`ตรวจครบแล้ว รอส่งเอกสาร WIP1 ให้พนักงานสำนักงาน`, 'p5'); }
    if (s.miss.length) add(`ชั่วโมงที่พนักงานยังไม่บันทึก ${rg(s.miss)} ให้ตามบันทึก`, 'p5');
    const bm = new Map(); s.issues.forEach(i=>{ const k = i.f; if (!bm.has(k)) bm.set(k, []); bm.get(k).push(i.h); });
    bm.forEach((H, f)=>add(`${f} เกินเกณฑ์ (ชม. ${rg(H)}) เฝ้าดูต่อ`, 'p5'));
    const noQc = hs.filter(h=>rows[h].phqc==null || rows[h].phqc==='');
    if (noQc.length) add(`ยังไม่มีผล pHQC ชม. ${rg(noQc)} ติดตามกับ QC`, 'p5');
    return out.map((o, i)=>({ ...o, id:i }));
  }
  function sysBox(){
    const v = document.getElementById('v-hand'), f19 = v && v.querySelector('.f19'); if (!f19 || !hsw.real || f19.querySelector('.hv-sys')) return;
    const [sd, sid] = String(hSel||'').split('|'); if (!sd) return;
    const its = sysItems(sd, sid), F = (store.hand[hSel] || {}).f19 || {};
    const col = k => k==='did' ? 'what' : 'topic';
    ['did','p5'].forEach(key=>{
      const card = f19.querySelector(`.hlc .hll textarea[data-hf^="${key}."]`)?.closest('.hlc'); if (!card) return;
      const list = F[key] || [], L = its.filter(i=>i.to===key), dis = !!card.querySelector('textarea[data-hf]')?.disabled;
      /* แถวที่มาจากระบบ ซ่อนจากช่องเขียนเอง (แสดงเป็นติ๊กแทน) */
      list.forEach((r, i)=>{ if (r && r.sys){ const ta = card.querySelector(`textarea[data-hf="${key}.${i}.${col(key)}"]`); ta && ta.closest('.hlr')?.classList.add('hide'); } });
      let n = 0; card.querySelectorAll('.hlr:not(.hide) .hlno').forEach(e=>e.textContent = ++n);
      const on = new Set(list.filter(r=>r && r.sys).map(r=>r[col(key)]));
      const extra = list.filter(r=>r && r.sys && !L.some(i=>i.t===r[col(key)]));   /* ติ๊กไว้ก่อนแล้ว แต่ข้อมูลเปลี่ยน: ยังโชว์ให้เห็น */
      if (!L.length && !extra.length) return;
      const rowsH = [...L.map(i=>i.t), ...extra.map(r=>r[col(key)])].map((t, j)=>`<label class="hv-ck"><input type="checkbox" data-hsys="${key}|${j}" ${on.has(t) ? 'checked' : ''} ${dis ? 'disabled' : ''}><span>${esc(t)}</span></label>`).join('');
      const all = [...L.map(i=>i.t), ...extra.map(r=>r[col(key)])];
      card.querySelector('.hll').insertAdjacentHTML('beforebegin', `<div class="hv-sys" data-k="${key}"><div class="hv-syh"><b>${key==='did' ? 'ระบบดึงจากงานหัวหน้างานกะนี้' : 'ระบบดึงงานที่ยังไม่เสร็จ'}</b><small>ติ๊กเลือกรายการ${key==='did' ? 'ที่ทำ' : 'ที่จะฝากกะถัดไป'}</small><span class="grow"></span>${dis ? '' : `<button type="button" class="hv-sya" data-hsysall="${key}">${all.every(t=>on.has(t)) ? 'ยกเลิกทั้งหมด' : 'เลือกทั้งหมด'}</button>`}</div>${rowsH}</div><div class="hv-syw">เขียนเพิ่มเอง (ถ้ามี)</div>`);
      const bx = card.querySelector('.hv-sys');
      const apply = picks => { const f = f19Of(hSel), c = col(key);
        f[key] = [...(f[key]||[]).filter(r=>!r.sys && String(r[c]||'').trim()), ...picks.map(t=>({ [c]:t, sys:1 }))];
        if (!f[key].some(r=>!r.sys)) f[key].push({});   /* เหลือช่องเขียนเองอย่างน้อย 1 ช่อง */
        save(); renderHand(); };
      bx.addEventListener('change', e=>{ if (!e.target.matches('[data-hsys]')) return; apply([...bx.querySelectorAll('[data-hsys]:checked')].map(c=>all[+c.dataset.hsys.split('|')[1]])); });
      bx.addEventListener('click', e=>{ if (!e.target.closest('[data-hsysall]')) return; apply(all.every(t=>on.has(t)) ? [] : all); });
    });
  }

  /* 23/12: เอาการล็อกเมนูจนกว่าจะกดรับกะออก (recvNeed/recvForce/recvHook) ให้เหมือนพนักงาน · เข้าระบบยังเจอหน้าส่งกะก่อน */

  /* ---------- 6) รายละเอียดถัง SAC ---------- */
  function tankPop(no){
    const X = bizDate === SAC_X.date ? SAC_X : null; if (!X) return;
    const t = X.tanks.find(k=>k.no===no), e = TANK_X.find(k=>k.no===no);
    const TL = { age:'บ่ม', pull:'ดึงใช้', fill:'กำลังเติม', empty:'ว่าง' }, s0 = !t || t.st==='empty' ? 'empty' : t.st, st = s0==='age' && no===11 ? 'fill' : s0;
    const row = (a, b) => `<div class="hv-tdr"><span>${a}</span><b>${b}</b></div>`, lv = st==='empty' ? 0 : e ? e.lv : 0;
    openPop(`<div class="hd"><small>ถัง SAC · วันผลิต ${fmtDate(X.date)}</small><h3>SAC ${no}</h3><p><span class="hv-tdst ${st}">${TL[st]}</span>${no===11 && s0==='age' ? ' <span class="muted">(ตัวอย่างสถานะ)</span>' : ''}</p><button class="xb" data-hclose aria-label="ปิด">${ico('x')}</button></div>
      <div class="bd">${st==='empty' ? '<div class="hv-empty">ถังว่าง ไม่มีน้ำเชื่อมในถัง</div>' : `
        <div class="hv-tdlv"><div class="hv-tdbar"><i class="${st}" style="width:${Math.round(lv*100)}%"></i></div><b class="mono">${Math.round(lv*100)}%</b></div>
        <div class="hv-tdg">
          ${row('ชนิด', esc(t.t))}${row('ลำดับถัง', esc(t.id))}${e && e.b ? row('Batch', esc(e.b)) : ''}${row('ขนาดถัง', `${fx(t.m3,0)} m³`)}
          ${row('เข้า', `${fx(t.in,3)} TDS`)}${row('ออก', `${fx(t.out,3)} TDS`)}${row('คงเหลือ', `${fx(t.in-t.out,3)} TDS`)}
          ${e && e.d ? row('วันที่เข้าบ่ม', esc(e.d)) : ''}${e && e.age ? row('อายุบ่ม', `${esc(e.age)} ชม.`) : ''}${t.sludge!=null ? row('Sludge', `${fx(t.sludge,3)} TDS`) : ''}
        </div>`}</div>
      <div class="ft"><button class="btn" data-hclose style="flex:1;justify-content:center">ปิด</button></div>`);
    pop().classList.add('hv-sheet');
  }

  function v72Css(){
    if (document.getElementById('hvCss72')) return;
    const s = document.createElement('style'); s.id = 'hvCss72'; s.textContent = `
      .hv-mcard{padding:16px 18px;margin:0 0 14px}.hv-mct{display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:8px}.hv-mct h3{margin:0;font-size:16px}
      .hv-mbad{color:#B42318;font-weight:600;font-size:14px}.hv-mok{color:#2F6B1F;font-weight:600;font-size:14px}
      .hv-mleg{display:flex;flex-wrap:wrap;gap:6px 16px;font-size:12.5px;color:var(--muted);margin:0 0 10px}.hv-mleg i{display:inline-block;width:12px;height:12px;border-radius:3px;margin-right:5px;vertical-align:-1px}
      .hv-mleg i.ok,.hv-mh.ok{background:#E3F1D6;border:1px solid #9CCB5B;color:#2F5B17}.hv-mleg i.miss,.hv-mh.miss{background:#FDE2DF;border:1px solid #E2786C;color:#A0281C}
      .hv-mleg i.cur,.hv-mh.cur{background:#fff;border:2px solid #145629;color:#145629}.hv-mleg i.wait,.hv-mh.wait{background:#F3F4F1;border:1px solid #D9DDD5;color:#9AA596}
      .hv-mh.na{background:#F3F4F1;border:1px dashed #C9CFC6;color:#9AA596}
      .hv-mgrid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px}
      .hv-msn{display:flex;align-items:baseline;gap:8px;flex-wrap:wrap;margin-bottom:6px;font-size:14px}.hv-msn em{font-style:normal;font-size:13px;color:var(--muted);margin-left:auto}.hv-msn em.bad{color:#B42318;font-weight:600}.hv-msn em.ok{color:#2F6B1F}
      .hv-mhs{display:grid;grid-template-columns:repeat(8,minmax(0,1fr));gap:4px}
      .hv-mh{height:34px;min-width:0;border-radius:6px;font:600 12.5px "Plex Mono",monospace;cursor:pointer;padding:0}.hv-mh:active{transform:scale(.95)}
      .hv-mwho{font-size:12.5px;color:var(--muted);margin-top:6px}.hv-mwho .bad,.hv-mls{color:#B42318}
      .hv-mls{font-size:12.5px;margin-top:3px;font-weight:600}
      @media (max-width:900px){.hv-mgrid{grid-template-columns:1fr}.hv-mh{height:38px}}
      .hv-shw .hv-mlist{color:#B42318;font-weight:600;font-family:"Plex Mono",monospace;font-size:12.5px}
      html.hv-head body.qcdock .hv-paper,html.hv-head body.qcdock .hv-dh,html.hv-head body.qcdock .hv-mcard{margin-right:412px}
      html.hv-head #qcPop.hv-chk .ft{flex-wrap:wrap}
      @media (max-width:820px){html.hv-head #qcPop.dock{padding:0;align-items:flex-end;justify-content:stretch}
        html.hv-head #qcPop.dock .box{width:100%;height:58vh;border-radius:18px 18px 0 0;box-shadow:0 -10px 30px rgba(0,0,0,.18)}
        html.hv-head body.qcdock .hv-paper{margin-right:0;margin-bottom:60vh}html.hv-head body.qcdock .hv-dh,html.hv-head body.qcdock .hv-mcard{margin-right:0}
        html.hv-head #qcPop .ft .btn{flex:1 1 auto;justify-content:center}}
      .hv-htabs{display:flex;gap:6px;padding:0 26px 10px;border-bottom:1px solid var(--line-soft)}
      .hv-htabs button{border:1px solid var(--line);background:#fff;border-radius:999px;padding:8px 16px;font:inherit;font-size:14px;cursor:pointer}.hv-htabs button.on{background:#145629;color:#fff;border-color:#145629}.hv-htabs b{margin-left:4px}
      .hv-hst{overflow:auto}.hv-hsttb{width:100%;font-size:13.5px}.hv-hsttb td{vertical-align:top}.hv-hsttb .muted{font-size:12px}
      .hv-hfrom{color:#8A6D00;text-decoration:line-through;text-decoration-color:rgba(138,109,0,.45)}.hv-hto{font-weight:600;background:#FFF6C9}
      .hv-hlate{display:inline-block;padding:2px 8px;border-radius:6px;background:#FDEBD8;color:#9A4A06;font-size:12.5px}
      @media (max-width:760px){.hv-hsttb thead{display:none}.hv-hsttb,.hv-hsttb tbody,.hv-hsttb tr,.hv-hsttb td{display:block}
        .hv-hsttb tr{border:1px solid var(--line);border-radius:10px;padding:8px 12px;margin-bottom:10px}.hv-hsttb td{border:0;padding:3px 0;display:grid;grid-template-columns:110px 1fr;gap:8px}
        .hv-hsttb td::before{content:attr(data-l);color:var(--muted);font-size:12.5px;font-weight:400;text-decoration:none}}
      .hv-tl{list-style:none;margin:0;padding:0 0 0 6px}.hv-tl li{display:grid;grid-template-columns:18px 1fr;gap:10px;position:relative;padding:0 0 16px}
      .hv-tl li::before{content:"";position:absolute;left:6px;top:16px;bottom:0;width:2px;background:var(--line)}.hv-tl li:last-child::before{display:none}
      .hv-tl li>i{width:14px;height:14px;border-radius:50%;margin-top:4px;background:#9CCB5B}.hv-tl li.r>i{background:#D0473B}.hv-tl li.b>i{background:#3B6FB6}
      .hv-tl b{font-size:14.5px}.hv-tl .muted{font-size:13px}.hv-tlh,.hv-tln{font-size:13px;margin-top:3px}.hv-tln{color:#7A2B21}
      .hv-sys{border:1px solid var(--line-soft);background:#FAFCF7;border-radius:12px;padding:10px 10px 6px;margin:14px 16px 0}
      .hv-syh{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:6px}.hv-syh b{font-size:13.5px;color:var(--forest)}.hv-syh small{color:var(--muted);font-size:12.5px}.hv-syh .grow{display:none}
      .hv-sya{margin-left:auto;border:1px solid var(--line);background:#fff;color:var(--forest);border-radius:999px;padding:4px 12px;font-size:12.5px;font-weight:600;cursor:pointer}
      .hv-ck{display:flex;align-items:flex-start;gap:10px;padding:7px 6px;line-height:1.5;color:var(--muted);border-radius:8px;font-size:14px;cursor:pointer}.hv-ck input{width:18px;height:18px;margin:2px 0 0;flex:none;accent-color:var(--forest)}
      .hv-ck:hover{background:var(--tint)}.hv-ck:has(input:checked){color:var(--ink)}.hv-syw{font-size:12.5px;font-weight:600;color:var(--muted);margin:14px 16px -6px}
      .hv-tk[data-htank]{cursor:pointer}.hv-tk[data-htank]:focus-visible{outline:3px solid #9CCB5B;outline-offset:2px}
      @media (max-width:900px){.hv-tks{grid-template-columns:repeat(3,minmax(0,1fr))!important}}
      @media (max-width:560px){.hv-tks{grid-template-columns:repeat(2,minmax(0,1fr))!important}}
      .hv-tdst{display:inline-block;padding:3px 12px;border-radius:999px;font-weight:600;font-size:13.5px;color:#fff;background:#C9CFC6}.hv-tdst.age{background:#D0473B}.hv-tdst.pull{background:#E8962A}.hv-tdst.fill{background:#5E9B2E}.hv-tdst.empty{color:#4A5248}
      .hv-tdlv{display:flex;align-items:center;gap:12px;margin-bottom:14px}.hv-tdlv b{font-size:20px}.hv-tdbar{flex:1;height:14px;border-radius:999px;background:#EEF1EC;overflow:hidden}.hv-tdbar i{display:block;height:100%;background:#7DBB42}
      .hv-tdbar i.age{background:#D0473B}.hv-tdbar i.pull{background:#E8962A}
      .hv-tdg{display:grid;grid-template-columns:1fr 1fr;gap:0 18px}.hv-tdr{display:flex;justify-content:space-between;gap:10px;padding:9px 0;border-bottom:1px solid var(--line-soft);font-size:14.5px}.hv-tdr span{color:var(--muted)}
      @media (max-width:640px){#hvPop.hv-sheet{padding:0;align-items:flex-end}#hvPop.hv-sheet .box{width:100%;border-radius:18px 18px 0 0;max-height:85vh}.hv-tdg{grid-template-columns:1fr}}
      .hv-hx{margin:0 0 14px}.hv-hx h2 .hv-mbad{font-style:normal;font-size:15px;margin-left:8px;vertical-align:3px}.hv-hx .hxl span.hna{color:var(--muted)}.hv-hx .hxl{width:330px}
      .hv-hst-st{display:inline-block;padding:3px 10px;border-radius:999px;font-size:13px;font-weight:600;white-space:nowrap}
      .hv-hst-st.b{background:#E3ECF8;color:#24518F}.hv-hst-st.r{background:#FDE2DF;color:#A0281C}.hv-hst-st.g{background:#E3F1D6;color:#2F5B17}.hv-hst-st.y{background:#FFF1C2;color:#7A5A00}
.hv-hdt b{font-weight:600;font-size:14.5px}.hv-hdt div,.hv-hdoc div,.hv-hby div{font-size:12.5px;color:var(--muted);margin-top:2px}.hv-hdoc{font-size:13px}.hv-hby b{font-weight:600}
      .hv-hti{font-size:13.5px;margin-top:2px}.hv-hchg{display:grid;grid-template-columns:minmax(0,1fr);gap:3px 12px;margin-top:6px;padding:6px 10px;background:#FAFBF7;border:1px solid var(--line);border-radius:8px;font-size:13px;width:fit-content;max-width:100%}
      .hv-hchg .f{color:var(--muted)}.hv-hchg s{color:#8A8F86}.hv-hchg i{font-style:normal;color:var(--muted);margin:0 6px}.hv-hchg ins{text-decoration:none;font-weight:600;background:#FFF6C9;padding:0 4px;border-radius:4px}
      .hv-why span{color:var(--muted);margin-right:4px}.hv-why span::after{content:":"}
      .hv-log{margin:0 0 14px;padding:0;overflow:hidden}.hv-logh{all:unset;box-sizing:border-box;display:flex;align-items:center;gap:10px;flex-wrap:wrap;width:100%;padding:12px 16px;cursor:pointer;font-size:14px}
      .hv-logh:focus-visible{outline:2px solid var(--brand,#2F5B17);outline-offset:-2px}.hv-logh>svg{width:18px;height:18px;color:var(--muted)}.hv-logh .grow{flex:1}
      .hv-lgc{font-size:12.5px;padding:2px 9px;border-radius:999px;font-weight:600}.hv-lgc.b{background:#E3ECF8;color:#24518F}.hv-lgc.r{background:#FDE2DF;color:#A0281C}.hv-lgc.y{background:#FFF1C2;color:#7A5A00}.hv-lgc.z{background:#F1F3EF;color:#9AA095}
      .hv-lgl{font-size:13px;color:var(--muted)}.hv-lgt{font-size:13px;font-weight:600;color:var(--brand,#2F5B17)}.hv-lgt .c{display:none}.hv-log.on .hv-lgt .o{display:none}.hv-log.on .hv-lgt .c{display:inline}
      .hv-logb{display:none;border-top:1px solid var(--line);padding:6px 16px 14px;max-height:420px;overflow:auto}.hv-log.on .hv-logb{display:block}
      .hv-lgd{font-size:12.5px;font-weight:700;color:var(--muted);margin:12px 0 6px}
      .hv-dl{list-style:none;margin:0;padding:0}.hv-dl li{display:grid;grid-template-columns:46px 14px minmax(0,1fr);gap:10px;position:relative;padding:0 0 14px}
      .hv-dl li::before{content:"";position:absolute;left:62px;top:14px;bottom:0;width:2px;background:var(--line)}.hv-dl li:last-child::before{display:none}
      .hv-dl .tm{font-size:13px;font-weight:600;padding-top:3px;text-align:right}.hv-dl li>i{width:12px;height:12px;border-radius:50%;margin-top:6px;background:#9CCB5B;position:relative;z-index:1}
      .hv-dl li.r>i{background:#D0473B}.hv-dl li.b>i{background:#3B6FB6}.hv-dl li.y>i{background:#E0B21C}
      .hv-dl .ln{display:flex;align-items:center;gap:8px;flex-wrap:wrap}.hv-dl .ln .hv-hst-st{font-size:12px;padding:2px 8px}.hv-dl .ln b{font-weight:600}.hv-dl .who{font-size:13px;margin-top:2px}.hv-dl .who span{color:var(--muted)}
      .hv-dl li.hl .bx{background:#FFFBE6;box-shadow:0 0 0 6px #FFFBE6;border-radius:4px}
      @media (max-width:760px){.hv-lgl{flex-basis:100%;order:9}.hv-dl li{grid-template-columns:40px 12px minmax(0,1fr)}.hv-dl li::before{left:55px}}
      .hv-htb td{vertical-align:top}.hv-hch{font-size:13px;margin-top:3px}.hv-hch s{color:#8A6D00}.hv-hch ins{text-decoration:none;font-weight:600;background:#FFF6C9;padding:0 4px;border-radius:4px}
      @media (max-width:760px){.hv-htb thead{display:none}.hv-htb,.hv-htb tbody{display:block}.hv-htb tr{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:4px 10px;border-bottom:1px solid var(--line);padding:12px 14px}
        .hv-box .hv-htb td{display:block;border:0!important;padding:0!important;text-align:left!important;background:none}.hv-htb td:nth-child(1){font-size:13px;color:var(--muted)}.hv-htb td:nth-child(2),.hv-htb td:last-child{display:none!important}
        .hv-htb td:nth-child(3){grid-column:1 / 3}.hv-htb td:nth-child(4),.hv-htb td:nth-child(5){grid-column:1 / 3}.hv-htb td:nth-child(5){font-size:13px}.hv-htb td:nth-child(5) div{display:inline;margin-left:6px}}
      @media (max-width:760px){.hv-dh .hv-top{flex-wrap:wrap}.hv-dh .hv-exps{flex-wrap:wrap;width:100%}.hv-mcard{padding:12px}}
    `;
    document.head.appendChild(s);
  }
  function v72Init(){
    v72Css(); goHook(); chkBind(); saveHook(); opEditHook();
    /* ป๊อปอัปบังคับ (ตั้งค่าบัญชีครั้งแรก) ไม่ปิดด้วย Esc */
    document.addEventListener('keydown', e=>{ if (e.key==='Escape' && pop() && pop().querySelector('.hv-force')) e.stopImmediatePropagation(); }, true);
    flowAll();
  }

  /* =================== render / event =================== */
  function render(vid){ return el => { css();
    st[vid].open ? docPage(el, vid) : listPage(el, vid);
    badge(); }; }
  function rerender(){ for (const v of ['review','sign']){ const el = document.getElementById('v-'+v); if (el && !el.classList.contains('hide')) render(v)(el); } badge(); }

  function bindView(vid){
    const el = document.getElementById('v-'+vid); if (!el) return;
    el.addEventListener('click', e=>{
      const t = e.target;
      const ep = t.closest('[data-pdf]'); if (ep){ e.stopPropagation(); return headPdf(ep.dataset.pdf); }
      const ex = t.closest('[data-xlsx]'); if (ex){ e.stopPropagation(); return headXlsx(ex.dataset.xlsx); }
      if (t.closest('[data-hback]')){
        const xo = vid==='review' && role()==='sh' && st[vid].open ? info(st[vid].open) : null;
        /* เตือนเฉพาะใบที่ยังเป็นงานของหัวหน้างาน: ยังไม่ตรวจ / ตรวจแล้วยังไม่ส่ง · ใบที่ส่งต่อหรือเสร็จสมบูรณ์แล้วไม่เตือน (แก้ 21/12) */
        const xw = xo && ((xo.s==='sh' || xo.s==='ret') && xo.pend.length > waitOp(xo).length ? 'ยังไม่ได้ตรวจใบนี้' : xo.s==='send' ? 'ตรวจแล้ว แต่ยังไม่ได้ส่งให้พนักงานสำนักงาน' : '');
        if (xw){
          openPop(`${head(xo.date, xw, '')}
            <div class="ft hv-ft2"><button class="btn" data-hclose>อยู่ต่อ</button><button class="btn hv-ok" data-hleave="${vid}">ออกจากหน้านี้</button></div>`);
          return; }
        const xh = vid==='sign' && role()==='hd' && st[vid].open ? info(st[vid].open) : null;
        if (xh && xh.s==='hd'){
          openPop(`${head(xh.date, 'ยังไม่ได้ตรวจใบนี้', '')}
            <div class="ft hv-ft2"><button class="btn" data-hclose>อยู่ต่อ</button><button class="btn hv-ok" data-hleave="${vid}">ออกจากหน้านี้</button></div>`);
          return; }
        st[vid].open = null; render(vid)(el); return window.scrollTo(0,0); }
      if (t.closest('[data-hexp]')) return document.getElementById('hvPaper')?.classList.toggle('big');
      const g = t.closest('[data-hgo]'); if (g){ st[g.dataset.hgo].open = null; return setView(g.dataset.hgo); }
      const tb = t.closest('[data-htab]'); if (tb){ st[vid].tab = tb.dataset.htab; st[vid].day = 'all'; st[vid].date = ''; st[vid].q = ''; st[vid].page = 0; Object.assign(st[vid], { pick:'', from:'', to:'' }); if (st[vid].mode==='custom') st[vid].mode = 'day';   /* กดการ์ด = โชว์ครบทุกวัน ตรงกับตัวเลขบนการ์ด */ return render(vid)(el); }
      const sm = t.closest('[data-shmode]'); if (sm){ Object.assign(st[vid], { mode:sm.dataset.shmode, pick:'', page:0 }); return render(vid)(el); }
      const pg = t.closest('[data-hpg]'); if (pg){ st[vid].page += +pg.dataset.hpg; return render(vid)(el); }
      if (t.closest('[data-hreload]')){ toast('โหลดล่าสุดแล้ว'); return render(vid)(el); }
      if (t.closest('[data-hsend]')) return sendPop(st[vid].open);
      if (t.closest('[data-hshall]')) return chkOpen(st[vid].open, true);
      if (t.closest('[data-hnote]')) return notePop(st[vid].open);
      if (t.closest('[data-hpick]')) return pickPop(st[vid].open);
      if (t.closest('[data-hbulk]')) return bulkPop(st[vid].open);
      if (t.closest('[data-hretopen]')){ retSel = new Set(); retQ = ''; return retPop(st[vid].open); }
      if (t.closest('[data-hsignopen]')){ retDate = st[vid].open; return chkOpen(st[vid].open, true); }
      const m = t.closest('[data-hmore]'); if (m){ const ul = m.parentElement.querySelector('ul'); ul.classList.toggle('hide'); m.textContent = ul.classList.contains('hide') ? 'ดูเพิ่ม ˅' : 'ซ่อน ˄'; return; }
      const rw = t.closest('tr[data-hrow2]'); if (rw) return rowPop(st[vid].open, rw.dataset.hrow2, cellKey(t.closest('td')));
      const lb = t.closest('[data-hlog]'); if (lb) return logPop(lb.dataset.hlog, '');
      const o = t.closest('[data-hopen]'); if (o){ st[vid].open = o.dataset.hopen; const ev = o.dataset.hev || ''; st[vid].hev = ev; render(vid)(el); window.scrollTo(0,0); if (ev){ const hl = el.querySelector('.hv-dhist li.hl,.dtl li.hl'); if (hl) hl.scrollIntoView({ block:'center' }); } }
    });
    el.addEventListener('change', e=>{ const k = { shPick:'pick', shFrom:'from', shTo:'to' }[e.target.id]; if (k){ st[vid][k] = e.target.value; st[vid].page = 0; return render(vid)(el); }   /* ช่วงเวลาแบบออฟฟิศ (23/12) */ });
    el.addEventListener('input', e=>{ if (e.target.id==='hvQ'){ st[vid].q = e.target.value; const p = e.target.selectionStart; render(vid)(el); const i = document.getElementById('hvQ'); i.focus(); i.setSelectionRange(p,p); } });
  }

  function bindPop(){
    const p = pop();
    const keepReason = fn => { const r = document.getElementById('hvRetR')?.value || ''; fn(); const t = document.getElementById('hvRetR'); if (t) t.value = r; };
    p.addEventListener('click', e=>{
      const t = e.target;
      if (t===p || t.closest('[data-hclose]')) return closePop();
      if (t.closest('[data-hrowok]')) return rowOk();
      const lv = t.closest('[data-hleave]'); if (lv){ closePop(); st[lv.dataset.hleave].open = null; const ve = document.getElementById('v-'+lv.dataset.hleave); render(lv.dataset.hleave)(ve); return window.scrollTo(0,0); }
      const re = t.closest('[data-hrvedit]'); if (re){ const g = re.closest('.grp'); g.classList.add('ed'); re.remove(); rowLive(); g.querySelector('.rc:not(.hide) [data-hf]')?.focus(); return; }
      if (t.closest('[data-hrowsave]')) return rowSave();
      if (t.closest('[data-hgonote]')){ const n = document.getElementById('hvEdNote'); if (n){ n.scrollIntoView({ block:'center', behavior:'smooth' }); n.focus(); } return; }
      if (t.closest('[data-hopsave]')) return opSave();
      if (t.closest('[data-hdraft]')) return rowDraft();
      const pr = t.closest('[data-hpickrow]'); if (pr) return rowPop(st.review.open, pr.dataset.hpickrow);
      const nd = t.closest('[data-hnotedraft]'); if (nd) return noteSave(nd.dataset.hnotedraft, false);
      const no = t.closest('[data-hnoteok]'); if (no) return noteSave(no.dataset.hnoteok, true);
      if (t.closest('[data-hedit]')) return rowPop(rowCtx.date, rowCtx.h, true);
      if (t.closest('[data-hview]')) return rowPop(rowCtx.date, rowCtx.h, false);
      if (t.closest('[data-hret1]')){ retSel = new Set([rowCtx.h]); retQ = ''; return retPop(rowCtx.date); }
      const b = t.closest('[data-hbulkok]'); if (b) return bulkOk(b.dataset.hbulkok);
      const r = t.closest('[data-hretok]'); if (r) return retOk(r.dataset.hretok);
      const s = t.closest('[data-hsignok]'); if (s) return signOk(s.dataset.hsignok);
      const sa = t.closest('[data-hshallok]'); if (sa) return shAllOk(sa.dataset.hshallok);
      const sd = t.closest('[data-hsendok]'); if (sd) return sendOk(sd.dataset.hsendok);
      if (t.closest('[data-heye]')){ const i = document.getElementById('hvPin'); i.type = i.type==='password' ? 'text' : 'password'; }
    });
    p.addEventListener('change', e=>{
      const c = e.target.closest('[data-hpick]'); if (!c) return;
      c.checked ? retSel.add(c.dataset.hpick) : retSel.delete(c.dataset.hpick);
      const sc = p.querySelector('.hv-pick')?.scrollTop || 0;
      keepReason(()=>retPop(retDate));
      const pk = p.querySelector('.hv-pick'); if (pk) pk.scrollTop = sc;
    });
    p.addEventListener('input', e=>{
      if (e.target.id!=='hvRetQ') return;
      retQ = e.target.value; keepReason(()=>retPop(retDate));
      const i = document.getElementById('hvRetQ'); i.focus(); i.setSelectionRange(retQ.length, retQ.length);
    });
    p.addEventListener('keydown', e=>{ if (e.key!=='Enter' || e.target.id!=='hvPin') return; const b = p.querySelector('[data-hsignok],[data-hbulkok],[data-hsendok]'); if (b) b.click(); });
    p.addEventListener('input', e=>{ if (e.target.id==='hvNote'){ const n = document.getElementById('hvNoteN'); if (n) n.textContent = e.target.value.length; } });
    document.addEventListener('keydown', e=>{ if (e.key==='Escape' && !p.classList.contains('hide')) closePop(); });
  }

  /* ---------- หัวหน้างาน: บันทึกเอกสาร (เลือกแบบฟอร์ม แบบโรงแป้ง) ----------
     แสดงเฉพาะฟอร์มที่หัวหน้างานเป็นผู้กรอก · ตอนนี้ WIP1 ยังไม่มี จึงว่างไว้
     เพิ่มฟอร์มได้ที่ SH_FORMS: { code, name, zone, kind:'ใบรายวัน', open:()=>... } */
  const SH_FORMS = [];
  const fst = { zone:'all', date:'' };
  function formsPage(el){
    css();
    const zones = [...new Set(SH_FORMS.map(f=>f.zone))];
    const list = SH_FORMS.filter(f=>fst.zone==='all' || f.zone===fst.zone);
    const pill = (id, t, n) => `<button class="${fst.zone===id?'on':''}" data-hzone="${esc(id)}">${esc(t)} <span class="n">${n}</span></button>`;
    const groups = [...new Set(list.map(f=>f.zone))].map(z=>{ const fs = list.filter(f=>f.zone===z);
      return `<div class="hv-fgh"><b>${esc(z)}</b><span class="hv-cnt">${fs.length} แบบฟอร์ม</span></div><div class="hv-fcards">${fs.map((f,i)=>`<button class="hv-fcard" data-hform="${SH_FORMS.indexOf(f)}"><span class="ic">${ico('pen')}</span><span class="tx"><span class="code">${esc(f.code)}</span><b>${esc(f.name)}</b></span><span class="tag">${esc(f.kind||'ใบรายวัน')}</span><span class="ar">→</span></button>`).join('')}</div>`; }).join('');
    el.innerHTML = `<div class="hv-forms">
      <button class="hv-backl" data-hgoq>‹ งานรอรับรอง</button>
      <div class="hv-crumb">เริ่มบันทึกเอกสาร</div>
      <div class="hv-h1"><div><h2>เลือกแบบฟอร์ม</h2></div></div>
      <div class="hv-fl">วันที่จะบันทึก</div>
      <input type="date" id="hvFd" class="hv-q" style="width:220px" value="${fst.date || curSlot().date}">
      <div class="muted" style="font-size:13px;margin-top:6px">ใช้วันผลิตปัจจุบันถ้าไม่เลือก</div>
      <div class="hv-fl" style="margin-top:18px">เลือกโซนหรือกลุ่มงาน</div>
      <div class="hv-zones">${pill('all','ทั้งหมด',SH_FORMS.length)}${zones.map(z=>pill(z, z, SH_FORMS.filter(f=>f.zone===z).length)).join('')}</div>
      ${list.length ? groups : `<div class="card hv-empty" style="margin-top:16px">ยังไม่มีแบบฟอร์มที่หัวหน้างานเป็นผู้กรอกในโรงน้ำเชื่อม<br><span style="font-size:13px">เอกสาร WIP1 พนักงานเป็นผู้กรอก หัวหน้างานรับรองที่เมนู "งานรอรับรอง / รอส่ง"</span></div>`}
    </div>`;
    el.onclick = e => {
      if (e.target.closest('[data-hgoq]')) return setView('review');
      const z = e.target.closest('[data-hzone]'); if (z){ fst.zone = z.dataset.hzone; return formsPage(el); }
      const f = e.target.closest('[data-hform]'); if (f){ const fm = SH_FORMS[+f.dataset.hform]; return fm && fm.open ? fm.open(fst.date || curSlot().date) : toast('ยังไม่มีหน้ากรอกของฟอร์มนี้'); }
    };
    el.onchange = e => { if (e.target.id==='hvFd') fst.date = e.target.value; };
    badge();
  }

  /* ---------- แดชบอร์ดการผลิต (หัวหน้า): เรียงตามชีต Dashboard Summary ใน Excel ----------
     ใช้ข้อมูลเดิมของไฟล์หลัก (SAC_X, bizDate) ไม่เปลี่ยนค่า · ตัด T245/T104 (ดูที่สรุปผล WIP1) */
  const BST = { all:'ทั้งหมด', pull:'กำลังดึง', age:'บ่มอยู่', empty:'ว่าง' };
  let bizTab = 'all', bizBusy = false;
  /* ระดับถัง / Batch / วันเข้าบ่ม / อายุบ่ม: ค่าจากชีต DashBoard Sac + Balance ในไฟล์ Excel (วันผลิต 2026-10-01) */
  const TANK_X = [{"no":1,"lv":0.8696,"b":"2MB261015-001","d":"2026-10-15","age":1338.2},{"no":2,"lv":0.9565,"b":"2MB261016-002","d":"2026-10-01","age":1685.4},{"no":3,"lv":0.9565,"b":"2MB261016-002","d":"2026-10-01","age":1682.9},{"no":4,"lv":0.7261,"b":"","d":"2026-10-01","age":1680.2},{"no":11,"lv":0.2634,"b":"2MB261016-002","d":"2026-10-01","age":1687},{"no":15,"lv":0.5916,"b":"2MB261013-004","d":"2026-10-13","age":1387.1},{"no":16,"lv":0.914,"b":"2MB261015-002","d":"2026-10-15","age":1335.9},{"no":19,"lv":0.9727,"b":"2MB261012-001","d":"2026-10-13","age":1406.2},{"no":20,"lv":0.7066,"b":"2MB261013-001","d":"2026-10-14","age":1382},{"no":23,"lv":0.9421,"b":"2MB261013-002","d":"2026-10-13","age":1399}];
  const TANK_N = 28;   /* ชีต DashBoard Sac มี SAC 1–28 */
  function headBiz(){
    const today = curSlot().date, dates = [...new Set([...docDates(), SAC_X.date])].sort().reverse();
    if (!bizDate || !dates.includes(bizDate)) bizDate = dates.includes(SAC_X.date) ? SAC_X.date : dates[0];
    const X = bizDate === SAC_X.date ? SAC_X : null, n3 = v => v==null ? '–' : fx(v,3), n2 = v => v==null ? '–' : fx(v,2);
    const pctBar = (p, st) => { p = Math.max(0, Math.min(100, p||0)); const c = st==='pull' ? '#E0A21B' : st==='empty' ? '#B9C1B6' : '#145629';
      return `<div style="display:flex;align-items:center"><div class="hv-pb"><i style="width:${p}%;background:${c}"></i></div><b class="hv-pbv">${fx(p,0)}%</b></div>`; };
    const tk = X ? X.tanks : [], done = X ? X.done : [], spec = t => SAC_X.spec.find(p=>p.t===t);
    const dIn = done.reduce((a,d)=>a+d.in,0), dOut = done.reduce((a,d)=>a+d.out,0), sYld = dIn ? dOut/dIn*100 : null, sl = dIn - dOut;
    const pulling = tk.filter(t=>t.st==='pull'), inStock = tk.filter(t=>t.in - t.out > 0.0005), stock = inStock.reduce((a,t)=>a+t.in-t.out,0);
    const ySt = (t, y) => { const sp = spec(t); if (!sp || y==null) return '-'; return y > sp.n+SAC_X.tol ? '<span class="bad">สูง</span>' : y < sp.n-SAC_X.tol ? '<span class="bad">ต่ำ</span>' : '<span class="ok">ปกติ</span>'; };
    const K = (t, v, u, sub) => `<div class="hv-kt"><span>${t}</span><b>${v}<small>${u}</small></b><em>${sub}</em></div>`;
    const kp = X ? [
      K('DEXTRIN YIELD', '–', '%', `รอข้อมูล WIP2 · ปกติ ${SAC_X.dexSpec[0]}–${SAC_X.dexSpec[1]}%`),
      K('SAC YIELD (ดึงหมด)', sYld==null?'–':fx(sYld,1), '%', `ดึงหมดแล้ว ${done.length} ถัง`),
      K('SLUDGE LOSS', n2(sl), 'TDS', 'ถังที่ดึงหมด'),
      K('ถังที่ยังดึงอยู่', pulling.length, 'ถัง', `Sac out รวม ${fx(X.sacOut,1)} TDS`),
      K('STOCK SAC', n2(stock), 'TDS', `ถังที่มียอดคงเหลือ ${inStock.length} ถัง`) ].join('') : '';
    const sumT = k => X.types.reduce((a,t)=>a+t[k],0);
    const byType = X ? `<table class="hv-kv hv-num"><tr><th>ชนิด Sac</th><th>SAC IN (TDS)</th><th>SAC OUT (TDS)</th><th>Stock คงเหลือ (TDS)</th><th>Yield ดึงหมด (%)</th></tr>
      ${X.types.map(t=>{ const d = done.find(x=>x.t===t.t); return `<tr><td>${esc(t.t)}</td><td>${n3(t.in)}</td><td>${n3(t.out)}</td><td>${n3(t.stock)}</td><td>${d?fx(d.yld,1):'–'}</td></tr>`; }).join('')}
      <tr class="hv-tot"><td>รวม</td><td>${n3(sumT('in'))}</td><td>${n3(sumT('out'))}</td><td>${n3(sumT('stock'))}</td><td>${sYld==null?'–':fx(sYld,1)}</td></tr></table>` : '';
    const perDay = pulling.length ? `<table class="hv-kv hv-num"><tr><th>วันผลิต</th><th>ถัง</th><th>ชนิด Sac</th><th>SAC IN (TDS)</th><th>SAC OUT ในวัน (TDS)</th><th>Yield (%)</th></tr>
      ${pulling.map(t=>`<tr><td>${fmtDate(bizDate)}</td><td>${t.no} | ${t.id}</td><td>${esc(t.t)}</td><td>${n3(t.in)}</td><td>${n3(t.out)}</td><td>${fx(t.out/t.in*100,1)}</td></tr>`).join('')}</table>` : '<div class="hv-none">ไม่มี</div>';
    const doneT = done.length ? `<table class="hv-kv hv-num"><tr><th>ชนิด Sac</th><th>SAC IN (TDS)</th><th>SAC OUT (TDS)</th><th>Yield (%)</th><th>Sludge loss (TDS)</th><th>เกณฑ์ (%)</th><th>สถานะ</th></tr>
      ${done.map(d=>{ const sp = spec(d.t); return `<tr><td>${esc(d.t)}</td><td>${n3(d.in)}</td><td>${n3(d.out)}</td><td>${fx(d.yld,1)}</td><td>${n3(d.sludge)}</td><td>${sp?`${fx(sp.n-SAC_X.tol,1)}–${fx(sp.n+SAC_X.tol,1)}`:'-'}</td><td>${ySt(d.t, d.yld)}</td></tr>`; }).join('')}</table>` : '<div class="hv-none">ไม่มี</div>';
    const cnt = k => k==='all' ? tk.length : tk.filter(t=>t.st===k).length;
    const tl = tk.filter(t=>bizTab==='all' || t.st===bizTab);
    const stTx = t => t.st==='pull' ? '<span class="warn">กำลังดึง</span>' : t.st==='empty' ? 'ว่าง (ดึงหมด)' : '<span class="ok">บ่มอยู่</span>';
    const tankCard = n => {
      const t = tk.find(k=>k.no===n), e = TANK_X.find(k=>k.no===n), st = !t || t.st==='empty' ? 'empty' : t.st;
      const lv = st==='empty' ? 0 : e ? e.lv : 0, pct = Math.round(lv*100), on = bizTab==='all' || bizTab===st;
      const tip = t && st!=='empty' ? `SAC ${n} · ${t.t} · ลำดับถัง ${t.id}${e&&e.b?' · Batch '+e.b:''}${e&&e.d?' · เข้าบ่ม '+e.d:''}${e&&e.age?' · อายุบ่ม '+e.age+' ชม.':''}` : `SAC ${n} · ว่าง`;
      return `<div class="hv-tk ${st} ${on?'':'dim'} ${lv>=0.97?'full':''}" title="${esc(tip)}">
        <div class="hv-tkh"><b>SAC ${n}</b><span><i class="hv-dot ${lv>=0.97?'full':st}"></i>${st==='empty'?'ว่าง':st==='pull'?'ดึงใช้':lv>=0.97?'เกือบเต็ม':'บ่มอยู่'}</span></div>
        <div class="hv-tkb"><i style="height:${pct}%"></i><em>${st==='empty'?'':pct+'%'}</em></div>
        <div class="hv-tkf">${t && st!=='empty' ? `${esc(t.t)}<br><span class="mono">${n2(t.in-t.out)} TDS</span>` : '&nbsp;<br>&nbsp;'}</div></div>`; };
    const cntT = k => { const all = Array.from({length:TANK_N},(_,i)=>i+1).map(n=>{ const t = tk.find(x=>x.no===n); return !t || t.st==='empty' ? 'empty' : t.st; }); return k==='all' ? all.length : all.filter(x=>x===k).length; };
    const tanks = X ? `<div class="hv-zones" style="margin-bottom:12px">${Object.keys(BST).map(k=>`<button class="${bizTab===k?'on':''}" data-hbt="${k}">${BST[k]} <span class="n">${cntT(k)}</span></button>`).join('')}</div>
      <div class="hv-leg"><b>ความหมายสี</b>
        <span><i style="background:#9CCB5B"></i>บ่มอยู่</span><span><i style="background:#E0A21B"></i>กำลังดึงใช้</span><span><i style="background:#D0473B"></i>เกือบเต็ม (≥ 97%)</span><span><i class="e"></i>ถังว่าง</span>
        <span class="muted">ตัวเลขในถัง = ระดับของเหลวเทียบความจุถัง · ชี้ที่ถังเพื่อดู Batch / วันเข้าบ่ม / อายุบ่ม</span></div>
      <div class="hv-tks">${Array.from({length:TANK_N},(_,i)=>tankCard(i+1)).join('')}</div>
` : '';
    const typeChart = () => {
      const T = X.types, S3 = [['in','SAC IN','#9CCB5B'],['out','SAC OUT','#145629'],['stock','Stock คงเหลือ','#A9B3A6']];
      const mx = Math.max(1, ...T.flatMap(t=>S3.map(([k])=>t[k]))), W = 640, H = 260, L = 44, B = 30, gw = (W-L-10)/T.length, bw = Math.min(46, (gw-30)/3);
      const y = v => H-B - v/mx*(H-B-24);
      let g = '';
      for (let i=0;i<=4;i++){ const v = mx*i/4, yy = y(v); g += `<line x1="${L}" x2="${W-6}" y1="${yy}" y2="${yy}" stroke="#E3E7E0"/><text x="${L-6}" y="${yy+4}" text-anchor="end" font-size="11" fill="#6B746C">${fx(v,0)}</text>`; }
      T.forEach((t,i)=>{ const x0 = L + gw*i + (gw - bw*3 - 8)/2;
        S3.forEach(([k,,c],j)=>{ const v = t[k], x = x0 + j*(bw+4), yy = y(v);
          g += `<rect x="${x}" y="${yy}" width="${bw}" height="${H-B-yy}" fill="${c}" rx="2"><title>${esc(t.t)} · ${S3[j][1]} ${fx(v,3)} TDS</title></rect><text x="${x+bw/2}" y="${yy-5}" text-anchor="middle" font-size="11" fill="#2c3a2f">${v?fx(v,1):'–'}</text>`; });
        g += `<text x="${L + gw*i + gw/2}" y="${H-10}" text-anchor="middle" font-size="12.5" font-weight="600" fill="#2c3a2f">${esc(t.t)}</text>`; });
      return `<div class="hv-lgd">${S3.map(([,n,c])=>`<span><i style="background:${c}"></i>${n}</span>`).join('')}</div><svg viewBox="0 0 ${W} ${H}" class="hv-chart" role="img" aria-label="SAC IN, OUT และ Stock ตามชนิด Sac">${g}</svg>`;
    };
    const typePct = () => X.types.map(t=>{ const ts = tk.filter(k=>k.t===t.t), i = ts.reduce((a,k)=>a+k.in,0), l = ts.reduce((a,k)=>a+(k.st==='empty'?0:k.in-k.out),0);
      return `<div class="hv-tp"><span>${esc(t.t)}</span>${i?pctBar(l/i*100):'<em class="muted">ไม่มีถัง</em>'}<em class="muted">${n2(l)} / ${n2(i)} TDS · ${ts.length} ถัง</em></div>`; }).join('');
    const sm = (typeof summarize==='function') ? summarize(bizDate) : null;
    const big = (t, v, sub='') => `<div class="hv-big"><span>${t}</span><b>${v}</b>${sub?`<em>${sub}</em>`:''}</div>`;
    const specT = `<table class="hv-kv hv-num"><tr><th>ชนิด Sac</th><th>ค่าปกติ (%)</th><th>± (%)</th><th>Min (%)</th><th>Max (%)</th><th>ผลิตภัณฑ์</th></tr>
      ${SAC_X.spec.map(p=>`<tr><td>${esc(p.t)}</td><td>${fx(p.n,1)}</td><td>${SAC_X.tol}</td><td>${fx(p.n-SAC_X.tol,1)}</td><td>${fx(p.n+SAC_X.tol,1)}</td><td>${esc(p.p)}</td></tr>`).join('')}</table>`;
    const sec = (t, body, sub='') => `<div class="card hv-bsec"><h3>${t}${sub?` <span class="muted">${sub}</span>`:''}</h3>${body}</div>`;
    return `<div class="hv-biz">
      <div class="hv-bhead"><div><h2>Production &amp; SAC Dashboard</h2><span class="muted">ตามชีต Dashboard Summary · หน่วย TDS · ข้อมูล SAC ยังเป็นตัวอย่างจาก Excel</span></div><div class="grow"></div>
        <label class="muted" for="bizDate">วันผลิต</label><select id="bizDate" class="hv-q" style="width:200px">${dates.map(d=>`<option value="${d}" ${d===bizDate?'selected':''}>${fmtDate(d)}${d===today?' (วันนี้)':''}</option>`).join('')}</select></div>
      ${X ? `
      <div class="hv-kts">${kp}</div>
      <div class="hv-g2">
        <div class="hv-col">
          ${sec('Section 1 : รับน้ำแป้ง (T245 → T104) → Dextrin', `<div class="hv-bigs">${big('T245 Input (TDS)', sm && sm.filled ? n3(sm.tds103) : '–')}${big('T104 Input (TDS)', sm && sm.filled ? n3(sm.tds104) : '–')}${big('Dextrin (TDS)', '–', 'รอข้อมูล WIP2')}</div>`)}
          ${sec('Section 2 : Sac In → Sac Out', `<div class="hv-bigs">${big('SAC IN (TDS)', n3(X.sacIn))}${big('SAC OUT (TDS)', n3(X.sacOut))}</div>`, 'จับคู่ Sac no. + ลำดับถังเดียวกัน')}
          ${sec('% คงเหลือตามชนิด Sac', typePct(), 'TDS คงเหลือในถัง ÷ TDS ที่เติมเข้าถัง')}
        </div>
        ${sec('SAC IN, OUT &amp; Stock ตามชนิด (TDS)', typeChart())}
      </div>
      ${sec('Stock SAC แยกตามชนิด', byType)}
      ${sec('Yield Sac ต่อวัน', perDay, 'ถังที่ยังดึงไม่หมด (วันผลิต 08:00–08:00)')}
      ${sec('Yield Sac ที่ดึงหมด', doneT, 'Yield = SAC OUT ÷ SAC IN')}
      ${sec('SAC Inventory Center · สถานะถังบ่ม', tanks, 'กดเลือกสถานะเพื่อกรอง')}
      ${sec('เกณฑ์ Yield Sac ที่ดึงหมด', specT)}` : `<div class="card hv-empty">ยังไม่มีข้อมูล SAC ของวันผลิตนี้</div>`}
    </div>`;
  }
  function headBizApply(){
    if (bizBusy || !isHead()) return; const v = document.getElementById('v-biz'); if (!v || v.querySelector('.hv-biz')) return;
    bizBusy = true; try { css(); v.innerHTML = headBiz(); } finally { bizBusy = false; }
  }

  /* เมนูซ้ายแบบโรงแป้ง: หัวข้อกลุ่ม · งานของหัวหน้าอยู่บนสุด */
  function navGroups(){
    const nav = document.querySelector('.nav'); if (!nav) return;
    nav.querySelectorAll('.hv-grp').forEach(n=>n.remove());
    if (!isHead()) return;
    const mine = nav.querySelector(`a[data-go="${isHd()?'sign':'review'}"]`); if (!mine) return;
    const g = t => { const d = document.createElement('div'); d.className = 'grp hv-grp'; d.textContent = t; return d; };
    nav.prepend(mine); nav.prepend(g(isHd()?'งานตรวจและลงนาม':'งานตรวจและส่ง'));
    const hd2 = !isHd() && nav.querySelector('a[data-go="hand"]'); if (hd2){ const sp = hd2.querySelector('span'); if (sp) sp.textContent = 'ส่งกะ'; } if (hd2) mine.after(hd2);
    const fm = !isHd() && nav.querySelector('a[data-go="forms"]:not(.hide)');
    if (fm){ const gb = g('งานบันทึก'); mine.after(gb); gb.after(fm); fm.after(g('ภาพรวม')); }
    else (hd2 || mine).after(g('ภาพรวม'));
  }

  /* ป้ายจำนวนบนเมนู */
  function badge(){
    try {
      if (store._hvSeed !== 5) seed();   /* หลังกดล้างข้อมูลเดโม */
      document.documentElement.classList.toggle('hv-head', isHead());
      document.documentElement.classList.toggle('hv-sh', role()==='sh');
      document.documentElement.classList.toggle('hv-nop', !!role() && role()!=='op');
      const docs = allDocs();
      const set = (vid, n) => { const a = document.querySelector(`.nav a[data-go="${vid}"]`); if (!a) return; let b = a.querySelector('.hv-badge');
        if (!n){ if (b) b.remove(); return; } if (!b){ b = document.createElement('span'); b.className = 'hv-badge'; a.appendChild(b); } b.textContent = n; };
      set('review', docs.filter(x=>x.s==='sh' || x.s==='send' || x.s==='ret').length); setTitle();
      navGroups();
      set('sign', docs.filter(x=>x.s==='hd').length);
    } catch(e){}
  }

  /* ---------- หัวหน้าแผนก: ไม่แสดงส่วนของพนักงาน ---------- */
  function stripHome(el){
    el.querySelectorAll('.hgrid, [data-ho^="recv|"], [data-ho^="send|"], [data-go2="entry"], .sh3 .w').forEach(n=>n.remove());
    el.querySelectorAll('.sh3').forEach(n=>{ n.innerHTML = n.innerHTML.replace(/\s*·\s*$/, ''); });
  }
  let dashBusy = false;
  function stripDash(){
    if (dashBusy || !isHead()) return; dashBusy = true;
    try {
      const v = document.getElementById('v-dash');
      v.querySelectorAll('[data-ht="todo"]').forEach(n=>n.remove());
      const hs = v.querySelector('#hStats'); if (hs && !hs.classList.contains('hv-2')) hs.classList.add('hv-2');
      const al = v.querySelector('#hAlert'); if (al && al.innerHTML) al.innerHTML = '';
      v.querySelectorAll('[data-hrow="entry"]').forEach(tr=>{
        const t = (tr.querySelector('td')?.textContent||'').trim().replace(/\//g,'-');
        if (/^\d{4}-\d{2}-\d{2}$/.test(t)) tr.dataset.hrow = t;
        const b = tr.querySelector('[data-hrowbtn]'); if (b){ b.classList.remove('primary'); b.textContent = 'ดู →'; }
      });
    } finally { dashBusy = false; }
  }

  /* ---------- แดชบอร์ดหัวหน้า: แบบรายงาน ไม่ซ้ำกับเมนูอื่น ---------- */
  function home(el){
    css();
    const docs = allDocs(), today = curSlot().date;
    if (!st.home.date) st.home.date = (docs.find(y=>y.s!=='signed')||docs[0]||{date:today}).date;
    const d = st.home.date, x = info(d), hd = isHd(), vid = hd ? 'sign' : 'review';
    const none = '<div class="hv-none">ไม่มี</div>';
    let over = '<div class="hv-none">ไม่มีข้อมูล</div>', notes = none, rets = none;
    if (x){
      const stTxt = ({ sh: () => `รอหัวหน้างานรับรอง ${x.pend.length} แถว`, send: () => 'รับรองครบ รอส่งพนักงานสำนักงาน', ret: () => 'หัวหน้าแผนกตีกลับ', of: () => 'รอพนักงานสำนักงานตรวจ', hd: () => 'รอหัวหน้าแผนกลงนาม', signed: () => `ลงนามแล้ว (${(x.sg||{}).by||''})` })[x.s]();
      const shRows = SHIFTS.map(s=>{ const rec = s.hours.filter(h=>hasData(x.rows[h])).length, ho = handOf(d, s.id);
        return `<tr><td>${s.name}</td><td>บันทึก ${rec}/8 ชม. · ${ho&&ho.by?'ส่งกะแล้ว':'ยังไม่ส่งกะ'}</td></tr>`; }).join('');
      over = `<table class="hv-kv"><tr><td>สถานะเอกสาร</td><td>${esc(stTxt)}</td></tr>
        <tr><td>ตรวจทานแล้ว</td><td class="${x.pend.length?'bad':''}">${x.hs.length - x.pend.length} / ${x.hs.length} แถว</td></tr>${shRows}
        <tr><td>ชั่วโมงที่ไม่มีบันทึก</td><td>${x.closed ? x.empty.length+' ชม.' : '-'}</td></tr></table>`;
      const ns = SHIFTS.map(s=>({ s, ho:handOf(d, s.id) })).filter(o=>o.ho && (o.ho.note||o.ho.recvNote));
      if (ns.length) notes = `<table class="hv-kv">${ns.map(o=>`<tr><td>${o.s.name} · ${esc(o.ho.by||'')}</td><td>${esc(o.ho.note||'')}${o.ho.recvNote?`<br><span class="hv-none">รับกะ: ${esc(o.ho.recvNote)}</span>`:''}</td></tr>`).join('')}</table>`;
      const rr = [...x.ret.map(h=>({h, r:x.rows[h]._ret, t:'หัวหน้าแผนก → หัวหน้างาน'})), ...x.retSh.map(h=>({h, r:x.rows[h]._retSh, t:'หัวหน้างาน → พนักงาน'}))];
      if (rr.length) rets = `<table class="hv-kv">${rr.map(o=>`<tr><td>แถว ${o.h} · ${o.t}</td><td>${esc(o.r.reason||'')}</td></tr>`).join('')}</table>`;
    }
    el.innerHTML = `<div class="hv-hm">
      <div class="card"><div class="lbl">วันผลิต (08:00–08:00)</div>
        <div class="dt"><input type="date" id="hvHmDate" class="hv-q" value="${d}"><button class="btn" data-hhm="today">ดูวันนี้</button>${x?`<button class="btn" data-hgoto="${vid}|${d}">เปิดเอกสาร</button>`:''}</div></div>
      <div class="card"><h3>ภาพรวม</h3>${over}</div>
      <div class="card"><h3>แถวที่ตีกลับ</h3>${rets}</div>
      <div class="card"><h3>หมายเหตุส่งกะ</h3>${notes}</div>
    </div>`;
    const di = el.querySelector('#hvHmDate');
    di.onchange = () => { if (di.value){ st.home.date = di.value; home(el); } };
    el.querySelector('[data-hhm="today"]').onclick = () => { st.home.date = today; home(el); };
    badge();
  }

  /* ---------- พนักงาน: แจ้งแถวที่หัวหน้างานตีกลับ ---------- */
  let opBusy = false;
  function opBanner(id){
    if (opBusy || role()!=='op') return; opBusy = true;
    try {
      const v = document.getElementById(id); if (!v || v.querySelector('.hv-opret')) return;
      const items = allDocs().filter(x=>x.s!=='signed').flatMap(x=>x.retSh.filter(h=>!opFixed(x.rows[h])).map(h=>({ d:x.date, h, r:x.rows[h]._retSh })));
      if (!items.length) return;
      v.insertAdjacentHTML('afterbegin', `<div class="card hv-opret"><b style="color:var(--danger)">« หัวหน้างานตีกลับ ${items.length} แถว ให้แก้ไข</b>
        <ul>${items.slice(0,5).map(i=>`<li>วันผลิต ${fmtDate(i.d)} แถว <b>${i.h}</b> · “${esc(i.r.reason)}” (${esc(i.r.by)}) <button class="btn" data-hopfix="${i.d}|${i.h}">แก้แถวนี้</button></li>`).join('')}</ul></div>`);
    } finally { opBusy = false; }
  }


  /* =================== บทบาท · แดชบอร์ดรวม · ตั้งค่า (แอดมิน) =================== */
  /* บทบาท: หัวหน้างาน/หัวหน้าแผนก = ดู + ตรวจ (+ส่ง) · แอดมิน (ออฟฟิศ 3 คน ชื่อเดโม) = ตั้งค่าเกณฑ์ · แดชบอร์ดทุกบทบาทยกเว้นพนักงาน */
  function setupRoles(){
    /* คอลัมน์ "หมายเหตุการแก้ไข / บันทึกย้อนหลัง" ในหน้าหัวหน้างาน/หัวหน้าแผนก: แสดงเฉพาะข้อความที่กรอก ไม่มีชื่อ/เวลา */
    try { if (typeof F==='object' && F.editNote && !F.editNote._hv){ const o = F.editNote.calc;
      F.editNote.calc = (r, h) => (role()==='sh' || role()==='hd') ? (logsOf(r).map(x=>String(x.why||'').trim()).filter(Boolean).pop() || '') : o(r, h);   /* แสดงเฉพาะหมายเหตุของการแก้ครั้งล่าสุด (21/12) */ F.editNote._hv = 1; } } catch(e){}
    const R = id => ROLES.find(r=>r.id===id);
    if (R('sh')) R('sh').views = typeof renderHand==='function' ? ['review','hand','sum'] : ['review','sum'];
    if (R('sh') && typeof renderHand==='function') R('sh').start = 'hand';   /* หัวหน้างานทุกกะ: เข้าระบบแล้วเจอหน้าส่งกะก่อนเสมอ (21/12) */
    if (R('hd')) R('hd').views = ['sign','sum'];
    /* เรียกตำแหน่งหัวหน้ากะว่า "หัวหน้างาน" ทั้งระบบ */
    if (R('sh')) R('sh').name = 'หัวหน้างาน'; USERS.forEach(u=>{ if (u.role==='หัว'+'หน้ากะ') u.role = 'หัวหน้างาน'; });
    if (R('qc')){ R('qc').views = R('qc').views.filter(v=>v!=='settings' && v!=='sum'); }   /* QC: ไม่มีแดชบอร์ด (สรุปผล) */
    if (!R('ad')) ROLES.push({ id:'ad', name:'แอดมิน (ออฟฟิศ)', desc:'ดูแดชบอร์ด · เอกสาร · ตั้งค่าเกณฑ์ควบคุม', views:['sum','dash','settings'], start:'sum', icon:'<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M8 9h8M8 13h8M8 17h5"/>' });
    [['ad1','ออฟฟิศ เดโม 1'],['ad2','ออฟฟิศ เดโม 2'],['ad3','ออฟฟิศ เดโม 3']].forEach(([id,name])=>{ if (!USERS.some(u=>u.id===id)) USERS.push({ id, name, role:'แอดมิน (ออฟฟิศ)', r:'ad' }); });
    /* หัวหน้างานประจำกะ (เดโม) เพื่อส่งมอบ/รับกะกันได้ครบ 3 กะ */
    if (!USERS.some(u=>u.id==='sh3')) USERS.splice(USERS.findIndex(u=>u.id==='sh2')+1, 0, { id:'sh3', name:'ธนากร ขยันดี', role:'หัวหน้างาน', r:'sh' });
    [['sh1','A'],['sh2','B'],['sh3','C']].forEach(([id, sh])=>{ const u = USERS.find(x=>x.id===id); if (u && !u.sh) u.sh = sh; });
    const a = document.querySelector('.nav a[data-go="sum"] span'); if (a) a.textContent = 'แดชบอร์ด';
    applyOrder();
  }
  function setTitle(){
    const L = role()==='ad' ? 'งานบันทึก' : 'แดชบอร์ด';   /* ออฟฟิศ: เมนูนี้ชื่อ "งานบันทึก" (แก้จากไฟล์หลัก 18/12) */
    const a = document.querySelector('.nav a[data-go="sum"] span'); if (a && a.textContent!==L) a.textContent = L;
    const v = document.getElementById('v-sum'), t = document.getElementById('pageTitle');
    if (v && t && !v.classList.contains('hide') && t.textContent!==L) t.textContent = L;
  }

  /* แดชบอร์ดรวม = สรุปผล WIP1 (ไฟล์หลัก) + การทำงานตามกะ + SAC/Stock ตามชีต Dashboard Summary + ส่งออก PDF */
  let sumBusy = false;
  /* เพิ่มคอลัมน์ผู้บันทึก / หัวหน้างานตรวจ ในตาราง "แยกตามกะ" ของไฟล์หลัก (ไม่ทำตารางซ้ำ) */
  function shiftWork(v, date){
    const h3 = [...v.querySelectorAll('h3')].find(e=>e.textContent.trim()==='แยกตามกะ'); if (!h3) return;
    const tb = h3.closest('.card').querySelector('table'); if (!tb || tb.dataset.hv) return; tb.dataset.hv = 1;
    const rows = getDoc(date).rows;
    tb.querySelector('thead tr').insertAdjacentHTML('beforeend', '<th>ผู้บันทึก</th><th>หัวหน้างานตรวจ</th>');
    tb.querySelectorAll('tbody tr').forEach((tr, i)=>{ const sh = SHIFTS[i]; if (!sh) return; const hs = sh.hours.filter(h=>hasData(rows[h]));
      const who = [...new Set(hs.map(h=>rows[h].recorder).filter(Boolean))];
      tr.insertAdjacentHTML('beforeend', `<td>${who.map(esc).join(', ')||'–'}</td><td>${hs.length?`${hs.filter(h=>rvd(rows[h])).length}/${hs.length}`:'–'}</td>`); });
  }

  /* =================== แดชบอร์ดภาพรวมสำหรับหัวหน้า (เฉพาะที่สำคัญ) =================== */
  const TCOL = { age:'#D0473B', pull:'#E8962A', fill:'#7DBB42', empty:'#C9CFC6' };
  function tankGrid(){
    const X = bizDate === SAC_X.date ? SAC_X : null; if (!X) return '<div class="hv-none">ยังไม่มีข้อมูลถังของวันผลิตนี้</div>';
    const tk = X.tanks, stOf = n => { const t = tk.find(k=>k.no===n); return !t || t.st==='empty' ? 'empty' : t.st; };
    const nos = Array.from({length:TANK_N},(_,i)=>i+1), cnt = k => k==='all' ? nos.length : nos.filter(n=>stOf(n)===k).length;
    /* ถังทรงกระบอกเรียว · สี: แดง = บ่ม, ส้ม = ดึงใช้, เขียว = กำลังเติม, เทา = ว่าง
       ข้อมูล Excel วันตัวอย่างไม่มีถังที่กำลังเติม จึงแสดง SAC 11 (ถังที่ยังเติมไม่เต็ม) เป็นตัวอย่างสถานะกำลังเติม ไม่ได้แก้ข้อมูลจริง */
    const TC = { age:TCOL.age, pull:TCOL.pull, fill:TCOL.fill, empty:TCOL.empty }, TL = { age:'บ่ม', pull:'ดึงใช้', fill:'กำลังเติม', empty:'ว่าง' }, DEMO_FILL = [11];
    const card = n => {
      const t = tk.find(k=>k.no===n), e = TANK_X.find(k=>k.no===n), s0 = stOf(n), demo = s0==='age' && DEMO_FILL.includes(n), st = demo ? 'fill' : TC[s0] ? s0 : 'fill', lv = st==='empty' ? 0 : e ? e.lv : 0, pct = Math.round(lv*100);
      const tip = st!=='empty' ? `SAC ${n} · ${TL[st]}${demo?' (ตัวอย่างสถานะ)':''} · ${t.t} · ลำดับถัง ${t.id}${e&&e.b?' · Batch '+e.b:''}${e&&e.d?' · เข้าบ่ม '+e.d:''}${e&&e.age?' · อายุบ่ม '+e.age+' ชม.':''}${t.sludge!=null?' · Sludge '+fx(t.sludge,3)+' TDS':''}` : `SAC ${n} · ว่าง`;
      const H = 96, y = 4 + (1-lv)*H;
      const svg = `<svg class="hv-tsv" viewBox="0 0 34 104" width="28" height="86" aria-hidden="true"><defs><clipPath id="hvTc${n}"><rect x="3" y="4" width="28" height="${H}" rx="7"/></clipPath></defs>
        <rect x="3" y="4" width="28" height="${H}" rx="7" fill="${st==='empty'?'#EEF1EC':'#F4F6F2'}"/>${lv>0?`<rect class="hv-tlq" clip-path="url(#hvTc${n})" x="0" y="${y}" width="34" height="${104-y}" fill="${TC[st]}"/>`:''}
        <rect x="3" y="4" width="28" height="${H}" rx="7" fill="none" stroke="${st==='empty'?'#B9C1B5':'#7F8B7C'}" stroke-width="1.8"/></svg>`;
      return `<div class="hv-tk ${st}" title="${esc(tip)}" data-htank="${n}" role="button" tabindex="0" aria-label="ดูรายละเอียด SAC ${n}">
        <div class="hv-tkh"><b>SAC ${n}</b><span style="color:${st==='empty'?'var(--muted)':st==='fill'?'#3F7D1F':st==='pull'?'#B86A0E':TC[st]};font-weight:600">${TL[st]}</span></div>
        <div class="hv-tkr">${svg}<div class="hv-tki">${st!=='empty' ? `<b class="mono">${pct}%</b><span>${esc(t.t)}</span><span class="mono">${fx(t.in-t.out,2)} TDS</span>` : ''}</div></div></div>`; };
    const list = nos;
    return `<div class="hv-leg"><b>ความหมายสี</b><span><i style="background:${TCOL.age}"></i>บ่ม</span><span><i style="background:${TCOL.pull}"></i>ดึงใช้</span><span><i style="background:${TCOL.fill}"></i>กำลังเติม</span><span><i style="background:${TCOL.empty}"></i>ว่าง</span>
</div>
      ${list.length ? `<div class="hv-tks">${list.map(card).join('')}</div>` : '<div class="hv-none">ไม่มีถังในสถานะนี้</div>'}`;
  }
  let lastDash = null;
  function dashMain(v, date){
    const X = bizDate === SAC_X.date && date === SAC_X.date ? SAC_X : null, sm = summarize(date), n2 = x => x==null ? '–' : fx(x,2), n3 = x => x==null ? '–' : fx(x,3);
    const yl = sm.filled && sm.tds103 ? sm.tds104/sm.tds103*100 : null, yOk = yl!=null && yl>=YIELD.min && yl<=YIELD.max;
    const spec = t => SAC_X.spec.find(p=>p.t===t), ySt = (t, y) => { const sp = spec(t); if (!sp || y==null) return ''; return y > sp.n+SAC_X.tol ? 'สูง' : y < sp.n-SAC_X.tol ? 'ต่ำ' : 'ผ่าน'; };
    const done = X ? X.done : [], dIn = done.reduce((a,d)=>a+d.in,0), dOut = done.reduce((a,d)=>a+d.out,0), sYld = dIn ? dOut/dIn*100 : null, sl = dIn - dOut;
    const tk = X ? X.tanks : [], withStock = tk.filter(t=>t.st!=='empty' && t.in-t.out>0.0005), stock = withStock.reduce((a,t)=>a+t.in-t.out,0);
    const rows = getDoc(date).rows, hsW = HOURS.filter(h=>hasData(rows[h]) && warnsOf(date,h).length), nW = hsW.reduce((a,h)=>a+warnsOf(date,h).length,0), nRm = hsW.filter(h=>(rows[h].remark||'').trim()).length;
    const docs = allDocs(), wSh = docs.filter(x=>x.s==='sh'||x.s==='ret'||x.s==='send').length, wHd = docs.filter(x=>x.s==='hd').length;
    const chip = (t, c) => `<span class="hv-st ${c}">${t}</span>`;
    const K = (t, val, unit, sub, st='') => `<div class="hv-k"><div class="t">${t}${st}</div><b>${val}<small>${unit}</small></b><em>${sub}</em></div>`;
    const kpis = [
      K('%Yield WIP1 (T104 ÷ T245)', yl==null?'–':fx(yl,1), '%', `ช่วงปกติ ${YIELD.min}–${YIELD.max}%`),
      K('SAC Yield (ถังที่ดึงหมด)', sYld==null?'–':fx(sYld,1), '%', done.length?done.map(d=>`${esc(d.t)} เกณฑ์ ${fx(spec(d.t).n-SAC_X.tol,1)}–${fx(spec(d.t).n+SAC_X.tol,1)}%`).join(' · '):'ยังไม่มีถังที่ดึงหมด'),
      K('Stock SAC รวม', X?fx(stock,2):'–', 'TDS', X?`มีของ ${withStock.length} ถัง จาก ${TANK_N} ถัง`:'ยังไม่มีข้อมูล SAC'),
      K('ค่าเกินเกณฑ์วันนี้', nW, 'ช่อง', hsW.length?`ใน ${hsW.length} ชม.`:'ไม่มีค่าเกินเกณฑ์'),
      K('เอกสารรอตรวจ', wSh+wHd, 'ใบ', `รอหัวหน้างาน ${wSh} · รอหัวหน้าแผนก ${wHd}`),
    ].join('');
    const node = (t, val, sub='') => `<div class="hv-fn"><span>${t}</span><b>${val}</b>${sub?`<em>${sub}</em>`:''}</div>`, ar = '<div class="hv-fa">→</div>';
    const flow = `<div class="hv-flow">${node('ปริมาณน้ำแป้งเข้ารวม (T245)', n3(sm.filled?sm.tds103:null), 'TDS')}${ar}${node('น้ำแป้งจ่ายออก (T104)', n3(sm.filled?sm.tds104:null), 'TDS')}${ar}${node('Dextrin (411)', '–', 'รอข้อมูล WIP2')}${ar}${node('SAC IN', X?n3(X.sacIn):'–', 'TDS')}${ar}${node('SAC OUT', X?n3(X.sacOut):'–', 'TDS')}${ar}${node('Stock คงเหลือ', X?n2(stock):'–', 'TDS')}</div>`;
    /* กราฟแท่งตามชนิด + Yield / ผลิตภัณฑ์ใต้ชื่อ */
    let chart = '<div class="hv-none">ยังไม่มีข้อมูล SAC ของวันผลิตนี้</div>';
    if (X){
      const T = X.types, S3 = [['in','SAC IN','#9CCB5B'],['out','SAC OUT','#145629'],['stock','คงเหลือ','#A9B3A6']];
      const mx = Math.max(1, ...T.flatMap(t=>S3.map(([k])=>t[k]))), W = 640, H = 270, L = 40, B = 56, gw = (W-L-10)/T.length, bw = Math.min(44, (gw-30)/3), y = vv => H-B - vv/mx*(H-B-22);
      let g = '';
      for (let i=0;i<=4;i++){ const vv = mx*i/4, yy = y(vv); g += `<line x1="${L}" x2="${W-6}" y1="${yy}" y2="${yy}" stroke="#E3E7E0"/><text x="${L-6}" y="${yy+4}" text-anchor="end" font-size="11" fill="#6B746C">${fx(vv,0)}</text>`; }
      T.forEach((t,i)=>{ const x0 = L + gw*i + (gw - bw*3 - 8)/2, cx = L + gw*i + gw/2, d = done.find(z=>z.t===t.t), sp = spec(t.t);
        S3.forEach(([k,,c],j)=>{ const vv = t[k], x = x0 + j*(bw+4), yy = y(vv); g += `<rect x="${x}" y="${yy}" width="${bw}" height="${H-B-yy}" fill="${c}" rx="2"><title>${esc(t.t)} · ${S3[j][1]} ${fx(vv,3)} TDS</title></rect><text x="${x+bw/2}" y="${yy-5}" text-anchor="middle" font-size="11" fill="#2c3a2f">${vv?fx(vv,1):'–'}</text>`; });
        g += `<text x="${cx}" y="${H-B+18}" text-anchor="middle" font-size="13" font-weight="700" fill="#1d2a20">${esc(t.t)}${d?` · Yield ${fx(d.yld,1)}%`:''}</text>`;
        if (sp) g += `<text x="${cx}" y="${H-B+36}" text-anchor="middle" font-size="11.5" fill="#6B746C">ใช้ทำ ${esc(sp.p)}</text>`; });
      chart = `<div class="hv-lgd">${S3.map(([,nm,c])=>`<span><i style="background:${c}"></i>${nm}</span>`).join('')}</div><svg viewBox="0 0 ${W} ${H}" class="hv-chart" role="img" aria-label="SAC IN, OUT และคงเหลือตามชนิด">${g}</svg>`;
    }
    /* ตาราง Stock SAC by Type (ชีต Dashboard Summary) */
    if (X){ const T = X.types, sum = k => T.reduce((a,t)=>a+t[k],0), dy = t => { const d = done.find(z=>z.t===t); return d ? fx(d.yld,1)+'%' : ''; };
      chart += `<table class="tb hv-tyt"><thead><tr><th>ชนิด</th><th>SAC IN (TDS)</th><th>SAC OUT (TDS)</th><th>คงเหลือ (TDS)</th><th>Yield SAC ดึงหมด (%)</th></tr></thead><tbody>
        ${T.map(t=>`<tr><td><b>${esc(t.t)}</b></td><td class="mono">${t.in?fx(t.in,3):'–'}</td><td class="mono">${t.out?fx(t.out,3):'–'}</td><td class="mono">${fx(t.stock,3)}</td><td class="mono">${dy(t.t)}</td></tr>`).join('')}
        <tr class="hv-tot"><td><b>รวม (TDS)</b></td><td class="mono">${fx(sum('in'),3)}</td><td class="mono">${fx(sum('out'),3)}</td><td class="mono">${fx(sum('stock'),3)}</td><td class="mono">${sYld==null?'':fx(sYld,1)+'%'}</td></tr></tbody></table>`; }
    /* แจ้งเตือนที่ต้องดู (สูงสุด 5) */
    const al = [];
    if (yl!=null && !yOk) al.push(['r', `%Yield WIP1 ${fx(yl,1)}% นอกช่วงปกติ ${YIELD.min}–${YIELD.max}% · ตรวจมิเตอร์ / %DS`]);
    for (const d of done){ const s0 = ySt(d.t, d.yld); if (s0 && s0!=='ผ่าน') al.push(['y', `SAC Yield ${d.t} ${fx(d.yld,1)}% ${s0}กว่าเกณฑ์ (${fx(spec(d.t).n-SAC_X.tol,1)}–${fx(spec(d.t).n+SAC_X.tol,1)}%)`]); }
    if (done.length && (sl < 0 || sl > SAC_X.sludgeMax)) al.push(['y', `Sludge loss ${fx(sl,2)} TDS ${sl<0?'ติดลบ (OUT มากกว่า IN) ควรตรวจค่า':'สูงกว่าเกณฑ์'}`]);
    if (hsW.length && nRm < hsW.length) al.push(['y', `ค่าเกินเกณฑ์ยังไม่มี Remark ${hsW.length-nRm} จาก ${hsW.length} ชม.`]);
    const alerts = al.length ? `<ul class="hv-al">${al.slice(0,5).map(([c,t])=>`<li class="${c}">${esc(t)}</li>`).join('')}</ul>` : '<div class="hv-none">ไม่มีรายการที่ต้องดู</div>';
    /* การทำงานของพนักงานแต่ละกะ (เหมือนส่วน "แยกตามกะ" ของ Excel Dashboard) */
    const shTb = `<table class="tb hv-shw"><thead><tr><th>กะ</th><th>บันทึก</th><th>ชั่วโมงที่ยังไม่กรอก</th><th>ผู้บันทึก</th><th>น้ำแป้งเข้า (TDS)</th><th>น้ำแป้งจ่ายออก (TDS)</th><th>%Yield</th><th>ค่าเกินเกณฑ์</th><th>ส่งกะ (พนักงาน)</th><th>หัวหน้างานตรวจ</th></tr></thead><tbody>${SHIFTS.map(sh=>{
      const st = shiftStat(date, sh), hs = sh.hours.filter(h=>hasData(rows[h])); let a = 0, b = 0; _date = date;
      hs.forEach(h=>{ _h = h; a += V('tds103', rows[h])||0; b += V('tds104', rows[h])||0; });
      const y = a ? b/a*100 : null, ho = handOf(date, sh.id), who = [...new Set(hs.map(h=>rows[h].recorder).filter(Boolean))], rv = hs.filter(h=>rvd(rows[h])).length;
      return `<tr><td><b>${esc(sh.name)}</b> <span class="muted mono">${shRange(sh)}</span></td><td>${hs.length}/8</td><td>${st.miss.length ? `<span class="hv-mlist">${st.miss.join(', ')}</span>` : '–'}</td><td>${who.map(esc).join(', ')||'–'}</td>
        <td class="mono">${hs.length?fx(a,2):'–'}</td><td class="mono">${hs.length?fx(b,2):'–'}</td><td class="mono">${y==null?'–':fx(y,1)+'%'}</td>
        <td>${hs.length?st.issues.length:'–'}</td>
        <td>${ho&&ho.at?`${esc(ho.by)}${ho.recvBy?` → ${esc(ho.recvBy)}`:' · <span class="muted">รอรับกะ</span>'}`:'<span class="muted">ยังไม่ส่งกะ</span>'}</td>
        <td>${hs.length?`${rv}/${hs.length}`:'–'}</td></tr>`; }).join('')}</tbody></table>`;
    /* 1) วัตถุดิบ → ผลผลิต · %Yield = ผลผลิต ÷ วัตถุดิบ */
    const C = (t, val, unit, sub='') => `<div class="hv-k"><div class="t">${t}</div><b>${val}<small>${unit}</small></b>${sub?`<em>${sub}</em>`:''}</div>`;
    const raw = `<div class="hv-ks" style="grid-template-columns:repeat(4,minmax(0,1fr))">
      ${C('รับน้ำแป้งเข้ามา (T245)', n3(sm.filled?sm.tds103:null), 'TDS')}
      ${C('น้ำแป้งจ่ายออก (T104)', n3(sm.filled?sm.tds104:null), 'TDS')}
      ${C('Dextrin (มิเตอร์ 411)', '–', '', 'รอข้อมูล WIP2')}
      ${C('%Yield', yl==null?'–':fx(yl,1), '%', `ปกติ ${YIELD.min}–${YIELD.max}%`)}</div>`;
    /* 2) SAC IN − SAC OUT = Balance → Stock SAC (ยกมา = ชีต Balance คอลัมน์ stock TDS) */
    const slTot = done.reduce((a,d)=>a+(d.sludge||0),0), net = X ? X.sacIn - X.sacOut : null, open0 = X ? stock - net + slTot : null;
    const sacEq = X ? `<div class="hv-eq">${C('SAC IN', n3(X.sacIn), 'TDS', 'รับเข้าวันนี้')}${C('SAC OUT', n3(X.sacOut), 'TDS', 'จ่ายออกวันนี้')}${C('Balance', n3(net), 'TDS', 'สุทธิ')}${C('Stock SAC', n2(stock), 'TDS', `ยกมา ${n2(open0)}${slTot?` · Sludge ${fx(slTot,3)}`:''}`)}</div>`
      : '<div class="hv-none">ยังไม่มีข้อมูล SAC ของวันผลิตนี้</div>';
    /* 3) สารเคมีที่ใช้ (จากข้อมูล WIP1) */
    let nOpen = 0, hOpen = 0; _date = date;
    HOURS.forEach(h=>{ const r = rows[h]; if (!hasData(r)) return; _h = h; if (V('naoh', r)==='Open') nOpen++; _h = h; if (V('hcl', r)==='Open') hOpen++; });
    const chem = `<table class="tb"><thead><tr><th>ชนิด</th><th>ใช้จริง</th><th>ตามคำนวณ</th><th>ส่วนต่าง</th></tr></thead><tbody>
      <tr><td><b>Alpha amylase</b></td><td class="mono">${sm.filled?fx(sm.actual,0)+' ลิตร':'–'}</td><td class="mono">${sm.filled?fx(sm.cal,3)+' ลิตร':'–'}</td><td class="mono">${sm.filled?fx(sm.cal-sm.actual,3)+' ลิตร':'–'}</td></tr>
      <tr><td><b>NaOH</b> <span class="muted">(T103)</span></td><td colspan="3">${sm.filled?`เปิดจ่าย ${nOpen} ชม.`:'–'} <span class="muted">· WIP1 บันทึกเป็นเปิด/ปิด ยังไม่มีปริมาณ</span></td></tr>
      <tr><td><b>HCl</b> <span class="muted">(T103)</span></td><td colspan="3">${sm.filled?`เปิดจ่าย ${hOpen} ชม.`:'–'} <span class="muted">· WIP1 บันทึกเป็นเปิด/ปิด ยังไม่มีปริมาณ</span></td></tr></tbody></table>`;
    lastDash = { date, sm, yl, X, stock, open0, net, slTot, nOpen, hOpen, done, shTb };
    const sec = (t, body, sub='', id='') => `<div class="card hv-bsec" ${id?`id="${id}"`:''}><h3>${t}${sub?` <span class="muted">${sub}</span>`:''}</h3>${body}</div>`;
    const box = document.createElement('div'); box.className = 'hv-dashx';
    box.innerHTML = `${sec('ผลผลิต', raw)}
      ${sec('SAC', sacEq)}
      ${sec('สารเคมี', chem)}
      ${sec('รายกะ', `<div class="tbwrap">${shTb}</div>`)}
      <div class="hv-oocw"></div>
      ${sec('ชนิดน้ำเชื่อม', `<div class="hv-chw">${chart}</div>`)}
      ${sec('ถัง SAC', tankGrid(), '', 'hvTanks')}`;
    return box;
  }

  function sumApply(){
    if (sumBusy || role()==='op' || !role()) return; const v = document.getElementById('v-sum'); if (!v || !v.firstElementChild || v.querySelector('.hv-dashx')) return;
    sumBusy = true;
    try {
      css(); setTitle();
      const date = (typeof sumDate !== 'undefined' && sumDate) || curSlot().date;
      /* ให้ข้อความสรุปตรงกับ Summary WIP1!G11: %Yield นอกช่วง 98–102% = ตรวจสอบ */
      const sm0 = summarize(date), yl = sm0.filled && sm0.tds103 ? sm0.tds104/sm0.tds103*100 : null, vd = v.querySelector('.verdict');
      if (vd && yl!=null && (yl > YIELD.max || yl < YIELD.min) && yl >= YIELD.target){ vd.className = 'verdict y';
        vd.querySelector('b').textContent = `%Yield ${fx(yl,1)}% อยู่นอกช่วงปกติ ${YIELD.min}–${YIELD.max}% · ต้องตรวจสอบ`;
        vd.querySelector('span').textContent = `ผลิตออกมากกว่าที่รับเข้า ควรตรวจมิเตอร์ / %DS · pH หลุด ${sm0.phqc} ครั้ง · %DS หลุด ${sm0.ds245+sm0.ds104} ครั้ง`; }
      const bar = v.querySelector('.sumbar'); if (bar && !bar.querySelector('[data-hdpdf]')) bar.insertAdjacentHTML('beforeend', '<button class="btn hv-expb" data-hdpdf>ส่งออก PDF</button>');
      const h2 = v.querySelector('.sumbar h2'); if (h2){ h2.textContent = 'แดชบอร์ดสรุปรวม WIP1'; const sub = h2.parentElement.querySelector('span.muted'); if (sub) sub.style.display = 'none'; }
      const ds = [...new Set([...docDates(), SAC_X.date])];
      if (ds.includes(date)) bizDate = date;
      const sv2 = v.querySelector('.sumv') || v, vd2 = v.querySelector('.verdict'), ooc2 = v.querySelector('.ooct')?.closest('.card');
      const box = dashMain(v, date);
      if (ooc2){ const g2 = box.querySelector('.hv-oocw'); g2.appendChild(ooc2); const t3 = ooc2.querySelector('h3'); if (t3) t3.textContent = 'สถานะพารามิเตอร์'; }
      /* แจ้งเตือนอยู่ที่เดียว (การ์ด "แจ้งเตือนที่ต้องดู") จึงซ่อนแถบสรุปด้านบน */
      if (vd2) vd2.style.display = 'none';
      [...sv2.children].forEach(c=>{ if (!c.classList.contains('sumbar') && c !== vd2) c.style.display = 'none'; });
      sv2.appendChild(box);
      /* หน้าจอแดชบอร์ด = แบบเดียวกับไฟล์ส่งออก (กราฟ) + ข้อมูลครบ + ถัง SAC (ถังไม่อยู่ในไฟล์ส่งออก) */
      const vis = document.createElement('div'); vis.className = 'hv-vis'; vis.innerHTML = dashVisual(box, true);
      [...box.children].forEach(c=>{ if (c.id!=='hvTanks') c.style.display = 'none'; });
      box.prepend(vis);
    } finally { sumBusy = false; }
  }
  let pdfBusy2 = false;
  /* ส่งออกแดชบอร์ดเป็นภาพ (กราฟ) ไม่ใช่ตารางเอกสาร · ไม่รวมภาพถัง SAC */
  function dashVisual(src, scr){
    const D = lastDash || {}, sm = D.sm || {}, X = D.X, F = "'Plex Thai',sans-serif", M = "'Plex Mono',monospace", G = '#145629', L = '#9CCB5B', Y = '#7A8B7E', R2 = '#C2281F', A = '#C77A00', INK = '#1d2a20', MU = '#5E6B61', LN = '#DDE3D8', FF = 'Plex Thai, sans-serif';
    const n3 = v => v==null ? '–' : fx(v,3), n2 = v => v==null ? '–' : fx(v,2);
    const tip = x => scr && x ? ` data-tip="${esc(x)}"` : '';
    const panel = (t, body, st='') => `<div class="hv-pn" style="background:#fff;border:1px solid ${LN};border-radius:6px;padding:10px 14px;display:flex;flex-direction:column;${st}"><div style="font:700 16px ${F};color:${INK};text-align:center;margin-bottom:6px">${t}</div>${body}</div>`;
    const kpi = (t, v, u, c=G, sub='', d='') => `<div class="hv-kp"${tip(d)} style="background:#fff;border:1px solid ${LN};border-radius:6px;padding:10px 8px;text-align:center"><div style="font:600 16px ${F};color:${INK}">${t}</div><div style="font:700 34px ${M};color:${c};line-height:1.25">${v}</div><div style="font:14px ${F};color:${MU}">${u}${sub?` · ${sub}`:''}</div></div>`;
    const yl = D.yl, yOk = yl!=null && yl>=YIELD.min && yl<=YIELD.max;
    const ys = X && X.sacIn > 0 ? X.sacOut / X.sacIn * 100 : null;   /* Yield SAC = SAC OUT ÷ SAC IN × 100 */
    const cap = t => `<div style="font:700 13px ${F};color:${MU};letter-spacing:.3px;margin:2px 2px -2px">${t}</div>`;
    const tops = scr ? `${cap('WIP1 · น้ำแป้ง')}<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:12px">
      ${kpi('รับน้ำแป้งเข้า', n3(sm.filled?sm.tds103:null), 'TDS', G, 'T245', 'ผลรวม TDS น้ำแป้งที่รับเข้าถัง T245 ทั้งวัน จากใบ WIP1')}${kpi('น้ำแป้งจ่ายออก', n3(sm.filled?sm.tds104:null), 'TDS', G, 'T104', 'ผลรวม TDS น้ำแป้งที่จ่ายออกจากถัง T104 ทั้งวัน')}
      ${kpi('%Yield', yl==null?'–':fx(yl,1)+'%', `ปกติ ${YIELD.min}–${YIELD.max}%`, yl==null?INK:yOk?G:R2, '', `TDS จ่ายออกเทียบกับ TDS รับเข้า · ${yl==null?'ยังไม่มีข้อมูล':yOk?'อยู่ในเกณฑ์':'อยู่นอกเกณฑ์ ควรตรวจสอบ'}`)}${kpi('Dextrin', '–', 'มิเตอร์ 411', MU, 'รอข้อมูล WIP2', 'ปริมาณ Dextrin จาก SAC ที่นำเข้า ใช้ค่ามิเตอร์ 411 ซึ่งอยู่ในใบ WIP2')}</div>
      ${cap('SAC')}<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:12px">
      ${kpi('SAC IN', X?n3(X.sacIn):'–', 'TDS', G, '', 'TDS ที่เติมเข้าถัง SAC ในวันนี้')}${kpi('SAC OUT', X?n3(X.sacOut):'–', 'TDS', G, '', 'TDS ที่ดึงออกจากถัง SAC ในวันนี้')}${kpi('Yield SAC', ys==null?'–':fx(ys,1)+'%', 'SAC OUT ÷ SAC IN', G, '', 'Yield SAC = SAC OUT ÷ SAC IN × 100')}${kpi('Stock SAC', X?n2(D.stock):'–', 'TDS', INK, X?`ยกมา ${n2(D.open0)}${D.slTot?` · Sludge ${fx(D.slTot,3)}`:''}`:'', 'TDS คงเหลือในถัง SAC ทุกถัง ณ สิ้นวันผลิต')}</div>`
      : `<div style="display:grid;grid-template-columns:repeat(7,1fr);gap:8px">
      ${kpi('รับน้ำแป้งเข้า', n3(sm.filled?sm.tds103:null), 'TDS', G, 'T245')}${kpi('น้ำแป้งจ่ายออก', n3(sm.filled?sm.tds104:null), 'TDS', G, 'T104')}
      ${kpi('%Yield', yl==null?'–':fx(yl,1)+'%', `ปกติ ${YIELD.min}–${YIELD.max}%`, yl==null?INK:yOk?G:R2)}
      ${kpi('SAC IN', X?n3(X.sacIn):'–', 'TDS')}${kpi('SAC OUT', X?n3(X.sacOut):'–', 'TDS')}${kpi('Yield SAC', ys==null?'–':fx(ys,1)+'%', 'SAC OUT ÷ SAC IN')}${kpi('Stock SAC', X?n2(D.stock):'–', 'TDS', INK, X?`ยกมา ${n2(D.open0)}`:'')}</div>`;
    const lg = a => `<div style="display:flex;gap:14px;justify-content:center;font:13px ${F};color:${INK};margin-bottom:2px">${a.map(([c,t,ln])=>`<span><i style="display:inline-block;width:${ln?16:11}px;height:${ln?3:11}px;border-radius:${ln?2:6}px;background:${c};margin-right:5px;vertical-align:middle"></i>${t}</span>`).join('')}</div>`;
    /* TDS รายชั่วโมง: แท่ง = เข้า, เส้น = ออก */
    const rows = getDoc(D.date).rows; _date = D.date;
    const hd = HOURS.map(h=>{ const r = rows[h]; if (!hasData(r)) return { h, a:null, b:null }; _h = h; const a = V('tds103', r); _h = h; const b = V('tds104', r); return { h, a, b }; });
    const hmx = Math.max(1, ...hd.flatMap(x=>[x.a||0, x.b||0])) * 1.15, HW = 1040, HH = 190, HL = 34, HB = 34, sw = (HW-HL-6)/24, yy = v => 10 + (1 - v/hmx)*(HH-HB-10);
    let hg = ''; for (let i=0;i<=3;i++){ const v = hmx*i/3; hg += `<line x1="${HL}" x2="${HW}" y1="${yy(v)}" y2="${yy(v)}" stroke="#EEF1EC"/><text x="${HL-5}" y="${yy(v)+4}" text-anchor="end" font-family="${FF}" font-size="12" fill="${MU}">${fx(v,0)}</text>`; }
    SHIFTS.forEach((sh,i)=>{ const x = HL + i*8*sw; hg += `<text x="${x+4*sw}" y="${HH-2}" text-anchor="middle" font-family="${FF}" font-size="14" font-weight="700" fill="${INK}">${esc(sh.name)}</text>${i?`<line x1="${x}" x2="${x}" y1="8" y2="${HH-HB+14}" stroke="${LN}" stroke-dasharray="3 3"/>`:''}`; });
    hd.forEach((x,i)=>{ const cx = HL + i*sw + sw/2; if (i%2===0) hg += `<text x="${cx}" y="${HH-HB+12}" text-anchor="middle" font-family="${FF}" font-size="${scr?10.5:12}" fill="${MU}">${x.h.slice(0,2)}:00</text>`;
      const bw2 = sw*0.34;   /* แท่งคู่: เข้า (ซ้าย) · ออก (ขวา) */
      if (x.a!=null) hg += `<rect class="hv-mk hv-gr" style="animation-delay:${i*25}ms" x="${cx-bw2-1}" y="${yy(x.a)}" width="${bw2}" height="${HH-HB-yy(x.a)}" rx="2" fill="${L}"/>`;
      if (x.b!=null) hg += `<rect class="hv-mk hv-gr" style="animation-delay:${i*25+60}ms" x="${cx+1}" y="${yy(x.b)}" width="${bw2}" height="${HH-HB-yy(x.b)}" rx="2" fill="${G}"/>`; });
    const hhit = scr ? hd.map((x,i)=>`<rect class="hv-hit"${tip(`${x.h.slice(0,5)} น. · ${x.a==null&&x.b==null?'ยังไม่บันทึก':`เข้า ${n2(x.a)} · ออก ${n2(x.b)} TDS`}`)} x="${HL + i*sw}" y="6" width="${sw}" height="${HH-HB}" fill="transparent"/>`).join('') : '';
    const hourly = panel('TDS รายชั่วโมง', `${lg([[L,'น้ำแป้งเข้า (T245)'],[G,'น้ำแป้งจ่ายออก (T104)']])}<svg width="100%" viewBox="0 0 ${HW} ${HH}" style="display:block">${hg}${hhit}</svg>${D.shTb ? `<div style="font:700 14px ${F};color:${INK};margin:12px 0 6px;text-align:center">รายละเอียดรายกะ</div><div class="hv-pshd">${D.shTb}</div>` : ''}`);
    /* Stock SAC ตามชนิด: โดนัท */
    let donut = `<div style="font:14px ${F};color:${MU};text-align:center;margin:auto">ยังไม่มีข้อมูล SAC</div>`;
    if (X){ const T = X.types.filter(t=>t.stock>0), tot = T.reduce((a,t)=>a+t.stock,0), C3 = [G, L, Y, '#B9C7A0'], R0 = 80, r0 = 52, cx = 150, cy = 105; let a0 = -Math.PI/2, arcs = '';
      T.forEach((t,i)=>{ const a1 = a0 + t.stock/tot*Math.PI*2, gap = 0.012, s = a0+gap, e = a1-gap, lgA = e-s > Math.PI ? 1 : 0, P = (r,a)=>`${cx+r*Math.cos(a)},${cy+r*Math.sin(a)}`;
        arcs += `<path class="hv-seg"${tip(`${t.t} · ${fx(t.stock,2)} TDS`)} style="transform-origin:${cx}px ${cy}px" d="M${P(R0,s)} A${R0},${R0} 0 ${lgA} 1 ${P(R0,e)} L${P(r0,e)} A${r0},${r0} 0 ${lgA} 0 ${P(r0,s)} Z" fill="${C3[i%4]}"/>`; a0 = a1; });
      donut = `<div style="display:flex;align-items:center;gap:6px"><svg width="300" height="210" viewBox="0 0 300 210">${arcs}<text x="${cx}" y="${cy+2}" text-anchor="middle" font-family="${M}" font-size="22" font-weight="700" fill="${INK}">${fx(tot,1)}</text><text x="${cx}" y="${cy+20}" text-anchor="middle" font-family="${FF}" font-size="12" fill="${MU}">TDS รวม</text></svg>
        <div style="display:flex;flex-direction:column;gap:10px">${T.map((t,i)=>`<div style="font:14px ${F};color:${INK}"><i style="display:inline-block;width:11px;height:11px;border-radius:6px;background:${C3[i%4]};margin-right:6px"></i><b>${esc(t.t)}</b><div style="font:13px ${M};color:${MU};margin-left:17px">${fx(t.stock,2)} <span style="font:12px ${F}">TDS</span></div></div>`).join('')}</div></div>`; }
    /* ค่าเกินเกณฑ์: แท่งแนวนอน */
    const oo = [...src.querySelectorAll('.ooct tbody tr:not(.actr)')].map(tr=>({ t:(tr.querySelector('td b')||{}).textContent||'', n:+((tr.querySelector('.cnt')||{}).textContent||0), c:parseInt(((tr.children[1]||{}).textContent||'').split('/')[1],10)||0, s:(tr.querySelector('.chip')||{}).textContent||'', r:((tr.children[2]||{}).textContent||'').trim() }));
    /* สถานะพารามิเตอร์: แต่ละแถวบอกช่วงควบคุม · จำนวนครั้งที่เกินเกณฑ์ เทียบกับจำนวนที่ต้องแจ้งเตือน (ช่องละ 1 ครั้ง) */
    /* สถานะพารามิเตอร์: วงแหวนแบ่งช่อง 1 ช่อง = 1 ครั้งที่เกินเกณฑ์ · ครบวง = ถึงจำนวนที่ต้องแจ้งเตือน */
    const ring = (n, k, c) => { const R = 27, C = 2*Math.PI*R, gap = k > 1 ? 4 : 0, seg = C/k - gap;
      return `<svg width="74" height="74" viewBox="0 0 74 74" style="flex:none">${Array.from({ length:k }, (_,i)=>`<circle cx="37" cy="37" r="${R}" fill="none" stroke="${i<n?c:'#E6EBE2'}" stroke-width="9" stroke-dasharray="${seg} ${C-seg}" stroke-dashoffset="${-(i*C/k) + C/4}"/>`).join('')}<text x="37" y="41" text-anchor="middle" font-family="${M}" font-size="21" font-weight="700" fill="${n?c:INK}">${n}</text></svg>`; };
    const ooc = oo.length ? `<div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));grid-auto-rows:1fr;gap:10px;margin-top:4px;flex:1">${oo.map(o=>{
      const al = o.c && o.n >= o.c, c = al ? R2 : o.n ? A : G, st = al ? 'ALARM' : o.n ? 'เฝ้าระวัง' : 'ปกติ', bg = al ? '#FBE9E7' : o.n ? '#FDF1DC' : '#E9F3E3';
      return `<div class="hv-kp"${tip(`${o.t} · เกินเกณฑ์ ${o.n} ครั้ง${o.c?` · แจ้งเตือนเมื่อครบ ${o.c} ครั้ง`:''}${o.r?` · ช่วงควบคุม ${o.r}`:''}`)} style="background:#fff;border:1px solid ${LN};border-radius:10px;padding:10px 14px;display:flex;align-items:center;gap:14px">
        ${ring(o.n, Math.max(o.c, o.n, 1), c)}
        <div style="flex:1;min-width:0"><div style="font:700 14.5px ${F};color:${INK};margin-bottom:6px">${esc(o.t)}</div>
          <span style="font:700 12px ${F};color:${c};background:${bg};border-radius:999px;padding:3px 10px;white-space:nowrap">${st}</span>
          <div style="font:12.5px ${F};color:${MU};margin-top:6px;line-height:1.45;white-space:nowrap">เกินเกณฑ์ ${o.n} ครั้ง${o.c?`<br>เตือนเมื่อครบ ${o.c} ครั้ง`:''}</div></div></div>`; }).join('')}</div>` : `<div style="font:14px ${F};color:${MU};text-align:center">ไม่มีข้อมูล</div>`;
    /* SAC ตามชนิด: แท่ง IN/OUT */
    let sac = `<div style="font:14px ${F};color:${MU};text-align:center;margin:auto">ยังไม่มีข้อมูล SAC</div>`;
    if (X){ const T = X.types, mx = Math.max(1, ...T.flatMap(t=>[t.in,t.out])), done = D.done || [];
      sac = `${lg([[L,'รับเข้าถัง (SAC IN)'],[G,'ดึงออกจากถัง (SAC OUT)']])}<div style="display:flex;flex-direction:column;gap:12px;margin-top:8px">${T.map(t=>{ const d = done.find(z=>z.t===t.t);
        const b = (lb,v,c) => `<div style="display:grid;grid-template-columns:44px 1fr 92px;align-items:center;gap:8px;margin:3px 0"><span style="font:12.5px ${F};color:${MU}">${lb}</span><div style="height:14px;background:#F1F4EF;border-radius:3px"><div class="hv-gw" style="height:100%;width:${(v||0)/mx*100}%;background:${c};border-radius:3px"></div></div><b style="font:700 13px ${M};text-align:right;white-space:nowrap">${v?fx(v,2)+' <span style="font:500 11.5px '+F+';color:'+MU+'">TDS</span>':`<span style="font:500 12.5px ${F};color:${MU}">ไม่มี</span>`}</b></div>`;
        return `<div class="hv-row"${tip(`${t.t} · รับเข้าถัง ${n2(t.in)} TDS · ดึงออก ${n2(t.out)} TDS${d?` · Yield ของถังที่ดึงหมดวันนี้ ${fx(d.yld,1)}%`:''}`)} style="display:grid;grid-template-columns:96px 1fr;align-items:center;gap:8px"><div style="font:700 14px ${F}">${esc(t.t)}${d?`<div style="font:600 11.5px ${F};color:${G};line-height:1.35">ดึงหมดแล้ว<br>Yield ${fx(d.yld,1)}%</div>`:''}</div><div>${b('เข้า',t.in,L)}${b('ออก',t.out,G)}</div></div>`; }).join('')}</div>`; }
    /* สารเคมี: ไทล์ */
    /* สารเคมี: 3 ไทล์สีเดียวกัน เรียงแนวตั้งให้สูงเท่ากรอบพารามิเตอร์ */
    /* สารเคมี: Alpha amylase ใช้จริงเทียบคำนวณ (แท่ง) · NaOH/HCl ช่อง 24 ชม. เปิดจ่าย = สีเข้ม */
    const card = (t, body, d, off) => `<div class="hv-kp"${tip(d)} style="background:#fff;border:1px solid ${LN};border-radius:10px;padding:9px 14px;display:flex;flex-direction:column;justify-content:center;gap:6px${off?';opacity:.75':''}"><div style="font:700 14.5px ${F};color:${INK}">${t}</div>${body}</div>`;
    const am = sm.filled ? [['ใช้จริง', sm.actual, G], ['คำนวณ', sm.cal, L]] : [], amx = Math.max(1, ...am.map(x=>x[1]||0));
    const amBody = am.length ? am.map(([l,v,c])=>`<div style="display:grid;grid-template-columns:52px 1fr 70px;align-items:center;gap:8px"><span style="font:12.5px ${F};color:${MU}">${l}</span><div style="height:12px;background:#F1F4EF;border-radius:6px"><div class="hv-gw" style="height:100%;width:${(v||0)/amx*100}%;background:${c};border-radius:6px"></div></div><b style="font:700 13px ${M};text-align:right">${fx(v, l==='ใช้จริง'?0:3)} <span style="font:500 11.5px ${F};color:${MU}">ลิตร</span></b></div>`).join('') : `<div style="font:13px ${F};color:${MU}">ไม่มีข้อมูล</div>`;
    _date = D.date; const dose = k => HOURS.map(h=>{ const r = rows[h]; if (!hasData(r)) return null; _h = h; return V(k, r)==='Open'; });
    const strip = (lb, k, c) => { const a = dose(k), n = a.filter(Boolean).length;
      return `<div style="display:grid;grid-template-columns:44px 1fr 58px;align-items:center;gap:8px"><span style="font:600 13px ${F};color:${INK}">${lb}</span><div style="display:grid;grid-template-columns:repeat(24,1fr);gap:2px">${a.map((x,i)=>`<i title="${HOURS[i]}" style="height:16px;border-radius:2px;background:${x===null?'#F4F6F2':x?c:'#DDE5D6'}"></i>`).join('')}</div><b style="font:700 18px ${M};color:${n?c:INK};text-align:right;white-space:nowrap">${n}<span style="font:500 12px ${F};color:${MU}"> ชม.</span></b></div>`; };
    const doseBody = `${strip('NaOH', 'naoh', G)}${strip('HCl', 'hcl', A)}<div style="font:12px ${F};color:${MU}">ช่องสีเข้ม = ชั่วโมงที่เปิดจ่าย (08:00 → 07:00)</div>`;
    const chem = `<div style="display:grid;grid-template-rows:auto auto 1fr;gap:8px;flex:1">
      ${card('Alpha amylase', amBody, 'Alpha amylase ที่ใช้จริงทั้งวัน เทียบกับค่าที่ระบบคำนวณ')}
      <div class="hv-kp"${tip('Gluco amylase อยู่ในใบ WIP2 (ยังไม่มีข้อมูลในระบบ)')} style="background:#fff;border:1px solid ${LN};border-radius:10px;padding:9px 14px;display:flex;align-items:center;opacity:.75"><b style="font:700 14.5px ${F};color:${INK}">Gluco amylase</b><span style="flex:1"></span><span style="font:13px ${F};color:${MU}">รอข้อมูล WIP2</span></div>
      ${card('เปิดจ่ายกรด-ด่าง (24 ชม.)', doseBody, 'ช่องสีเข้ม = ชั่วโมงที่เปิดจ่าย (08:00–07:00) · NaOH เมื่อ pHSV ต่ำกว่า pHsp · HCl เมื่อ pHSV สูงกว่า pHsp')}</div>`;
    return `<div style="font-family:${F};color:${INK};background:#F1F4EF;padding:10px;display:flex;flex-direction:column;gap:${scr?12:8}px">
      ${scr ? '' : `<div style="display:flex;align-items:flex-end;background:${G};color:#fff;border-radius:6px;padding:10px 18px"><div><div style="font:600 14px ${F};color:${L};letter-spacing:.5px">DASHBOARD · WIP1</div><div style="font:700 28px ${F};line-height:1.2">สรุปการผลิต WIP1</div></div><div style="flex:1"></div><div style="text-align:right"><div style="font:13px ${F};opacity:.85">วันผลิต</div><div style="font:700 24px ${M}">${fmtDate(D.date)}</div></div></div>`}
      ${tops}
      ${scr ? cap('การผลิตรายชั่วโมงและรายกะ') : ''}${hourly}
      ${scr ? cap('พารามิเตอร์และสารเคมี') : ''}<div style="display:grid;grid-template-columns:minmax(0,1.6fr) minmax(0,1fr);gap:${scr?12:8}px;align-items:stretch">${panel('สถานะพารามิเตอร์', ooc)}${panel('สารเคมี', chem)}</div>
      ${scr ? cap('SAC') : ''}${X ? `<div style="display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:${scr?12:8}px">${panel('SAC เข้า–ออกวันนี้ แยกตามชนิด', sac)}${panel('Stock SAC คงเหลือ แยกตามชนิด', donut)}</div>`
        : panel('SAC', `<div style="font:13.5px ${F};color:${MU};text-align:center;padding:6px 0">ยังไม่มีข้อมูล SAC ของวันผลิตนี้</div>`)}</div>`;
  }
  async function dashPdf(){
    if (pdfBusy2) return; pdfBusy2 = true; toast('กำลังสร้างไฟล์ PDF…');
    const v = document.getElementById('v-sum'), src = v.querySelector('.sumv') || v;
    const host = document.createElement('div'); host.style.cssText = 'position:absolute;left:-100000px;top:0;background:#fff;padding:0;width:1400px';
    host.className = 'hv-pdfd'; host.innerHTML = dashVisual(src);
    document.body.appendChild(host);
    try {
      await loadJs('https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js');
      await loadJs('https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js');
      const cv = await html2canvas(host, { scale:1.5, backgroundColor:'#fff', useCORS:true });
      const pdf = new window.jspdf.jsPDF({ orientation:'landscape', unit:'mm', format:'a4' });
      const PW = 297-16, PH = 210-16, k = Math.min(PW/cv.width, PH/cv.height), w = cv.width*k, h = cv.height*k;
      pdf.addImage(cv.toDataURL('image/jpeg', .92), 'JPEG', 8 + (PW-w)/2, 8, w, h, undefined, 'FAST');
      const d = (typeof sumDate !== 'undefined' && sumDate) || curSlot().date;
      await saveFile(`Dashboard_WIP1_${d}.pdf`, pdf.output('blob'));
    } catch(e){ console.error(e); toast('สร้าง PDF ไม่สำเร็จ'); }
    finally { host.remove(); pdfBusy2 = false; }
  }

  /* ตั้งค่า (แอดมิน): ลำดับหมวดในฟอร์ม WIP1 · เก็บที่ store.hvFormOrder (เลขหมวด) */
  function applyOrder(){
    const o = store.hvFormOrder; if (!Array.isArray(o) || typeof FORM==='undefined') return;
    FORM.sort((a,b)=>(o.indexOf(a.no)+1 || 99) - (o.indexOf(b.no)+1 || 99));
  }
  let setBusy = false;
  function setApply(){
    if (setBusy || typeof FORM==='undefined') return; const f = document.getElementById('setForm'); if (!f || !f.firstElementChild || f.querySelector('.hv-ord')) return;
    setBusy = true;
    try {
      f.insertAdjacentHTML('beforeend', `<div class="card hv-ord"><h3>ลำดับหมวดในฟอร์ม WIP1</h3>
        <p class="muted" style="margin:0 0 10px;font-size:13.5px">ลำดับแท็บในหน้าบันทึกของพนักงาน · กดลูกศรเพื่อย้าย · การเพิ่มตาราง/หมวดใหม่จะทำได้เมื่อมีระบบฐานข้อมูลแบบฟอร์ม</p>
        ${FORM.map((s,i)=>`<div class="hv-ordr"><span class="no">${s.no}</span><b>${esc(s.short)}</b><div class="grow"></div><button class="btn" data-hord="${i}|-1" ${i?'':'disabled'} aria-label="เลื่อนขึ้น">↑</button><button class="btn" data-hord="${i}|1" ${i<FORM.length-1?'':'disabled'} aria-label="เลื่อนลง">↓</button></div>`).join('')}</div>`);
    } finally { setBusy = false; }
  }

  /* ---------- init ---------- */
  /* ---------- ข้อมูลตัวอย่างให้หัวหน้ากดดู (ครั้งเดียว) ----------
     ทุกใบคัดลอกแถวจากใบตัวอย่าง Excel วันที่ 2026-10-01 (ค่าเดิมทุกช่อง) แล้วตั้งสถานะต่างกัน */
  function seed(){
    if (store._hvSeed === 6 || typeof sampleDoc !== 'function') return;
    for (const d of Object.keys(store.docs||{})) if (store.docs[d]._demo){ delete store.docs[d]; delete SIGN()[d]; delete SENT()[d]; }
    const SH = USERS.find(u=>u.r==='sh'), HD = USERS.find(u=>u.r==='hd');
    const mk = (date, opt) => {
      if (store.docs[date]) return;
      const d = sampleDoc(); d.date = date; d._demo = 1; store.docs[date] = d;
      const hs = Object.keys(d.rows).filter(h=>hasData(d.rows[h])), at = t => `${date}T${t}:00`;
      hs.forEach((h,i)=>{ if (opt.rv === 'all' || i < (opt.rv||0)){ d.rows[h].reviewer = SH.name; d.rows[h]._rvAt = at('16:30'); } });
      if (opt.sent) SENT()[date] = { by:SH.name, at:at('16:40') };
      if (opt.fwd){ const O = (USERS.find(u=>u.r==='ad')||{}).name || 'ออฟฟิศ'; d.adRv = { by:O, at:at('17:00'), ok:false, note:'' }; d.adFwd = { by:O, at:at('17:05') }; }
      /* ตัวอย่างกรณีพนักงานกลับมาแก้แถว (มีหมายเหตุที่แก้ไข) · ค่าในแถวไม่เปลี่ยน */
      if (opt.opEd && hs[opt.opEd]){ const r = d.rows[hs[opt.opEd]]; r._edits = 1; r._log = [{ at:at('12:10'), by:r.recorder||'', type:'edit', why:'แก้ไขค่ามิเตอร์ที่บันทึกผิด (ตัวอย่าง)', f:[] }]; }
      if (opt.signed) SIGN()[date] = { st:'ok', by:HD.name, byId:HD.id, at:at('17:30'), hist:[{ st:'ok', by:HD.name, at:at('17:30') }] };
    };
    /* ใบจำลอง (สำเนาค่าจาก Excel วันที่ 2026-10-01) ให้ลองตรวจได้ทั้งหัวหน้างานและหัวหน้าแผนก */
    mk('2026-09-30', { rv:0 });                           /* หัวหน้างาน: รอตรวจ */
    mk('2026-09-29', { rv:0, opEd:3 });                           /* หัวหน้างาน: รอตรวจ */
    mk('2026-09-28', { rv:'all', sent:1 });               /* Office: รอตรวจ */
    mk('2026-09-27', { rv:'all', sent:1, fwd:1 });        /* หัวหน้าแผนก: รอตรวจ */
    mk('2026-09-26', { rv:'all', sent:1, fwd:1, opEd:3 }); /* หัวหน้าแผนก: รอตรวจ */
    mk('2026-09-25', { rv:'all', sent:1, fwd:1, signed:1 });     /* จบแล้ว */
    store._hvSeed = 6; save();
  }


  /* =================== บัญชีของฉัน (หัวหน้างาน / หัวหน้าแผนก) · แบบระบบโรงแป้ง ===================
     ข้อมูลใหม่: store.hvAcct[userId] = { pw:hash, pwAt, pin:hash, pinAt, sig:dataURL, sigAt }
     รหัสผ่านและ PIN ตั้งได้ครั้งเดียว (ตั้งใหม่ต้องให้ Admin รีเซ็ต) · ลายเซ็นเปลี่ยนเองได้ด้วยรหัสผ่าน + PIN
     เดโม: PIN เริ่มต้นของระบบ (DEMO_PIN) ถือว่าตั้งค่าแล้ว */
  const ACC = () => { store.hvAcct = store.hvAcct || {}; const id = me().id; return store.hvAcct[id] = store.hvAcct[id] || {}; };
  const acctOn = () => role()==='hd';
  async function hsh(s){ const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('hv|'+s)); return [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join(''); }
  const DPW = () => (typeof DEMO_PIN!=='undefined' ? DEMO_PIN : '1234');   /* เดโม: รหัสผ่านที่ตั้งตอนสร้างบัญชี = 1234 */
  const pwOk = async p => { const a = ACC(); return a.pw ? (await hsh(p))===a.pw : p===DPW(); };
  const pinOk = async p => { const a = ACC(); return a.pin ? (await hsh(p))===a.pin : p===(typeof DEMO_PIN!=='undefined' ? DEMO_PIN : '1234'); };
  const AI = { user:'<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/>', card:'<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="11" r="2"/><path d="M6 16c.6-1.4 1.7-2 3-2s2.4.6 3 2M14 10h4M14 13h3"/>',
    out:'<path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3"/><path d="M10 17l5-5-5-5M15 12H4"/>', ok:'<circle cx="12" cy="12" r="9"/><path d="M8 12l3 3 5-6"/>' };
  const svgI = (p, n=18) => `<svg width="${n}" height="${n}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
  function acctCss(){ if (document.getElementById('hvAcctCss')) return; const s = document.createElement('style'); s.id = 'hvAcctCss'; s.textContent = `
    html.hv-head #meBox > div:not(.av){flex:1;min-width:0;text-align:left}
    html.hv-head #meBox b,html.hv-head #meBox small{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    #meBox .hv-mi{display:inline-grid;place-items:center;width:34px;height:34px;border-radius:9px;color:#fff;opacity:.85;flex:none}
    #meBox .hv-mi:hover{background:rgba(255,255,255,.12);opacity:1}
    #meBox .hv-mi+.hv-mi{margin-left:-4px}
    #hvPop .hv-ac{display:flex;flex-direction:column;gap:12px;padding:6px 26px 24px;overflow:auto;min-height:0}
    #hvPop .hv-acc{border:1px solid var(--line);border-radius:14px;padding:16px 18px}
    #hvPop .hv-acp{display:flex;gap:14px;align-items:center;padding-bottom:12px;border-bottom:1px solid var(--line-soft);margin-bottom:10px}
    #hvPop .hv-acp .av{width:46px;height:46px;border-radius:12px;background:var(--tint);display:grid;place-items:center;color:var(--ink)}
    #hvPop .hv-acp b{font-size:19px;display:block}#hvPop .hv-acp small,#hvPop .hv-acc .lb{font-size:13px;color:var(--muted)}
    #hvPop .hv-acr{display:flex;align-items:center;gap:12px}#hvPop .hv-acr .tx{flex:1}
    #hvPop .hv-acr h4{margin:0 0 4px;font-size:16px;display:flex;align-items:center;gap:10px}
    #hvPop .hv-acr p{margin:0;font-size:13.5px;color:var(--muted)}
    #hvPop .hv-bdg{display:inline-flex;align-items:center;gap:5px;font-size:12.5px;font-weight:600;padding:3px 10px;border-radius:8px;background:#E3F1DA;color:#1E7A3C}
    #hvPop .hv-bdg.no{background:var(--warn-bg);color:var(--warn)}
    #hvPop .hv-acn{font-size:13px;color:var(--muted);line-height:1.6}
    #hvPop .hv-sigv{background:#F3F5F0;border-radius:12px;padding:12px 16px}#hvPop .hv-sigv img{max-height:110px;max-width:100%;display:block}
    #hvPop .hv-acf{display:flex;flex-direction:column;gap:10px}
    #hvPop .hv-acf label{display:flex;flex-direction:column;gap:6px;font-size:13.5px;font-weight:600}
    #hvPop .hv-acf input{height:44px;border:1px solid var(--line);border-radius:10px;padding:0 12px;font:inherit;font-size:15px}
    #hvPop .hv-err{color:var(--danger);font-size:13px;min-height:18px}
    #hvPop .hv-up{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;min-height:150px;border:1.5px dashed var(--line);border-radius:12px;background:#FAFBF8;cursor:pointer;text-align:center;padding:14px;color:var(--muted);font-size:13.5px;transition:border-color .15s,background .15s}
    #hvPop .hv-up:hover{border-color:var(--brand,#1F5A33);background:#F3F7EF}
    #hvPop .hv-up b{color:var(--ink);font-size:15px}#hvPop .hv-up img{max-height:120px;max-width:100%}
    #hvPop .hv-up input{display:none}
    #hvPop .hv-a1{font-size:13px;font-weight:700;color:var(--muted);margin:4px 0 -4px}
    #hvPop canvas.hv-pad{width:100%;height:180px;border:1.5px dashed var(--line);border-radius:12px;background:#fff;touch-action:none;cursor:crosshair}`; document.head.appendChild(s); }
  /* ชิปผู้ใช้ด้านล่างซ้าย: ไอคอนบัญชี + ออกจากระบบ (แทนลูกศร) */
  function meTweak(){
    const b = document.getElementById('meBox'); if (!b || !acctOn() || b.querySelector('.hv-mi')) return;
    const sv = b.querySelector(':scope > svg'); if (sv) sv.remove();
    const sm = b.querySelector('small'); if (sm) sm.textContent = me().role;
    b.insertAdjacentHTML('beforeend', `<span class="hv-mi" data-hvacct title="บัญชีของฉัน" role="button" aria-label="บัญชีของฉัน">${svgI(AI.card)}</span><span class="hv-mi" data-hvout title="ออกจากระบบ" role="button" aria-label="ออกจากระบบ">${svgI(AI.out)}</span>`);
  }
  function acctPage(){
    const u = me(), a = ACC(), pinSet = true, bd = on => on ? `<span class="hv-bdg">${svgI(AI.ok, 14)} ตั้งค่าแล้ว</span>` : '<span class="hv-bdg no">ยังไม่ได้ตั้ง</span>';
    openPop(`<div class="hd"><h3>บัญชีของฉัน</h3><button class="xb" data-hclose aria-label="ปิด">${ico('x')}</button></div>
      <div class="hv-ac">
        <div class="hv-acc"><div class="hv-acp"><span class="av">${svgI(AI.user, 22)}</span><div><b>${esc(u.name)}</b><small>รหัสผู้ใช้ ${esc(u.id)}</small></div></div>
          <div class="lb">ตำแหน่ง</div><div style="font-weight:600;margin-top:2px">${esc(u.role)}</div></div>
        <div class="hv-acc hv-acr"><div class="tx"><h4>รหัสผ่าน ${bd(true)}</h4><p>ใช้เข้าสู่ระบบและปลดล็อกหน้าจอ</p></div></div>
        <div class="hv-acc hv-acr"><div class="tx"><h4>PIN ${bd(pinSet)}</h4><p>ใช้ยืนยันการทำงานสำคัญ</p></div></div>
        <div class="hv-acc hv-acr"><div class="tx"><h4>ลายเซ็น ${bd(!!a.sig)}</h4><p>ภาพลายเซ็นสำหรับเอกสารที่คุณรับรอง</p></div><button class="btn" data-hvsig>${a.sig ? 'เปลี่ยนลายเซ็น' : 'ตั้งลายเซ็น'}</button></div>
        <div class="hv-acn">รหัสผ่านและ PIN ตั้งได้ครั้งเดียว ดูหรือตั้งใหม่เองไม่ได้ หากต้องการตั้งใหม่ ให้ติดต่อ Admin เพื่อรีเซ็ต · ลายเซ็นเปลี่ยนเองได้ด้วยรหัสผ่านและ PIN</div>
        ${a.sig ? `<div class="hv-sigv"><div class="lb" style="font-size:13.5px;margin-bottom:6px">ลายเซ็นที่ลงทะเบียนไว้</div><img src="${a.sig}" alt="ลายเซ็น"></div>` : ''}
      </div>`);
  }
  let sigStep = 0;
  function sigAuthPage(){
    const a = ACC();
    openPop(`<div class="hd"><h3>${a.sig ? 'เปลี่ยนลายเซ็น' : 'ตั้งลายเซ็น'}</h3><p>ยืนยันตัวตนด้วยรหัสผ่านและ PIN · เดโม: PIN 1234</p><button class="xb" data-hclose aria-label="ปิด">${ico('x')}</button></div>
      <div class="hv-ac"><div class="hv-acf"><label>รหัสผ่าน<input type="password" id="hvAPw" autocomplete="current-password"></label><label>PIN<input type="password" id="hvAPin" inputmode="numeric" maxlength="6"></label><div class="hv-err" id="hvAErr"></div></div></div>
      <div class="ft hv-ft2"><button class="btn" data-hvback>กลับ</button><button class="btn hv-ok" data-hvauth>ถัดไป</button></div>`);
    document.getElementById('hvAPw').focus();
  }
  /* ช่องอัปโหลดรูปลายเซ็น (ไม่มีการวาด) */
  const upBox = id => `<label class="hv-up" id="${id}Box"><input type="file" id="${id}" accept="image/png,image/jpeg,image/webp"><span id="${id}Pv">${svgI('<path d="M12 16V4M7 9l5-5 5 5"/><path d="M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3"/>', 28)}<br><b>แตะเพื่อเลือกรูปลายเซ็น</b><br>ไฟล์ PNG หรือ JPG · พื้นหลังขาวหรือโปร่งใส</span></label>`;
  /* ย่อรูปให้ไม่เกิน 600×220 แล้วเก็บเป็น PNG */
  function sigFromFile(f){ return new Promise((ok, no)=>{
    if (!f || !/^image\//.test(f.type)) return no('ไฟล์ต้องเป็นรูปภาพ'); if (f.size > 15e6) return no('ไฟล์ใหญ่เกิน 15 MB');
    const r = new FileReader(); r.onerror = ()=>no('อ่านไฟล์ไม่ได้'); r.onload = ()=>{ const im = new Image(); im.onerror = ()=>no('อ่านรูปไม่ได้');
      im.onload = ()=>{ try { ok(sigClean(im)); } catch(e){ console.error(e); no(e==='empty' ? 'ไม่พบลายเซ็นในรูป ลองถ่ายให้ชัดขึ้น' : 'ประมวลผลรูปไม่ได้'); } }; im.src = r.result; }; r.readAsDataURL(f); }); }
  /* ลบพื้นหลัง/เงา/ลายกระดาษออกจากรูปถ่ายลายเซ็น เหลือแค่หมึก (แบบระบบโรงแป้ง) แล้วตัดขอบ ย่อไม่เกิน 600×220 */
  function sigClean(im){
    const k0 = Math.min(1, 1000/Math.max(im.width, im.height)), W = Math.max(1, Math.round(im.width*k0)), H = Math.max(1, Math.round(im.height*k0));
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.drawImage(im, 0, 0, W, H);
    const d = g.getImageData(0, 0, W, H), p = d.data, N = W*H, L = new Float32Array(N);
    for (let i = 0; i < N; i++) L[i] = 0.299*p[i*4] + 0.587*p[i*4+1] + 0.114*p[i*4+2];
    /* ความสว่างพื้นหลังเฉพาะจุด: ค่าเฉลี่ยกรอบใหญ่ (integral image) กันเงาและแสงไม่เท่ากัน */
    const S = new Float64Array((W+1)*(H+1));
    for (let y = 0; y < H; y++){ let row = 0; for (let x = 0; x < W; x++){ row += L[y*W+x]; S[(y+1)*(W+1)+x+1] = S[y*(W+1)+x+1] + row; } }
    const rad = Math.max(8, Math.round(Math.max(W, H)/25)); let x0 = W, y0 = H, x1 = -1, y1 = -1;
    for (let y = 0; y < H; y++){ const ya = Math.max(0, y-rad), yb = Math.min(H, y+rad+1);
      for (let x = 0; x < W; x++){ const xa = Math.max(0, x-rad), xb = Math.min(W, x+rad+1), n = (yb-ya)*(xb-xa);
        const bg = (S[yb*(W+1)+xb] - S[ya*(W+1)+xb] - S[yb*(W+1)+xa] + S[ya*(W+1)+xa]) / n, i = y*W+x, dk = bg - L[i];
        const a = Math.max(0, Math.min(1, (dk - 12) / 28)), j = i*4;
        if (a > 0){ p[j] = 22; p[j+1] = 28; p[j+2] = 40; p[j+3] = Math.round(a*255); if (a > .5){ if (x<x0) x0 = x; if (x>x1) x1 = x; if (y<y0) y0 = y; if (y>y1) y1 = y; } }
        else p[j+3] = 0; } }
    if (x1 < 0) throw 'empty';
    g.putImageData(d, 0, 0);
    const pad = 6; x0 = Math.max(0, x0-pad); y0 = Math.max(0, y0-pad); x1 = Math.min(W-1, x1+pad); y1 = Math.min(H-1, y1+pad);
    const cw = x1-x0+1, ch = y1-y0+1, k = Math.min(1, 600/cw, 220/ch), o = document.createElement('canvas'); o.width = Math.round(cw*k); o.height = Math.round(ch*k);
    o.getContext('2d').drawImage(c, x0, y0, cw, ch, 0, 0, o.width, o.height); return o.toDataURL('image/png');
  }
  function sigUpPage(){
    openPop(`<div class="hd"><h3>อัปโหลดลายเซ็น</h3><p>เลือกรูปภาพลายเซ็นของคุณ</p><button class="xb" data-hclose aria-label="ปิด">${ico('x')}</button></div>
      <div class="hv-ac">${upBox('hvSigF')}<div class="hv-err" id="hvAErr"></div></div>
      <div class="ft hv-ft2"><button class="btn" data-hvback>ยกเลิก</button><button class="btn hv-ok" data-hvsigsave>บันทึกลายเซ็น</button></div>`);
  }
  /* ตั้งค่าครั้งแรก: บังคับตั้งรหัสผ่าน + ลายเซ็น ก่อนใช้งาน (ปิดไม่ได้) */
  const needSetup = () => acctOn() && store.login && (!ACC().pw || !ACC().sig);
  function setupPage(){
    const a = ACC();
    openPop(`<div class="hd" style="padding-right:26px"><h3>ตั้งค่าบัญชีครั้งแรก</h3><p>ตั้งรหัสผ่านและลายเซ็นก่อนเริ่มใช้งาน รหัสผ่านตั้งได้ครั้งเดียว</p></div>
      <div class="hv-ac"><div class="hv-acf">
        ${a.pw ? `<div class="hv-acc hv-acr"><div class="tx"><h4>รหัสผ่าน <span class="hv-bdg">${svgI(AI.ok, 14)} ตั้งค่าแล้ว</span></h4></div></div>` : `<div class="hv-a1">1 · ตั้งรหัสผ่าน</div>
        <label>รหัสผ่านใหม่ (อย่างน้อย 6 ตัว)<input type="password" id="hvNPw1" autocomplete="new-password"></label>
        <label>ยืนยันรหัสผ่าน<input type="password" id="hvNPw2" autocomplete="new-password"></label>`}
        <div class="hv-a1">${a.pw ? '' : '2 · '}อัปโหลดลายเซ็น</div>${upBox('hvSigF')}
        <div class="hv-err" id="hvAErr"></div></div></div>
      <div class="ft"><button class="btn hv-ok" data-hvsetup>บันทึกและเริ่มใช้งาน</button></div>`);
    pop().querySelector('.box').classList.add('hv-force');
  }
  function checkSetup(){ if (needSetup() && !pop().querySelector('.hv-force')) setupPage(); }
  /* ตัดขอบว่างของภาพลายเซ็น */
  function sigData(c){
    const g = c.getContext('2d'), { width:W, height:H } = c, d = g.getImageData(0, 0, W, H).data; let x0 = W, y0 = H, x1 = 0, y1 = 0;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (d[(y*W+x)*4+3] > 20){ if (x<x0) x0 = x; if (x>x1) x1 = x; if (y<y0) y0 = y; if (y>y1) y1 = y; }
    const p = 8, w = Math.min(W, x1-x0+p*2), h = Math.min(H, y1-y0+p*2), o = document.createElement('canvas'); o.width = w; o.height = h;
    o.getContext('2d').drawImage(c, Math.max(0, x0-p), Math.max(0, y0-p), w, h, 0, 0, w, h); return o.toDataURL('image/png');
  }
  function acctBind(){
    acctCss();
    const b = document.getElementById('meBox');
    if (b){ new MutationObserver(meTweak).observe(b, { childList:true }); meTweak();
      b.addEventListener('click', e=>{
        if (e.target.closest('[data-hvacct]')){ e.stopImmediatePropagation(); document.getElementById('userPop')?.classList.add('hide'); return acctPage(); }
        if (e.target.closest('[data-hvout]')){ e.stopImmediatePropagation(); document.getElementById('userPop')?.classList.add('hide'); store.login = false; save(); closePop(); return showLogin(); }
      }, true); }
    pop().addEventListener('click', e=>{ if (pop().querySelector('.hv-force') && (e.target===pop() || e.target.closest('[data-hclose]'))) e.stopImmediatePropagation(); }, true);
    pop().addEventListener('change', async e=>{ const f = e.target; if (f.id!=='hvSigF') return; const x = document.getElementById('hvAErr'); if (x) x.textContent = '';
      try { f._sig = await sigFromFile(f.files[0]); document.getElementById('hvSigFPv').innerHTML = `<img src="${f._sig}" alt="ลายเซ็น"><br>แตะเพื่อเปลี่ยนรูป`; }
      catch(m){ f._sig = null; if (x) x.textContent = m; } });
    setInterval(checkSetup, 800); checkSetup();
    pop().addEventListener('click', async e=>{
      const t = e.target, err = m => { const x = document.getElementById('hvAErr'); if (x) x.textContent = m; };
      if (t.closest('[data-hvback]')) return acctPage();
      if (t.closest('[data-hvsig]')) return sigAuthPage();
      if (t.closest('[data-hvauth]')){ const A = ACC(), pw = document.getElementById('hvAPw').value, pn = document.getElementById('hvAPin').value;
        if (!(await pwOk(pw))) return err('รหัสผ่านไม่ถูกต้อง'); if (!(await pinOk(pn))) return err('PIN ไม่ถูกต้อง');
        return sigUpPage(); }
      if (t.closest('[data-hvsigsave]')){ const f = document.getElementById('hvSigF'); if (!f._sig) return err('ยังไม่ได้เลือกรูปลายเซ็น');
        const A = ACC(); A.sig = f._sig; A.sigAt = stamp(); save(); toast('บันทึกลายเซ็นแล้ว'); return acctPage(); }
      if (t.closest('[data-hvsetup]')){ const A = ACC(), f = document.getElementById('hvSigF');
        if (!A.pw){ const p1 = document.getElementById('hvNPw1').value, p2 = document.getElementById('hvNPw2').value;
          if (p1.length < 6) return err('รหัสผ่านต้องมีอย่างน้อย 6 ตัว'); if (p1 !== p2) return err('รหัสผ่านทั้งสองช่องไม่ตรงกัน'); }
        if (!f._sig) return err('ยังไม่ได้อัปโหลดลายเซ็น');
        if (!A.pw){ A.pw = await hsh(document.getElementById('hvNPw1').value); A.pwAt = stamp(); }
        A.sig = f._sig; A.sigAt = stamp(); save(); closePop(); toast('ตั้งค่าบัญชีเรียบร้อย'); return; }
    });
  }

  /* 23/12: เอาปุ่มย่อ/ขยายเมนู (sideMini · hv-stog · hv-mini) ออก · ใช้แถบเมนูของไฟล์หลัก: ย่อเป็นไอคอน ชี้เมาส์แล้วกางเอง เหมือนพนักงาน/ออฟฟิศ */

  /* เปลี่ยนคำในหน้าจอที่มาจากไฟล์หลัก: "หัวหน้ากะ" → "หัวหน้างาน" (ข้อความ + title/placeholder) */
  function renameShTitle(){
    const OLD = 'หัว'+'หน้ากะ', NEW = 'หัวหน้างาน', AT = ['title','placeholder','aria-label'];
    const fix = root => { if (!root) return;
      if (root.nodeType===3){ if (root.nodeValue.includes(OLD)) root.nodeValue = root.nodeValue.split(OLD).join(NEW); return; }
      if (root.nodeType!==1 || root.tagName==='SCRIPT' || root.tagName==='STYLE') return;
      AT.forEach(k=>{ const v = root.getAttribute && root.getAttribute(k); if (v && v.includes(OLD)) root.setAttribute(k, v.split(OLD).join(NEW)); });
      const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let t; while ((t = w.nextNode())) if (t.nodeValue.includes(OLD)) t.nodeValue = t.nodeValue.split(OLD).join(NEW);
      root.querySelectorAll && root.querySelectorAll('[title],[placeholder],[aria-label]').forEach(el=>AT.forEach(k=>{ const v = el.getAttribute(k); if (v && v.includes(OLD)) el.setAttribute(k, v.split(OLD).join(NEW)); })); };
    fix(document.body);
    new MutationObserver(ms=>ms.forEach(m=>{ if (m.type==='characterData') fix(m.target); else m.addedNodes.forEach(fix); })).observe(document.body, { childList:true, subtree:true, characterData:true });
  }

  function init(){

    try { renameShTitle(); } catch(e){ console.error('head.js side', e); }
    try { setupRoles(); } catch(e){ console.error('head.js roles', e); }
    try { seed(); } catch(e){ console.error('head.js seed', e); }
    try { handHooks(); } catch(e){ console.error('head.js hand', e); }
    try { v72Init(); } catch(e){ console.error('head.js v72', e); }
    /* คำอธิบายเมื่อชี้/แตะบนแดชบอร์ด */
    const tipEl = () => document.getElementById('hvTip') || document.body.appendChild(Object.assign(document.createElement('div'), { id:'hvTip' }));
    const showTip = (t, x, y) => { const el = tipEl(); if (!t){ el.classList.remove('on'); return; } el.textContent = t.getAttribute('data-tip'); el.classList.add('on');
      const w = el.offsetWidth, h = el.offsetHeight; el.style.left = Math.min(innerWidth - w - 8, x + 14) + 'px'; el.style.top = (y + h + 22 > innerHeight ? y - h - 12 : y + 16) + 'px'; };
    document.addEventListener('mousemove', e=>{ const t = e.target.closest ? e.target.closest('.hv-vis [data-tip]') : null; showTip(t, e.clientX, e.clientY); }, { passive:true });
    document.addEventListener('scroll', ()=>showTip(null), { passive:true, capture:true });
    document.addEventListener('click', e=>{ const t = e.target.closest ? e.target.closest('.hv-vis [data-tip]') : null; if (!t) return;
      t.classList.add('hv-tap'); setTimeout(()=>t.classList.remove('hv-tap'), 160); showTip(t, e.clientX, e.clientY); });
    const sv = document.getElementById('v-sum');
    if (sv){ new MutationObserver(sumApply).observe(sv, { childList:true });
      sv.addEventListener('click', e=>{ if (e.target.closest('[data-hdpdf]')) return dashPdf();
        const b = e.target.closest('[data-hbt]'); if (b){ bizTab = b.dataset.hbt; const d = sv.querySelector('#hvTanks'); if (d){ const h = d.querySelector('h3').outerHTML; d.innerHTML = h + tankGrid(); } } }); }
    const sf = document.getElementById('setForm');
    if (sf){ new MutationObserver(setApply).observe(sf, { childList:true });
      sf.addEventListener('click', e=>{ const b = e.target.closest('[data-hord]'); if (!b) return; const [i, d] = b.dataset.hord.split('|').map(Number);
        const j = i + d; if (j<0 || j>=FORM.length) return; [FORM[i], FORM[j]] = [FORM[j], FORM[i]]; store.hvFormOrder = FORM.map(x=>x.no); save();
        sf.querySelector('.hv-ord')?.remove(); setApply(); toast('ย้ายลำดับหมวดแล้ว'); }); }
    css();
    ['review','sign'].forEach(bindView);
    bindPop();
    try { acctBind(); } catch(e){ console.error('head.js acct', e); }
    document.getElementById('v-home').addEventListener('click', e=>{
      const g = e.target.closest('[data-hgoto]'); if (!g) return;
      const [v, d] = g.dataset.hgoto.split('|'); st[v].open = d || null; setView(v);
    });
    const bv = document.getElementById('v-biz');
    if (bv){ new MutationObserver(headBizApply).observe(bv, { childList:true });
      bv.addEventListener('click', e=>{ const b = e.target.closest('[data-hbt]'); if (b && isHead()){ bizTab = b.dataset.hbt; bv.innerHTML = headBiz(); } }); }
    const dv = document.getElementById('v-dash');
    if (dv) new MutationObserver(stripDash).observe(dv, { childList:true, subtree:true });
    badge(); setInterval(badge, 5000);
  }

  const I = {
    pen:'<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13 7l4 4"/>',
    review:'<path d="M9 11l3 3 8-8"/><path d="M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9"/>',
    sign:'<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V3h6v1M9 12l2 2 4-4"/>',
    hist:'<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5M12 7v5l3 2"/>',
  };
  window.HEAD_EXT = {
    init,
    views: [
      { id:'review', label:'งานรอตรวจ / รอส่ง', roles:['sh'], icon:I.review, render:render('review') },
      { id:'sign',   label:'งานรอตรวจ',    roles:['hd'], icon:I.sign,   render:render('sign') },
    ],
    home,
  };
})();
