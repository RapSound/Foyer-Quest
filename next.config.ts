import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // Sous-dossier GitHub Pages, fourni par le workflow.
  basePath: process.env.NEXT_PUBLIC_BASE_PATH || '',
  trailingSlash: true,
  output: process.env.NODE_ENV === 'production' ? 'export' : undefined,
};

export default nextConfig;
