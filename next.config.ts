import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // El endpoint de reset lee db/seed.sql en tiempo de ejecución: lo incluimos en el bundle de Vercel.
  outputFileTracingIncludes: {
    '/api/admin/reset': ['./db/seed.sql'],
  },
};

export default nextConfig;
