# โครงข้อมูลของเดโม WIP1

เดโมเก็บข้อมูลทั้งหมดเป็นก้อนเดียวใน `localStorage` key `ckap-wip1-demo-v5` · ในโค้ดเรียกผ่านตัวแปร `store` แล้ว `save()`
ตรวจจากข้อมูลที่ระบบเก็บจริงเมื่อ 23/12/2026

## กติการ่วม

- `วันผลิต` = `YYYY-MM-DD` เริ่ม 08:00 ถึง 08:00 วันถัดไป · `ชั่วโมง` = `HH:00` เช่น `08:00`
- `กะ` = `A` เช้า · `B` บ่าย · `C` ดึก (กะละ 8 ชั่วโมง)
- `at` = เวลาที่ทำ `YYYY-MM-DDTHH:MM:SS` · `by` = ชื่อผู้ทำ
- ค่าที่กรอกเก็บเป็นข้อความ เพื่อคงทศนิยมตามที่พิมพ์ · ค่าที่ระบบคำนวณ (`calc`) ไม่เก็บ คิดใหม่ทุกครั้ง
- key ที่ขึ้นต้นด้วย `_` = ข้อมูลของระบบ ไม่ใช่ช่องที่คนกรอก

## ข้อมูลหลัก

| key | เก็บอะไร | ใครเขียน |
|---|---|---|
| `docs[วันผลิต]` | ใบ WIP1 หนึ่งใบต่อวัน | พนักงาน |
| `docs[วันผลิต].rows[ชั่วโมง]` | ค่าของชั่วโมงนั้น | พนักงาน / ผู้ตรวจที่แก้ |
| `docs[วันผลิต].adRv` `.adRet` `.adFwd` | ออฟฟิศตรวจแล้ว / ตีกลับ / ส่งต่อ | ออฟฟิศ |
| `headSent[วันผลิต]` | ส่งใบต่อให้หัวหน้าแผนก `{by, at}` | หัวหน้างาน / ออฟฟิศ |
| `headSign[วันผลิต]` | หัวหน้าแผนกตรวจ `{st, by, byId, at, hist[]}` | หัวหน้าแผนก |
| `hand['วันผลิต\|กะ']` | ส่งรับกะของพนักงาน (F-FR-19) | พนักงาน |
| `hvHand['วันผลิต\|กะ']` | ส่งรับกะของหัวหน้างาน โครงเดียวกับ `hand` | หัวหน้างาน |
| `qc.sheet[วันผลิต][ชั่วโมง]` | ผลตรวจ F-QC-02.1 | QC |
| `qc.sub[วันผลิต]` | สถานะใบ QC `{st: sent / returned / final, by, at, note, hist[]}` | QC / หัวหน้าแผนก QC |
| `qc.rounds` | รอบตรวจ: `def` ค่าเริ่มต้น · `days` รายวัน · `sets` ชุดที่บันทึกไว้ | QC |
| `qc.issue[วันผลิต]` | เอกสารที่เบิกไว้ `{at, by, uid}` | QC |
| `qc.log[วันผลิต]` | ประวัติแก้ค่า QC | ระบบ |
| `retLog[]` | ประวัติตีกลับ `{dt, h, kind, by, at, why, to}` | ระบบ |
| `hvFlow[วันผลิต][]` | เหตุการณ์ของใบ `{act, at, by, hrs, note}` | ระบบ |
| `adm.forms[]` | แบบฟอร์ม `{id, code, name, dept, rev, eff, freq, on}` | ออฟฟิศ |
| `adm.users` `adm.added` | บัญชีที่แก้ / เพิ่ม | ออฟฟิศ |
| `settings` | เกณฑ์ ยี่ห้อเอนไซม์ Target วัตถุดิบ เวลาจำลอง | หน้าตั้งค่า |

ของเดโมอย่างเดียว ไม่ต้องย้ายไประบบจริง: `login` `user` `tourSeen` `backSeen` `hvAcct` `demoSeed` `demoFull` และ key ที่ลงท้าย `V` / ขึ้นต้น `_`

## หนึ่งแถวของใบ WIP1

นิยามช่อง ทศนิยม เกณฑ์ และสูตรอยู่ที่ `FIELDS` ใน `js/core/production.js` · ช่องที่ให้กรอกอยู่ที่ `FORM` ใน `js/operator/entry.js`

