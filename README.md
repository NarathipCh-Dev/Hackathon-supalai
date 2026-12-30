# Hackathon-supalai — C2C Onboarding

ระบบ Onboarding ตามพนักงานใหม่ 1 คน ตั้งแต่วันที่ "ผ่าน" ถึงวันที่ "ผ่านโปร" (119 วัน)
เมื่อ Manpower ส่งพนักงานใหม่มา ระบบจะสร้างแผนให้เองและแจกงานให้ทุกฝ่าย (HR, IT, ธุรการ, Payroll, ฝึกอบรม, จป., หัวหน้า, Buddy) ตามวันที่ จากนั้นเตือนงานใกล้ครบกำหนด ยกระดับงานที่ค้าง และส่งผลประเมินทดลองงานกลับไปที่ Manpower

> โจทย์: C2C TechX HR Tech Hackathon (Supalai × SUT CPE) เส้นทาง **Onboarding**

## Tech stack

ใช้ stack เดียวกับระบบ C2C เดิม ([ภาพสถาปัตยกรรม](docs/c2c-hr-architecture.png)) เพื่อให้นำไปต่อกับระบบจริงได้

| ส่วน | เทคโนโลยี | หมายเหตุ |
|---|---|---|
| Frontend | Next.js 16, React 19, TypeScript, MUI 7 | `frontend/` (Supalai Prestige UI · แดชบอร์ดหลังบ้าน + พอร์ทัลมือถือ `/portal`) |
| Backend | .NET 10 (ASP.NET Core Minimal API) | `backend/c2c_backend_onboarding` |
| Database | PostgreSQL 16 — **Onboarding DB แยกของตัวเอง** | `db/` · ไม่แก้ schema ของ `spl_c2c_core_business` |
| Data access | Npgsql เรียกฟังก์ชัน PL/pgSQL | logic อยู่ใน `db/03_functions.sql` เพิ่ม EF Core สำหรับหน้า CRUD ทีหลังได้ |
| Login | SSO (Authentik) สำหรับพนักงาน · OTP สำหรับน้องใหม่ก่อนวันเริ่มงาน | ตอนนี้ใช้ **โหมด Demo** (สลับ role ด้วย header) |
| เชื่อม Manpower | REST + API key (แบบเดียวกับ Recruitment → Manpower) | inbox / outbox + Idempotency-Key |
| AI (ภายหลัง) | Azure OpenAI · Mistral OCR | ถาม-ตอบสวัสดิการ, อ่านเอกสาร |
| รัน | Docker Compose | `db` + `api` |

## สถาปัตยกรรม

ใช้แบบเดียวกับระบบ Recruitment ในภาพ: แยก frontend ฝั่งผู้ใช้กับฝั่งหลังบ้าน ใช้ backend เดียว และ backend นี้เป็นตัวเดียวที่คุยกับ Manpower

```
น้องใหม่ (มือถือ)            HR · หัวหน้า · ฝ่ายต่างๆ          SSO (Authentik)
      │                              │                           │ login พนักงาน
c2c_frontend_onboarding    c2c_frontend_onboarding_management ◄──┘
 (พอร์ทัลน้องใหม่, Next.js)    (เว็บหลังบ้าน, Next.js)
      └──────────────┬───────────────┘
           c2c_backend_onboarding (.NET 10)  ◄── รับคนเข้า (API key) ── c2c_backend_manpower
                     │                        ── ผลทดลองงาน (outbox) ─►
              Onboarding DB (PostgreSQL)            (spl_c2c_core_business: อ่านอย่างเดียว ห้ามแก้ schema)
```

ช่วง hackathon ทุกส่วนอยู่ใน repo นี้ repo เดียว โดยตั้งชื่อโฟลเดอร์ให้ตรงกับชื่อ repo ในภาพ จะแยกเป็นหลาย repo ทีหลังได้

