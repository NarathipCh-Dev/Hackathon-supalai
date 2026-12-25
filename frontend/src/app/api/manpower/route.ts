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

function isoOffset(days: number, baseIso?: string): string {
  const d = baseIso ? new Date(`${baseIso}T00:00:00`) : new Date();
  d.setDate(d.getDate() + days);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function fillPlaceholders(raw: string, baseToday: string): string {
  return raw
    .replaceAll("{{TODAY}}", baseToday)
    .replace(/\{\{START\+(\d+)\}\}/g, (_, n) => isoOffset(Number(n), baseToday));
}

async function getVirtualToday(apiBase: string): Promise<string> {
  try {
    const res = await fetch(`${apiBase}/admin/clock`, { cache: "no-store" });
    if (res.ok) {
      const info = (await res.json()) as { today?: string };
      if (info?.today) return info.today;
    }
  } catch {
    // fallback to local date
  }
  return isoOffset(0);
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

  const body = await req.json();

  if (body?.mode === "samples") {
    const samplesDir = path.resolve(process.cwd(), "..", "tools", "samples");
    const files = fs
      .readdirSync(samplesDir)
      .filter((f) => f.endsWith(".json"))
      .sort();

    const results: Array<{ name: string; status: number; data: unknown; ok: boolean }> = [];
    const today = await getVirtualToday(apiBase);

    for (const file of files) {
      const name = file.replace(/\.json$/, "");
      const payload = fillPlaceholders(
        fs.readFileSync(path.join(samplesDir, file), "utf8"),
        today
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
      const data = (await res.json().catch(() => null)) as { status?: string; error?: string } | null;
      const itemOk = res.ok && data?.status !== "failed";
      results.push({ name, status: res.status, data, ok: itemOk });
    }

    const failed = results.filter((r) => !r.ok);
    if (failed.length > 0) {
      const summary = failed
        .map((f) => {
          const msg = (f.data as { error?: string } | null)?.error || `HTTP ${f.status}`;
          return `${f.name}: ${msg}`;
        })
        .join(", ");
      const status = failed.some((f) => f.status >= 400 && f.status < 600)
        ? failed[0].status
        : 422;
      return NextResponse.json(
        {
          error: `นำเข้าข้อมูลตัวอย่างไม่สำเร็จบางรายการ (${failed.length}/${results.length}) — ${summary}`,
          imported: results,
        },
        { status }
      );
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
