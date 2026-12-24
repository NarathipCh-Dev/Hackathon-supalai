import { NextResponse } from "next/server";
import os from "node:os";

function detectLanIp(): string | null {
  const ifaces = os.networkInterfaces();
  const candidates: string[] = [];

  for (const name of Object.keys(ifaces)) {
    const entries = ifaces[name];
    if (!entries) continue;
    for (const addr of entries) {
      if (addr.family !== "IPv4" || addr.internal) continue;
      if (addr.address.startsWith("169.254.")) continue;
      candidates.push(addr.address);
    }
  }

  // Prefer standard private Wi-Fi/LAN subnets (192.168.x.x, 10.x.x.x, 172.16-31.x.x)
  const preferred =
    candidates.find((ip) => ip.startsWith("192.168.")) ??
    candidates.find((ip) => ip.startsWith("10.")) ??
    candidates.find((ip) => /^172\.(1[6-9]|2\d|3[0-1])\./.test(ip)) ??
    candidates[0] ??
    null;

  return preferred;
}

export async function GET() {
  const lanIp = detectLanIp();
  const port = process.env.PORT || "3000";
  return NextResponse.json({ lanIp, port });
}
