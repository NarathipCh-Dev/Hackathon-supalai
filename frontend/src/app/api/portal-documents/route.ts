import { NextRequest, NextResponse } from "next/server";

const BACKEND_API_BASE =
  process.env.NEXT_PUBLIC_API_BASE?.replace(/\/$/, "") ||
  "http://127.0.0.1:8080/api/v1";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const employeeId = String(body?.employeeId || "");
    const docCode = String(body?.docCode || "");
    if (!employeeId || !docCode) {
      return NextResponse.json(
        { error: "ต้องระบุ employeeId และ docCode" },
        { status: 400 }
      );
    }

    const upstream = await fetch(
      `${BACKEND_API_BASE}/portal/documents/${encodeURIComponent(docCode)}/submit`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Demo-NewHire": employeeId,
        },
        body: JSON.stringify({
          fileName: body.fileName || "document.jpg",
          mimeType: body.mimeType || "image/jpeg",
          sizeBytes: body.sizeBytes || 1024,
          ocrResult: body.ocrResult ?? null,
        }),
        cache: "no-store",
      }
    );

    const text = await upstream.text();
    const payload = text ? JSON.parse(text) : null;
    return NextResponse.json(payload, { status: upstream.status });
  } catch (err) {
    return NextResponse.json(
      { error: (err as Error).message || "ส่งเอกสารไม่สำเร็จ" },
      { status: 502 }
    );
  }
}
