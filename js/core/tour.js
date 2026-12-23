/* ===== สอนใช้งาน: เลือกเฉพาะจุดได้ · ดูทั้งหน้า · หรือดูเรื่องหลักตามลำดับ =====
   TOUR[บทบาท] = [{ v:เมนู, n:ชื่อเมนู, d:หน้านี้ใช้ทำอะไร, p:[จุด] }]
   จุด = { t:หัวข้อ, d:คำอธิบาย, s:ตัวที่จะชี้ (CSS), all:ครอบทุกตัวที่เจอ, go:เปิดหน้าจอให้พร้อมก่อนชี้, na:ข้อความเมื่อยังไม่มีให้ชี้, core:เรื่องหลัก } */
const tClick = q => { const e = [...document.querySelectorAll(q)].find(x=>x.offsetParent); if (e) e.click(); return !!e; };
const tForm = () => { if (etab!==0 && !editing && !dirty){ etab = 0; renderEntry(); } };
const tHdList = v => () => { if ($(`#v-${v} [data-hback]`)){ tClick(`#v-${v} [data-hback]`); tClick('#hvPop [data-hleave]'); } };                     /* กลับไปหน้ารายการของหัวหน้า */
const tHdDoc = (v, tab) => () => { if ($(`#v-${v} [data-hback]`)) return; tClick(`#v-${v} [data-htab="${tab}"]`); tClick(`#v-${v} [data-hopen] .btn`); };   /* เปิดใบแรกให้ดูปุ่มจริง */
const tAdDoc = () => { if (view==='docs' && !adArch && $('[data-qcchk]')) return; const x = homeDocs().find(x=>adJobOf(x,'rv')) || homeDocs().find(x=>x.hsent); if (x){ setView('docs'); viewDoc(x.dt); } };
const tArDoc = () => { if (view==='docs' && adArch) return; tClick('#adTrk [data-arg]'); tClick('#adTrk .arvw [data-view]'); };
const tNoDoc = 'ตอนนี้ยังไม่มีใบให้เปิดดู ปุ่มนี้จะขึ้นเมื่อมีเอกสารมาถึงขั้นของคุณ';
const TOUR_HAND = { v:'hand', n:'ส่งกะ', d:'บันทึกส่งมอบงานระหว่างกะ (F-FR-19) เขียนให้กะถัดไปก่อนออกกะ', p:[
  { t:'สิ่งที่ทำวันนี้', core:1, s:'#v-hand .hlc.ok', d:'เขียนงานที่ทำเสร็จในกะนี้ ทีละรายการ กด <b>+ เพิ่มรายการ</b> ถ้ามีหลายเรื่อง', na:'ช่องนี้จะขึ้นหลังกดรับกะ และถึงกะของคุณ' },
  { t:'งานค้าง / งานที่ต้องทำต่อ', core:1, s:'#v-hand .hlc.go', d:'เรื่องที่อยากฝากกะถัดไปให้ทำต่อหรือเฝ้าดู', na:'ช่องนี้จะขึ้นหลังกดรับกะ และถึงกะของคุณ' },
  { t:'กดส่งกะ', core:1, s:'#v-hand [data-hsend]', d:'เขียนครบแล้วกดปุ่มนี้ <b>ก่อนออกกะ</b> ส่งแล้วยังแก้ได้จนกว่ากะถัดไปจะรับ', na:'ปุ่มนี้จะขึ้นหลังกดรับกะ และถึงกะของคุณ' },
  { t:'รับกะ', s:'#v-hand [data-hrecv]', d:'เข้าระบบแล้วจะมาหน้านี้ก่อน อ่านบันทึกของกะก่อน แล้วกด <b>รับกะ</b>', na:'ปุ่มนี้จะขึ้นเมื่อกะก่อนส่งกะมาแล้ว และถึงกะของคุณ' },
  { t:'ลืมส่งกะ', s:'#v-hand [data-hlate]', d:'กด <b>ส่งกะย้อนหลัง</b> เลือกวันที่ลืม แล้วใส่เหตุผล ปุ่มจะเป็นสีเหลืองพร้อมตัวเลขเมื่อมีกะที่ยังไม่ได้ส่ง' } ] };
const TOUR_SUM = { v:'sum', n:'แดชบอร์ด', d:'ภาพรวมผลผลิต ค่าที่เกินเกณฑ์ และการบันทึกของแต่ละกะ', p:[
  { t:'เลือกวันผลิต', s:'#sumDate', d:'เปลี่ยนวันเพื่อดูผลของวันอื่น ตัวเลขทั้งหน้าจะเปลี่ยนตาม' },
  { t:'ตัวเลขสรุป', core:1, s:'#v-sum .hv-kp', d:'น้ำแป้งเข้า น้ำแป้งจ่ายออก และ %Yield ของวัน <b>ตัวแดง</b> = อยู่นอกช่วงปกติ' },
  { t:'ส่งออก PDF', s:'#v-sum [data-hdpdf]', d:'บันทึกแดชบอร์ดของวันที่เลือกเป็นไฟล์ PDF' } ] };
