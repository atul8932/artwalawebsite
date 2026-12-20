import { JoinButton } from '@/components/shared/JoinButton';
import { Countdown } from '@/components/shared/Countdown';
import type { PublicBatch } from '@/features/batches/service';
import { formatINR } from '@/utils/money';

export function FinalCTA({ batch }: { batch: PublicBatch }) {
  const basic = batch.plans.BASIC;
  return (
    <section className="band final">
      <div className="in">
        <span className="kicker">
          <span>{batch.label}</span> · closes in{' '}
          <Countdown className="tm" target={batch.enrollmentClosesAt} />
        </span>
        <h2 className="rv">{batch.totalClasses} classes baad, aapki pehli realistic portrait 🎨</h2>
        <JoinButton className="btn btn-main pulse" style={{ minWidth: 280 }} location="final_cta">
          Join Batch Now @ {basic ? formatINR(basic.amountPaise) : ''} →
        </JoinButton>
      </div>
    </section>
  );
}
