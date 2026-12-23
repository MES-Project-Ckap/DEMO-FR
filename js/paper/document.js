/* =====================================================================
   เอกสารการผลิต + ส่งออก PDF
   ===================================================================== */
const TH_MON = ['มกราคม','กุมภาพันธ์','มีนาคม','เมษายน','พฤษภาคม','มิถุนายน','กรกฎาคม','สิงหาคม','กันยายน','ตุลาคม','พฤศจิกายน','ธันวาคม'];
const TH_MON_S = ['ม.ค.','ก.พ.','มี.ค.','เม.ย.','พ.ค.','มิ.ย.','ก.ค.','ส.ค.','ก.ย.','ต.ค.','พ.ย.','ธ.ค.'];
let docMode = 'day', docPick = '', docQ = '';
const monLabel = ym => `${TH_MON[Number(ym.slice(5,7))-1]} ${ym.slice(0,4)}`;
function renderDocs(){
  $('#docList').classList.remove('hide'); $('#docDetail').classList.add('hide');
  const dates = docDates();
  /* ตัวเลือกช่วงเวลาตามโหมด */
  const keyOf = d => docMode==='day' ? d : docMode==='month' ? d.slice(0,7) : d.slice(0,4);
  const keys = [...new Set(dates.map(keyOf))];
  if (docPick && !keys.includes(docPick)) docPick = '';
  const allLbl = { day:'ทุกวัน', month:'ทุกเดือน', year:'ทุกปี' }[docMode];
  const lbl = k => docMode==='day' ? fmtDate(k) : docMode==='month' ? monLabel(k) : 'ปี '+k;
  $('#docPick').innerHTML = `<option value="">${allLbl}</option>` + keys.map(k=>`<option value="${k}" ${k===docPick?'selected':''}>${lbl(k)}</option>`).join('');
  $('#docMode').querySelectorAll('button').forEach(b=>b.classList.toggle('on', b.dataset.dm===docMode));
  /* กรอง */
  const q = docQ.trim().toLowerCase();
  const info = dates.map(dt=>{ const s = summarize(dt), i = hourIndexNow(dt), open = i < 24 && i >= 0; return { dt, s, open }; });
  const list = info.filter(({dt,s,open})=>{
    if (docPick && keyOf(dt)!==docPick) return false;
    if (!q) return true;
    const hay = [dt, fmtDate(dt), monLabel(dt.slice(0,7)), docCode(), 'WIP1', open?'กำลังบันทึก':'ปิดวันแล้ว', s.warnHours?'เกินเกณฑ์':''].join(' ').toLowerCase();
    return hay.includes(q);
  });
  /* สรุปด้านบน */
  const tot = list.reduce((a,x)=>(a.h+=x.s.filled, a.w+=x.s.warnHours, a.o+=x.open?1:0, a), { h:0, w:0, o:0 });
  $('#docSum').innerHTML = `<div><small>เอกสาร</small><b>${list.length}</b> ฉบับ</div><div><small>ชั่วโมงที่บันทึก</small><b>${tot.h}</b> ชม.</div><div class="${tot.w?'bad':''}"><small>ชั่วโมงที่เกินเกณฑ์</small><b>${tot.w}</b> ชม.</div><div><small>กำลังบันทึก</small><b>${tot.o}</b> ฉบับ</div>`;
  if (!list.length){ $('#docGroups').innerHTML = `<div class="dempty">${dates.length?'ไม่พบเอกสารที่ตรงกับการค้นหา':'ยังไม่มีเอกสาร'}</div>`; return; }
  /* จัดกลุ่ม: รายวัน/รายเดือน → ตามเดือน · รายปี → ตามปี */
  const gk = d => docMode==='year' ? d.slice(0,4) : d.slice(0,7);
  const groups = [];
  for (const x of list){ const k = gk(x.dt); let g = groups.find(g=>g.k===k); if (!g) groups.push(g = { k, items:[] }); g.items.push(x); }
  $('#docGroups').innerHTML = `<div class="card tbwrap"><table class="tb dtb"><thead><tr><th>วันผลิต</th><th>รหัสเอกสาร</th><th>บันทึกแล้ว</th><th class="num">ชม. เกินเกณฑ์</th><th>บันทึกล่าสุด</th><th>สถานะ</th><th></th></tr></thead><tbody>` +
    groups.map(g=>`<tr class="gh"><td colspan="7">${docMode==='year'?'ปี '+g.k:monLabel(g.k)}<span>${g.items.length} ฉบับ</span></td></tr>` + g.items.map(({dt,s,open})=>`<tr>
      <td class="mono"><b>${fmtDate(dt)}</b></td>
      <td class="mono">${esc(docCode())}</td>
      <td><div class="dprog"><b class="mono">${s.filled}/24</b><div class="bar"><i style="width:${s.filled/24*100}%"></i></div></div></td>
      <td class="num mono ${s.warnHours?'bad':''}">${s.warnHours}</td>
      <td class="mono">${s.last?fmtDate(s.last.slice(0,10))+' '+s.last.slice(11,16):'–'}</td>
      <td>${open?'<span class="chip warn">กำลังบันทึก</span>':'<span class="chip lock">ปิดวันแล้ว</span>'}</td>
      <td><div class="dact"><button class="btn" data-view="${dt}">ดูเอกสาร</button><button class="btn primary" data-pdf="${dt}">PDF</button><button class="btn" data-xlsx="${dt}">Excel</button></div></td>
    </tr>`).join('')).join('') + `</tbody></table></div>`;
}
const GNAME = ['','เวลา','T103','ระดับการใช้เอนไซม์','T104','Recirculation','ลงชื่อ'];
function limitsOf(){ const st = S(); return { ds245:`Min ${st.ds245Min}`, phsv:`${st.phsvMin}–${st.phsvMax}`, phsp:st.phspStd, phqc:`${st.phqcMin}–${st.phqcMax}`, diff:`±${st.diffMax}`, ds104:`GLS ${st.glsMin}–${st.glsMax} / อื่นๆ ${st.othMin}–${st.othMax}` }; }
function paperTable(date, cls, opt={}){
  _date = date; const d = getDoc(date), lim = limitsOf();
  const gc = g => FIELDS.filter(f=>f.g===g).length;
  const gs = f => FIELDS.find(x=>x.g===f.g)===f && f.g>1 ? 'gstart' : '';
  const stk = f => f.k==='calDate' ? 'stk' : f.k==='time' ? 'stk2' : '';
  const ci = opt.curHour ? HOURS.indexOf(opt.curHour) : 99;
  let h = `<table class="${cls}"><thead><tr>${[1,2,3,4,5,6].map(g=>`<th class="g${g} ${g===1?'stk':''}" colspan="${gc(g)}">${GNAME[g]}</th>`).join('')}</tr><tr>${FIELDS.map(f=>`<th class="${gs(f)} ${stk(f)}">${esc(f.short)}</th>`).join('')}</tr></thead><tbody>`;
  h += `<tr class="limits">${FIELDS.map(f=>`<td class="${gs(f)} ${stk(f)}">${f.k==='calDate'?'Max/Min':esc(lim[f.k]||'')}</td>`).join('')}</tr>`;
  HOURS.forEach((hr,i)=>{
    const r = d.rows[hr] || {}, any = hasData(r);
    const rc = i===ci ? 'cur'+(opt.fresh===hr?' fresh':'') : i>ci ? 'future' : (!any && opt.curHour ? 'miss' : '');
    h += `<tr class="${rc}" data-h="${hr}">${FIELDS.map(f=>{ _date = date; let v = (any || f.g===1&&f.calc) ? show(f,r,hr) : ''; const w = any ? warnOf(f,r,hr) : '';
      if (f.disp && v!=='') v = fmtDisp(v, f.disp);
      if (f.k==='time' && rc==='miss') v = hr+' ✕';
      return `<td class="${f.calc?'calc':''} ${w?'bad':''} ${gs(f)} ${stk(f)}" ${w?`title="${esc(w)}"`:''}>${esc(v)}</td>`; }).join('')}</tr>`;
  });
  return h + '</tbody></table>';
}

/* =====================================================================
   เอกสารแบบใบ Excel (ชีต WIP1): หัวตาราง สีช่อง และรูปแบบตัวเลขตามไฟล์ต้นฉบับ
   ===================================================================== */
