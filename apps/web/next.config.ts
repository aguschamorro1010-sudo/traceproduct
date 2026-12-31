import { fileURLToPath } from 'node:url';
import type { NextConfig } from 'next';

const apiUrl = process.env.API_URL ?? 'http://127.0.0.1:4000';
const root = fileURLToPath(new URL('../../', import.meta.url));

const config: NextConfig = {
  // Container images only: `next start` serves the ordinary build.
  output: process.env.BUILD_STANDALONE ? 'standalone' : undefined,
  outputFileTracingRoot: root,
  turbopack: { root },
  poweredByHeader: false,
  // `next dev` must not write its own files in the repository.
  agentRules: false,
  experimental: { agentUpgrade: false },
  // The browser only talks to this origin, so the session cookie stays first-party.
  rewrites: async () => [{ source: '/api/:path*', destination: `${apiUrl}/api/:path*` }],
  headers: async () => [
    {
      source: '/:path*',
      headers: [
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        {
          key: 'Content-Security-Policy',
          value: "frame-ancestors 'none'; object-src 'none'; base-uri 'self'; form-action 'self'",
        },
      ],
    },
  ],
};
export default config;
