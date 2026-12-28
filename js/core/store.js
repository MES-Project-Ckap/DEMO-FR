/* =====================================================================
   WIP1 DEMO · ข้อมูลเก็บใน localStorage ของเบราว์เซอร์เครื่องนี้
   ===================================================================== */
const KEY = 'ckap-wip1-demo-v5';
const mem = {};
const ls = {
  get(k){ try { return localStorage.getItem(k); } catch(e){ return mem[k] ?? null; } },
  set(k,v){ try { localStorage.setItem(k,v); } catch(e){ mem[k]=v; } },
  del(k){ try { localStorage.removeItem(k); } catch(e){ delete mem[k]; } }
};
const HOURS = [8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,0,1,2,3,4,5,6,7].map(h=>String(h).padStart(2,'0')+':00');
const SAMPLE_DATE = '2026-10-01';

const DEFAULT_SETTINGS = {
  ds245Min:'37', phsvMin:'5', phsvMax:'6', phspStd:'5.7', phqcMin:'5', phqcMax:'6', diffMax:'0.25',
  glsMin:'35.0', glsMax:'35.5', othMin:'36.0', othMax:'36.5',
  crit:{ ds245:'3', phqc:'3', enzyme:'3', ds104:'3', recCount:'4', recHours:'4' },
  action:{
    ds245:'แผนก FR Alarm Operate ST ให้แก้ไข', phqc:'-',
    enzyme:'หัวหน้ากะ Alarm → Operate FR เข้าควบคุมผู้ Dosing Enzyme · หากเกิน 2 ครั้ง/กะ ให้แจ้งหัวหน้าแผนก',
    ds104:'แผนก QC Alarm → Operate FR ให้แก้ไข · หากเกิน 2 ครั้ง/กะ ให้แจ้งหัวหน้าแผนก', rec:'-'
  },
  brands:[{name:'Super AA 3.0T',k:'0.09',dosage:'0.2'},{name:'Liquozymes STD 2X',k:'0.07',dosage:'0.17'},{name:'Alpha amylase',k:'0.09',dosage:'0.2'}],
  targets:['GLS','Others'],
  materials:['หัวมันสำปะหลัง','แป้งมันสำปะหลัง'],
  sim:{ on:false, date:'', time:'', setAt:0 }
};

/* ข้อมูลจากไฟล์ WIP1-3 แก้ไข 09-12-69.xlsx (ชีต WIP1 วันผลิต 2026-10-01) */
function sampleDoc(){
  const raw = [
    ['08:00','134009.80','134024.30','37.24','1.16729','5.5','', '51','49','5.89','142175.09','142190.09','36.10','1.16316'],
    ['09:00','134024.30','134038.60','38.120','1.17386','5.70','5.4','49','48','8','142190.09','142205.09','36','1.16263'],
    ['10:00','134038.60','134053.50','37.970','1.17306','5.60','', '48','47','8.5','142205.09','142220.09','35.60','1.16055'],
    ['11:00','134053.50','134066.80','37.620','1.16962','5.60','5.6','47','45','8.6','142220.09','142235.09','35.20','1.15847'],
    ['12:00','134066.80','134082','37.970','1.17306','5.60','', '45','44','8.8','142235.09','142250.09','36.20','1.16369'],
    ['13:00','134082','134096','37.970','1.17306','5.70','5.9','44','43','8.2','142250.09','142265.09','36.30','1.16422'],
    ['14:00','134096','134098.10','36.220','1.16380','5.70','', '41','41','8.4','142265.09','142280','26.40','1.11447'],
  ];
  const rows = {};
  for (const r of raw) rows[r[0]] = { m1s:r[1], m1e:r[2], ds245:r[3], sg245:r[4], phsv:r[5], phsp:'5.7', phqc:r[6], flow103:'15',
    brand:'Super AA 3.0T', dosage:'0.2', k:'0.09', aaBefore:r[7], aaAfter:r[8],
    lvl104:r[9], flow104:'15', m2s:r[10], m2e:r[11], target:'Others', ds104:r[12], sg104:r[13], sacNo:'001',
    recStatus:'Normal', recorder:'สมชาย ใจดี', runStart:r[0].slice(0,2)+':00', runEnd:HOURS[(HOURS.indexOf(r[0])+1)%24], _by:'op1', _savedAt:`${SAMPLE_DATE}T${r[0].slice(0,2)}:50:00` };
  return { date:SAMPLE_DATE, rows, source:'excel' };
}

