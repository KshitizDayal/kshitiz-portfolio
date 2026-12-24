import { COMMITS, EMAIL, LINKS, PROJECTS, SITE_URL, SKILLS, STATOZ } from './data';
import { getPostMarkdown, getPosts } from './blog';
import { DESCRIPTION, NAME, TITLE, getFaqs } from './seo';

/*
 * /llms.txt and /llms-full.txt (https://llmstxt.org): the site as plain Markdown,
 * so AI assistants can read and cite it without running the JavaScript.
 */

const career = () =>
  COMMITS.map(c => {
    const points = c.points ? '\n' + c.points.map(p => `  - ${p}`).join('\n') : '';
    return `- **${c.title}** (${c.time}): ${c.text}${points}`;
  }).join('\n');

const products = () =>
  [
    `- [${STATOZ.name}](${STATOZ.site}) (${STATOZ.role}): ${STATOZ.desc} [Google Play](${STATOZ.playStore}) · [App Store](${STATOZ.appStore})`,
    ...PROJECTS.map(p => {
      const links = p.links?.map(l => `[${l.label.replace(/[▶↗]/g, '').trim()}](${l.href})`).join(' · ');
      return `- **${p.name}** (${p.tag}): ${p.desc}${links ? ` ${links}` : ''}`;
    }),
  ].join('\n');

const posts = () => getPosts().map(p => `- [${p.title}](${SITE_URL}/blog/${p.slug}): ${p.excerpt}`).join('\n');

const faqs = () => getFaqs().map(([q, a]) => `### ${q}\n\n${a}`).join('\n\n');

export function llmsTxt() {
  return `# ${TITLE}

> ${DESCRIPTION}

- Website: ${SITE_URL}
- Location: Bangalore, India (IST, UTC+5:30)
- Email: ${EMAIL}
- GitHub: ${LINKS.github}
- LinkedIn: ${LINKS.linkedin}
- X: ${LINKS.x}

## About

Kshitiz studied Electronics & Telecommunication at Sir M. Visvesvaraya Institute of Technology, then moved into software. He has worked on Junglee Poker and Junglee Ludo, built quiz games for Sky Bet and Betfair, and is now co-founder of StatOz.

## Career

${career()}

## Products

${products()}

## Skills

${SKILLS.map(([l]) => l).join(', ')}

## Blog

- [All posts](${SITE_URL}/blog) · [RSS](${SITE_URL}/blog/rss.xml)
${posts()}

## FAQ

${faqs()}

## Optional

- [Full text of every blog post](${SITE_URL}/llms-full.txt)
- [Sitemap](${SITE_URL}/sitemap.xml)
`;
}

export function llmsFullTxt() {
  const body = getPosts()
    .map(p => `# ${p.title}\n\nURL: ${SITE_URL}/blog/${p.slug}\nPublished: ${p.date.slice(0, 10)}\nTags: ${p.tags.join(', ')}\nAuthor: ${NAME}\n\n> ${p.excerpt}\n\n${getPostMarkdown(p.slug)}`)
    .join('\n\n---\n\n');
  return `${llmsTxt()}\n---\n\n${body}\n`;
}

export const textResponse = text => new Response(text, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
