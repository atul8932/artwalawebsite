import type { PublicMentor } from '@/features/content/service';
import { ArtworkBox } from './Artwork';
import { cdnImage } from '@/lib/media/image-url';

const DEFAULT_MENTORS: PublicMentor[] = [
  {
    slug: 'harsh',
    name: 'Harsh Vardhan Tengauria',
    degrees: 'B.F.A. · M.F.A. · CO-FOUNDER',
    bio: 'Visual artist. Portrait aur realistic drawing expert.',
    photoUrl: null,
    photoAlt: null,
  },
  {
    slug: 'megha',
    name: 'Megha Sharma',
    degrees: 'B.F.A. · M.F.A. · CO-FOUNDER',
    bio: 'Visual artist aur graphic designer. Painting aur fundamentals expert.',
    photoUrl: null,
    photoAlt: null,
  },
];

export function MentorSection({ mentors }: { mentors: PublicMentor[] }) {
  const list = mentors.length ? mentors : DEFAULT_MENTORS;
  return (
    <section>
      <div className="in">
        <div className="sec-head">
          <span className="kicker">Your mentors</span>
          <h2 className="rv">Aapko kaun sikhayega</h2>
        </div>
        {/* One shared card: mentors side by side on laptops, stacked on phones. */}
        <div className="mentors rv">
          {list.map((m) => (
            <div className="mentor" key={m.slug}>
              <ArtworkBox
                src={m.photoUrl ? cdnImage(m.photoUrl, 480) : null}
                alt={m.photoAlt ?? `${m.name} kaam karte hue`}
              >
                <div>
                  <b>{m.name.split(' ')[0]} ki photo</b>Kaam karte hue
                </div>
              </ArtworkBox>
              <div className="info">
                <span className="deg">{m.degrees}</span>
                <h3>{m.name}</h3>
                <p>{m.bio}</p>
              </div>
            </div>
          ))}
        </div>
        <MissionSection />
      </div>
    </section>
  );
}

export function MissionSection() {
  return (
    <div className="mission rv">
      <span className="kicker">Our dream &amp; aim</span>
      <h3>
        India mein ek <em>Art Revolution</em> laana
      </h3>
      <p>
        Aaj art ki value kam hoti ja rahi hai. Hum ise badalna chahte hain. Hamara sapna hai ki ghar-ghar,
        chhote se chhote gaon aur shehar tak art education pahunche.
      </p>
      <p>
        Kyunki <b style={{ color: '#fff' }}>art sirf drawing nahi hai.</b> Design, fashion, animation,
        advertising, product, sab kuch art se shuru hota hai. Aur har bachche ko yeh raasta dikhna chahiye.
      </p>
    </div>
  );
}
