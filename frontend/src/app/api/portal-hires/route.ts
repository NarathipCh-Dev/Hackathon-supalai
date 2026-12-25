import { NextResponse } from "next/server";

const BACKEND_API_BASE =
  process.env.NEXT_PUBLIC_API_BASE?.replace(/\/$/, "") ||
  "http://127.0.0.1:8080/api/v1";

export async function GET() {
  try {
    const upstream = await fetch(`${BACKEND_API_BASE}/portal/hires`, {
      method: "GET",
      cache: "no-store",
    });
    const text = await upstream.text();
    const payload = text ? JSON.parse(text) : [];
    return NextResponse.json(payload, { status: upstream.status });
  } catch (err) {
    return NextResponse.json(
      { error: (err as Error).message || "ไม่สามารถโหลดรายชื่อพอร์ทัลได้" },
      { status: 502 }
    );
  }
}
