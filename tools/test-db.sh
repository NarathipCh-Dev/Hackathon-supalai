#!/usr/bin/env bash
# ทดสอบ logic ในฐานข้อมูลตั้งแต่ต้นจนจบ: สร้างฐานข้อมูลชั่วคราวชื่อ obt แล้วลบทิ้งตอนจบ
# ใช้:  PGPASSWORD=... ./tools/test-db.sh   (ต้องมี psql, jq; ค่าเริ่มต้นต่อ DB ใน docker compose)
set -euo pipefail
R="$(cd "$(dirname "$0")/.." && pwd)"
P="psql ${PSQL_ARGS:--h localhost -p ${DB_PORT:-5432} -U onboarding} -v ON_ERROR_STOP=1 -X -q -At"
pass=0; fail=0
ok()   { echo "  ✓ $1"; pass=$((pass+1)); }
bad()  { echo "  ✗ $1  (got: $2)"; fail=$((fail+1)); }
expect() { [ "$2" = "$3" ] && ok "$1" || bad "$1" "$2"; }
expect_err() { local out; if out=$($P obt -c "$2" 2>&1); then bad "$1" "no error"; else echo "$out" | grep -q "$3" && ok "$1" || bad "$1" "$out"; fi; }

$P ${ADMIN_DB:-onboarding} -c "DROP DATABASE IF EXISTS obt" -c "CREATE DATABASE obt"
for f in 01_schema 02_seed 03_functions 04_demo_data; do $P obt -f $R/db/$f.sql >/dev/null; done
Q() { $P obt -c "$1"; }

fill(){ sed -e "s/{{TODAY}}/$(date +%F)/g" "$1" | perl -pe 's/\{\{START\+(\d+)\}\}/`date -d "+$1 days" +%F`=~s|\n||r/ge'; }
send(){ Q "select onboarding.receive_manpower_event('$1','$2', \$\$$3\$\$::jsonb, 'test-key')"; }

echo "1) รับข้อมูลจาก Manpower"
for f in palm-office-permanent beam-site-contract fah-intern; do
  r=$(send new_hire.created "k-$f" "$(fill $R/tools/samples/$f.json)")
  expect "รับ $f" "$(echo "$r" | jq -r .status)" processed
done
r=$(send new_hire.created k-palm-office-permanent "$(fill $R/tools/samples/palm-office-permanent.json)")
expect "ส่งซ้ำไม่สร้างซ้ำ" "$(echo "$r" | jq -r .duplicate)" true
expect "inbox ไม่มีเลขบัตร" "$(Q "select count(*) from onboarding.integration_inbox where payload ? 'nationalId'")" 0
expect "เลขบัตรเข้ารหัส" "$(Q "select pgp_sym_decrypt(national_id_enc,'test-key') from onboarding.new_hires where manpower_employee_id='EMP-DEMO-0001'")" 1100000000001

HR=$(Q "select id from onboarding.staff_users where email='hr@demo.local'")
IT=$(Q "select id from onboarding.staff_users where email='it@demo.local'")
MGR=$(Q "select id from onboarding.staff_users where email='manager.it@demo.local'")
BUD=$(Q "select id from onboarding.staff_users where email='buddy@demo.local'")
hire(){ Q "select id from onboarding.new_hires where manpower_employee_id='$1'"; }
PALM=$(hire EMP-DEMO-0001); BEAM=$(hire EMP-DEMO-0002); FAH=$(hire EMP-DEMO-0003)
task(){ Q "select id from onboarding.tasks where new_hire_id='$1' and code='$2'"; }

echo "2) HR ยืนยัน + สร้างแผน"
expect "กิต 18 งาน"  "$(Q "select onboarding.confirm_new_hire('$PALM','$HR',null,null,'$BUD')->>'tasks'")" 18
expect "บีม (ไซต์ สัญญาจ้าง) เป็นแผนเร่ง" "$(Q "select onboarding.confirm_new_hire('$BEAM','$HR',null,null,null)->>'isUrgent'")" true
expect "ฟ้า (ฝึกงาน) 14 งาน" "$(Q "select onboarding.confirm_new_hire('$FAH','$HR',null,null,null)->>'tasks'")" 14
expect "บีมได้งาน PPE + จป. ที่จอดรถเหมือนทุกฝ่าย" "$(Q "select string_agg(code,',' order by code) from onboarding.tasks where new_hire_id='$BEAM' and code in ('GA_PPE','SAFETY_INDUCTION','GA_PARKING_DESK')")" "GA_PARKING_DESK,GA_PPE,SAFETY_INDUCTION"
expect "ฟ้าไม่มีงานประเมินโปร" "$(Q "select count(*) from onboarding.tasks where new_hire_id='$FAH' and code='MGR_PROBATION_REVIEW'")" 0
expect "งานที่รอ ไม่ครบกำหนดก่อนงานที่รอ" "$(Q "select count(*) from onboarding.task_dependencies d join onboarding.tasks a on a.id=d.task_id join onboarding.tasks b on b.id=d.depends_on_task_id where a.due_date < b.due_date")" 0
expect "ไม่มีกำหนดส่งย้อนหลัง" "$(Q "select count(*) from onboarding.tasks where due_date < current_date")" 0
expect "เอกสารต้องอัปโหลด 9 + เซ็นวันเริ่มงาน 1" "$(Q "select docs_total||'+'||jsonb_array_length(onboarding.api_portal_home(id)->'onsiteDocuments') from onboarding.v_new_hire_overview where id='$PALM'")" 9+1
docs(){ Q "select string_agg(t.code,',' order by t.sort_order) from onboarding.new_hire_documents d join onboarding.document_types t on t.id=d.document_type_id where d.new_hire_id='$1' and t.sort_order>=10"; }
expect "ประจำต้องส่งเอกสารจากที่ทำงานเดิม" "$(docs $PALM)" "SALARY_CERT,RESIGNATION_CERT"
expect "สัญญาจ้างก็ต้องส่ง" "$(docs $BEAM)" "SALARY_CERT,RESIGNATION_CERT"
expect "ฝึกงานส่งหนังสือส่งตัวแทน" "$(docs $FAH)" "INTERNSHIP_LETTER"
expect "ประกันกลุ่มของฟ้า = ไม่มีสิทธิ์" "$(Q "select nb.status from onboarding.new_hire_benefits nb join onboarding.benefit_types b on b.id=nb.benefit_type_id where nb.new_hire_id='$FAH' and b.code='GROUP_INSURANCE'")" not_eligible
expect_err "ยืนยันซ้ำไม่ได้" "select onboarding.confirm_new_hire('$PALM','$HR',null,null,null)" "ยืนยันได้เฉพาะ"