const tQcReview = (nm, act) => [
  { t:'การ์ดสรุป', core:1, s:'#v-qcreview .hstats', d:`บอกจำนวนเอกสารที่${nm} ที่ผ่านแล้ว และที่ตีกลับ กดการ์ดเพื่อดูเฉพาะกลุ่มนั้น` },
  { t:'ค้นหาเอกสาร', s:'#v-qcreview .htools', d:'พิมพ์วันที่หรือชื่อผู้ส่ง หรือเลือกเป็นรายวัน รายเดือน รายปี หรือกำหนดเอง' },
  { t:'เปิดเอกสาร', core:1, s:'#v-qcreview button[data-rqopen]', d:`กด <b>ลูกศร</b> ท้ายแถวเพื่อเปิดดูผลตรวจก่อน${act}`, na:tNoDoc } ];
const tQcDoc = act => ({ v:'qc', n:'ผลตรวจ QC', d:`ดูผลตรวจทั้งวัน แล้ว${act}หรือตีกลับ`, p:[
  { t:`ปุ่ม${act}`, core:1, s:'#v-qc .qs [data-qsact]:not([data-qsact="returned"])', d:`ดูตัวเลขในตารางให้ครบก่อน แล้วกดปุ่มนี้เพื่อ${act}`, na:tNoDoc },
  { t:'ตีกลับ', s:'#v-qc [data-qsact="returned"]', d:'ถ้ามีจุดที่ต้องแก้ กดตีกลับและใส่เหตุผล เอกสารจะกลับไปให้แก้แล้วส่งมาใหม่', na:tNoDoc } ] });
