-- ข้อมูลตั้งต้น (master data) สำหรับ C2C Onboarding
-- ค่าที่เป็นนโยบายบริษัท (เอกสาร สวัสดิการ วันทดลองงาน) เป็นตัวอย่าง ต้องยืนยันกับ HR
SET search_path TO onboarding, public;

INSERT INTO roles (code, name_th) VALUES
 ('HR_ADMIN','HR ผู้ดูแลระบบ'), ('HR','HR'), ('MANAGER','หัวหน้างาน'),
 ('SUPPORT','ฝ่ายสนับสนุน'), ('BUDDY','Buddy'), ('VIEWER','ดูอย่างเดียว');

INSERT INTO support_teams (code, name_th, escalate_after_days) VALUES
 ('HR','ทรัพยากรบุคคล',2), ('IT','เทคโนโลยีสารสนเทศ',2), ('GA','ธุรการ / GA',2),
 ('PAYROLL','เงินเดือน / Payroll',2), ('TRAINING','ฝึกอบรม',2), ('SAFETY','จป. ความปลอดภัย',1);

INSERT INTO document_types (code, name_th, needs_signature, ocr_enabled, sort_order) VALUES
 ('CONTRACT','สัญญาจ้าง (ลงนามออนไลน์)', true, false, 1),
 ('ID_CARD','สำเนาบัตรประชาชน', false, true, 2),
 ('PHOTO','รูปถ่ายหน้าตรง', false, false, 3),
 ('HOUSE_REG','สำเนาทะเบียนบ้าน', false, true, 4),
 ('EDUCATION','วุฒิการศึกษา / Transcript', false, false, 5),
 ('BANK_BOOK','หน้าสมุดบัญชีธนาคาร (รับเงินเดือน)', false, true, 6),
 ('MEDICAL_CERT','ใบรับรองแพทย์', false, false, 7),
 ('TAX_LY01','แบบลดหย่อนภาษี (ล.ย.01)', false, false, 8);

INSERT INTO review_criteria (code, name_th, hint_th, sort_order) VALUES
 ('GOALS','ทำงานได้ตามเป้าหมาย','ตามที่ตกลงตอนเริ่มงาน',1),
 ('LEARNING','เรียนรู้ระบบงานได้','ระบบ เครื่องมือ ขั้นตอนของทีม',2),
 ('TEAMWORK','ทำงานร่วมกับทีม','การสื่อสาร การช่วยเหลือ',3),
 ('DISCIPLINE','วินัยและการมาทำงาน','ข้อมูลการลา/มาสายจากระบบเวลา',4),
 ('COMMUNICATION','การสื่อสาร','สื่อสารชัดเจน รายงานความคืบหน้าสม่ำเสมอ',5),
 ('PROBLEM_SOLVING','การแก้ปัญหา','คิดวิเคราะห์ แก้ไขปัญหาเฉพาะหน้าได้ดี',6);

INSERT INTO pulse_checkpoints (code, name_th, offset_days, question_th) VALUES
 ('D-7','ก่อนเริ่มงาน 7 วัน',-7,'ตอนนี้รู้สึกอย่างไรกับงานใหม่?'),
 ('DAY1','วันแรก',0,'วันแรกเป็นอย่างไรบ้าง?'),
 ('WEEK1','สัปดาห์แรก',5,'สัปดาห์แรกปรับตัวได้ไหม?'),
 ('DAY30','30 วัน',30,'เดือนแรกเป็นอย่างไร?'),
 ('DAY60','60 วัน',60,'งานเป็นไปตามที่คาดไหม?'),
 ('DAY90','90 วัน',90,'พร้อมสำหรับการประเมินไหม?');

INSERT INTO benefit_types (code, name_th, eligibility_anchor, eligibility_offset_days, enrolling_team_id) VALUES
 ('FIRST_SALARY','เงินเดือนรอบแรก','fixed_payroll_cycle',0,(SELECT id FROM support_teams WHERE code='PAYROLL')),
 ('SOCIAL_SECURITY','ประกันสังคม','start_date',30,(SELECT id FROM support_teams WHERE code='PAYROLL')),
 ('GROUP_INSURANCE','ประกันกลุ่ม','probation_passed',0,(SELECT id FROM support_teams WHERE code='PAYROLL')),
 ('PVD','กองทุนสำรองเลี้ยงชีพ','probation_passed',0,(SELECT id FROM support_teams WHERE code='PAYROLL')),
 ('ANNUAL_LEAVE','ลาพักร้อน','probation_passed',0,(SELECT id FROM support_teams WHERE code='HR'));
