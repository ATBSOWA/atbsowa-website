import type { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: '*', allow: '/', disallow: ['/admin', '/api/'] }],
    sitemap: 'https://atbsowa.com.au/sitemap.xml',
    host: 'https://atbsowa.com.au'
  };
}
