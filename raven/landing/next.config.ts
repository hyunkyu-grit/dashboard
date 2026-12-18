import type { NextConfig } from 'next';

/* Local only. Nothing here reaches a network service: no analytics, no telemetry,
 * no image loader, no remote font at runtime (next/font inlines at build time).
 *
 * The X-Robots-Tag header is the second of three indexing guards; the other two
 * are the per-route robots metadata and `public/robots.txt`. A header is the one
 * a crawler cannot miss by not parsing HTML. */
const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  /* Without this, Next walks up looking for a lockfile, finds one in the user's
   * home directory and picks THAT as the tracing root. The landing project is
   * self-contained and its root is where its own package.json is; npm runs these
   * scripts with that as the working directory. */
  outputFileTracingRoot: process.cwd(),
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Robots-Tag', value: 'noindex, nofollow, noarchive, nosnippet' },
          { key: 'Referrer-Policy', value: 'no-referrer' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
        ],
      },
    ];
  },
};

export default nextConfig;
