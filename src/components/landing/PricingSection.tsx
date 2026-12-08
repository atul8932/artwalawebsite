import { JoinButton } from '@/components/shared/JoinButton';
import { Countdown } from '@/components/shared/Countdown';
import { SeatAvailability } from './SeatAvailability';
import type { LandingData } from '@/features/content/landing-data';
import type { PublicBatch } from '@/features/batches/service';
import { formatINR, perClassINR } from '@/utils/money';
import { IST_TIMEZONE } from '@/utils/time';

const TIER_NAME = { FOUNDING: 'Founding', LAUNCH: 'Launch', REGULAR: 'Regular' } as const;

export function accessText(days: number) {
  if (days % 30 === 0) {
    const m = days / 30;
    return `${m} month${m === 1 ? '' : 's'}`;
  }
  return `${days} days`;
}

/** "till Sunday" when the price ends within a week, else "till 14 Dec" (IST). */
function tillText(endsAt: string | null, fallback: string) {
  const end = Date.parse(endsAt ?? fallback) - 1000;
  if (!Number.isFinite(end)) return '';
  const within = end - Date.now() < 7 * 86_400_000;
  return (
    'till ' +
    new Date(end).toLocaleDateString(
      'en-IN',
      within
        ? { weekday: 'long', timeZone: IST_TIMEZONE }
        : { day: 'numeric', month: 'short', timeZone: IST_TIMEZONE },
    )
  );
}

function Ladder({ batch }: { batch: PublicBatch }) {
  return (
    <div className="ladder">
      {batch.ladder.map((s) => {
        if (s.state === 'done')
          return (
            <div className="done" key={s.tier}>
              <span>{TIER_NAME[s.tier]}</span>
              <b>{formatINR(s.amountPaise)}</b>
              <span>{s.soldOut ? 'sold out' : 'ended'}</span>
            </div>
          );
        if (s.state === 'now')
          return (
            <div className="now" key={s.tier}>
              <span>{TIER_NAME[s.tier]} · now</span>
              <b>{formatINR(s.amountPaise)}</b>
              <span>{s.tier === 'REGULAR' ? 'current' : tillText(s.endsAt, batch.enrollmentClosesAt)}</span>
            </div>
          );
        return (
          <div key={s.tier}>
            <span>{TIER_NAME[s.tier]}</span>
            <b>{formatINR(s.amountPaise)}</b>
            <span>coming</span>
          </div>
        );
      })}
    </div>
  );
}

export function PricingSection({ data }: { data: LandingData }) {
  const { batch, availability, content } = data;
  const basic = batch.plans.BASIC;
  const pro = batch.plans.PRO;
  const nowStep = batch.ladder.find((s) => s.state === 'now');
  const basicSoldOut = availability ? !availability.basicAvailable : false;
  const proSoldOut = availability ? !availability.proAvailable : false;
  return (
    <section className="band" id="pricing">
      <div className="in">
        <div className="sec-head">
          <span className="kicker">Join the next batch</span>
          <h2 className="rv">
            <span>{batch.label}</span> starts{' '}
            <span className="date-pill">
              Monday, <span>{batch.startDateText}</span>
            </span>
          </h2>
        </div>
        <div className="price-wrap">
          {basic && (
            <div className="pcard main rv">
              <div className="ptimer">
                <span>
                  {nowStep && nowStep.tier !== 'REGULAR'
                    ? `${TIER_NAME[nowStep.tier]} price ends in`
                    : 'Enrollment closes in'}
                </span>
                <Countdown className="tm" target={nowStep?.endsAt ?? batch.enrollmentClosesAt} />
              </div>
              <h3>Zero se Realistic Portrait · Basic</h3>
              <div className="pprice">
                <b>{formatINR(basic.amountPaise)}</b>
                {basic.compareAtPaise ? <s>{formatINR(basic.compareAtPaise)}</s> : null}
                <small>= sirf {perClassINR(basic.amountPaise, batch.totalClasses)} per class</small>
              </div>
              <Ladder batch={batch} />
              <ul className="incl">
                <li>{batch.totalClasses} recorded classes (every day 1 new class, Mon–Fri)</li>
                <li>LIVE doubt sessions, hafte mein 2 baar</li>
                <li>Homework upload + instant AI feedback</li>
                <li>{accessText(batch.accessDays)} course access</li>
                <li>Career clarity guidance</li>
                <li>Certificate on completion</li>
              </ul>
              {content.display.showSeatsFilled && (
                <SeatAvailability
                  label={batch.label}
                  initialFilled={availability?.filled ?? null}
                  capacity={batch.totalCapacity}
                  live={data.live}
                />
              )}
              {basicSoldOut ? (
                <button type="button" className="btn btn-main btn-wide" disabled>
                  Seats full · agla batch jaldi
                </button>
              ) : (
                <JoinButton className="btn btn-main btn-wide pulse" plan="BASIC" location="pricing_basic">
                  Join <span>{batch.label}</span> @ {formatINR(basic.amountPaise)} →
                </JoinButton>
              )}
              <div className="pay-row">
                <span>UPI</span>
                <span>GPay</span>
                <span>PhonePe</span>
                <span>Paytm</span>
                <span>Cards</span>
                <span>🔒 Razorpay secured</span>
              </div>
            </div>
          )}
          {pro && pro.active && (
            <div className="pcard pro rv" style={{ ['--d' as string]: 1 }}>
              <span className="ribbon-pro">
                {proSoldOut ? (
                  '🔥 SOLD OUT'
                ) : (
                  <>
                    🔥 ONLY <span>{batch.proCapacity}</span> SEATS
                  </>
                )}
              </span>
              <span className="pill">PRO · PERSONAL ATTENTION</span>
              <h3>
                Sirf <span>{batch.proCapacity}</span> students ka exclusive group
              </h3>
              <div className="pprice">
                <b style={{ fontSize: 38 }}>{formatINR(pro.amountPaise)}</b>
              </div>
              <ul className="incl">
                <li>Basic ka sab kuch</li>
                <li>
                  Extra <b>Pro-only LIVE classes</b>
                </li>
                <li>
                  <b>Har artwork ka personal review</b>
                </li>
                <li>Doubts pe pehli priority</li>
              </ul>
              {proSoldOut ? (
                <button type="button" className="btn btn-pro btn-wide" disabled>
                  Pro seats full
                </button>
              ) : (
                <JoinButton className="btn btn-pro btn-wide" plan="PRO" location="pricing_pro">
                  Join as Pro @ {formatINR(pro.amountPaise)} →
                </JoinButton>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
