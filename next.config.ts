import type { NextConfig } from "next";

// Next đã load .env* trước khi chạy file config này.
// Chỉ dùng ở dev: hostname/IP của máy truy cập từ xa (LAN, Tailscale).
// Giá trị không gồm protocol và port, ví dụ: 100.64.0.1,may.tailnet.ts.net
const allowedDevOrigins = (process.env.ALLOWED_DEV_ORIGINS ?? "")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

const nextConfig: NextConfig = {
  reactStrictMode: true,
  turbopack: {
    root: process.cwd(),
  },
  ...(allowedDevOrigins.length > 0 ? { allowedDevOrigins } : {}),
};

export default nextConfig;
