import { ImageResponse } from 'next/og';

export const alt = 'Artwala Academy — Zero se Realistic Portrait';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default function OgImage() {
  return new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        padding: 80,
        background: '#28003f',
        color: '#fff',
        fontFamily: 'sans-serif',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 14, fontSize: 44, fontWeight: 800 }}>
        <span style={{ background: '#fdb800', color: '#28003f', borderRadius: 10, padding: '4px 14px' }}>
          ART
        </span>
        <span>WALA ACADEMY</span>
      </div>
      <div style={{ fontSize: 72, fontWeight: 800, marginTop: 40, lineHeight: 1.1 }}>
        Sirf 45 Classes mein
      </div>
      <div style={{ fontSize: 72, fontWeight: 800, color: '#fdb800', lineHeight: 1.1 }}>
        Zero se Realistic Portrait
      </div>
      <div style={{ fontSize: 32, marginTop: 30, color: '#e8dcf1' }}>
        Recorded classes + LIVE doubt sessions · Hinglish mein
      </div>
    </div>,
    size,
  );
}
