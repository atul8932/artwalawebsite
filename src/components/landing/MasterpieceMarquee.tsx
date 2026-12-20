import { JoinButton } from '@/components/shared/JoinButton';
import type { PublicArtwork } from '@/features/content/service';
import { ArtworkBox } from './Artwork';
import { MarqueeScroller } from './MarqueeScroller';
import { MARQUEE_COPIES as COPIES } from './marquee-config';
import { cdnImage } from '@/lib/media/image-url';

type Card = { key: string; art: PublicArtwork | null; n: number };

function Row({ cards, reverse }: { cards: Card[]; reverse?: boolean }) {
  // The list is rendered several times for a seamless loop; the copy is hidden from assistive tech.
  const render = (c: Card, copy: boolean, i: number) => (
    <div className="mp" key={i + '-' + c.key} aria-hidden={copy || undefined}>
      <ArtworkBox
        src={c.art ? cdnImage(c.art.imageUrl, 200) : null}
        alt={c.art?.imageAlt ?? (c.art ? `${c.art.studentName} ka final artwork` : '')}
      >
        <div>
          <b>📸 Student #{c.n}</b>Final artwork haath mein liye
        </div>
      </ArtworkBox>
      <small>
        {c.art
          ? `${c.art.studentName}${c.art.batchLabel ? ' · ' + c.art.batchLabel : ''}`
          : '[Naam] · Batch [x]'}
      </small>
    </div>
  );
  return (
    <MarqueeScroller reverse={reverse}>
      {Array.from({ length: COPIES }, (_, i) => cards.map((c) => render(c, i > 0, i)))}
    </MarqueeScroller>
  );
}

export function MasterpieceMarquee({ items }: { items: PublicArtwork[] }) {
  let row1: Card[];
  let row2: Card[];
  if (items.length) {
    const half = Math.ceil(items.length / 2);
    const toCard = (a: PublicArtwork, i: number): Card => ({ key: a.id, art: a, n: i + 1 });
    row1 = items.slice(0, half).map(toCard);
    row2 = (items.length > 1 ? items.slice(half) : items).map((a, i) => toCard(a, i + half));
  } else {
    row1 = Array.from({ length: 8 }, (_, i) => ({ key: 'p' + i, art: null, n: i + 1 }));
    row2 = Array.from({ length: 8 }, (_, i) => ({ key: 'q' + i, art: null, n: i + 9 }));
  }
  return (
    <section className="band mp-sec">
      <div className="in">
        <div className="sec-head">
          <span className="kicker">Hall of fame</span>
          <h2 className="rv">Hamare Students ke Masterpieces 🏆</h2>
          <p className="rv">
            Yeh sab hamare students hain, jinhone course complete karke yeh final result achieve kiya.
          </p>
        </div>
      </div>
      <div className="mrows">
        <Row cards={row1} />
        <Row cards={row2} reverse />
      </div>
      <div className="in" style={{ textAlign: 'center', marginTop: 26 }}>
        <JoinButton className="btn btn-main" location="masterpieces">
          Agla masterpiece aapka ho →
        </JoinButton>
      </div>
    </section>
  );
}
