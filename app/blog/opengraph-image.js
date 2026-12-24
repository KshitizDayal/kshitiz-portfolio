import { OG_SIZE, ogCard } from '@/lib/og';

export const alt = 'Blog by Kshitiz Dayal';
export const size = OG_SIZE;
export const contentType = 'image/png';

export default function Image() {
  return ogCard({ kicker: '// blog · ~/kshitiz/notes', title: 'Notes on Flutter, the web, system design and building StatOz.', footer: 'Blog' });
}
