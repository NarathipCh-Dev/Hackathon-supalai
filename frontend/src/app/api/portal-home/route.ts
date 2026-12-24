import { NextRequest, NextResponse } from "next/server";

const BACKEND_API_BASE =
  process.env.NEXT_PUBLIC_API_BASE?.replace(/\/$/, "") ||
  "http://127.0.0.1:8080/api/v1";

/**
 * Same-origin proxy for /portal/home so mobile devices scanning the LAN QR code
 * can load live database portal data cleanly without cross-origin or localhost:8080 issues.
 */
export async function GET(req: NextRequest) {
  const employeeId = req.nextUrl.searchParams.get("emp") || "EMP-DEMO-0001";

  try {
    const upstream = await fetch(`${BACKEND_API_BASE}/portal/home`, {
      method: "GET",
      headers: {
        "X-Demo-NewHire": employeeId,
      },
      cache: "no-store",
    });

    const text = await upstream.text();
    let payload: unknown = null;
    try {
      payload = text ? JSON.parse(text) : null;
    } catch {
      payload = { error: text };
    }

    return NextResponse.json(payload, { status: upstream.status });
  } catch (err) {
    return NextResponse.json(
      { error: (err as Error).message || "ไม่สามารถเชื่อมต่อระบบหลังบ้านได้" },
      { status: 502 }
    );
  }
}
