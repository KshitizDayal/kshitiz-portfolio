import { OG_SIZE, ogCard } from '@/lib/og';
import { getPostMeta, getPosts } from '@/lib/blog';

export const alt = 'Blog post by Kshitiz Dayal';
export const size = OG_SIZE;
export const contentType = 'image/png';

export function generateStaticParams() {
  return getPosts().map(p => ({ slug: p.slug }));
}

export default async function Image({ params }) {
  const { slug } = await params;
  const post = getPostMeta(slug);
  return ogCard({
    kicker: `// blog · ${post?.tags.map(t => `#${t}`).join(' ') ?? ''}`,
    title: post?.title ?? 'Writing',
    footer: post ? `${post.dateLabel} · ${post.minutes} min read` : 'Blog',
  });
}
