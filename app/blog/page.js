import Shell from '@/components/blog/Shell';
import BlogIndex from '@/components/blog/BlogIndex';
import { getPosts } from '@/lib/blog';
import { JsonLd, LOCALE, NAME, blogSchema } from '@/lib/seo';

export const metadata = {
  title: 'Blog',
  description: 'Notes on Flutter, Next.js, Node.js, system design, games and building StatOz, by Kshitiz Dayal.',
  alternates: { canonical: '/blog', types: { 'application/rss+xml': '/blog/rss.xml' } },
  openGraph: { type: 'website', siteName: NAME, locale: LOCALE, url: '/blog', title: `Blog — ${NAME}`, description: 'Notes on Flutter, the web, system design, games and building StatOz.' },
  twitter: { card: 'summary_large_image', title: `Blog — ${NAME}`, description: 'Notes on Flutter, the web, system design, games and building StatOz.' },
};

export default function BlogPage() {
  const posts = getPosts();

  return (
    <Shell posts={posts}>
      <JsonLd data={blogSchema(posts)} />
      <header className="blog-hero">
        <div className="wrap">
          <p className="kicker blog-in">// blog · ~/kshitiz/notes</p>
          <h1 className="blog-hero__title blog-in" style={{ '--d': 1 }}>Writ<em>ing.</em></h1>
          <div className="blog-hero__row blog-in" style={{ '--d': 2 }}>
            <p className="blog-hero__lead">
              Things I learn building apps, games and the platforms behind them. Flutter, the web, tech and the occasional rabbit hole.
            </p>
            <a className="rss" href="/blog/rss.xml"><span aria-hidden="true">◉</span> RSS feed</a>
          </div>
        </div>
      </header>
      <BlogIndex posts={posts} />
    </Shell>
  );
}