const TOUR = {
  op: [
    { v:'entry', n:'บันทึกการผลิต', d:'กรอกข้อมูลเอกสาร WIP1 <b>ทุกต้นชั่วโมง</b> ที่หน้านี้', p:[
      { t:'เลือกชั่วโมง', core:1, s:'#hrDd', d:'ปกติระบบเปิดชั่วโมงปัจจุบันให้ ถ้าลืมบันทึกชั่วโมงก่อน กดเลือกที่นี่แล้วกรอกย้อนหลังได้ ต้องใส่เหตุผลด้วย' },
      { t:'กรอก 5 ขั้นตามลำดับ', core:1, s:'#etabs', go:tForm, d:'T103 → เอนไซม์ → T104 → Recirculation → ลงชื่อ<br>ใต้ชื่อแต่ละขั้นบอกว่ากรอกครบหรือยัง', na:'ชั่วโมงนี้บันทึกแล้ว แถบนี้จะขึ้นตอนกรอกหรือแก้ไข' },
      { t:'ช่องสีเทา ไม่ต้องกรอก', core:1, s:'#formArea .f.sys', go:tForm, d:'ช่องพื้นเทาระบบคำนวณหรือดึงค่ามาให้เอง กรอกเฉพาะช่องพื้นขาว', na:'ชั่วโมงนี้บันทึกแล้ว ช่องนี้จะขึ้นตอนกรอกหรือแก้ไข' },
      { t:'เลขมิเตอร์เริ่มต้น', s:'#formArea .frow:has([data-k="m1s"])', go:tForm, d:'ระบบดึงเลขสิ้นสุดของชั่วโมงก่อนมาใส่ให้ กรอกแค่เลข<b>สิ้นสุด</b> ถ้าเลขเริ่มต้นไม่ตรงหน้างานแก้ได้', na:'ชั่วโมงนี้บันทึกแล้ว ช่องนี้จะขึ้นตอนกรอกหรือแก้ไข' },
      { t:'ปุ่มต่อไป / บันทึก', core:1, s:'#formArea .btn.big.primary', d:'กดไปทีละขั้น ขั้นสุดท้ายจะเป็นปุ่ม <b>บันทึกข้อมูล</b> ตรวจตัวเลขอีกครั้งแล้วกดยืนยัน', na:'ชั่วโมงนี้บันทึกแล้ว ปุ่มนี้จะขึ้นตอนกรอกหรือแก้ไข' },
      { t:'แก้ไขชั่วโมงที่บันทึกแล้ว', s:'#btnEdit', d:'กดแก้ไขแล้วใส่หมายเหตุการแก้ไข ช่องที่แก้จะเป็น<b>สีเหลือง</b>ในเอกสาร', na:'เลือกชั่วโมงที่บันทึกแล้วจากปุ่ม <b>เลือกชั่วโมง</b> จะเห็นปุ่มแก้ไขมุมขวาบน ช่องที่แก้จะเป็น<b>สีเหลือง</b>ในเอกสาร' },
      { t:'ตัวอย่างเอกสาร', core:1, s:'#entryPaper', d:'หน้าตาเหมือนเอกสารจริง อัปเดตทันทีที่บันทึก<br><b>ช่องแดง</b> = ค่าเกินเกณฑ์ · <b>ช่องเหลือง</b> = แก้ไขหรือบันทึกย้อนหลัง' },
      { t:'สรุปความผิดปกติ', s:'#v-entry .sumbox', d:'บอกว่าค่าไหนเกินเกณฑ์กี่ครั้ง และต้องแจ้งใครหรือทำอะไรต่อ' } ] },
    { v:'dash', n:'เอกสาร WIP1', d:'ดูเอกสารของแต่ละวัน และกลับไปแก้ไขได้', p:[
      { t:'การ์ดสรุป', core:1, s:'#hStats', d:'กดการ์ดไหน ตารางด้านล่างจะแสดงเอกสารของการ์ดนั้นครบทุกวัน' },
      { t:'ค้นหาและเลือกช่วงเวลา', s:'#v-dash>.hpanel .htools', d:'พิมพ์วันที่ หรือเลือกเป็นรายวัน รายเดือน รายปี หรือกำหนดเอง' },
      { t:'เปิดดูและแก้ไข', core:1, s:'#hTable .dact', d:'กด <b>ลูกศร</b> เพื่อเปิดเอกสาร แล้วกด <b>แก้ไข</b> ที่มุมขวาบนของเอกสาร ใช้กับเอกสารวันก่อนได้ด้วย' },
      { t:'เอกสารถูกตีกลับ', core:1, s:'#hStats [data-ht="ret"]', d:'ถ้ามีตัวเลขที่การ์ดนี้ แปลว่าหัวหน้างานให้แก้ เปิดเอกสารจะเห็นแถบแดงบอกชั่วโมงและเหตุผล กด <b>แก้ชั่วโมงนี้</b> ได้เลย' } ] },
    TOUR_HAND ],
  sh: [
    { v:'review', n:'งานรอตรวจ / รอส่ง', d:'ตรวจเอกสาร WIP1 ที่พนักงานบันทึก แล้วส่งให้พนักงานสำนักงาน', p:[
      { t:'การ์ดสรุป', core:1, s:'#v-review .hstats', go:tHdList('review'), d:'รอตรวจ → ตรวจครบ รอส่ง → ส่งแล้ว และใบที่<b>ตีกลับ</b> กดการ์ดเพื่อดูเฉพาะกลุ่มนั้น' },
      { t:'ค้นหาเอกสาร', s:'#v-review .htools', go:tHdList('review'), d:'พิมพ์วันที่ หรือเลือกเป็นรายวัน รายเดือน รายปี หรือกำหนดเอง' },
      { t:'เปิดใบ', s:'#v-review [data-hopen] .btn', go:()=>{ tHdList('review')(); tClick('#v-review [data-htab="todo"]'); }, d:'กด <b>ลูกศร</b> เพื่อดูตัวเลขทั้งใบ', na:tNoDoc },
      { t:'ดูหรือแก้ค่าทีละแถว', s:'#v-review tr[data-hrow2]', go:tHdDoc('review','todo'), d:'กดที่ช่องในตาราง หน้าต่างจะเด้งไปที่ช่องนั้น ถ้าค่าผิดแก้ได้เลย และต้องใส่หมายเหตุการแก้ไข', na:tNoDoc },
      { t:'ตรวจทั้งใบ', core:1, s:'#v-review [data-hshall]', go:tHdDoc('review','todo'), d:'ดูครบแล้วกด <b>ตรวจสอบ</b> ครั้งเดียว ระบบลงชื่อคุณให้ทุกแถวที่รอตรวจ', na:tNoDoc },
      { t:'ตีกลับให้พนักงานแก้', core:1, s:'#v-review [data-hshall]', go:tHdDoc('review','todo'), d:'กด <b>ตรวจสอบ</b> แล้วเลือก <b>ตีกลับให้พนักงาน</b> เลือกแถวที่ต้องแก้และใส่เหตุผล พนักงานจะเห็นทันทีว่าต้องแก้ชั่วโมงไหน', na:tNoDoc },
      { t:'ส่งให้พนักงานสำนักงาน', core:1, s:'#v-review [data-hsend]', go:tHdDoc('review','done'), d:'ตรวจครบทั้งใบแล้วกดส่ง', na:'ปุ่มส่งจะขึ้นแทนปุ่มตรวจ เมื่อตรวจครบทุกแถวในใบแล้ว' } ] },
    TOUR_HAND, TOUR_SUM ],
  hd: [
    { v:'sign', n:'งานรอตรวจ', d:'ตรวจเอกสาร WIP1 ขั้นสุดท้าย หลังออฟฟิศส่งต่อมาให้', p:[
      { t:'การ์ดสรุป', core:1, s:'#v-sign .hstats', go:tHdList('sign'), d:'รอตรวจ ตรวจแล้ว และใบที่คุณ<b>ตีกลับ</b>ไปแล้วยังไม่กลับมา กดการ์ดเพื่อดูเฉพาะกลุ่มนั้น' },
      { t:'ค้นหาเอกสาร', s:'#v-sign .htools', go:tHdList('sign'), d:'พิมพ์วันที่ หรือเลือกเป็นรายวัน รายเดือน รายปี หรือกำหนดเอง' },
      { t:'เปิดใบ', s:'#v-sign [data-hopen] .btn', go:()=>{ tHdList('sign')(); tClick('#v-sign [data-htab="hd"]'); }, d:'กด <b>ลูกศร</b> เพื่อดูตัวเลขทั้งใบ', na:tNoDoc },
      { t:'ตรวจ', core:1, s:'#v-sign [data-hsignopen]', go:tHdDoc('sign','hd'), d:'ดูครบแล้วกด <b>ตรวจสอบ</b> แล้วเลือก <b>ตรวจสอบสำเร็จ · บันทึก</b> ใบนี้ถือว่าจบ แก้ไขไม่ได้อีก', na:tNoDoc },
      { t:'ตีกลับให้หัวหน้างาน', core:1, s:'#v-sign [data-hsignopen]', go:tHdDoc('sign','hd'), d:'กด <b>ตรวจสอบ</b> แล้วเลือก <b>ตีกลับเอกสาร</b> เลือกแถวที่ต้องแก้และใส่เหตุผล ใบจะกลับไปที่หัวหน้างาน', na:tNoDoc },
      { t:'ส่งออก PDF / Excel', s:'#v-sign .dvex', all:1, go:tHdDoc('sign','hd'), d:'บันทึกเอกสารใบนี้เป็นไฟล์', na:tNoDoc } ] },
    TOUR_SUM ],
  ad: [
    { v:'dash', n:'ตรวจและติดตามเอกสาร', d:'ตรวจเอกสาร WIP1 และผลตรวจ QC แล้วส่งต่อให้หัวหน้าแผนก', p:[
      { t:'การ์ดสรุป', core:1, s:'#adTrk>.hstats', d:'กดการ์ดไหน ตารางจะแสดงเอกสารของการ์ดนั้นครบทุกวัน' },
      { t:'ค้นหาและกรอง', s:'#adTrk .htools', d:'เลือกดูเฉพาะ WIP1 หรือผลตรวจ QC และเลือกช่วงวันที่ได้' },
      { t:'ตีกลับ', s:'#adTrk [data-atjob="ret"]', d:'เอกสารที่ถูกตีกลับและยังรอแก้ ดูได้ว่าตีกลับให้ใคร พอแก้เสร็จส่งกลับมา จะย้ายไปอยู่ที่รอตรวจเอง' },
      { t:'ประวัติ', s:'#adTrk [data-atjob="hist"]', d:'ดูว่าใครแก้ไขหรือบันทึกย้อนหลังเมื่อไร พร้อมหมายเหตุ และการตีกลับทั้งหมด พร้อมสถานะ รอแก้ / แก้แล้ว' },
      { t:'เปิดเอกสาร', core:1, s:'#adTrk .dact', go:()=>{ tClick('#adTrk [data-atjob="rv"]'); if (!document.querySelector('#adTrk .dact')) tClick('#adTrk [data-atjob="done"]'); }, d:'กดปุ่ม <b>ลูกศร</b> ท้ายแถวเพื่อเปิดเอกสาร', na:tNoDoc },
      { t:'ตรวจสอบเอกสาร', core:1, s:'[data-qcchk]', go:tAdDoc, d:'ระบบช่วยหาค่าที่เกินเกณฑ์และช่องที่ยังไม่กรอก ตรวจแล้วส่งต่อให้หัวหน้าแผนกได้เลย ถ้ามีจุดต้องแก้ กด <b>ตีกลับเอกสาร</b> ในหน้าต่างตรวจ', na:tNoDoc } ] },
    { v:'sum', n:'งานบันทึก', d:'หน้านี้อยู่ระหว่างทำ ยังไม่มีข้อมูล', p:[] },
    { v:'arch', n:'คลังเอกสาร', d:'ดูเอกสารย้อนหลัง ส่งออกไฟล์ และสั่งพิมพ์', p:[
      { t:'เลือกเอกสาร', core:1, s:'#adTrk .atiles', d:'กดการ์ดเพื่อดูรายการเอกสารทุกวัน มีทั้งเอกสาร WIP1 และประวัติการส่งรับกะของพนักงานกับหัวหน้างาน' },
      { t:'ดูเต็มหน้า / พิมพ์', core:1, s:'#adTrk .seg.asw', d:'สลับมาหน้านี้เพื่อพิมพ์หลายใบพร้อมกัน เลือกเป็นวัน สัปดาห์ เดือน หรือปี' },
      { t:'ส่งออก PDF / Excel', s:'.dvex', go:tArDoc, d:'เปิดเอกสารแล้วกดปุ่มมุมขวาบนเพื่อบันทึกเป็นไฟล์', na:tNoDoc } ] },
    { v:'forms', n:'จัดการฟอร์มเอกสาร', d:'ดูแลแบบฟอร์มที่ใช้ในระบบ', p:[
      { t:'การ์ดสรุป', s:'.fmstats', d:'จำนวนฟอร์มที่ใช้งาน ร่าง และปิดใช้งาน กดการ์ดเพื่อกรอง' },
      { t:'เพิ่มฟอร์ม', s:'#v-forms [data-adfadd]', d:'สร้างแบบฟอร์มใหม่ ฟอร์มจะเป็น<b>ร่าง</b>จนกว่าจะเปิดใช้งาน' },
      { t:'เปิด / ปิดใช้งาน', core:1, s:'#v-forms .fsw', d:'ปิดฟอร์ม WIP1 แล้วพนักงานจะบันทึกไม่ได้จนกว่าจะเปิดอีกครั้ง' },
      { t:'ดู แก้ไข ลบ', core:1, s:'#v-forms .dact', d:'<b>ดินสอ</b> = แก้ชื่อ เลข Rev. วันที่มีผล และตารางในฟอร์ม' } ] } ],
  qc: [
    { v:'qcdocs', n:'เอกสาร QC', d:'รายการเอกสารผลตรวจของคุณแต่ละวัน', p:[
      { t:'เริ่มบันทึกวันนี้', core:1, s:'#v-qcdocs .qd-new', d:'กดเพื่อเปิดเอกสารของวันนี้และกรอกผลตรวจ' },
      { t:'การ์ดสรุป', core:1, s:'#v-qcdocs .hstats', d:'ใบทั้งหมด ยังไม่กรอก ส่งแล้ว และถูกตีกลับ กดการ์ดเพื่อดูเฉพาะกลุ่มนั้น' },
      { t:'ค้นหาเอกสาร', s:'#v-qcdocs .htools', d:'พิมพ์วันที่ หรือเลือกเป็นรายวัน รายเดือน รายปี หรือกำหนดเอง' },
      { t:'เปิดเอกสาร', core:1, s:'#v-qcdocs button[data-qdopen]', d:'กด <b>ลูกศร</b> ท้ายแถวเพื่อเปิดเอกสารไปกรอกหรือดูผลตรวจ' } ] },
    { v:'qc', n:'ผลตรวจ QC', d:'กรอกผลตรวจตามรอบ แล้วส่งให้หัวหน้า QC', p:[
      { t:'เลือกชั่วโมงที่ตรวจ', core:1, s:'#v-qc .qf-nav', d:'มีเฉพาะชั่วโมงที่เป็นรอบตรวจ กดลูกศรเพื่อเลื่อนไปรอบก่อนหรือถัดไป' },
      { t:'เลือกจุดตรวจ', core:1, s:'#v-qc .qs-steps', d:'กรอกทีละจุด เช่น T104 แล้วต่อด้วย U300 ใต้ชื่อบอกว่ากรอกแล้วหรือยัง', na:'ชั่วโมงนี้ไม่มีจุดที่ต้องตรวจ' },
      { t:'ไม่ได้ตรวจ', s:'#v-qc .qp-tgw', d:'ถ้ารอบนั้นไม่ได้ตรวจ กด <b>ไม่ได้ตรวจ</b> แทนการเว้นว่าง', na:'ชั่วโมงนี้ไม่มีจุดที่ต้องตรวจ' },
      { t:'กรอกค่าที่ตรวจ', core:1, s:'#v-qc .qp-g', d:'ตัวเลขมุมขวาของช่องคือเกณฑ์', na:'ชั่วโมงนี้ไม่มีจุดที่ต้องตรวจ' },
      { t:'บันทึกผล', core:1, s:'#v-qc [data-qcsave]', d:'กรอกเสร็จแล้วกดบันทึก ตารางด้านล่างจะอัปเดตทันที', na:'ชั่วโมงนี้ไม่มีจุดที่ต้องตรวจ' },
      { t:'ส่งให้หัวหน้า QC', core:1, s:'#v-qc [data-qsact="sent"]', d:'กรอกครบตามรอบแล้วกดส่ง ถ้าปุ่มยังกดไม่ได้ ข้อความทางซ้ายจะบอกว่าขาดอะไร', na:'เอกสารวันนี้ส่งไปแล้ว' } ] },
    { v:'qcround', n:'ตั้งรอบตรวจ', d:'กำหนดว่าแต่ละจุดต้องตรวจชั่วโมงไหน', p:[
      { t:'ความถี่และรอบแรก', core:1, s:'#v-qcround .qr-g', d:'เลือกว่าตรวจทุกกี่ชั่วโมง และเริ่มรอบแรกกี่โมง ระบบจัดรอบทั้งวันให้' },
      { t:'เปิด / ปิดทีละชั่วโมง', s:'#v-qcround .qr-cs', d:'กดที่ตัวเลขชั่วโมงเพื่อเพิ่มหรือเอารอบนั้นออก' },
      { t:'บันทึกรอบตรวจ', s:'#v-qcround [data-qrsave]', d:'เลือกว่าจะใช้เฉพาะวันนี้หรือใช้ต่อไป แล้วกดบันทึก' } ] } ],
  qh: [ { v:'qcreview', n:'เอกสารรอตรวจสอบ', d:'เอกสารผลตรวจที่ QC ส่งมาให้ตรวจ', p:tQcReview('รอตรวจสอบ', 'ตรวจสอบ') }, tQcDoc('ตรวจสอบ') ],
  qm: [ { v:'qcreview', n:'เอกสารรออนุมัติ', d:'เอกสาร QC ที่ผ่านออฟฟิศแล้ว รอคุณอนุมัติขั้นสุดท้าย', p:tQcReview('รออนุมัติ', 'อนุมัติ') }, tQcDoc('อนุมัติ') ],
};
const tourPages = () => { const nav = [...document.querySelectorAll('.nav a[data-go]')].map(x=>x.dataset.go); return (TOUR[myRole().id] || []).filter(g=>canView(g.v)).sort((x,y)=>nav.indexOf(x.v)-nav.indexOf(y.v)); };   /* เรียงตามเมนูด้านซ้าย */
const tourHead = g => ({ v:g.v, n:g.n, s:`.nav a[data-go="${g.v}"]`, t:`หน้า${g.n}`, d:g.d });   /* จุดแรกของทุกหน้า: ชี้ที่เมนู */
const tourPts = g => [tourHead(g), ...g.p.map(p=>({ ...p, v:g.v, n:g.n }))];
const tourWhere = () => view==='docs' ? 'docs' : view==='adrec' ? 'sum' : view==='dash' && adArch ? 'arch' : view;
function tourCore(){   /* เรื่องหลักตามลำดับ (ขึ้นเองครั้งแรกที่เข้าใช้) */
  return [ { hi:1, t:'ยินดีต้อนรับ', d:`ทัวร์นี้พาดูเฉพาะเรื่องหลักของ<b>${esc(myRole().name)}</b> ทีละจุด<br>ถ้าอยากรู้แค่บางเรื่อง กด <b>เลือกเฉพาะจุด</b>` },
    ...tourPages().flatMap(g=>[tourHead(g), ...tourPts(g).filter(p=>p.core)]),
    { end:1, t:'พร้อมใช้งานแล้ว', d:'อยากดูเรื่องไหนอีก กดปุ่ม <b>สอนใช้งาน</b> ด้านบนได้ทุกเมื่อ เลือกดูเฉพาะจุดที่สงสัยได้' } ];
}
let tourI = -1, tourList = [], tourMode = 'core', tmPage = '';
function runTour(list, mode){ closeTourMenu(); tourList = list; tourMode = mode; tourI = 0; if (!$('#tour')) document.body.insertAdjacentHTML('beforeend', '<div id="tour"><div class="tblock"></div><div class="tspot none"></div><div class="tpop" role="dialog" aria-live="polite"></div></div>'); showTourStep(); }
function startTour(){ runTour(tourCore(), 'core'); }
function endTour(){ const t = $('#tour'); if (t) t.remove(); tourI = -1; store.tourSeen = store.tourSeen || {}; store.tourSeen[store.user] = true; save(); }
/* ---- หน้าต่างเลือกจุด ---- */
const tourVW = () => visualViewport ? { w:Math.min(innerWidth, visualViewport.width), h:Math.min(innerHeight, visualViewport.height) } : { w:innerWidth, h:innerHeight };   /* ขนาดที่ตาเห็นจริง (มือถือบางหน้ากว้างล้นจอ) */
function fitTourMenu(){ const m = $('#tourMenu'), v = tourVW(); if (m){ m.style.width = v.w+'px'; m.style.height = v.h+'px'; } }
addEventListener('resize', fitTourMenu);
function closeTourMenu(){ $('#tourMenu')?.remove(); }
function openTourMenu(pg){
  if (tourI >= 0) endTour(); closeTourMenu();
  const P = tourPages(); if (!P.length) return startTour();
  const w = tourWhere(), here = w==='docs' ? (adArch ? 'arch' : 'dash') : w; tmPage = [pg, here, P[0].v].find(v=>P.some(g=>g.v===v));
  document.body.insertAdjacentHTML('beforeend', '<div id="tourMenu"><div class="tmb" role="dialog" aria-modal="true" aria-labelledby="tmT"></div></div>');
  fitTourMenu(); drawTourMenu(here); $('#tourMenu .tmx').focus({ preventScroll:true });
}
function drawTourMenu(here){
  const P = tourPages(), g = P.find(x=>x.v===tmPage), b = $('#tourMenu .tmb'); if (here!==undefined) b.dataset.here = here; const hr = b.dataset.here;
  b.innerHTML = `<div class="tmh"><div><h3 id="tmT">สอนใช้งาน</h3><small>เลือกเฉพาะจุดที่อยากดู ระบบจะพาไปชี้ให้</small></div><button type="button" class="tmx" data-tm="x" aria-label="ปิด">×</button></div>
    <div class="tmc"><div class="tmp" role="tablist" aria-label="เลือกหน้า">${P.map(x=>`<button type="button" role="tab" aria-selected="${x.v===tmPage}" data-tmp="${x.v}"><span>${esc(x.n)}</span>${x.v===hr ? '<i>หน้านี้</i>' : ''}</button>`).join('')}</div>
      <div class="tml"><div class="tmd">${g.d}</div><div class="tmi">${g.p.map((p,i)=>`<button type="button" data-tmi="${i+1}"><b>${i+1}</b><span>${p.t}</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg></button>`).join('')}</div></div></div>
    <div class="tmf"><button type="button" class="btn" data-tm="core">ดูเรื่องหลักทุกหน้า</button>${g.p.length ? `<button type="button" class="btn primary" data-tm="page">ดูทั้งหน้านี้ (${g.p.length} จุด)</button>` : ''}</div>`;
}
document.addEventListener('click', e=>{
  const m = e.target.closest('#tourMenu'); if (!m) return;
  const p = e.target.closest('[data-tmp]'); if (p){ tmPage = p.dataset.tmp; drawTourMenu(); return m.querySelector(`[data-tmp="${tmPage}"]`).focus({ preventScroll:true }); }
  const g = tourPages().find(x=>x.v===tmPage), i = e.target.closest('[data-tmi]'); if (i) return runTour([tourPts(g)[+i.dataset.tmi]], 'one');
  const b = e.target.closest('[data-tm]');
  if (e.target===m || (b && b.dataset.tm==='x')){ closeTourMenu(); return $('#btnTour').focus({ preventScroll:true }); }
  if (b) return b.dataset.tm==='core' ? startTour() : runTour(tourPts(g).slice(1), 'page');
});
function tourTarget(st){ if (!st.s) return null; const els = [...document.querySelectorAll(st.s)].filter(e=>e.offsetParent); if (!els.length) return null;
  if (!st.all) return els[0].getBoundingClientRect(); const rs = els.map(e=>e.getBoundingClientRect());
  const l = Math.min(...rs.map(r=>r.left)), t = Math.min(...rs.map(r=>r.top)); return { left:l, top:t, width:Math.max(...rs.map(r=>r.right))-l, height:Math.max(...rs.map(r=>r.bottom))-t }; }
