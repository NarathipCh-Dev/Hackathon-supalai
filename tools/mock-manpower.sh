#!/usr/bin/env bash
# จำลอง c2c_backend_manpower ส่งพนักงานใหม่เข้า Onboarding
# ใช้:  ./tools/mock-manpower.sh            ส่งทุกไฟล์ใน tools/samples
#       ./tools/mock-manpower.sh palm-office-permanent
# ต้องมี: curl, jq  และตั้งค่า MANPOWER_API_KEY ให้ตรงกับฝั่ง API (อ่านจาก .env อัตโนมัติ)
set -euo pipefail
cd "$(dirname "$0")/.."
[ -f .env ] && set -a && . ./.env && set +a
API_URL="${API_URL:-http://localhost:8080}"
: "${MANPOWER_API_KEY:?ตั้งค่า MANPOWER_API_KEY ใน .env ก่อน}"

# {{TODAY}} = วันนี้, {{START+16}} = อีก 16 วัน (ให้ demo ใช้ได้ทุกวัน)
fill() {
  local json; json=$(sed "s/{{TODAY}}/$(date +%F)/g" "$1")
  while [[ $json =~ \{\{START\+([0-9]+)\}\} ]]; do
    local n=${BASH_REMATCH[1]} d
    d=$(date -d "+$n days" +%F 2>/dev/null || date -v+"$n"d +%F)
    json=${json//"{{START+$n}}"/$d}
  done
  printf '%s' "$json"
}

names=("$@"); [ ${#names[@]} -eq 0 ] && names=($(ls tools/samples | sed 's/\.json$//'))
for n in "${names[@]}"; do
  printf '→ %-28s ' "$n"
  fill "tools/samples/$n.json" | curl -sS -X POST "$API_URL/api/v1/integrations/manpower/new-hires" \
    -H "Content-Type: application/json" -H "X-Api-Key: $MANPOWER_API_KEY" \
    -H "Idempotency-Key: $n-$(date +%F)" --data-binary @- -w ' [HTTP %{http_code}]\n'
done
