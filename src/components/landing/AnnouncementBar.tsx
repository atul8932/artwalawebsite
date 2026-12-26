import { Countdown } from '@/components/shared/Countdown';
import type { PublicBatch } from '@/features/batches/service';

export function AnnouncementBar({ batch }: { batch: PublicBatch }) {
  return (
    <div className="topbar">
      <div className="in">
        <span>
          <span className="dot" aria-hidden="true"></span>
          Enrollment closes in <Countdown className="tm" target={batch.enrollmentClosesAt} />
        </span>
      </div>
    </div>
  );
}
