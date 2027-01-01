import type { NextConfig } from 'next';

const config: NextConfig = {
  devIndicators: false,
  // The Music folder holds other projects, so pin the root to this one.
  turbopack: { root: import.meta.dirname },
  serverExternalPackages: ['sharp'],
  poweredByHeader: false,
  // Photos and the PC's tools never belong in the copy that runs on Vercel.
  outputFileTracingExcludes: { '/**': ['data/**', 'scripts/**', 'test-results/**'] },
  // Lets the website on Vercel tell this app's answers from a tunnel error page.
  headers: async () => [{ source: '/api/:path*', headers: [{ key: 'X-Booth', value: '1' }] }],
};
export default config;
