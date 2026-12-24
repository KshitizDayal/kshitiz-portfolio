import Boot from '@/components/Boot';
import Effects from '@/components/Effects';
import Nav from '@/components/Nav';
import Hero from '@/components/Hero';
import Marquee from '@/components/Marquee';
import About from '@/components/About';
import Work from '@/components/Work';
import Log from '@/components/Log';
import Stack from '@/components/Stack';
import Writing from '@/components/Writing';
import Faq from '@/components/Faq';
import Contact from '@/components/Contact';
import Palette from '@/components/Palette';
import { getPosts } from '@/lib/blog';
import { JsonLd, homeSchema } from '@/lib/seo';

export default function Home() {
  const posts = getPosts();

  return (
    <>
      <JsonLd data={homeSchema(posts)} />
      <Boot />
      <Effects />
      <Nav />
      <main id="top">
        <Hero />
        <Marquee />
        <About />
        <Work />
        <Log />
        <Stack />
        <Writing posts={posts} />
        <Faq />
        <Contact />
      </main>
      <Palette posts={posts} />
    </>
  );
}
