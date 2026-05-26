import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // ── Security headers for static assets (not covered by middleware) ──
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'X-DNS-Prefetch-Control', value: 'off' },
          { key: 'X-Download-Options', value: 'noopen' },
          { key: 'X-Permitted-Cross-Domain-Policies', value: 'none' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=()' },
        ],
      },
    ];
  },

  // ── Restrict powered-by header leaking framework info ──
  poweredByHeader: false,

  // ── Standalone output for Docker (minimal server.js) ──
  output: 'standalone',
};

export default nextConfig;
