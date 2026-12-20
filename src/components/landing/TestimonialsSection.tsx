import { TestimonialCarousel } from './TestimonialCarousel';
import type { PublicTestimonial } from '@/features/content/service';
import type { SiteContent } from '@/features/content/schema';

export function TestimonialsSection({
  items,
  content,
}: {
  items: PublicTestimonial[];
  content: SiteContent;
}) {
  const { googleRating, googleReviewCount } = content.stats;
  const hasRating = googleRating != null && googleReviewCount != null;
  return (
    <section>
      <div className="in">
        <div className="sec-head">
          <span className="kicker">Students ki zubaani</span>
          <h2 className="rv">Unse suno jo yeh course kar chuke hain</h2>
        </div>
        <TestimonialCarousel items={items} />
        <p className="swipe-hint">← Swipe karke aur dekho →</p>
        <p className="rv" style={{ marginTop: 16, color: 'var(--muted)' }}>
          {hasRating ? (
            <>
              ⭐ Google rating:{' '}
              <b style={{ color: 'var(--ink)' }}>
                {googleRating} · {googleReviewCount} reviews
              </b>{' '}
              ·{' '}
            </>
          ) : null}
          <a href={content.social.googleUrl} target="_blank" rel="noopener noreferrer">
            🔍 Search Artwala on Google →
          </a>
        </p>
      </div>
    </section>
  );
}
