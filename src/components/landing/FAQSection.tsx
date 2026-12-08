import type { SiteContent } from '@/features/content/schema';

/** Native <details> accordion — works without JavaScript and is keyboard/screen-reader accessible. */
export function FAQSection({ faqs }: { faqs: SiteContent['faqs'] }) {
  return (
    <section>
      <div className="in">
        <div className="sec-head">
          <span className="kicker">FAQ</span>
          <h2 className="rv">Aapke sawaal, hamare jawab</h2>
        </div>
        <div id="faq">
          {faqs.map((f) => (
            <details key={f.q}>
              <summary>{f.q}</summary>
              <div className="acc-body">{f.a}</div>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
