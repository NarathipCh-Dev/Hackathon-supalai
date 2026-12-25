-- =====================================================================
-- C2C Onboarding — PostgreSQL schema (Onboarding DB ของระบบใหม่)
-- เป้าหมาย: ใช้กับ .NET 10 + EF Core (snake_case) ตามระบบเดิมของ C2C
-- หลักการ
--   * ฐานข้อมูลแยกของ Onboarding; ไม่แก้ schema ของ spl_c2c_core_business
--     (เก็บแค่ id อ้างอิง + สำเนาชื่อไว้แสดงผล ซิงก์แบบอ่านอย่างเดียว)
--   * ทุกตารางหลักมี created_at / updated_at; ตารางที่แก้พร้อมกันได้มี row_version
--   * ลบแบบ soft delete (deleted_at) สำหรับข้อมูลคน/เอกสาร เพื่อ audit + PDPA
--   * ข้อมูลอ่อนไหว (เลขบัตร, เลขบัญชี) เก็บแบบเข้ารหัส (bytea) + 4 ตัวท้ายไว้แสดง
-- =====================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;   -- gen_random_uuid()
CREATE EXTENSION IF NOT EXISTS citext;     -- อีเมลไม่สนตัวพิมพ์

CREATE SCHEMA IF NOT EXISTS onboarding;
SET search_path TO onboarding, public;

-- ---------------------------------------------------------------------
-- 0. ฟังก์ชันช่วย: อัปเดต updated_at อัตโนมัติ
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION set_updated_at() RETURNS trigger AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END $$ LANGUAGE plpgsql;

