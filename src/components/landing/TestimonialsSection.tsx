import { TestimonialCarousel } from './TestimonialCarousel';
import type { PublicTestimonial } from '@/features/content/service';
import type { SiteContent } from '@/features/content/schema';

export function TestimonialsSection({
  items,
  content,
  showPlaceholders,
}: {
  items: PublicTestimonial[];
  content: SiteContent;
  showPlaceholders: boolean;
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
        {(hasRating || showPlaceholders) && (
          <p className="rv" style={{ marginTop: 16, color: 'var(--muted)' }}>
            ⭐ Google rating:{' '}
            <b style={{ color: 'var(--ink)' }}>
              {hasRating
                ? `${googleRating} · ${googleReviewCount} reviews`
                : '[rating] · [reviews count] reviews'}
            </b>{' '}
            · <a href="#verify">Google pe dekho →</a>
          </p>
        )}
      </div>
    </section>
  );
}
