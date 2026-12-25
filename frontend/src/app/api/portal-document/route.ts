import { NextRequest, NextResponse } from "next/server";

const BACKEND_API_BASE =
  process.env.NEXT_PUBLIC_API_BASE?.replace(/\/$/, "") ||
  "http://127.0.0.1:8080/api/v1";

/** ส่งไฟล์จากพอร์ทัลต่อไปที่ backend: มือถือใน Wi-Fi เรียก localhost:8080 ของคอมไม่ได้ */
export async function POST(req: NextRequest) {
  const emp = req.nextUrl.searchParams.get("emp") ?? "";
  const code = req.nextUrl.searchParams.get("code") ?? "";
  try {
    const upstream = await fetch(
      `${BACKEND_API_BASE}/portal/documents/${encodeURIComponent(code)}/file`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/octet-stream",
          "X-Demo-NewHire": emp,
          "X-File-Name": req.headers.get("x-file-name") ?? "",
        },
        body: await req.arrayBuffer(),
        cache: "no-store",
      }
    );
    const payload = await upstream.json().catch(() => null);
    return NextResponse.json(
      payload ?? {
        error:
          upstream.status === 404
            ? "Backend ยังเป็นรุ่นเก่า รัน docker compose up -d --build ก่อน"
            : `ส่งเอกสารไม่สำเร็จ (${upstream.status})`,
      },
      { status: upstream.status }
    );
  } catch {
    return NextResponse.json({ error: "เชื่อมต่อ Backend ไม่สำเร็จ" }, { status: 502 });
  }
}
