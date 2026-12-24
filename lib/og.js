import fs from 'node:fs';
import path from 'node:path';
import { ImageResponse } from 'next/og';

/* Shared look for the 1200×630 link-preview cards (home page and every blog post). */

export const OG_SIZE = { width: 1200, height: 630 };

const avatar = () =>
  `data:image/png;base64,${fs.readFileSync(path.join(process.cwd(), 'public/assets/images/avatar.png')).toString('base64')}`;

export function ogCard({ kicker, title, footer }) {
  return new ImageResponse(
    (
      <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', width: '100%', height: '100%', padding: 72, background: '#0b0b0c', color: '#f3f1ea' }}>
        <div style={{ display: 'flex', fontSize: 28, color: '#d7ff3a', fontFamily: 'monospace' }}>{kicker}</div>
        <div style={{ display: 'flex', fontSize: title.length > 60 ? 60 : 76, fontWeight: 800, lineHeight: 1.05, letterSpacing: '-0.03em', maxWidth: 1050 }}>{title}</div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 24 }}>
          <img src={avatar()} width={76} height={76} style={{ borderRadius: 999, border: '3px solid #d7ff3a' }} alt="" />
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <span style={{ fontSize: 30, fontWeight: 700 }}>Kshitiz Dayal</span>
            <span style={{ fontSize: 24, color: '#a3a197' }}>{footer}</span>
          </div>
          <div style={{ display: 'flex', marginLeft: 'auto', fontSize: 24, color: '#a3a197' }}>kshitizdayal.com</div>
        </div>
      </div>
    ),
    OG_SIZE,
  );
}
