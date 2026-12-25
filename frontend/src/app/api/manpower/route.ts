import { NextRequest, NextResponse } from "next/server";
import fs from "node:fs";
import path from "node:path";

function readEnvValue(key: string): string | undefined {
  if (process.env[key]) return process.env[key];
  const candidates = [
    path.resolve(process.cwd(), ".env"),
    path.resolve(process.cwd(), "..", ".env"),
  ];
  for (const file of candidates) {
    if (!fs.existsSync(file)) continue;
    const raw = fs.readFileSync(file, "utf8");
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const idx = trimmed.indexOf("=");
      if (idx === -1) continue;
      const k = trimmed.slice(0, idx).trim();
      const v = trimmed.slice(idx + 1).trim();
      if (k === key) return v;
    }
  }
  return undefined;
}

function isoOffset(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

function fillPlaceholders(raw: string): string {
  const today = isoOffset(0);
  return raw
    .replaceAll("{{TODAY}}", today)
    .replace(/\{\{START\+(\d+)\}\}/g, (_, n) => isoOffset(Number(n)));
}

export async function POST(req: NextRequest) {
  const apiKey = readEnvValue("MANPOWER_API_KEY");
  const apiBase =
    process.env.NEXT_PUBLIC_API_BASE?.replace(/\/$/, "") ||
    "http://localhost:8080/api/v1";

  if (!apiKey) {
    return NextResponse.json(
      { error: "ไม่พบ MANPOWER_API_KEY ในไฟล์ .env" },
      { status: 500 }
    );
  }

  // รับพนักงานได้เฉพาะ HR (ระบบจริง Manpower ส่งเข้ามาเองด้วย API key)
  const me = await fetch(`${apiBase}/me`, {
    headers: { "X-Demo-User": req.headers.get("x-demo-user") ?? "" },
    cache: "no-store",
  }).catch(() => null);
  if (!me) {
    return NextResponse.json({ error: "เชื่อมต่อ Backend ไม่สำเร็จ" }, { status: 502 });
  }
  const profile = me.ok ? await me.json() : null;
  if (!profile?.roles?.some((r: string) => r === "HR" || r === "HR_ADMIN")) {
    return NextResponse.json({ error: "รับพนักงานได้เฉพาะ HR" }, { status: 403 });
  }

  const body = await req.json();

  if (body?.mode === "samples") {
    const samplesDir = path.resolve(process.cwd(), "..", "tools", "samples");
    const files = fs
      .readdirSync(samplesDir)
      .filter((f) => f.endsWith(".json"))
      .sort();

    const results: Array<{ name: string; status: number; data: unknown }> = [];
    const today = isoOffset(0);

    for (const file of files) {
      const name = file.replace(/\.json$/, "");
      const payload = fillPlaceholders(
        fs.readFileSync(path.join(samplesDir, file), "utf8")
      );
      const res = await fetch(`${apiBase}/integrations/manpower/new-hires`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Api-Key": apiKey,
          "Idempotency-Key": `${name}-${today}`,
        },
        body: payload,
      });
      const data = await res.json().catch(() => null);
      results.push({ name, status: res.status, data });
    }

    return NextResponse.json({ imported: results });
  }

  if (body?.mode === "custom" && body?.payload) {
    const empId = body.payload.employeeId || `EMP-CUSTOM-${Date.now()}`;
    const res = await fetch(`${apiBase}/integrations/manpower/new-hires`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Api-Key": apiKey,
        "Idempotency-Key": `${empId}-${Date.now()}`,
      },
      body: JSON.stringify(body.payload),
    });
    const data = await res.json().catch(() => null);
    return NextResponse.json(data, { status: res.status });
  }

  return NextResponse.json({ error: "รูปแบบคำขอไม่ถูกต้อง" }, { status: 400 });
}
