import { COMMITS, EMAIL, LINKS, PROJECTS, SITE_URL, SKILLS, STATOZ } from './data';

/*
 * One source of truth for how the site describes itself to search engines (SEO),
 * answer boxes (AEO) and AI assistants (GEO): metadata, JSON-LD and llms.txt all read from here.
 */

export const NAME = 'Kshitiz Dayal';
export const JOB_TITLE = 'Flutter & Full-Stack Developer';
export const TITLE = `${NAME} — ${JOB_TITLE}`;
export const TAGLINE = 'I build apps that live in your pocket.';
export const DESCRIPTION =
  'Kshitiz Dayal is a Flutter and full-stack developer in Bangalore and co-founder of StatOz. He builds mobile apps for iOS, Android and the web, and the Next.js and Node.js platforms behind them.';
export const TWITTER = '@14_kshitiz';
export const AVATAR = '/assets/images/avatar.png';
export const LOCALE = 'en_IN';

export const KEYWORDS = [
  'Kshitiz Dayal',
  'Flutter developer',
  'Flutter developer Bangalore',
  'full-stack developer',
  'mobile app developer India',
  'Dart',
  'Flame game engine',
  'Next.js developer',
  'React developer',
  'Node.js developer',
  'StatOz',
  'Junglee Games',
];

export const abs = path => new URL(path, SITE_URL).toString();

const ids = {
  person: `${SITE_URL}/#person`,
  website: `${SITE_URL}/#website`,
  statoz: `${SITE_URL}/#statoz`,
};

export function personSchema() {
  return {
    '@type': 'Person',
    '@id': ids.person,
    name: NAME,
    givenName: 'Kshitiz',
    familyName: 'Dayal',
    url: SITE_URL,
    image: abs(AVATAR),
    email: `mailto:${EMAIL}`,
    jobTitle: JOB_TITLE,
    description: DESCRIPTION,
    worksFor: { '@id': ids.statoz },
    alumniOf: {
      '@type': 'CollegeOrUniversity',
      name: 'Sir M. Visvesvaraya Institute of Technology',
      address: { '@type': 'PostalAddress', addressLocality: 'Bangalore', addressCountry: 'IN' },
    },
    hasOccupation: {
      '@type': 'Occupation',
      name: 'Software Engineer',
      occupationLocation: { '@type': 'City', name: 'Bangalore' },
      skills: SKILLS.filter(([, , xl]) => xl).map(([label]) => label).join(', '),
    },
    address: { '@type': 'PostalAddress', addressLocality: 'Bangalore', addressRegion: 'Karnataka', addressCountry: 'IN' },
    knowsAbout: SKILLS.map(([label]) => label),
    knowsLanguage: ['en', 'hi'],
    sameAs: Object.values(LINKS),
  };
}

export function statozSchema() {
  return {
    '@type': 'Organization',
    '@id': ids.statoz,
    name: STATOZ.name,
    url: STATOZ.site,
    description: STATOZ.desc,
    foundingDate: '2026-01',
    founder: { '@id': ids.person },
    sameAs: [STATOZ.playStore, STATOZ.appStore],
  };
}

export function websiteSchema() {
  return {
    '@type': 'WebSite',
    '@id': ids.website,
    url: SITE_URL,
    name: NAME,
    description: DESCRIPTION,
    inLanguage: 'en',
    author: { '@id': ids.person },
    publisher: { '@id': ids.person },
  };
}

// The home page: a profile of Kshitiz, his products and the questions people ask about him.
export function homeSchema(posts) {
  const products = [
    {
      '@type': 'MobileApplication',
      name: STATOZ.name,
      url: STATOZ.site,
      description: STATOZ.desc,
      applicationCategory: 'GameApplication',
      operatingSystem: 'Android, iOS',
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'INR' },
      installUrl: [STATOZ.playStore, STATOZ.appStore],
      creator: { '@id': ids.person },
      publisher: { '@id': ids.statoz },
    },
    ...PROJECTS.map(p => {
      const live = p.links?.find(l => l.primary)?.href;
      const code = p.links?.find(l => l.href.includes('github.com'))?.href;
      return {
        '@type': 'SoftwareApplication',
        name: p.name,
        description: p.desc,
        applicationCategory: p.tag,
        ...(live && { url: live }),
        ...(code && { codeRepository: code }),
        creator: { '@id': ids.person },
      };
    }),
  ];

  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'ProfilePage',
        '@id': `${SITE_URL}/#profile`,
        url: SITE_URL,
        name: TITLE,
        description: DESCRIPTION,
        isPartOf: { '@id': ids.website },
        about: { '@id': ids.person },
        mainEntity: { '@id': ids.person },
        primaryImageOfPage: abs(AVATAR),
        inLanguage: 'en',
      },
      personSchema(),
      statozSchema(),
      websiteSchema(),
      { '@type': 'ItemList', name: `Products built by ${NAME}`, itemListElement: products.map((item, i) => ({ '@type': 'ListItem', position: i + 1, item })) },
      {
        '@type': 'ItemList',
        name: `Latest posts by ${NAME}`,
        itemListElement: posts.slice(0, 5).map((p, i) => ({ '@type': 'ListItem', position: i + 1, url: abs(`/blog/${p.slug}`), name: p.title })),
      },
      faqSchema(),
    ],
  };
}

