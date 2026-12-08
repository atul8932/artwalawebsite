const CAREERS = [
  '🎨 Illustrator',
  '👗 Fashion designer',
  '🎬 Animator',
  '📦 Product designer',
  '🏷️ Packaging designer',
  '📢 Ad / graphic designer',
  '✍️ Tattoo artist',
  '🖼️ Commission artist',
  '🏛️ Architect (NATA)',
  '🎓 NID / NIFT / UCEED',
  '👩‍🏫 Art teacher',
];

export function CareerSection() {
  return (
    <section className="tint">
      <div className="in">
        <div className="sec-head">
          <span className="kicker">Drawing se aage</span>
          <h2 className="rv">Drawing se kya-kya ban sakte ho?</h2>
        </div>
        <div className="careers rv">
          {CAREERS.map((c) => (
            <span key={c}>{c}</span>
          ))}
        </div>
        <div className="clarity rv">
          <span className="ic" aria-hidden="true">
            🧭
          </span>
          <div>
            <b>Course ke saath career clarity bhi</b>
            <p>Aage kya karna hai, kaunsa raasta sahi hai, hum guide karenge.</p>
          </div>
        </div>
      </div>
    </section>
  );
}
