-- =====================================================================
-- C2C Onboarding — business logic ในฐานข้อมูล (PL/pgSQL)
-- backend .NET เรียกฟังก์ชันเหล่านี้ผ่าน Npgsql; ทุกฟังก์ชันทำงานใน transaction เดียว
--
-- รหัสข้อผิดพลาด (SQLSTATE) ที่ API แปลงเป็น HTTP:
--   OB400 ข้อมูลไม่ครบ/ผิดรูปแบบ  -> 400
--   OB403 ไม่มีสิทธิ์              -> 403
--   OB404 ไม่พบข้อมูล             -> 404
--   OB409 ขัดกับสถานะปัจจุบัน      -> 409
--   OB422 ทำไม่ได้ตามกติกางาน      -> 422
-- =====================================================================
SET search_path TO onboarding, public;

-- ---------------------------------------------------------------------
-- รุ่น 19 (ข้อเสนอจากพี่สตาฟ): รับทราบงาน / เอกสารที่ต้องใช้ตัวจริง / ขอที่จอดรถ / ติดต่อหัวหน้า
-- ไฟล์นี้รันซ้ำทุกครั้งที่ docker compose up จึงเพิ่มคอลัมน์แบบ IF NOT EXISTS ข้อมูลเดิมไม่หาย
-- ---------------------------------------------------------------------
ALTER TABLE onboarding.tasks
  ADD COLUMN IF NOT EXISTS acknowledged_at timestamptz,
  ADD COLUMN IF NOT EXISTS acknowledged_by uuid REFERENCES onboarding.staff_users(id);
ALTER TABLE onboarding.staff_users ADD COLUMN IF NOT EXISTS phone text;      -- เบอร์ภายใน แสดงในพอร์ทัลน้องใหม่
ALTER TABLE onboarding.new_hires   ADD COLUMN IF NOT EXISTS vehicle_plate text;
ALTER TABLE onboarding.new_hire_documents
  ADD COLUMN IF NOT EXISTS original_received_at timestamptz,
  ADD COLUMN IF NOT EXISTS original_received_by uuid REFERENCES onboarding.staff_users(id);
-- ปัญหาของงาน: รอรับเรื่อง -> กำลังแก้ไข (received_at) -> แก้ไขแล้ว (resolved_at + resolution)
ALTER TABLE onboarding.task_comments
  ADD COLUMN IF NOT EXISTS received_at timestamptz,
  ADD COLUMN IF NOT EXISTS received_by uuid REFERENCES onboarding.staff_users(id),
  ADD COLUMN IF NOT EXISTS resolution  text;
INSERT INTO onboarding.notification_templates (code, channel, subject_th, body_th) VALUES
 ('ISSUE_RESOLVED', 'portal', 'แก้ปัญหาแล้ว: {{task}}', '{{resolution}}')
ON CONFLICT (code) DO NOTHING;
-- เช็กอินความรู้สึกได้ทุกเมื่อ เก็บทุกครั้ง ไม่ทับของเดิม
ALTER TABLE onboarding.pulse_responses DROP CONSTRAINT IF EXISTS pulse_responses_new_hire_id_checkpoint_code_key;
CREATE INDEX IF NOT EXISTS pulse_responses_hire_time_idx ON onboarding.pulse_responses (new_hire_id, responded_at DESC);
UPDATE onboarding.pulse_checkpoints SET question_th = 'ใกล้ครบทดลองงานแล้ว รู้สึกอย่างไรบ้าง?' WHERE code = 'DAY90' AND question_th = 'พร้อมสำหรับการประเมินไหม?';
-- online = อัปโหลดอย่างเดียว / copy_then_original = อัปโหลดสำเนาก่อน นำตัวจริงมาวันเริ่มงาน / onsite = ส่งออนไลน์ไม่ได้ เซ็นตัวจริงวันเริ่มงาน
ALTER TABLE onboarding.document_types ADD COLUMN IF NOT EXISTS submission_mode text NOT NULL DEFAULT 'online'
  CHECK (submission_mode IN ('online', 'copy_then_original', 'onsite'));

UPDATE onboarding.document_types SET submission_mode = 'onsite', name_th = 'สัญญาจ้าง', due_offset_days = 0
 WHERE code = 'CONTRACT' AND submission_mode = 'online';
UPDATE onboarding.document_types SET submission_mode = 'copy_then_original'
 WHERE code IN ('ID_CARD', 'HOUSE_REG', 'EDUCATION', 'MEDICAL_CERT') AND submission_mode = 'online';
UPDATE onboarding.document_types SET description = 'ออกให้ไม่เกิน 1 เดือนก่อนวันเริ่มงาน' WHERE code = 'MEDICAL_CERT' AND description IS NULL;
INSERT INTO onboarding.document_types (code, name_th, is_required, due_offset_days, sort_order)
VALUES ('PARKING', 'สำเนาทะเบียนรถ (ขอที่จอดรถ)', false, -3, 9) ON CONFLICT (code) DO NOTHING;
-- เอกสารเฉพาะประเภทพนักงาน (พี่สตาฟแจ้ง 30 ธ.ค.) วิธีส่งเป็นค่าเริ่มต้น รอ HR ยืนยัน
INSERT INTO onboarding.document_types (code, name_th, description, applies_employment_types, submission_mode, sort_order) VALUES
  ('INTERNSHIP_LETTER', 'หนังสือส่งตัวจากสถานศึกษา', 'ขอได้จากคณะหรือศูนย์สหกิจของสถานศึกษา', ARRAY['intern'], 'copy_then_original', 10),
  ('SALARY_CERT', 'หนังสือรับรองเงินเดือน (ที่ทำงานเดิม)', 'ถ้าไม่เคยทำงานมาก่อน แจ้ง HR เพื่อขอยกเว้น', ARRAY['permanent', 'contract'], 'copy_then_original', 11),
  ('RESIGNATION_CERT', 'หนังสือรับรองการออกจากงาน (ที่ทำงานเดิม)', 'ถ้าไม่เคยทำงานมาก่อน แจ้ง HR เพื่อขอยกเว้น', ARRAY['permanent', 'contract'], 'copy_then_original', 12)
ON CONFLICT (code) DO NOTHING;
-- คนที่มีแผนอยู่แล้ว: เพิ่มให้เฉพาะคนที่ยังไม่เริ่มงานและยังส่งเอกสารไม่ครบ กำหนดส่งเท่ากับเอกสารใบอื่น
INSERT INTO onboarding.new_hire_documents (new_hire_id, document_type_id, due_date)
SELECT h.id, dt.id, ref.due_date
  FROM onboarding.new_hires h
  JOIN onboarding.document_types dt ON dt.code IN ('INTERNSHIP_LETTER', 'SALARY_CERT', 'RESIGNATION_CERT') AND h.employment_type = ANY (dt.applies_employment_types)
  JOIN onboarding.document_types rt ON rt.code = 'EDUCATION'
  JOIN onboarding.new_hire_documents ref ON ref.new_hire_id = h.id AND ref.document_type_id = rt.id
 WHERE h.status = 'preboarding'
   AND EXISTS (SELECT 1 FROM onboarding.tasks t WHERE t.new_hire_id = h.id AND t.code = 'NH_UPLOAD_DOCS' AND t.status IN ('pending', 'in_progress', 'blocked'))
ON CONFLICT (new_hire_id, document_type_id) DO NOTHING;
UPDATE onboarding.task_templates SET title_th = 'แจ้งรายการเอกสาร + นัดเซ็นสัญญาวันเริ่มงาน' WHERE code = 'HR_SEND_CONTRACT' AND title_th = 'ส่งสัญญาและรายการเอกสาร 8 รายการ';
UPDATE onboarding.tasks          SET title_th = 'แจ้งรายการเอกสาร + นัดเซ็นสัญญาวันเริ่มงาน' WHERE code = 'HR_SEND_CONTRACT' AND title_th = 'ส่งสัญญาและรายการเอกสาร 8 รายการ' AND status <> 'done';
-- คนที่มีแผนอยู่แล้วก่อนอัปเดต: สัญญาเลื่อนไปเซ็นวันเริ่มงาน และขอที่จอดรถได้
UPDATE onboarding.new_hire_documents d SET due_date = h.start_date
  FROM onboarding.new_hires h, onboarding.document_types dt
 WHERE h.id = d.new_hire_id AND dt.id = d.document_type_id AND dt.submission_mode = 'onsite'
   AND d.status = 'not_submitted' AND d.due_date IS DISTINCT FROM h.start_date;
INSERT INTO onboarding.new_hire_documents (new_hire_id, document_type_id)
SELECT h.id, dt.id FROM onboarding.new_hires h, onboarding.document_types dt
 WHERE dt.code = 'PARKING' AND h.status IN ('preboarding', 'onboarding', 'probation_extended')
ON CONFLICT (new_hire_id, document_type_id) DO NOTHING;


-- ---------------------------------------------------------------------
-- ตัวช่วยเรื่องวันที่
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION onboarding.is_workday(d date) RETURNS boolean
LANGUAGE sql STABLE AS $$
  SELECT extract(isodow FROM d) < 6
     AND NOT EXISTS (SELECT 1 FROM onboarding.holidays h WHERE h.holiday_date = d);
$$;

CREATE OR REPLACE FUNCTION onboarding.prev_workday(d date) RETURNS date
LANGUAGE plpgsql STABLE AS $$
DECLARE x date := d;
BEGIN
  WHILE NOT onboarding.is_workday(x) LOOP x := x - 1; END LOOP;
  RETURN x;
END $$;

CREATE OR REPLACE FUNCTION onboarding.next_workday(d date) RETURNS date
LANGUAGE plpgsql STABLE AS $$
DECLARE x date := d;
BEGIN
  WHILE NOT onboarding.is_workday(x) LOOP x := x + 1; END LOOP;
  RETURN x;
END $$;

-- กำหนดส่งของงาน: งานก่อนเริ่มงานเลื่อนไปวันทำการก่อนหน้า งานหลังเริ่มงานเลื่อนไปวันทำการถัดไป
-- ถ้ากำหนดส่งเลยมาแล้ว (แผนเร่งด่วน) ให้ทำภายใน D+urgent_offset หรือวันนี้ แล้วแต่อันไหนช้ากว่า
CREATE OR REPLACE FUNCTION onboarding.compute_due(p_start date, p_anchor date, p_offset int,
                                                  p_urgent_offset int, p_today date) RETURNS date
LANGUAGE plpgsql STABLE AS $$
DECLARE d date := p_anchor + p_offset;
BEGIN
  IF p_offset < 0 THEN d := onboarding.prev_workday(d);
  ELSIF p_offset > 0 THEN d := onboarding.next_workday(d);
  END IF;
  IF d < p_today THEN
    d := greatest(p_today, p_start + p_urgent_offset);
  END IF;
  RETURN d;
END $$;