function placeTour(){
  if (tourI < 0) return; const st = tourList[tourI], spot = $('#tour .tspot'), pop = $('#tour .tpop'), r = tourTarget(st), pad = 6;
  const W = tourVW().w, H = tourVW().h, pw = pop.offsetWidth, ph = pop.offsetHeight;
  if (!r){ spot.className = 'tspot none'; spot.removeAttribute('style'); pop.style.left = (W-pw)/2+'px'; pop.style.top = (H-ph)/2+'px'; return; }
  const L = Math.max(4, r.left-pad), T = Math.max(4, r.top-pad), R = Math.min(W-4, r.left+r.width+pad), B = Math.min(H-4, r.top+r.height+pad);   /* กรอบไม่ล้นจอ (เป้าใหญ่ เช่น ตัวอย่างเอกสาร) */
  spot.className = 'tspot'; Object.assign(spot.style, { left:L+'px', top:T+'px', width:Math.max(0, R-L)+'px', height:Math.max(0, B-T)+'px' });
  let x, y;
  if (r.left + r.width + 16 + pw < W && r.width < 300){ x = r.left + r.width + 18; y = r.top; }          /* ขวาของเป้า (เมนู) */
  else if (r.top + r.height + 16 + ph < H){ x = r.left; y = r.top + r.height + 16; }                       /* ใต้เป้า */
  else if (r.top - ph - 16 > 0){ x = r.left; y = r.top - ph - 16; }                                         /* เหนือเป้า */
  else { x = (W-pw)/2; y = H - ph - 20; }
  pop.style.left = Math.max(12, Math.min(W-pw-12, x))+'px'; pop.style.top = Math.max(12, Math.min(H-ph-12, y))+'px';
}
function showTourStep(){
  const st = tourList[tourI], n = tourList.length, last = tourI===n-1;
  if (st.v && canView(st.v) && tourWhere()!==st.v && !(st.go && tourWhere()==='docs')) setView(st.v);
  if (st.go){ try { st.go(); } catch(e){} }
  const el = st.s && [...document.querySelectorAll(st.s)].find(e=>e.offsetParent);
  $('#tour .tpop').innerHTML = `<div class="tn">${tourMode==='one' ? `<span>${esc(st.n)}</span>` : `<span>${tourI+1} / ${n}</span><span class="tbar"><i style="width:${Math.round((tourI+1)/n*100)}%"></i></span>`}</div>
    <h4>${st.t}</h4><p>${st.d}</p>${st.s && !el ? `<p class="tna">${st.na || 'ตอนนี้ยังไม่มีให้ดูบนหน้าจอ'}</p>` : ''}
    <div class="tact">${tourMode==='one' ? '<button class="btn" data-tour="menu">‹ เลือกจุดอื่น</button><span class="grow"></span><button class="btn primary" data-tour="done">เข้าใจแล้ว</button>'
      : `${st.hi ? '<button class="skip" data-tour="skip">ข้าม</button>' : last ? '' : '<button class="skip" data-tour="skip">ปิด</button>'}<span class="grow"></span>
      ${st.hi || last ? '<button class="btn" data-tour="menu">เลือกเฉพาะจุด</button>' : tourI>0 ? '<button class="btn" data-tour="prev">ย้อนกลับ</button>' : ''}<button class="btn primary" data-tour="next">${last ? (st.end ? 'เริ่มใช้งาน' : 'เสร็จแล้ว') : st.hi ? 'เริ่มเลย ›' : 'ถัดไป ›'}</button>`}</div>`;
  if (el){ const r = el.getBoundingClientRect(); if (r.height > tourVW().h - 300){ el.scrollIntoView({ block:'start' }); scrollBy(0, -90); } else if (r.top < 70 || r.bottom > tourVW().h - 40) el.scrollIntoView({ block:'center' }); }
  if (el){ const r = el.getBoundingClientRect(), v = tourVW(); if (r.top > v.h - 60 || r.bottom < 60) scrollBy(0, r.top - Math.max(90, (v.h - r.height)/3)); }   /* มือถือที่หน้ากว้างล้นจอ: เลื่อนตามขนาดที่ตาเห็น */
  placeTour(); requestAnimationFrame(placeTour); setTimeout(placeTour, 350); setTimeout(placeTour, 800);
}
document.addEventListener('click', e=>{
  if (e.target.closest('#btnTour')) return openTourMenu();
  const b = e.target.closest('[data-tour]'); if (!b) return;
  const a = b.dataset.tour, st = tourList[tourI];
  if (a==='menu') return openTourMenu(st && st.v);
  if (a==='done') return endTour();
  if (a==='skip' || (a==='next' && tourI===tourList.length-1)){ const back = tourMode==='core'; endTour(); if (back) setView(myRole().start || myRole().views[0]); return; }   /* ดูทั้งหน้า/จุดเดียว: อยู่หน้าเดิม ลองทำต่อได้เลย */
  tourI += a==='next' ? 1 : -1; showTourStep();
});
addEventListener('resize', placeTour); addEventListener('scroll', placeTour, true);
document.addEventListener('keydown', e=>{ if (e.key==='Escape' && $('#tourMenu')) return closeTourMenu(); if (tourI < 0) return; if (e.key==='Escape') return endTour(); if (e.key==='ArrowRight') $('#tour [data-tour="next"]')?.click(); if (e.key==='ArrowLeft' && tourI>0) $('#tour [data-tour="prev"]')?.click(); });
function maybeTour(){ if (store.login && tourI < 0 && !$('#tourMenu') && !(store.tourSeen && store.tourSeen[store.user]) && $('#login').classList.contains('hide')) startTour(); }

