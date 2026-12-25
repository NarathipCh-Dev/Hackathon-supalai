import os from "node:os";
import type { NextConfig } from "next";

// ให้มือถือใน Wi-Fi เดียวกันเปิดผ่าน IP ของเครื่องนี้ได้ตอน npm run dev (เช่น สแกน QR พอร์ทัล)
const lanIps = Object.values(os.networkInterfaces())
  .flat()
  .flatMap((a) => (a && a.family === "IPv4" && !a.internal ? [a.address] : []));

const nextConfig: NextConfig = {
  reactStrictMode: true,
  devIndicators: false,
  allowedDevOrigins: lanIps,
};

export default nextConfig;
