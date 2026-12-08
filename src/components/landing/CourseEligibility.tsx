import type { CSSProperties } from 'react';

const d = (n: number) => ({ '--d': n }) as CSSProperties;
const YES = [
  'Kabhi drawing nahi ki? Zero se shuru.',
  'Phone, tablet, laptop, sab pe chalega.',
  'School, college ya job ke saath bhi.',
  'Drawing ko career banana hai.',
];

export function CourseEligibility() {
  return (
    <section className="tint">
      <div className="in">
        <div className="sec-head">
          <span className="kicker">Is this for me?</span>
          <h2 className="rv">Yeh course aapke liye hai agar...</h2>
        </div>
        <div className="fit">
          {YES.map((t, i) => (
            <div className="y rv" style={d(i)} key={t}>
              <span className="sr-only">Haan: </span>
              {t}
            </div>
          ))}
          <div className="n rv" style={d(4)}>
            <span className="sr-only">Nahi: </span>Bina practice shortcut chahiye? Not for you.
          </div>
        </div>
      </div>
    </section>
  );
}
