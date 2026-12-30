import { NextResponse } from "next/server";

const BACKEND_API_BASE =
  process.env.NEXT_PUBLIC_API_BASE?.replace(/\/$/, "") ||
  "http://127.0.0.1:8080/api/v1";

export const dynamic = "force-dynamic";

const FIELDS = ["id", "employeeId", "name", "status", "employmentType", "workMode", "orgUnit"] as const;

/**
 * รายชื่อพนักงานใหม่สำหรับปุ่มสลับคนในหน้า /portal (โหมด Demo เท่านั้น)
 * ส่งออกเฉพาะชื่อและฝ่าย ไม่ส่งข้อมูลที่ HR เห็นไปที่หน้าของน้องใหม่
 */
export async function GET() {
  try {
    const upstream = await fetch(`${BACKEND_API_BASE}/new-hires`, {
      headers: { "X-Demo-User": "hr@demo.local" },
      cache: "no-store",
    });
    if (!upstream.ok) return NextResponse.json([], { status: upstream.status });
    const hires = (await upstream.json()) as Array<Record<string, unknown>> | null;
    return NextResponse.json((hires ?? []).map((h) => Object.fromEntries(FIELDS.map((f) => [f, h[f] ?? null]))));
  } catch {
    return NextResponse.json([], { status: 502 });
  }
}