-- =====================================================================
-- 1. ข้อมูลอ้างอิงองค์กร (สำเนาจาก spl_c2c_core_business แบบอ่านอย่างเดียว)
-- =====================================================================
CREATE TABLE locations (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code            text NOT NULL UNIQUE,
  name_th         text NOT NULL,
  location_type   text NOT NULL CHECK (location_type IN ('office','site')),
  address         text,
  map_url         text,
  meeting_point   text,                 -- จุดนัดเจอวันแรก
  parking_info    text,
  dress_code      text,
  requires_ppe    boolean NOT NULL DEFAULT false,
  is_active       boolean NOT NULL DEFAULT true,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE org_units (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  core_org_unit_id   text NOT NULL UNIQUE,      -- id ใน spl_c2c_core_business
  parent_id          uuid REFERENCES org_units(id),
  name_th            text NOT NULL,
  name_en            text,
  default_location_id uuid REFERENCES locations(id),
  is_active          boolean NOT NULL DEFAULT true,
  synced_at          timestamptz,
  created_at         timestamptz NOT NULL DEFAULT now(),
  updated_at         timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE positions (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  core_position_id  text NOT NULL UNIQUE,
  name_th           text NOT NULL,
  name_en           text,
  job_family        text,                       -- ใช้เลือกสเปกโน้ตบุ๊ก / แผนอบรม
  is_active         boolean NOT NULL DEFAULT true,
  synced_at         timestamptz,
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now()
);

-- วันหยุด: ใช้เลื่อนกำหนดส่งที่ตกวันหยุดไปวันทำการก่อนหน้า
CREATE TABLE holidays (
  holiday_date  date PRIMARY KEY,
  name_th       text NOT NULL
);

-- =====================================================================
-- 2. ผู้ใช้หลังบ้าน (login ด้วย SSO Authentik) + บทบาท + ทีมสนับสนุน
-- =====================================================================
CREATE TABLE staff_users (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sso_subject       text UNIQUE,                -- sub จาก Authentik (null = ยังไม่เคย login)
  email             citext NOT NULL UNIQUE,     -- ใช้ผูกกับข้อมูลพนักงานกลาง
  core_employee_id  text UNIQUE,
  display_name      text NOT NULL,
  org_unit_id       uuid REFERENCES org_units(id),
  position_id       uuid REFERENCES positions(id),
  is_active         boolean NOT NULL DEFAULT true,
  last_login_at     timestamptz,
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE roles (
  code        text PRIMARY KEY,   -- HR_ADMIN, HR, MANAGER, SUPPORT, BUDDY, VIEWER
  name_th     text NOT NULL
);

-- บทบาทผูกขอบเขตหน่วยงานได้ (หัวหน้าเห็นเฉพาะหน่วยงานใต้ตัวเอง)
CREATE TABLE user_roles (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id            uuid NOT NULL REFERENCES staff_users(id) ON DELETE CASCADE,
  role_code          text NOT NULL REFERENCES roles(code),
  scope_org_unit_id  uuid REFERENCES org_units(id),   -- null = ทั้งบริษัท
  granted_by         uuid REFERENCES staff_users(id),
  granted_at         timestamptz NOT NULL DEFAULT now(),
  revoked_at         timestamptz
);
CREATE UNIQUE INDEX ux_user_roles_active
  ON user_roles (user_id, role_code, COALESCE(scope_org_unit_id, '00000000-0000-0000-0000-000000000000'::uuid))
  WHERE revoked_at IS NULL;

-- ทีมที่รับงาน: IT, GA (ธุรการ), PAYROLL, TRAINING, SAFETY (จป.), HR
CREATE TABLE support_teams (
  id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code                 text NOT NULL UNIQUE,
  name_th              text NOT NULL,
  notify_email         citext,
  notify_chat_webhook  text,                     -- Google Chat space (เก็บค่าจริงใน secret store)
  escalation_user_id   uuid REFERENCES staff_users(id),   -- หัวหน้าฝ่าย รับแจ้งเมื่องานเลยกำหนด
  escalate_after_days  int NOT NULL DEFAULT 2 CHECK (escalate_after_days >= 0),
  is_active            boolean NOT NULL DEFAULT true,
  created_at           timestamptz NOT NULL DEFAULT now(),
  updated_at           timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE support_team_members (
  team_id   uuid NOT NULL REFERENCES support_teams(id) ON DELETE CASCADE,
  user_id   uuid NOT NULL REFERENCES staff_users(id) ON DELETE CASCADE,
  is_lead   boolean NOT NULL DEFAULT false,
  PRIMARY KEY (team_id, user_id)
);

-- =====================================================================
-- 3. พนักงานใหม่ (หัวใจของระบบ)
-- =====================================================================
CREATE TABLE new_hires (
  id                     uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  -- อ้างอิงระบบเดิม
  manpower_employee_id   text NOT NULL UNIQUE,        -- กันข้อมูลซ้ำเมื่อ Manpower ส่งซ้ำ
  manpower_request_no    text,                         -- เลขคำขออัตรากำลัง
  core_employee_id       text,
  -- ข้อมูลจาก Manpower
  title_th               text,
  first_name_th          text NOT NULL,
  last_name_th           text NOT NULL,
  first_name_en          text,
  last_name_en           text,
  nickname               text,                         -- น้องกรอกเอง
  gender                 text CHECK (gender IN ('male','female','other','unspecified')),
  birth_date             date,
  national_id_enc        bytea,                        -- เข้ารหัสฝั่งแอป
  national_id_last4      char(4),
  personal_email         citext NOT NULL,
  company_email          citext,                       -- ได้หลัง IT สร้างบัญชี
  phone                  text,
  profile_image_url      text,
  -- การจ้างและสังกัด
  employment_type        text NOT NULL CHECK (employment_type IN ('permanent','contract','daily','intern')),
  contract_end_date      date,
  position_id            uuid REFERENCES positions(id),
  org_unit_id            uuid REFERENCES org_units(id),
  work_location_id       uuid REFERENCES locations(id),
  work_mode              text NOT NULL DEFAULT 'office' CHECK (work_mode IN ('office','site','hybrid')),
  manager_user_id        uuid REFERENCES staff_users(id),
  buddy_user_id          uuid REFERENCES staff_users(id),
  hr_owner_user_id       uuid REFERENCES staff_users(id),
  -- วันที่
  hired_date             date,                          -- วันที่ HR กดรับใน Recruitment
  start_date             date NOT NULL,
  original_start_date    date NOT NULL,
  probation_days         int CHECK (probation_days IS NULL OR probation_days > 0),   -- null = ไม่มีทดลองงาน (ฝึกงาน/รายวัน)
  probation_end_date     date,
  -- สถานะ
  status                 text NOT NULL DEFAULT 'pending_confirmation' CHECK (status IN (
                           'pending_confirmation',  -- Manpower ส่งมา รอ HR ยืนยัน
                           'preboarding',           -- ยืนยันแล้ว ยังไม่ถึงวันเริ่มงาน
                           'onboarding',            -- เริ่มงานแล้ว อยู่ในทดลองงาน/ฝึกงาน
                           'probation_extended',    -- ขยายทดลองงาน
                           'passed',                -- ผ่านทดลองงาน = อัตรากำลังเต็มจริง
                           'completed',             -- จบฝึกงาน/สัญญาสั้น ตามแผน
                           'not_passed',            -- ไม่ผ่านทดลองงาน
                           'rejected',              -- HR ปฏิเสธก่อนเริ่มงาน
                           'withdrawn',             -- น้องถอนตัว / ไม่มาเริ่มงาน (no-show)
                           'resigned')),            -- ลาออกระหว่างทดลองงาน
  status_reason          text,
  is_urgent_plan         boolean NOT NULL DEFAULT false,  -- เริ่มงานเร็วกว่า lead time ของ template
  confirmed_at           timestamptz,
  confirmed_by           uuid REFERENCES staff_users(id),
  sso_linked_at          timestamptz,                     -- ย้ายจาก OTP มาใช้ SSO แล้ว
  anonymized_at          timestamptz,                     -- ลบข้อมูลส่วนบุคคลตามระยะเก็บรักษา
  created_at             timestamptz NOT NULL DEFAULT now(),
  updated_at             timestamptz NOT NULL DEFAULT now(),
  deleted_at             timestamptz,
  row_version            int NOT NULL DEFAULT 1,
  CHECK (contract_end_date IS NULL OR contract_end_date >= start_date),
  CHECK (probation_end_date IS NULL OR probation_end_date >= start_date)
);
CREATE INDEX ix_new_hires_status_start ON new_hires (status, start_date) WHERE deleted_at IS NULL;
CREATE INDEX ix_new_hires_manager ON new_hires (manager_user_id) WHERE deleted_at IS NULL;
CREATE INDEX ix_new_hires_buddy ON new_hires (buddy_user_id) WHERE deleted_at IS NULL;
CREATE INDEX ix_new_hires_org ON new_hires (org_unit_id);

-- ประวัติสถานะทุกครั้ง (ใครเปลี่ยน มาจากไหน)
CREATE TABLE new_hire_status_history (
  id            bigserial PRIMARY KEY,
  new_hire_id   uuid NOT NULL REFERENCES new_hires(id) ON DELETE CASCADE,
  from_status   text,
  to_status     text NOT NULL,
  reason        text,
  source        text NOT NULL CHECK (source IN ('manual','manpower','system')),
  changed_by    uuid REFERENCES staff_users(id),
  changed_at    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ix_status_history_hire ON new_hire_status_history (new_hire_id, changed_at);

-- ประวัติการเลื่อนวันเริ่มงาน (งานทุกชิ้นต้องเลื่อนตาม)
CREATE TABLE start_date_changes (
  id            bigserial PRIMARY KEY,
  new_hire_id   uuid NOT NULL REFERENCES new_hires(id) ON DELETE CASCADE,
  old_date      date NOT NULL,
  new_date      date NOT NULL,
  reason        text,
  source        text NOT NULL CHECK (source IN ('manual','manpower')),
  changed_by    uuid REFERENCES staff_users(id),
  tasks_shifted int NOT NULL DEFAULT 0,
  changed_at    timestamptz NOT NULL DEFAULT now(),
  CHECK (old_date <> new_date)
);

-- ข้อมูลที่ Manpower ไม่ได้ส่ง: น้องกรอกเองในพอร์ทัล
CREATE TABLE new_hire_profiles (
  new_hire_id          uuid PRIMARY KEY REFERENCES new_hires(id) ON DELETE CASCADE,
  address_line         text,
  subdistrict          text,
  district             text,
  province             text,
  postal_code          varchar(5),
  bank_name            text,
  bank_account_enc     bytea,
  bank_account_last4   char(4),
  vehicle_plate        text,          -- สำหรับที่จอดรถ
  shirt_size           text,          -- ยูนิฟอร์ม
  shoe_size            text,          -- รองเท้าเซฟตี้ (งานไซต์)
  completed_at         timestamptz,   -- กรอกครบทุกช่องที่บังคับ
  created_at           timestamptz NOT NULL DEFAULT now(),
  updated_at           timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE emergency_contacts (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  new_hire_id   uuid NOT NULL REFERENCES new_hires(id) ON DELETE CASCADE,
  full_name     text NOT NULL,
  relationship  text NOT NULL,
  phone         text NOT NULL,
  priority      smallint NOT NULL DEFAULT 1,
  created_at    timestamptz NOT NULL DEFAULT now(),
  UNIQUE (new_hire_id, priority)
);

-- ประวัติ Buddy (เปลี่ยน Buddy ได้ เช่น Buddy ลาออก/ย้ายทีม)
CREATE TABLE buddy_assignments (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  new_hire_id   uuid NOT NULL REFERENCES new_hires(id) ON DELETE CASCADE,
  buddy_user_id uuid NOT NULL REFERENCES staff_users(id),
  assigned_by   uuid REFERENCES staff_users(id),
  suggested_by_system boolean NOT NULL DEFAULT false,
  assigned_at   timestamptz NOT NULL DEFAULT now(),
  ended_at      timestamptz,
  end_reason    text
);
CREATE UNIQUE INDEX ux_buddy_one_active ON buddy_assignments (new_hire_id) WHERE ended_at IS NULL;

-- =====================================================================
-- 4. การเข้าระบบของพนักงานใหม่ (ก่อนมีบัญชีบริษัท ใช้ OTP)
-- =====================================================================
CREATE TABLE portal_accounts (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  new_hire_id      uuid NOT NULL UNIQUE REFERENCES new_hires(id) ON DELETE CASCADE,
  login_email      citext NOT NULL,
  auth_mode        text NOT NULL DEFAULT 'otp' CHECK (auth_mode IN ('otp','sso')),
  sso_subject      text UNIQUE,
  failed_attempts  int NOT NULL DEFAULT 0,
  locked_until     timestamptz,
  last_login_at    timestamptz,
  disabled_at      timestamptz,          -- ปิดเมื่อถอนตัว/ไม่ผ่าน
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE otp_codes (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  portal_account_id  uuid NOT NULL REFERENCES portal_accounts(id) ON DELETE CASCADE,
  code_hash          text NOT NULL,      -- เก็บเฉพาะ hash
  expires_at         timestamptz NOT NULL,
  attempts           int NOT NULL DEFAULT 0,
  consumed_at        timestamptz,
  request_ip         inet,
  created_at         timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ix_otp_account ON otp_codes (portal_account_id, created_at DESC);

-- ลิงก์ทำงานจากอีเมล/Google Chat (ฝ่ายสนับสนุนกด "ทำเสร็จ" โดยไม่ต้อง login)
CREATE TABLE action_links (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  token_hash   text NOT NULL UNIQUE,
  task_id      uuid NOT NULL,                       -- FK เพิ่มด้านล่าง (tasks ยังไม่สร้าง)
  user_id      uuid NOT NULL REFERENCES staff_users(id),
  action       text NOT NULL CHECK (action IN ('complete','report_issue','view')),
  expires_at   timestamptz NOT NULL,
  used_at      timestamptz,
  created_at   timestamptz NOT NULL DEFAULT now()
);

-- =====================================================================
-- 5. Template แผน + กฎตามเงื่อนไข
-- =====================================================================
CREATE TABLE plan_templates (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code               text NOT NULL,
  version            int NOT NULL DEFAULT 1,
  name_th            text NOT NULL,
  description        text,
  plan_length_days   int NOT NULL DEFAULT 119,
  min_lead_days      int NOT NULL DEFAULT 14,   -- เริ่มงานเร็วกว่านี้ = แผนเร่งด่วน
  urgent_deadline_offset int NOT NULL DEFAULT -2, -- แผนเร่งด่วน: งานก่อนเริ่มงานทั้งหมดต้องเสร็จภายใน D-2
  status             text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','published','retired')),
  published_at       timestamptz,
  created_by         uuid REFERENCES staff_users(id),
  created_at         timestamptz NOT NULL DEFAULT now(),
  updated_at         timestamptz NOT NULL DEFAULT now(),
  UNIQUE (code, version)
);

-- เลือก template ไหนให้น้องคนไหน (priority น้อย = ตรวจก่อน; ช่อง null = ไม่จำกัด)
CREATE TABLE template_selection_rules (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  plan_template_id    uuid NOT NULL REFERENCES plan_templates(id) ON DELETE CASCADE,
  priority            int NOT NULL DEFAULT 100,
  employment_types    text[],
  work_modes          text[],
  org_unit_ids        uuid[],
  position_ids        uuid[],
  is_active           boolean NOT NULL DEFAULT true
);

CREATE TABLE template_milestones (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  plan_template_id   uuid NOT NULL REFERENCES plan_templates(id) ON DELETE CASCADE,
  code               text NOT NULL,       -- D-14, D-7, DAY1, MONTH1, DAY119
  name_th            text NOT NULL,
  offset_days        int NOT NULL,        -- เทียบกับวันเริ่มงาน (ติดลบ = ก่อนเริ่ม)
  sort_order         int NOT NULL,
  UNIQUE (plan_template_id, code)
);

CREATE TABLE task_templates (
  id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  plan_template_id      uuid NOT NULL REFERENCES plan_templates(id) ON DELETE CASCADE,
  milestone_id          uuid REFERENCES template_milestones(id),
  code                  text NOT NULL,
  title_th              text NOT NULL,
  description           text,
  owner_type            text NOT NULL CHECK (owner_type IN ('team','manager','buddy','new_hire','hr','system')),
  owner_team_id         uuid REFERENCES support_teams(id),
  offset_anchor         text NOT NULL DEFAULT 'start_date' CHECK (offset_anchor IN ('start_date','probation_end','confirmed_at')),
  offset_days           int NOT NULL,
  blocks_day1           boolean NOT NULL DEFAULT false,  -- นับใน % ความพร้อมวันแรก
  is_mandatory          boolean NOT NULL DEFAULT true,
  evidence_type         text NOT NULL DEFAULT 'none' CHECK (evidence_type IN ('none','text','serial','file','score')),
  -- เงื่อนไข (null = ใช้กับทุกคน)
  applies_employment_types text[],
  applies_work_modes       text[],
  applies_position_ids     uuid[],
  requires_probation       boolean,            -- true = เฉพาะคนที่มีทดลองงาน
  depends_on_code       text,                  -- ทำได้หลังงานนี้เสร็จ (เช่น ตรวจ PPE หลังเบิก PPE)
  sort_order            int NOT NULL DEFAULT 0,
  is_active             boolean NOT NULL DEFAULT true,
  UNIQUE (plan_template_id, code),
  CHECK (owner_type <> 'team' OR owner_team_id IS NOT NULL)
);

CREATE TABLE task_template_checklist_items (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  task_template_id  uuid NOT NULL REFERENCES task_templates(id) ON DELETE CASCADE,
  label             text NOT NULL,
  sort_order        int NOT NULL DEFAULT 0
);

-- =====================================================================
-- 6. แผนจริงของน้องแต่ละคน + งาน
-- =====================================================================
CREATE TABLE onboarding_plans (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  new_hire_id        uuid NOT NULL REFERENCES new_hires(id) ON DELETE CASCADE,
  plan_template_id   uuid NOT NULL REFERENCES plan_templates(id),
  status             text NOT NULL DEFAULT 'active' CHECK (status IN ('active','superseded','closed','cancelled')),
  is_urgent          boolean NOT NULL DEFAULT false,
  generated_at       timestamptz NOT NULL DEFAULT now(),
  generated_by       uuid REFERENCES staff_users(id),
  closed_at          timestamptz,
  close_reason       text
);
-- น้อง 1 คนมีแผนที่ใช้งานได้แผนเดียว (สร้างใหม่เมื่อเปลี่ยนประเภทการจ้าง/ตำแหน่ง)
CREATE UNIQUE INDEX ux_plan_one_active ON onboarding_plans (new_hire_id) WHERE status = 'active';

CREATE TABLE plan_milestones (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  plan_id       uuid NOT NULL REFERENCES onboarding_plans(id) ON DELETE CASCADE,
  code          text NOT NULL,
  name_th       text NOT NULL,
  due_date      date NOT NULL,
  reached_at    timestamptz,
  sort_order    int NOT NULL,
  UNIQUE (plan_id, code)
);

CREATE TABLE tasks (
  id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  plan_id              uuid NOT NULL REFERENCES onboarding_plans(id) ON DELETE CASCADE,
  new_hire_id          uuid NOT NULL REFERENCES new_hires(id) ON DELETE CASCADE,   -- เก็บซ้ำเพื่อ query เร็ว
  task_template_id     uuid REFERENCES task_templates(id),   -- null = งานที่ HR เพิ่มเอง
  milestone_id         uuid REFERENCES plan_milestones(id),
  code                 text,
  title_th             text NOT NULL,
  description          text,
  owner_type           text NOT NULL CHECK (owner_type IN ('team','manager','buddy','new_hire','hr','system')),
  owner_team_id        uuid REFERENCES support_teams(id),
  assignee_user_id     uuid REFERENCES staff_users(id),       -- คนที่รับงานจริง (เลือกเอง/ระบบแจก)
  due_date             date NOT NULL,
  original_due_date    date NOT NULL,
  status               text NOT NULL DEFAULT 'pending' CHECK (status IN (
                         'pending',       -- รอถึงกำหนด/ยังไม่เริ่ม
                         'in_progress',
                         'blocked',       -- รองานอื่น หรือแจ้งปัญหา
                         'done',
                         'skipped',       -- ไม่ต้องทำ (เช่น HR ยกเว้น)
                         'cancelled')),   -- แผนถูกยกเลิก
  blocks_day1          boolean NOT NULL DEFAULT false,
  is_mandatory         boolean NOT NULL DEFAULT true,
  evidence_type        text NOT NULL DEFAULT 'none' CHECK (evidence_type IN ('none','text','serial','file','score')),
  evidence             jsonb,                  -- เช่น {"serial":"PF3X..."} หรือ {"score":85}
  started_at           timestamptz,
  completed_at         timestamptz,
  completed_by         uuid REFERENCES staff_users(id),
  completed_via        text CHECK (completed_via IN ('web','action_link','portal','system')),
  skip_reason          text,
  escalation_level     smallint NOT NULL DEFAULT 0,   -- 0 ปกติ, 1 แจ้งหัวหน้าฝ่าย, 2 แจ้ง HR
  escalated_at         timestamptz,
  last_reminded_at     timestamptz,
  created_at           timestamptz NOT NULL DEFAULT now(),
  updated_at           timestamptz NOT NULL DEFAULT now(),
  row_version          int NOT NULL DEFAULT 1,
  CHECK (owner_type <> 'team' OR owner_team_id IS NOT NULL),
  CHECK (status <> 'done' OR completed_at IS NOT NULL),
  CHECK (status <> 'skipped' OR skip_reason IS NOT NULL)
);
CREATE INDEX ix_tasks_team_open ON tasks (owner_team_id, due_date) WHERE status IN ('pending','in_progress','blocked');
CREATE INDEX ix_tasks_assignee_open ON tasks (assignee_user_id, due_date) WHERE status IN ('pending','in_progress','blocked');
CREATE INDEX ix_tasks_hire ON tasks (new_hire_id, due_date);

ALTER TABLE action_links ADD CONSTRAINT fk_action_links_task FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE;

CREATE TABLE task_dependencies (
  task_id             uuid NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  depends_on_task_id  uuid NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  PRIMARY KEY (task_id, depends_on_task_id),
  CHECK (task_id <> depends_on_task_id)
);

CREATE TABLE task_checklist_items (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id     uuid NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  label       text NOT NULL,
  is_done     boolean NOT NULL DEFAULT false,
  done_by     uuid REFERENCES staff_users(id),
  done_at     timestamptz,
  sort_order  int NOT NULL DEFAULT 0
);

-- ความเห็น / "แจ้งปัญหา" ในงาน
CREATE TABLE task_comments (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id             uuid NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  author_user_id      uuid REFERENCES staff_users(id),
  author_new_hire_id  uuid REFERENCES new_hires(id),
  body                text NOT NULL,
  is_issue            boolean NOT NULL DEFAULT false,
  resolved_at         timestamptz,
  resolved_by         uuid REFERENCES staff_users(id),
  created_at          timestamptz NOT NULL DEFAULT now(),
  CHECK (num_nonnulls(author_user_id, author_new_hire_id) = 1)
);

-- ประวัติทุกการเปลี่ยนแปลงของงาน (timeline ในหน้ารายละเอียด)
CREATE TABLE task_events (
  id           bigserial PRIMARY KEY,
  task_id      uuid NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  event_type   text NOT NULL CHECK (event_type IN ('created','assigned','status_changed','rescheduled','reminded','escalated','commented','evidence_added')),
  from_value   text,
  to_value     text,
  actor_user_id uuid REFERENCES staff_users(id),
  actor_system boolean NOT NULL DEFAULT false,
  payload      jsonb,
  created_at   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ix_task_events_task ON task_events (task_id, created_at);

-- =====================================================================
-- 7. เอกสาร (8 รายการ) + ไฟล์หลายเวอร์ชัน + OCR + ลงนาม
-- =====================================================================
CREATE TABLE document_types (
  id                     uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code                   text NOT NULL UNIQUE,  -- CONTRACT, ID_CARD, HOUSE_REG, PHOTO, EDUCATION, BANK_BOOK, MEDICAL_CERT, TAX_LY01
  name_th                text NOT NULL,
  description            text,
  is_required            boolean NOT NULL DEFAULT true,
  needs_signature        boolean NOT NULL DEFAULT false,  -- สัญญาจ้าง
  applies_employment_types text[],
  due_offset_days        int NOT NULL DEFAULT -10,
  accepted_mime_types    text[] NOT NULL DEFAULT ARRAY['image/jpeg','image/png','application/pdf'],
  max_size_mb            int NOT NULL DEFAULT 10,
  ocr_enabled            boolean NOT NULL DEFAULT false,
  retention_days         int,                       -- ระยะเก็บรักษาตาม PDPA (null = ตามนโยบายกลาง)
  sort_order             int NOT NULL DEFAULT 0,
  is_active              boolean NOT NULL DEFAULT true
);

CREATE TABLE new_hire_documents (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  new_hire_id        uuid NOT NULL REFERENCES new_hires(id) ON DELETE CASCADE,
  document_type_id   uuid NOT NULL REFERENCES document_types(id),
  status             text NOT NULL DEFAULT 'not_submitted' CHECK (status IN (
                       'not_submitted','submitted','under_review','approved','rejected','waived')),
  due_date           date,
  submitted_at       timestamptz,
  reviewed_by        uuid REFERENCES staff_users(id),
  reviewed_at        timestamptz,
  reject_reason      text,             -- เช่น "ภาพไม่ชัด กรุณาถ่ายใหม่"
  waived_reason      text,
  signed_at          timestamptz,      -- สำหรับสัญญาจ้าง
  signature_ref      text,             -- เลขอ้างอิงจากระบบลงนามอิเล็กทรอนิกส์
  created_at         timestamptz NOT NULL DEFAULT now(),
  updated_at         timestamptz NOT NULL DEFAULT now(),
  UNIQUE (new_hire_id, document_type_id),
  CHECK (status <> 'rejected' OR reject_reason IS NOT NULL),
  CHECK (status <> 'waived' OR waived_reason IS NOT NULL)
);

CREATE TABLE document_files (
  id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  new_hire_document_id  uuid NOT NULL REFERENCES new_hire_documents(id) ON DELETE CASCADE,
  version_no            int NOT NULL,
  storage_key           text NOT NULL,       -- path ใน object storage (ไม่เก็บไฟล์ใน DB)
  original_name         text NOT NULL,
  mime_type             text NOT NULL,
  size_bytes            bigint NOT NULL CHECK (size_bytes > 0),
  sha256                char(64) NOT NULL,
  uploaded_by_new_hire  boolean NOT NULL DEFAULT true,
  uploaded_by_user      uuid REFERENCES staff_users(id),
  ocr_status            text NOT NULL DEFAULT 'not_applicable' CHECK (ocr_status IN ('not_applicable','queued','done','failed')),
  ocr_result            jsonb,               -- ผลจาก Mistral OCR (ช่องที่อ่านได้ + ความมั่นใจ)
  is_current            boolean NOT NULL DEFAULT true,
  uploaded_at           timestamptz NOT NULL DEFAULT now(),
  deleted_at            timestamptz,
  UNIQUE (new_hire_document_id, version_no)
);
CREATE UNIQUE INDEX ux_document_one_current ON document_files (new_hire_document_id) WHERE is_current AND deleted_at IS NULL;

-- =====================================================================
-- 8. อุปกรณ์ / สิทธิ์ระบบ / ความพร้อมวันแรก
-- =====================================================================
CREATE TABLE asset_assignments (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  new_hire_id    uuid NOT NULL REFERENCES new_hires(id) ON DELETE CASCADE,
  task_id        uuid REFERENCES tasks(id) ON DELETE SET NULL,
  asset_type     text NOT NULL CHECK (asset_type IN ('laptop','tablet','phone','badge','parking','desk','uniform','ppe','other')),
  description    text,                 -- เช่น "หมวก + รองเท้าเซฟตี้ 42 + เสื้อสะท้อนแสง L"
  asset_tag      text,
  serial_no      text,
  status         text NOT NULL DEFAULT 'requested' CHECK (status IN ('requested','prepared','handed_over','returned','lost')),
  handed_over_at timestamptz,
  handed_over_by uuid REFERENCES staff_users(id),
  returned_at    timestamptz,
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ix_assets_hire ON asset_assignments (new_hire_id);

CREATE TABLE system_access_requests (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  new_hire_id    uuid NOT NULL REFERENCES new_hires(id) ON DELETE CASCADE,
  task_id        uuid REFERENCES tasks(id) ON DELETE SET NULL,
  system_code    text NOT NULL,        -- EMAIL, SSO, ERP, GIT, POWER_BI ...
  account_name   text,
  status         text NOT NULL DEFAULT 'requested' CHECK (status IN ('requested','granted','rejected','revoked')),
  granted_at     timestamptz,
  granted_by     uuid REFERENCES staff_users(id),
  revoked_at     timestamptz,
  created_at     timestamptz NOT NULL DEFAULT now(),
  UNIQUE (new_hire_id, system_code)
);

-- ข้อมูลวันแรก (ค่าเริ่มต้นจาก locations แก้รายคนได้)
CREATE TABLE day1_briefings (
  new_hire_id     uuid PRIMARY KEY REFERENCES new_hires(id) ON DELETE CASCADE,
  arrival_time    time NOT NULL DEFAULT '08:30',
  meeting_point   text,
  dress_code      text,
  bring_items     text,
  parking_note    text,
  schedule        jsonb,               -- [{"time":"08:30","title":"พบ HR และ Buddy"}, ...]
  sent_at         timestamptz,          -- ส่ง Welcome Kit แล้ว
  updated_at      timestamptz NOT NULL DEFAULT now()
);

-- =====================================================================
-- 9. อบรม (ฝ่ายฝึกอบรม + จป.)
-- =====================================================================
CREATE TABLE training_courses (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code             text NOT NULL UNIQUE,
  title_th         text NOT NULL,
  owner_team_id    uuid REFERENCES support_teams(id),   -- TRAINING หรือ SAFETY
  duration_min     int,
  content_url      text,
  is_mandatory     boolean NOT NULL DEFAULT false,
  pass_score       int CHECK (pass_score BETWEEN 0 AND 100),  -- เช่น อบรมความปลอดภัยต้องผ่าน
  applies_work_modes text[],
  is_active        boolean NOT NULL DEFAULT true
);

CREATE TABLE learning_path_items (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  plan_template_id   uuid NOT NULL REFERENCES plan_templates(id) ON DELETE CASCADE,
  course_id          uuid NOT NULL REFERENCES training_courses(id),
  week_no            smallint NOT NULL CHECK (week_no BETWEEN 0 AND 17),   -- 0 = ก่อนเริ่มงาน
  unlock_offset_days int NOT NULL DEFAULT 0,
  sort_order         int NOT NULL DEFAULT 0,
  UNIQUE (plan_template_id, course_id)
);

CREATE TABLE training_enrollments (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  new_hire_id    uuid NOT NULL REFERENCES new_hires(id) ON DELETE CASCADE,
  course_id      uuid NOT NULL REFERENCES training_courses(id),
  unlock_date    date NOT NULL,
  due_date       date,
  status         text NOT NULL DEFAULT 'locked' CHECK (status IN ('locked','available','in_progress','completed','failed','waived')),
  progress_pct   smallint NOT NULL DEFAULT 0 CHECK (progress_pct BETWEEN 0 AND 100),
  score          int CHECK (score BETWEEN 0 AND 100),
  attempts       int NOT NULL DEFAULT 0,
  completed_at   timestamptz,
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now(),
  UNIQUE (new_hire_id, course_id)
);

-- =====================================================================
-- 10. ความรู้สึก (pulse) + ข้อความ
-- =====================================================================
CREATE TABLE pulse_checkpoints (
  code          text PRIMARY KEY,        -- D-7, DAY1, WEEK1, WEEK2, DAY30, DAY60, DAY90
  name_th       text NOT NULL,
  offset_days   int NOT NULL,
  question_th   text NOT NULL
);

CREATE TABLE pulse_responses (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  new_hire_id       uuid NOT NULL REFERENCES new_hires(id) ON DELETE CASCADE,
  checkpoint_code   text NOT NULL REFERENCES pulse_checkpoints(code),
  mood_score        smallint NOT NULL CHECK (mood_score BETWEEN 1 AND 3),   -- 1 กังวล, 2 เฉยๆ, 3 ดี
  comment           text,
  responded_at      timestamptz NOT NULL DEFAULT now(),
  follow_up_status  text NOT NULL DEFAULT 'none' CHECK (follow_up_status IN ('none','needed','contacted','resolved')),
  follow_up_by      uuid REFERENCES staff_users(id),
  follow_up_at      timestamptz,
  follow_up_note    text,
  UNIQUE (new_hire_id, checkpoint_code)
);

-- ข้อความในพอร์ทัล (Buddy/หัวหน้า/HR ทักน้อง และน้องตอบ)
CREATE TABLE portal_messages (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  new_hire_id        uuid NOT NULL REFERENCES new_hires(id) ON DELETE CASCADE,
  sender_user_id     uuid REFERENCES staff_users(id),
  from_new_hire      boolean NOT NULL DEFAULT false,
  body               text NOT NULL,
  sent_at            timestamptz NOT NULL DEFAULT now(),
  read_at            timestamptz,
  CHECK (from_new_hire OR sender_user_id IS NOT NULL)
);
CREATE INDEX ix_messages_hire ON portal_messages (new_hire_id, sent_at);

-- =====================================================================
-- 11. Check-in 30/60/90 + ประเมินทดลองงาน
-- =====================================================================
CREATE TABLE checkins (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  new_hire_id      uuid NOT NULL REFERENCES new_hires(id) ON DELETE CASCADE,
  task_id          uuid REFERENCES tasks(id) ON DELETE SET NULL,
  checkpoint       text NOT NULL,          -- BUDDY_WEEK1, DAY30, DAY60, DAY90, EXTENSION_W2 ...
  host_user_id     uuid NOT NULL REFERENCES staff_users(id),
  scheduled_date   date NOT NULL,
  held_at          timestamptz,
  notes            text,
  status           text NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled','done','missed','cancelled')),
  created_at       timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE review_criteria (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code        text NOT NULL UNIQUE,     -- GOALS, LEARNING, TEAMWORK, DISCIPLINE
  name_th     text NOT NULL,
  hint_th     text,
  weight      numeric(4,2) NOT NULL DEFAULT 1,
  sort_order  int NOT NULL DEFAULT 0,
  is_active   boolean NOT NULL DEFAULT true
);

CREATE TABLE probation_reviews (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  new_hire_id        uuid NOT NULL REFERENCES new_hires(id) ON DELETE CASCADE,
  round_no           smallint NOT NULL DEFAULT 1,      -- 2 = รอบหลังขยายทดลองงาน
  reviewer_user_id   uuid NOT NULL REFERENCES staff_users(id),
  due_date           date NOT NULL,
  reminder_sent_at   timestamptz,                       -- เตือนล่วงหน้า 7 วัน
  status             text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','submitted','hr_confirmed','returned','cancelled')),
  outcome            text CHECK (outcome IN ('pass','extend','fail')),
  extend_until       date,
  extension_goals    text,
  fail_reason        text,
  manager_comment    text,
  submitted_at       timestamptz,
  hr_user_id         uuid REFERENCES staff_users(id),
  hr_decided_at      timestamptz,
  hr_note            text,
  communicated_at    timestamptz,                       -- แจ้งผลน้องแล้ว (ไม่ผ่าน: หลัง HR นัดคุย)
  created_at         timestamptz NOT NULL DEFAULT now(),
  updated_at         timestamptz NOT NULL DEFAULT now(),
  UNIQUE (new_hire_id, round_no),
  CHECK (status = 'draft' OR outcome IS NOT NULL),
  CHECK (outcome IS DISTINCT FROM 'extend' OR (extend_until IS NOT NULL AND extension_goals IS NOT NULL)),
  CHECK (outcome IS DISTINCT FROM 'fail' OR fail_reason IS NOT NULL)
);

CREATE TABLE review_scores (
  review_id     uuid NOT NULL REFERENCES probation_reviews(id) ON DELETE CASCADE,
  criterion_id  uuid NOT NULL REFERENCES review_criteria(id),
  score         smallint NOT NULL CHECK (score BETWEEN 1 AND 5),
  comment       text,
  PRIMARY KEY (review_id, criterion_id)
);

-- =====================================================================
-- 12. สวัสดิการ (คำนวณวันที่ใช้ได้จากวันเริ่มงาน)
-- =====================================================================
CREATE TABLE benefit_types (
  id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code                  text NOT NULL UNIQUE,      -- FIRST_SALARY, SOCIAL_SECURITY, GROUP_INSURANCE, PVD, ANNUAL_LEAVE
  name_th               text NOT NULL,
  eligibility_anchor    text NOT NULL CHECK (eligibility_anchor IN ('start_date','probation_passed','fixed_payroll_cycle')),
  eligibility_offset_days int NOT NULL DEFAULT 0,
  applies_employment_types text[],
  enrolling_team_id     uuid REFERENCES support_teams(id),   -- ใครลงทะเบียนให้ (PAYROLL)
  info_th               text,
  is_active             boolean NOT NULL DEFAULT true
);

CREATE TABLE new_hire_benefits (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  new_hire_id        uuid NOT NULL REFERENCES new_hires(id) ON DELETE CASCADE,
  benefit_type_id    uuid NOT NULL REFERENCES benefit_types(id),
  eligible_date      date,                -- null = รอเงื่อนไข (เช่น รอผ่านโปร)
  status             text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','eligible','enrolled','not_eligible','declined')),
  enrolled_at        timestamptz,
  task_id            uuid REFERENCES tasks(id) ON DELETE SET NULL,
  UNIQUE (new_hire_id, benefit_type_id)
);

-- =====================================================================
-- 13. ผู้ช่วย AI ถาม-ตอบ (ถ้ามีเวลา)
-- =====================================================================
CREATE TABLE kb_documents (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title_th     text NOT NULL,
  storage_key  text NOT NULL,
  version      int NOT NULL DEFAULT 1,
  is_active    boolean NOT NULL DEFAULT true,
  uploaded_by  uuid REFERENCES staff_users(id),
  created_at   timestamptz NOT NULL DEFAULT now()
);
-- เก็บ embedding ด้วย pgvector ได้ภายหลัง: ALTER TABLE kb_chunks ADD COLUMN embedding vector(1536);
CREATE TABLE kb_chunks (
  id               bigserial PRIMARY KEY,
  kb_document_id   uuid NOT NULL REFERENCES kb_documents(id) ON DELETE CASCADE,
  chunk_no         int NOT NULL,
  content          text NOT NULL,
  section_ref      text,              -- เช่น "หมวดการลา ข้อ 3"
  UNIQUE (kb_document_id, chunk_no)
);

CREATE TABLE chat_messages (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  new_hire_id       uuid NOT NULL REFERENCES new_hires(id) ON DELETE CASCADE,
  role              text NOT NULL CHECK (role IN ('user','assistant')),
  content           text NOT NULL,
  sources           jsonb,             -- [{"kb_document_id":..., "section_ref":...}]
  escalated_to_hr   boolean NOT NULL DEFAULT false,   -- ตอบไม่ได้ ส่งให้ HR
  hr_answered_by    uuid REFERENCES staff_users(id),
  hr_answered_at    timestamptz,
  created_at        timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ix_chat_hire ON chat_messages (new_hire_id, created_at);

-- =====================================================================
-- 14. การแจ้งเตือน (อีเมล / Google Chat / พอร์ทัล)
-- =====================================================================
CREATE TABLE notification_templates (
  code         text PRIMARY KEY,        -- TASK_ASSIGNED, TASK_DUE_SOON, TASK_OVERDUE, WELCOME_KIT, PROBATION_REMINDER ...
  channel      text NOT NULL CHECK (channel IN ('email','google_chat','portal','sms')),
  subject_th   text,
  body_th      text NOT NULL,
  is_active    boolean NOT NULL DEFAULT true
);

CREATE TABLE notifications (
  id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  template_code         text REFERENCES notification_templates(code),
  channel               text NOT NULL CHECK (channel IN ('email','google_chat','portal','sms')),
  recipient_user_id     uuid REFERENCES staff_users(id),
  recipient_new_hire_id uuid REFERENCES new_hires(id) ON DELETE CASCADE,
  recipient_team_id     uuid REFERENCES support_teams(id),
  recipient_address     text,                    -- อีเมล/webhook ที่ใช้จริง ณ ตอนส่ง
  related_task_id       uuid REFERENCES tasks(id) ON DELETE SET NULL,
  payload               jsonb,
  dedupe_key            text UNIQUE,             -- กันเตือนซ้ำ เช่น "overdue:<task>:<date>"
  status                text NOT NULL DEFAULT 'queued' CHECK (status IN ('queued','sent','failed','cancelled')),
  attempts              int NOT NULL DEFAULT 0,
  scheduled_at          timestamptz NOT NULL DEFAULT now(),
  sent_at               timestamptz,
  read_at               timestamptz,             -- เฉพาะ portal
  last_error            text,
  created_at            timestamptz NOT NULL DEFAULT now(),
  CHECK (num_nonnulls(recipient_user_id, recipient_new_hire_id, recipient_team_id) >= 1)
);
CREATE INDEX ix_notifications_queue ON notifications (scheduled_at) WHERE status = 'queued';

-- =====================================================================
-- 15. เชื่อมระบบ (Manpower เข้า / ผลประเมินออก) — inbox / outbox pattern
-- =====================================================================
CREATE TABLE api_clients (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name          text NOT NULL UNIQUE,      -- c2c_backend_manpower
  key_hash      text NOT NULL,             -- เก็บ hash ของ API key เท่านั้น
  scopes        text[] NOT NULL,           -- {'new_hires:write'}
  is_active     boolean NOT NULL DEFAULT true,
  last_used_at  timestamptz,
  created_at    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE integration_inbox (
  id               bigserial PRIMARY KEY,
  source           text NOT NULL CHECK (source IN ('manpower','recruitment','core_business')),
  event_type       text NOT NULL,           -- new_hire.created / new_hire.updated / start_date.changed / new_hire.cancelled
  idempotency_key  text NOT NULL,
  external_id      text NOT NULL,           -- manpower_employee_id
  payload          jsonb NOT NULL,
  received_at      timestamptz NOT NULL DEFAULT now(),
  status           text NOT NULL DEFAULT 'received' CHECK (status IN ('received','processed','ignored','failed')),
  processed_at     timestamptz,
  new_hire_id      uuid REFERENCES new_hires(id),
  error            text,
  UNIQUE (source, idempotency_key)
);

CREATE TABLE integration_outbox (
  id               bigserial PRIMARY KEY,
  target           text NOT NULL CHECK (target IN ('manpower')),
  event_type       text NOT NULL,           -- onboarding.started / probation.passed / probation.extended / probation.failed / new_hire.withdrawn
  new_hire_id      uuid NOT NULL REFERENCES new_hires(id),
  payload          jsonb NOT NULL,
  status           text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','sent','failed','dead')),
  attempts         int NOT NULL DEFAULT 0,
  next_attempt_at  timestamptz NOT NULL DEFAULT now(),
  sent_at          timestamptz,
  response_code    int,
  last_error       text,
  created_at       timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ix_outbox_pending ON integration_outbox (next_attempt_at) WHERE status IN ('pending','failed');

-- =====================================================================
-- 16. PDPA + Audit
-- =====================================================================
CREATE TABLE consents (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  new_hire_id    uuid NOT NULL REFERENCES new_hires(id) ON DELETE CASCADE,
  consent_type   text NOT NULL,             -- PDPA_ONBOARDING, PHOTO_ON_BADGE
  policy_version text NOT NULL,
  given_at       timestamptz NOT NULL DEFAULT now(),
  withdrawn_at   timestamptz,
  ip             inet
);

CREATE TABLE audit_logs (
  id            bigserial PRIMARY KEY,
  actor_type    text NOT NULL CHECK (actor_type IN ('staff','new_hire','api_client','system')),
  actor_id      uuid,
  action        text NOT NULL,              -- VIEW_NATIONAL_ID, EXPORT_REPORT, DOWNLOAD_DOCUMENT, CHANGE_STATUS ...
  entity_type   text NOT NULL,
  entity_id     text NOT NULL,
  details       jsonb,
  ip            inet,
  user_agent    text,
  created_at    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ix_audit_entity ON audit_logs (entity_type, entity_id, created_at);

CREATE TABLE app_settings (
  key         text PRIMARY KEY,             -- reminder_days_before_due, probation_reminder_days, default_probation_days ...
  value       jsonb NOT NULL,
  updated_by  uuid REFERENCES staff_users(id),
  updated_at  timestamptz NOT NULL DEFAULT now()
);

-- =====================================================================
-- 17. trigger updated_at
-- =====================================================================
DO $$
DECLARE t text;
BEGIN
  FOR t IN SELECT table_name FROM information_schema.columns
           WHERE table_schema = 'onboarding' AND column_name = 'updated_at'
             AND table_name NOT IN (SELECT table_name FROM information_schema.views WHERE table_schema = 'onboarding')
  LOOP
    EXECUTE format('CREATE TRIGGER trg_%s_updated_at BEFORE UPDATE ON onboarding.%I FOR EACH ROW EXECUTE FUNCTION onboarding.set_updated_at()', t, t);
  END LOOP;
END $$;

-- ฟังก์ชันวันที่จำลอง (อ่านจาก app_settings.demo_today; ถ้าไม่ตั้งค่าจะใช้วันปัจจุบัน)
CREATE OR REPLACE FUNCTION onboarding.today() RETURNS date
LANGUAGE sql STABLE AS $$
  SELECT coalesce(
    NULLIF(trim((SELECT value #>> '{}' FROM onboarding.app_settings WHERE key = 'demo_today')), '')::date,
    current_date
  );
$$;

-- =====================================================================
-- 18. View สำหรับแดชบอร์ด
-- =====================================================================
-- % ความพร้อมวันแรก (เฉพาะงานที่ blocks_day1)
CREATE VIEW v_day1_readiness AS
SELECT h.id AS new_hire_id,
       h.start_date,
       count(t.id) FILTER (WHERE t.blocks_day1 AND t.status NOT IN ('cancelled','skipped')) AS total_items,
       count(t.id) FILTER (WHERE t.blocks_day1 AND t.status = 'done') AS done_items,
       CASE WHEN count(t.id) FILTER (WHERE t.blocks_day1 AND t.status NOT IN ('cancelled','skipped')) = 0 THEN 100
            ELSE round(100.0 * count(t.id) FILTER (WHERE t.blocks_day1 AND t.status = 'done')
                 / count(t.id) FILTER (WHERE t.blocks_day1 AND t.status NOT IN ('cancelled','skipped')))::int END AS readiness_pct
FROM new_hires h
LEFT JOIN onboarding_plans p ON p.new_hire_id = h.id AND p.status = 'active'
LEFT JOIN tasks t ON t.plan_id = p.id
WHERE h.deleted_at IS NULL
GROUP BY h.id, h.start_date;

-- งานเลยกำหนด (ใช้วันที่จาก onboarding.today())
CREATE VIEW v_overdue_tasks AS
SELECT t.*, (onboarding.today() - t.due_date) AS days_overdue
FROM tasks t
WHERE t.status IN ('pending','in_progress','blocked') AND t.due_date < onboarding.today();

-- ภาพรวมรายคนสำหรับหน้า HR (ใช้วันที่จาก onboarding.today())
CREATE VIEW v_new_hire_overview AS
SELECT h.id, h.nickname, h.first_name_th, h.last_name_th, h.employment_type, h.work_mode, h.status,
       h.start_date, (onboarding.today() - h.start_date) AS day_no,
       r.readiness_pct,
       (SELECT count(*) FROM new_hire_documents d WHERE d.new_hire_id = h.id AND d.status IN ('approved','waived')) AS docs_ok,
       (SELECT count(*) FROM new_hire_documents d WHERE d.new_hire_id = h.id) AS docs_total,
       (SELECT count(*) FROM v_overdue_tasks o WHERE o.new_hire_id = h.id) AS overdue_tasks,
       (SELECT mood_score FROM pulse_responses pr WHERE pr.new_hire_id = h.id ORDER BY responded_at DESC LIMIT 1) AS last_mood,
       (SELECT count(*) FROM (SELECT mood_score FROM pulse_responses pr WHERE pr.new_hire_id = h.id
                              ORDER BY responded_at DESC LIMIT 2) x WHERE x.mood_score = 1) = 2 AS mood_drop_flag
FROM new_hires h
LEFT JOIN v_day1_readiness r ON r.new_hire_id = h.id
WHERE h.deleted_at IS NULL;