```
backend/c2c_backend_onboarding/   API .NET 10
db/01_schema.sql                  ตาราง 59 + view 3 (schema "onboarding")
db/02_seed.sql                    ข้อมูลตั้งต้น: ทีม 6, เอกสาร 8 (เพิ่มใน 03 อีก 4), สวัสดิการ 5, template 119 วัน (21 งาน)
db/03_functions.sql               business logic (สร้างแผน, งาน, เลื่อนวัน, ประเมินโปร, งานรายวัน)
db/04_demo_data.sql               คน/สถานที่ตัวอย่างสำหรับ demo (ลบออกก่อนใช้จริง)
tools/mock-manpower.sh            จำลอง Manpower ส่งพนักงานใหม่
tools/demo-flow.sh                เล่น flow ตัวอย่างครบเส้น (ใช้ซ้อม demo)
tools/test-db.sh                  ทดสอบ logic ในฐานข้อมูล 114 ข้อ
tools/samples/*.json              ข้อมูลตัวอย่าง 3 แบบ: ประจำ/ออฟฟิศ, สัญญาจ้าง/ไซต์, ฝึกงาน
frontend/                         เว็บแอป Next.js 16 (ดูคู่มือการใช้งานเมนูทั้งหมดใน frontend/README.md)
docs/                             ภาพสถาปัตยกรรม
```

## เริ่มใช้งาน

ต้องมี Docker และ (ถ้าจะรันสคริปต์ใน `tools/`) `curl`, `jq`, `psql`

```bash
cp .env.example .env          # แล้วเปลี่ยนทุกค่า change-me  (สร้างค่าสุ่ม: openssl rand -hex 24)
docker compose up -d --build
curl http://localhost:8080/health

# เปิดหน้าเว็บ Frontend (http://localhost:3000 และพอร์ทัลมือถือ http://localhost:3000/portal)
cd frontend && npm install && npm run dev
```

> ดูคู่มือการใช้งานหน้าเว็บและอธิบายเมนูทั้งหมดได้ที่ [frontend/README.md](frontend/README.md)

หรือทดสอบ API ผ่านสคริปต์: `./tools/demo-flow.sh` (ส่งพนักงาน 3 คน → ยืนยัน → IT ทำงาน → ความพร้อมวันแรก → แดชบอร์ด)

ล้างข้อมูลแล้วเริ่มใหม่: `docker compose down -v && docker compose up -d --build`
(สคริปต์ใน `db/` รันเฉพาะตอน volume ยังว่าง)

หลัง `git pull` ให้รัน `docker compose up -d --build` อีกครั้ง บริการ `db-functions` จะอัปเดตฟังก์ชันในฐานข้อมูลให้เองโดยไม่ลบข้อมูล ถ้าจะรันเอง:
`docker compose exec -T db psql -U onboarding -d onboarding -v ON_ERROR_STOP=1 < db/03_functions.sql`

รัน backend นอก Docker:

```bash
cd backend/c2c_backend_onboarding
export ConnectionStrings__Onboarding="Host=localhost;Port=5432;Database=onboarding;Username=onboarding;Password=..."
export Onboarding__EncryptionKey=... Onboarding__ManpowerApiKey=...
dotnet run
```

ทดสอบ logic ในฐานข้อมูล: `PGPASSWORD=<POSTGRES_PASSWORD> ./tools/test-db.sh`

## บัญชีสำหรับ demo (Auth:Mode = Demo)

ส่ง header `X-Demo-User: <อีเมล>` แทนการ login ส่วนพอร์ทัลน้องใหม่ใช้ `X-Demo-NewHire: <employeeId>` เช่น `EMP-DEMO-0001`

| อีเมล | บทบาท |
|---|---|
| hr@demo.local | HR + ผู้ดูแลระบบ |
| manager.it@demo.local / manager.site@demo.local / manager.mkt@demo.local | หัวหน้างาน |
| buddy@demo.local | Buddy |
| it@demo.local, it.lead@demo.local (หัวหน้า IT) | ทีม IT |
| ga@demo.local · payroll@demo.local · training@demo.local · safety@demo.local | ธุรการ · Payroll · ฝึกอบรม · จป. |

> โหมด Demo ใช้เฉพาะตอนนำเสนอ ระบบจริงต้องตั้ง `AUTH_MODE=Sso` และต่อ OIDC ของ Authentik (ดู TODO)

## API (`/api/v1`)

