import type { NextConfig } from 'next';

/* Static export: the site is plain files, so it runs on GitHub Pages today and on Vercel later. */
const config: NextConfig = {
  output: 'export',
  basePath: process.env.NEXT_PUBLIC_BASE_PATH || '',
  trailingSlash: true,
  reactStrictMode: true,
};

export default config;
