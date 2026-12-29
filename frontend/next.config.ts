import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async rewrites() {
    const api = (process.env.AZS_API_ORIGIN || process.env.NEXT_PUBLIC_API_URL ||
      "https://edutrack-backend-qjxg.onrender.com").replace(/\/$/, "");
    return ["/api/v1/:path*", "/health"].map(source => ({ source, destination: api + source }));
  },
  async headers() {
    const dev = process.env.NODE_ENV === "development";
    const policy = [
      "default-src 'self'", "base-uri 'self'", "object-src 'none'", "frame-ancestors 'none'",
      "form-action 'self'", "img-src 'self' data: blob: https:", "font-src 'self' data:",
      "style-src 'self' 'unsafe-inline'", "script-src 'self' 'unsafe-inline' https://www.youtube.com https://s.ytimg.com" + (dev ? " 'unsafe-eval'" : ""),
      "connect-src 'self'" + (dev ? " ws: wss:" : ""),
      "frame-src https://www.youtube.com https://www.youtube-nocookie.com https://drive.google.com https://docs.google.com",
      "worker-src 'self' blob:",
    ].join("; ");
    return [{ source: "/:path*", headers: [
      { key: "Content-Security-Policy", value: policy },
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
      ...(!dev ? [{ key: "Strict-Transport-Security", value: "max-age=31536000" }] : []),
    ] }];
  },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    root: __dirname,
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
