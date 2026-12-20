import { JoinButton } from '@/components/shared/JoinButton';
import { JoinedCount, SeatsLeft } from './SeatCounters';
import type { LandingData } from '@/features/content/landing-data';
import { formatINR, perClassINR } from '@/utils/money';
import { listPricePaise } from './offer';

export function accessText(days: number) {
  if (days % 30 === 0) {
    const m = days / 30;
    return `${m} month${m === 1 ? '' : 's'}`;
  }
  return `${days} days`;
}

export function PricingSection({ data }: { data: LandingData }) {
  const { batch, availability } = data;
  const basic = batch.plans.BASIC;
  const pro = batch.plans.PRO;
  const list = listPricePaise(batch);
  const proLeft = availability ? availability.proRemaining : batch.proCapacity;
  const snapshot = availability
    ? {
        filled: availability.filled,
        totalCapacity: batch.totalCapacity,
        basicJoined: availability.basicJoined ?? null,
        proJoined: availability.proJoined ?? null,
      }
    : null;
  const basicSoldOut = availability ? !availability.basicAvailable : false;
  const proSoldOut = availability ? !availability.proAvailable : false;
  return (
    <section className="band" id="pricing">
      <div className="in">
        <div className="sec-head">
          <span className="kicker">Join the batch now</span>
          <h2 className="rv">
            <span>{batch.label}</span> starts{' '}
            <span className="date-pill">
              {batch.startWeekday}, <span>{batch.startDateText}</span>
            </span>
          </h2>
        </div>
        <div className="price-wrap">
          {basic && (
            <div className="pcard main rv">
              <SeatsLeft initial={snapshot} live={data.live} />
              <h3>Zero se Realistic Portrait · Basic</h3>
              <div className="pprice">
                <b>{formatINR(basic.amountPaise)}</b>
                {list ? <s>{formatINR(list)}</s> : null}
                <small>= sirf {perClassINR(basic.amountPaise, batch.totalClasses)} per class</small>
                <span className="only100">Only for first {batch.totalCapacity} students</span>
                <JoinedCount initial={snapshot} live={data.live} plan="BASIC" />
              </div>
              <ul className="incl">
                <li>{batch.totalClasses} recorded + live classes</li>
                <li>LIVE doubt sessions, hafte mein 3 baar</li>
                <li>Homework upload + instant AI feedback</li>
                <li>{accessText(batch.accessDays)} course access</li>
                <li>Career clarity guidance</li>
                <li>Certificate on completion</li>
              </ul>
              {basicSoldOut ? (
                <button type="button" className="btn btn-main btn-wide" disabled>
                  Seats full · agla batch jaldi
                </button>
              ) : (
                <JoinButton className="btn btn-main btn-wide pulse" plan="BASIC" location="pricing_basic">
                  Join Batch Now @ {formatINR(basic.amountPaise)} →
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
                    🔥 ONLY <span>{proLeft}</span> SEATS LEFT
                  </>
                )}
              </span>
              <span className="pill">PRO · PERSONAL ATTENTION</span>
              <h3>
                Sirf <span>{batch.proCapacity}</span> students ka exclusive group
              </h3>
              <div className="pprice">
                <b style={{ fontSize: 38 }}>{formatINR(pro.amountPaise)}</b>
                <JoinedCount initial={snapshot} live={data.live} plan="PRO" />
              </div>
              <ul className="incl">
                <li>Basic ka sab kuch</li>
                <li>
                  Extra Pro-only LIVE classes
                </li>
                <li>
                  <b>Har artwork ka personal review</b>
                </li>
                <li>
                  <b>Doubts pe pehli priority</b>
                </li>
                <li>
                  <b>Personal Whatsapp Support</b>
                </li>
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
