import { DESCRIPTION, NAME } from '@/lib/seo';

export default function manifest() {
  return {
    name: `${NAME} — Portfolio`,
    short_name: NAME,
    description: DESCRIPTION,
    start_url: '/',
    display: 'standalone',
    background_color: '#0b0b0c',
    theme_color: '#0b0b0c',
    icons: [
      { src: '/assets/images/logo_kshitiz.png', sizes: 'any', type: 'image/png' },
      { src: '/assets/images/logo_kshitiz.ico', sizes: 'any', type: 'image/x-icon' },
    ],
  };
}
