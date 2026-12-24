import { SITE_URL } from '@/lib/data';
import { getPosts } from '@/lib/blog';

export default function sitemap() {
  const posts = getPosts();
  const latest = posts[0]?.date ?? new Date().toISOString();

  return [
    { url: SITE_URL, lastModified: latest, changeFrequency: 'monthly', priority: 1 },
    { url: `${SITE_URL}/blog`, lastModified: latest, changeFrequency: 'weekly', priority: 0.8 },
    ...posts.map(p => ({
      url: `${SITE_URL}/blog/${p.slug}`,
      lastModified: p.updated ?? p.date,
      changeFrequency: 'yearly',
      priority: 0.6,
    })),
  ];
}
