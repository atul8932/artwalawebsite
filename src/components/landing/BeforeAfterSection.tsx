import type { CSSProperties } from 'react';
import type { PublicArtwork } from '@/features/content/service';
import { ArtworkBox } from './Artwork';
import { cdnImage } from '@/lib/media/image-url';

const d = (n: number) => ({ '--d': n }) as CSSProperties;
const w = (i: number) => ({ '--i': i }) as CSSProperties;

export function BeforeAfterSection({ items }: { items: PublicArtwork[] }) {
  const cards: (PublicArtwork | null)[] = items.length ? items.slice(0, 6) : [null, null, null];
  return (
    <section>
      <div className="in">
        <div className="sec-head">
          <span className="kicker">Real students, real progress</span>
          <h2 className="wordline">
            <span className="wd" style={w(0)}>
              Inhone
            </span>{' '}
            <span className="wd" style={w(1)}>
              bhi
            </span>{' '}
            <span className="wd hl" style={w(2)}>
              zero se
            </span>{' '}
            <span className="wd" style={w(3)}>
              shuru
            </span>{' '}
            <span className="wd" style={w(4)}>
              kiya
            </span>{' '}
            <span className="wd" style={w(5)}>
              tha
            </span>
          </h2>
        </div>
        <div className="ba-grid">
          {cards.map((a, i) => (
            <div className="ba-card rv" style={d(i)} key={a?.id ?? i}>
              <div className="ba-pair">
                <ArtworkBox
                  src={a?.beforeImageUrl ? cdnImage(a.beforeImageUrl, 300) : null}
                  alt={a ? `${a.studentName} ki pehli drawing (Class 1)` : ''}
                >
                  <div>
                    <b>Class 1</b>Pehli drawing
                  </div>
                </ArtworkBox>
                <span className="arrow" aria-hidden="true">
                  →
                </span>
                <ArtworkBox
                  src={a ? cdnImage(a.imageUrl, 300) : null}
                  alt={a?.imageAlt ?? (a ? `${a.studentName} ka final realistic portrait` : '')}
                >
                  <div>
                    <b>Final</b>Realistic portrait
                  </div>
                </ArtworkBox>
              </div>
              <p className="ba-who">
                {a ? (
                  <>
                    <b>
                      {a.studentName}
                      {a.age ? `, ${a.age}` : ''}
                    </b>
                    {a.city ? ` · ${a.city}` : ''}
                  </>
                ) : (
                  <>
                    <b>[Student naam], [umar]</b> · [shehar]
                  </>
                )}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
