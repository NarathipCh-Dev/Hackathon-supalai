import { NextRequest, NextResponse } from "next/server";

const BACKEND_API_BASE =
  process.env.NEXT_PUBLIC_API_BASE?.replace(/\/$/, "") ||
  "http://127.0.0.1:8080/api/v1";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const employeeId = String(body?.employeeId || "");
    const taskId = String(body?.taskId || "");
    if (!employeeId || !taskId) {
      return NextResponse.json(
        { error: "ต้องระบุ employeeId และ taskId" },
        { status: 400 }
      );
    }

    const upstream = await fetch(
      `${BACKEND_API_BASE}/portal/tasks/${encodeURIComponent(taskId)}/complete`,
      {
        method: "POST",
        headers: {
          "X-Demo-NewHire": employeeId,
        },
        cache: "no-store",
      }
    );

    const text = await upstream.text();
    const payload = text ? JSON.parse(text) : null;
    return NextResponse.json(payload, { status: upstream.status });
  } catch (err) {
    return NextResponse.json(
      { error: (err as Error).message || "ปิดงานในพอร์ทัลไม่สำเร็จ" },
      { status: 502 }
    );
  }
}