| Method | Path | ใคร | ทำอะไร |
|---|---|---|---|
| POST | `/integrations/manpower/new-hires` | Manpower (X-Api-Key + Idempotency-Key) | ส่งพนักงานใหม่ / แก้ข้อมูล |
| POST | `/integrations/manpower/new-hires/{employeeId}/start-date` | Manpower | เลื่อนวันเริ่มงาน |
| POST | `/integrations/manpower/new-hires/{employeeId}/cancel` | Manpower | ยกเลิก / ไม่มาเริ่มงาน |
| GET | `/new-hires?status=` | HR | รายชื่อ + % พร้อมวันแรก + งานค้าง + ธงความรู้สึก |
| GET | `/new-hires/{id}` | HR, หัวหน้า, ฝ่ายต่างๆ | รายละเอียด แผน งาน เอกสาร สวัสดิการ |
| POST | `/new-hires/{id}/confirm` | HR | ยืนยัน (แก้วันเริ่ม/หัวหน้า/Buddy ได้) → สร้างแผน |
| POST | `/new-hires/{id}/reject` · `/withdraw` · `/start-date` | HR | ปฏิเสธ · ถอนตัว · เลื่อนวัน (งานเลื่อนตามอัตโนมัติ) |
| POST | `/new-hires/{id}/national-id/reveal` | HR | ดูเลขบัตรเต็ม (บันทึก audit) |
| POST | `/new-hires/{id}/probation-reviews` | หัวหน้า | ส่งผลประเมิน pass / extend / fail + คะแนน 6 ด้าน |
| POST | `/probation-reviews/{id}/confirm` | HR | ยืนยันผล → เปลี่ยนสถานะ + ส่งกลับ Manpower |
| POST | `/portal/pulse` · `/pulse-responses/{id}/follow-up` | น้องใหม่ / HR | ส่ง Pulse Check ความรู้สึก (1–3) + ธงเตือน & บันทึกการดูแล |
| GET | `/teams/{code}/tasks` · `/me/tasks` · `/me` | ฝ่ายต่างๆ / ทุกคน | งานของทีม · งานของฉัน |
| POST | `/tasks/{id}/acknowledge` | ผู้รับงาน | รับทราบงาน (ต้องทำก่อนปิดงาน) |
| POST | `/tasks/{id}/edit` · `/new-hires/{id}/tasks` | HR | แก้แผนรายคน: แก้ชื่อ/กำหนดส่ง · เพิ่มงาน (เอางานออกใช้ `/skip`) |
| POST | `/new-hires/{id}/documents/{code}/original` | HR | รับเอกสารตัวจริง / เซ็นสัญญาตัวจริงแล้ว |
| POST | `/new-hires/{id}/documents/{code}/waive` | HR | ยกเว้นเอกสารที่น้องไม่มี (ต้องมีเหตุผล) / เลิกยกเว้น |
| POST | `/portal/parking` | น้องใหม่ | แจ้งทะเบียนรถเพื่อขอที่จอด (ไม่บังคับ) |
| POST | `/tasks/{id}/complete` · `/skip` · `/issues` | ผู้รับงาน / HR | ทำเสร็จ (แนบหลักฐาน) · ข้าม (ต้องมีเหตุผล) · แจ้งปัญหา |
| POST | `/tasks/{id}/issues/receive` · `/issues/resolve` | ผู้รับงาน | รับเรื่องปัญหา · บันทึกว่าแก้ไขแล้วพร้อมวิธีแก้ |
| POST | `/tasks/{id}/action-links` | HR, ฝ่ายต่างๆ | สร้างลิงก์ "กดทำเสร็จ" สำหรับอีเมล/Google Chat |
| GET/POST | `/action-links/{token}` · `/complete` · `/issue` | ไม่ต้อง login | ดู / ทำเสร็จ / แจ้งปัญหา จากลิงก์ (ใช้ครั้งเดียว มีวันหมดอายุ) |
| GET | `/portal/home` | น้องใหม่ | timeline, สิ่งที่เตรียมไว้ให้, เอกสาร, สวัสดิการใช้ได้เมื่อไร, ข้อมูลวันแรก |
| POST | `/portal/documents/{code}/file` | น้องใหม่ | ส่งเอกสาร (body = ไฟล์ JPG/PNG/PDF ไม่เกิน 10 MB) |
| GET/POST | `/new-hires/{id}/documents/{code}/file` · `/review` | HR | เปิดไฟล์ (บันทึก audit) · ผ่าน / ให้ส่งใหม่ |
| GET | `/dashboard` | HR | ภาพรวม |
| GET | `/notifications` | ทุกคน | แจ้งเตือนของตัวเอง/ทีม (HR เห็นทุกฝ่าย) |
| POST | `/admin/jobs/daily?date=` | HR_ADMIN | รันงานรายวันทันที (demo: ข้ามวันได้) |