echo "3) ทำงาน"
LAPTOP=$(task $PALM IT_LAPTOP); ACC=$(task $PALM IT_CREATE_ACCOUNT)
GA=$(Q "select id from onboarding.staff_users where email='ga@demo.local'")
ITLEAD=$(Q "select id from onboarding.staff_users where email='it.lead@demo.local'")
MSITE=$(Q "select id from onboarding.staff_users where email='manager.site@demo.local'")
can(){ Q "select onboarding.can_complete_task(t, '$2') from onboarding.tasks t where t.id='$1'"; }
DENY="ไม่ใช่งานในหน้าที่"
expect_err "HR ปิดงาน IT ไม่ได้" "select onboarding.complete_task('$ACC','$HR','web','{\"companyEmail\":\"x@y.z\"}')" "$DENY"
expect_err "ธุรการปิดงาน IT ไม่ได้" "select onboarding.complete_task('$ACC','$GA','web','{\"companyEmail\":\"x@y.z\"}')" "$DENY"
expect_err "IT ปิดงานหัวหน้าไม่ได้" "select onboarding.complete_task('$(task $PALM MGR_CHECKIN_30)','$IT','web',null)" "$DENY"
expect_err "หัวหน้าทีมอื่นปิดงานหัวหน้าไม่ได้" "select onboarding.complete_task('$(task $BEAM MGR_CHECKIN_30)','$MGR','web',null)" "$DENY"
expect "หัวหน้าของน้องปิดงานหัวหน้าได้" "$(can $(task $BEAM MGR_CHECKIN_30) $MSITE)" t
expect "Buddy ปิดงาน Buddy ได้" "$(can $(task $PALM BUDDY_HELLO) $BUD)" t
expect "ยังไม่มี Buddy หัวหน้าทำแทน" "$(can $(task $BEAM BUDDY_HELLO) $MSITE)" t
expect "งานน้องใหม่ HR ตรวจรับแทน" "$(can $(task $PALM NH_UPLOAD_DOCS) $HR)" t
expect "งานน้องใหม่ IT ปิดไม่ได้" "$(can $(task $PALM NH_UPLOAD_DOCS) $IT)" f
expect_err "ธุรการสร้างลิงก์งาน IT ไม่ได้" "select onboarding.create_action_link('$LAPTOP','$GA','complete')" "เฉพาะงานในหน้าที่"
expect_err "ธุรการแจ้งปัญหางาน IT ไม่ได้" "select onboarding.report_task_issue('$ACC','$GA','x')" "ผู้รับผิดชอบงานหรือ HR"
Q "select onboarding.create_action_link('$ACC','$HR','complete')" >/dev/null
expect "ลิงก์ที่ HR สร้างผูกกับหัวหน้า IT" "$(Q "select user_id from onboarding.action_links where task_id='$ACC'")" "$ITLEAD"
ack(){ Q "select onboarding.acknowledge_task('$1','$2')->>'acknowledgedBy'"; }
expect_err "ปิดงานก่อนรับทราบไม่ได้" "select onboarding.complete_task('$ACC','$IT','web','{\"companyEmail\":\"x@y.z\"}')" "ต้องกดรับทราบงานก่อน"
expect_err "HR รับทราบแทน IT ไม่ได้" "select onboarding.acknowledge_task('$ACC','$HR')" "รับทราบแทนไม่ได้"
expect "IT รับทราบงาน บอกได้ว่าใครรับ" "$(ack $ACC $IT)" "พี่เอ็ม (IT)"
expect "รับทราบแล้วเป็นกำลังทำ" "$(Q "select status from onboarding.tasks where id='$ACC'")" in_progress
expect "กดซ้ำชื่อคนแรกไม่เปลี่ยน" "$(ack $ACC $ITLEAD)" "พี่เอ็ม (IT)"
ack $LAPTOP $IT >/dev/null
expect_err "ทำงานที่ต้องรอก่อนไม่ได้" "select onboarding.complete_task('$LAPTOP','$IT','web','{\"serial\":\"X\"}')" "ต้องทำงานนี้ให้เสร็จก่อน"
expect_err "งานต้องแนบหลักฐาน" "select onboarding.complete_task('$ACC','$IT','web',null)" "ต้องแนบหลักฐาน"
expect "IT สร้างบัญชีเสร็จ" "$(Q "select onboarding.complete_task('$ACC','$IT','web','{\"companyEmail\":\"kit.s@company.example\"}')->>'status'")" done
expect "อีเมลบริษัทถูกบันทึก" "$(Q "select company_email from onboarding.new_hires where id='$PALM'")" kit.s@company.example
expect "ทำซ้ำได้ผลเดิม" "$(Q "select onboarding.complete_task('$ACC','$IT','web','{\"x\":1}')->>'alreadyDone'")" true
TOKEN=$(Q "select onboarding.create_action_link('$LAPTOP','$IT','complete')")
expect "ดูงานจากลิงก์" "$(Q "select onboarding.use_action_link('$TOKEN','view',null,null)->>'title'")" "ส่งมอบโน้ตบุ๊ก + เปิดสิทธิ์ระบบภายใน"
expect "ลิงก์ให้เลือกชื่อเฉพาะคนในทีม" "$(Q "select jsonb_array_length(onboarding.use_action_link('$TOKEN','view',null,null)->'people')")" 2
expect_err "ลิงก์ต้องระบุคนทำ" "select onboarding.use_action_link('$TOKEN','complete','{\"serial\":\"X\"}',null,null)" "เลือกชื่อผู้ทำงาน"
expect_err "คนนอกทีมใช้ลิงก์ไม่ได้" "select onboarding.use_action_link('$TOKEN','complete','{\"serial\":\"X\"}',null,'$GA')" "ไม่ใช่ผู้รับผิดชอบ"
expect "ปิดงานจากลิงก์" "$(Q "select onboarding.use_action_link('$TOKEN','complete','{\"serial\":\"PF3X-0001\"}',null)->>'readinessPct'")" 40
expect "บอกได้ว่าใครปิดและปิดทางไหน" "$(Q "select (x->>'completedBy')||'/'||(x->>'completedVia') from (select onboarding.api_task_json(t) x from onboarding.tasks t where id='$LAPTOP') q")" "พี่เอ็ม (IT)/action_link"
expect_err "ลิงก์ใช้ซ้ำไม่ได้" "select onboarding.use_action_link('$TOKEN','complete','{\"serial\":\"Y\"}',null)" "ถูกใช้ไปแล้ว"
expect "ลิงก์ผิดไม่พบ" "$($P obt -c "select onboarding.use_action_link('nope','view',null,null)" 2>&1 | grep -c 'ลิงก์ไม่ถูกต้อง')" 1
expect "เก็บแค่ hash ของ token" "$(Q "select count(*) from onboarding.action_links where token_hash='$TOKEN'")" 0
expect_err "Check-in ก่อนเริ่มงานไม่ได้" "select onboarding.complete_task('$(task $BEAM MGR_CHECKIN_30)','$MSITE','web','{\"note\":\"x\"}')" "หลังน้องเริ่มงาน"
expect_err "สร้างลิงก์งานที่ยังล็อกไม่ได้" "select onboarding.create_action_link('$(task $BEAM MGR_CHECKIN_30)','$HR','complete')" "ยังสร้างลิงก์ไม่ได้"
BADGE=$(task $PALM GA_BADGE)
Q "select onboarding.report_task_issue('$BADGE','$HR','เครื่องพิมพ์บัตรเสีย')" >/dev/null
expect "HR แจ้งปัญหา -> แจ้งทีมเจ้าของงานด้วย" "$(Q "select count(*) from onboarding.notifications n join onboarding.support_teams s on s.id=n.recipient_team_id where n.related_task_id='$BADGE' and n.template_code='TASK_ISSUE' and s.code='GA'")" 1
iss(){ Q "select onboarding.api_task_json(t)#>>'{$2}' from onboarding.tasks t where id='$1'"; }
expect "HR แจ้ง -> รอเจ้าของงานรับเรื่อง" "$(iss $BADGE issue,receivedAt)" ""
expect_err "HR รับเรื่องแทนไม่ได้" "select onboarding.receive_task_issue('$BADGE','$HR')" "เฉพาะผู้รับผิดชอบงาน"
expect "ธุรการรับเรื่อง -> นับว่ารับทราบงานด้วย" "$(Q "select (r#>>'{issue,receivedBy}' is not null)||'/'||(r->>'acknowledgedAt' is not null)||'/'||(r->>'status') from onboarding.receive_task_issue('$BADGE','$GA') r")" "true/true/blocked"
expect_err "แก้แล้วต้องบอกวิธีแก้" "select onboarding.resolve_task_issue('$BADGE','$GA',' ')" "แก้ไขอย่างไร"
expect "แก้ไขแล้ว -> งานทำต่อได้ ยังไม่ปิด" "$(Q "select onboarding.resolve_task_issue('$BADGE','$GA','ยืมเครื่องสำรองจากชั้น 5')->>'status'")" in_progress
expect "HR ได้แจ้งเตือนว่าแก้แล้ว และไม่นับเป็นงานค้าง" "$(Q "select count(*)||'/'||count(*) filter (where (x->>'open')::bool) from jsonb_array_elements(onboarding.api_notifications(500,'$HR')) x where x->>'template'='ISSUE_RESOLVED' and (x->>'mine')::bool")" "1/0"
expect "เห็นวิธีแก้ล่าสุด" "$(iss $BADGE lastFix,resolution)" "ยืมเครื่องสำรองจากชั้น 5"
expect_err "ไม่ติดปัญหาแล้วรับเรื่องไม่ได้" "select onboarding.receive_task_issue('$BADGE','$GA')" "ไม่มีปัญหา"
Q "select onboarding.report_task_issue('$BADGE','$HR','เครื่องพิมพ์บัตรเสีย')" >/dev/null
PARKING=$(task $PALM GA_PARKING_DESK)
Q "select onboarding.report_task_issue('$PARKING','$GA','โต๊ะเต็ม')" >/dev/null
expect "เจ้าของงานแจ้งเอง -> แจ้ง HR อย่างเดียว" "$(Q "select count(*) from onboarding.notifications where related_task_id='$PARKING' and template_code='TASK_ISSUE'")" 1
expect "รายการงานบอกเรื่องที่ติด" "$(Q "select onboarding.api_task_json(t)->>'openIssue' from onboarding.tasks t where id='$BADGE'")" "เครื่องพิมพ์บัตรเสีย"
expect "แจ้งปัญหา -> blocked" "$(Q "select status from onboarding.tasks where id='$BADGE'")" blocked
expect_err "ข้ามงานต้องมีเหตุผล" "select onboarding.skip_task('$(task $PALM GA_PARKING_DESK)','$HR','')" "ต้องระบุเหตุผล"
Q "select onboarding.skip_task('$(task $PALM GA_PARKING_DESK)','$HR','ไม่ได้ขับรถ ใช้โต๊ะร่วม')" >/dev/null
expect "ข้ามงานไม่นับใน readiness" "$(Q "select readiness_pct from onboarding.v_day1_readiness where new_hire_id='$PALM'")" 50

echo "3.1) เอกสาร"
SHA=$(printf 'a%.0s' {1..64})
sd(){ echo "select onboarding.submit_document('$PALM','$1','key-$1-$2','$1.jpg','image/jpeg',100,'$SHA')"; }
rv(){ echo "select onboarding.review_document('$PALM','$1','$2',$3,'$4')"; }
expect "ส่งเอกสาร -> รอ HR ตรวจ" "$(Q "$(sd ID_CARD 1)->>'status'")" submitted
expect "HR ได้แจ้งเตือนเอกสาร" "$(Q "select count(*) from onboarding.notifications where template_code='DOC_SUBMITTED'")" 1
expect_err "IT เปิดไฟล์ไม่ได้" "select onboarding.open_document_file('$PALM','ID_CARD','$IT','')" "เฉพาะ HR"
expect_err "IT ตรวจเอกสารไม่ได้" "$(rv ID_CARD $IT true '')" "เฉพาะ HR"
expect "HR เปิดไฟล์ได้" "$(Q "select onboarding.open_document_file('$PALM','ID_CARD','$HR','')->>'storageKey'")" key-ID_CARD-1
expect "บันทึก audit การเปิดไฟล์" "$(Q "select count(*) from onboarding.audit_logs where action='DOWNLOAD_DOCUMENT'")" 1
expect_err "ให้ส่งใหม่ต้องมีเหตุผล" "$(rv ID_CARD $HR false '')" "ต้องบอกเหตุผล"
nt(){ Q "select count(*) from jsonb_array_elements(onboarding.api_notifications(500,'$1')) x where $2"; }
expect "แจ้งเตือนเอกสารเป็นของ HR และยังเปิดอยู่" "$(nt $HR "x->>'template'='DOC_SUBMITTED' and (x->>'mine')::bool and (x->>'open')::bool and x->>'area'='documents' and x->>'newHireId'='$PALM'")" 1
expect "IT ไม่เห็นแจ้งเตือนของฝ่ายอื่น" "$(nt $IT "not (x->>'mine')::bool")" 0
[ "$(nt $IT "true")" -gt 0 ] && ok "IT เห็นแจ้งเตือนของทีมตัวเอง" || bad "IT notif" 0
[ "$(nt $HR "not (x->>'mine')::bool")" -gt 0 ] && ok "HR เห็นของทุกฝ่าย" || bad "HR notif" 0
expect "รายชื่อบอกงานวันแรกที่ขาด" "$(Q "select jsonb_array_length(x->'day1Open')||'/'||(x->>'docsWaiting') from jsonb_array_elements(onboarding.api_new_hires(null)) x where x->>'id'='$PALM'")" "2/1"
expect "ให้ส่งใหม่" "$(Q "$(rv ID_CARD $HR false 'ภาพไม่ชัด')->>'status'")" rejected
expect "ตรวจแล้วแจ้งเตือนปิดเอง" "$(nt $HR "x->>'template'='DOC_SUBMITTED' and (x->>'open')::bool")" 0
expect "น้องเห็นเหตุผล" "$(Q "select x->>'rejectReason' from jsonb_array_elements(onboarding.api_portal_home('$PALM')->'documents') x where x->>'code'='ID_CARD'")" "ภาพไม่ชัด"
expect "ส่งใหม่เป็นรุ่นที่ 2" "$(Q "$(sd ID_CARD 2)->>'version'")" 2
for c in PHOTO HOUSE_REG EDUCATION BANK_BOOK MEDICAL_CERT TAX_LY01; do Q "$(sd $c 1)" >/dev/null; Q "$(rv $c $HR true '')" >/dev/null; done
expect_err "สัญญาจ้างส่งออนไลน์ไม่ได้" "$(sd CONTRACT 1)" "ต้องเซ็นตัวจริงกับ HR"
expect_err "IT รับเอกสารตัวจริงไม่ได้" "select onboarding.receive_original('$PALM','CONTRACT','$IT')" "เฉพาะ HR"
expect "เอกสารที่ต้องนำตัวจริงมา" "$(Q "select string_agg(code,',' order by sort_order) from onboarding.document_types where submission_mode='copy_then_original'")" "ID_CARD,HOUSE_REG,EDUCATION,MEDICAL_CERT,INTERNSHIP_LETTER,SALARY_CERT,RESIGNATION_CERT"
expect_err "เอกสารออนไลน์ไม่ต้องใช้ตัวจริง" "select onboarding.receive_original('$PALM','BANK_BOOK','$HR')" "ไม่ต้องใช้ตัวจริง"
expect "ยังไม่ครบ งานยังเปิด" "$(Q "select status from onboarding.tasks where id='$(task $PALM NH_UPLOAD_DOCS)'")" pending
wv(){ echo "select onboarding.waive_document('$PALM','$1','$2',$3,'$4')"; }
expect_err "IT ยกเว้นเอกสารไม่ได้" "$(wv SALARY_CERT $IT true 'x')" "เฉพาะ HR"
expect_err "ยกเว้นต้องมีเหตุผล" "$(wv SALARY_CERT $HR true '')" "ต้องบอกเหตุผล"
expect_err "สัญญาจ้างยกเว้นไม่ได้" "$(wv CONTRACT $HR true 'x')" "ยกเว้นไม่ได้"
expect_err "เอกสารที่ทุกคนต้องส่งยกเว้นไม่ได้" "$(wv ID_CARD $HR true 'x')" "ทุกคนต้องส่ง"
Q "$(wv SALARY_CERT $HR true 'เพิ่งเรียนจบ')" >/dev/null
expect "ยกเว้นแล้วน้องไม่เห็นในรายการ" "$(Q "select jsonb_array_length(onboarding.api_portal_home('$PALM')->'documents')")" 8
expect "เลิกยกเว้นได้" "$(Q "$(wv SALARY_CERT $HR false '')->>'status'")" not_submitted
Q "$(wv SALARY_CERT $HR true 'เพิ่งเรียนจบ')" >/dev/null; Q "$(wv RESIGNATION_CERT $HR true 'เพิ่งเรียนจบ')" >/dev/null
expect "ครบทุกใบ ปิดงานอัปโหลดเอกสารให้เอง" "$(Q "$(rv ID_CARD $HR true '')->>'taskClosed'")" true
expect_err "ผ่านแล้วส่งซ้ำไม่ได้" "$(sd ID_CARD 3)" "ตรวจผ่านแล้ว"

expect "ครบโดยไม่ต้องรอสัญญาที่เซ็นวันเริ่มงาน" "$(Q "select status from onboarding.new_hire_documents d join onboarding.document_types t on t.id=d.document_type_id where d.new_hire_id='$PALM' and t.code='CONTRACT'")" not_submitted
Q "select onboarding.receive_original('$PALM','CONTRACT','$HR')" >/dev/null
expect "เซ็นตัวจริงแล้ว สัญญาผ่าน" "$(Q "select (x->>'done') from jsonb_array_elements(onboarding.api_portal_home('$PALM')->'onsiteDocuments') x")" true

own(){ Q "select x->>'$2' from jsonb_array_elements(onboarding.api_dashboard()->'owners') x where x->>'code'='$1'"; }
B4=$(own GA waitingAck); ack $(task $PALM GA_DESK) $GA >/dev/null
expect "ภาพรวม: รับทราบแล้วยอดของฝ่ายลดลง" "$(own GA waitingAck)" "$((B4-1))"
[ "$(own GA problem)" -ge 1 ] && ok "ภาพรวม: นับงานติดปัญหาของฝ่าย" || bad "owners problem" 0
expect "ภาพรวม: บอกว่าติดเรื่องอะไร" "$(Q "select x->'openIssues'->0->>'body' from jsonb_array_elements(onboarding.api_new_hires(null)) x where x->>'id'='$PALM'")" "เครื่องพิมพ์บัตรเสีย"

echo "3.2) ขอที่จอดรถ (ไม่บังคับ)"
expect "ไม่ขอก็ไม่นับว่าค้าง" "$(Q "select docs_ok||'/'||docs_total from onboarding.v_new_hire_overview where id='$PALM'")" 7/7
expect_err "ต้องกรอกทะเบียนรถก่อน" "$(sd PARKING 1)" "กรอกทะเบียนรถ"
Q "select onboarding.request_parking('$PALM','กข 1234')" >/dev/null
Q "$(sd PARKING 1)" >/dev/null; Q "$(rv PARKING $HR true '')" >/dev/null
expect "HR อนุมัติ -> ธุรการได้งานเตรียมที่จอด" "$(Q "select title_th||'/'||blocks_day1 from onboarding.tasks where new_hire_id='$PALM' and code='GA_PARKING'")" "เตรียมที่จอดรถ + บัตรจอดรถ (ทะเบียน กข 1234)/true"

BPARK=$(task $BEAM GA_PARKING_DESK)
Q "select onboarding.request_parking('$BEAM','ขค 99')" >/dev/null
Q "select onboarding.submit_document('$BEAM','PARKING','k-park','p.jpg','image/jpeg',100,'$SHA')" >/dev/null
Q "select onboarding.review_document('$BEAM','PARKING','$HR',true,'')" >/dev/null
expect "งานที่จอดรถเดิมยังเปิด -> ใส่ทะเบียน ไม่แจกงานซ้ำ" "$(Q "select string_agg(title_th,',') from onboarding.tasks where new_hire_id='$BEAM' and code like 'GA_PARKING%'")" "บัตรจอดรถ + ที่จอดรถ (ทะเบียน ขค 99)"

echo "3.3) HR แก้แผน"
BUDT=$(task $PALM MGR_CHECKIN_30)
expect_err "IT แก้แผนไม่ได้" "select onboarding.edit_task('$BUDT','$IT','x',current_date)" "เฉพาะ HR"
expect_err "กำหนดย้อนหลังไม่ได้" "select onboarding.edit_task('$BUDT','$HR','x',current_date-1)" "ย้อนหลังไม่ได้"
expect_err "ห้ามเลื่อนเลยงานที่รออยู่" "select onboarding.edit_task('$(task $BEAM IT_CREATE_ACCOUNT)','$HR','x',current_date+60)" "งานที่รออยู่ก่อน"
expect_err "วันประเมินแก้ไม่ได้" "select onboarding.edit_task('$(task $PALM MGR_PROBATION_REVIEW)','$HR','x',current_date+5)" "วันครบทดลองงาน"
expect "แก้ชื่องานได้" "$(Q "select onboarding.edit_task(id,'$HR','ชื่อใหม่',due_date)->>'title' from onboarding.tasks where id='$BUDT'")" "ชื่อใหม่"
NEWT=$(Q "select onboarding.add_plan_task('$PALM','$HR',null,'ขอสิทธิ์ระบบบัญชี','MANAGER',current_date+3,false,null)->>'id'")
expect "งานที่เพิ่มเป็นของหัวหน้า" "$(can $NEWT $MGR)" t
expect_err "ฝ่ายไม่ถูกต้อง" "select onboarding.add_plan_task('$PALM','$HR',null,'x','XX',current_date+3,false,null)" "ไม่พบฝ่าย"
Q "select onboarding.skip_task('$NEWT','$HR','ไม่ใช้แล้ว')" >/dev/null
expect "เอางานออกแล้วประวัติยังอยู่" "$(Q "select status||'/'||skip_reason from onboarding.tasks where id='$NEWT'")" "skipped/ไม่ใช้แล้ว"

echo "3.4) เช็กอินความรู้สึก"
pulse(){ Q "select onboarding.submit_pulse_check('$PALM',null,$1::smallint,'$2')->>'followUpStatus'"; }
cp(){ Q "select onboarding.api_portal_home('$PALM')#>>'{pulse,currentCheckpoint,due}'"; }
expect "ยังไม่ถึงรอบแรก ไม่เตือน แต่เช็กอินได้" "$(cp)/$(pulse 3 '')" "false/none"
expect "กังวล -> แจ้ง HR" "$(pulse 1 'งานเยอะ')" needed
pulse 3 'ดีขึ้นแล้ว' >/dev/null
expect "เก็บทุกครั้ง ไม่ทับของเดิม" "$(Q "select string_agg(mood_score::text,',' order by responded_at) from onboarding.pulse_responses where new_hire_id='$PALM'")" "3,1,3"
expect "ส่งสบายดีทีหลัง เรื่องกังวลยังรอดูแลพร้อมข้อความเดิม" "$(Q "select (x->>'pulseAlert')||'/'||(x->>'lastMoodComment') from jsonb_array_elements(onboarding.api_new_hires(null)) x where x->>'id'='$PALM'")" "true/งานเยอะ"
Q "select onboarding.resolve_pulse_followup((select id from onboarding.pulse_responses where new_hire_id='$PALM' and follow_up_status='needed'),'$HR','resolved','โทรคุยแล้ว')" >/dev/null
expect "HR ติดต่อแล้ว ธงหาย" "$(Q "select x->>'pulseAlert' from jsonb_array_elements(onboarding.api_new_hires(null)) x where x->>'id'='$PALM'")" false
Q "update onboarding.pulse_checkpoints set offset_days=-300 where code='DAY1'" >/dev/null
expect "ถึงรอบแล้วยังไม่เช็กอินในรอบนี้ -> เตือน" "$(Q "select onboarding.api_portal_home('$PALM')#>>'{pulse,currentCheckpoint,code}'")/$(cp)" "DAY1/true"
pulse 2 '' >/dev/null; expect "เช็กอินแล้วเลิกเตือน" "$(cp)" false
Q "update onboarding.pulse_checkpoints set offset_days=0 where code='DAY1'" >/dev/null

echo "4) เลื่อนวันเริ่มงาน"
OLD=$(Q "select due_date from onboarding.tasks where id='$BADGE'")
expect "เลื่อน +7 วัน งานเลื่อนตาม" "$(Q "select onboarding.change_start_date('$PALM', (select start_date+7 from onboarding.new_hires where id='$PALM'),'manual','$HR','น้องขอเลื่อน')")" 15
expect "กำหนดส่งเลื่อน 7 วัน" "$(Q "select due_date - '$OLD'::date from onboarding.tasks where id='$BADGE'")" 7
expect "งานที่เสร็จแล้วไม่เลื่อน" "$(Q "select count(*) from onboarding.task_events e where e.task_id='$ACC' and event_type='rescheduled'")" 0
r=$(send start_date.changed k-beam-move "{\"employeeId\":\"EMP-DEMO-0002\",\"startDate\":\"$(date -d '+9 days' +%F)\",\"reason\":\"ไซต์เลื่อน\"}")
expect "Manpower เลื่อนวันได้" "$(echo "$r" | jq -r .status)" processed

echo "5) งานรายวัน (จำลองวันที่ล่วงหน้า)"
r=$(Q "select onboarding.run_daily_jobs(current_date + 10)")
expect "ถึงวันเริ่มงานของบีม" "$(echo "$r" | jq -r .started)" 1
expect "บีมเป็น onboarding" "$(Q "select status from onboarding.new_hires where id='$BEAM'")" onboarding
expect "outbox onboarding.started" "$(Q "select count(*) from onboarding.integration_outbox where event_type='onboarding.started'")" 1
[ "$(echo "$r" | jq -r .escalatedToTeamLead)" -gt 0 ] && ok "งานเลยกำหนดแจ้งหัวหน้าฝ่าย" || bad "escalation" "$r"
r2=$(Q "select onboarding.run_daily_jobs(current_date + 10)")
expect "รันซ้ำวันเดียวกันไม่เตือนซ้ำ" "$(echo "$r2" | jq -r '.reminders + .escalatedToTeamLead + .started')" 0
r3=$(Q "select onboarding.run_daily_jobs(current_date + 14)")
[ "$(echo "$r3" | jq -r .escalatedToHr)" -gt 0 ] && ok "ค้างนานแจ้ง HR" || bad "escalate HR" "$r3"
N=$(Q "select jsonb_array_length(onboarding.claim_notifications(500))")
[ "$N" -gt 0 ] && ok "ดึงคิวแจ้งเตือน ($N รายการ)" || bad "claim" "$N"

echo "6) ประเมินทดลองงาน + ส่งกลับ Manpower"
MSITE=$(Q "select id from onboarding.staff_users where email='manager.site@demo.local'")
ack $(task $BEAM MGR_CHECKIN_30) $MSITE >/dev/null
expect "เริ่มงานแล้ว Check-in ได้" "$(Q "select onboarding.complete_task('$(task $BEAM MGR_CHECKIN_30)','$MSITE','web','{\"note\":\"ปรับตัวได้ดี\"}')->>'status'")" done
P4='{"GOALS":4,"LEARNING":4,"TEAMWORK":4,"DISCIPLINE":4}'
expect "ข้ามวันแล้วระบบจำวันที่จำลอง" "$(Q "select onboarding.app_today() = current_date + 14")" t
expect_err "ก่อนช่วงประเมิน ให้ผ่านไม่ได้" "select onboarding.submit_probation_review('$BEAM','$MSITE','pass','$P4','ok',null,null,null)" "ยังไม่ถึงช่วงประเมิน"
expect_err "ก่อนช่วงประเมิน ขยายเวลาไม่ได้" "select onboarding.submit_probation_review('$BEAM','$MSITE','extend','$P4','ok',current_date+200,'x',null)" "ยังไม่ถึงช่วงประเมิน"
expect "งานประเมินบอกวันที่เริ่มประเมินได้" "$(Q "select onboarding.task_lock_reason(t) like 'ประเมินได้ตั้งแต่ %/25%' from onboarding.tasks t where id='$(task $BEAM MGR_PROBATION_REVIEW)'")" t
expect "ก่อนช่วงประเมิน ส่งไม่ผ่านได้" "$(Q "begin; select onboarding.submit_probation_review('$BEAM','$MSITE','fail','$P4','',null,null,'ขาดงาน') is not null; rollback;" | grep -x t)" t
Q "update onboarding.app_settings set value = to_jsonb((select onboarding.review_opens_on(probation_end_date)::text from onboarding.new_hires where id='$BEAM')) where key='demo_today'" >/dev/null
expect "ถึงวันแรกของช่วงประเมิน = เปิดให้ประเมิน" "$(Q "select onboarding.api_new_hire_detail('$BEAM')->'probation'->>'isOpen'")" true
expect_err "ปิดงานประเมินโดยไม่ให้คะแนนไม่ได้" "select onboarding.complete_task('$(task $BEAM MGR_PROBATION_REVIEW)','$MSITE','web',null)" "ต้องส่งแบบประเมิน"
expect_err "งานค้าง ให้ผ่านไม่ได้" "select onboarding.submit_probation_review('$BEAM','$MSITE','pass','$P4','ok',null,null,null)" "เหลืองานค้าง"
expect "งานค้าง ขยายเวลาได้" "$(Q "begin; select onboarding.submit_probation_review('$BEAM','$MSITE','extend','$P4','',current_date+200,'ส่งงานตรงเวลา',null) is not null; rollback;" | grep -x t)" t
expect_err "ข้ามงานประเมินไม่ได้" "select onboarding.skip_task('$(task $BEAM MGR_PROBATION_REVIEW)','$HR','x')" "ข้ามงานประเมิน"
# ผลที่ส่งไว้ก่อนมีกติกานี้: ตอน HR ยืนยันก็ต้องเช็ก
expect_err "HR ยืนยันผ่านทั้งที่งานค้างไม่ได้" "begin; insert into onboarding.probation_reviews (new_hire_id, round_no, reviewer_user_id, due_date, status, outcome, submitted_at) values ('$BEAM', 9, '$MSITE', current_date, 'submitted', 'pass', now()); select onboarding.hr_confirm_probation(id, '$HR', 'ok') from onboarding.probation_reviews where round_no = 9" "เหลืองานค้าง"
Q "select onboarding.skip_task(b.id, '$HR', 'ทดสอบ') from onboarding.probation_blockers('$BEAM') b" >/dev/null
expect "ข้ามแล้วไม่เหลืองานกั้น" "$(Q "select onboarding.api_new_hire_detail('$BEAM')->'probation'->'blockers'")" "[]"
expect_err "HR ประเมินแทนหัวหน้าไม่ได้" "select onboarding.submit_probation_review('$BEAM','$HR','pass','{\"GOALS\":4,\"LEARNING\":4,\"TEAMWORK\":4,\"DISCIPLINE\":4}','ok',null,null,null)" "ผู้ประเมินต้องเป็นหัวหน้า"
expect_err "คะแนนต้องครบ 4 ด้าน" "select onboarding.submit_probation_review('$BEAM','$MSITE','pass','{\"GOALS\":4}','ok',null,null,null)" "ยังไม่ได้ให้คะแนน"
expect_err "คนอื่นประเมินไม่ได้" "select onboarding.submit_probation_review('$BEAM','$IT','pass','{\"GOALS\":4,\"LEARNING\":4,\"TEAMWORK\":4,\"DISCIPLINE\":4}','ok',null,null,null)" "ผู้ประเมินต้องเป็นหัวหน้า"
expect_err "ขยายต้องมีวันและเป้าหมาย" "select onboarding.submit_probation_review('$BEAM','$MSITE','extend','{\"GOALS\":3,\"LEARNING\":3,\"TEAMWORK\":3,\"DISCIPLINE\":3}','',null,null,null)" "check constraint"
REV=$(Q "select onboarding.submit_probation_review('$BEAM','$MSITE','pass','{\"GOALS\":5,\"LEARNING\":4,\"TEAMWORK\":4,\"DISCIPLINE\":5}','ทำงานดี',null,null,null)")
expect "HR เห็นผลที่รอยืนยัน" "$(Q "select onboarding.api_new_hire_detail('$BEAM')->'pendingReview'->>'id'")" "$REV"
rn(){ Q "select count(*) from jsonb_array_elements(onboarding.api_notifications(500,'$HR')) x where x->>'template'='REVIEW_SUBMITTED' and (x->>'mine')::bool and (x->>'open')::bool and x->>'area'='review' and x->>'newHireId'='$BEAM'"; }
expect "หัวหน้าส่งผล -> HR ได้แจ้งเตือน" "$(rn)" 1
expect "การ์ดพนักงานบอกว่าผลรอยืนยัน" "$(Q "select x->>'reviewPending' from jsonb_array_elements(onboarding.api_new_hires(null)) x where x->>'id'='$BEAM'")" true
expect "หัวหน้าส่งแล้ว งานประเมินไม่ค้างในแจ้งเตือนของหัวหน้า" "$(Q "select count(*) from jsonb_array_elements(onboarding.api_notifications(500,'$MSITE')) x where x->>'ref'='$(task $BEAM MGR_PROBATION_REVIEW)' and (x->>'open')::bool")" 0
expect "HR ยืนยันผ่าน" "$(Q "select onboarding.hr_confirm_probation('$REV','$HR','ok')->>'outboxEvent'")" probation.passed
expect "รายชื่อบอกวันที่ผ่านทดลองงาน" "$(Q "select (x->>'passedAt')::timestamptz::date = current_date from jsonb_array_elements(onboarding.api_new_hires(null)) x where x->>'id'='$BEAM'")" t
expect "ยืนยันแล้วแจ้งเตือนปิดเอง" "$(rn)" 0
expect "สถานะ passed" "$(Q "select status from onboarding.new_hires where id='$BEAM'")" passed
expect "งานประเมินปิดแล้ว" "$(Q "select status from onboarding.tasks where new_hire_id='$BEAM' and code='MGR_PROBATION_REVIEW'")" done
O=$(Q "select jsonb_array_length(onboarding.claim_outbox(10))")
expect "outbox พร้อมส่ง 2 รายการ" "$O" 2
Q "select onboarding.mark_outbox(1, false, 503, 'manpower down')" >/dev/null
expect "ส่งไม่ผ่าน -> failed รอลองใหม่" "$(Q "select status||':'||(next_attempt_at > now()) from onboarding.integration_outbox where id=1")" failed:true

echo "7) ถอนตัว + PDPA"
r=$(send new_hire.cancelled k-fah-cancel '{"employeeId":"EMP-DEMO-0003","reason":"ได้งานที่อื่น"}')
expect "Manpower ยกเลิก -> withdrawn" "$(Q "select status from onboarding.new_hires where id='$FAH'")" withdrawn
expect "งานของฟ้าถูกยกเลิกหมด" "$(Q "select count(*) from onboarding.tasks where new_hire_id='$FAH' and status in ('pending','in_progress','blocked')")" 0
expect "พอร์ทัลฟ้าถูกปิด" "$(Q "select disabled_at is not null from onboarding.portal_accounts where new_hire_id='$FAH'")" t
expect_err "IT ดูเลขบัตรไม่ได้" "select onboarding.reveal_national_id('$PALM','$IT','test-key','')" "เฉพาะ HR"
expect "HR ดูเลขบัตรได้" "$(Q "select onboarding.reveal_national_id('$PALM','$HR','test-key','10.0.0.1')")" 1100000000001
expect "บันทึก audit" "$(Q "select count(*) from onboarding.audit_logs where action='VIEW_NATIONAL_ID'")" 1

echo "8) JSON สำหรับหน้าเว็บ"
act(){ Q "select count(*) from jsonb_array_elements(onboarding.api_portal_activity('$1')) x where $2"; }
expect "พอร์ทัลเห็นว่า HR ยืนยันเอกสาร" "$(act $PALM "x->>'kind'='doc_approved' and x->>'title' like 'HR ยืนยัน%'" | sed 's/^[1-9][0-9]*$/yes/')" yes
expect "พอร์ทัลเห็นงานที่บริษัททำเสร็จ" "$(act $PALM "x->>'kind'='task_done'" | sed 's/^[1-9][0-9]*$/yes/')" yes
expect "พอร์ทัลไม่เห็น Check-in และงานประเมินของหัวหน้า" "$(act $BEAM "x->>'title' ~ 'Check-in|ประเมิน'")" 0
expect "พอร์ทัลเห็นว่าผ่านทดลองงาน" "$(act $BEAM "x->>'kind'='status_passed'")" 1
expect "งานที่ข้ามไม่ค้างเป็นกำลังเตรียม" "$(Q "select count(*) from jsonb_array_elements(onboarding.api_portal_home('$PALM')->'preparedForYou') x where x->>'title' like 'ที่จอดรถ%'")" 0
expect "รายชื่อมีรหัสพนักงาน (ใช้เปิดพอร์ทัล)" "$(Q "select x->>'employeeId' from jsonb_array_elements(onboarding.api_new_hires(null)) x where x->>'id'='$PALM'")" "EMP-DEMO-0001"
expect "รายชื่อบอกงานเสร็จ/งานทั้งหมด" "$(Q "select (x->>'tasksDone')||'/'||(x->>'tasksTotal') from jsonb_array_elements(onboarding.api_new_hires(null)) x where x->>'id'='$PALM'")" "5/20"
for q in "api_new_hires(null)" "api_new_hire_detail('$PALM')" "api_team_tasks('IT',false)" "api_my_tasks('$MGR')" "api_dashboard()" "api_portal_home('$PALM')" "api_notifications(5)" "staff_by_email('hr@demo.local')"; do
  out=$(Q "select onboarding.$q")
  echo "$out" | jq -e . >/dev/null && [ "$out" != "null" ] && ok "$q" || bad "$q" "$out"
done
expect "detail ไม่มีเลขบัตรเต็ม" "$(Q "select onboarding.api_new_hire_detail('$PALM')::text like '%1100000000001%'")" f

echo; echo "ผ่าน $pass / ไม่ผ่าน $fail"
$P ${ADMIN_DB:-onboarding} -c "DROP DATABASE IF EXISTS obt"
[ $fail -eq 0 ]
