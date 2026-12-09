import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  ...(process.env.DOCKER_BUILD === '1' ? { output: 'standalone' as const } : {}),
  serverExternalPackages: ['playwright-core'],
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
