import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  output: 'standalone',
  serverExternalPackages: ['playwright-core'],
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