ข้อผิดพลาดตอบเป็น `{"error": "<ข้อความภาษาไทย>", "code": "OB409"}` โดยรหัส OB400/403/404/409/422 ตรงกับ HTTP status

## กติกาที่ระบบทำให้เอง

- **แผนตามเงื่อนไข:** งานขึ้นกับประเภทการจ้าง (ประจำ/สัญญาจ้าง/รายวัน/ฝึกงาน), รูปแบบงาน (ออฟฟิศ/ไซต์/hybrid) และการมีทดลองงาน เช่น พนักงานไซต์ได้งานเบิก PPE + อบรม จป. แทนงานที่จอดรถ ส่วนนักศึกษาฝึกงานไม่มีงานประเมินโปร
- **แผนเร่งด่วน:** ถ้าเริ่มงานเร็วกว่า 14 วัน งานที่เลยกำหนดไปแล้วต้องเสร็จก่อนวันเริ่มงาน 2 วัน และงานที่ต้องรองานอื่นจะไม่ครบกำหนดก่อนงานที่รอ
- **วันทำการ:** กำหนดส่งที่ตกวันเสาร์-อาทิตย์หรือวันหยุด (ตาราง `holidays`) จะเลื่อนไปวันทำการ
- **ปิดงานตามหน้าที่:** งานของทีมปิดได้เฉพาะคนในทีม งานหัวหน้า/Buddy ปิดได้เฉพาะหัวหน้า/Buddy ของน้องคนนั้น (ยังไม่มี Buddy หัวหน้าทำแทน) งานของน้องใหม่ HR ตรวจรับแทน · HR ปิดงานแทนฝ่ายอื่นไม่ได้ แต่สร้างลิงก์ส่งให้ผู้รับผิดชอบ แจ้งปัญหา หรือข้ามงานพร้อมเหตุผลได้ (`can_complete_task`)
- **แจ้งปัญหา:** เจ้าของงานเป็นคนแก้ HR ติดตาม · เจ้าของงานแจ้ง = แจ้งเตือน HR, HR แจ้ง = แจ้งเตือนเจ้าของงาน · รอรับเรื่อง → กำลังแก้ไข → แก้ไขแล้ว (ต้องบอกวิธีแก้ แจ้งกลับคนแจ้งกับ HR) · ปิดงานแล้วเรื่องที่ติดปิดตาม
- **เช็กอินความรู้สึก:** ทำได้ทุกเมื่อ เก็บทุกครั้ง · ถึงรอบ (D-7, วันแรก, สัปดาห์แรก, 30/60/90 วัน) แล้วยังไม่เช็กอินจึงขึ้นป้ายเตือน
- **งานที่ล็อกไว้:** Check-in และสรุปฝึกงานทำได้หลังน้องเริ่มงาน · งานประเมินทดลองงานปิดเองเมื่อหัวหน้าส่งแบบประเมินและ HR ยืนยันผล (`task_lock_reason`)
- **กติกาประเมินทดลองงาน:** ประเมินได้ตั้งแต่ 14 วันก่อนครบ (`app_settings.probation_review_open_days`) · ให้ผ่านได้เมื่องานในแผนครบหรือ HR ข้ามพร้อมเหตุผล (`probation_blockers`) · ไม่ผ่านส่งได้ตลอดหลังเริ่มงาน · การข้ามวันตอน demo เก็บที่ `app_settings.demo_today`
- **ลำดับงาน:** ทำงานที่ต้องรอ (เช่น ส่งโน้ตบุ๊กก่อนสร้างบัญชี) ไม่ได้ · งานที่กำหนดหลักฐานต้องแนบหลักฐาน
- **เลื่อนวันเริ่มงาน:** งานที่ยังไม่เสร็จ milestone เอกสาร และสวัสดิการเลื่อนตามทั้งหมด แล้วแจ้งทุกคนที่มีงาน
- **งานรายวัน (06:00):** ถึงวันเริ่มงาน → สถานะ onboarding · เตือนงานก่อนครบกำหนด 3 วัน · เลยกำหนดแจ้งหัวหน้าฝ่าย · ค้างเกิน 2 วันแจ้ง HR · เตือนหัวหน้าก่อนครบทดลองงาน 7 วัน (เตือนซ้ำไม่ได้ เพราะมี dedupe_key)
- **ผ่านโปร = อัตรากำลังเต็มจริง:** ผล pass / extend / fail ถูกส่งกลับ Manpower ผ่าน outbox ถ้าส่งไม่ผ่านจะลองใหม่โดยเว้นช่วงนานขึ้นเรื่อยๆ

