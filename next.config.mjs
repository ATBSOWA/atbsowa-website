/** @type {import('next').NextConfig} */
const nextConfig = {
  // The committee workbook is ~2 MB, well over the 1 MB server action default.
  experimental: { serverActions: { bodySizeLimit: '12mb' } },
  typescript: { ignoreBuildErrors: true },
  eslint: { ignoreDuringBuilds: true },
  images: { remotePatterns: [{ protocol: 'https', hostname: '*.supabase.co' }] }
};
export default nextConfig;
