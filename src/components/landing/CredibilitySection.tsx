import type { CSSProperties } from 'react';
import { Icon } from './IconSprite';
import { VideoEmbed } from '@/components/shared/VideoEmbed';
import type { SiteContent } from '@/features/content/schema';

const d = (n: number) => ({ '--d': n }) as CSSProperties;

export function CredibilitySection({ content }: { content: SiteContent }) {
  const { social: s, stats, media } = content;
  const cards = [
    {
      href: s.youtubeUrl,
      icon: 'yt' as const,
      h: 'YouTube',
      t: `Artwala Academy · ${stats.youtubeSubscribers} subscribers`,
      cta: 'Channel dekho →',
    },
    {
      href: s.instagramHarshUrl,
      icon: 'ig' as const,
      h: 'Instagram · Harsh',
      t: `${s.instagramHarshHandle} · ${stats.instagramHarshFollowers} followers`,
      cta: 'Profile dekho →',
    },
    {
      href: s.instagramMeghaUrl,
      icon: 'ig' as const,
      h: 'Instagram · Megha',
      t: `${s.instagramMeghaHandle} · ${stats.instagramMeghaFollowers} followers`,
      cta: 'Profile dekho →',
    },
    {
      href: s.facebookUrl,
      icon: 'fb' as const,
      h: 'Facebook',
      t: `Artwala Academy · ${stats.facebookFollowers} followers`,
      cta: 'Page dekho →',
    },
    {
      href: s.googleUrl,
      icon: 'g' as const,
      h: 'Google',
      t: 'Search "Artwala Academy", reviews padho',
      cta: 'Google pe dekho →',
    },
  ];
  const nose = (
    <div>
      <div className="play">▶</div>
      <b>{stats.noseReelViews} views wali Nose reel</b>Link aane pe yahan
    </div>
  );
  const sketch = (
    <div>
      <div className="play">▶</div>
      <b>Sketching Class · {stats.sketchClassViews} views</b>YouTube thumbnail + link
    </div>
  );
  return (
    <section id="verify" className="tint">
      <div className="in">
        <div className="sec-head">
          <span className="kicker">Don&apos;t trust us. Verify us.</span>
          <h2 className="rv">Proof of Our Credibility 💯</h2>
          <p className="rv">Hamare handles khud check karo 👇</p>
        </div>
        <div className="verify">
          {cards.map((c, i) => (
            <a
              className="vcard rv"
              style={d(i)}
              href={c.href}
              target="_blank"
              rel="noopener noreferrer"
              key={c.h}
            >
              <span className="h">
                <Icon id={c.icon} />
                {c.h}
              </span>
              <span>{c.t}</span>
              <em>{c.cta}</em>
            </a>
          ))}
        </div>
        <div className="t-grid" style={{ marginTop: 18 }}>
          {media.noseReelUrl ? (
            <VideoEmbed
              className="ph video rv"
              url={media.noseReelUrl}
              poster={media.noseReelPosterUrl}
              title="Nose drawing reel"
              fallback={nose}
            />
          ) : (
            <div className="ph video rv">{nose}</div>
          )}
          {media.sketchClassUrl ? (
            <VideoEmbed
              className="ph video rv"
              style={d(1)}
              url={media.sketchClassUrl}
              poster={media.sketchClassPosterUrl}
              title="Free sketching class"
              fallback={sketch}
            />
          ) : (
            <div className="ph video rv" style={d(1)}>
              {sketch}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
