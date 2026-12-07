import type { MetadataRoute } from 'next';

export default function sitemap(): MetadataRoute.Sitemap {
  const base = 'https://atbsowa.com.au';
  const now = new Date();
  const sections = ['', '#calendar', '#venues', '#teams', '#committee', '#contact'];
  return sections.map((s) => ({ url: base + '/' + s, lastModified: now, changeFrequency: 'monthly' as const, priority: s ? 0.7 : 1 }));
}
