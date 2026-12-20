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
            <div className="wa-card rv" style={d(4)}>
              <p>Agar aapko doubt hai to aap WhatsApp pe msg kar sakte ho!</p>
              <a
                className="wa-btn"
                href={waQuery}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Message us on WhatsApp ${waLabel}`}
              >
                WhatsApp: {waLabel} →
              </a>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
