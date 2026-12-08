import type { CSSProperties } from 'react';

const d = (n: number) => ({ '--d': n }) as CSSProperties;

export function HybridLearningSection() {
  return (
    <section>
      <div className="in">
        <div className="sec-head">
          <span className="kicker">Hybrid model</span>
          <h2 className="rv">Recorded Classes + LIVE Doubt Sessions</h2>
        </div>
        <div className="hyb">
          <div className="hcard rec rv" style={d(0)}>
            <span className="pill">RECORDED</span>
            <span className="big" aria-hidden="true">
              🎥
            </span>
            <h3>Apne time pe class lo</h3>
            <p>Sabke paas har time free nahi hota. Subah 6 baje ho ya raat 11 baje, apne time pe class lo.</p>
            <ul className="ticks">
              <li>Every day 1 new class unlock (Mon–Fri)</li>
              <li>Pause, rewind, jitni baar chaho</li>
              <li>Any device: phone, tablet, laptop, kahin bhi</li>
            </ul>
          </div>
          <div className="hcard live rv" style={d(1)}>
            <span className="pill red">● LIVE</span>
            <span className="big" aria-hidden="true">
              🙋
            </span>
            <h3>Doubts? Live poochho</h3>
            <p className="q">
              &quot;Sirf video dekhne hain to YouTube se seekh lete. Doubts kahan poochenge?&quot;
            </p>
            <div className="ans">
              <b className="t">✅ Isiliye LIVE Q&amp;A classes, hafte mein 2 baar</b>
              <ul>
                <li>Apne doubts live poochho, apna kaam camera pe dikhao aur apna work check karao</li>
                <li>
                  Class attend nahi kar paaye? <b>Recording bhi milegi</b>
                </li>
              </ul>
            </div>
          </div>
        </div>
        <div className="extras rv">
          <span>📸 Homework upload</span>
          <span>🤖 Instant AI feedback</span>
          <span>👥 Batch community</span>
          <span>🎓 Certificate</span>
        </div>
      </div>
    </section>
  );
}