UPDATE benefit_types SET applies_employment_types = ARRAY['permanent'] WHERE code IN ('GROUP_INSURANCE','PVD');

INSERT INTO app_settings (key, value) VALUES
 ('default_probation_days','119'), ('probation_reminder_days_before','7'),
 ('task_reminder_days_before','3'), ('otp_ttl_minutes','10'), ('otp_max_attempts','5'),
 ('action_link_ttl_hours','72');

-- ---------------- Template มาตรฐาน 119 วัน ----------------
INSERT INTO plan_templates (code, version, name_th, plan_length_days, min_lead_days, status, published_at)
VALUES ('STANDARD',1,'แผนมาตรฐาน 119 วัน',119,14,'published',now());

INSERT INTO template_selection_rules (plan_template_id, priority)
SELECT id, 1000 FROM plan_templates WHERE code='STANDARD';

INSERT INTO template_milestones (plan_template_id, code, name_th, offset_days, sort_order)
SELECT p.id, m.code, m.name, m.off, m.s FROM plan_templates p,
 (VALUES ('D-14','สัญญาและเอกสาร',-14,1),('D-7','เตรียมรับ',-7,2),('DAY1','วันแรก',0,3),
         ('MONTH1','เดือนแรก',30,4),('DAY119','ประเมินผ่านทดลองงาน',119,5)) AS m(code,name,off,s)
WHERE p.code='STANDARD';

INSERT INTO task_templates (plan_template_id, milestone_id, code, title_th, owner_type, owner_team_id,
                            offset_days, blocks_day1, evidence_type, applies_employment_types, applies_work_modes,
                            requires_probation, depends_on_code, sort_order)
SELECT p.id, (SELECT id FROM template_milestones WHERE plan_template_id=p.id AND code=t.ms),
       t.code, t.title, t.owner, (SELECT id FROM support_teams WHERE code=t.team),
       t.off, t.day1, t.ev, t.emp, t.wm, t.prob, t.dep, t.s
