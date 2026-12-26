import type { CSSProperties } from 'react';
import { JoinButton } from '@/components/shared/JoinButton';
import { VideoEmbed } from '@/components/shared/VideoEmbed';
import { CountUp } from '@/components/shared/CountUp';
import { GuaranteeBanner } from './GuaranteeBanner';
import { Icon } from './IconSprite';
import type { LandingData } from '@/features/content/landing-data';
import { formatINR } from '@/utils/money';
import { dialDigits, whatsappHref } from '@/utils/phone';
import { listPricePaise } from './offer';

const d = (n: number) => ({ '--d': n }) as CSSProperties;

export function HeroSection({ data }: { data: LandingData }) {
  const { batch, content } = data;
  const basic = batch.plans.BASIC;
  const list = listPricePaise(batch);
  const proLeft = data.availability ? data.availability.proRemaining : batch.proCapacity;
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
          <span className="kicker rv">3-month guided portrait program</span>
          <h1 className="rv" style={d(1)}>
            Sirf {batch.totalClasses} Classes mein <em>Zero se Realistic Portrait</em> 🎨
          </h1>
          <p className="lead rv" style={d(2)}>
            No art background needed. Pencil pakadna bhi nahi aata? Perfect, yahin se shuru karenge.
          </p>
          <div className="chips rv" style={d(3)}>
            <span className="chip">🎥 {batch.totalClasses} recorded + live classes</span>
            <span className="chip">🔴 LIVE doubts 3×/week</span>
            <a className="chip pro" href="#pricing">
              ⭐ Pro: only <span>{proLeft}</span> seats left
            </a>
          </div>
          <div className="rv" style={{ ...d(4), display: 'flex', flexDirection: 'column', gap: 6 }}>
            <GuaranteeBanner className="mbg-hero" />
            <JoinButton className="btn btn-main btn-wide pulse" location="hero">
              Join Batch Now @ {basic ? formatINR(basic.amountPaise) : ''} →
            </JoinButton>
            <span className="micro">
              {list && basic ? (
                <>
                  <s>{formatINR(list)}</s> <b>{formatINR(basic.amountPaise)}</b> · Only for first{' '}
                  {batch.totalCapacity} students ·{' '}
                </>
              ) : null}
              ✓ UPI / Card &nbsp; ✓ Instant access
            </span>
          </div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, minWidth: 0 }}>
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
                {/* WhatsApp glyph: Material Design Icons (community), MIT licence. WhatsApp is a trademark of WhatsApp LLC. */}
                <svg className="wa-logo" viewBox="0 0 100 100" width="40" height="40" aria-hidden="true">
                  <defs>
                    <radialGradient id="waDisc" cx=".35" cy=".25" r=".95">
                      <stop offset="0" stopColor="#8df5a3" />
                      <stop offset=".5" stopColor="#25d366" />
                      <stop offset="1" stopColor="#0f8a3f" />
                    </radialGradient>
                    <linearGradient id="waRim" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0" stopColor="#c9fbd5" />
                      <stop offset=".5" stopColor="#25d366" />
                      <stop offset="1" stopColor="#0b6b30" />
                    </linearGradient>
                    <linearGradient id="waGloss" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0" stopColor="#fff" stopOpacity=".75" />
                      <stop offset="1" stopColor="#fff" stopOpacity="0" />
                    </linearGradient>
                    <filter id="waLift" x="-30%" y="-30%" width="160%" height="170%">
                      <feDropShadow
                        dx="0"
                        dy="2.4"
                        stdDeviation="1.4"
                        floodColor="#06381a"
                        floodOpacity=".55"
                      />
                    </filter>
                  </defs>
                  <ellipse cx="50" cy="93" rx="30" ry="5" fill="#000" opacity=".25" />
                  <circle cx="50" cy="48" r="46" fill="url(#waRim)" />
                  <circle cx="50" cy="48" r="39.5" fill="url(#waDisc)" />
                  <ellipse cx="50" cy="26" rx="29" ry="15" fill="url(#waGloss)" />
                  <path
                    filter="url(#waLift)"
                    fill="#fff"
                    transform="translate(18 16.5) scale(2.7)"
                    d="M16.75,13.96C17,14.09 17.16,14.16 17.21,14.26C17.27,14.37 17.25,14.87 17,15.44C16.8,16 15.76,16.54 15.3,16.56C14.84,16.58 14.83,16.92 12.34,15.83C9.85,14.74 8.35,12.08 8.23,11.91C8.11,11.74 7.27,10.53 7.31,9.3C7.36,8.08 8,7.5 8.26,7.26C8.5,7 8.77,6.97 8.94,7H9.41C9.56,7 9.77,6.94 9.96,7.45L10.65,9.32C10.71,9.45 10.75,9.6 10.66,9.76L10.39,10.17L10,10.59C9.88,10.71 9.74,10.84 9.88,11.09C10,11.35 10.5,12.18 11.2,12.87C12.11,13.75 12.91,14.04 13.15,14.17C13.39,14.31 13.54,14.29 13.69,14.13L14.5,13.19C14.69,12.94 14.85,13 15.08,13.08L16.75,13.96M12,2C17.52,2 22,6.48 22,12C22,17.52 17.52,22 12,22C10.03,22 8.2,21.43 6.65,20.45L2,22L3.55,17.35C2.57,15.8 2,13.97 2,12C2,6.48 6.48,2 12,2M12,4C7.58,4 4,7.58 4,12C4,13.72 4.54,15.31 5.46,16.61L4.5,19.5L7.39,18.54C8.69,19.46 10.28,20 12,20C16.42,20 20,16.42 20,12C20,7.58 16.42,4 12,4Z"
                  />
                </svg>
                <b className="wa-number">{waLabel}</b>
              </a>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