let store = load();
/* แต่ละแท็บจำคนที่ล็อกอินของตัวเอง: เปิด QC กับพนักงานคนละแท็บได้ (ข้อมูลใช้ชุดเดียวกัน) */
const TAB = KEY + '-tab';
const tabMe = () => { try { sessionStorage.setItem(TAB, JSON.stringify([store.user, !!store.login])); } catch(e){} };
try { const t = ls.get(KEY) && JSON.parse(sessionStorage.getItem(TAB)); if (t){ store.user = t[0]; store.login = t[1]; } } catch(e){}
function load(){
  try { const s = JSON.parse(String(ls.get(KEY)).replace(/ออฟฟิศ(?= · | เดโม \d)|(?<="|แอดมิน \()ออฟฟิศ(?="|\))|(?<=ก่อนส่ง|WIP1 ให้)ออฟฟิศ/g, 'พนักงานสำนักงาน'));   /* 23/12 เปลี่ยนคำเรียกตำแหน่ง: ข้อมูลที่บันทึกไว้ก่อนหน้าใช้คำเดิม */ if (s && s.docs){ s.settings = Object.assign(structuredClone(DEFAULT_SETTINGS), s.settings); s.hand = s.hand || {}; s.user = s.user || 'op1'; return s; } } catch(e){}
  return { docs:{ [SAMPLE_DATE]: sampleDoc() }, settings: structuredClone(DEFAULT_SETTINGS), user:'op1',
    hand:{ [SAMPLE_DATE+'|A']: { by:'สมชาย ใจดี', at:`${SAMPLE_DATE}T16:02:00`, note:'14:00 %DS T104 ต่ำ (26.40) แจ้ง QC แล้ว · 15:00 หยุดเดินเครื่องล้างไลน์ ไม่ได้บันทึก' } } };
}
function save(){ try { histSnap(); } catch(_){} try { qcSync(); } catch(_){} tabMe(); ls.set(KEY, JSON.stringify(store)); }   /* histSnap: เก็บประวัติการตีกลับไว้ก่อนระบบลบเมื่อแก้เสร็จ */
/* ผู้ใช้ที่เข้าระบบ (เดโม: สลับได้จากกล่องชื่อด้านล่างเมนู) · ใช้ลงชื่อผู้บันทึก/ผู้ทบทวนอัตโนมัติ */
const ROLES = [
  {id:'op', name:'พนักงาน',     desc:'บันทึกผลผลิตรายชั่วโมง', views:['dash','entry','hand'], start:'entry', icon:'<path d="M4 20h4L19 9l-4-4L4 16z"/>'},
  {id:'sh', name:'หัวหน้ากะ',    desc:'ดูแลกะ ส่ง/รับกะ ตั้งค่า', views:['home','biz','entry','hand','dash','sum','settings'], icon:'<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>'},
  {id:'hd', name:'หัวหน้าแผนก',  desc:'ภาพรวม เอกสาร ตั้งค่า', views:['home','biz','sum','dash','hand','settings'], icon:'<path d="M3 21h18M5 21V8l7-5 7 5v13"/><path d="M9 21v-6h6v6"/>'},
  {id:'qc', name:'QC',          desc:'บันทึกผลตรวจคุณภาพ', views:['qc'], start:'qcdocs', icon:'<path d="M10 3v6l-5 9a2 2 0 0 0 1.7 3h10.6a2 2 0 0 0 1.7-3l-5-9V3M9 3h6"/>'},
  /* หัวหน้า QC (qh) เอาออก 22/12 ตามงานเพื่อน (qc.js): เอกสาร QC เหลือ QC → หัวหน้าแผนก QC */
  {id:'qm', name:'หัวหน้าแผนก QC', desc:'อนุมัติเอกสาร QC', views:['qc'], start:'qcreview', icon:'<circle cx="12" cy="8" r="5"/><path d="M8.5 12.5 7 22l5-3 5 3-1.5-9.5"/>'},
];
const USERS = [ {id:'op1',name:'สมชาย ใจดี',role:'พนักงาน',r:'op',sh:'A'}, {id:'op2',name:'วิไล รักงาน',role:'พนักงาน',r:'op',sh:'B'}, {id:'op3',name:'ณัฐพล มั่นคง',role:'พนักงาน',r:'op',sh:'C'},
  {id:'sh1',name:'ประเสริฐ ตั้งใจ',role:'หัวหน้ากะ',r:'sh'}, {id:'sh2',name:'กมลชนก ศรีสุข',role:'หัวหน้ากะ',r:'sh'},
  {id:'hd1',name:'อรุณี วงศ์ใหญ่',role:'หัวหน้าแผนก',r:'hd'},
  {id:'qc1',name:'พิมพ์ชนก แก้วใส',role:'QC',r:'qc',sh:'A'}, {id:'qc2',name:'ธีรวัฒน์ บุญมา',role:'QC',r:'qc',sh:'B'}, {id:'qc3',name:'ศิริพร ทองดี',role:'QC',r:'qc',sh:'C'},
  {id:'qm1',name:'วรรณา ศักดิ์ดี',role:'หัวหน้าแผนก QC',r:'qm'} ];
const DEMO_PIN = '1234';
const myRole = () => ROLES.find(r=>r.id===me().r) || ROLES[0];
/* ส่วนเสริมจากไฟล์แยก: head.js → window.HEAD_EXT · qc.js → window.QC_EXT
   รูปแบบ = { init(), views:[{id,label,icon,roles,render(el)}], home(el) (HEAD เท่านั้น), page(el) (QC: วาดหน้า "ผลตรวจ QC") } */

/* รหัสเอกสาร / Rev. / วันที่มีผล ของฟอร์ม WIP1 (แก้ได้ที่เมนู จัดการฟอร์มเอกสาร) */
const wipForm = () => ((store.adm && store.adm.forms) || []).find(f=>f.id==='wip1') || { code:'F-FR-XXX', rev:'00', eff:'2026-12-01' };
const docCode = () => wipForm().code || 'F-FR-XXX';
const wipOff = () => wipForm().on===false;   /* ออฟฟิศปิดใช้งานฟอร์ม WIP1 → บันทึก/แก้ไขข้อมูลไม่ได้ */
const docRevGen = f => `Rev. ${f.rev || '00'}${f.eff ? ' · มีผล ' + fmtDate(f.eff) : ''}`;
const docRevTxt = () => { const f = wipForm(); return f.revTxt!=null ? f.revTxt : docRevGen(f); };
function refreshDocCode(){ const m = document.querySelector('#pageMeta .mono'); if (m) m.textContent = docCode(); }
