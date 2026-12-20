import type { CSSProperties } from 'react';
import { JoinButton } from '@/components/shared/JoinButton';
import { VideoEmbed } from '@/components/shared/VideoEmbed';
import { CountUp } from '@/components/shared/CountUp';
import { Icon } from './IconSprite';
import type { LandingData } from '@/features/content/landing-data';
import { formatINR } from '@/utils/money';
import { dialDigits, whatsappHref } from '@/utils/phone';

const d = (n: number) => ({ '--d': n }) as CSSProperties;

export function HeroSection({ data }: { data: LandingData }) {
  const { batch, content } = data;
  const basic = batch.plans.BASIC;
  const waNumber = content.business.whatsappSupport ?? content.business.phone;
  const waDigits = dialDigits(waNumber);
  const waLabel =
    waDigits?.length === 12 && waDigits.startsWith('91')
      ? `+91 ${waDigits.slice(2, 7)} ${waDigits.slice(7)}`
      : (waNumber ?? '');
  const waQuery = whatsappHref(
    waNumber,
    'Hi, mujhe Artwala Academy ke portrait course ke baare mein jaankari chahiye.',
  );
  const heroFallback = (
    <div>
      <div className="play">▶</div>
      <b>90 sec hero video</b>Harsh camera pe → students ka pehla vs final portrait → &quot;Batch jaldi
      shuru&quot;
    </div>
  );
  return (
    <section className="band hero" id="hero">
      <div className="in">
        <div className="copy">
          <span className="kicker rv">2-month guided portrait program</span>
          <h1 className="rv" style={d(1)}>
            Sirf {batch.totalClasses} Classes mein <em>Zero se Realistic Portrait</em> 🎨
          </h1>
          <p className="lead rv" style={d(2)}>
            No art background needed. Pencil pakadna bhi nahi aata? Perfect, yahin se shuru karenge.
          </p>
          <div className="chips rv" style={d(3)}>
            <span className="chip">🎥 {batch.totalClasses} recorded classes</span>
            <span className="chip">🔴 LIVE doubts 2×/week</span>
            <a className="chip pro" href="#pricing">
              ⭐ Pro: only <span>{batch.proCapacity}</span> seats
            </a>
          </div>
          <div className="rv" style={{ ...d(4), display: 'flex', flexDirection: 'column', gap: 8 }}>
            <JoinButton className="btn btn-main btn-wide pulse" location="hero">
              Join <span>{batch.label}</span> @ {basic ? formatINR(basic.amountPaise) : ''} →
            </JoinButton>
            <span className="micro">✓ UPI / Card &nbsp; ✓ Instant access</span>
          </div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14, minWidth: 0 }}>
          {content.media.heroVideoUrl ? (
            <VideoEmbed
              className="ph video rv"
              style={d(2)}
              url={content.media.heroVideoUrl}
              poster={content.media.heroPosterUrl}
              title="Artwala Academy — course introduction"
              fallback={heroFallback}
              event="hero_video_play"
            />
          ) : (
            <div className="ph video rv" style={d(2)}>
              {heroFallback}
            </div>
          )}
          <div className="social">
            <a
              className="sc pop"
              style={d(1)}
              href={content.social.youtubeUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              <Icon id="yt" />
              <b>{content.stats.youtubeSubscribers}</b>
              <span>YouTube Subscribers</span>
            </a>
            <a
              className="sc pop"
              style={d(2)}
              href={content.social.instagramHarshUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              <Icon id="ig" />
              <b>{content.stats.instagramHarshFollowers}</b>
              <span>Instagram Followers</span>
            </a>
            <div className="sc pop" style={d(3)}>
              <Icon id="st" />
              <b>
                <CountUp to={content.stats.studentsTaught} />+
              </b>
              <span>Students Taught</span>
            </div>
          </div>
          {waQuery && (
            <div className="wa-block rv" style={d(4)}>
              <p className="wa-caption">Agar aapko doubt hai to aap WhatsApp pe msg kar sakte ho!</p>
              <a
                className="wa-banner"
                href={waQuery}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Contact us on WhatsApp ${waLabel}`}
              >
                <span className="wa-badge" aria-hidden="true">
                  <svg viewBox="0 0 100 100" width="84" height="84">
                    <defs>
                      <linearGradient id="waRing" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0" stopColor="#a6f5b1" />
                        <stop offset=".45" stopColor="#32b350" />
                        <stop offset="1" stopColor="#116328" />
                      </linearGradient>
                      <radialGradient id="waDisc" cx=".35" cy=".25" r=".95">
                        <stop offset="0" stopColor="#95f2a2" />
                        <stop offset=".5" stopColor="#27a845" />
                        <stop offset="1" stopColor="#137030" />
                      </radialGradient>
                      <linearGradient id="waGloss" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0" stopColor="#fff" stopOpacity=".8" />
                        <stop offset="1" stopColor="#fff" stopOpacity="0" />
                      </linearGradient>
                      <linearGradient id="waGlyph" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0" stopColor="#fff" />
                        <stop offset="1" stopColor="#c9ecd0" />
                      </linearGradient>
                      <filter id="waLift" x="-30%" y="-30%" width="160%" height="175%">
                        <feDropShadow
                          dx="0"
                          dy="2.6"
                          stdDeviation="1.5"
                          floodColor="#083a15"
                          floodOpacity=".6"
                        />
                      </filter>
                    </defs>
                    <circle cx="50" cy="54" r="45" fill="#0b4a1c" opacity=".45" />
                    <circle cx="50" cy="49" r="46" fill="url(#waRing)" />
                    <circle cx="50" cy="49" r="38" fill="url(#waDisc)" />
                    <ellipse cx="50" cy="27" rx="30" ry="15" fill="url(#waGloss)" />
                    <g filter="url(#waLift)" transform="translate(24.5 21) scale(2.1)">
                      <path
                        d="M12 2.2a9.8 9.8 0 0 0-8.4 14.9L2.2 21.8l4.8-1.3A9.8 9.8 0 1 0 12 2.2z"
                        fill="none"
                        stroke="url(#waGlyph)"
                        strokeWidth="1.9"
                        strokeLinejoin="round"
                      />
                      <path
                        fill="url(#waGlyph)"
                        transform="translate(5.6 5.5) scale(.55)"
                        d="M6.62 10.79c1.44 2.83 3.76 5.14 6.59 6.59l2.2-2.2c.27-.27.67-.36 1.02-.24 1.12.37 2.33.57 3.57.57.55 0 1 .45 1 1V20c0 .55-.45 1-1 1-9.39 0-17-7.61-17-17 0-.55.45-1 1-1h3.5c.55 0 1 .45 1 1 0 1.25.2 2.45.57 3.57.11.35.03.74-.25 1.02l-2.2 2.2z"
                      />
                    </g>
                  </svg>
                </span>
                <span className="wa-text">
                  <b className="wa-num">{waLabel}</b>
                </span>
              </a>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
