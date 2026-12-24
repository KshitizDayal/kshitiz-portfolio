import { Inter, Instrument_Serif, JetBrains_Mono, Unbounded } from 'next/font/google';
import './globals.css';
import { SITE_URL } from '@/lib/data';
import { DESCRIPTION, KEYWORDS, LOCALE, NAME, TAGLINE, TITLE, TWITTER } from '@/lib/seo';

const display = Unbounded({ subsets: ['latin'], weight: ['500', '600', '700', '800'], variable: '--font-display' });
const serif = Instrument_Serif({ subsets: ['latin'], weight: '400', style: ['normal', 'italic'], variable: '--font-serif' });
const body = Inter({ subsets: ['latin'], variable: '--font-body' });
const mono = JetBrains_Mono({ subsets: ['latin'], weight: ['400', '500', '600'], variable: '--font-mono' });

export const metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: TITLE, template: `%s — ${NAME}` },
  description: DESCRIPTION,
  applicationName: NAME,
  keywords: KEYWORDS,
  authors: [{ name: NAME, url: SITE_URL }],
  creator: NAME,
  publisher: NAME,
  category: 'technology',
  alternates: {
    canonical: '/',
    types: { 'application/rss+xml': [{ url: '/blog/rss.xml', title: `${NAME} — Blog` }] },
  },
  icons: { icon: '/assets/images/logo_kshitiz.ico', apple: '/assets/images/avatar.png' },
  openGraph: {
    type: 'website',
    url: '/',
    siteName: NAME,
    locale: LOCALE,
    title: TITLE,
    description: TAGLINE + ' ' + DESCRIPTION,
  },
  twitter: { card: 'summary_large_image', site: TWITTER, creator: TWITTER, title: TITLE, description: DESCRIPTION },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, 'max-image-preview': 'large', 'max-snippet': -1, 'max-video-preview': -1 },
  },
  formatDetection: { telephone: false },
};

export const viewport = {
  themeColor: '#0b0b0c',
};

// Runs before paint: skip the boot screen for returning visitors (this session), reduced motion or any page but home.
const bootScript = `document.documentElement.classList.add('js');try{if(location.pathname!=='/'||sessionStorage.getItem('kd-booted')==='1'||matchMedia('(prefers-reduced-motion: reduce)').matches)document.documentElement.classList.add('skip-boot')}catch(e){}`;

export default function RootLayout({ children }) {
  return (
    <html
      lang="en"
      className={`${display.variable} ${serif.variable} ${body.variable} ${mono.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: bootScript }} />
        <link rel="alternate" type="text/plain" href="/llms.txt" title="LLM-readable summary" />
      </head>
      <body className="is-booting" suppressHydrationWarning>
        {children}
      </body>
    </html>
  );
}
