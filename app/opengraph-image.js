import { OG_SIZE, ogCard } from '@/lib/og';
import { JOB_TITLE, TAGLINE } from '@/lib/seo';

export const alt = `Kshitiz Dayal — ${JOB_TITLE}`;
export const size = OG_SIZE;
export const contentType = 'image/png';

export default function Image() {
  return ogCard({ kicker: '// Flutter · Next.js · Node.js — Bangalore, IN', title: TAGLINE, footer: `${JOB_TITLE} · Co-founder, StatOz` });
}