/* โลโก้บริษัทจากใบ WIP1 (รูปที่ฝังในช่อง A1:A2 ของไฟล์ Excel) */
const XL_LOGO = 'data:image/bmp;base64,Qk1GIAAAAAAAADYAAAAoAAAAMAAAADkAAAABABgAAAAAABAgAAB0EgAAdBIAAAAAAAAAAAAA////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////AP8AAP8AAP8AAP8AAP8AAP8A////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////AP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8A////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////AP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8A////////////////////////////////////////////////////////////////////////////////////////////////////////////////////AP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8A////AP8A////AP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8A////////////////////////////////////////////////////////////////////////////////////////////////////AP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8A////AP8A////AP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8A////////////////////////////////////////////////////////////////////////////////////////AP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8A////////AP8A////////AP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8A////////////////////////////////////////////////////////////////////////////AP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8A////////AP8A////////AP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8A////////////////////////////////////////////////////////////////AP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8A////////////AP8A////////////AP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8A////////////////////////////////////////////////////////AP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8A////////////////AP8A////////////////AP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8A////////////////////////////////////////////////////AP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8A////////////////////AP8A////////////////////AP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8A////////////////////////////////////////////AP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8A////////AP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8A////////AP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8A////////////////////////////////////AP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8A////AP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8A////AP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8A////////////////////////////////////AP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8A////AP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8A////AP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8A////////////////////////////AP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8A////AP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8A////AP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8A////////////////////////////AP8AAP8AAP8AAP8AAP8A////////AP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8A////////AP8AAP8AAP8AAP8AAP8AAP8A////////////////////////////AP8AAP8A////////////////AP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8A////////////////AP8AAP8AAP8AAP8A////////////////////////////////////////////AP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8A////////////////////////////////////////////////////////////////////AP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8A////////////////////////////////////////////////////////////////AP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8A////////////////////////////////////////////////////////AP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8A////////////////////////////////////////////////AP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8A////////////////////AP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8A////////////////////////////////////////////////AP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8A////////////////////////////////////////AP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8A////////////////////////////////////////////////AP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8A////////////////////////////////////////////////////AP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8A////////////////////////////////////////////////////////AP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8A////////////////////////////////////////////////////////////AP8AAP8AAP8AAP8AAP8AAP8A////////////////////////////////////////////////////////////AP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8A////////////////////////////////////////////////////////////////////AP8AAP8AAP8A////////////////////////////////////////////////////////////////AP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8A////////////////////////////////////////////////////////////////////////AP8AAP8A////////////////////////////////////////////////////////////////////AP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8A////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////AP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8A////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////AP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8A////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////AP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8A////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////AP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8A////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////AP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8A////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////AP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8A////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////AP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8A////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////AP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8A////////////////////////////////////////////////////////////////////////AP8AAP8A////////////////////////////////////////////////////////////////////AP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8A////////////////////////////////////////////////////////////////////AP8AAP8AAP8AAP8A////////////////////////////////////////////////////////////////AP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8A////////////////////////////////////////////////////////////////AP8AAP8AAP8AAP8AAP8AAP8A////////////////////////////////////////////////////////////AP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8A////////////////////////////////////////////////////////AP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8A////////////////////////////////////////////////////////AP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8A////////////////////////////////////////////AP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8A////////////////////////////////////////////////////AP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8A////////////////////////////AP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8A////////////////////////////////////////////////AP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8A////////////////////////////////////////////////////AP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8A////////////////////////////////////////////////////////////AP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8A////////////////////////////////////////////////////////////////AP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8A////////////////////////////////////////////////////////////////////////AP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8A////////////////////////////////////////////////////////////////////////////////AP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8A////////////////////////////////////////////////////////////////////////////////////////AP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8A////////////////////////////////////////////////////////////////////////////////////////////////////////AP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8A////////////////////////////////////////////////////////////////////////////////////////////////////////////////AP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8A////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////AP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8AAP8A////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////';
const XL_COLS = 'A B C D E F G H I J K L M N O P Q R S T U V W X Y Z AA AB AC AD AE AF AG AH AI AJ AK AL AM AN AO AP AQ AR AS AT AU'.split(' ');
const XL_W = [13.44,6.33,13,13,12.11,13.44,9.44,13,6.33,7.89,7.22,7.33,5.89,13,7.33,5.89,6,6.66,7,8.89,12.11,5.89,7,9.11,13,6.44,6.89,5.11,7.44,7.89,8.66,11,5.33,9.55,13,7.66,7.33,13.89,14.11,7,7.66,4.66,12.11,7.11,13,22,26];   /* Remark กว้างขึ้นให้อ่านเหตุผลได้ */
const Y1='#FFF2CC', Y2='#FFFFCC', GQ='#66FF33', GR='#D9D9D9';
/* สีพื้นช่องข้อมูล (แถว 8 เป็นต้นไป) ตามคอลัมน์ */
const XL_FILL = { C:Y1,D:Y1,E:Y2,F:Y1,G:Y1,H:Y1,J:Y1,M:Y1,N:Y1,O:Y1,R:GQ,T:Y1,U:Y2,W:Y1,X:Y1,Y:Y1,AC:Y1,AD:Y1,AE:Y1,AF:Y1,AH:Y2,AI:Y1,AO:Y2,AP:Y2,AR:Y2,AS:Y2,AT:Y2 };
/* รูปแบบตัวเลข: [ทศนิยม, คั่นหลักพัน, แบบบัญชี (0 แสดง - และค่าลบในวงเล็บ)] */
const XL_FMT = { F:[1,1,1],G:[3,1,1],H:[3,1,1],I:[1,1,0],J:[2,1,1],K:[5,1,1],L:[3,0,0],M:[1,1,1],N:[1,1,1],O:[1,1,1],R:[1,1,0],S:[1,0,0],T:[1,1,1],V:[1,1,1],W:[2,1,1],X:[1,1,1],Y:[1,1,1],Z:[3,0,0],AA:[1,0,0],AC:[3,1,1],AD:[3,1,1],AE:[1,1,1],AF:[1,1,1],AG:[2,0,0],AI:[2,0,0],AJ:[5,0,0],AK:[3,0,0] };
function xlNum(v, [dp, comma, acct]){
  const n = typeof v==='number' ? v : num(v); if (n==null || !isFinite(n)) return String(v ?? '');
  if (acct && Math.abs(n) < 0.5*Math.pow(10,-dp)) return '-';
  const t = Math.abs(n).toLocaleString('en-US', { minimumFractionDigits:dp, maximumFractionDigits:dp, useGrouping:!!comma });
  return n < 0 ? (acct ? `(${t})` : '-'+t) : t;
}
/* แบบ General ของ Excel ในช่องแคบ: ตัดทศนิยมให้พอดีความกว้างช่อง */
function xlGeneral(n, chars){ if (typeof n!=='number' || !isFinite(n)) return String(n ?? ''); for (let dp=9; dp>=0; dp--){ const t = String(Number(n.toFixed(dp))); if (t.length<=chars) return t; } return String(Math.round(n)); }
const xlDate = d => { const [y,m,dd] = d.split('-'); return `${m}-${dd}-${y.slice(2)}`; };
function xlCell(f, col, r, h){
  _date = _date; _h = h;
  let v = f.calc ? f.calc(r,h) : r[f.k];
  if (f.k==='calDate') return xlDate(calDate(_date,h));
  if (f.k==='time') return h;
  if (v==null || v==='') return '';
  if (col==='AB') return xlGeneral(v, 5);
  if (col==='AQ') return xlGeneral(v, 10);
  if (XL_FMT[col] && num(v)!=null) return xlNum(v, XL_FMT[col]);
  return String(v);
}
/* ===== ฟอร์มที่ออฟฟิศแก้ได้ (จัดการฟอร์มเอกสาร › แก้ไข): แก้ข้อความหัวตาราง · เพิ่มคอลัมน์ (ขวาสุด) · เพิ่มแถว (ท้ายตาราง)
   เก็บใน store.adm.forms[wip1].layout = { hdr:{'แถว:ช่อง':ข้อความ}, cols:[{name}], rows:[{label}] } · ใช้กับเอกสารที่แสดง/พิมพ์/PDF (Excel และหน้า QC ใช้ฟอร์มเดิม) */
const formLayout = () => { const f = ((store.adm && store.adm.forms) || []).find(x=>x.id==='wip1'), L = f && f.layout || null;
  if (L && L.cols) L.cols.forEach((c, i)=>{ if (!c.k) c.k = 'c'+i; });   /* รหัสคอลัมน์ที่เพิ่มเอง (คงที่ ลบคอลัมน์อื่นแล้วค่าไม่สลับช่อง) · ค่าเก็บที่ rows[h]['x_'+k] */
  return L; };
