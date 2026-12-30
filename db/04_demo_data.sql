-- ข้อมูลตัวอย่างสำหรับ demo เท่านั้น (คน สถานที่ หน่วยงาน สมมติทั้งหมด)
-- ระบบจริง: org_units / positions / staff_users ซิงก์จาก spl_c2c_core_business แบบอ่านอย่างเดียว
SET search_path TO onboarding, public;

INSERT INTO locations (code, name_th, location_type, address, meeting_point, parking_info, dress_code, requires_ppe) VALUES
 ('HQ',    'สำนักงานใหญ่ (ตัวอย่าง)', 'office', 'กรุงเทพฯ', 'ล็อบบี้ชั้น 1 แจ้งชื่อที่ประชาสัมพันธ์', 'ลานจอดชั้น B2 (แสดงบัตรชั่วคราว)', 'ชุดสุภาพ', false),
 ('SITE01','ไซต์ก่อสร้างโครงการตัวอย่าง', 'site', 'ปทุมธานี', 'สำนักงานสนามหน้าไซต์', 'ลานจอดหน้าไซต์', 'ชุดหน้างาน + PPE ที่บริษัทจัดให้', true);

INSERT INTO org_units (core_org_unit_id, name_th, default_location_id) VALUES
 ('ORG-IT-APP', 'ฝ่ายพัฒนาระบบ', (SELECT id FROM locations WHERE code = 'HQ')),
 ('ORG-CON-01', 'ฝ่ายก่อสร้าง 1', (SELECT id FROM locations WHERE code = 'SITE01')),
 ('ORG-MKT',    'ฝ่ายการตลาด',   (SELECT id FROM locations WHERE code = 'HQ'));

INSERT INTO positions (core_position_id, name_th, job_family) VALUES
 ('POS-FE',   'Frontend Developer', 'engineering'),
 ('POS-SE',   'วิศวกรสนาม',         'construction'),
 ('POS-MKT-INT', 'นักศึกษาฝึกงานการตลาด', 'marketing');

INSERT INTO staff_users (email, display_name, org_unit_id) VALUES
 ('hr@demo.local',       'พี่นภา (HR)',              NULL),
 ('manager.it@demo.local','พี่ธนา (หัวหน้าพัฒนาระบบ)', (SELECT id FROM org_units WHERE core_org_unit_id = 'ORG-IT-APP')),
 ('manager.site@demo.local','พี่วิชัย (หัวหน้าไซต์)',  (SELECT id FROM org_units WHERE core_org_unit_id = 'ORG-CON-01')),
 ('manager.mkt@demo.local','พี่ศิริ (หัวหน้าการตลาด)', (SELECT id FROM org_units WHERE core_org_unit_id = 'ORG-MKT')),
 ('buddy@demo.local',    'พี่ต้น (Buddy)',            (SELECT id FROM org_units WHERE core_org_unit_id = 'ORG-IT-APP')),
 ('it@demo.local',       'พี่เอ็ม (IT)',              NULL),
 ('it.lead@demo.local',  'พี่ก้อง (หัวหน้า IT)',      NULL),
 ('ga@demo.local',       'พี่จอย (ธุรการ)',           NULL),
 ('payroll@demo.local',  'พี่แพร (Payroll)',          NULL),
 ('training@demo.local', 'พี่มิ้นท์ (ฝึกอบรม)',       NULL),
 ('safety@demo.local',   'พี่บอย (จป.)',              NULL);

INSERT INTO user_roles (user_id, role_code, scope_org_unit_id)
SELECT u.id, r.role, (SELECT id FROM org_units WHERE core_org_unit_id = r.org)
FROM (VALUES ('hr@demo.local','HR_ADMIN',NULL), ('hr@demo.local','HR',NULL),
             ('manager.it@demo.local','MANAGER','ORG-IT-APP'), ('manager.site@demo.local','MANAGER','ORG-CON-01'),
             ('manager.mkt@demo.local','MANAGER','ORG-MKT'), ('buddy@demo.local','BUDDY',NULL),
             ('it@demo.local','SUPPORT',NULL), ('it.lead@demo.local','SUPPORT',NULL), ('ga@demo.local','SUPPORT',NULL),
             ('payroll@demo.local','SUPPORT',NULL), ('training@demo.local','SUPPORT',NULL), ('safety@demo.local','SUPPORT',NULL)
     ) AS r(email, role, org)
JOIN staff_users u ON u.email = r.email::citext;

INSERT INTO support_team_members (team_id, user_id, is_lead)
SELECT t.id, u.id, m.lead
FROM (VALUES ('HR','hr@demo.local',true), ('IT','it@demo.local',false), ('IT','it.lead@demo.local',true),
             ('GA','ga@demo.local',true), ('PAYROLL','payroll@demo.local',true),
             ('TRAINING','training@demo.local',true), ('SAFETY','safety@demo.local',true)) AS m(team, email, lead)
JOIN support_teams t ON t.code = m.team
JOIN staff_users u ON u.email = m.email::citext;

UPDATE support_teams t SET escalation_user_id = m.user_id
FROM support_team_members m WHERE m.team_id = t.id AND m.is_lead;

-- อีเมลกลางของทีม (ใช้ตอนงานยังไม่มีคนรับ)
UPDATE support_teams SET notify_email = lower(code) || '-team@demo.local';

-- เบอร์ภายใน (สมมติ) แสดงในพอร์ทัลให้น้องใหม่ติดต่อหัวหน้า
UPDATE staff_users u SET phone = v.ext
FROM (VALUES ('manager.it@demo.local','1201'), ('manager.site@demo.local','1202'), ('manager.mkt@demo.local','1203')) AS v(email, ext)
WHERE u.email = v.email::citext;
