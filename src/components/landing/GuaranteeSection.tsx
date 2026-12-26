import type { CSSProperties } from 'react';
import Link from 'next/link';
import { JoinButton } from '@/components/shared/JoinButton';
import type { PublicBatch } from '@/features/batches/service';
import { formatINR } from '@/utils/money';

/** Guarantee pitch below the free demo class. The full conditions live on /money-back-guarantee. */
export function GuaranteeSection({ batch }: { batch: PublicBatch }) {
  const basic = batch.plans.BASIC;
  const price = basic ? formatINR(basic.amountPaise) : '';
  const points = [
    ['🛡️', `Poori ${price} fees refund, no deductions`],
    ['✏️', 'Pehli aur aakhri drawing ka seedha comparison'],
    ['👨‍🏫', '2 mentors khud aapka work check karenge'],
    ['💬', 'LIVE doubt classes, hafte mein 3 baar'],
  ];
  return (
    <section className="band" id="guarantee">
      <div className="in g-grid">
        <div className="sec-head g-head rv">
          <span className="kicker">100% Money-Back Guarantee*</span>
          <h2>
            Kuch nahi seekha? <em>To paise wapas!</em>
          </h2>
          <p>3 months achhe se practice karo. Phir bhi drawing improve nahi hui, to poori fees refund.</p>
        </div>
        <ul className="g-points rv" style={{ '--d': 1 } as CSSProperties}>
          {points.map(([icon, text]) => (
            <li key={text}>
              <span aria-hidden="true">{icon}</span>
              {text}
            </li>
          ))}
        </ul>
        <div className="g-cta rv" style={{ '--d': 2 } as CSSProperties}>
          <b>Risk hamara, growth aapki!</b>
          <JoinButton className="btn btn-main btn-wide" location="guarantee">
            Join Batch Now @ {price} →
          </JoinButton>
          <small>
            *Classwork poora karna zaroori hai. <Link href="/money-back-guarantee">T&amp;C dekhein</Link>
          </small>
        </div>
      </div>
    </section>
  );
}