const FL_COLW = 110;
const flAllCols = L => [...FIELDS.map((f, i)=>String(i)), ...(L.cols || []).map((c, i)=>'n'+i)];
const flColOrder = L => ['0', '1', ...flOrder(L.colOrder, flAllCols(L)).filter(k=>k!=='0' && k!=='1')];   /* วันที่/Time อยู่ซ้ายสุดเสมอ */
const flAllRows = L => ['mm5', 'mm6', ...HOURS, ...(L.rows || []).map((r, i)=>'r'+i)];
function flDropCols(rows, hidden){   /* ตัดคอลัมน์ (ตำแหน่งเดิม) ออกจากแถวที่มี colspan/rowspan */
  if (!hidden.size) return; const occ = [], plan = [];
  rows.forEach((r, ri)=>{ occ[ri] = occ[ri] || []; let c = 0;
    [...r.cells].forEach(cell=>{ while (occ[ri][c]) c++; const cs = cell.colSpan, rs = cell.rowSpan;
      for (let y = 0; y < rs; y++){ occ[ri+y] = occ[ri+y] || []; for (let x = 0; x < cs; x++) occ[ri+y][c+x] = 1; }
      let k = 0; for (let x = 0; x < cs; x++) if (hidden.has(c+x)) k++; if (k) plan.push([cell, k]); c += cs; }); });
  plan.forEach(([cell, k])=>{ if (k >= cell.colSpan) cell.remove(); else cell.colSpan -= k; });
}
const flOrder = (saved, all) => { const a = (saved || []).map(String).filter((k, i, x)=>all.includes(k) && x.indexOf(k)===i); return [...a, ...all.filter(k=>!a.includes(k))]; };   /* ลำดับที่บันทึกไว้ + ตัวที่ยังไม่มีในลำดับต่อท้าย */
function flGrid(rows){   /* ตาราง [แถว][คอลัมน์] → ช่องที่ครอบตำแหน่งนั้น (คิด colspan/rowspan) */
  const g = rows.map(()=>[]); rows.forEach((r, ri)=>{ let c = 0; [...r.cells].forEach(x=>{ while (g[ri][c]) c++; for (let y = 0; y < x.rowSpan && ri+y < rows.length; y++) for (let q = 0; q < x.colSpan; q++) g[ri+y][c+q] = x; c += x.colSpan; }); }); return g;
}
function flEmit(G, trs, seen){   /* วาดแถวใหม่จากตาราง: ช่องเดิมที่ติดกันรวมเป็นช่องเดียว ช่องที่ถูกแยกออกจากกันทำสำเนา */
  const used = G.map(()=>[]), out = G.map(()=>[]);
  G.forEach((row, r)=>row.forEach((x, c)=>{ if (used[r][c]) return; let w = 1, h = 1; while (c+w < row.length && row[c+w]===x && !used[r][c+w]) w++;
    while (r+h < G.length && Array.from({ length:w }, (_, q)=>G[r+h][c+q]===x && !used[r+h][c+q]).every(Boolean)) h++;
    for (let y = 0; y < h; y++) for (let q = 0; q < w; q++) used[r+y][c+q] = 1;
    const el = seen.has(x) ? x.cloneNode(true) : x; seen.add(x); out[r].push([el, w, h]); }));
  out.forEach((cells, r)=>{ cells.forEach(([el, w, h])=>{ el.colSpan = w; el.rowSpan = h; }); trs[r].replaceChildren(...cells.map(c=>c[0])); });
}
function flMoveCols(t, from, to){   /* ย้ายคอลัมน์ · คอลัมน์เดี่ยวที่ไปแทรกกลางกลุ่ม จะเข้าไปอยู่ใต้หัวกลุ่มนั้น */
  const p = to.map(k=>from.indexOf(k)), th = t.tHead, hr = [...th.rows].slice(2, 5), mm = [...th.rows].slice(5), cg = t.querySelector('colgroup');
  const G = flGrid(hr).map(r=>p.map(i=>r[i]));
  for (let r = 0; r < 2; r++) for (const S of new Set(G[r])){
    const at = G[r].map((x, i)=>x===S ? i : -1).filter(i=>i >= 0);
    for (let a = 1; a < at.length; a++){ const x = at[a-1], y = at[a]; if (y - x < 2) continue; const inn = G[r].slice(x+1, y);
      const ok = [...new Set(inn)].every(T=>{ const all = G[r].filter(z=>z===T).length; return all===1 || all > inn.filter(z=>z===T).length; });
      if (ok) for (let c = x+1; c < y; c++) if (!r || G[0][c]===G[0][x]) G[r][c] = S; } }
  flEmit(G, hr, new Set()); if (mm.length) flEmit(flGrid(mm).map(r=>p.map(i=>r[i])), mm, new Set());
  if (cg){ const c = [...cg.children]; cg.replaceChildren(...p.map(i=>c[i]).filter(Boolean)); }
  [...t.tBodies[0].rows].forEach(r=>{ const m = {}; [...r.cells].forEach(c=>{ m[c.dataset.ci] = c; }); r.replaceChildren(...to.map(k=>m[k]).filter(Boolean)); });
}
const flRowKey = r => r.dataset.mm || r.dataset.h || 'r'+r.dataset.fri;
function flMoveRows(t, order){   /* ย้ายแถว · Max/Min ที่ไม่ได้อยู่บนสุดจะย้ายลงไปอยู่รวมกับแถวข้อมูล */
  const th = t.tHead, tb = t.tBodies[0], mm = [...th.rows].filter(r=>r.dataset.mm), all = [...mm, ...tb.rows], cur = all.map(flRowKey), to = flOrder(order, cur);
  if (cur.join()===to.join()) return; const by = {}; all.forEach(r=>{ by[flRowKey(r)] = r; });
  const isM = k => k.startsWith('mm'), g = {}; flGrid(mm).forEach((r, i)=>{ g[flRowKey(mm[i])] = r; });
  const seen = new Set(); for (let i = 0; i < to.length; i++){ if (!isM(to[i])) continue; const run = []; while (i < to.length && isM(to[i])) run.push(to[i++]); flEmit(run.map(k=>g[k]), run.map(k=>by[k]), seen); }
  const top = to.slice(0, mm.length).every(isM);
  if (top) to.slice(0, mm.length).forEach(k=>th.appendChild(by[k]));
  tb.append(...to.slice(top ? mm.length : 0).map(k=>by[k]));
}
function flDropMm(th, drop){   /* ลบแถว Max/Min (สองแถวนี้มีช่องที่คร่อมกันด้วย rowspan) */
  const a = th.rows[5], b = th.rows[6]; if (!a || !b || !drop.size) return;
  if (drop.has('mm5') && drop.has('mm6')){ b.remove(); a.remove(); return; }
  const span = [], occ = []; let c = 0;
  [...a.cells].forEach(x=>{ if (x.rowSpan > 1){ span.push([x, c]); for (let k = 0; k < x.colSpan; k++) occ[c+k] = 1; } c += x.colSpan; });
  if (drop.has('mm6')){ span.forEach(([x])=>{ x.rowSpan = 1; }); b.remove(); return; }
  const at = []; c = 0; [...b.cells].forEach(x=>{ while (occ[c]) c++; at.push([x, c]); c += x.colSpan; });
  span.forEach(([x, pos])=>{ x.rowSpan = 1; const nx = at.find(([, q])=>q > pos); b.insertBefore(x, nx ? nx[0] : null); }); a.remove();
}
function flColor(c, v){   /* สีตัวหนังสือที่ออฟฟิศเลือก: แสดงทุกหน้า รวมใบขาว/พิมพ์ (ชนะกฎตัวดำของใบขาว) */
  if (!/^#[0-9a-f]{6}$/i.test(v || '')) return; [c, ...c.querySelectorAll('*')].forEach(e=>e.style.setProperty('color', v, 'important'));
}
function flSetText(c, v){   /* ใส่ข้อความใหม่โดยคงการขึ้นบรรทัดและสีตัวหนังสือเดิมของช่อง */
  const sp = c.children.length===1 && c.firstElementChild.matches('.xr,.xg') && c.textContent===c.firstElementChild.textContent ? c.firstElementChild : c;
  sp.innerHTML = esc(v).replace(/\n/g, '<br>');
}
/* ช่อง Max/Min ที่เป็นเกณฑ์จริงของระบบ: ตำแหน่งช่อง → ค่าใน store.settings (แก้ในกระดาษ = เกณฑ์ที่ใช้ตรวจเปลี่ยนตาม) */
const FL_LIM = { '5:3':['phsvMax'], '5:4':['phspStd'], '5:7':['phqcMax'], '5:9':['diffMax'], '5:11':['glsMin','glsMax','othMin','othMax'], '6:3':['ds245Min'], '6:5':['phsvMin'], '6:8':['phqcMin'] };
const FL_LIMNM = { phsvMax:'pHSV Max', phsvMin:'pHSV Min', phspStd:'pHsp', phqcMax:'pHQC Max', phqcMin:'pHQC Min', diffMax:'Diff', ds245Min:'%DS T245 Min', glsMin:'%DS GLS ต่ำสุด', glsMax:'%DS GLS สูงสุด', othMin:'%DS อื่นๆ ต่ำสุด', othMax:'%DS อื่นๆ สูงสุด' };
const flPct = v => num(v)==null ? '' : +(num(v)*100).toFixed(4)+'%';
const flLimTxt = (k, st) => k==='5:9' ? flPct(st.diffMax) : k==='5:11' ? `GLS ${st.glsMin} – ${st.glsMax}\nอื่นๆ ${st.othMin}-${st.othMax}` : String(st[FL_LIM[k][0]] ?? '');
function applyFormLayout(t, L, edit, date){
  if (!t || !L) return t; const th = t.tHead, tb = t.tBodies[0]; if (!th || !tb) return t;
  const ed = (el, k, v) => { if (!edit) return; el.contentEditable = 'true'; el.spellcheck = false; el.classList.add('fe'); el.dataset[k] = v; };
  const put = (c, k) => { if (L.hdr && L.hdr[k]!=null) flSetText(c, L.hdr[k]); if (L.clr) flColor(c, L.clr[k]); ed(c, 'fk', k); };   /* แก้ได้ทุกช่องของกระดาษ ยกเว้นโลโก้ และช่องที่ระบบเติมเอง (วันผลิต · วันที่ · ค่าที่บันทึก) */
  [...th.rows].forEach((r, ri)=>[...r.cells].forEach((c, ci)=>{ if (c.matches('.xlogo,.sd')) return; put(c, ri+':'+ci); }));
  [...tb.rows].forEach(r=>{ if (r.dataset.h && r.cells[1]) put(r.cells[1], 'h:'+r.dataset.h); });   /* ช่องเวลา: เปลี่ยนเฉพาะข้อความที่แสดง ชั่วโมงของข้อมูลคงเดิม */
  const N0 = tb.rows[0] ? tb.rows[0].cells.length : 0;   /* จำนวนคอลัมน์เดิม (แถวข้อมูลไม่มี colspan) */
  [...tb.rows].forEach(r=>[...r.cells].forEach((c, i)=>{ c.dataset.ci = i; }));
  const cols = L.cols || [], nc = cols.length, cg = t.querySelector('colgroup');
  t.classList.add('fl'); if (cg) ['recorder','reviewer'].forEach(k=>{ const c = cg.children[FIELDS.findIndex(f=>f.k===k)]; if (c) c.classList.add('cx'); });   /* คอลัมน์ลายเซ็นที่ head.js ซ่อนบนหน้าจอ: จำที่ตัวคอลัมน์ ไม่ใช่ลำดับ */
  if (nc){
    if (th.rows[0] && th.rows[0].cells[2]) th.rows[0].cells[2].colSpan += nc;
    if (th.rows[1] && th.rows[1].cells[3]) th.rows[1].cells[3].colSpan += nc;
    cols.forEach((col, i)=>{
      const h = document.createElement('th'); h.rowSpan = 3; h.className = 'fnew'; h.textContent = xName(col); flColor(h, col.clr); ed(h, 'fc', i); if (th.rows[2]) th.rows[2].appendChild(h);
      [5, 6].forEach(ri=>{ if (th.rows[ri]) th.rows[ri].appendChild(document.createElement('td')); });
      const R = date ? ((store.docs[date] || {}).rows || {}) : {};   /* ค่าที่พนักงานกรอกในคอลัมน์ที่เพิ่ม */
      [...tb.rows].forEach(r=>{ const d = document.createElement('td'); d.dataset.ci = 'n'+i; const v = r.dataset.h && col.k && R[r.dataset.h] ? R[r.dataset.h]['x_'+col.k] : null; if (v!=null && v!=='') d.textContent = v; r.appendChild(d); });
      if (cg){ const c = document.createElement('col'); c.style.width = FL_COLW+'px'; cg.appendChild(c); }
    });
    const w = parseFloat(t.style.getPropertyValue('--xlw')) || 0; if (w) t.style.setProperty('--xlw', (w + nc*FL_COLW)+'px');
  }
  (L.rows || []).forEach((row, i)=>{ const tr = document.createElement('tr'); tr.className = 'fnewr'; tr.dataset.fri = i;
    const lab = document.createElement('td'); lab.className = 'sa'; lab.dataset.ci = '0'; flSetText(lab, row.label ?? ''); flColor(lab, row.clr); ed(lab, 'fr', i);   /* ชื่อแถวอยู่คอลัมน์แรก · ช่อง Time แยกเหมือนแถวชั่วโมง */
    const tm = document.createElement('td'); tm.className = 'sb'; tm.dataset.ci = '1'; flSetText(tm, row.time || ''); flColor(tm, row.tclr); ed(tm, 'fd', i); tr.append(lab, tm);
    for (let k = 2; k < N0 + nc; k++){ const d = document.createElement('td'); d.dataset.ci = k < N0 ? k : 'n'+(k-N0); tr.appendChild(d); } tb.appendChild(tr); });
  const hid = new Set((L.hideCols || []).map(Number).filter(n=>n < N0));   /* ลบคอลัมน์เดิม */
  if (hid.size){
    const w = parseFloat(t.style.getPropertyValue('--xlw')) || 0, cw = [...hid].reduce((a, i)=>a + Math.round((XL_W[i]||10)*7.4), 0);
    flDropCols([...th.rows], hid); flDropCols([...tb.rows], hid);
    if (cg) [...cg.children].forEach((c, i)=>{ if (hid.has(i)) c.remove(); });
    if (w) t.style.setProperty('--xlw', Math.max(400, w - cw)+'px');
  }
  [5, 6].forEach(i=>{ if (th.rows[i]) th.rows[i].dataset.mm = 'mm'+i; });
  const hr = new Set(L.hideRows || []); if (hr.size){ [...tb.rows].forEach(r=>{ if (r.dataset.h && hr.has(r.dataset.h)) r.remove(); }); flDropMm(th, new Set([...hr].filter(x=>x.startsWith('mm')))); }   /* ลบแถวชั่วโมง / Max / Min */
  if (L.colOrder){ const from = flAllCols(L).filter(k=>!hid.has(+k)), to = flColOrder(L).filter(k=>!hid.has(+k)); if (from.join()!==to.join()) flMoveCols(t, from, to); }
  if (L.rowOrder) flMoveRows(t, L.rowOrder);
  return t;
}
function xlTable(date, opt={}){
  const html = xlTableBase(date, opt), L = formLayout();
  if (!L || opt.noLayout) return html;
  const tp = document.createElement('template'); tp.innerHTML = html; applyFormLayout(tp.content.querySelector('table'), L, false, date); return tp.innerHTML;
}
function xlTableBase(date, opt={}){
  _date = date; const d = getDoc(date), st = S(), N = XL_COLS.length;
  const tot = XL_W.reduce((a,b)=>a+b,0);
  const th = (t, a='') => `<th ${a}>${t}</th>`, red = t => `<span class="xr">${t}</span>`;
  let h = `<table class="xl" style="--xlw:${Math.round(tot*7.4)}px;--sbl:${Math.round(XL_W[0]*7.4)}px"><colgroup>${XL_W.map(w=>`<col style="width:${(w/tot*100).toFixed(3)}%">`).join('')}</colgroup><thead>`;
  /* แถว 1–2: หัวเอกสาร */
  h += `<tr class="t1"><td rowspan="2" class="xlogo"><img src="${XL_LOGO}" alt="โลโก้บริษัท"></td><td colspan="7" class="l">บริษัท เจ้าคุณเกษตรพืชผล จำกัด</td><td colspan="32">บันทึกการควบคุม Work in-process 1</td><td colspan="2"></td><td colspan="5">รหัสเอกสาร</td></tr>`;
  h += `<tr class="t2"><td colspan="7" class="l">แผนกโรงน้ำเชื่อม</td><td colspan="5" class="l">วันผลิต (Shift Date)&nbsp; (YYYY-MM-DD):</td><td colspan="3" class="sd">${esc(date)}</td><td colspan="26" class="xrev">${esc(docRevTxt())}</td><td colspan="5">${esc(docCode())}</td></tr>`;
  /* แถว 3–5: หัวคอลัมน์ (ผสานช่องตามไฟล์) */
  h += `<tr>${th('วันที่ทางปฏิทิน<br>(Calendar Date)','rowspan="3" class="sa"')}${th('Time','rowspan="3" class="sb"')}${th('เวลา Run จริง','colspan="2" rowspan="2"')}${th('T103','colspan="16"')}${th('ระดับการใช้เอนไซม์','colspan="8"')}${th('T104','colspan="15"')}${th('ผู้บันทึก','rowspan="3"')}${th('ผู้ทบทวน','rowspan="3"')}${th('หมายเหตุการทำงาน','rowspan="3"')}${th('หมายเหตุการแก้ไข /<br>บันทึกย้อนหลัง','rowspan="3" class="enh"')}</tr>`;
  h += `<tr>${th('วัตถุดิบ','rowspan="2"')}${th('Batch ST','rowspan="2"')}${th('Meter 1 (T245)','colspan="2"')}${th('m3','rowspan="2"')}${th('%DS<br>T245','rowspan="2"')}${th('Sg.','rowspan="2"')}${th('TDS','rowspan="2"')}${th('pHSV','rowspan="2"')}${th('pHsp','rowspan="2"')}${th('')}${th('Decision dosing','colspan="2"')}${th('pHQC','rowspan="2"')}${th('pH dif')}${th('Flow<br>(m³ / hr)','rowspan="2"')}${th('Brand<br>Alpha a,ylase','rowspan="2"')}${th('Dosage')}${th('ค่า K','rowspan="2"')}${th(red('Alpha Amylase (litre)'),'colspan="2"')}${th(red('Added Litres'),'colspan="3"')}${th('<span class="xg">ระดับถัง<br>m3</span>','rowspan="2"')}${th('Flow<br>(m³ / hr)','rowspan="2"')}${th('Meter','colspan="2"')}${th('m3','rowspan="2"')}${th('Target Type','rowspan="2"')}${th(red('%DS'),'rowspan="2"')}${th('Sg.','rowspan="2"')}${th('TDS','rowspan="2"')}${th('Batch sap','rowspan="2"')}${th('FR Batch MB1','rowspan="2"')}${th('Sac no.','rowspan="2"')}${th('Recirculation','colspan="3"')}</tr>`;
  h += `<tr class="t5">${th('เริ่มต้น','class="sm"')}${th('สิ้นสุด','class="sm"')}${th('เริ่มต้น')}${th('สิ้นสุด')}${th('batch')}${th('NaOH')}${th('HCl')}${th('∆QC-SP','class="sm"')}${th('kg/TDS','class="sm"')}${th('ก่อน')}${th('หลัง')}${th(red('Cal'))}${th('Actual')}${th('Diff')}${th('เริ่มต้น')}${th('สิ้นสุด')}${th('status')}${th('Time')}${th(red('ระยะเวลา (min)'))}</tr>`;
  /* แถว 6–7: Max / Min */
  const g = (n=1) => `<td colspan="${n}" class="gr"></td>`, yv = (v, a='') => `<td class="yv" ${a}>${esc(v)}</td>`;
  h += `<tr class="mm"><td class="sa">Max</td>${g(1).replace('class="gr"','class="gr sb"')}${g(10)}${yv(st.phsvMax)}${yv(st.phspStd,'rowspan="2"')}${yv('')}${g(2)}<td class="gv">${esc(st.phqcMax)}</td>${g(9)}${yv(flPct(st.diffMax))}${g(6)}<td rowspan="2" class="ai">GLS ${esc(st.glsMin)} – ${esc(st.glsMax)}<br>อื่นๆ ${esc(st.othMin)}-${esc(st.othMax)}</td>${g(8)}${yv('')}${yv('')}${yv('')}${g(1)}</tr>`;
  h += `<tr class="mm"><td class="sa">Min</td>${g(1).replace('class="gr"','class="gr sb"')}${g(7)}${yv(st.ds245Min)}${g(2)}${yv(st.phsvMin)}${yv('')}${g(2)}<td class="gv">${esc(st.phqcMin)}</td>${g(16)}${g(8)}${yv('')}${yv('')}${yv('')}${g(1)}</tr>`;
  h += `</thead><tbody>`;
  /* แถวข้อมูล 24 ชั่วโมง */
  const ci = opt.curHour ? HOURS.indexOf(opt.curHour) : -1;
  HOURS.forEach((hr,i)=>{
    const r = d.rows[hr] || {}, any = hasData(r);
    const lt = any && r._late, lg = any ? logOf(r) : [];
    const nos = !any && i < hourIndexNow(date);   /* ถึงเวลาแล้วแต่ยังไม่บันทึก → แถวสีเทา */
    h += `<tr data-h="${hr}" class="${i===ci?'cur':''} ${lt?'late':''} ${nos?'nosave':''}" ${lg.length?`title="${esc(lg.map(x=>`${x.type==='edit'?'แก้ไข':'บันทึกย้อนหลัง'} ${fmtDate(x.at.slice(0,10))} ${x.at.slice(11,16)} น. · ${x.by} · ${x.why}`).join('\n'))}"`:''}>${FIELDS.map((f,ci2)=>{
      const col = XL_COLS[ci2]; let v = (any || f.k==='calDate' || f.k==='time') ? xlCell(f,col,r,hr) : '';
      let cls = col==='A' ? 'sa' : col==='B' ? 'sb' : '', style = '';   /* แถวข้อมูลพื้นขาว (เดิมใช้สีตาม Excel: XL_FILL) */
      /* สีเหลืองอ่อน: ช่องที่ถูกแก้ไข (เฉพาะช่องที่เปลี่ยน) · บันทึกย้อนหลังครั้งแรก = ช่องวันที่/เวลา · Remark ที่มีเหตุผล */
      if (any && ((r._chg && r._chg.includes(f.k)) || ((lt || (r._chg||[]).length) && (col==='A' || col==='B')))) cls += ' chg';
      const w = any ? warnOf(f,r,hr) : '';
      if (w) cls += ' bad';
      if ((col==='P'||col==='Q') && v==='Open') cls += ' ok';
      if (col==='AO' && /re/i.test(v)) cls += ' bad';
      /* ระบบตรวจอัตโนมัติ: ช่องที่ต้องกรอกแต่ยังว่าง (แถวที่บันทึกแล้ว) → พื้นสีขาว (ไม่เน้นสี) */
      const miss = any && REQ.includes(f.k) && (r[f.k]==null || String(r[f.k]).trim()==='');
      if (miss) return `<td class="${(cls+' miss').trim()}" title="ยังไม่กรอก ${esc(f.short||f.k)}"></td>`;
      return `<td class="${cls.trim()}" ${style?`style="${style}"`:''} ${w?`title="${esc(w)}"`:''}>${esc(v)}</td>`;
    }).join('')}</tr>`;
  });
  return h + '</tbody></table>';
}

/* หน้าจอ: สรุป Out of Control / Take Action เป็นตาราง อ่านทีละพารามิเตอร์ (PDF/Excel ยังใช้ summaryText แบบข้อความ) */
function summaryHtml(date){
  const oc = ooc(summarize(date)), nOver = oc.filter(x=>x.over).length;
  const st = x => x.over ? '<span class="ocs bad">เกิน Criteria</span>' : num(x.n) > 0 ? '<span class="ocs warn">พบบางครั้ง</span>' : '<span class="ocs ok">ปกติ</span>';
  /* พับ/เปิดได้ (22/12) · จำสถานะไว้ใน ocxOpen จะได้ไม่เด้งกลับตอนหน้าวาดใหม่ */
  return `<details class="ocx" ${ocxOpen ? 'open' : ''}><summary class="och"><b>สรุปความผิดปกติ</b><span>Out of Control · Take Action</span><em class="${nOver ? 'bad' : 'ok'}">${nOver ? `ต้องดำเนินการ ${nOver} เรื่อง` : 'ไม่มีเรื่องต้องดำเนินการ'}</em><i class="ocx-tg" aria-hidden="true"></i></summary>
    <table class="oct"><thead><tr><th>พารามิเตอร์</th><th>เกณฑ์</th><th class="c">ไม่ผ่าน</th><th class="c">Criteria</th><th class="c">สถานะ</th><th>Take Action</th></tr></thead><tbody>
    ${oc.map(x=>`<tr class="${x.over ? 'over' : ''}"><td>${esc(x.t.replace(/ ไม่ผ่านเกณฑ์$/,''))}</td><td class="mu">${esc(x.rule)}</td><td class="c">${x.n} ครั้ง</td><td class="c mu">${esc(x.crit)}</td><td class="c">${st(x)}</td><td>${x.over && x.act && x.act!=='-' ? esc(x.act) : '<span class="mu">–</span>'}</td></tr>`).join('')}
    </tbody></table></details>`;
}
let ocxOpen = true;
document.addEventListener('toggle', e=>{ if (e.target.classList && e.target.classList.contains('ocx')) ocxOpen = e.target.open; }, true);
function summaryText(date){
  const oc = ooc(summarize(date));
  return `<div><b>Out of Control:</b> ${oc.map(x=>`${esc(x.t)} ${x.n} ครั้ง (Criteria ${esc(x.crit)})`).join(' · ')}</div>
    <div style="margin-top:4px"><b>Take Action:</b> ${oc.filter(x=>x.over&&x.act!=='-').map(x=>`${esc(x.t)} → ${esc(x.act)}`).join(' | ') || '–'}</div>`;
}
/* QC: ตัดเอกสารให้เหลือคอลัมน์ A–R (วันที่ … HCl + pHQC) แล้วเปลี่ยนช่อง pHQC เป็นช่องกรอก */
const QC_LAST = XL_COLS.indexOf('R');
function qcStat(r, h){ if (!hasData(r)) return ['','']; const v = r.phqc; if (v==null || v==='') return r._qcReq ? ['รอตรวจ','w'] : ['ไม่ได้ส่งตรวจ','n']; return warnOf(F.phqc, r, h) ? ['เกินเกณฑ์','b'] : ['ผ่าน','g']; }
function xlQc(date, opt={}){
  const tp = document.createElement('template'); tp.innerHTML = xlTable(date, { noLayout:true });
  const t = tp.content.querySelector('table'), n = QC_LAST + 1, occ = [];
  [...t.querySelectorAll('tr')].forEach((tr, ri)=>{
    let c = 0; occ[ri] = occ[ri] || [];
    [...tr.children].forEach(td=>{
      while (occ[ri][c]) c++;
      const cs = td.colSpan || 1, rs = td.rowSpan || 1;
      for (let a=0; a<rs; a++){ occ[ri+a] = occ[ri+a] || []; for (let b=0; b<cs; b++) occ[ri+a][c+b] = 1; }
      if (c >= n) td.remove(); else if (c + cs > n) td.colSpan = n - c;
      if (c === QC_LAST && tr.dataset.h){
        const r = getDoc(date).rows[tr.dataset.h];
        if (hasData(r)){ td.innerHTML = `<input class="xlqc" inputmode="decimal" data-qcdoc="${date}|${tr.dataset.h}" value="${esc(r.phqc ?? '')}" placeholder="${r._qcReq && !r.phqc ? 'รอตรวจ' : ''}">`; td.classList.add('qcin'); }
      }
      c += cs;
    });
  });
  /* หน้า "ผลตรวจ QC": เพิ่มคอลัมน์ ผล / ผู้ตรวจ ต่อท้าย */
  if (opt.status){
    const rows = [...t.querySelectorAll('tr')];
    rows.forEach((tr, ri)=>{
      if (tr.classList.contains('t1') || tr.classList.contains('t2')){ tr.insertAdjacentHTML('beforeend', '<td colspan="2"></td>'); return; }
      if (ri === 2) return tr.insertAdjacentHTML('beforeend', '<th rowspan="3">ผล</th><th rowspan="3">ผู้ตรวจ</th>');
      if (ri === 5) return tr.insertAdjacentHTML('beforeend', '<td colspan="2" rowspan="2" class="gr"></td>');
      if (!tr.dataset.h) return;
      const r = getDoc(date).rows[tr.dataset.h] || {}, [st, c] = qcStat(r, tr.dataset.h);
      tr.insertAdjacentHTML('beforeend', `<td class="qcst">${st ? `<span class="qcs ${c}">${st}</span>` : ''}</td><td class="qcby">${esc(r._qcBy || '')}</td>`);
    });
  }
  const ws = [...XL_W.slice(0, n).map((w,i)=>i===QC_LAST ? 11 : w), ...(opt.status ? [11, 16] : [])], tot = ws.reduce((a,b)=>a+b,0);
  t.querySelector('colgroup').innerHTML = ws.map(w=>`<col style="width:${(w/tot*100).toFixed(3)}%">`).join('');
  t.style.setProperty('--xlw', Math.round(tot*7.4)+'px');
  return t.outerHTML;
}
function saveQcDoc(inp){
  const [d, h] = inp.dataset.qcdoc.split('|'), r = getDoc(d).rows[h], v = inp.value.trim();
  if ((r.phqc ?? '') === v) return;
  if (v !== '' && num(v) == null){ toast('กรอกค่า pH เป็นตัวเลข'); inp.value = r.phqc ?? ''; return; }
  r.phqc = v; r._qcBy = me().name; r._qcAt = new Date().toISOString(); if (!r._qcReq) r._qcReq = r._qcAt;
  const al = qcCheckAlert(d, h); save(); updateQcBadge(); renderQcAlerts(); if (al) setTimeout(()=>toast(al), 1200);
  const w = v && warnOf(F.phqc, r, h); inp.closest('td').classList.toggle('bad', !!w); inp.title = w || '';
  const tr = inp.closest('tr'), sc = tr.querySelector('.qcst'), bc = tr.querySelector('.qcby');
  if (sc){ const [st, c] = qcStat(r, h); sc.innerHTML = `<span class="qcs ${c}">${st}</span>`; bc.textContent = r._qcBy || ''; }
  document.dispatchEvent(new CustomEvent('qc-saved'));
  toast(v ? `บันทึก pHQC ${h} = ${v}` + (w ? ' · เกินเกณฑ์' : '') : `ลบ pHQC ${h} แล้ว`);
}
document.addEventListener('change', e=>{ if (e.target.dataset && e.target.dataset.qcdoc) saveQcDoc(e.target); });
document.addEventListener('keydown', e=>{
  const i = e.target.dataset && e.target.dataset.qcdoc; if (!i || (e.key!=='Enter' && e.key!=='ArrowDown' && e.key!=='ArrowUp')) return;
  e.preventDefault(); const all = [...document.querySelectorAll('[data-qcdoc]')], k = all.indexOf(e.target) + (e.key==='ArrowUp' ? -1 : 1);
  saveQcDoc(e.target); if (all[k]) { all[k].focus(); all[k].select(); }
});
/* คำอธิบายสีในเอกสาร */
function docLegend(qc){
  const it = (bg, t, bd) => `<span><i style="background:${bg};${bd?'border:1px solid '+bd:''}"></i>${t}</span>`;
  return `<div class="dlegend"><b>ความหมายของสี</b>${it('#FFC7CE','ค่าเกินเกณฑ์')}${it('#FFFDC2','ช่องที่แก้ไข / บันทึกย้อนหลัง','#d8d07a')}${qc ? it('#66FF33','ช่องกรอก pHQC (QC)') : ''}${it('#F2F2F2','ชั่วโมงที่ยังไม่ได้บันทึก','#CFCFCF')}</div>`;
}
/* QC: ตรวจสอบเอกสาร (ระบบเช็คให้) · ตีกลับพร้อมเหตุผล */
const rvKey = () => myRole().id==='ad' ? 'ad' : 'qc';   /* ผลตรวจของ QC (qcRv/qcRet) แยกจากของออฟฟิศ (adRv/adRet) */
function qcBarHtml(date){
  const d = getDoc(date), k = rvKey(), rv = d[k+'Rv'], rt = d[k+'Ret'], t = x => `${fmtDate(x.at.slice(0,10))} ${x.at.slice(11,16)} น.`;
  const aq = k==='qc' && me().qcHead && d.adRet && d.adRet.to==='qc' && !(rv && rv.at > d.adRet.at) ? d.adRet : null;   /* ออฟฟิศตีกลับให้หัวหน้า QC */
  if (aq) return `<div class="qcbar ret"><div class="qct"><span class="qcst ret">↩ ออฟฟิศตีกลับให้หัวหน้า QC · ${esc(aq.by)} · ${t(aq)}</span><small><span class="qcrn">หมายเหตุที่ตีกลับ:</span> ${esc(aq.reason || '–')} · ชม. ${esc((aq.hours||[]).join(', '))}</small></div>
    <button class="btn primary" data-qcchk="${date}"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M20 6 9 17l-5-5"/></svg>แก้ไขการตรวจสอบ</button></div>`;
  const fw = k==='ad' && rv ? adFwdOf(date) : null;   /* ออฟฟิศ: ส่งต่อหัวหน้าแผนกแล้วหรือยัง */
  const st = rv ? `<span class="qcst ok">✓ ตรวจสอบแล้ว · ${esc(rv.by)} · ${t(rv)}${rv.note ? ' · '+esc(rv.note) : ''}${fw ? ` · ส่งต่อหัวหน้าแผนกแล้ว ${t(fw)}` : ''}</span>`
    : rt ? `<span class="qcst ret">↩ ตีกลับให้ ${esc(rt.toName)} · ${t(rt)}</span>` : `<span class="qcst">ยังไม่ได้ตรวจสอบ</span>`;
  return `<div class="qcbar ${rv ? 'ok' : rt ? 'ret' : ''}"><div class="qct">${st}<small>${!rv && rt ? `<span class="qcrn">หมายเหตุที่ตีกลับ:</span> ${esc(rt.reason || '–')}` : k==='qc' ? 'กรอก pHQC ในช่องสีเขียว แล้วกด Enter ระบบบันทึกทันที' : 'กด "ตรวจสอบ" ให้ระบบเช็คเอกสาร แล้วกดบันทึกผลตรวจ หรือตีกลับพร้อมหมายเหตุ'}</small></div>
    ${k==='ad' && rv && !fw ? `<button class="btn" data-adfwd="${date}"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>ส่งต่อหัวหน้าแผนก</button>` : ''}<button class="btn primary" data-qcchk="${date}"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M20 6 9 17l-5-5"/></svg>${rv || rt ? 'แก้ไขการตรวจสอบ' : 'ตรวจสอบ'}</button></div>`;
}
function qcCheck(date){
  const rows = getDoc(date).rows || {}, pd = prodDateOf(now()), cur = curSlot();
  const due = date < pd ? HOURS : HOURS.slice(0, Math.max(0, HOURS.indexOf(cur.hour)));
  const saved = HOURS.filter(h=>hasData(rows[h])), noSave = due.filter(h=>!hasData(rows[h]));
  const bad = [], miss = [], noQc = [];
  saved.forEach(h=>{ const r = rows[h];
    FIELDS.forEach(f=>{ const w = warnOf(f, r, h); if (w) bad.push({ h, k:f.k, f:f.short||f.k, w, t:`${f.short||f.k}: ${w}` }); });
    REQ.forEach(k=>{ if (r[k]==null || String(r[k]).trim()===''){ const f = FIELDS.find(x=>x.k===k); miss.push({ h, k, f:(f && f.short) || k, w:'ยังไม่กรอก', t:(f && f.short) || k }); } });
    if (r.phqc==null || r.phqc==='') noQc.push(h);
  });
  return { saved, noSave, bad, miss, noQc, ok: !noSave.length && !bad.length && !miss.length && !noQc.length };
}
function qcPop(html){ let p = $('#qcPop'); if (!p){ p = document.createElement('div'); p.id = 'qcPop'; document.body.appendChild(p); } p.innerHTML = `<div class="box">${html}</div>`; p.classList.remove('hide'); }
/* ผลตรวจ → กด "ดูในเอกสาร": ปิดหน้าต่าง เลื่อนไปที่ช่องนั้น แล้วตีกรอบให้เห็น */
let qcChkDate = '';
function qcClearFocus(){ document.querySelectorAll('.qfocus').forEach(e=>e.className = e.className.replace(/\s?q(focus|first|f-\w+)/g,'')); document.querySelectorAll('.qrowf').forEach(e=>e.classList.remove('qrowf')); $('#qcBackChk')?.remove(); }
function qcGoCells(pairs, cat, src){
  qcClearFocus();
  const p = $('#qcPop'); if (p){ p.classList.add('dock'); document.body.classList.add('qcdock'); }
  document.querySelectorAll('#qcPop .on').forEach(e=>e.classList.remove('on')); src?.classList.add('on');
  const cells = [];
  pairs.forEach(([h, k, pc])=>{ const c0 = pc || cat; const fi = k ? FIELDS.findIndex(f=>f.k===k) : -1, tr = document.querySelector(`#docDetail tr[data-h="${h}"]`); if (!tr) return;
    if (c0==='edit') tr.classList.add('qrowf');
    const td = fi >= 0 ? (tr.querySelector(`td[data-ci="${fi}"]`) || (tr.querySelector('td[data-ci]') ? null : tr.children[fi])) : null;   /* ฟอร์มที่แก้แล้ว: หาช่องจากตำแหน่งเดิม */
    (td ? [td] : [...tr.children]).forEach(c=>{ cells.push(c); if (!/\bqf-/.test(c.className)) c.classList.add('qfocus', 'qf-'+(c0==='none' ? 'nos' : (c0||'bad'))); }); });
  if (!cells.length) return toast('ไม่พบช่องนี้ในเอกสาร');
  cells[0].classList.add('qfirst');
  setTimeout(()=>cells[0].scrollIntoView({ block:'center', inline:'center', behavior:'smooth' }), 60);
}
function qcPopClose(){ const p = $('#qcPop'); if (p){ p.classList.add('hide'); p.classList.remove('dock'); } document.body.classList.remove('qcdock'); qcClearFocus(); }
/* ผลตรวจ: ประวัติการแก้ไข/บันทึกย้อนหลัง · เวลาไหน ใครแก้ เมื่อไร หมายเหตุ ช่องที่แก้ */
function editHist(date){
  const rows = getDoc(date).rows || {}, items = [];
  HOURS.forEach(h=>{ const r = rows[h]; if (!hasData(r)) return;
    let lg = logOf(r);
    if (!lg.length && r._edits) lg = [{ at:r._editedAt || r._savedAt || '', by:r.recorder || '–', type:'edit', why:'', f:r._chg || [] }];
    lg.forEach(x=>items.push({ h, ...x, f:(x.f && x.f.length ? x.f : (r._chg || [])) })); });
  if (!items.length) return '';
  const nm = k => (FIELDS.find(f=>f.k===k) || {}).short || k, tm = a => a ? `${fmtDate(a.slice(0,10))} ${a.slice(11,16)} น.` : '–';
  const pairs = items.flatMap(x=>x.f.length ? x.f.map(k=>x.h+'|'+k) : [x.h+'|']).join(';');
  return `<div class="qcg edit"><div class="qch">ประวัติการแก้ไข <b>${items.length}</b><button type="button" class="qgo" data-qcgo="${pairs}"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>ดูทั้งหมด</button></div>
    <table class="qedt"><thead><tr><th>ชั่วโมง</th><th>ประเภท</th><th>ผู้แก้</th><th>ช่องที่แก้</th><th>หมายเหตุ</th><th>วันที่</th><th class="t">เวลา</th></tr></thead><tbody>
    ${items.map(x=>`<tr data-qcgo="${x.f.length ? x.f.map(k=>x.h+'|'+k).join(';') : x.h+'|'}" title="กดเพื่อดูในเอกสาร"><td class="h">${x.h}</td><td><span class="qet ${x.type}">${x.type==='edit' ? 'แก้ไข' : 'ย้อนหลัง'}</span></td><td>${esc(x.by||'–')}</td><td>${x.f.length ? esc([...new Set(x.f.map(nm))].join(', ')) : '<span class="mu">–</span>'}</td><td>${x.why ? esc(x.why) : '<span class="mu">–</span>'}</td><td class="d">${x.at ? fmtDate(x.at.slice(0,10)) : '–'}</td><td class="t">${x.at ? x.at.slice(11,16)+' น.' : '–'}</td></tr>`).join('')}
    </tbody></table></div>`;
}
function openQcCheck(date){
  const nEd = (editHist(date).match(/<tr data-qcgo/g) || []).length;
  qcChkDate = date; $('#qcPop')?.classList.remove('dock'); document.body.classList.remove('qcdock');
  /* จัดกลุ่มตามพารามิเตอร์: ชื่อ + เหตุผล + ชิปชั่วโมง */
  const grp = (t, cls, list) => { if (!list.length) return ''; const m = new Map();
    list.forEach(x=>{ const key = x.k+'|'+x.w; if (!m.has(key)) m.set(key, { k:x.k, f:x.f, w:x.w, hs:[] }); m.get(key).hs.push(x.h); });
    const g = [...m.values()].sort((a,b)=>b.hs.length-a.hs.length);
    return `<div class="qcg ${cls}"><div class="qch">${t} <b>${list.length}</b>${goBtn(list.map(x=>x.h+'|'+x.k).join(';'))}</div>${g.map(x=>`<div class="qgi"><div class="qgt"><b>${esc(x.f)}</b><span>${esc(x.w)}</span><div class="qga"><em>${x.hs.length} ชม.</em></div></div><div class="qgh">${x.hs.map(h=>`<i data-qcgo="${h}|${x.k}" title="ดูในเอกสาร">${h}</i>`).join('')}</div></div>`).join('')}</div>`; };
  const hrs = (t, cls, list, w, k) => list.length ? `<div class="qcg ${cls}"><div class="qch">${t} <b>${list.length}</b>${goBtn(list.map(h=>h+'|'+k).join(';'))}</div><div class="qgi"><div class="qgt"><span>${w}</span><div class="qga"><em>${list.length} ชม.</em></div></div><div class="qgh">${list.map(h=>`<i data-qcgo="${h}|${k}" title="ดูในเอกสาร">${h}</i>`).join('')}</div></div></div>` : '';
  const goBtn = (pairs) => `<button type="button" class="qgo" data-qcgo="${pairs}"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>ดูทั้งหมด</button>`;
  const c = qcCheck(date), sec = (t, list, fmt) => list.length ? `<div class="qcs"><div class="qch">${t} <b>${list.length}</b></div><ul>${list.slice(0,40).map(fmt).join('')}${list.length>40?`<li class="muted">… อีก ${list.length-40} รายการ</li>`:''}</ul></div>` : '';
  qcPop(`<div class="hd"><button type="button" class="qcexp" data-qcexp title="ขยายหน้าต่าง">⤢ ขยาย</button><h3>ผลการตรวจสอบเอกสาร ${fmtDate(date)}</h3><span class="muted">ระบบตรวจ ${c.saved.length} ชั่วโมงที่บันทึก · ค่าเกินเกณฑ์ · ช่องที่ยังว่าง · ผล pHQC</span></div>
    <div class="bd">
      <div class="qcv ${c.ok ? 'ok' : 'warn'}"><span>${c.ok ? '✓' : '!'}</span><div><b>${c.ok ? 'ปกติ · ไม่พบสิ่งผิดปกติ' : 'พบสิ่งที่ผิดปกติ'}</b><small>${c.ok ? 'ค่าทุกชั่วโมงอยู่ในเกณฑ์และกรอกครบ' : `ค่าเกินเกณฑ์ ${c.bad.length} · ช่องว่าง ${c.miss.length} · ยังไม่มี pHQC ${c.noQc.length} ชม. · ยังไม่บันทึก ${c.noSave.length} ชม.`}${nEd ? ` · แก้ไข/ย้อนหลัง ${nEd} รายการ` : ''}</small></div>${(!c.ok || nEd) ? `<button type="button" class="qcall" data-qcall title="ตีกรอบทุกจุดที่ระบบตรวจเจอในเอกสาร แยกสีตามหมวด"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>แสดงทั้งหมดในเอกสาร</button>` : ''}</div>
      ${grp('ค่าเกินเกณฑ์', 'bad', c.bad)}
      ${grp('ช่องที่ยังไม่กรอก', 'miss', c.miss)}
      ${hrs('ยังไม่มีผล pHQC', 'qc', c.noQc, 'รอผลตรวจ pHQC', 'phqc')}
      ${hrs('ชั่วโมงที่ยังไม่บันทึก', 'none', c.noSave, 'ยังไม่มีข้อมูล', '')}
      ${editHist(date)}
      ${c.ok ? '' : `<label class="qcl">หมายเหตุการตรวจ (ถ้ามี)<input id="qcNote" placeholder="เช่น รับทราบค่าเกินเกณฑ์ แจ้งหัวหน้ากะแล้ว"></label>`}
    </div>
    <div class="ft"><button class="btn" data-qcx>ปิด</button>${c.ok ? '' : `<button class="btn" data-qcret="${date}">ตีกลับเอกสาร</button>`}<button class="btn primary" data-qcok="${date}">✓ ตรวจสอบสำเร็จ · บันทึก</button></div>`);
}
function openQcRet(date){
  const c = qcCheck(date), pre = new Set([...c.bad, ...c.miss].map(x=>x.h)), rows = getDoc(date).rows;
  const recs = [...new Set(c.saved.map(h=>rows[h].recorder).filter(Boolean))];
  qcPop(`<div class="hd"><h3>ตีกลับเอกสาร ${fmtDate(date)}</h3><span class="muted">เลือกผู้รับ ชั่วโมงที่ต้องแก้ และระบุเหตุผล</span></div>
    <div class="bd">
      <div class="qcl">ตีกลับให้</div>
      <div class="qcto">${rvKey()==='qc' ? `<label><input type="radio" name="qcTo" value="op" checked><span><b>พนักงานผู้บันทึก</b><small>${esc(recs.join(', ') || '–')}</small></span></label>` : ''}
        <label><input type="radio" name="qcTo" value="sh" ${rvKey()==='ad'?'checked':''}><span><b>หัวหน้ากะ</b><small>ให้หัวหน้ากะตรวจทาน/สั่งแก้</small></span></label>
        ${rvKey()==='ad' ? `<label><input type="radio" name="qcTo" value="qc"><span><b>QC</b><small>${esc(USERS.filter(u=>u.r==='qc' && !u.off).map(u=>u.name).join(', ') || 'ยังไม่มีผู้ใช้ QC')}</small></span></label>` : ''}</div>
      <div class="qcl">ชั่วโมงที่ต้องแก้ <small class="muted">(ระบบเลือกชั่วโมงที่ผิดปกติให้แล้ว)</small></div>
      <div class="qchrs">${c.saved.map(h=>`<label class="${pre.has(h)?'bad':''}"><input type="checkbox" value="${h}" ${pre.has(h)?'checked':''}>${h}</label>`).join('') || '<span class="muted">ยังไม่มีชั่วโมงที่บันทึก</span>'}</div>
      <label class="qcl"><span>หมายเหตุ / เหตุผลที่ตีกลับ <span class="req" style="color:#B42318">*</span></span><textarea id="qcWhy" rows="3" placeholder="เช่น %DS T104 เกินเกณฑ์ 3 ชม. ให้ตรวจค่ามิเตอร์และแก้ไข"></textarea></label>
    </div>
    <div class="ft"><button class="btn" data-qcx>ยกเลิก</button><button class="btn danger" data-qcretok="${date}">ยืนยันตีกลับ</button></div>`);
}
document.addEventListener('click', e=>{
  const t = e.target;
  if (t.closest('[data-qcx]') || t.id==='qcPop') return qcPopClose();
  const ck = t.closest('[data-qcchk]'); if (ck){ qcClearFocus(); openQcCheck(ck.dataset.qcchk); $('#qcPop')?.classList.add('dock'); document.body.classList.add('qcdock'); return; }   /* เปิดเป็นแผงด้านขวาเลย เห็นเอกสารพร้อมกัน */
  const go = t.closest('[data-qcgo]'); if (go){ const pairs = go.dataset.qcgo.split(';').map(p=>p.split('|')), cat = (go.closest('.qcg')?.className.match(/\b(bad|miss|qc|none|edit)\b/)||[])[1]; return qcGoCells(pairs, cat, go); }
  if (t.closest('[data-qcall]')){ const all = [];
    ['bad','miss','qc','edit','none'].forEach(c=>{ const b = document.querySelector(`#qcPop .qcg.${c} .qch .qgo`); if (b) b.dataset.qcgo.split(';').forEach(p=>{ const [h, k] = p.split('|'); all.push([h, k, c]); }); });
    if (!all.length) return toast('ไม่พบสิ่งที่ต้องแสดง');
    return qcGoCells(all, null, t.closest('[data-qcall]')); }
  if (t.closest('[data-qcexp]')){ $('#qcPop')?.classList.remove('dock'); document.body.classList.remove('qcdock'); qcClearFocus(); return; }
  if (t.closest('#qcBackChk')){ const d = $('#qcBackChk').dataset.date; qcClearFocus(); return openQcCheck(d); }
  const rt = t.closest('[data-qcret]'); if (rt) return openQcRet(rt.dataset.qcret);
  const ok = t.closest('[data-qcok]');
  if (ok){ const date = ok.dataset.qcok, d = getDoc(date), n = now(), c = qcCheck(date);
    const k = rvKey(); d[k+'Rv'] = { by:me().name, at:ymd(n)+'T'+n.toTimeString().slice(0,8), ok:c.ok, note:String($('#qcNote')?.value||'').trim() }; delete d[k+'Ret'];
    docLog(date, k+'_ok', { note:d[k+'Rv'].note, at:d[k+'Rv'].at });
    save(); qcPopClose(); viewDoc(date); adNav(); toast('ตรวจสอบสำเร็จ · บันทึกผลตรวจแล้ว'); if (k==='ad') openAdFwd(date); return; }
  const ro = t.closest('[data-qcretok]');
  if (ro){ const date = ro.dataset.qcretok, d = getDoc(date), why = String($('#qcWhy').value||'').trim(), to = document.querySelector('input[name="qcTo"]:checked').value;
    const hs = [...document.querySelectorAll('.qchrs input:checked')].map(i=>i.value);
    if (!hs.length) return toast('เลือกชั่วโมงที่ต้องแก้อย่างน้อย 1 ชั่วโมง');
    if (!why){ $('#qcWhy').classList.add('err'); $('#qcWhy').focus(); return toast('ระบุเหตุผลที่ตีกลับก่อน'); }
    const n = now(), at = ymd(n)+'T'+n.toTimeString().slice(0,8), k = rvKey(), by = (k==='qc' ? 'QC · ' : 'ออฟฟิศ · ')+me().name;
    const sig = r => Object.keys(r||{}).filter(k=>!k.startsWith('_') && k!=='reviewer').sort().map(k=>k+'='+r[k]).join('|');
    hs.forEach(h=>{ const r = d.rows[h]; if (!r) return;
      if (to==='op') r._retSh = { by, at, reason:why, sig:sig(r), qc:1 };
      else if (to==='qc') r._retQc = { by, at, reason:why };
      else { r._ret = { by, at, reason:why, qc:1 }; r.reviewer = ''; } });
    d[k+'Ret'] = { by:me().name, at, reason:why, to, toName: to==='op' ? 'พนักงานผู้บันทึก' : to==='qc' ? 'หัวหน้า QC' : 'หัวหน้ากะ', hours:hs }; delete d[k+'Rv']; if (k==='ad'){ delete d.adFwd; if (to!=='qc' && store.headSent) delete store.headSent[date]; }   /* แก้แล้วต้องให้หัวหน้ากะตรวจและส่งมาใหม่ */
    docLog(date, k+'_ret', { note:why, hs, to, at });
    save(); qcPopClose(); viewDoc(date); adNav(); toast(`ตีกลับ ${hs.length} ชม. ให้${d[k+'Ret'].toName}แล้ว`); return; }
});
/* ===== ออฟฟิศ: ตรวจสอบสำเร็จ → ถามว่าจะส่งต่อหัวหน้าแผนกเลยไหม =====
   ลำดับ: หัวหน้ากะตรวจและส่ง (store.headSent) → ออฟฟิศตรวจ (adRv) และส่งต่อ (adFwd) → head.js เห็น adFwd จึงขึ้นในงานรอตรวจของหัวหน้าแผนก */
const adFwdOf = date => { const d = getDoc(date); return d.adFwd || null; };
function adFwdPend(date){   /* ชั่วโมงที่หัวหน้ากะยังไม่รับรอง (head.js จะยังไม่ส่งใบให้หัวหน้าแผนกจนกว่าจะครบ) */
  const heads = USERS.filter(u=>u.r==='sh' || u.r==='hd').map(u=>u.name), rows = getDoc(date).rows || {};
  return HOURS.filter(h=>hasData(rows[h]) && (!heads.includes(rows[h].reviewer) || rows[h]._ret || rows[h]._retSh));
}
function openAdFwd(date){
  const hd = USERS.filter(u=>u.r==='hd' && !u.off).map(u=>u.name), pend = adFwdPend(date);
  qcPop(`<div class="hd"><h3>ตรวจสอบสำเร็จแล้ว</h3><span class="muted">เอกสารวันผลิต ${fmtDate(date)}</span></div>
    <div class="bd"><div class="adfw"><span class="ic"><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 17c3-1 4-6 6-6s1 6 4 6 3-3 5-3"/><path d="M3 21h18"/></svg></span>
      <div><b>ส่งต่อให้หัวหน้าแผนกตรวจและลงนามเลยไหม?</b><small>ผู้รับ: ${esc(hd.join(', ') || 'หัวหน้าแผนก')}</small></div></div>
      ${pend.length ? `<div class="adfwn">ยังมี ${pend.length} ชั่วโมงที่หัวหน้ากะยังไม่รับรอง (${esc(pend.slice(0,6).join(', '))}${pend.length>6?' …':''}) · ส่งต่อได้ แต่ใบจะขึ้นในงานของหัวหน้าแผนกเมื่อหัวหน้ากะรับรองครบ</div>` : ''}</div>
    <div class="ft"><button class="btn" data-qcx>ไว้ทีหลัง</button><button class="btn primary" data-adfwdok="${date}"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>ส่งต่อหัวหน้าแผนก</button></div>`);
}
document.addEventListener('click', e=>{
  const a = e.target.closest('[data-adfwd]'); if (a) return openAdFwd(a.dataset.adfwd);
  const ok = e.target.closest('[data-adfwdok]'); if (!ok) return;
  const date = ok.dataset.adfwdok, n = now(), at = ymd(n)+'T'+n.toTimeString().slice(0,8);
  getDoc(date).adFwd = { by:me().name, at };
  store.headSent = store.headSent || {}; if (!store.headSent[date]) store.headSent[date] = { by:'ออฟฟิศ · '+me().name, at };
  docLog(date, 'ad_fwd', { at });
  save(); qcPopClose(); viewDoc(date); adNav(); toast('ส่งต่อให้หัวหน้าแผนกแล้ว');
});

/* เอกสาร WIP1 ที่ออฟฟิศตีกลับให้หัวหน้า QC: QC ไม่มีเมนู WIP1 แล้ว จึงแจ้งเป็นแถบบนหน้าเอกสาร QC · กดแก้แล้ว = คืนให้ออฟฟิศตรวจต่อ */
function qcRetBar(v){
  let b = $('#qcRetBar'); if (!b){ b = document.createElement('div'); b.id = 'qcRetBar'; b.className = 'page'; $('#v-dash').before(b); }
  const list = ['qc','qh'].includes(myRole().id) && ['qc','qcdocs','qcreview'].includes(v) ? Object.keys(store.docs).filter(d=>store.docs[d].adRet && store.docs[d].adRet.to==='qc' && !store.docs[d].adRv).sort().reverse() : [];
  b.classList.toggle('hide', !list.length);
  b.innerHTML = list.map(d=>{ const r = store.docs[d].adRet; return `<div class="qcbar ret"><div class="qct"><span class="qcst ret">↩ ออฟฟิศตีกลับเอกสาร WIP1 · วันผลิต ${fmtDate(d)}</span><small><span class="qcrn">หมายเหตุที่ตีกลับ:</span> ${esc(r.reason || '–')} · ชม. ${esc((r.hours||[]).join(', '))} · ${esc(r.by)}</small></div>
    <button class="btn primary" data-qcretdone="${d}">แก้แล้ว ส่งคืนออฟฟิศ</button></div>`; }).join('');
}
document.addEventListener('click', e=>{ const t = e.target.closest && e.target.closest('[data-qcretdone]'); if (!t) return; const d = store.docs[t.dataset.qcretdone]; if (!d) return;
  delete d.adRet; Object.values(d.rows||{}).forEach(r=>{ delete r._retQc; }); docLog(t.dataset.qcretdone, 'qh_fix'); save(); qcRetBar(view); toast('ส่งคืนให้ออฟฟิศตรวจต่อแล้ว'); });
/* พนักงาน: ชั่วโมงที่หัวหน้างานตีกลับและยังไม่ได้แก้ (rows[h]._retSh จาก head.js) → แถบบอกชั่วโมง + เหตุผล + ปุ่มไปแก้ */
const opRets = date => { const R = (getDoc(date).rows) || {}, sig = r => Object.keys(r).filter(k=>!k.startsWith('_') && k!=='reviewer').sort().map(k=>k+'='+r[k]).join('|'); return HOURS.filter(h=>R[h] && R[h]._retSh && sig(R[h])===R[h]._retSh.sig); };
const opRetBar = (date, only) => { if (myRole().id!=='op') return ''; const R = getDoc(date).rows, hs = opRets(date).filter(h=>!only || h===only); return hs.map(h=>`<div class="qcbar ret"><div class="qct"><span class="qcst ret">หัวหน้างานตีกลับ ชั่วโมง ${h} – ${slotEnd(h)}</span><small><span class="qcrn">เหตุผล:</span> ${esc(R[h]._retSh.reason)} · ${esc(R[h]._retSh.by)}</small></div>${only ? '' : `<button type="button" class="btn primary" data-opfix="${date}|${h}">แก้ชั่วโมงนี้</button>`}</div>`).join(''); };
document.addEventListener('click', e=>{ const b = e.target.closest && e.target.closest('[data-opfix]'); if (!b) return; const [d, h] = b.dataset.opfix.split('|'); setView('entry'); pickHour(d, h); });
function viewDoc(date){
  docCur = date;
  document.getElementById('qcBackChk')?.remove();
  $('#docList').classList.add('hide');
  const el = $('#docDetail'); el.classList.remove('hide'); const qc = myRole().id==='qc';
  const rws = getDoc(date).rows || {}, nSaved = HOURS.filter(h=>hasData(rws[h])).length;
  const ro = myRole().id==='ad' && adArch;   /* เปิดจากคลังเอกสาร = ดูอย่างเดียว: ไม่มีแถบตรวจสอบ/คำอธิบายสี · เอกสารพื้นขาว เหลือตัวแดง */
  el.innerHTML = `<div class="dvh">
      <button class="dvback" id="btnBack" title="กลับไปรายการเอกสาร" aria-label="กลับ"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 6l-6 6 6 6"/></svg></button>
      <div class="dvt"><h2>เอกสารวันผลิต ${fmtDate(date)}</h2><span>${esc(docCode())} · ${esc(docRevTxt())} · WIP1 บันทึกการควบคุม Work in-process 1</span></div>
      <div style="flex:1"></div>
      ${ro ? `<div class="dvex"><button type="button" class="btn" data-docpdf="${date}">${AR_SVG('<path d="M6 2.5h8.5L19.5 7.5V20a1.5 1.5 0 0 1-1.5 1.5H6A1.5 1.5 0 0 1 4.5 20V4A1.5 1.5 0 0 1 6 2.5z"/><path d="M14.5 2.5v5h5M8 13h8M8 16.5h5"/>')}ส่งออก PDF</button><button type="button" class="btn" data-xlsx="${date}">${AR_SVG('<rect x="3.5" y="3.5" width="17" height="17" rx="2"/><path d="M3.5 9h17M3.5 14.5h17M9.5 9v11.5"/>')}ส่งออก Excel</button></div>` : ''}
      <div class="dvst"><small>บันทึกแล้ว</small><b>${nSaved}<i>/${HOURS.length} ชม.</i></b></div>
      ${myRole().id==='op' ? `<button type="button" class="btn primary dvedit" data-dvedit="${date}"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13 7l4 4"/></svg>แก้ไข</button>` : ''}
    </div>
    ${(qc || myRole().id==='ad') && !ro ? qcBarHtml(date) : ''}${opRetBar(date)}   <!-- แถบตรวจสอบ/ตีกลับ อยู่ใต้หัวเอกสาร (สลับ 21/12) -->
    ${docTimeline(date)}
    <div class="card" style="overflow:hidden">
      ${ro ? '' : docLegend(qc)}
      <div class="paperwrap xlwrap ${ro ? 'wdoc' : ''}">${qc ? xlQc(date) : xlTable(date)}</div>
      <div class="sumbox">${summaryHtml(date)}</div>
    </div>`;
  if ((myRole().id==='ad' && !ro) || myRole().id==='op') rowHistMark(el.querySelector('.paperwrap'), date);   /* ออฟฟิศ + พนักงาน (22/12): แถบประวัติการแก้ไขใต้แถวที่ถูกแก้ */   /* สามเหลี่ยมประวัติรายช่อง (ตาราง QC คอลัมน์ไม่ตรงกับ FIELDS จึงไม่ใส่) */
  window.scrollTo(0,0);
}
/* บันทึกไฟล์: บนลิงก์ claude.ai ใช้ระบบดาวน์โหลดของหน้าเว็บ · เปิดจากไฟล์ในเครื่องใช้ลิงก์ดาวน์โหลดปกติ */
let DL = null; const inArtifact = !!(window.claude && typeof window.claude.use === 'function');
if (inArtifact) window.claude.use('downloads').then(n=>{ DL = n; }).catch(()=>{});
async function saveFile(name, blob){
  if (inArtifact){
    if (!DL){ toast('ยังบันทึกไฟล์จากหน้านี้ไม่ได้ ลองใหม่อีกครั้ง หรือเปิดลิงก์ในเบราว์เซอร์บนคอมพิวเตอร์'); return; }
    try { await DL.save({ filename:name, data:blob }); toast('บันทึก '+name+' แล้ว'); }
    catch (err){ if (err && err.code==='declined') return; if (err && err.code==='rate_limited') return toast('มีหน้าต่างบันทึกเปิดอยู่ ลองใหม่อีกครั้ง'); toast('บันทึกไฟล์ไม่สำเร็จ'); }
    return;
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(a.href), 2000);
}
function loadJs(src){ return new Promise((ok,no)=>{ if (document.querySelector(`script[src="${src}"]`)) return ok(); const t = document.createElement('script'); t.src = src; t.onload = ok; t.onerror = no; document.head.appendChild(t); }); }
let pdfBusy = false;
/* PDF: สร้างไฟล์ A3 แนวนอนจากเอกสารใบ WIP1 (ตาราง + สรุป + ช่องลงนาม) */
async function exportPdf(date){
  if (!inArtifact) return printPdf(date);
  if (pdfBusy) return; pdfBusy = true; toast('กำลังสร้างไฟล์ PDF…');
  const host = document.createElement('div'); host.className = 'wdoc';   /* PDF: เอกสารสีขาว เหลือแค่ตัวแดง */
  host.style.cssText = 'position:absolute;left:-100000px;top:0;background:#fff;padding:24px;display:inline-block';
  host.innerHTML = `${xlTable(date)}<div style="margin-top:10px;border:1px solid #000;padding:8px 12px;font:15px 'Plex Thai';color:#000">${summaryText(date)}</div>
    <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:60px;margin-top:50px;font:15px 'Plex Thai';text-align:center;color:#000"><div style="border-top:1px solid #000;padding-top:6px">ผู้บันทึก</div><div style="border-top:1px solid #000;padding-top:6px">ผู้ทบทวน</div><div style="border-top:1px solid #000;padding-top:6px">หัวหน้าแผนก</div></div>`;
  document.body.appendChild(host);
  try {
    await loadJs('https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js');
    await loadJs('https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js');
    const cv = await html2canvas(host, { scale:2, backgroundColor:'#fff', useCORS:true });
    const pdf = new window.jspdf.jsPDF({ orientation:'landscape', unit:'mm', format:'a3' });
    const W = 420-16, H = 297-16, h = cv.height * W / cv.width;
    if (h <= H) pdf.addImage(cv, 'JPEG', 8, 8, W, h, undefined, 'FAST');
    else { const sl = Math.floor(cv.width * H / W); for (let y = 0, i = 0; y < cv.height; y += sl, i++){ const c = document.createElement('canvas'); c.width = cv.width; c.height = Math.min(sl, cv.height-y); c.getContext('2d').drawImage(cv, 0, -y); if (i) pdf.addPage(); pdf.addImage(c, 'JPEG', 8, 8, W, c.height*W/cv.width, undefined, 'FAST'); } }
    await saveFile(`WIP1_${docCode()}_${date}.pdf`, pdf.output('blob'));
  } catch (e){ toast('สร้าง PDF ไม่สำเร็จ'); }
  finally { host.remove(); pdfBusy = false; }
}
function printPdf(date){
  $('#print').innerHTML = `${xlTable(date)}<div class="sum">${summaryText(date)}</div>
    <div class="sign"><div>ผู้บันทึก</div><div>ผู้ทบทวน</div><div>หัวหน้าแผนก</div></div>`;
  const t = document.title; document.title = `WIP1_${docCode()}_${date}`;
  window.print();
  setTimeout(()=>{ document.title = t; }, 800);
}