FROM plan_templates p,
 (VALUES
  ('D-14','HR_SEND_CONTRACT','ส่งสัญญาและรายการเอกสาร 8 รายการ','team','HR',-14,false,'none',NULL::text[],NULL::text[],NULL::boolean,NULL,1),
  ('D-14','NH_UPLOAD_DOCS','อัปโหลดเอกสาร + กรอกข้อมูลที่ขาด','new_hire',NULL,-10,false,'none',NULL,NULL,NULL,NULL,2),
  ('D-14','IT_CREATE_ACCOUNT','สร้างอีเมลบริษัท + บัญชี SSO','team','IT',-10,true,'text',NULL,NULL,NULL,NULL,3),
  ('D-7','HR_WELCOME_KIT','ส่ง Welcome Kit + ตารางวันแรก','team','HR',-7,false,'none',NULL,NULL,NULL,NULL,4),
  ('D-7','MGR_PICK_BUDDY','เลือก Buddy + แผนสัปดาห์แรก','manager',NULL,-7,true,'none',NULL,NULL,NULL,NULL,5),
  ('D-7','GA_BADGE','ทำบัตรพนักงาน','team','GA',-7,true,'serial',NULL,NULL,NULL,NULL,6),
  ('D-7','GA_PARKING_DESK','ที่จอดรถ + โต๊ะทำงาน','team','GA',-7,true,'text',NULL,ARRAY['office','hybrid'],NULL,NULL,7),
  ('D-7','GA_PPE','เบิกยูนิฟอร์ม + PPE','team','GA',-5,true,'text',NULL,ARRAY['site'],NULL,NULL,8),
  ('D-7','BUDDY_HELLO','ทักทายน้องก่อนเริ่มงาน','buddy',NULL,-5,false,'none',NULL,NULL,NULL,'MGR_PICK_BUDDY',9),
  ('D-7','IT_LAPTOP','ส่งมอบโน้ตบุ๊ก + เปิดสิทธิ์ระบบภายใน','team','IT',-3,true,'serial',NULL,NULL,NULL,'IT_CREATE_ACCOUNT',10),
  ('DAY1','HR_ORIENTATION','ปฐมนิเทศ + พบ Buddy','team','HR',0,false,'none',NULL,NULL,NULL,NULL,11),
  ('DAY1','SAFETY_INDUCTION','อบรมความปลอดภัยก่อนเข้าไซต์','team','SAFETY',0,false,'score',NULL,ARRAY['site'],NULL,'GA_PPE',12),
  ('MONTH1','TRAINING_PATH','เปิดแผนอบรมรายสัปดาห์','team','TRAINING',3,false,'none',NULL,NULL,NULL,NULL,13),
  ('MONTH1','BUDDY_WEEK1','Check-in สัปดาห์แรก','buddy',NULL,5,false,'text',NULL,NULL,NULL,NULL,14),
  ('MONTH1','PAYROLL_SETUP','บัญชีเงินเดือน + แจ้งเข้าประกันสังคม','team','PAYROLL',7,false,'none',NULL,NULL,NULL,'NH_UPLOAD_DOCS',15),
  ('MONTH1','MGR_CHECKIN_30','Check-in 30 วัน','manager',NULL,30,false,'text',NULL,NULL,true,NULL,16),
  ('DAY119','MGR_CHECKIN_60','Check-in 60 วัน','manager',NULL,60,false,'text',NULL,NULL,true,NULL,17),
  ('DAY119','MGR_CHECKIN_90','Check-in 90 วัน','manager',NULL,90,false,'text',NULL,NULL,true,NULL,18),
  ('DAY119','MGR_PROBATION_REVIEW','ประเมินผ่านทดลองงาน 4 ด้าน','manager',NULL,119,false,'none',NULL,NULL,true,NULL,19),
  ('DAY119','PAYROLL_BENEFITS','ลงทะเบียนประกันกลุ่ม + กองทุนสำรองฯ','team','PAYROLL',120,false,'none',ARRAY['permanent'],NULL,true,'MGR_PROBATION_REVIEW',20),
  ('DAY119','MGR_INTERN_SUMMARY','สรุปผลฝึกงาน + ใบรับรอง','manager',NULL,100,false,'file',ARRAY['intern'],NULL,NULL,NULL,21)
 ) AS t(ms,code,title,owner,team,off,day1,ev,emp,wm,prob,dep,s)
WHERE p.code='STANDARD';

-- งานประเมินโปรผูกกับ "วันครบทดลองงาน" ของแต่ละคน (ระยะทดลองงานไม่จำเป็นต้องเป็น 119 วันเสมอ)
UPDATE task_templates SET offset_anchor = 'probation_end', offset_days = -3 WHERE code = 'MGR_PROBATION_REVIEW';
UPDATE task_templates SET offset_anchor = 'probation_end', offset_days = 1  WHERE code = 'PAYROLL_BENEFITS';

-- แม่แบบข้อความแจ้งเตือน ({{...}} แทนค่าตอนส่ง)
INSERT INTO notification_templates (code, channel, subject_th, body_th) VALUES
 ('TASK_ASSIGNED','email','มีงานใหม่: {{task}}','งาน "{{task}}" ของ {{newHire}} กำหนดเสร็จ {{due}}'),
 ('TASK_DUE_SOON','email','ใกล้ครบกำหนด: {{task}}','งาน "{{task}}" ของ {{newHire}} ครบกำหนด {{due}}'),
 ('TASK_OVERDUE','email','งานเลยกำหนด: {{task}}','งาน "{{task}}" ของ {{newHire}} เลยกำหนดมา {{days}} วัน'),
 ('TASK_ESCALATED','email','แจ้ง HR: งานค้าง {{task}}','งาน "{{task}}" ของ {{newHire}} เลยกำหนด {{days}} วัน ยังไม่มีคนทำ'),
 ('TASK_ISSUE','portal','มีการแจ้งปัญหา: {{task}}','{{body}}'),
 ('NEW_HIRE_STARTED','portal','{{newHire}} เริ่มงานวันนี้','ยินดีต้อนรับ {{newHire}}'),
 ('PROBATION_REMINDER','email','อีก {{days}} วันครบทดลองงาน: {{newHire}}','กรุณาประเมินผลทดลองงานของ {{newHire}} ภายใน {{due}}');
