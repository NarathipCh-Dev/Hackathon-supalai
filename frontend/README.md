# Frontend (รอออกแบบใหม่)

แยกเป็น 2 แอปตามแบบของระบบ Recruitment ในภาพสถาปัตยกรรม:

- `c2c_frontend_onboarding_management` — เว็บหลังบ้าน (HR, หัวหน้า, IT, ธุรการ, Payroll, ฝึกอบรม, จป., Buddy) · เดสก์ท็อป · login ด้วย SSO
- `c2c_frontend_onboarding` — พอร์ทัลน้องใหม่ · มือถือ · OTP ก่อนวันเริ่มงาน และ SSO ตั้งแต่วันแรก

Stack: Next.js 16, React 19, TypeScript, MUI 7 · เรียก API ที่ `http://localhost:8080/api/v1` (ดู README หลัก)
ช่วง hackathon จะรวมเป็น Next.js แอปเดียวที่แยก route `/admin` กับ `/portal` ก็ได้