| กลุ่ม | ช่องที่กรอก | ระบบคำนวณ |
|---|---|---|
| เวลา | `runStart` | `calDate` `time` `runEnd` |
| T103 รับน้ำแป้ง | `material` `batchST` `m1s` `m1e` `ds245` `phsv` `phsp` `phBatch` `flow103` | `m3_103` `sg245` `tds103` `naoh` `hcl` `phdif` |
| เอนไซม์ | `brand` `k` `aaBefore` `aaAfter` | `dosage` `cal` `actual` `diff` |
| T104 ส่งออก | `lvl104` `flow104` `m2s` `m2e` `target` `ds104` | `m3_104` `sg104` `tds104` `batchSap` `frBatch` `sacNo` |
| Recirculation | `recStatus` `recTime` | `recDur` |
| ลงชื่อ | `remark` | `recorder` `reviewer` `editNote` |

`phqc` มาจากผลตรวจของ QC พนักงานไม่ได้กรอก
ข้อมูลระบบในแถว: `_by` รหัสผู้บันทึก · `_savedAt` เวลาบันทึก · `_rvAt` เวลาที่หัวหน้าตรวจ · `_ret` `_retSh` รายการที่ถูกตีกลับ

## ส่งรับกะ (`hand` / `hvHand`)

`{by, byRole, at, note, recvBy, recvAt, late, lateWhy, f19}` · มี `at` = ส่งแล้ว · มี `recvAt` = รับแล้ว
`f19`: `proc` สถานะกระบวนการ · `p1` ความผิดปกติ (เวลา สาเหตุ การแก้ไข) · `resin` ค่าเรซินรายถัง · `p3` สารที่เติม · `filt` ไส้กรอง · `bags` ถุงกรอง · `did` งานที่ทำ · `p5` เรื่องฝากกะถัดไป

## เส้นทางเอกสาร WIP1

พนักงานบันทึก → หัวหน้างานตรวจและส่ง → ออฟฟิศตรวจ → หัวหน้าแผนกตรวจ · ทุกขั้นตีกลับได้
เอกสาร QC: QC บันทึก → หัวหน้าแผนก QC อนุมัติ

## เทียบกับระบบจริง (repo MES)

เป็นแนวทางเวลาย้าย **ยังไม่ได้ตกลงกับหัวหน้าโปรเจกต์** · ห้ามสร้างฐานข้อมูลหรือตารางแยกเอง

| เดโม | ตารางใน MES |
|---|---|
| `adm.forms[]` + `FIELDS` | `form_templates` / `form_versions.schema` (ไฟล์ใน `backend/seeds/forms/FR/`) |
| `docs[วันผลิต]` | `form_submissions` (`production_date`, `status`) |
| `docs[].rows[ชั่วโมง]` | `form_submission_entries` (`slot` = ชั่วโมง, `data` = ค่าในแถว) |
| แก้แถวเดิม | เพิ่มแถวใหม่ที่ชี้แถวเดิมด้วย `supersedes_entry_id` + `correction_reason` (ห้ามแก้ทับ) |
| หัวหน้าตรวจแถว `reviewer` `_rvAt` | `verified_by` `verified_at` |
| ส่ง / ตีกลับ / ลงนาม (`headSent` `adRv` `retLog` `headSign`) | `approval_history` |
| `USERS` / `ROLES` | `users` / `roles` |

| บทบาทในเดโม | role ใน MES |
|---|---|
| `op` พนักงาน | `OPERATOR` |
| `sh` หัวหน้างาน | `SHIFT_SUPERVISOR` (รอยืนยัน) |
| `ad` ออฟฟิศ | `DATA_OFFICER` |
| `hd` หัวหน้าแผนก | `DEPARTMENT_HEAD` |
| `qc` / `qm` | `OPERATOR` / `DEPARTMENT_HEAD` ของแผนก QC |

ยังไม่ตกลง: เวลาเริ่มกะ 07:00 หรือ 08:00 · ใครออกเลข MB1 / MB2 · ใครกรอกผล QC ของ FR · รหัสฟอร์มจริงแทน `F-FR-XXX`