const careerRoles = () =>
  COMMITS.filter(c => c.title.includes('@')).map(c => {
    const [role, org] = c.title.split(' @ ');
    return `${role} at ${org} (${c.time.replace(' — ', '–')})`;
  });

// Short, factual answers that answer engines and AI assistants can quote directly. Shown on the home page too.
export const getFaqs = (roles = careerRoles()) => [
  [
    'Who is Kshitiz Dayal?',
    `Kshitiz Dayal is a Flutter and full-stack developer based in Bangalore, India, and the co-founder of StatOz, a free sports prediction game on Google Play and the App Store. He has been shipping code since 2020.`,
  ],
  [
    'What does Kshitiz Dayal do?',
    'He builds mobile apps for iOS, Android and the web with Flutter and Dart, games with the Flame engine, and the Next.js, React and Node.js platforms behind them.',
  ],
  ['Where has Kshitiz Dayal worked?', `${roles.join('; ')}. He also worked as a freelance full-stack developer in 2024.`],
  [
    'What is StatOz?',
    `${STATOZ.desc} Kshitiz Dayal co-founded it in 2026. Website: ${STATOZ.site}`,
  ],
  [
    'What technologies does Kshitiz Dayal use?',
    `Mainly ${SKILLS.filter(([, , xl]) => xl).map(([l]) => l).join(', ')}, plus Flame, BLoC, Riverpod, Express.js, MongoDB, Socket.IO, Tailwind CSS and AWS.`,
  ],
  ['How can I contact Kshitiz Dayal?', `Email ${EMAIL}, or reach him on LinkedIn (${LINKS.linkedin}), GitHub (${LINKS.github}) or X (${LINKS.x}).`],
];

function faqSchema() {
  return {
    '@type': 'FAQPage',
    '@id': `${SITE_URL}/#faq`,
    mainEntity: getFaqs().map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })),
  };
}

export const JsonLd = ({ data }) => (
  <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, '\\u003c') }} />
);

export function blogSchema(posts) {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Blog',
        '@id': `${SITE_URL}/blog#blog`,
        url: abs('/blog'),
        name: `Blog — ${NAME}`,
        description: 'Notes on Flutter, the web, system design, games and building StatOz.',
        inLanguage: 'en',
        author: { '@id': ids.person },
        publisher: { '@id': ids.person },
        isPartOf: { '@id': ids.website },
        blogPost: posts.map(p => ({
          '@type': 'BlogPosting',
          headline: p.title,
          url: abs(`/blog/${p.slug}`),
          datePublished: p.date,
          description: p.excerpt,
          keywords: p.tags.join(', '),
          author: { '@id': ids.person },
        })),
      },
      breadcrumbs([['Home', '/'], ['Blog', '/blog']]),
      personSchema(),
      websiteSchema(),
    ],
  };
}

export function postSchema(post) {
  const url = abs(`/blog/${post.slug}`);
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'BlogPosting',
        '@id': `${url}#article`,
        mainEntityOfPage: { '@type': 'WebPage', '@id': url },
        url,
        headline: post.title,
        description: post.excerpt,
        image: abs(`/blog/${post.slug}/opengraph-image`),
        datePublished: post.date,
        dateModified: post.updated ?? post.date,
        wordCount: post.words,
        timeRequired: `PT${post.minutes}M`,
        keywords: post.tags.join(', '),
        articleSection: post.tags[0],
        inLanguage: 'en',
        author: { '@id': ids.person, '@type': 'Person', name: NAME, url: SITE_URL },
        publisher: { '@id': ids.person },
        isPartOf: { '@id': `${SITE_URL}/blog#blog` },
      },
      breadcrumbs([['Home', '/'], ['Blog', '/blog'], [post.title, `/blog/${post.slug}`]]),
      personSchema(),
    ],
  };
}

function breadcrumbs(items) {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: items.map(([name, path], i) => ({ '@type': 'ListItem', position: i + 1, name, item: abs(path) })),
  };
}
