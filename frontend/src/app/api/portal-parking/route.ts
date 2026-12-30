import { NextRequest, NextResponse } from "next/server";

const BACKEND_API_BASE =
  process.env.NEXT_PUBLIC_API_BASE?.replace(/\/$/, "") ||
  "http://127.0.0.1:8080/api/v1";

/** Same-origin proxy for /portal/parking (works on desktop & LAN mobile QR) */
export async function POST(req: NextRequest) {
  const emp = req.nextUrl.searchParams.get("emp") ?? "";
  try {
    const body = await req.json();
    const upstream = await fetch(`${BACKEND_API_BASE}/portal/parking`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Demo-NewHire": emp,
      },
      body: JSON.stringify(body),
      cache: "no-store",
    });

    const text = await upstream.text();
    let payload: unknown = null;
    try {
      payload = text ? JSON.parse(text) : null;
    } catch {
      payload = { error: text || `ส่งคำขอที่จอดรถไม่สำเร็จ (${upstream.status})` };
    }

    return NextResponse.json(payload, { status: upstream.status });
  } catch {
    return NextResponse.json(
      { error: "เชื่อมต่อ Backend ไม่สำเร็จ" },
      { status: 502 }
    );
  }
}