## ความปลอดภัย / PDPA

- เลขบัตรประชาชนเข้ารหัสด้วย `pgp_sym_encrypt` (กุญแจอยู่ใน env ไม่อยู่ใน DB หรือ Git) หน้าจอแสดงแค่ 4 ตัวท้าย และไม่เก็บใน inbox
- ดูเลขบัตรเต็มได้เฉพาะ HR โดยระบบบันทึก `audit_logs` ทุกครั้ง
- API key ของ Manpower และ token ของลิงก์ เก็บเฉพาะ SHA-256 hash
- ห้าม commit `.env` หรือ key/password ใดๆ ลง Git (`.gitignore` กันไว้แล้ว)

## สถานะการทดสอบ (23 ธ.ค. 2026)

- ✅ SQL ทั้ง 4 ไฟล์รันบน PostgreSQL 16 ได้ และ `tools/test-db.sh` ผ่าน 63/63
- ✅ backend คอมไพล์ผ่าน (.NET 10, warning = error) และรัน `tools/demo-flow.sh` ผ่านครบทุกขั้น รวมถึงกรณีผิดพลาด (401/403/409/422, ส่งซ้ำ, ลิงก์ปลอม)
- ⚠️ ทดสอบข้างต้นใช้ตัวแทน Npgsql ที่ส่ง SQL ผ่าน psql เพราะเครื่องที่ใช้ทดสอบโหลด NuGet ไม่ได้ ก่อนใช้จริงให้รัน `dotnet build` และ `docker compose up --build` บนเครื่องทีมอีกครั้ง
- ⚠️ ยังไม่ได้ทดสอบ `docker compose up` จริง (ตรวจแค่ว่าไฟล์ถูกต้องด้วย `docker compose config`)

## TODO

- [x] Frontend: เว็บหลังบ้าน (Reports, พนักงานใหม่, งานทุกฝ่าย, แจ้งเตือน) และพอร์ทัลมือถือ (`/portal`) + Action Links (`/action-links/[token]`)
- [ ] Login จริง: OIDC ของ Authentik (พนักงาน) + OTP ทางอีเมล (น้องใหม่ ใช้ตาราง `portal_accounts`, `otp_codes`)
- [ ] ส่งแจ้งเตือนจริง: SMTP + Google Chat webhook (`Workers/Workers.cs` → `NotificationWorker.Send`)
- [x] อัปโหลดเอกสารจากพอร์ทัล → HR ตรวจ (ไฟล์อยู่ใน volume `documents`)
- [x] Pulse Check ความรู้สึกน้องใหม่ + ธงเตือนและแจ้งเตือนถึง HR/หัวหน้า (`pulse_responses`)
- [ ] ย้ายไฟล์ไป object storage + เข้ารหัสไฟล์ + อ่านด้วย Mistral OCR
- [ ] แผนอบรมรายสัปดาห์, AI ถาม-ตอบสวัสดิการแบบต่อ LLM จริง (ตารางมีแล้ว)
- [ ] ยืนยันกับพี่เลี้ยง: จุดที่ Manpower ส่งข้อมูลมา, รูปแบบ callback, รายการเอกสาร/สวัสดิการ/ระยะทดลองงานจริง, วันหยุดบริษัท