CREATE OR REPLACE FUNCTION onboarding.setting_int(p_key text, p_default int) RETURNS int
LANGUAGE sql STABLE AS $$
  SELECT coalesce((SELECT (value #>> '{}')::int FROM onboarding.app_settings WHERE key = p_key), p_default);
$$;

-- วันนี้ของระบบ: ปกติคือวันจริง ถ้ากดข้ามวันตอน demo จะเป็นวันที่จำลองไว้ (run_daily_jobs เป็นคนจำ)
CREATE OR REPLACE FUNCTION onboarding.app_today() RETURNS date
LANGUAGE sql STABLE AS $$
  SELECT greatest(current_date, (SELECT (value #>> '{}')::date FROM onboarding.app_settings WHERE key = 'demo_today'));
$$;

-- นับเฉพาะเอกสารที่น้องต้องอัปโหลด (ไม่นับที่ HR ยกเว้น ที่เซ็นตัวจริงวันเริ่มงาน และที่ขอเพิ่มเองอย่างที่จอดรถ)
CREATE OR REPLACE VIEW onboarding.v_new_hire_overview AS
SELECT h.id, h.nickname, h.first_name_th, h.last_name_th, h.employment_type, h.work_mode, h.status,
       h.start_date, (onboarding.app_today() - h.start_date) AS day_no,
       r.readiness_pct,
       (SELECT count(*) FROM onboarding.new_hire_documents d JOIN onboarding.document_types dt ON dt.id = d.document_type_id
         WHERE d.new_hire_id = h.id AND dt.is_required AND dt.submission_mode <> 'onsite'
           AND d.status = 'approved') AS docs_ok,
       (SELECT count(*) FROM onboarding.new_hire_documents d JOIN onboarding.document_types dt ON dt.id = d.document_type_id
         WHERE d.new_hire_id = h.id AND dt.is_required AND dt.submission_mode <> 'onsite'
           AND d.status <> 'waived') AS docs_total,
       (SELECT count(*) FROM onboarding.tasks t WHERE t.new_hire_id = h.id AND t.status IN ('pending','in_progress','blocked')
           AND t.due_date < onboarding.app_today()) AS overdue_tasks,
       (SELECT mood_score FROM onboarding.pulse_responses pr WHERE pr.new_hire_id = h.id ORDER BY responded_at DESC LIMIT 1) AS last_mood,
       (SELECT count(*) FROM (SELECT mood_score FROM onboarding.pulse_responses pr WHERE pr.new_hire_id = h.id
                              ORDER BY responded_at DESC LIMIT 2) x WHERE x.mood_score = 1) = 2 AS mood_drop_flag
FROM onboarding.new_hires h
LEFT JOIN onboarding.v_day1_readiness r ON r.new_hire_id = h.id
WHERE h.deleted_at IS NULL;

-- วันแรกที่หัวหน้าประเมินได้ (ปรับจำนวนวันได้ที่ app_settings: probation_review_open_days)
CREATE OR REPLACE FUNCTION onboarding.review_opens_on(p_probation_end date) RETURNS date
LANGUAGE sql STABLE AS $$
  SELECT p_probation_end - onboarding.setting_int('probation_review_open_days', 14);
$$;

-- งานที่ต้องเสร็จหรือถูกข้ามก่อนให้ "ผ่าน" · ไม่นับงานประเมินเอง และงานที่ทำได้หลังประเมินเท่านั้น
CREATE OR REPLACE FUNCTION onboarding.probation_blockers(p_hire uuid) RETURNS SETOF onboarding.tasks
LANGUAGE sql STABLE AS $$
  SELECT t.* FROM onboarding.tasks t
  JOIN onboarding.onboarding_plans p ON p.id = t.plan_id AND p.status = 'active'
  WHERE t.new_hire_id = p_hire AND t.status IN ('pending', 'in_progress', 'blocked')
    AND t.code NOT LIKE 'MGR_PROBATION_REVIEW%'
    AND NOT EXISTS (SELECT 1 FROM onboarding.task_dependencies d JOIN onboarding.tasks x ON x.id = d.depends_on_task_id
                     WHERE d.task_id = t.id AND x.code LIKE 'MGR_PROBATION_REVIEW%')
  ORDER BY t.due_date, t.code;
$$;

CREATE OR REPLACE FUNCTION onboarding.assert_can_pass(p_hire uuid) RETURNS void
LANGUAGE plpgsql STABLE AS $$
DECLARE v_n int; v_list text;
BEGIN
  SELECT count(*), string_agg(title_th, ', ') INTO v_n, v_list FROM onboarding.probation_blockers(p_hire);
  IF v_n > 0 THEN
    RAISE EXCEPTION 'ยังให้ผ่านไม่ได้ เหลืองานค้าง % งาน: % (ทำให้เสร็จ หรือให้ HR ข้ามงานพร้อมเหตุผล)', v_n, v_list
      USING ERRCODE = 'OB409';
  END IF;
END $$;

CREATE OR REPLACE FUNCTION onboarding.hire_display_name(p_hire uuid) RETURNS text
LANGUAGE sql STABLE AS $$
  SELECT CASE WHEN coalesce(nickname, '') IN ('', first_name_th) THEN first_name_th || ' ' || last_name_th
              ELSE nickname || ' (' || first_name_th || ' ' || last_name_th || ')' END
  FROM onboarding.new_hires WHERE id = p_hire;
$$;

-- ---------------------------------------------------------------------
-- สถานะพนักงานใหม่ (ตรวจว่าเปลี่ยนได้ + เก็บประวัติ)
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION onboarding.set_status(p_hire uuid, p_to text, p_source text,
                                                 p_by uuid, p_reason text) RETURNS void
LANGUAGE plpgsql AS $$
DECLARE v_from text;
BEGIN
  SELECT status INTO v_from FROM onboarding.new_hires WHERE id = p_hire AND deleted_at IS NULL FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'ไม่พบพนักงานใหม่' USING ERRCODE = 'OB404'; END IF;
  IF v_from = p_to THEN RETURN; END IF;
  IF NOT (
       (v_from = 'pending_confirmation' AND p_to IN ('preboarding','onboarding','rejected','withdrawn'))
    OR (v_from = 'preboarding'          AND p_to IN ('onboarding','withdrawn'))
    OR (v_from = 'onboarding'           AND p_to IN ('probation_extended','passed','completed','not_passed','resigned'))
    OR (v_from = 'probation_extended'   AND p_to IN ('passed','not_passed','resigned'))
  ) THEN
    RAISE EXCEPTION 'เปลี่ยนสถานะจาก % เป็น % ไม่ได้', v_from, p_to USING ERRCODE = 'OB409';
  END IF;

  UPDATE onboarding.new_hires
     SET status = p_to, status_reason = p_reason, row_version = row_version + 1
   WHERE id = p_hire;
  INSERT INTO onboarding.new_hire_status_history (new_hire_id, from_status, to_status, reason, source, changed_by)
  VALUES (p_hire, v_from, p_to, p_reason, p_source, p_by);
END $$;

-- ปิดงานที่ยังเปิดอยู่ทั้งหมดของแผน (ใช้ตอนถอนตัว/ไม่ผ่าน/สร้างแผนใหม่)
CREATE OR REPLACE FUNCTION onboarding.cancel_open_tasks(p_plan uuid, p_reason text) RETURNS int
LANGUAGE plpgsql AS $$
DECLARE n int;
BEGIN
  WITH c AS (
    UPDATE onboarding.tasks SET status = 'cancelled', row_version = row_version + 1
     WHERE plan_id = p_plan AND status IN ('pending','in_progress','blocked')
    RETURNING id
  )
  INSERT INTO onboarding.task_events (task_id, event_type, to_value, actor_system, payload)
  SELECT id, 'status_changed', 'cancelled', true, jsonb_build_object('reason', p_reason) FROM c;
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n;
END $$;

CREATE OR REPLACE FUNCTION onboarding.close_active_plan(p_hire uuid, p_plan_status text, p_reason text) RETURNS void
LANGUAGE plpgsql AS $$
DECLARE v_plan uuid;
BEGIN
  SELECT id INTO v_plan FROM onboarding.onboarding_plans WHERE new_hire_id = p_hire AND status = 'active';
  IF v_plan IS NULL THEN RETURN; END IF;
  PERFORM onboarding.cancel_open_tasks(v_plan, p_reason);
  UPDATE onboarding.onboarding_plans SET status = p_plan_status, closed_at = now(), close_reason = p_reason
   WHERE id = v_plan;
END $$;

-- ---------------------------------------------------------------------
-- การแจ้งเตือน (เข้าคิว; ตัวส่งจริงอยู่ใน backend)
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION onboarding.queue_notification(p_template text, p_channel text, p_user uuid,
                                                         p_team uuid, p_hire uuid, p_task uuid,
                                                         p_payload jsonb, p_dedupe text) RETURNS boolean
LANGUAGE plpgsql AS $$
DECLARE n int;
BEGIN
  IF p_user IS NULL AND p_team IS NULL AND p_hire IS NULL THEN RETURN false; END IF;
  INSERT INTO onboarding.notifications (template_code, channel, recipient_user_id, recipient_team_id,
                                        recipient_new_hire_id, related_task_id, payload, dedupe_key)
  VALUES (p_template, p_channel, p_user, p_team, p_hire, p_task, p_payload, p_dedupe)
  ON CONFLICT (dedupe_key) DO NOTHING;
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n > 0;
END $$;

-- ---------------------------------------------------------------------
-- เลือก template ตามกฎ (priority น้อยตรวจก่อน)
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION onboarding.select_template(p_hire uuid) RETURNS uuid
LANGUAGE sql STABLE AS $$
  SELECT r.plan_template_id
  FROM onboarding.new_hires h
  JOIN onboarding.template_selection_rules r ON r.is_active
  JOIN onboarding.plan_templates t ON t.id = r.plan_template_id AND t.status = 'published'
  WHERE h.id = p_hire
    AND (r.employment_types IS NULL OR h.employment_type = ANY (r.employment_types))
    AND (r.work_modes       IS NULL OR h.work_mode       = ANY (r.work_modes))
    AND (r.org_unit_ids     IS NULL OR h.org_unit_id     = ANY (r.org_unit_ids))
    AND (r.position_ids     IS NULL OR h.position_id     = ANY (r.position_ids))
  ORDER BY r.priority, t.version DESC
  LIMIT 1;
$$;

-- ---------------------------------------------------------------------
-- อุปกรณ์พื้นฐาน 5 อย่างสำหรับทุกฝ่าย + อุปกรณ์เฉพาะฝ่าย (ฝ่ายขาย: ยูนิฟอร์ม / ฝ่ายวิศวกร: ชุดเซฟตี้)
-- ---------------------------------------------------------------------
INSERT INTO onboarding.org_units (core_org_unit_id, name_th, default_location_id)
SELECT 'ORG-SALES', 'ฝ่ายขาย', (SELECT id FROM onboarding.locations WHERE code = 'HQ')
WHERE NOT EXISTS (SELECT 1 FROM onboarding.org_units WHERE core_org_unit_id = 'ORG-SALES');

INSERT INTO onboarding.positions (core_position_id, name_th, job_family) VALUES
 ('POS-SALES', 'เจ้าหน้าที่ฝ่ายขาย', 'sales'),
 ('POS-MKT',   'เจ้าหน้าที่การตลาด',  'marketing')
ON CONFLICT (core_position_id) DO NOTHING;

-- ทุกฝ่ายต้องได้รับครบ 5 อย่างพื้นฐาน (อีเมลบริษัท, โน้ตบุ๊ก, สิทธิ์ระบบภายใน, บัตรจอดรถ+ที่จอดรถ, บัตรพนักงาน) + แยกโต๊ะทำงานเป็นอีกรายการ
UPDATE onboarding.task_templates
   SET title_th = 'บัตรจอดรถ + ที่จอดรถ',
       applies_work_modes = NULL
 WHERE code = 'GA_PARKING_DESK';

UPDATE onboarding.tasks
   SET title_th = 'บัตรจอดรถ + ที่จอดรถ'
 WHERE code = 'GA_PARKING_DESK' AND title_th NOT LIKE '%(ทะเบียน %';  -- น้องแจ้งทะเบียนรถไว้แล้ว ไม่ต้องทับ

INSERT INTO onboarding.task_templates (
  plan_template_id, milestone_id, code, title_th, owner_type, owner_team_id,
  offset_days, blocks_day1, evidence_type, sort_order
)
SELECT pt.id,
       tm.id,
       'GA_DESK',
       'จัดเตรียมโต๊ะทำงาน',
       'team',
       (SELECT id FROM onboarding.support_teams WHERE code = 'GA'),
       -7,
       true,
       'text',
       7
FROM onboarding.plan_templates pt
LEFT JOIN onboarding.template_milestones tm
  ON tm.plan_template_id = pt.id AND tm.code = 'D-7'
WHERE pt.status = 'published'
  AND NOT EXISTS (
    SELECT 1 FROM onboarding.task_templates x
     WHERE x.plan_template_id = pt.id AND x.code = 'GA_DESK'
  );

-- เติมงาน "จัดเตรียมโต๊ะทำงาน" ให้แผนที่กำลังใช้งานอยู่ด้วย
INSERT INTO onboarding.tasks (
  plan_id, new_hire_id, task_template_id, milestone_id, code, title_th,
  owner_type, owner_team_id, due_date, original_due_date, blocks_day1, is_mandatory, evidence_type
)
SELECT p.id,
       p.new_hire_id,
       tt.id,
       pm.id,
       'GA_DESK',
       'จัดเตรียมโต๊ะทำงาน',
       'team',
       tt.owner_team_id,
       coalesce(pk.due_date, h.start_date - 7),
       coalesce(pk.original_due_date, h.start_date - 7),
       true,
       true,
       'text'
FROM onboarding.onboarding_plans p
JOIN onboarding.new_hires h ON h.id = p.new_hire_id AND h.deleted_at IS NULL
JOIN onboarding.task_templates tt ON tt.plan_template_id = p.plan_template_id AND tt.code = 'GA_DESK'
LEFT JOIN onboarding.plan_milestones pm ON pm.plan_id = p.id AND pm.code = 'D-7'
LEFT JOIN onboarding.tasks pk ON pk.plan_id = p.id AND pk.code = 'GA_PARKING_DESK'
WHERE p.status = 'active'
  AND NOT EXISTS (
    SELECT 1 FROM onboarding.tasks x WHERE x.plan_id = p.id AND x.code = 'GA_DESK'
  );

UPDATE onboarding.task_templates
   SET title_th = 'เบิกชุดเซฟตี้ของบริษัท (PPE)'
 WHERE code = 'GA_PPE';

-- ปิดงาน "เลือก Buddy + แผนสัปดาห์แรก" ออกจากแผนของทุกคน และปลด dependency ของ BUDDY_HELLO
UPDATE onboarding.task_templates
   SET is_active = false
 WHERE code = 'MGR_PICK_BUDDY';

UPDATE onboarding.task_templates
   SET depends_on_code = NULL
 WHERE depends_on_code = 'MGR_PICK_BUDDY';

DELETE FROM onboarding.tasks
 WHERE code = 'MGR_PICK_BUDDY';

-- อัปเดตชื่องานประเมินทดลองงานให้ตรงกับแบบประเมิน 6 ด้าน
UPDATE onboarding.task_templates
   SET title_th = 'ประเมินผ่านทดลองงาน 6 ด้าน'
 WHERE code = 'MGR_PROBATION_REVIEW';

UPDATE onboarding.tasks
   SET title_th = 'ประเมินผ่านทดลองงาน 6 ด้าน'
 WHERE code = 'MGR_PROBATION_REVIEW';

-- ฝ่ายขาย: เพิ่มงานเบิกชุดยูนิฟอร์มฝ่ายขายอัตโนมัติ
INSERT INTO onboarding.task_templates (
  plan_template_id, milestone_id, code, title_th, owner_type, owner_team_id,
  offset_days, blocks_day1, evidence_type, applies_position_ids, sort_order
)
SELECT pt.id,
       tm.id,
       'GA_SALES_UNIFORM',
       'เบิกชุดยูนิฟอร์มฝ่ายขาย',
       'team',
       (SELECT id FROM onboarding.support_teams WHERE code = 'GA'),
       -5,
       true,
       'text',
       ARRAY[(SELECT id FROM onboarding.positions WHERE core_position_id = 'POS-SALES')],
       8
FROM onboarding.plan_templates pt
LEFT JOIN onboarding.template_milestones tm
  ON tm.plan_template_id = pt.id AND tm.code = 'D-7'
WHERE pt.status = 'published'
  AND NOT EXISTS (
    SELECT 1 FROM onboarding.task_templates x
     WHERE x.plan_template_id = pt.id AND x.code = 'GA_SALES_UNIFORM'
  );

-- ---------------------------------------------------------------------
-- สร้างแผนจริงจาก template (งาน + เอกสาร + สวัสดิการ)
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION onboarding.generate_plan(p_hire uuid, p_by uuid) RETURNS uuid
LANGUAGE plpgsql AS $$
DECLARE
  h          onboarding.new_hires%ROWTYPE;
  t          onboarding.plan_templates%ROWTYPE;
  v_tpl      uuid;
  v_plan     uuid;
  v_urgent   boolean;
  v_prob_end date;
  v_today    date := current_date;
BEGIN
  SELECT * INTO h FROM onboarding.new_hires WHERE id = p_hire AND deleted_at IS NULL;
  IF NOT FOUND THEN RAISE EXCEPTION 'ไม่พบพนักงานใหม่' USING ERRCODE = 'OB404'; END IF;

  v_tpl := onboarding.select_template(p_hire);
  IF v_tpl IS NULL THEN
    RAISE EXCEPTION 'ไม่มี template ที่เผยแพร่แล้วซึ่งตรงกับพนักงานคนนี้' USING ERRCODE = 'OB409';
  END IF;
  SELECT * INTO t FROM onboarding.plan_templates WHERE id = v_tpl;

  -- มีแผนเดิมอยู่ = สร้างใหม่ทับ (เช่น เปลี่ยนประเภทการจ้าง)
  PERFORM onboarding.close_active_plan(p_hire, 'superseded', 'สร้างแผนใหม่');

  v_urgent   := (h.start_date - v_today) < t.min_lead_days;
  v_prob_end := coalesce(h.probation_end_date, h.start_date + coalesce(h.probation_days, t.plan_length_days));

  INSERT INTO onboarding.onboarding_plans (new_hire_id, plan_template_id, is_urgent, generated_by)
  VALUES (p_hire, v_tpl, v_urgent, p_by)
  RETURNING id INTO v_plan;

  UPDATE onboarding.new_hires SET is_urgent_plan = v_urgent WHERE id = p_hire;

  INSERT INTO onboarding.plan_milestones (plan_id, code, name_th, due_date, sort_order)
  SELECT v_plan, m.code, m.name_th, h.start_date + m.offset_days, m.sort_order
  FROM onboarding.template_milestones m WHERE m.plan_template_id = v_tpl;

  INSERT INTO onboarding.tasks (plan_id, new_hire_id, task_template_id, milestone_id, code, title_th, description,
                                owner_type, owner_team_id, assignee_user_id, due_date, original_due_date,
                                blocks_day1, is_mandatory, evidence_type)
  SELECT v_plan, p_hire, tt.id, pm.id, tt.code, tt.title_th, tt.description,
         tt.owner_type, tt.owner_team_id,
         CASE tt.owner_type WHEN 'manager' THEN h.manager_user_id
                            WHEN 'buddy'   THEN h.buddy_user_id
                            WHEN 'hr'      THEN h.hr_owner_user_id END,
         d.due, d.due, tt.blocks_day1, tt.is_mandatory, tt.evidence_type
  FROM onboarding.task_templates tt
  LEFT JOIN onboarding.template_milestones tm ON tm.id = tt.milestone_id
  LEFT JOIN onboarding.plan_milestones pm ON pm.plan_id = v_plan AND pm.code = tm.code
  CROSS JOIN LATERAL (
    SELECT onboarding.compute_due(
             h.start_date,
             CASE tt.offset_anchor WHEN 'probation_end' THEN v_prob_end
                                   WHEN 'confirmed_at'  THEN coalesce(h.confirmed_at::date, v_today)
                                   ELSE h.start_date END,
             tt.offset_days, t.urgent_deadline_offset, v_today) AS due
  ) d
  WHERE tt.plan_template_id = v_tpl AND tt.is_active
    AND (tt.applies_employment_types IS NULL OR h.employment_type = ANY (tt.applies_employment_types))
    AND (tt.applies_work_modes       IS NULL OR h.work_mode       = ANY (tt.applies_work_modes))
    AND (tt.applies_position_ids     IS NULL OR h.position_id     = ANY (tt.applies_position_ids))
    AND (tt.requires_probation       IS NULL OR tt.requires_probation = (h.probation_days IS NOT NULL))
  ORDER BY tt.sort_order;

  -- งานที่ต้องรองานอื่น (เฉพาะงานที่อยู่ในแผนนี้ทั้งคู่)
  INSERT INTO onboarding.task_dependencies (task_id, depends_on_task_id)
  SELECT t1.id, t2.id
  FROM onboarding.tasks t1
  JOIN onboarding.task_templates tt ON tt.id = t1.task_template_id AND tt.depends_on_code IS NOT NULL
  JOIN onboarding.tasks t2 ON t2.plan_id = v_plan AND t2.code = tt.depends_on_code
  WHERE t1.plan_id = v_plan;

  -- งานที่รองานอื่นต้องไม่ครบกำหนดก่อนงานที่รอ (เกิดได้ในแผนเร่งด่วน) ทำซ้ำจนลงตัว
  LOOP
    UPDATE onboarding.tasks a SET due_date = b.due_date, original_due_date = b.due_date
      FROM onboarding.task_dependencies d JOIN onboarding.tasks b ON b.id = d.depends_on_task_id
     WHERE d.task_id = a.id AND a.plan_id = v_plan AND a.due_date < b.due_date;
    EXIT WHEN NOT FOUND;
  END LOOP;

  INSERT INTO onboarding.task_checklist_items (task_id, label, sort_order)
  SELECT tk.id, ci.label, ci.sort_order
  FROM onboarding.tasks tk
  JOIN onboarding.task_template_checklist_items ci ON ci.task_template_id = tk.task_template_id
  WHERE tk.plan_id = v_plan;

  INSERT INTO onboarding.task_events (task_id, event_type, to_value, actor_user_id, actor_system)
  SELECT id, 'created', due_date::text, p_by, p_by IS NULL FROM onboarding.tasks WHERE plan_id = v_plan;

  -- แจ้งทีม/คนที่รับงาน
  PERFORM onboarding.queue_notification('TASK_ASSIGNED', 'email', tk.assignee_user_id, tk.owner_team_id,
            NULL, tk.id,
            jsonb_build_object('task', tk.title_th, 'newHire', onboarding.hire_display_name(p_hire), 'due', tk.due_date),
            'assigned:' || tk.id)
  FROM onboarding.tasks tk
  WHERE tk.plan_id = v_plan AND tk.owner_type <> 'new_hire';

  -- เอกสาร (ถ้ามีอยู่แล้วจากแผนเดิมไม่สร้างซ้ำ)
  INSERT INTO onboarding.new_hire_documents (new_hire_id, document_type_id, due_date)
  SELECT p_hire, dt.id, onboarding.compute_due(h.start_date, h.start_date, dt.due_offset_days, t.urgent_deadline_offset, v_today)
  FROM onboarding.document_types dt
  WHERE dt.is_active
    AND (dt.applies_employment_types IS NULL OR h.employment_type = ANY (dt.applies_employment_types))
  ON CONFLICT (new_hire_id, document_type_id) DO NOTHING;

  -- สวัสดิการ: วันที่ใช้ได้ (สิทธิ์ที่รอผ่านโปร = ยังไม่มีวันที่)
  INSERT INTO onboarding.new_hire_benefits (new_hire_id, benefit_type_id, eligible_date, status)
  SELECT p_hire, b.id,
         CASE WHEN b.applies_employment_types IS NOT NULL AND NOT (h.employment_type = ANY (b.applies_employment_types)) THEN NULL
              WHEN b.eligibility_anchor = 'start_date' THEN h.start_date + b.eligibility_offset_days
              -- ตัวอย่าง: เงินเดือนออกวันสิ้นเดือน ถ้าเริ่มงานหลังวันที่ 20 ได้รอบถัดไป (ต้องยืนยันกับ Payroll)
              WHEN b.eligibility_anchor = 'fixed_payroll_cycle' THEN
                   (date_trunc('month', h.start_date + CASE WHEN extract(day FROM h.start_date) > 20 THEN interval '1 month' ELSE interval '0' END)
                    + interval '1 month - 1 day')::date
              ELSE NULL END,
         CASE WHEN b.applies_employment_types IS NOT NULL AND NOT (h.employment_type = ANY (b.applies_employment_types)) THEN 'not_eligible'
              WHEN b.eligibility_anchor = 'probation_passed' AND h.probation_days IS NULL THEN 'not_eligible'
              ELSE 'pending' END
  FROM onboarding.benefit_types b
  WHERE b.is_active
  ON CONFLICT (new_hire_id, benefit_type_id) DO NOTHING;

  RETURN v_plan;
END $$;

-- ---------------------------------------------------------------------
-- รับข้อมูลจาก Manpower (inbox + idempotent)
-- payload (camelCase) ดูตัวอย่างใน tools/samples/*.json
-- p_enc_key = กุญแจเข้ารหัสเลขบัตรประชาชน (ส่งมาจาก config ของแอป ไม่เก็บใน DB)
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION onboarding.receive_manpower_event(p_event text, p_idempotency_key text,
                                                             p_payload jsonb, p_enc_key text) RETURNS jsonb
LANGUAGE plpgsql AS $$
DECLARE
  v_prev     onboarding.integration_inbox%ROWTYPE;
  v_inbox    bigint;
  v_ext      text := nullif(trim(p_payload->>'employeeId'), '');
  v_nid      text := nullif(regexp_replace(coalesce(p_payload->>'nationalId', ''), '\D', '', 'g'), '');
  v_hire     uuid;
  v_status   text;
  v_result   text := 'processed';
  v_note     text;
BEGIN
  IF v_ext IS NULL THEN RAISE EXCEPTION 'ต้องมี employeeId' USING ERRCODE = 'OB400'; END IF;
  IF coalesce(p_idempotency_key, '') = '' THEN RAISE EXCEPTION 'ต้องมี Idempotency-Key' USING ERRCODE = 'OB400'; END IF;

  SELECT * INTO v_prev FROM onboarding.integration_inbox
   WHERE source = 'manpower' AND idempotency_key = p_idempotency_key;
  IF FOUND THEN
    RETURN jsonb_build_object('duplicate', true, 'inboxId', v_prev.id, 'status', v_prev.status,
                              'newHireId', v_prev.new_hire_id, 'error', v_prev.error);
  END IF;

  -- PDPA: ไม่เก็บเลขบัตรแบบอ่านได้ใน inbox
  INSERT INTO onboarding.integration_inbox (source, event_type, idempotency_key, external_id, payload)
  VALUES ('manpower', p_event, p_idempotency_key, v_ext, p_payload - 'nationalId')
  RETURNING id INTO v_inbox;

  BEGIN
    SELECT id, status INTO v_hire, v_status FROM onboarding.new_hires
     WHERE manpower_employee_id = v_ext AND deleted_at IS NULL;

    IF p_event IN ('new_hire.created', 'new_hire.updated') THEN
      IF v_nid IS NOT NULL AND v_nid !~ '^\d{13}$' THEN
        RAISE EXCEPTION 'เลขบัตรประชาชนต้องมี 13 หลัก' USING ERRCODE = 'OB400';
      END IF;
      IF v_nid IS NOT NULL AND coalesce(p_enc_key, '') = '' THEN
        RAISE EXCEPTION 'ยังไม่ได้ตั้งค่ากุญแจเข้ารหัส' USING ERRCODE = 'OB422';
      END IF;

      IF v_hire IS NULL THEN
        v_hire := onboarding.insert_new_hire_from_payload(p_payload, v_nid, p_enc_key);
        v_note := 'created';
      ELSIF v_status IN ('pending_confirmation', 'preboarding') THEN
        PERFORM onboarding.update_new_hire_from_payload(v_hire, p_payload, v_nid, p_enc_key);
        v_note := 'updated';
      ELSE
        v_result := 'ignored';
        v_note := 'พนักงานเริ่มงานแล้ว ไม่รับการแก้ไขจาก Manpower';
      END IF;

    ELSIF p_event = 'start_date.changed' THEN
      IF v_hire IS NULL THEN RAISE EXCEPTION 'ไม่พบพนักงาน %', v_ext USING ERRCODE = 'OB404'; END IF;
      PERFORM onboarding.change_start_date(v_hire, (p_payload->>'startDate')::date, 'manpower', NULL,
                                           p_payload->>'reason');
      v_note := 'start_date_changed';

    ELSIF p_event = 'new_hire.cancelled' THEN
      IF v_hire IS NULL THEN RAISE EXCEPTION 'ไม่พบพนักงาน %', v_ext USING ERRCODE = 'OB404'; END IF;
      PERFORM onboarding.withdraw_new_hire(v_hire, 'manpower', NULL, coalesce(p_payload->>'reason', 'Manpower ยกเลิก'));
      v_note := 'withdrawn';

    ELSE
      RAISE EXCEPTION 'ไม่รู้จัก event %', p_event USING ERRCODE = 'OB400';
    END IF;

    UPDATE onboarding.integration_inbox
       SET status = v_result, processed_at = now(), new_hire_id = v_hire,
           error = CASE WHEN v_result = 'ignored' THEN v_note END
     WHERE id = v_inbox;
    RETURN jsonb_build_object('duplicate', false, 'inboxId', v_inbox, 'status', v_result,
                              'newHireId', v_hire, 'result', v_note);
  EXCEPTION WHEN OTHERS THEN
    -- เก็บไว้ให้ HR ตามแก้ ไม่ให้ข้อมูลหาย
    UPDATE onboarding.integration_inbox SET status = 'failed', processed_at = now(), error = SQLERRM
     WHERE id = v_inbox;
    RETURN jsonb_build_object('duplicate', false, 'inboxId', v_inbox, 'status', 'failed',
                              'error', SQLERRM, 'sqlstate', SQLSTATE);
  END;
END $$;

CREATE OR REPLACE FUNCTION onboarding.insert_new_hire_from_payload(p jsonb, p_nid text, p_key text) RETURNS uuid
LANGUAGE plpgsql AS $$
DECLARE
  v_id       uuid;
  v_emp      text := coalesce(p->>'employmentType', 'permanent');
  v_start    date := (p->>'startDate')::date;
  v_loc      onboarding.locations%ROWTYPE;
  v_prob     int;
BEGIN
  IF v_start IS NULL THEN RAISE EXCEPTION 'ต้องมี startDate' USING ERRCODE = 'OB400'; END IF;
  IF coalesce(p->>'firstNameTh', '') = '' OR coalesce(p->>'lastNameTh', '') = '' OR coalesce(p->>'email', '') = '' THEN
    RAISE EXCEPTION 'ต้องมี firstNameTh, lastNameTh และ email' USING ERRCODE = 'OB400';
  END IF;

  SELECT * INTO v_loc FROM onboarding.locations WHERE code = p->>'locationCode';
  -- ไม่มีทดลองงาน: ฝึกงาน / รายวัน (ส่ง probationDays มาเองได้)
  v_prob := CASE WHEN p ? 'probationDays' THEN (p->>'probationDays')::int
                 WHEN v_emp IN ('intern', 'daily') THEN NULL
                 ELSE onboarding.setting_int('default_probation_days', 119) END;

  INSERT INTO onboarding.new_hires (
    manpower_employee_id, manpower_request_no, core_employee_id, title_th, first_name_th, last_name_th,
    first_name_en, last_name_en, nickname, gender, birth_date, national_id_enc, national_id_last4,
    personal_email, phone, profile_image_url, employment_type, contract_end_date,
    position_id, org_unit_id, work_location_id, work_mode, manager_user_id, hr_owner_user_id,
    hired_date, start_date, original_start_date, probation_days, probation_end_date)
  VALUES (
    p->>'employeeId', p->>'manpowerRequestNo', p->>'coreEmployeeId', p->>'titleTh', p->>'firstNameTh', p->>'lastNameTh',
    p->>'firstNameEn', p->>'lastNameEn', p->>'nickname', coalesce(p->>'gender', 'unspecified'), (p->>'birthDate')::date,
    CASE WHEN p_nid IS NOT NULL THEN pgp_sym_encrypt(p_nid, p_key) END, right(p_nid, 4),
    p->>'email', p->>'phone', p->>'profileImageUrl', v_emp, (p->>'contractEndDate')::date,
    (SELECT id FROM onboarding.positions WHERE core_position_id = p->>'positionCode'),
    (SELECT id FROM onboarding.org_units WHERE core_org_unit_id = p->>'orgUnitCode'),
    v_loc.id,
    coalesce(p->>'workMode', CASE WHEN v_loc.location_type = 'site' THEN 'site' ELSE 'office' END),
    (SELECT id FROM onboarding.staff_users WHERE email = (p->>'managerEmail')::citext),
    (SELECT ur.user_id FROM onboarding.user_roles ur
      WHERE ur.role_code IN ('HR', 'HR_ADMIN') AND ur.revoked_at IS NULL ORDER BY ur.role_code DESC, ur.granted_at LIMIT 1),
    (p->>'hiredDate')::date, v_start, v_start, v_prob, v_start + v_prob)
  RETURNING id INTO v_id;

  INSERT INTO onboarding.new_hire_status_history (new_hire_id, to_status, source, reason)
  VALUES (v_id, 'pending_confirmation', 'manpower', 'รับข้อมูลจาก Manpower');
  RETURN v_id;
END $$;

CREATE OR REPLACE FUNCTION onboarding.update_new_hire_from_payload(p_hire uuid, p jsonb, p_nid text, p_key text) RETURNS void
LANGUAGE plpgsql AS $$
DECLARE v_start date := (p->>'startDate')::date;
BEGIN
  UPDATE onboarding.new_hires SET
    title_th          = coalesce(p->>'titleTh', title_th),
    first_name_th     = coalesce(p->>'firstNameTh', first_name_th),
    last_name_th      = coalesce(p->>'lastNameTh', last_name_th),
    first_name_en     = coalesce(p->>'firstNameEn', first_name_en),
    last_name_en      = coalesce(p->>'lastNameEn', last_name_en),
    phone             = coalesce(p->>'phone', phone),
    personal_email    = coalesce((p->>'email')::citext, personal_email),
    profile_image_url = coalesce(p->>'profileImageUrl', profile_image_url),
    national_id_enc   = CASE WHEN p_nid IS NOT NULL THEN pgp_sym_encrypt(p_nid, p_key) ELSE national_id_enc END,
    national_id_last4 = coalesce(right(p_nid, 4), national_id_last4),
    row_version       = row_version + 1
  WHERE id = p_hire;
  IF v_start IS NOT NULL THEN
    PERFORM onboarding.change_start_date(p_hire, v_start, 'manpower', NULL, 'Manpower แก้ไขข้อมูล');
  END IF;
END $$;

-- ---------------------------------------------------------------------
-- HR ยืนยันพนักงานใหม่ -> สร้างแผน
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION onboarding.confirm_new_hire(p_hire uuid, p_by uuid, p_start date,
                                                       p_manager uuid, p_buddy uuid) RETURNS jsonb
LANGUAGE plpgsql AS $$
DECLARE
  h      onboarding.new_hires%ROWTYPE;
  v_plan uuid;
  v_to   text;
BEGIN
  SELECT * INTO h FROM onboarding.new_hires WHERE id = p_hire AND deleted_at IS NULL FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'ไม่พบพนักงานใหม่' USING ERRCODE = 'OB404'; END IF;
  IF h.status <> 'pending_confirmation' THEN
    RAISE EXCEPTION 'ยืนยันได้เฉพาะคนที่รอยืนยัน (สถานะตอนนี้ %)', h.status USING ERRCODE = 'OB409';
  END IF;

  IF p_start IS NOT NULL AND p_start <> h.start_date THEN
    INSERT INTO onboarding.start_date_changes (new_hire_id, old_date, new_date, reason, source, changed_by)
    VALUES (p_hire, h.start_date, p_start, 'HR แก้ตอนยืนยัน', 'manual', p_by);
    UPDATE onboarding.new_hires
       SET start_date = p_start,
           probation_end_date = CASE WHEN probation_days IS NOT NULL THEN p_start + probation_days END
     WHERE id = p_hire;
    h.start_date := p_start;
  END IF;

  UPDATE onboarding.new_hires
     SET manager_user_id = coalesce(p_manager, manager_user_id),
         buddy_user_id   = coalesce(p_buddy, buddy_user_id),
         hr_owner_user_id = coalesce(hr_owner_user_id, p_by),
         confirmed_at = now(), confirmed_by = p_by
   WHERE id = p_hire;

  IF p_buddy IS NOT NULL THEN
    INSERT INTO onboarding.buddy_assignments (new_hire_id, buddy_user_id, assigned_by) VALUES (p_hire, p_buddy, p_by);
  END IF;

  v_to := CASE WHEN h.start_date <= current_date THEN 'onboarding' ELSE 'preboarding' END;
  PERFORM onboarding.set_status(p_hire, v_to, 'manual', p_by, 'HR ยืนยัน');

  v_plan := onboarding.generate_plan(p_hire, p_by);

  INSERT INTO onboarding.portal_accounts (new_hire_id, login_email)
  SELECT p_hire, personal_email FROM onboarding.new_hires WHERE id = p_hire
  ON CONFLICT (new_hire_id) DO NOTHING;

  INSERT INTO onboarding.day1_briefings (new_hire_id, meeting_point, dress_code, parking_note)
  SELECT p_hire, l.meeting_point, l.dress_code, l.parking_info
  FROM onboarding.new_hires x LEFT JOIN onboarding.locations l ON l.id = x.work_location_id
  WHERE x.id = p_hire
  ON CONFLICT (new_hire_id) DO NOTHING;

  IF v_to = 'onboarding' THEN
    INSERT INTO onboarding.integration_outbox (target, event_type, new_hire_id, payload)
    SELECT 'manpower', 'onboarding.started', id,
           jsonb_build_object('employeeId', manpower_employee_id, 'startDate', start_date)
    FROM onboarding.new_hires WHERE id = p_hire;
  END IF;

  RETURN jsonb_build_object('newHireId', p_hire, 'planId', v_plan, 'status', v_to,
           'isUrgent', (SELECT is_urgent FROM onboarding.onboarding_plans WHERE id = v_plan),
           'tasks', (SELECT count(*) FROM onboarding.tasks WHERE plan_id = v_plan));
END $$;

CREATE OR REPLACE FUNCTION onboarding.reject_new_hire(p_hire uuid, p_by uuid, p_reason text) RETURNS void
LANGUAGE plpgsql AS $$
BEGIN
  IF coalesce(p_reason, '') = '' THEN RAISE EXCEPTION 'ต้องระบุเหตุผล' USING ERRCODE = 'OB400'; END IF;
  PERFORM onboarding.set_status(p_hire, 'rejected', 'manual', p_by, p_reason);
END $$;

-- ถอนตัว / ไม่มาเริ่มงาน: ปิดแผน ปิดบัญชีพอร์ทัล แจ้ง Manpower
CREATE OR REPLACE FUNCTION onboarding.withdraw_new_hire(p_hire uuid, p_source text, p_by uuid, p_reason text) RETURNS void
LANGUAGE plpgsql AS $$
BEGIN
  PERFORM onboarding.set_status(p_hire, 'withdrawn', p_source, p_by, p_reason);
  PERFORM onboarding.close_active_plan(p_hire, 'cancelled', p_reason);
  UPDATE onboarding.portal_accounts SET disabled_at = now() WHERE new_hire_id = p_hire AND disabled_at IS NULL;
  IF p_source <> 'manpower' THEN
    INSERT INTO onboarding.integration_outbox (target, event_type, new_hire_id, payload)
    SELECT 'manpower', 'new_hire.withdrawn', id,
           jsonb_build_object('employeeId', manpower_employee_id, 'reason', p_reason)
    FROM onboarding.new_hires WHERE id = p_hire;
  END IF;
END $$;

-- ---------------------------------------------------------------------
-- เลื่อนวันเริ่มงาน: งานที่ยังไม่เสร็จเลื่อนตามทั้งหมด
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION onboarding.change_start_date(p_hire uuid, p_new date, p_source text,
                                                        p_by uuid, p_reason text) RETURNS int
LANGUAGE plpgsql AS $$
DECLARE
  v_old    date;
  v_status text;
  v_delta  int;
  n        int := 0;
BEGIN
  IF p_new IS NULL THEN RAISE EXCEPTION 'ต้องระบุวันเริ่มงานใหม่' USING ERRCODE = 'OB400'; END IF;
  SELECT start_date, status INTO v_old, v_status FROM onboarding.new_hires
   WHERE id = p_hire AND deleted_at IS NULL FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'ไม่พบพนักงานใหม่' USING ERRCODE = 'OB404'; END IF;
  IF v_old = p_new THEN RETURN 0; END IF;
  IF v_status NOT IN ('pending_confirmation', 'preboarding') THEN
    RAISE EXCEPTION 'เลื่อนวันเริ่มงานได้เฉพาะก่อนเริ่มงาน (สถานะตอนนี้ %)', v_status USING ERRCODE = 'OB409';
  END IF;
  v_delta := p_new - v_old;

  UPDATE onboarding.new_hires
     SET start_date = p_new,
         probation_end_date = probation_end_date + v_delta,
         row_version = row_version + 1
   WHERE id = p_hire;

  WITH s AS (
    UPDATE onboarding.tasks t
       SET due_date = greatest(current_date, t.due_date + v_delta), row_version = t.row_version + 1
     WHERE t.new_hire_id = p_hire AND t.status IN ('pending', 'in_progress', 'blocked')
       AND t.plan_id IN (SELECT id FROM onboarding.onboarding_plans WHERE new_hire_id = p_hire AND status = 'active')
    RETURNING t.id, t.due_date
  )
  INSERT INTO onboarding.task_events (task_id, event_type, to_value, actor_user_id, actor_system, payload)
  SELECT id, 'rescheduled', due_date::text, p_by, p_by IS NULL, jsonb_build_object('deltaDays', v_delta) FROM s;
  GET DIAGNOSTICS n = ROW_COUNT;

  UPDATE onboarding.plan_milestones SET due_date = due_date + v_delta
   WHERE plan_id IN (SELECT id FROM onboarding.onboarding_plans WHERE new_hire_id = p_hire AND status = 'active');
  UPDATE onboarding.new_hire_documents SET due_date = due_date + v_delta
   WHERE new_hire_id = p_hire AND status IN ('not_submitted', 'rejected');
  UPDATE onboarding.new_hire_benefits SET eligible_date = eligible_date + v_delta
   WHERE new_hire_id = p_hire AND eligible_date IS NOT NULL AND status = 'pending';

  INSERT INTO onboarding.start_date_changes (new_hire_id, old_date, new_date, reason, source, changed_by, tasks_shifted)
  VALUES (p_hire, v_old, p_new, p_reason, p_source, p_by, n);

  -- แจ้งทุกคนที่มีงานเปิดอยู่
  PERFORM onboarding.queue_notification('TASK_ASSIGNED', 'email', t.assignee_user_id, t.owner_team_id, NULL, t.id,
            jsonb_build_object('task', t.title_th, 'newHire', onboarding.hire_display_name(p_hire), 'due', t.due_date,
                               'note', 'วันเริ่มงานเปลี่ยนเป็น ' || p_new),
            'rescheduled:' || t.id || ':' || p_new)
  FROM onboarding.tasks t
  WHERE t.new_hire_id = p_hire AND t.status IN ('pending', 'in_progress', 'blocked') AND t.owner_type <> 'new_hire';
  RETURN n;
END $$;

-- ---------------------------------------------------------------------
-- ใครปิดงานไหนได้ (กติกาเดียวใช้ทั้ง API, ลิงก์ทำเสร็จ และหน้าเว็บ)
--   team     -> สมาชิกของทีมนั้น
--   manager  -> หัวหน้าของน้องคนนั้น
--   buddy    -> Buddy ของน้องคนนั้น (ยังไม่เลือก Buddy = หัวหน้าทำแทน)
--   new_hire -> HR ตรวจรับแทน (พอร์ทัลยังไม่มีปุ่มส่งงาน)
--   hr/system-> HR
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION onboarding.is_hr(p_user uuid) RETURNS boolean
LANGUAGE sql STABLE AS $$
  SELECT EXISTS (SELECT 1 FROM onboarding.user_roles
                  WHERE user_id = p_user AND role_code IN ('HR', 'HR_ADMIN') AND revoked_at IS NULL);
$$;

-- คนรับผิดชอบรายบุคคลของงานหัวหน้า/Buddy (งานของทีมหรือของ HR คืน null)
CREATE OR REPLACE FUNCTION onboarding.task_owner_user(t onboarding.tasks) RETURNS uuid
LANGUAGE sql STABLE AS $$
  SELECT CASE t.owner_type
           WHEN 'manager' THEN coalesce(t.assignee_user_id, h.manager_user_id)
           WHEN 'buddy'   THEN coalesce(t.assignee_user_id, h.buddy_user_id, h.manager_user_id)
         END
  FROM onboarding.new_hires h WHERE h.id = t.new_hire_id;
$$;

CREATE OR REPLACE FUNCTION onboarding.can_complete_task(t onboarding.tasks, p_user uuid) RETURNS boolean
LANGUAGE sql STABLE AS $$
  SELECT CASE
           WHEN t.owner_type = 'team' THEN
             EXISTS (SELECT 1 FROM onboarding.support_team_members m
                      WHERE m.team_id = t.owner_team_id AND m.user_id = p_user)
           WHEN t.owner_type IN ('manager', 'buddy') AND onboarding.task_owner_user(t) IS NOT NULL THEN
             onboarding.task_owner_user(t) = p_user
           ELSE onboarding.is_hr(p_user)
         END;
$$;

-- งานที่ยังกดทำเสร็จไม่ได้ (คืนเหตุผลให้หน้าเว็บแสดง, null = กดได้)
--   ประเมินทดลองงาน -> ต้องส่งแบบประเมิน แล้วปิดเองเมื่อ HR ยืนยันผล
--   Check-in / สรุปฝึกงาน -> ทำได้หลังน้องเริ่มงาน
CREATE OR REPLACE FUNCTION onboarding.task_lock_reason(t onboarding.tasks) RETURNS text
LANGUAGE sql STABLE AS $$
  SELECT CASE
           WHEN t.status NOT IN ('pending', 'in_progress', 'blocked') THEN NULL
           WHEN (t.code LIKE 'MGR_PROBATION_REVIEW%' OR t.code LIKE 'MGR_CHECKIN_%'
                 OR t.code IN ('BUDDY_WEEK1', 'MGR_INTERN_SUMMARY'))
                AND h.status IN ('pending_confirmation', 'preboarding') THEN 'ทำได้หลังน้องเริ่มงาน'
           WHEN t.code LIKE 'MGR_PROBATION_REVIEW%' THEN
             CASE WHEN EXISTS (SELECT 1 FROM onboarding.probation_reviews r
                                WHERE r.new_hire_id = h.id AND r.status = 'submitted')
                  THEN 'ส่งผลแล้ว รอ HR ยืนยัน'
                  WHEN onboarding.app_today() < onboarding.review_opens_on(h.probation_end_date)
                  THEN 'ประเมินได้ตั้งแต่ ' || to_char(onboarding.review_opens_on(h.probation_end_date), 'DD/MM/')
                       || (extract(year FROM onboarding.review_opens_on(h.probation_end_date))::int + 543)
                  ELSE 'ต้องส่งแบบประเมิน 6 ด้าน' END
         END
  FROM onboarding.new_hires h WHERE h.id = t.new_hire_id;
$$;

-- ---------------------------------------------------------------------
-- งาน: ทำเสร็จ / ข้าม / แจ้งปัญหา
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION onboarding.complete_task(p_task uuid, p_by uuid, p_via text, p_evidence jsonb) RETURNS jsonb
LANGUAGE plpgsql AS $$
DECLARE
  t       onboarding.tasks%ROWTYPE;
  v_wait  text;
BEGIN
  SELECT * INTO t FROM onboarding.tasks WHERE id = p_task FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'ไม่พบงาน' USING ERRCODE = 'OB404'; END IF;
  -- p_by = null คือระบบทำเอง
  IF p_by IS NOT NULL AND NOT onboarding.can_complete_task(t, p_by) THEN
    RAISE EXCEPTION 'ปิดงานนี้ไม่ได้ เพราะไม่ใช่งานในหน้าที่ของคุณ' USING ERRCODE = 'OB403';
  END IF;
  IF t.status = 'done' THEN
    RETURN jsonb_build_object('taskId', t.id, 'status', 'done', 'alreadyDone', true);
  END IF;
  IF t.status IN ('skipped', 'cancelled') THEN
    RAISE EXCEPTION 'งานนี้ถูก % แล้ว', t.status USING ERRCODE = 'OB409';
  END IF;
  IF onboarding.task_lock_reason(t) IS NOT NULL THEN
    RAISE EXCEPTION 'ยังปิดงานนี้ไม่ได้: %', onboarding.task_lock_reason(t) USING ERRCODE = 'OB422';
  END IF;
  -- งานของน้องใหม่ (อัปโหลดเอกสาร) ปิดเองเมื่อ HR ตรวจครบ จึงไม่ต้องรับทราบ
  IF p_by IS NOT NULL AND t.owner_type <> 'new_hire' AND t.acknowledged_at IS NULL THEN
    RAISE EXCEPTION 'ต้องกดรับทราบงานก่อน จึงจะปิดงานได้' USING ERRCODE = 'OB422';
  END IF;

  SELECT string_agg(x.title_th, ', ') INTO v_wait
  FROM onboarding.task_dependencies d JOIN onboarding.tasks x ON x.id = d.depends_on_task_id
  WHERE d.task_id = p_task AND x.status NOT IN ('done', 'skipped');
  IF v_wait IS NOT NULL THEN
    RAISE EXCEPTION 'ต้องทำงานนี้ให้เสร็จก่อน: %', v_wait USING ERRCODE = 'OB422';
  END IF;

  IF t.evidence_type <> 'none' AND (p_evidence IS NULL OR p_evidence = '{}'::jsonb) THEN
    RAISE EXCEPTION 'งานนี้ต้องแนบหลักฐานแบบ %', t.evidence_type USING ERRCODE = 'OB422';
  END IF;
  IF t.evidence_type = 'score' AND (p_evidence->>'score') IS NULL THEN
    RAISE EXCEPTION 'งานนี้ต้องใส่คะแนน (score)' USING ERRCODE = 'OB422';
  END IF;

  UPDATE onboarding.tasks
     SET status = 'done', completed_at = now(), completed_by = p_by, completed_via = coalesce(p_via, 'web'),
         evidence = p_evidence, started_at = coalesce(started_at, now()), row_version = row_version + 1
   WHERE id = p_task;

  INSERT INTO onboarding.task_events (task_id, event_type, from_value, to_value, actor_user_id, actor_system, payload)
  VALUES (p_task, 'status_changed', t.status, 'done', p_by, p_by IS NULL, p_evidence);

  -- ปิดเรื่องที่เคยแจ้งปัญหาไว้
  UPDATE onboarding.task_comments SET resolved_at = now(), resolved_by = p_by
   WHERE task_id = p_task AND is_issue AND resolved_at IS NULL;

  -- IT ใส่อีเมลบริษัทตอนปิดงานสร้างบัญชี
  IF t.code = 'IT_CREATE_ACCOUNT' AND p_evidence ? 'companyEmail' THEN
    UPDATE onboarding.new_hires SET company_email = (p_evidence->>'companyEmail')::citext WHERE id = t.new_hire_id;
  END IF;

  UPDATE onboarding.plan_milestones pm SET reached_at = now()
   WHERE pm.id = t.milestone_id AND pm.reached_at IS NULL
     AND NOT EXISTS (SELECT 1 FROM onboarding.tasks x
                      WHERE x.milestone_id = pm.id AND x.is_mandatory
                        AND x.status NOT IN ('done', 'skipped', 'cancelled'));

  RETURN jsonb_build_object('taskId', p_task, 'status', 'done', 'alreadyDone', false,
           'readinessPct', (SELECT readiness_pct FROM onboarding.v_day1_readiness WHERE new_hire_id = t.new_hire_id));
END $$;

-- รับทราบงาน: ฝ่ายที่ได้รับงานบอก HR ว่าเห็นงานแล้ว (กดซ้ำได้ผลเดิม)
CREATE OR REPLACE FUNCTION onboarding.acknowledge_task(p_task uuid, p_by uuid) RETURNS jsonb
LANGUAGE plpgsql AS $$
DECLARE t onboarding.tasks%ROWTYPE;
BEGIN
  SELECT * INTO t FROM onboarding.tasks WHERE id = p_task FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'ไม่พบงาน' USING ERRCODE = 'OB404'; END IF;
  IF NOT onboarding.can_complete_task(t, p_by) THEN
    RAISE EXCEPTION 'รับทราบแทนไม่ได้ เพราะไม่ใช่งานในหน้าที่ของคุณ' USING ERRCODE = 'OB403';
  END IF;
  IF t.status NOT IN ('pending', 'in_progress', 'blocked') THEN
    RAISE EXCEPTION 'งานนี้ปิดไปแล้ว' USING ERRCODE = 'OB409';
  END IF;
  IF t.acknowledged_at IS NULL THEN
    UPDATE onboarding.tasks
       SET acknowledged_at = now(), acknowledged_by = p_by, started_at = coalesce(started_at, now()),
           status = CASE WHEN status = 'pending' THEN 'in_progress' ELSE status END, row_version = row_version + 1
     WHERE id = p_task RETURNING * INTO t;
    INSERT INTO onboarding.task_events (task_id, event_type, from_value, to_value, actor_user_id, payload)
    VALUES (p_task, 'status_changed', 'pending', t.status, p_by, jsonb_build_object('acknowledged', true));
  END IF;
  RETURN onboarding.api_task_json(t);
END $$;

-- ---------------------------------------------------------------------
-- HR แก้แผนรายคน: เปลี่ยนชื่อ/กำหนดส่ง, เพิ่มงาน (เอางานออก = skip_task พร้อมเหตุผล ประวัติยังอยู่)
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION onboarding.edit_task(p_task uuid, p_by uuid, p_title text, p_due date) RETURNS jsonb
LANGUAGE plpgsql AS $$
DECLARE
  t      onboarding.tasks%ROWTYPE;
  v_new  onboarding.tasks%ROWTYPE;
  v_name text;
BEGIN
  IF NOT onboarding.is_hr(p_by) THEN RAISE EXCEPTION 'เฉพาะ HR แก้แผนงานได้' USING ERRCODE = 'OB403'; END IF;
  SELECT * INTO t FROM onboarding.tasks WHERE id = p_task FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'ไม่พบงาน' USING ERRCODE = 'OB404'; END IF;
  IF t.status NOT IN ('pending', 'in_progress', 'blocked') THEN
    RAISE EXCEPTION 'แก้ได้เฉพาะงานที่ยังเปิดอยู่' USING ERRCODE = 'OB409';
  END IF;
  IF coalesce(trim(p_title), '') = '' OR p_due IS NULL THEN
    RAISE EXCEPTION 'ต้องมีชื่องานและกำหนดส่ง' USING ERRCODE = 'OB400';
  END IF;
  IF p_due <> t.due_date THEN
    IF t.code LIKE 'MGR_PROBATION_REVIEW%' THEN
      RAISE EXCEPTION 'กำหนดประเมินยึดตามวันครบทดลองงาน แก้ตรงนี้ไม่ได้' USING ERRCODE = 'OB422';
    END IF;
    IF p_due < onboarding.app_today() THEN RAISE EXCEPTION 'กำหนดส่งย้อนหลังไม่ได้' USING ERRCODE = 'OB400'; END IF;
    SELECT string_agg(x.title_th, ', ') INTO v_name
      FROM onboarding.task_dependencies d JOIN onboarding.tasks x ON x.id = d.depends_on_task_id
     WHERE d.task_id = p_task AND x.status IN ('pending', 'in_progress', 'blocked') AND x.due_date > p_due;
    IF v_name IS NOT NULL THEN
      RAISE EXCEPTION 'กำหนดส่งต้องไม่มาก่อนงานที่ต้องรอ: %', v_name USING ERRCODE = 'OB422';
    END IF;
    SELECT string_agg(x.title_th, ', ') INTO v_name
      FROM onboarding.task_dependencies d JOIN onboarding.tasks x ON x.id = d.task_id
     WHERE d.depends_on_task_id = p_task AND x.status IN ('pending', 'in_progress', 'blocked') AND x.due_date < p_due;
    IF v_name IS NOT NULL THEN
      RAISE EXCEPTION 'เลื่อนงานนี้ไม่ได้ จนกว่าจะเลื่อนงานที่รออยู่ก่อน: %', v_name USING ERRCODE = 'OB422';
    END IF;
  END IF;

  UPDATE onboarding.tasks
     SET title_th = trim(p_title), due_date = p_due, row_version = row_version + 1,
         escalation_level = CASE WHEN p_due > due_date THEN 0 ELSE escalation_level END
   WHERE id = p_task RETURNING * INTO v_new;
  IF v_new.due_date <> t.due_date OR v_new.title_th <> t.title_th THEN
    INSERT INTO onboarding.task_events (task_id, event_type, from_value, to_value, actor_user_id, payload)
    VALUES (p_task, 'rescheduled', t.due_date::text, v_new.due_date::text, p_by,
            jsonb_build_object('titleFrom', t.title_th, 'titleTo', v_new.title_th));
    IF t.owner_type <> 'new_hire' THEN
      PERFORM onboarding.queue_notification('TASK_ASSIGNED', 'email', t.assignee_user_id, t.owner_team_id, NULL, p_task,
                jsonb_build_object('task', v_new.title_th, 'newHire', onboarding.hire_display_name(t.new_hire_id),
                                   'due', v_new.due_date, 'note', 'HR แก้แผนงาน'),
                'edited:' || p_task || ':' || v_new.row_version);
    END IF;
  END IF;
  RETURN onboarding.api_task_json(v_new);
END $$;

-- p_owner = รหัสทีม (IT, GA, ...) หรือ MANAGER / BUDDY
CREATE OR REPLACE FUNCTION onboarding.add_plan_task(p_hire uuid, p_by uuid, p_code text, p_title text, p_owner text,
                                                    p_due date, p_day1 boolean, p_evidence text) RETURNS jsonb
LANGUAGE plpgsql AS $$
DECLARE
  h      onboarding.new_hires%ROWTYPE;
  t      onboarding.tasks%ROWTYPE;
  v_plan uuid;
  v_team uuid;
  v_own  text := CASE upper(coalesce(p_owner, '')) WHEN 'MANAGER' THEN 'manager' WHEN 'BUDDY' THEN 'buddy' ELSE 'team' END;
BEGIN
  IF NOT onboarding.is_hr(p_by) THEN RAISE EXCEPTION 'เฉพาะ HR แก้แผนงานได้' USING ERRCODE = 'OB403'; END IF;
  SELECT * INTO h FROM onboarding.new_hires WHERE id = p_hire AND deleted_at IS NULL;
  IF NOT FOUND THEN RAISE EXCEPTION 'ไม่พบพนักงานใหม่' USING ERRCODE = 'OB404'; END IF;
  SELECT id INTO v_plan FROM onboarding.onboarding_plans WHERE new_hire_id = p_hire AND status = 'active';
  IF v_plan IS NULL THEN RAISE EXCEPTION 'พนักงานคนนี้ยังไม่มีแผนงาน' USING ERRCODE = 'OB409'; END IF;
  IF coalesce(trim(p_title), '') = '' OR p_due IS NULL THEN
    RAISE EXCEPTION 'ต้องมีชื่องานและกำหนดส่ง' USING ERRCODE = 'OB400';
  END IF;
  IF p_due < onboarding.app_today() THEN RAISE EXCEPTION 'กำหนดส่งย้อนหลังไม่ได้' USING ERRCODE = 'OB400'; END IF;
  IF v_own = 'team' THEN
    SELECT id INTO v_team FROM onboarding.support_teams WHERE code = upper(p_owner);
    IF v_team IS NULL THEN RAISE EXCEPTION 'ไม่พบฝ่ายที่รับผิดชอบ' USING ERRCODE = 'OB400'; END IF;
  END IF;
  INSERT INTO onboarding.tasks (plan_id, new_hire_id, code, title_th, owner_type, owner_team_id, assignee_user_id,
                                due_date, original_due_date, blocks_day1, evidence_type)
  VALUES (v_plan, p_hire, coalesce(p_code, 'HR_CUSTOM'), trim(p_title), v_own, v_team,
          CASE v_own WHEN 'manager' THEN h.manager_user_id WHEN 'buddy' THEN h.buddy_user_id END,
          p_due, p_due, coalesce(p_day1, false) AND h.status = 'preboarding', coalesce(p_evidence, 'none'))
  RETURNING * INTO t;
  INSERT INTO onboarding.task_events (task_id, event_type, to_value, actor_user_id) VALUES (t.id, 'created', p_due::text, p_by);
  PERFORM onboarding.queue_notification('TASK_ASSIGNED', 'email', t.assignee_user_id, t.owner_team_id, NULL, t.id,
            jsonb_build_object('task', t.title_th, 'newHire', onboarding.hire_display_name(p_hire), 'due', t.due_date),
            'assigned:' || t.id);
  RETURN onboarding.api_task_json(t);
END $$;

CREATE OR REPLACE FUNCTION onboarding.skip_task(p_task uuid, p_by uuid, p_reason text) RETURNS void
LANGUAGE plpgsql AS $$
DECLARE v_status text; v_code text;
BEGIN
  IF coalesce(trim(p_reason), '') = '' THEN RAISE EXCEPTION 'ต้องระบุเหตุผลที่ข้ามงาน' USING ERRCODE = 'OB400'; END IF;
  SELECT status, code INTO v_status, v_code FROM onboarding.tasks WHERE id = p_task FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'ไม่พบงาน' USING ERRCODE = 'OB404'; END IF;
  IF v_code LIKE 'MGR_PROBATION_REVIEW%' THEN
    RAISE EXCEPTION 'ข้ามงานประเมินทดลองงานไม่ได้' USING ERRCODE = 'OB409';
  END IF;
  IF v_status NOT IN ('pending', 'in_progress', 'blocked') THEN
    RAISE EXCEPTION 'ข้ามได้เฉพาะงานที่ยังเปิดอยู่' USING ERRCODE = 'OB409';
  END IF;
  UPDATE onboarding.tasks SET status = 'skipped', skip_reason = p_reason, row_version = row_version + 1 WHERE id = p_task;
  INSERT INTO onboarding.task_events (task_id, event_type, from_value, to_value, actor_user_id, payload)
  VALUES (p_task, 'status_changed', v_status, 'skipped', p_by, jsonb_build_object('reason', p_reason));
END $$;

CREATE OR REPLACE FUNCTION onboarding.report_task_issue(p_task uuid, p_by uuid, p_body text) RETURNS void
LANGUAGE plpgsql AS $$
DECLARE t onboarding.tasks%ROWTYPE;
BEGIN
  IF coalesce(trim(p_body), '') = '' THEN RAISE EXCEPTION 'ต้องเขียนรายละเอียดปัญหา' USING ERRCODE = 'OB400'; END IF;
  SELECT * INTO t FROM onboarding.tasks WHERE id = p_task FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'ไม่พบงาน' USING ERRCODE = 'OB404'; END IF;
  IF p_by IS NOT NULL AND NOT onboarding.can_complete_task(t, p_by) AND NOT onboarding.is_hr(p_by) THEN
    RAISE EXCEPTION 'แจ้งปัญหาได้เฉพาะผู้รับผิดชอบงานหรือ HR' USING ERRCODE = 'OB403';
  END IF;
  IF t.status NOT IN ('pending', 'in_progress', 'blocked') THEN
    RAISE EXCEPTION 'แจ้งปัญหาได้เฉพาะงานที่ยังเปิดอยู่' USING ERRCODE = 'OB409';
  END IF;
  UPDATE onboarding.tasks SET status = 'blocked', row_version = row_version + 1 WHERE id = p_task;
  -- เจ้าของงานแจ้งเอง = รู้เรื่องแล้ว ไม่ต้องกดรับเรื่องอีก
  INSERT INTO onboarding.task_comments (task_id, author_user_id, body, is_issue, received_at, received_by)
  SELECT p_task, p_by, trim(p_body), true, CASE WHEN x.own THEN now() END, CASE WHEN x.own THEN p_by END
    FROM (SELECT p_by IS NOT NULL AND onboarding.can_complete_task(t, p_by) AS own) x;
  INSERT INTO onboarding.task_events (task_id, event_type, from_value, to_value, actor_user_id, payload)
  VALUES (p_task, 'status_changed', t.status, 'blocked', p_by, jsonb_build_object('issue', p_body));
  PERFORM onboarding.queue_notification('TASK_ISSUE', 'portal', h.hr_owner_user_id, NULL, NULL, p_task,
            jsonb_build_object('task', t.title_th, 'newHire', onboarding.hire_display_name(t.new_hire_id), 'body', p_body),
            'issue:' || p_task || ':' || extract(epoch FROM now())::bigint)
  FROM onboarding.new_hires h WHERE h.id = t.new_hire_id AND h.hr_owner_user_id IS DISTINCT FROM p_by;
  -- คนอื่น (HR) เป็นคนแจ้ง: บอกเจ้าของงานด้วย เพราะเป็นคนที่ต้องแก้
  IF p_by IS NOT NULL AND NOT onboarding.can_complete_task(t, p_by) THEN
    PERFORM onboarding.queue_notification('TASK_ISSUE', 'email', onboarding.task_owner_user(t), t.owner_team_id, NULL, p_task,
              jsonb_build_object('task', t.title_th, 'newHire', onboarding.hire_display_name(t.new_hire_id), 'body', p_body),
              'issue-owner:' || p_task || ':' || extract(epoch FROM now())::bigint);
  END IF;
END $$;

-- เจ้าของงานรับเรื่องปัญหา (นับว่ารับทราบงานแล้วด้วย)
CREATE OR REPLACE FUNCTION onboarding.receive_task_issue(p_task uuid, p_by uuid) RETURNS jsonb
LANGUAGE plpgsql AS $$
DECLARE t onboarding.tasks%ROWTYPE;
BEGIN
  SELECT * INTO t FROM onboarding.tasks WHERE id = p_task FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'ไม่พบงาน' USING ERRCODE = 'OB404'; END IF;
  IF NOT onboarding.can_complete_task(t, p_by) THEN
    RAISE EXCEPTION 'รับเรื่องได้เฉพาะผู้รับผิดชอบงาน' USING ERRCODE = 'OB403';
  END IF;
  IF t.status <> 'blocked' THEN RAISE EXCEPTION 'งานนี้ไม่มีปัญหาที่รอรับเรื่อง' USING ERRCODE = 'OB409'; END IF;
  UPDATE onboarding.task_comments SET received_at = now(), received_by = p_by
   WHERE task_id = p_task AND is_issue AND resolved_at IS NULL AND received_at IS NULL;
  UPDATE onboarding.tasks
     SET acknowledged_at = coalesce(acknowledged_at, now()), acknowledged_by = coalesce(acknowledged_by, p_by),
         started_at = coalesce(started_at, now()), row_version = row_version + 1
   WHERE id = p_task RETURNING * INTO t;
  INSERT INTO onboarding.task_events (task_id, event_type, from_value, to_value, actor_user_id, payload)
  VALUES (p_task, 'status_changed', 'blocked', 'blocked', p_by, jsonb_build_object('issueReceived', true));
  RETURN onboarding.api_task_json(t);
END $$;

-- แก้ปัญหาแล้ว งานกลับมาทำต่อได้ (ยังไม่ใช่การปิดงาน) และแจ้งกลับคนที่แจ้งกับ HR ที่ดูแลน้อง
CREATE OR REPLACE FUNCTION onboarding.resolve_task_issue(p_task uuid, p_by uuid, p_resolution text) RETURNS jsonb
LANGUAGE plpgsql AS $$
DECLARE
  t     onboarding.tasks%ROWTYPE;
  v_txt text := trim(coalesce(p_resolution, ''));
BEGIN
  SELECT * INTO t FROM onboarding.tasks WHERE id = p_task FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'ไม่พบงาน' USING ERRCODE = 'OB404'; END IF;
  IF NOT onboarding.can_complete_task(t, p_by) THEN
    RAISE EXCEPTION 'บันทึกการแก้ไขได้เฉพาะผู้รับผิดชอบงาน' USING ERRCODE = 'OB403';
  END IF;
  IF t.status <> 'blocked' THEN RAISE EXCEPTION 'งานนี้ไม่ได้ติดปัญหา' USING ERRCODE = 'OB409'; END IF;
  IF v_txt = '' THEN RAISE EXCEPTION 'ต้องบอกว่าแก้ไขอย่างไร' USING ERRCODE = 'OB400'; END IF;

  PERFORM onboarding.queue_notification('ISSUE_RESOLVED', 'portal', r.uid, NULL, NULL, p_task,
            jsonb_build_object('task', t.title_th, 'newHire', onboarding.hire_display_name(t.new_hire_id), 'resolution', v_txt,
                               'by', (SELECT display_name FROM onboarding.staff_users WHERE id = p_by)),
            'issue-resolved:' || p_task || ':' || r.uid || ':' || extract(epoch FROM now())::bigint)
  FROM (SELECT c.author_user_id AS uid FROM onboarding.task_comments c
         WHERE c.task_id = p_task AND c.is_issue AND c.resolved_at IS NULL
        UNION SELECT h.hr_owner_user_id FROM onboarding.new_hires h WHERE h.id = t.new_hire_id) r
  WHERE r.uid IS NOT NULL AND r.uid <> p_by;

  UPDATE onboarding.task_comments
     SET resolved_at = now(), resolved_by = p_by, resolution = v_txt,
         received_at = coalesce(received_at, now()), received_by = coalesce(received_by, p_by)
   WHERE task_id = p_task AND is_issue AND resolved_at IS NULL;
  UPDATE onboarding.tasks
     SET status = 'in_progress', acknowledged_at = coalesce(acknowledged_at, now()), acknowledged_by = coalesce(acknowledged_by, p_by),
         started_at = coalesce(started_at, now()), row_version = row_version + 1
   WHERE id = p_task RETURNING * INTO t;
  INSERT INTO onboarding.task_events (task_id, event_type, from_value, to_value, actor_user_id, payload)
  VALUES (p_task, 'status_changed', 'blocked', 'in_progress', p_by, jsonb_build_object('resolution', v_txt));
  RETURN onboarding.api_task_json(t);
END $$;

-- ---------------------------------------------------------------------
-- ลิงก์ทำงานจากอีเมล/Google Chat (ไม่ต้อง login) — เก็บเฉพาะ hash ของ token
-- ลิงก์ผูกกับผู้รับผิดชอบงาน: HR สร้างให้ฝ่ายอื่นได้ แต่ระบบบันทึกว่าผู้รับผิดชอบเป็นคนปิด
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION onboarding.create_action_link(p_task uuid, p_user uuid, p_action text) RETURNS text
LANGUAGE plpgsql AS $$
DECLARE
  v_token text := encode(gen_random_bytes(24), 'hex');
  t       onboarding.tasks%ROWTYPE;
  v_owner uuid := p_user;
BEGIN
  SELECT * INTO t FROM onboarding.tasks WHERE id = p_task;
  IF NOT FOUND THEN RAISE EXCEPTION 'ไม่พบงาน' USING ERRCODE = 'OB404'; END IF;
  IF onboarding.task_lock_reason(t) IS NOT NULL THEN
    RAISE EXCEPTION 'ยังสร้างลิงก์ไม่ได้: %', onboarding.task_lock_reason(t) USING ERRCODE = 'OB422';
  END IF;
  IF NOT onboarding.can_complete_task(t, p_user) THEN
    IF NOT onboarding.is_hr(p_user) THEN
      RAISE EXCEPTION 'สร้างลิงก์ได้เฉพาะงานในหน้าที่ของคุณ' USING ERRCODE = 'OB403';
    END IF;
    v_owner := coalesce(onboarding.task_owner_user(t),
                        (SELECT m.user_id FROM onboarding.support_team_members m
                          WHERE m.team_id = t.owner_team_id ORDER BY m.is_lead DESC, m.user_id LIMIT 1));
    IF v_owner IS NULL THEN
      RAISE EXCEPTION 'งานนี้ยังไม่มีผู้รับผิดชอบ' USING ERRCODE = 'OB422';
    END IF;
  END IF;
  INSERT INTO onboarding.action_links (token_hash, task_id, user_id, action, expires_at)
  VALUES (encode(digest(v_token, 'sha256'), 'hex'), p_task, v_owner, p_action,
          now() + make_interval(hours => onboarding.setting_int('action_link_ttl_hours', 72)));
  RETURN v_token;
END $$;

-- p_actor = คนที่บอกว่าตัวเองเป็นผู้ทำ (เลือกชื่อจากหน้าลิงก์) ต้องเป็นผู้มีสิทธิ์ปิดงานนี้
CREATE OR REPLACE FUNCTION onboarding.use_action_link(p_token text, p_action text, p_evidence jsonb, p_comment text, p_actor uuid) RETURNS jsonb
LANGUAGE plpgsql AS $$
DECLARE
  l   onboarding.action_links%ROWTYPE;
  t   onboarding.tasks%ROWTYPE;
  r   jsonb;
BEGIN
  SELECT * INTO l FROM onboarding.action_links WHERE token_hash = encode(digest(coalesce(p_token, ''), 'sha256'), 'hex') FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'ลิงก์ไม่ถูกต้อง' USING ERRCODE = 'OB404'; END IF;
  IF l.expires_at < now() THEN RAISE EXCEPTION 'ลิงก์หมดอายุแล้ว' USING ERRCODE = 'OB409'; END IF;
  SELECT * INTO t FROM onboarding.tasks WHERE id = l.task_id;

  IF p_action = 'view' THEN
    RETURN jsonb_build_object('taskId', t.id, 'title', t.title_th, 'status', t.status, 'dueDate', t.due_date,
             'code', t.code, 'evidenceType', t.evidence_type, 'newHire', onboarding.hire_display_name(t.new_hire_id),
             'usedAt', l.used_at, 'expiresAt', l.expires_at,
             'acknowledgedAt', t.acknowledged_at,
             'people', (SELECT jsonb_agg(jsonb_build_object('id', u.id, 'name', u.display_name) ORDER BY u.display_name)
                        FROM onboarding.staff_users u WHERE u.is_active AND onboarding.can_complete_task(t, u.id)));
  END IF;

  IF l.used_at IS NOT NULL THEN RAISE EXCEPTION 'ลิงก์นี้ถูกใช้ไปแล้ว' USING ERRCODE = 'OB409'; END IF;
  IF p_actor IS NULL THEN RAISE EXCEPTION 'กรุณาเลือกชื่อผู้ทำงาน' USING ERRCODE = 'OB400'; END IF;
  IF NOT onboarding.can_complete_task(t, p_actor) THEN
    RAISE EXCEPTION 'ชื่อที่เลือกไม่ใช่ผู้รับผิดชอบงานนี้' USING ERRCODE = 'OB403';
  END IF;

  -- รับทราบแล้วลิงก์ยังใช้ปิดงานต่อได้
  IF p_action = 'acknowledge' THEN
    RETURN onboarding.acknowledge_task(l.task_id, p_actor);
  END IF;

  IF p_action = 'complete' AND l.action IN ('complete', 'view') THEN
    r := onboarding.complete_task(l.task_id, p_actor, 'action_link', p_evidence);
  ELSIF p_action = 'report_issue' THEN
    PERFORM onboarding.report_task_issue(l.task_id, p_actor, p_comment);
    r := jsonb_build_object('taskId', l.task_id, 'status', 'blocked');
  ELSE
    RAISE EXCEPTION 'ลิงก์นี้ใช้ทำ % ไม่ได้', p_action USING ERRCODE = 'OB403';
  END IF;

  UPDATE onboarding.action_links SET used_at = now() WHERE id = l.id;
  RETURN r;
END $$;

-- แบบเดิม (ไม่ระบุคน) = ผู้รับที่ผูกกับลิงก์ตอนสร้าง
CREATE OR REPLACE FUNCTION onboarding.use_action_link(p_token text, p_action text, p_evidence jsonb, p_comment text) RETURNS jsonb
LANGUAGE sql AS $$
  SELECT onboarding.use_action_link(p_token, p_action, p_evidence, p_comment,
           (SELECT user_id FROM onboarding.action_links WHERE token_hash = encode(digest(coalesce(p_token, ''), 'sha256'), 'hex')));
$$;

-- เพิ่มเกณฑ์ประเมินประสิทธิภาพการทำงานครบ 6 ด้าน (idempotent สำหรับฐานข้อมูลที่มีอยู่แล้ว)
INSERT INTO onboarding.review_criteria (code, name_th, hint_th, sort_order) VALUES
 ('COMMUNICATION','การสื่อสาร','สื่อสารชัดเจน รายงานความคืบหน้าสม่ำเสมอ',5),
 ('PROBLEM_SOLVING','การแก้ปัญหา','คิดวิเคราะห์ แก้ไขปัญหาเฉพาะหน้าได้ดี',6)
ON CONFLICT (code) DO NOTHING;

-- ---------------------------------------------------------------------
-- ประเมินทดลองงาน: หัวหน้าส่งผล -> HR ยืนยัน -> แจ้ง Manpower
-- p_scores = {"GOALS":4,"LEARNING":5,"TEAMWORK":4,"DISCIPLINE":5,"COMMUNICATION":4,"PROBLEM_SOLVING":4}
-- ---------------------------------------------------------------------
INSERT INTO onboarding.notification_templates (code, channel, subject_th, body_th) VALUES
 ('REVIEW_SUBMITTED', 'portal', 'ผลประเมินรอยืนยัน: {{newHire}}', '{{reviewer}} ส่งผลประเมินของ {{newHire}} แล้ว')
ON CONFLICT (code) DO NOTHING;

CREATE OR REPLACE FUNCTION onboarding.notify_review_submitted(p_review uuid) RETURNS boolean
LANGUAGE sql AS $$
  SELECT onboarding.queue_notification('REVIEW_SUBMITTED', 'portal', h.hr_owner_user_id,
           CASE WHEN h.hr_owner_user_id IS NULL THEN (SELECT id FROM onboarding.support_teams WHERE code = 'HR') END, NULL, NULL,
           jsonb_build_object('newHire', onboarding.hire_display_name(h.id), 'reviewer', u.display_name, 'outcome', r.outcome),
           'review:' || r.id)
  FROM onboarding.probation_reviews r
  JOIN onboarding.new_hires h ON h.id = r.new_hire_id
  JOIN onboarding.staff_users u ON u.id = r.reviewer_user_id
  WHERE r.id = p_review;
$$;

CREATE OR REPLACE FUNCTION onboarding.submit_probation_review(p_hire uuid, p_reviewer uuid, p_outcome text,
                                                              p_scores jsonb, p_comment text, p_extend_until date,
                                                              p_extension_goals text, p_fail_reason text) RETURNS uuid
LANGUAGE plpgsql AS $$
DECLARE
  h        onboarding.new_hires%ROWTYPE;
  v_round  smallint;
  v_id     uuid;
  v_missing text;
BEGIN
  SELECT * INTO h FROM onboarding.new_hires WHERE id = p_hire AND deleted_at IS NULL;
  IF NOT FOUND THEN RAISE EXCEPTION 'ไม่พบพนักงานใหม่' USING ERRCODE = 'OB404'; END IF;
  IF h.status NOT IN ('onboarding', 'probation_extended') OR h.probation_days IS NULL THEN
    RAISE EXCEPTION 'คนนี้ยังไม่อยู่ในช่วงทดลองงาน' USING ERRCODE = 'OB409';
  END IF;
  -- หัวหน้าประเมิน HR ยืนยัน (คนละคนกัน) · HR ประเมินเองได้เฉพาะคนที่ยังไม่มีหัวหน้า
  IF h.manager_user_id IS DISTINCT FROM p_reviewer
     AND NOT (h.manager_user_id IS NULL AND onboarding.is_hr(p_reviewer)) THEN
    RAISE EXCEPTION 'ผู้ประเมินต้องเป็นหัวหน้าของพนักงานคนนี้' USING ERRCODE = 'OB403';
  END IF;
  IF EXISTS (SELECT 1 FROM onboarding.probation_reviews WHERE new_hire_id = p_hire AND status = 'submitted') THEN
    RAISE EXCEPTION 'มีผลประเมินที่รอ HR ยืนยันอยู่แล้ว' USING ERRCODE = 'OB409';
  END IF;

  SELECT string_agg(c.code, ', ') INTO v_missing FROM onboarding.review_criteria c
   WHERE c.is_active
     AND c.code IN ('GOALS','LEARNING','TEAMWORK','DISCIPLINE')
     AND NOT (coalesce(p_scores, '{}'::jsonb) ? c.code);
  IF v_missing IS NOT NULL THEN RAISE EXCEPTION 'ยังไม่ได้ให้คะแนน: %', v_missing USING ERRCODE = 'OB400'; END IF;

  -- ผ่าน/ขยายเวลา: ต้องถึงช่วงประเมินก่อน · ไม่ผ่าน: ส่งได้ตลอดหลังเริ่มงาน
  IF p_outcome <> 'fail' AND onboarding.app_today() < onboarding.review_opens_on(h.probation_end_date) THEN
    RAISE EXCEPTION 'ยังไม่ถึงช่วงประเมิน เริ่มประเมินได้ % วันก่อนครบทดลองงาน',
      onboarding.setting_int('probation_review_open_days', 14) USING ERRCODE = 'OB409';
  END IF;
  IF p_outcome = 'pass' THEN PERFORM onboarding.assert_can_pass(p_hire); END IF;

  SELECT coalesce(max(round_no), 0) + 1 INTO v_round FROM onboarding.probation_reviews WHERE new_hire_id = p_hire;

  INSERT INTO onboarding.probation_reviews (new_hire_id, round_no, reviewer_user_id, due_date, status, outcome,
                                            extend_until, extension_goals, fail_reason, manager_comment, submitted_at)
  VALUES (p_hire, v_round, p_reviewer, h.probation_end_date, 'submitted', p_outcome,
          p_extend_until, p_extension_goals, p_fail_reason, p_comment, now())
  RETURNING id INTO v_id;

  INSERT INTO onboarding.review_scores (review_id, criterion_id, score)
  SELECT v_id, c.id, (p_scores->>c.code)::smallint
    FROM onboarding.review_criteria c
   WHERE c.is_active
     AND (coalesce(p_scores, '{}'::jsonb) ? c.code);
  PERFORM onboarding.notify_review_submitted(v_id);
  RETURN v_id;
END $$;

-- ผลประเมินที่ส่งไว้ก่อนมีแจ้งเตือนนี้ (รันซ้ำได้ ไม่เตือนซ้ำ)
SELECT onboarding.notify_review_submitted(id) FROM onboarding.probation_reviews WHERE status = 'submitted';

CREATE OR REPLACE FUNCTION onboarding.hr_confirm_probation(p_review uuid, p_hr uuid, p_note text) RETURNS jsonb
LANGUAGE plpgsql AS $$
DECLARE
  r       onboarding.probation_reviews%ROWTYPE;
  h       onboarding.new_hires%ROWTYPE;
  v_task  uuid;
  v_event text;
BEGIN
  SELECT * INTO r FROM onboarding.probation_reviews WHERE id = p_review FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'ไม่พบผลประเมิน' USING ERRCODE = 'OB404'; END IF;
  IF r.status <> 'submitted' THEN RAISE EXCEPTION 'ผลประเมินนี้ไม่ได้รอยืนยัน' USING ERRCODE = 'OB409'; END IF;
  SELECT * INTO h FROM onboarding.new_hires WHERE id = r.new_hire_id;
  IF r.outcome = 'pass' THEN PERFORM onboarding.assert_can_pass(h.id); END IF;

  UPDATE onboarding.probation_reviews SET status = 'hr_confirmed', hr_user_id = p_hr, hr_decided_at = now(), hr_note = p_note
   WHERE id = p_review;

  -- ปิดงานประเมินของรอบนี้ (ถ้ามี)
  SELECT id INTO v_task FROM onboarding.tasks
   WHERE new_hire_id = h.id AND code LIKE 'MGR_PROBATION_REVIEW%' AND status IN ('pending', 'in_progress', 'blocked')
   ORDER BY due_date LIMIT 1;
  IF v_task IS NOT NULL THEN
    UPDATE onboarding.tasks SET status = 'done', completed_at = now(), completed_by = r.reviewer_user_id,
           completed_via = 'system', evidence = jsonb_build_object('reviewId', r.id, 'outcome', r.outcome)
     WHERE id = v_task;
    INSERT INTO onboarding.task_events (task_id, event_type, to_value, actor_user_id, payload)
    VALUES (v_task, 'status_changed', 'done', p_hr, jsonb_build_object('reviewId', r.id));
  END IF;

  IF r.outcome = 'pass' THEN
    PERFORM onboarding.set_status(h.id, 'passed', 'manual', p_hr, 'ผ่านทดลองงาน');
    UPDATE onboarding.new_hire_benefits nb
       SET eligible_date = current_date + bt.eligibility_offset_days, status = 'eligible'
      FROM onboarding.benefit_types bt
     WHERE bt.id = nb.benefit_type_id AND nb.new_hire_id = h.id
       AND bt.eligibility_anchor = 'probation_passed' AND nb.status = 'pending';
    v_event := 'probation.passed';

  ELSIF r.outcome = 'extend' THEN
    PERFORM onboarding.set_status(h.id, 'probation_extended', 'manual', p_hr, r.extension_goals);
    UPDATE onboarding.new_hires SET probation_end_date = r.extend_until WHERE id = h.id;
    INSERT INTO onboarding.tasks (plan_id, new_hire_id, code, title_th, owner_type, assignee_user_id,
                                  due_date, original_due_date, evidence_type)
    SELECT p.id, h.id, 'MGR_PROBATION_REVIEW_R' || (r.round_no + 1), 'ประเมินทดลองงานรอบ ' || (r.round_no + 1),
           'manager', h.manager_user_id, onboarding.prev_workday(r.extend_until - 3), onboarding.prev_workday(r.extend_until - 3), 'none'
    FROM onboarding.onboarding_plans p WHERE p.new_hire_id = h.id AND p.status = 'active';
    v_event := 'probation.extended';

  ELSE
    PERFORM onboarding.set_status(h.id, 'not_passed', 'manual', p_hr, r.fail_reason);
    PERFORM onboarding.close_active_plan(h.id, 'closed', 'ไม่ผ่านทดลองงาน');
    UPDATE onboarding.portal_accounts SET disabled_at = now() WHERE new_hire_id = h.id AND disabled_at IS NULL;
    v_event := 'probation.failed';
  END IF;

  -- "ผ่านโปร = อัตรากำลังเต็มจริง" -> ส่งผลกลับ Manpower ผ่าน outbox
  INSERT INTO onboarding.integration_outbox (target, event_type, new_hire_id, payload)
  VALUES ('manpower', v_event, h.id,
          jsonb_build_object('employeeId', h.manpower_employee_id, 'manpowerRequestNo', h.manpower_request_no,
                             'outcome', r.outcome, 'decidedAt', now(), 'extendUntil', r.extend_until));

  RETURN jsonb_build_object('newHireId', h.id, 'outcome', r.outcome, 'outboxEvent', v_event);
END $$;

-- ---------------------------------------------------------------------
-- งานรายวัน (เรียกจาก background worker ทุกเช้า หรือกดจาก API ตอน demo)
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION onboarding.run_daily_jobs(p_today date DEFAULT current_date) RETURNS jsonb
LANGUAGE plpgsql AS $$
DECLARE
  v_started  int := 0;
  v_remind   int := 0;
  v_esc1     int := 0;
  v_esc2     int := 0;
  v_prob     int := 0;
  v_benefit  int := 0;
  v_days     int := onboarding.setting_int('task_reminder_days_before', 3);
  -- เตือนหัวหน้าทันทีที่ช่วงประเมินเปิด
  v_prob_days int := greatest(onboarding.setting_int('probation_reminder_days_before', 7),
                              onboarding.setting_int('probation_review_open_days', 14));
  rec        record;
BEGIN
  -- 0) ข้ามไปวันข้างหน้า (demo): จำไว้ให้กติกาที่ขึ้นกับวันที่ใช้วันเดียวกัน ไม่ย้อนกลับ
  IF p_today > current_date THEN
    INSERT INTO onboarding.app_settings (key, value) VALUES ('demo_today', to_jsonb(p_today::text))
    ON CONFLICT (key) DO UPDATE SET value = excluded.value, updated_at = now()
      WHERE (onboarding.app_settings.value #>> '{}')::date < p_today;
  END IF;

  -- 1) ถึงวันเริ่มงาน: preboarding -> onboarding + แจ้ง Manpower
  FOR rec IN SELECT id, manpower_employee_id, start_date FROM onboarding.new_hires
              WHERE status = 'preboarding' AND start_date <= p_today AND deleted_at IS NULL LOOP
    PERFORM onboarding.set_status(rec.id, 'onboarding', 'system', NULL, 'ถึงวันเริ่มงาน');
    INSERT INTO onboarding.integration_outbox (target, event_type, new_hire_id, payload)
    VALUES ('manpower', 'onboarding.started', rec.id,
            jsonb_build_object('employeeId', rec.manpower_employee_id, 'startDate', rec.start_date));
    PERFORM onboarding.queue_notification('NEW_HIRE_STARTED', 'portal', h.manager_user_id, NULL, NULL, NULL,
              jsonb_build_object('newHire', onboarding.hire_display_name(rec.id)), 'started:' || rec.id)
    FROM onboarding.new_hires h WHERE h.id = rec.id;
    v_started := v_started + 1;
  END LOOP;

  -- 2) เตือนงานใกล้ครบกำหนด
  SELECT count(*) INTO v_remind FROM (
    SELECT onboarding.queue_notification('TASK_DUE_SOON', 'email', t.assignee_user_id, t.owner_team_id, NULL, t.id,
             jsonb_build_object('task', t.title_th, 'newHire', onboarding.hire_display_name(t.new_hire_id), 'due', t.due_date),
             'due_soon:' || t.id || ':' || t.due_date) AS queued
    FROM onboarding.tasks t
    JOIN onboarding.onboarding_plans p ON p.id = t.plan_id AND p.status = 'active'
    WHERE t.status IN ('pending', 'in_progress') AND t.owner_type <> 'new_hire'
      AND t.due_date BETWEEN p_today AND p_today + v_days
  ) q WHERE q.queued;
  UPDATE onboarding.tasks t SET last_reminded_at = now()
    FROM onboarding.onboarding_plans p
   WHERE p.id = t.plan_id AND p.status = 'active' AND t.status IN ('pending', 'in_progress')
     AND t.due_date BETWEEN p_today AND p_today + v_days;

  -- 3) เลยกำหนด 1 วัน -> แจ้งหัวหน้าฝ่าย (ระดับ 1)
  FOR rec IN SELECT t.id, t.title_th, t.new_hire_id, t.owner_team_id, t.assignee_user_id, t.due_date,
                    st.escalation_user_id
               FROM onboarding.tasks t
               JOIN onboarding.onboarding_plans p ON p.id = t.plan_id AND p.status = 'active'
               LEFT JOIN onboarding.support_teams st ON st.id = t.owner_team_id
              WHERE t.status IN ('pending', 'in_progress', 'blocked') AND t.escalation_level = 0
                AND t.due_date < p_today LOOP
    UPDATE onboarding.tasks SET escalation_level = 1, escalated_at = now() WHERE id = rec.id;
    INSERT INTO onboarding.task_events (task_id, event_type, to_value, actor_system) VALUES (rec.id, 'escalated', '1', true);
    PERFORM onboarding.queue_notification('TASK_OVERDUE', 'email',
              coalesce(rec.escalation_user_id, rec.assignee_user_id), CASE WHEN rec.escalation_user_id IS NULL THEN rec.owner_team_id END,
              NULL, rec.id,
              jsonb_build_object('task', rec.title_th, 'newHire', onboarding.hire_display_name(rec.new_hire_id),
                                 'days', p_today - rec.due_date),
              'overdue:' || rec.id);
    v_esc1 := v_esc1 + 1;
  END LOOP;

  -- 4) เลยกำหนดเกิน escalate_after_days ของทีม -> แจ้ง HR (ระดับ 2)
  FOR rec IN SELECT t.id, t.title_th, t.new_hire_id, t.due_date, h.hr_owner_user_id
               FROM onboarding.tasks t
               JOIN onboarding.onboarding_plans p ON p.id = t.plan_id AND p.status = 'active'
               JOIN onboarding.new_hires h ON h.id = t.new_hire_id
               LEFT JOIN onboarding.support_teams st ON st.id = t.owner_team_id
              WHERE t.status IN ('pending', 'in_progress', 'blocked') AND t.escalation_level = 1
                AND p_today - t.due_date > coalesce(st.escalate_after_days, 2) LOOP
    UPDATE onboarding.tasks SET escalation_level = 2, escalated_at = now() WHERE id = rec.id;
    INSERT INTO onboarding.task_events (task_id, event_type, to_value, actor_system) VALUES (rec.id, 'escalated', '2', true);
    PERFORM onboarding.queue_notification('TASK_ESCALATED', 'email', rec.hr_owner_user_id, NULL, NULL, rec.id,
              jsonb_build_object('task', rec.title_th, 'newHire', onboarding.hire_display_name(rec.new_hire_id),
                                 'days', p_today - rec.due_date),
              'escalated:' || rec.id);
    v_esc2 := v_esc2 + 1;
  END LOOP;

  -- 5) เตือนหัวหน้าก่อนครบทดลองงาน
  SELECT count(*) INTO v_prob FROM (
    SELECT onboarding.queue_notification('PROBATION_REMINDER', 'email', h.manager_user_id, NULL, NULL, NULL,
             jsonb_build_object('newHire', onboarding.hire_display_name(h.id), 'due', h.probation_end_date,
                                'days', h.probation_end_date - p_today),
             'probation:' || h.id || ':' || h.probation_end_date) AS queued
    FROM onboarding.new_hires h
    WHERE h.status IN ('onboarding', 'probation_extended') AND h.probation_end_date IS NOT NULL
      AND h.probation_end_date - p_today BETWEEN 0 AND v_prob_days AND h.manager_user_id IS NOT NULL
  ) q WHERE q.queued;

  -- 6) สวัสดิการที่ถึงวันใช้ได้
  UPDATE onboarding.new_hire_benefits SET status = 'eligible'
   WHERE status = 'pending' AND eligible_date IS NOT NULL AND eligible_date <= p_today;
  GET DIAGNOSTICS v_benefit = ROW_COUNT;

  RETURN jsonb_build_object('date', p_today, 'started', v_started, 'reminders', v_remind,
           'escalatedToTeamLead', v_esc1, 'escalatedToHr', v_esc2, 'probationReminders', v_prob,
           'benefitsEligible', v_benefit);
END $$;

-- คิวแจ้งเตือน: ดึงไปส่ง (worker ใน backend) และบันทึกผล
CREATE OR REPLACE FUNCTION onboarding.claim_notifications(p_limit int) RETURNS jsonb
LANGUAGE plpgsql AS $$
DECLARE r jsonb;
BEGIN
  WITH picked AS (
    SELECT n.id FROM onboarding.notifications n
     WHERE n.status = 'queued' AND n.scheduled_at <= now()
     ORDER BY n.scheduled_at LIMIT p_limit FOR UPDATE SKIP LOCKED
  ), upd AS (
    UPDATE onboarding.notifications n SET attempts = n.attempts + 1
      FROM picked WHERE n.id = picked.id
    RETURNING n.*
  )
  SELECT coalesce(jsonb_agg(jsonb_build_object(
           'id', u.id, 'template', u.template_code, 'channel', u.channel,
           'to', coalesce(su.email::text, st.notify_email::text, nh.personal_email::text),
           'teamCode', st.code, 'subject', nt.subject_th, 'body', nt.body_th, 'payload', u.payload)), '[]'::jsonb)
    INTO r
  FROM upd u
  LEFT JOIN onboarding.staff_users su ON su.id = u.recipient_user_id
  LEFT JOIN onboarding.support_teams st ON st.id = u.recipient_team_id
  LEFT JOIN onboarding.new_hires nh ON nh.id = u.recipient_new_hire_id
  LEFT JOIN onboarding.notification_templates nt ON nt.code = u.template_code;
  RETURN r;
END $$;

CREATE OR REPLACE FUNCTION onboarding.mark_notification(p_id uuid, p_ok boolean, p_error text) RETURNS void
LANGUAGE sql AS $$
  UPDATE onboarding.notifications
     SET status = CASE WHEN p_ok THEN 'sent' WHEN attempts >= 5 THEN 'failed' ELSE 'queued' END,
         sent_at = CASE WHEN p_ok THEN now() END,
         scheduled_at = CASE WHEN p_ok THEN scheduled_at ELSE now() + interval '5 minutes' END,
         last_error = p_error
   WHERE id = p_id;
$$;

-- outbox -> Manpower
CREATE OR REPLACE FUNCTION onboarding.claim_outbox(p_limit int) RETURNS jsonb
LANGUAGE sql AS $$
  WITH picked AS (
    SELECT id FROM onboarding.integration_outbox
     WHERE status IN ('pending', 'failed') AND next_attempt_at <= now()
     ORDER BY id LIMIT p_limit FOR UPDATE SKIP LOCKED
  ), upd AS (
    UPDATE onboarding.integration_outbox o SET attempts = o.attempts + 1
      FROM picked WHERE o.id = picked.id RETURNING o.*
  )
  SELECT coalesce(jsonb_agg(jsonb_build_object('id', id, 'eventType', event_type, 'payload', payload) ORDER BY id), '[]'::jsonb)
  FROM upd;
$$;

-- ล้มเหลวลองใหม่แบบเว้นช่วงเพิ่มขึ้น (1, 2, 4, ... นาที) จนครบ 8 ครั้ง = dead แล้วแจ้ง HR
CREATE OR REPLACE FUNCTION onboarding.mark_outbox(p_id bigint, p_ok boolean, p_code int, p_error text) RETURNS void
LANGUAGE sql AS $$
  UPDATE onboarding.integration_outbox
     SET status = CASE WHEN p_ok THEN 'sent' WHEN attempts >= 8 THEN 'dead' ELSE 'failed' END,
         sent_at = CASE WHEN p_ok THEN now() END,
         next_attempt_at = now() + make_interval(mins => power(2, least(attempts, 10))::int),
         response_code = p_code, last_error = p_error
   WHERE id = p_id;
$$;

-- ---------------------------------------------------------------------
-- ความปลอดภัย / PDPA
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION onboarding.verify_api_client(p_key_hash text, p_scope text) RETURNS uuid
LANGUAGE sql AS $$
  UPDATE onboarding.api_clients SET last_used_at = now()
   WHERE key_hash = p_key_hash AND is_active AND p_scope = ANY (scopes)
  RETURNING id;
$$;

-- ตอนแอปเริ่มทำงาน: ลงทะเบียน hash ของ API key ที่อยู่ใน config (ไม่ commit key ลง Git)
CREATE OR REPLACE FUNCTION onboarding.upsert_api_client(p_name text, p_key_hash text, p_scopes text[]) RETURNS void
LANGUAGE sql AS $$
  INSERT INTO onboarding.api_clients (name, key_hash, scopes) VALUES (p_name, p_key_hash, p_scopes)
  ON CONFLICT (name) DO UPDATE SET key_hash = excluded.key_hash, scopes = excluded.scopes, is_active = true;
$$;

-- ดูเลขบัตรเต็ม: เฉพาะ HR และบันทึก audit ทุกครั้ง
CREATE OR REPLACE FUNCTION onboarding.reveal_national_id(p_hire uuid, p_by uuid, p_key text, p_ip text) RETURNS text
LANGUAGE plpgsql AS $$
DECLARE v text;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM onboarding.user_roles WHERE user_id = p_by AND role_code IN ('HR', 'HR_ADMIN') AND revoked_at IS NULL) THEN
    RAISE EXCEPTION 'เฉพาะ HR ดูเลขบัตรประชาชนได้' USING ERRCODE = 'OB403';
  END IF;
  SELECT pgp_sym_decrypt(national_id_enc, p_key) INTO v FROM onboarding.new_hires WHERE id = p_hire;
  INSERT INTO onboarding.audit_logs (actor_type, actor_id, action, entity_type, entity_id, ip)
  VALUES ('staff', p_by, 'VIEW_NATIONAL_ID', 'new_hire', p_hire::text, nullif(p_ip, '')::inet);
  RETURN v;
END $$;

-- ---------------------------------------------------------------------
-- เอกสารพนักงานใหม่: ส่ง -> HR ตรวจ (ผ่าน / ให้ส่งใหม่) ; ครบทุกใบแล้วปิดงาน "อัปโหลดเอกสาร" ให้เอง
-- ---------------------------------------------------------------------
INSERT INTO onboarding.notification_templates (code, channel, subject_th, body_th) VALUES
 ('DOC_SUBMITTED', 'portal', 'มีเอกสารรอตรวจ: {{document}}', '{{newHire}} ส่ง {{document}} แล้ว')
ON CONFLICT (code) DO NOTHING;

CREATE OR REPLACE FUNCTION onboarding.submit_document(p_hire uuid, p_code text, p_key text, p_name text, p_mime text,
                                                      p_size bigint, p_sha text) RETURNS jsonb
LANGUAGE plpgsql AS $$
DECLARE
  d      onboarding.new_hire_documents%ROWTYPE;
  v_name text;
  v_ver  int;
BEGIN
  SELECT x.* INTO d FROM onboarding.new_hire_documents x JOIN onboarding.document_types dt ON dt.id = x.document_type_id
   WHERE x.new_hire_id = p_hire AND dt.code = p_code FOR UPDATE OF x;
  IF NOT FOUND THEN RAISE EXCEPTION 'ไม่พบรายการเอกสารนี้' USING ERRCODE = 'OB404'; END IF;
  IF d.status IN ('approved', 'waived') THEN
    RAISE EXCEPTION 'เอกสารนี้ตรวจผ่านแล้ว ไม่ต้องส่งซ้ำ' USING ERRCODE = 'OB409';
  END IF;
  SELECT name_th INTO v_name FROM onboarding.document_types WHERE id = d.document_type_id;
  IF EXISTS (SELECT 1 FROM onboarding.document_types WHERE id = d.document_type_id AND submission_mode = 'onsite') THEN
    RAISE EXCEPTION '% ส่งออนไลน์ไม่ได้ ต้องเซ็นตัวจริงกับ HR ในวันเริ่มงาน', v_name USING ERRCODE = 'OB422';
  END IF;
  IF p_code = 'PARKING' AND NOT EXISTS (SELECT 1 FROM onboarding.new_hires WHERE id = p_hire AND vehicle_plate IS NOT NULL) THEN
    RAISE EXCEPTION 'กรอกทะเบียนรถก่อนส่งเอกสาร' USING ERRCODE = 'OB400';
  END IF;
  SELECT coalesce(max(version_no), 0) + 1 INTO v_ver FROM onboarding.document_files WHERE new_hire_document_id = d.id;

  UPDATE onboarding.document_files SET is_current = false WHERE new_hire_document_id = d.id AND is_current;
  INSERT INTO onboarding.document_files (new_hire_document_id, version_no, storage_key, original_name, mime_type, size_bytes, sha256)
  VALUES (d.id, v_ver, p_key, p_name, p_mime, p_size, p_sha);
  UPDATE onboarding.new_hire_documents
     SET status = 'submitted', submitted_at = now(), reviewed_by = NULL, reviewed_at = NULL, reject_reason = NULL, updated_at = now()
   WHERE id = d.id;

  PERFORM onboarding.queue_notification('DOC_SUBMITTED', 'portal', h.hr_owner_user_id, NULL, NULL, NULL,
            jsonb_build_object('document', v_name, 'newHire', onboarding.hire_display_name(p_hire)),
            'doc:' || d.id || ':' || v_ver)
  FROM onboarding.new_hires h WHERE h.id = p_hire;
  RETURN jsonb_build_object('code', p_code, 'status', 'submitted', 'version', v_ver);
END $$;

-- เปิดไฟล์: เฉพาะ HR และบันทึกว่าใครเปิดเมื่อไร (PDPA)
CREATE OR REPLACE FUNCTION onboarding.open_document_file(p_hire uuid, p_code text, p_by uuid, p_ip text) RETURNS jsonb
LANGUAGE plpgsql AS $$
DECLARE f onboarding.document_files%ROWTYPE;
BEGIN
  IF NOT onboarding.is_hr(p_by) THEN RAISE EXCEPTION 'เฉพาะ HR เปิดดูเอกสารได้' USING ERRCODE = 'OB403'; END IF;
  SELECT x.* INTO f FROM onboarding.document_files x
    JOIN onboarding.new_hire_documents d ON d.id = x.new_hire_document_id
    JOIN onboarding.document_types dt ON dt.id = d.document_type_id
   WHERE d.new_hire_id = p_hire AND dt.code = p_code AND x.is_current AND x.deleted_at IS NULL;
  IF NOT FOUND THEN RAISE EXCEPTION 'ยังไม่มีไฟล์เอกสารนี้' USING ERRCODE = 'OB404'; END IF;
  INSERT INTO onboarding.audit_logs (actor_type, actor_id, action, entity_type, entity_id, ip)
  VALUES ('staff', p_by, 'DOWNLOAD_DOCUMENT', 'document_file', f.id::text, nullif(p_ip, '')::inet);
  RETURN jsonb_build_object('storageKey', f.storage_key, 'originalName', f.original_name, 'mimeType', f.mime_type);
END $$;

-- เหลือเอกสารที่ต้องอัปโหลดกี่ใบ ถ้าครบแล้วปิดงานอัปโหลดเอกสารให้เอง
CREATE OR REPLACE FUNCTION onboarding.close_docs_task_if_complete(p_hire uuid, p_by uuid) RETURNS jsonb
LANGUAGE plpgsql AS $$
DECLARE
  v_left int;
  v_task uuid;
BEGIN
  SELECT count(*) INTO v_left FROM onboarding.new_hire_documents x JOIN onboarding.document_types dt ON dt.id = x.document_type_id
   WHERE x.new_hire_id = p_hire AND dt.is_required AND dt.submission_mode <> 'onsite' AND x.status NOT IN ('approved', 'waived');
  IF v_left = 0 THEN
    SELECT t.id INTO v_task FROM onboarding.tasks t JOIN onboarding.onboarding_plans p ON p.id = t.plan_id AND p.status = 'active'
     WHERE t.new_hire_id = p_hire AND t.code = 'NH_UPLOAD_DOCS' AND t.status IN ('pending', 'in_progress', 'blocked');
    IF v_task IS NOT NULL THEN PERFORM onboarding.complete_task(v_task, p_by, 'web', NULL); END IF;
  END IF;
  RETURN jsonb_build_object('remaining', v_left, 'taskClosed', v_task IS NOT NULL);
END $$;

CREATE OR REPLACE FUNCTION onboarding.review_document(p_hire uuid, p_code text, p_by uuid, p_approve boolean, p_reason text) RETURNS jsonb
LANGUAGE plpgsql AS $$
DECLARE
  d      onboarding.new_hire_documents%ROWTYPE;
  v_left jsonb;
BEGIN
  IF NOT onboarding.is_hr(p_by) THEN RAISE EXCEPTION 'เฉพาะ HR ตรวจเอกสารได้' USING ERRCODE = 'OB403'; END IF;
  SELECT x.* INTO d FROM onboarding.new_hire_documents x JOIN onboarding.document_types dt ON dt.id = x.document_type_id
   WHERE x.new_hire_id = p_hire AND dt.code = p_code FOR UPDATE OF x;
  IF NOT FOUND THEN RAISE EXCEPTION 'ไม่พบรายการเอกสารนี้' USING ERRCODE = 'OB404'; END IF;
  IF d.status NOT IN ('submitted', 'under_review') THEN
    RAISE EXCEPTION 'เอกสารนี้ไม่ได้รอตรวจ' USING ERRCODE = 'OB409';
  END IF;
  IF NOT p_approve AND coalesce(trim(p_reason), '') = '' THEN
    RAISE EXCEPTION 'ต้องบอกเหตุผลที่ให้ส่งใหม่' USING ERRCODE = 'OB400';
  END IF;

  UPDATE onboarding.new_hire_documents
     SET status = CASE WHEN p_approve THEN 'approved' ELSE 'rejected' END,
         reject_reason = CASE WHEN p_approve THEN NULL ELSE trim(p_reason) END,
         reviewed_by = p_by, reviewed_at = now(), updated_at = now()
   WHERE id = d.id;

  -- ขอที่จอดรถผ่านแล้ว: ใส่ทะเบียนในงานที่จอดรถเดิมของธุรการ ถ้างานนั้นปิดหรือถูกข้ามไปแล้วจึงแจกงานใหม่
  IF p_approve AND p_code = 'PARKING' THEN
    UPDATE onboarding.tasks t SET title_th = 'บัตรจอดรถ + ที่จอดรถ (ทะเบียน ' || h.vehicle_plate || ')'
      FROM onboarding.new_hires h
     WHERE h.id = p_hire AND t.new_hire_id = h.id AND t.code = 'GA_PARKING_DESK' AND t.status IN ('pending', 'in_progress', 'blocked');
  END IF;
  IF p_approve AND p_code = 'PARKING' AND NOT FOUND THEN
    PERFORM onboarding.add_plan_task(p_hire, p_by, 'GA_PARKING', 'เตรียมที่จอดรถ + บัตรจอดรถ (ทะเบียน ' || h.vehicle_plate || ')', 'GA',
              greatest(onboarding.app_today(), onboarding.prev_workday(h.start_date - 1)), true, 'text')
    FROM onboarding.new_hires h WHERE h.id = p_hire;
  END IF;

  v_left := onboarding.close_docs_task_if_complete(p_hire, p_by);
  RETURN jsonb_build_object('code', p_code, 'status', CASE WHEN p_approve THEN 'approved' ELSE 'rejected' END) || v_left;
END $$;

-- เอกสารที่น้องคนนี้ไม่มี เช่น เพิ่งเรียนจบจึงไม่มีหนังสือจากที่ทำงานเดิม (p_waive = false คือเลิกยกเว้น)
CREATE OR REPLACE FUNCTION onboarding.waive_document(p_hire uuid, p_code text, p_by uuid, p_waive boolean, p_reason text) RETURNS jsonb
LANGUAGE plpgsql AS $$
DECLARE
  d onboarding.new_hire_documents%ROWTYPE;
BEGIN
  IF NOT onboarding.is_hr(p_by) THEN RAISE EXCEPTION 'เฉพาะ HR ยกเว้นเอกสารได้' USING ERRCODE = 'OB403'; END IF;
  SELECT x.* INTO d FROM onboarding.new_hire_documents x JOIN onboarding.document_types dt ON dt.id = x.document_type_id
   WHERE x.new_hire_id = p_hire AND dt.code = p_code FOR UPDATE OF x;
  IF NOT FOUND THEN RAISE EXCEPTION 'ไม่พบรายการเอกสารนี้' USING ERRCODE = 'OB404'; END IF;
  IF EXISTS (SELECT 1 FROM onboarding.document_types WHERE id = d.document_type_id AND applies_employment_types IS NULL) THEN
    RAISE EXCEPTION 'เอกสารนี้ยกเว้นไม่ได้ ทุกคนต้องส่ง' USING ERRCODE = 'OB422';
  END IF;
  IF p_waive AND coalesce(trim(p_reason), '') = '' THEN RAISE EXCEPTION 'ต้องบอกเหตุผลที่ยกเว้น' USING ERRCODE = 'OB400'; END IF;
  IF p_waive AND d.status NOT IN ('not_submitted', 'rejected') THEN
    RAISE EXCEPTION 'ยกเว้นได้เฉพาะเอกสารที่ยังไม่ส่ง' USING ERRCODE = 'OB409';
  ELSIF NOT p_waive AND d.status <> 'waived' THEN
    RAISE EXCEPTION 'เอกสารนี้ไม่ได้ถูกยกเว้น' USING ERRCODE = 'OB409';
  END IF;
  UPDATE onboarding.new_hire_documents
     SET status = CASE WHEN p_waive THEN 'waived' ELSE 'not_submitted' END,
         waived_reason = CASE WHEN p_waive THEN trim(p_reason) END,
         reviewed_by = p_by, reviewed_at = now(), updated_at = now()
   WHERE id = d.id;
  RETURN jsonb_build_object('code', p_code, 'status', CASE WHEN p_waive THEN 'waived' ELSE 'not_submitted' END)
         || CASE WHEN p_waive THEN onboarding.close_docs_task_if_complete(p_hire, p_by) ELSE '{}'::jsonb END;
END $$;

-- HR ได้รับเอกสารตัวจริงแล้ว (สัญญาจ้าง = เซ็นตัวจริงแล้ว ถือว่าผ่านเลย)
CREATE OR REPLACE FUNCTION onboarding.receive_original(p_hire uuid, p_code text, p_by uuid) RETURNS jsonb
LANGUAGE plpgsql AS $$
DECLARE
  d      onboarding.new_hire_documents%ROWTYPE;
  v_mode text;
BEGIN
  IF NOT onboarding.is_hr(p_by) THEN RAISE EXCEPTION 'เฉพาะ HR รับเอกสารตัวจริงได้' USING ERRCODE = 'OB403'; END IF;
  SELECT x.* INTO d FROM onboarding.new_hire_documents x JOIN onboarding.document_types dt ON dt.id = x.document_type_id
   WHERE x.new_hire_id = p_hire AND dt.code = p_code FOR UPDATE OF x;
  IF NOT FOUND THEN RAISE EXCEPTION 'ไม่พบรายการเอกสารนี้' USING ERRCODE = 'OB404'; END IF;
  SELECT submission_mode INTO v_mode FROM onboarding.document_types WHERE id = d.document_type_id;
  IF v_mode = 'online' THEN RAISE EXCEPTION 'เอกสารนี้ไม่ต้องใช้ตัวจริง' USING ERRCODE = 'OB422'; END IF;
  UPDATE onboarding.new_hire_documents
     SET original_received_at = coalesce(original_received_at, now()), original_received_by = coalesce(original_received_by, p_by),
         status      = CASE WHEN v_mode = 'onsite' THEN 'approved' ELSE status END,
         signed_at   = CASE WHEN v_mode = 'onsite' THEN coalesce(signed_at, now()) ELSE signed_at END,
         reviewed_by = CASE WHEN v_mode = 'onsite' THEN p_by ELSE reviewed_by END,
         reviewed_at = CASE WHEN v_mode = 'onsite' THEN coalesce(reviewed_at, now()) ELSE reviewed_at END,
         updated_at  = now()
   WHERE id = d.id;
  RETURN jsonb_build_object('code', p_code, 'received', true);
END $$;

-- น้องใหม่แจ้งทะเบียนรถ (ไม่บังคับ) แล้วจึงส่งสำเนาทะเบียนรถเป็นเอกสาร PARKING
CREATE OR REPLACE FUNCTION onboarding.request_parking(p_hire uuid, p_plate text) RETURNS jsonb
LANGUAGE plpgsql AS $$
DECLARE v text := trim(coalesce(p_plate, ''));
BEGIN
  IF length(v) NOT BETWEEN 2 AND 30 THEN RAISE EXCEPTION 'กรอกทะเบียนรถให้ถูกต้อง' USING ERRCODE = 'OB400'; END IF;
  IF EXISTS (SELECT 1 FROM onboarding.new_hire_documents d JOIN onboarding.document_types dt ON dt.id = d.document_type_id
              WHERE d.new_hire_id = p_hire AND dt.code = 'PARKING' AND d.status = 'approved') THEN
    RAISE EXCEPTION 'ที่จอดรถอนุมัติแล้ว ถ้าเปลี่ยนรถให้แจ้ง HR' USING ERRCODE = 'OB409';
  END IF;
  UPDATE onboarding.new_hires SET vehicle_plate = v WHERE id = p_hire;
  RETURN jsonb_build_object('plate', v);
END $$;

CREATE OR REPLACE FUNCTION onboarding.staff_by_email(p_email text) RETURNS jsonb
LANGUAGE sql STABLE AS $$
  SELECT jsonb_build_object('id', u.id, 'email', u.email, 'name', u.display_name,
           'roles', coalesce((SELECT jsonb_agg(DISTINCT ur.role_code) FROM onboarding.user_roles ur
                               WHERE ur.user_id = u.id AND ur.revoked_at IS NULL), '[]'::jsonb),
           'teams', coalesce((SELECT jsonb_agg(st.code) FROM onboarding.support_team_members m
                               JOIN onboarding.support_teams st ON st.id = m.team_id WHERE m.user_id = u.id), '[]'::jsonb))
  FROM onboarding.staff_users u
  WHERE u.email = p_email::citext AND u.is_active;
$$;

-- =====================================================================
-- ฟังก์ชันอ่านข้อมูลให้ API (คืน JSON พร้อมใช้ที่หน้าเว็บ)
-- =====================================================================
CREATE OR REPLACE FUNCTION onboarding.api_task_json(t onboarding.tasks) RETURNS jsonb
LANGUAGE sql STABLE AS $$
  SELECT jsonb_build_object(
    'id', t.id, 'code', t.code, 'title', t.title_th, 'status', t.status,
    'ownerType', t.owner_type, 'team', (SELECT code FROM onboarding.support_teams WHERE id = t.owner_team_id),
    'assignee', (SELECT display_name FROM onboarding.staff_users WHERE id = coalesce(onboarding.task_owner_user(t), t.assignee_user_id)),
    'lockReason', onboarding.task_lock_reason(t),
    'acknowledgedAt', t.acknowledged_at,
    'acknowledgedBy', (SELECT display_name FROM onboarding.staff_users WHERE id = t.acknowledged_by),
    'ownerEmail', (SELECT email FROM onboarding.staff_users WHERE id = onboarding.task_owner_user(t)),
    'dueDate', t.due_date, 'daysOverdue', CASE WHEN t.status IN ('pending','in_progress','blocked') AND t.due_date < onboarding.app_today()
                                               THEN onboarding.app_today() - t.due_date ELSE 0 END,
    'blocksDay1', t.blocks_day1, 'evidenceType', t.evidence_type, 'evidence', t.evidence,
    'escalationLevel', t.escalation_level, 'completedAt', t.completed_at,
    'completedBy', (SELECT display_name FROM onboarding.staff_users WHERE id = t.completed_by), 'completedVia', t.completed_via,
    'skipReason', t.skip_reason,
    'waitingFor', (SELECT jsonb_agg(x.title_th) FROM onboarding.task_dependencies d
                     JOIN onboarding.tasks x ON x.id = d.depends_on_task_id
                    WHERE d.task_id = t.id AND x.status NOT IN ('done','skipped')),
    'openIssue', (SELECT c.body FROM onboarding.task_comments c WHERE c.task_id = t.id AND c.is_issue AND c.resolved_at IS NULL
                   ORDER BY c.created_at DESC LIMIT 1),
    'issue', (SELECT jsonb_build_object('body', c.body, 'reportedAt', c.created_at, 'receivedAt', c.received_at,
                       'reportedBy', (SELECT display_name FROM onboarding.staff_users WHERE id = c.author_user_id),
                       'receivedBy', (SELECT display_name FROM onboarding.staff_users WHERE id = c.received_by))
                FROM onboarding.task_comments c WHERE c.task_id = t.id AND c.is_issue AND c.resolved_at IS NULL
               ORDER BY c.created_at DESC LIMIT 1),
    'lastFix', (SELECT jsonb_build_object('body', c.body, 'resolution', c.resolution, 'resolvedAt', c.resolved_at,
                         'resolvedBy', (SELECT display_name FROM onboarding.staff_users WHERE id = c.resolved_by))
                  FROM onboarding.task_comments c WHERE c.task_id = t.id AND c.is_issue AND c.resolution IS NOT NULL
                 ORDER BY c.resolved_at DESC LIMIT 1));
$$;

-- ---------------------------------------------------------------------
-- Pulse Check ความรู้สึกน้องใหม่ + ธงเตือน HR / หัวหน้า
-- ---------------------------------------------------------------------
INSERT INTO onboarding.notification_templates (code, channel, subject_th, body_th) VALUES
 ('PULSE_ALERT', 'portal', 'เตือนความรู้สึกน้องใหม่: {{newHire}}', '{{newHire}} ส่งสัญญาณต้องการความช่วยเหลือ ({{checkpoint}})')
ON CONFLICT (code) DO NOTHING;

CREATE OR REPLACE FUNCTION onboarding.current_pulse_checkpoint(p_hire uuid) RETURNS text
LANGUAGE sql STABLE AS $$
  WITH h AS (
    SELECT onboarding.app_today() - start_date AS day_offset
    FROM onboarding.new_hires
    WHERE id = p_hire AND deleted_at IS NULL
  )
  SELECT coalesce(
    (SELECT pc.code
       FROM onboarding.pulse_checkpoints pc, h
      WHERE pc.offset_days <= h.day_offset
      ORDER BY pc.offset_days DESC
      LIMIT 1),
    (SELECT pc.code FROM onboarding.pulse_checkpoints pc ORDER BY pc.offset_days ASC LIMIT 1),
    'D-7'
  );
$$;

CREATE OR REPLACE FUNCTION onboarding.submit_pulse_check(p_hire uuid, p_checkpoint text, p_mood smallint, p_comment text) RETURNS jsonb
LANGUAGE plpgsql AS $$
DECLARE
  h          onboarding.new_hires%ROWTYPE;
  v_cp       text;
  v_cp_name  text;
  v_id       uuid;
  v_follow   text;
  v_clean    text := nullif(trim(coalesce(p_comment, '')), '');
  v_payload  jsonb;
BEGIN
  IF p_mood IS NULL OR p_mood NOT BETWEEN 1 AND 3 THEN
    RAISE EXCEPTION 'คะแนนความรู้สึกต้องอยู่ระหว่าง 1 ถึง 3' USING ERRCODE = 'OB400';
  END IF;

  SELECT * INTO h FROM onboarding.new_hires WHERE id = p_hire AND deleted_at IS NULL;
  IF NOT FOUND THEN RAISE EXCEPTION 'ไม่พบพนักงานใหม่' USING ERRCODE = 'OB404'; END IF;

  v_cp := coalesce(nullif(trim(coalesce(p_checkpoint, '')), ''), onboarding.current_pulse_checkpoint(p_hire));
  SELECT name_th INTO v_cp_name FROM onboarding.pulse_checkpoints WHERE code = v_cp;
  IF v_cp_name IS NULL THEN
    v_cp := onboarding.current_pulse_checkpoint(p_hire);
    SELECT name_th INTO v_cp_name FROM onboarding.pulse_checkpoints WHERE code = v_cp;
  END IF;

  v_follow := CASE WHEN p_mood = 1 THEN 'needed' ELSE 'none' END;

  INSERT INTO onboarding.pulse_responses (new_hire_id, checkpoint_code, mood_score, comment, responded_at, follow_up_status, follow_up_by, follow_up_at, follow_up_note)
  VALUES (p_hire, v_cp, p_mood, v_clean, now(), v_follow, NULL, NULL, NULL)
  RETURNING id INTO v_id;

  IF p_mood = 1 THEN
    v_payload := jsonb_build_object(
      'newHire', onboarding.hire_display_name(h.id),
      'checkpoint', v_cp_name,
      'moodScore', p_mood,
      'body', coalesce(v_clean, 'น้องกดเลือก "กังวล / ต้องการความช่วยเหลือ"')
    );
    PERFORM onboarding.queue_notification('PULSE_ALERT', 'portal', h.hr_owner_user_id,
              CASE WHEN h.hr_owner_user_id IS NULL THEN (SELECT id FROM onboarding.support_teams WHERE code = 'HR') END,
              NULL, NULL, v_payload, 'pulse:' || v_id || ':hr:' || extract(epoch FROM now())::bigint);
    IF h.manager_user_id IS NOT NULL AND h.manager_user_id IS DISTINCT FROM h.hr_owner_user_id THEN
      PERFORM onboarding.queue_notification('PULSE_ALERT', 'portal', h.manager_user_id, NULL,
                NULL, NULL, v_payload, 'pulse:' || v_id || ':mgr:' || extract(epoch FROM now())::bigint);
    END IF;
  END IF;

  RETURN jsonb_build_object(
    'id', v_id,
    'checkpointCode', v_cp,
    'checkpointName', v_cp_name,
    'moodScore', p_mood,
    'comment', v_clean,
    'followUpStatus', v_follow,
    'respondedAt', now()
  );
END $$;

CREATE OR REPLACE FUNCTION onboarding.resolve_pulse_followup(p_pulse uuid, p_by uuid, p_status text, p_note text) RETURNS jsonb
LANGUAGE plpgsql AS $$
DECLARE
  pr onboarding.pulse_responses%ROWTYPE;
  v_status text := coalesce(nullif(trim(coalesce(p_status, '')), ''), 'resolved');
BEGIN
  IF v_status NOT IN ('contacted', 'resolved') THEN
    RAISE EXCEPTION 'สถานะติดตามต้องเป็น contacted หรือ resolved' USING ERRCODE = 'OB400';
  END IF;
  SELECT * INTO pr FROM onboarding.pulse_responses WHERE id = p_pulse FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'ไม่พบรายการ Pulse Check' USING ERRCODE = 'OB404'; END IF;

  UPDATE onboarding.pulse_responses
     SET follow_up_status = v_status,
         follow_up_by     = p_by,
         follow_up_at     = now(),
         follow_up_note   = nullif(trim(coalesce(p_note, '')), '')
   -- ติดต่อน้องครั้งเดียว ปิดทุกครั้งที่น้องส่งสัญญาณกังวลค้างไว้
   WHERE id = p_pulse OR (new_hire_id = pr.new_hire_id AND follow_up_status = 'needed');

  RETURN jsonb_build_object(
    'id', p_pulse,
    'followUpStatus', v_status,
    'followUpAt', now(),
    'followUpNote', nullif(trim(coalesce(p_note, '')), '')
  );
END $$;

CREATE OR REPLACE FUNCTION onboarding.api_new_hires(p_status text) RETURNS jsonb
LANGUAGE sql STABLE AS $$
  SELECT coalesce(jsonb_agg(jsonb_build_object(
           'id', o.id, 'employeeId', h.manpower_employee_id, 'name', onboarding.hire_display_name(o.id), 'employmentType', o.employment_type,
           'workMode', o.work_mode, 'status', o.status, 'startDate', o.start_date, 'dayNo', o.day_no,
           'position', p.name_th, 'orgUnit', ou.name_th, 'manager', m.display_name,
           'readinessPct', o.readiness_pct,
           'tasksDone', (SELECT count(*) FROM onboarding.tasks t JOIN onboarding.onboarding_plans pl ON pl.id = t.plan_id
                          WHERE t.new_hire_id = o.id AND pl.status IN ('active', 'closed') AND t.status IN ('done', 'skipped')),
           'tasksTotal', (SELECT count(*) FROM onboarding.tasks t JOIN onboarding.onboarding_plans pl ON pl.id = t.plan_id
                           WHERE t.new_hire_id = o.id AND pl.status IN ('active', 'closed') AND t.status <> 'cancelled'),
           -- งานที่ยังขาดของ "ความพร้อมวันแรก" + เรื่องที่ HR ต้องดู ของแต่ละคน
           'day1Open', (SELECT coalesce(jsonb_agg(jsonb_build_object('title', t.title_th, 'ownerType', t.owner_type, 'team', st.code)
                                                  ORDER BY t.due_date), '[]'::jsonb)
                        FROM onboarding.tasks t JOIN onboarding.onboarding_plans pl ON pl.id = t.plan_id AND pl.status = 'active'
                        LEFT JOIN onboarding.support_teams st ON st.id = t.owner_team_id
                        WHERE t.new_hire_id = o.id AND t.blocks_day1 AND t.status IN ('pending', 'in_progress', 'blocked')),
           'docsWaiting', (SELECT count(*) FROM onboarding.new_hire_documents d
                            WHERE d.new_hire_id = o.id AND d.status IN ('submitted', 'under_review')),
           'passedAt', (SELECT max(s.changed_at) FROM onboarding.new_hire_status_history s
                         WHERE s.new_hire_id = o.id AND s.to_status = 'passed' AND o.status = 'passed'),
           -- เลขรุ่นของไฟล์นี้ หน้าเว็บใช้เตือนเมื่อฐานข้อมูลเก่า (เพิ่มเลขพร้อม DB_VERSION ใน lib/types.ts)
           'dbVersion', 22,
           'reviewPending', EXISTS (SELECT 1 FROM onboarding.probation_reviews r
                                     WHERE r.new_hire_id = o.id AND r.status = 'submitted'),
           'probationEndDate', h.probation_end_date,
           'reviewOpensOn', onboarding.review_opens_on(h.probation_end_date),
           'openIssues', (SELECT coalesce(jsonb_agg(jsonb_build_object('title', t.title_th, 'body', c.body, 'team', st.code, 'ownerType', t.owner_type,
                                                    'received', c.received_at IS NOT NULL) ORDER BY c.created_at DESC), '[]'::jsonb)
                          FROM onboarding.tasks t JOIN onboarding.onboarding_plans pl ON pl.id = t.plan_id AND pl.status = 'active'
                          LEFT JOIN onboarding.support_teams st ON st.id = t.owner_team_id
                          CROSS JOIN LATERAL (SELECT tc.body, tc.created_at, tc.received_at FROM onboarding.task_comments tc
                                               WHERE tc.task_id = t.id AND tc.is_issue AND tc.resolved_at IS NULL
                                               ORDER BY tc.created_at DESC LIMIT 1) c
                          WHERE t.new_hire_id = o.id AND t.status = 'blocked'),
           'waitingDocs', (SELECT coalesce(jsonb_agg(dt.name_th ORDER BY dt.sort_order), '[]'::jsonb)
                           FROM onboarding.new_hire_documents d JOIN onboarding.document_types dt ON dt.id = d.document_type_id
                           WHERE d.new_hire_id = o.id AND d.status IN ('submitted', 'under_review')),
           'reviewOutcome', rv.outcome,
           'issues', (SELECT count(*) FROM onboarding.tasks t JOIN onboarding.onboarding_plans pl ON pl.id = t.plan_id AND pl.status = 'active'
                       WHERE t.new_hire_id = o.id AND t.status = 'blocked'),
           'docsOk', o.docs_ok, 'docsTotal', o.docs_total,
           'overdueTasks', o.overdue_tasks, 'lastMood', o.last_mood, 'moodDropFlag', o.mood_drop_flag,
           'pulseAlert', EXISTS (SELECT 1 FROM onboarding.pulse_responses pr
                                  WHERE pr.new_hire_id = o.id AND pr.follow_up_status = 'needed'),
           'lastMoodComment', (SELECT pr.comment FROM onboarding.pulse_responses pr
                                WHERE pr.new_hire_id = o.id ORDER BY (pr.follow_up_status = 'needed') DESC, pr.responded_at DESC LIMIT 1),
           'isUrgent', h.is_urgent_plan) ORDER BY o.start_date), '[]'::jsonb)
  FROM onboarding.v_new_hire_overview o
  JOIN onboarding.new_hires h ON h.id = o.id
  LEFT JOIN onboarding.positions p ON p.id = h.position_id
  LEFT JOIN onboarding.org_units ou ON ou.id = h.org_unit_id
  LEFT JOIN onboarding.staff_users m ON m.id = h.manager_user_id
  LEFT JOIN LATERAL (SELECT r.outcome FROM onboarding.probation_reviews r
                      WHERE r.new_hire_id = o.id AND r.status IN ('submitted', 'hr_confirmed') ORDER BY r.round_no DESC LIMIT 1) rv ON true
  WHERE p_status IS NULL OR o.status = p_status;
$$;

CREATE OR REPLACE FUNCTION onboarding.api_new_hire_detail(p_hire uuid) RETURNS jsonb
LANGUAGE sql STABLE AS $$
  SELECT jsonb_build_object(
    'id', h.id, 'employeeId', h.manpower_employee_id, 'manpowerRequestNo', h.manpower_request_no,
    'name', onboarding.hire_display_name(h.id),
    'firstNameTh', h.first_name_th, 'lastNameTh', h.last_name_th, 'nickname', h.nickname,
    'nationalIdMasked', CASE WHEN h.national_id_last4 IS NOT NULL THEN 'x-xxxx-xxxxx-' || h.national_id_last4 END,
    'personalEmail', h.personal_email, 'companyEmail', h.company_email, 'phone', h.phone,
    'employmentType', h.employment_type, 'workMode', h.work_mode, 'status', h.status,
    'position', (SELECT name_th FROM onboarding.positions WHERE id = h.position_id),
    'orgUnit', (SELECT name_th FROM onboarding.org_units WHERE id = h.org_unit_id),
    'location', (SELECT name_th FROM onboarding.locations WHERE id = h.work_location_id),
    'manager', (SELECT display_name FROM onboarding.staff_users WHERE id = h.manager_user_id),
    'buddy', (SELECT display_name FROM onboarding.staff_users WHERE id = h.buddy_user_id),
    'startDate', h.start_date, 'probationEndDate', h.probation_end_date, 'isUrgent', h.is_urgent_plan,
    'readiness', (SELECT jsonb_build_object('pct', r.readiness_pct, 'done', r.done_items, 'total', r.total_items)
                  FROM onboarding.v_day1_readiness r WHERE r.new_hire_id = h.id),
    'probation', CASE WHEN h.probation_end_date IS NOT NULL THEN jsonb_build_object(
                   'opensOn', onboarding.review_opens_on(h.probation_end_date),
                   'isOpen', onboarding.app_today() >= onboarding.review_opens_on(h.probation_end_date),
                   'blockers', (SELECT coalesce(jsonb_agg(b.id), '[]'::jsonb) FROM onboarding.probation_blockers(h.id) b)) END,
    'pendingReview', (SELECT jsonb_build_object('id', r.id, 'status', r.status, 'outcome', r.outcome, 'comment', r.manager_comment,
                               'extendUntil', r.extend_until, 'extensionGoals', r.extension_goals, 'failReason', r.fail_reason,
                               'reviewer', (SELECT display_name FROM onboarding.staff_users WHERE id = r.reviewer_user_id),
                               'submittedAt', r.submitted_at,
                               'scores', (SELECT jsonb_agg(jsonb_build_object('code', c.code, 'name', c.name_th, 'score', s.score) ORDER BY c.sort_order)
                                          FROM onboarding.review_scores s JOIN onboarding.review_criteria c ON c.id = s.criterion_id
                                          WHERE s.review_id = r.id))
                      FROM onboarding.probation_reviews r WHERE r.new_hire_id = h.id AND r.status = 'submitted'),
    'latestReview', (SELECT jsonb_build_object('id', r.id, 'status', r.status, 'outcome', r.outcome, 'comment', r.manager_comment,
                               'extendUntil', r.extend_until, 'extensionGoals', r.extension_goals, 'failReason', r.fail_reason,
                               'reviewer', (SELECT display_name FROM onboarding.staff_users WHERE id = r.reviewer_user_id),
                               'submittedAt', r.submitted_at,
                               'scores', (SELECT jsonb_agg(jsonb_build_object('code', c.code, 'name', c.name_th, 'score', s.score) ORDER BY c.sort_order)
                                          FROM onboarding.review_scores s JOIN onboarding.review_criteria c ON c.id = s.criterion_id
                                          WHERE s.review_id = r.id))
                      FROM onboarding.probation_reviews r
                      WHERE r.new_hire_id = h.id AND r.status IN ('submitted', 'hr_confirmed')
                      ORDER BY r.round_no DESC LIMIT 1),
    'milestones', (SELECT jsonb_agg(jsonb_build_object('code', pm.code, 'name', pm.name_th, 'dueDate', pm.due_date,
                                                       'reachedAt', pm.reached_at) ORDER BY pm.sort_order)
                   FROM onboarding.plan_milestones pm JOIN onboarding.onboarding_plans p ON p.id = pm.plan_id
                   WHERE p.new_hire_id = h.id AND p.status = 'active'),
    'tasks', (SELECT jsonb_agg(onboarding.api_task_json(t) ORDER BY t.due_date, t.code)
              FROM onboarding.tasks t JOIN onboarding.onboarding_plans p ON p.id = t.plan_id
              WHERE t.new_hire_id = h.id AND p.status IN ('active','closed')),
    'documents', (SELECT jsonb_agg(jsonb_build_object('code', dt.code, 'name', dt.name_th, 'status', d.status,
                                                      'dueDate', d.due_date, 'rejectReason', d.reject_reason,
                                                      'submittedAt', d.submitted_at, 'fileName', f.original_name,
                                                      'mode', dt.submission_mode, 'required', dt.is_required, 'waivedReason', d.waived_reason, 'waivable', dt.applies_employment_types IS NOT NULL,
                                                      'originalReceivedAt', d.original_received_at) ORDER BY dt.sort_order)
                  FROM onboarding.new_hire_documents d JOIN onboarding.document_types dt ON dt.id = d.document_type_id
                  LEFT JOIN onboarding.document_files f ON f.new_hire_document_id = d.id AND f.is_current AND f.deleted_at IS NULL
                  WHERE d.new_hire_id = h.id AND (dt.is_required OR d.status <> 'not_submitted')),
    'vehiclePlate', h.vehicle_plate,
    'benefits', (SELECT jsonb_agg(jsonb_build_object('code', bt.code, 'name', bt.name_th, 'status', nb.status,
                                                     'eligibleDate', nb.eligible_date) ORDER BY bt.code)
                 FROM onboarding.new_hire_benefits nb JOIN onboarding.benefit_types bt ON bt.id = nb.benefit_type_id
                 WHERE nb.new_hire_id = h.id),
    'pulses', (SELECT coalesce(jsonb_agg(jsonb_build_object(
                   'id', pr.id, 'checkpointCode', pr.checkpoint_code, 'checkpointName', pc.name_th,
                   'moodScore', pr.mood_score, 'comment', pr.comment, 'respondedAt', pr.responded_at,
                   'followUpStatus', pr.follow_up_status, 'followUpNote', pr.follow_up_note,
                   'followUpBy', (SELECT display_name FROM onboarding.staff_users WHERE id = pr.follow_up_by),
                   'followUpAt', pr.follow_up_at) ORDER BY pr.responded_at DESC), '[]'::jsonb)
               FROM onboarding.pulse_responses pr
               JOIN onboarding.pulse_checkpoints pc ON pc.code = pr.checkpoint_code
               WHERE pr.new_hire_id = h.id),
    'statusHistory', (SELECT jsonb_agg(jsonb_build_object('from', s.from_status, 'to', s.to_status, 'reason', s.reason,
                                                          'source', s.source, 'at', s.changed_at) ORDER BY s.changed_at)
                      FROM onboarding.new_hire_status_history s WHERE s.new_hire_id = h.id))
  FROM onboarding.new_hires h
  WHERE h.id = p_hire AND h.deleted_at IS NULL;
$$;

-- งานของทีม (IT / GA / PAYROLL / TRAINING / SAFETY / HR)
CREATE OR REPLACE FUNCTION onboarding.api_team_tasks(p_team text, p_include_done boolean) RETURNS jsonb
LANGUAGE sql STABLE AS $$
  SELECT coalesce(jsonb_agg(onboarding.api_task_json(t)
                            || jsonb_build_object('newHireId', t.new_hire_id, 'newHire', onboarding.hire_display_name(t.new_hire_id),
                                                  'startDate', h.start_date)
                            ORDER BY t.due_date), '[]'::jsonb)
  FROM onboarding.tasks t
  JOIN onboarding.support_teams st ON st.id = t.owner_team_id AND st.code = p_team
  JOIN onboarding.onboarding_plans p ON p.id = t.plan_id AND p.status = 'active'
  JOIN onboarding.new_hires h ON h.id = t.new_hire_id
  WHERE p_include_done OR t.status IN ('pending','in_progress','blocked');
$$;

-- งานของฉัน (หัวหน้า / Buddy / คนในทีม)
CREATE OR REPLACE FUNCTION onboarding.api_my_tasks(p_user uuid) RETURNS jsonb
LANGUAGE sql STABLE AS $$
  SELECT coalesce(jsonb_agg(onboarding.api_task_json(t)
                            || jsonb_build_object('newHireId', t.new_hire_id, 'newHire', onboarding.hire_display_name(t.new_hire_id))
                            ORDER BY t.due_date), '[]'::jsonb)
  FROM onboarding.tasks t
  JOIN onboarding.onboarding_plans p ON p.id = t.plan_id AND p.status = 'active'
  WHERE t.status <> 'cancelled'   -- รวมงานที่เสร็จแล้ว หน้าเว็บคัดกรองเอง
    AND (coalesce(onboarding.task_owner_user(t), t.assignee_user_id) = p_user
         OR (t.owner_type IN ('new_hire', 'hr') AND onboarding.is_hr(p_user))   -- HR ตรวจรับงานของน้องใหม่
         OR (t.assignee_user_id IS NULL AND t.owner_team_id IN (SELECT team_id FROM onboarding.support_team_members WHERE user_id = p_user)));
$$;

CREATE OR REPLACE FUNCTION onboarding.api_dashboard() RETURNS jsonb
LANGUAGE sql STABLE AS $$
  SELECT jsonb_build_object(
    'today', onboarding.app_today(),
    -- แต่ละฝ่ายรับเรื่องแล้วหรือยัง (ยังไม่รับทราบ: นับเฉพาะงานที่ลงมือทำได้แล้ว)
    'owners', (SELECT coalesce(jsonb_agg(to_jsonb(o) ORDER BY o.sort, o.code), '[]'::jsonb) FROM (
                 SELECT CASE WHEN t.owner_type = 'team' THEN st.code ELSE upper(t.owner_type) END AS code,
                        min(CASE t.owner_type WHEN 'team' THEN 1 WHEN 'manager' THEN 2 ELSE 3 END) AS sort,
                        count(*) FILTER (WHERE x.is_open AND t.acknowledged_at IS NULL AND onboarding.task_lock_reason(t) IS NULL) AS "waitingAck",
                        count(*) FILTER (WHERE t.status = 'in_progress') AS working,
                        count(*) FILTER (WHERE x.is_open AND (t.status = 'blocked' OR t.due_date < onboarding.app_today())) AS problem,
                        count(*) FILTER (WHERE x.is_open AND t.due_date < onboarding.app_today()) AS overdue,
                        count(*) FILTER (WHERE t.status IN ('done', 'skipped')) AS done
                 FROM onboarding.tasks t
                 JOIN onboarding.onboarding_plans p ON p.id = t.plan_id AND p.status = 'active'
                 LEFT JOIN onboarding.support_teams st ON st.id = t.owner_team_id
                 CROSS JOIN LATERAL (SELECT t.status IN ('pending', 'in_progress', 'blocked') AS is_open) x
                 WHERE t.owner_type IN ('team', 'manager', 'buddy') AND t.status <> 'cancelled'
                 GROUP BY 1) o),
    'byStatus', (SELECT jsonb_object_agg(status, n) FROM (SELECT status, count(*) n FROM onboarding.new_hires
                                                          WHERE deleted_at IS NULL GROUP BY status) s),
    'startingIn14Days', (SELECT coalesce(jsonb_agg(jsonb_build_object('id', h.id, 'name', onboarding.hire_display_name(h.id),
                                         'startDate', h.start_date, 'readinessPct', r.readiness_pct) ORDER BY h.start_date), '[]'::jsonb)
                         FROM onboarding.new_hires h JOIN onboarding.v_day1_readiness r ON r.new_hire_id = h.id
                         WHERE h.status IN ('pending_confirmation','preboarding') AND h.start_date BETWEEN onboarding.app_today() AND onboarding.app_today() + 14),
    'notReadyForDay1', (SELECT count(*) FROM onboarding.new_hires h JOIN onboarding.v_day1_readiness r ON r.new_hire_id = h.id
                        WHERE h.status = 'preboarding' AND h.start_date <= onboarding.app_today() + 3 AND r.readiness_pct < 100),
    'overdueByTeam', (SELECT coalesce(jsonb_object_agg(coalesce(st.code, o.owner_type), o.n), '{}'::jsonb)
                      FROM (SELECT owner_team_id, owner_type, count(*) n FROM onboarding.v_overdue_tasks v
                             JOIN onboarding.onboarding_plans p ON p.id = v.plan_id AND p.status = 'active'
                            GROUP BY owner_team_id, owner_type) o
                      LEFT JOIN onboarding.support_teams st ON st.id = o.owner_team_id),
    'moodAlerts', (SELECT count(*) FROM onboarding.v_new_hire_overview WHERE mood_drop_flag),
    'probationDueIn14Days', (SELECT count(*) FROM onboarding.new_hires WHERE status IN ('onboarding','probation_extended')
                             AND probation_end_date BETWEEN onboarding.app_today() AND onboarding.app_today() + 14),
    'integrationFailures', (SELECT count(*) FROM onboarding.integration_inbox WHERE status = 'failed')
                         + (SELECT count(*) FROM onboarding.integration_outbox WHERE status = 'dead'));
$$;

-- หน้าแรกของพอร์ทัลน้องใหม่ (ไม่มีข้อมูลอ่อนไหว)
-- ความเคลื่อนไหวล่าสุดที่น้องใหม่เห็นในพอร์ทัล (อ่านจากข้อมูลจริง ไม่ต้องเก็บเพิ่ม)
-- ไม่แสดงผลประเมินที่ยังไม่ยืนยัน, Check-in ของหัวหน้า และเรื่องภายในของบริษัท
CREATE OR REPLACE FUNCTION onboarding.api_portal_activity(p_hire uuid) RETURNS jsonb
LANGUAGE sql STABLE AS $$
  WITH docs AS (
    SELECT d.*, dt.name_th, dt.code FROM onboarding.new_hire_documents d
      JOIN onboarding.document_types dt ON dt.id = d.document_type_id WHERE d.new_hire_id = p_hire
  ), ev (id, kind, title, detail, at) AS (
    SELECT 'sent:' || id || ':' || submitted_at, 'doc_sent', 'คุณส่ง' || name_th || 'แล้ว', NULL::text, submitted_at
      FROM docs WHERE submitted_at IS NOT NULL
    UNION ALL
    SELECT 'reviewed:' || id || ':' || reviewed_at, 'doc_' || status,
           CASE status WHEN 'approved' THEN 'HR ยืนยัน' || name_th || 'แล้ว' ELSE 'ต้องส่ง' || name_th || 'ใหม่' END,
           reject_reason, reviewed_at
      FROM docs WHERE status IN ('approved', 'rejected') AND reviewed_at IS NOT NULL
    UNION ALL
    SELECT 'task:' || t.id, 'task_done', t.title_th || ' เสร็จแล้ว', NULL, t.completed_at
      FROM onboarding.tasks t JOIN onboarding.onboarding_plans p ON p.id = t.plan_id AND p.status IN ('active', 'closed')
     WHERE t.new_hire_id = p_hire AND t.status = 'done' AND t.completed_at IS NOT NULL
       AND (t.owner_type = 'team' OR t.blocks_day1)
    UNION ALL
    SELECT 'status:' || s.id, 'status_' || s.to_status,
           CASE s.to_status WHEN 'preboarding' THEN 'HR ยืนยันรับคุณเข้าทำงานแล้ว'
                            WHEN 'onboarding' THEN 'เริ่มงานแล้ว ยินดีต้อนรับ'
                            WHEN 'probation_extended' THEN 'ขยายเวลาทดลองงาน'
                            ELSE 'ยินดีด้วย คุณผ่านทดลองงานแล้ว' END,
           CASE WHEN s.to_status = 'probation_extended' THEN s.reason END, s.changed_at
      FROM onboarding.new_hire_status_history s
     WHERE s.new_hire_id = p_hire AND s.to_status IN ('preboarding', 'onboarding', 'probation_extended', 'passed')
    UNION ALL
    SELECT 'start:' || c.id, 'start_changed', 'เปลี่ยนวันเริ่มงานเป็น ' || to_char(c.new_date, 'DD/MM/') || (extract(year FROM c.new_date)::int + 543),
           NULL, c.changed_at
      FROM onboarding.start_date_changes c WHERE c.new_hire_id = p_hire
  )
  SELECT coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'kind', x.kind, 'title', x.title, 'detail', x.detail, 'at', x.at)
                            ORDER BY x.at DESC, x.id), '[]'::jsonb)
  FROM (SELECT * FROM ev ORDER BY at DESC, id LIMIT 30) x;
$$;

CREATE OR REPLACE FUNCTION onboarding.api_portal_home(p_hire uuid) RETURNS jsonb
LANGUAGE sql STABLE AS $$
  SELECT jsonb_build_object(
    'name', onboarding.hire_display_name(h.id), 'startDate', h.start_date, 'daysToStart', h.start_date - onboarding.app_today(),
    'status', h.status, 'activity', onboarding.api_portal_activity(h.id),
    'manager', (SELECT display_name FROM onboarding.staff_users WHERE id = h.manager_user_id),
    'managerContact', (SELECT jsonb_build_object('email', email, 'phone', phone) FROM onboarding.staff_users WHERE id = h.manager_user_id),
    'buddy', (SELECT display_name FROM onboarding.staff_users WHERE id = h.buddy_user_id),
    'day1', (SELECT jsonb_build_object('arrivalTime', b.arrival_time, 'meetingPoint', b.meeting_point,
                                       'dressCode', b.dress_code, 'parking', b.parking_note, 'bring', b.bring_items)
             FROM onboarding.day1_briefings b WHERE b.new_hire_id = h.id),
    'myTasks', (SELECT jsonb_agg(jsonb_build_object('id', t.id, 'title', t.title_th, 'status', t.status, 'dueDate', t.due_date)
                                 ORDER BY t.due_date)
                FROM onboarding.tasks t JOIN onboarding.onboarding_plans p ON p.id = t.plan_id AND p.status = 'active'
                WHERE t.new_hire_id = h.id AND t.owner_type = 'new_hire'),
    'timeline', (SELECT jsonb_agg(jsonb_build_object('code', pm.code, 'name', pm.name_th, 'dueDate', pm.due_date,
                                                     'done', pm.reached_at IS NOT NULL) ORDER BY pm.sort_order)
                 FROM onboarding.plan_milestones pm JOIN onboarding.onboarding_plans p ON p.id = pm.plan_id AND p.status = 'active'
                 WHERE p.new_hire_id = h.id),
    'preparedForYou', (SELECT jsonb_agg(jsonb_build_object('title', t.title_th, 'done', t.status = 'done') ORDER BY t.due_date)
                       FROM onboarding.tasks t JOIN onboarding.onboarding_plans p ON p.id = t.plan_id AND p.status = 'active'
                       WHERE t.new_hire_id = h.id AND t.blocks_day1 AND t.status NOT IN ('cancelled', 'skipped')),
    'documents', (SELECT jsonb_agg(jsonb_build_object('code', dt.code, 'name', dt.name_th, 'status', d.status, 'dueDate', d.due_date,
                                                      'rejectReason', d.reject_reason, 'fileName', f.original_name,
                                                      'mode', dt.submission_mode, 'note', dt.description, 'originalReceivedAt', d.original_received_at) ORDER BY dt.sort_order)
                  FROM onboarding.new_hire_documents d JOIN onboarding.document_types dt ON dt.id = d.document_type_id
                  LEFT JOIN onboarding.document_files f ON f.new_hire_document_id = d.id AND f.is_current AND f.deleted_at IS NULL
                  WHERE d.new_hire_id = h.id AND dt.is_required AND dt.submission_mode <> 'onsite' AND d.status <> 'waived'),
    'onsiteDocuments', (SELECT jsonb_agg(jsonb_build_object('code', dt.code, 'name', dt.name_th, 'done', d.status = 'approved',
                                                            'dueDate', h.start_date) ORDER BY dt.sort_order)
                        FROM onboarding.new_hire_documents d JOIN onboarding.document_types dt ON dt.id = d.document_type_id
                        WHERE d.new_hire_id = h.id AND dt.is_required AND dt.submission_mode = 'onsite'),
    'parking', (SELECT jsonb_build_object('status', d.status, 'plate', h.vehicle_plate, 'rejectReason', d.reject_reason,
                         'ready', EXISTS (SELECT 1 FROM onboarding.tasks t WHERE t.new_hire_id = h.id AND t.code IN ('GA_PARKING', 'GA_PARKING_DESK')
                                                                                 AND t.title_th LIKE '%(ทะเบียน %' AND t.status = 'done'))
                FROM onboarding.new_hire_documents d JOIN onboarding.document_types dt ON dt.id = d.document_type_id
                WHERE d.new_hire_id = h.id AND dt.code = 'PARKING'),
    'benefits', (SELECT jsonb_agg(jsonb_build_object('name', bt.name_th, 'status', nb.status, 'eligibleDate', nb.eligible_date,
                                                     'note', CASE WHEN nb.eligible_date IS NULL AND nb.status = 'pending' THEN 'ใช้ได้หลังผ่านทดลองงาน' END)
                                 ORDER BY nb.eligible_date NULLS LAST)
                 FROM onboarding.new_hire_benefits nb JOIN onboarding.benefit_types bt ON bt.id = nb.benefit_type_id
                 WHERE nb.new_hire_id = h.id AND nb.status <> 'not_eligible'),
    'pulse', jsonb_build_object(
      'currentCheckpoint', (SELECT jsonb_build_object('code', pc.code, 'name', pc.name_th, 'question', pc.question_th,
                              -- ถึงรอบแล้วและยังไม่ได้เช็กอินในรอบนี้
                              'due', onboarding.app_today() >= h.start_date + pc.offset_days
                                     AND NOT EXISTS (SELECT 1 FROM onboarding.pulse_responses x
                                                      WHERE x.new_hire_id = h.id AND x.checkpoint_code = pc.code))
                            FROM onboarding.pulse_checkpoints pc
                            WHERE pc.code = onboarding.current_pulse_checkpoint(h.id)),
      'latest', (SELECT jsonb_build_object('id', pr.id, 'checkpointCode', pr.checkpoint_code, 'checkpointName', pc.name_th,
                                           'moodScore', pr.mood_score, 'comment', pr.comment, 'respondedAt', pr.responded_at,
                                           'followUpStatus', pr.follow_up_status, 'followUpNote', pr.follow_up_note)
                 FROM onboarding.pulse_responses pr
                 JOIN onboarding.pulse_checkpoints pc ON pc.code = pr.checkpoint_code
                 WHERE pr.new_hire_id = h.id
                 ORDER BY pr.responded_at DESC LIMIT 1),
      'history', (SELECT coalesce(jsonb_agg(jsonb_build_object(
                    'id', pr.id, 'checkpointCode', pr.checkpoint_code, 'checkpointName', pc.name_th,
                    'moodScore', pr.mood_score, 'comment', pr.comment, 'respondedAt', pr.responded_at,
                    'followUpStatus', pr.follow_up_status) ORDER BY pr.responded_at DESC), '[]'::jsonb)
                  FROM onboarding.pulse_responses pr
                  JOIN onboarding.pulse_checkpoints pc ON pc.code = pr.checkpoint_code
                  WHERE pr.new_hire_id = h.id)
    ))
  FROM onboarding.new_hires h
  WHERE h.id = p_hire AND h.deleted_at IS NULL;
$$;

-- แจ้งเตือนของผู้ใช้คนหนึ่ง (HR เห็นของทุกฝ่าย, คนอื่นเห็นเฉพาะของตัวเอง/ทีมตัวเอง)
--   mine = ส่งถึงฉันหรือทีมฉัน, open = เรื่องนั้นยังไม่เสร็จ, ref = เรื่องเดียวกันใช้ค่าเดียวกัน (ไว้นับไม่ซ้ำ)
CREATE OR REPLACE FUNCTION onboarding.api_notifications(p_limit int, p_user uuid) RETURNS jsonb
LANGUAGE sql STABLE AS $$
  WITH base AS (
    SELECT n.*,
           (n.recipient_user_id = p_user
            OR n.recipient_team_id IN (SELECT team_id FROM onboarding.support_team_members WHERE user_id = p_user)) IS TRUE AS mine,
           CASE WHEN n.template_code = 'DOC_SUBMITTED' THEN split_part(n.dedupe_key, ':', 2)::uuid END AS doc_id,
           CASE WHEN n.template_code = 'REVIEW_SUBMITTED' THEN split_part(n.dedupe_key, ':', 2)::uuid END AS review_id,
           CASE WHEN n.template_code = 'PULSE_ALERT' THEN split_part(n.dedupe_key, ':', 2)::uuid END AS pulse_id,
           CASE WHEN n.dedupe_key LIKE 'started:%' OR n.dedupe_key LIKE 'probation:%'
                THEN split_part(n.dedupe_key, ':', 2)::uuid END AS hire_id
    FROM onboarding.notifications n
    WHERE n.recipient_new_hire_id IS NULL
  ), rows AS (
    SELECT b.*, su.display_name AS to_user, st.code AS to_team, dt.code AS doc_code, dt.name_th AS doc_name,
           coalesce(t.new_hire_id, d.new_hire_id, rv.new_hire_id, pr.new_hire_id, b.hire_id) AS ref_hire,
           CASE WHEN b.template_code = 'ISSUE_RESOLVED' THEN false  -- แจ้งให้ทราบ ไม่ต้องทำต่อ
                WHEN t.id IS NOT NULL THEN t.status IN ('pending', 'in_progress', 'blocked')
                                           AND (b.template_code <> 'TASK_ISSUE' OR t.status = 'blocked')
                                           -- หัวหน้าส่งผลแล้ว ลูกบอลอยู่ที่ HR
                                           AND NOT (t.code LIKE 'MGR_PROBATION_REVIEW%' AND EXISTS (
                                                 SELECT 1 FROM onboarding.probation_reviews x
                                                  WHERE x.new_hire_id = t.new_hire_id AND x.status = 'submitted'))
                WHEN rv.id IS NOT NULL THEN rv.status = 'submitted'
                WHEN pr.id IS NOT NULL THEN pr.follow_up_status = 'needed'
                WHEN d.id IS NOT NULL THEN d.status IN ('submitted', 'under_review')
                                           AND split_part(b.dedupe_key, ':', 3) = f.version_no::text
                WHEN b.template_code = 'PROBATION_REMINDER' THEN h.status IN ('onboarding', 'probation_extended')
                     AND NOT EXISTS (SELECT 1 FROM onboarding.probation_reviews x WHERE x.new_hire_id = h.id AND x.status = 'submitted')
                ELSE false END AS is_open
    FROM base b
    LEFT JOIN onboarding.staff_users su ON su.id = b.recipient_user_id
    LEFT JOIN onboarding.support_teams st ON st.id = b.recipient_team_id
    LEFT JOIN onboarding.tasks t ON t.id = b.related_task_id
    LEFT JOIN onboarding.new_hire_documents d ON d.id = b.doc_id
    LEFT JOIN onboarding.document_types dt ON dt.id = d.document_type_id
    LEFT JOIN onboarding.document_files f ON f.new_hire_document_id = d.id AND f.is_current AND f.deleted_at IS NULL
    LEFT JOIN onboarding.probation_reviews rv ON rv.id = b.review_id
    LEFT JOIN onboarding.pulse_responses pr ON pr.id = b.pulse_id
    LEFT JOIN onboarding.new_hires h ON h.id = b.hire_id
    WHERE b.mine OR onboarding.is_hr(p_user)
    -- เรื่องที่ฉันยังต้องทำขึ้นก่อนเสมอ ไม่ให้ตกจาก limit
    ORDER BY (b.mine AND (t.status IN ('pending', 'in_progress', 'blocked') OR d.status IN ('submitted', 'under_review') OR rv.status = 'submitted' OR pr.follow_up_status = 'needed')) DESC NULLS LAST,
             b.created_at DESC
    LIMIT p_limit)
  SELECT coalesce(jsonb_agg(jsonb_build_object(
           'id', id, 'template', template_code, 'channel', channel, 'status', status, 'toUser', to_user, 'toTeam', to_team,
           'payload', payload, 'createdAt', created_at, 'sentAt', sent_at, 'mine', mine, 'open', is_open,
           'newHireId', ref_hire, 'newHireName', onboarding.hire_display_name(ref_hire),
           'area', CASE WHEN review_id IS NOT NULL THEN 'review' WHEN doc_id IS NOT NULL THEN 'documents' WHEN ref_hire IS NOT NULL THEN 'tasks' END,
           'ref', coalesce(related_task_id::text, doc_id::text, review_id::text, pulse_id::text, id::text))
         ORDER BY created_at DESC), '[]'::jsonb)
  FROM rows;
$$;

CREATE OR REPLACE FUNCTION onboarding.api_notifications(p_limit int) RETURNS jsonb
LANGUAGE sql STABLE AS $$
  SELECT coalesce(jsonb_agg(x ORDER BY (x->>'createdAt') DESC), '[]'::jsonb) FROM (
    SELECT jsonb_build_object('id', n.id, 'template', n.template_code, 'channel', n.channel, 'status', n.status,
             'toUser', su.display_name, 'toTeam', st.code, 'payload', n.payload, 'createdAt', n.created_at, 'sentAt', n.sent_at) x
    FROM onboarding.notifications n
    LEFT JOIN onboarding.staff_users su ON su.id = n.recipient_user_id
    LEFT JOIN onboarding.support_teams st ON st.id = n.recipient_team_id
    ORDER BY n.created_at DESC LIMIT p_limit) q;
$$;
