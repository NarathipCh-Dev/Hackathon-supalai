#!/usr/bin/env bash
# เล่น flow ตัวอย่างครบทั้งเส้น (ใช้ซ้อม demo / ตรวจว่า API ทำงาน)
# กิต (Frontend Dev ประจำ) ตั้งแต่ Manpower ส่งมา -> HR ยืนยัน -> IT/ธุรการทำงาน -> พร้อมวันแรก
set -euo pipefail
cd "$(dirname "$0")/.."
[ -f .env ] && set -a && . ./.env && set +a
API="${API_URL:-http://localhost:8080}/api/v1"
as() { local who=$1; shift; curl -sS -H "X-Demo-User: $who" -H "Content-Type: application/json" "$@"; }
step() { printf '\n\033[1m== %s\033[0m\n' "$*"; }

step "1) Manpower ส่งพนักงานใหม่ 3 คน"
./tools/mock-manpower.sh

step "2) HR เห็นรายชื่อรอยืนยัน"
as hr@demo.local "$API/new-hires?status=pending_confirmation" | jq -r '.[] | "\(.name)  เริ่ม \(.startDate)  \(.employmentType)/\(.workMode)"'

PALM=$(as hr@demo.local "$API/new-hires" | jq -r '.[] | select(.name | startswith("กิต")) | .id')
BUDDY=$(as buddy@demo.local "$API/me" | jq -r .id)

step "3) HR ยืนยันทุกคน (กิตได้ Buddy) -> ระบบสร้างแผนให้อัตโนมัติ"
for id in $(as hr@demo.local "$API/new-hires?status=pending_confirmation" | jq -r '.[].id'); do
  body='{}'; [ "$id" = "$PALM" ] && body="{\"buddyId\":\"$BUDDY\"}"
  as hr@demo.local -X POST "$API/new-hires/$id/confirm" -d "$body" | jq -c '{status, tasks, isUrgent}'
done

step "4) ทีม IT เห็นงานของตัวเอง"
as it@demo.local "$API/teams/IT/tasks" | jq -r '.[] | "\(.dueDate)  \(.title)  [\(.newHire)]  \(if .waitingFor then "รอ: " + (.waitingFor|join(",")) else "" end)"'

ACC=$(as it@demo.local "$API/teams/IT/tasks" | jq -r ".[] | select(.newHireId==\"$PALM\" and .code==\"IT_CREATE_ACCOUNT\") | .id")
LAPTOP=$(as it@demo.local "$API/teams/IT/tasks" | jq -r ".[] | select(.newHireId==\"$PALM\" and .code==\"IT_LAPTOP\") | .id")

step "5) IT ส่งโน้ตบุ๊กก่อนสร้างบัญชี -> ระบบไม่ให้ทำ"
as it@demo.local -X POST "$API/tasks/$LAPTOP/acknowledge" | jq -c '{title, acknowledgedBy, status}'
as it@demo.local -X POST "$API/tasks/$LAPTOP/complete" -d '{"evidence":{"serial":"PF3X-0001"}}' -w ' [HTTP %{http_code}]\n'

step "6) IT รับทราบงาน แล้วสร้างบัญชี (ใส่อีเมลบริษัท)"
as it@demo.local -X POST "$API/tasks/$ACC/acknowledge" | jq -c '{title, acknowledgedBy, status}'
as it@demo.local -X POST "$API/tasks/$ACC/complete" -d '{"evidence":{"companyEmail":"kit.s@company.example"}}' | jq -c .

step "7) ส่งลิงก์ให้ IT กดทำเสร็จจากอีเมล/Google Chat โดยไม่ต้อง login"
LINK=$(as it.lead@demo.local -X POST "$API/tasks/$LAPTOP/action-links" -d '{}' | jq -r .url)
echo "ลิงก์: ${LINK%%/action-links/*}/action-links/<token>"
curl -sS "$LINK" | jq -c '{title, newHire, dueDate}'
curl -sS -X POST "$LINK/acknowledge" -H "Content-Type: application/json" \
  -d "{\"actorId\":$(curl -sS "$LINK" | jq '.people[0].id')}" | jq -c '{acknowledgedBy, status}'
curl -sS -X POST "$LINK/complete" -H "Content-Type: application/json" -d '{"evidence":{"serial":"PF3X-0001"}}' | jq -c .

step "8) ความพร้อมวันแรกของกิต"
as hr@demo.local "$API/new-hires/$PALM" | jq -c '{name, readiness, nationalIdMasked}'

step "9) พอร์ทัลของกิต (มือถือ)"
curl -sS -H "X-Demo-NewHire: EMP-DEMO-0001" "$API/portal/home" | jq -c '{name, daysToStart, buddy, preparedForYou: [.preparedForYou[] | "\(if .done then "✓" else "·" end) \(.title)"]}'

step "10) ข้ามไปอีก 10 วัน: งานค้างถูกยกระดับ คนที่ถึงวันเริ่มงานเปลี่ยนสถานะ"
as hr@demo.local -X POST "$API/admin/jobs/daily?date=$(date -d '+10 days' +%F 2>/dev/null || date -v+10d +%F)" | jq -c .

step "11) แดชบอร์ด HR"
as hr@demo.local "$API/dashboard" | jq -c .
