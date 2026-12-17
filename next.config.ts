import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    // 封面与截图来自 R2 公开域名及软件官网，域名不固定；优化器按显示尺寸生成 WebP/AVIF 变体。
    remotePatterns: [{ protocol: 'https', hostname: '**', pathname: '/**' }],
  },
  experimental: {
    // 后台等动态页面在客户端缓存 30 秒，侧边栏来回切换直接显示，不再等服务端往返。
    staleTimes: { dynamic: 30 },
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=()" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Content-Security-Policy-Report-Only", value: "default-src 'self'; frame-ancestors 'none'" },
        ],
      },
    ];
  },
};

export default nextConfig;
