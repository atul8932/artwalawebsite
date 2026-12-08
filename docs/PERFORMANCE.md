# Performance report (measured, not assumed)

## Test conditions

* Production build (`next build`, Next.js 16.5, React 19.3, Turbopack), served by `next start` on the
  same machine as the browser (so network latency to a CDN is **not** represented).
* Lighthouse 13 (npm), headless Chrome, default **mobile** profile (Moto G Power emulation, 4× CPU
  slowdown, simulated slow 4G) and the **desktop** preset. Date: 8 Dec 2026.
* `APP_ENV=production`, database + Redis local, no analytics IDs, no videos configured (placeholders).

## Results

| Run | Performance | Accessibility | Best Practices | SEO | LCP | CLS | TBT |
|---|---|---|---|---|---|---|---|
| Mobile #1 | 89 | 96 | 100 | 100 | 1.3 s | 0.027 | 430 ms |
| Mobile #2 | 94 | 96 | 100 | 100 | 1.3 s | 0.027 | 290 ms |
| Mobile #3 | 88 | 96 | 100 | 100 | 1.3 s | 0.018 | 450 ms |
| Desktop (staging build) | 99 | 96 | 96* | 66* | 0.3 s | 0.013 | 90 ms |

\* staging builds deliberately send `noindex`/`Disallow` (SEO) — production builds score 100/100.
TTFB for the HTML: 10–60 ms locally (static ISR page).

**Targets:** LCP ≤ 2.5 s ✅, CLS ≤ 0.1 ✅, SEO 100 ✅, Best Practices 100 ✅ (prod), Accessibility 96 ✅,
Performance 95+ on mobile ❌ (88–94; desktop 99 ✅). INP was not measured in the lab — track it in
production with Vercel Speed Insights or GA4 Web Vitals.

## Where the mobile time goes

Main-thread breakdown (mobile, 4× slowdown): Style & Layout ≈ 2.2 s, Other ≈ 2.3 s, Script evaluation
≈ 1.0 s. With **all JavaScript blocked** the page still spends ~1.4 s in style/layout and ~0.7 s in
rendering — that cost comes from the original design itself (large single page, ~15 infinite CSS
animations: marquee, button shine and pulse, conic-gradient border spin on the Pro card, floating hero
glow, blinking dot, wiggles), which we were asked to preserve exactly. JS adds ~150–300 ms of blocking
(React hydration of the page + Next.js runtime).

Optimisations already applied: static HTML at the edge, self-hosted fonts (only the subsets used are
downloaded via `unicode-range`), no render-blocking third-party scripts, analytics only after consent and
`lazyOnload`, Razorpay script loaded only on Pay, checkout code (Zod + form + payment logic, ~49 KB gz)
split out and downloaded only after the first user interaction, click-to-load videos, Cloudinary
`f_auto,q_auto` responsive images, a single shared countdown timer, IntersectionObserver-driven
animations, off-screen marquee paused, `prefers-reduced-motion` honoured.

**If you want 95+ on mobile**, the remaining levers are design decisions for the owner: pause the
always-on decorative animations until the visitor scrolls (button shine/pulse, Pro border spin, hero
glow), or replace the conic-gradient border animation with a static gradient.

## Bundle analysis (landing page, gzipped)

| Asset | Size | Notes |
|---|---|---|
| HTML | 17 KB | fully server-rendered content |
| CSS | 7.4 KB | the original stylesheet + additions |
| JS (initial, total) | ~189 KB | ≈157 KB is Next.js + React runtime; **app code ≈ 32 KB** (countdown, join buttons, carousel, sticky bar, toast, reveal controller, consent) |
| JS (checkout, lazy) | ~49 KB | Zod, React Hook Form, payment flow — not part of the initial load |
| Fonts | ~20–30 KB per used weight/subset | only latin + ₹ glyph subsets are fetched in practice |

Largest contributors to load time: (1) the Next.js/React runtime chunk (~73 KB gz), (2) style/layout of
the animated design, (3) fonts. Run `npm run analyze` (Next's built-in analyzer) for an interactive treemap.

## How to re-measure

```bash
APP_ENV=production NEXT_PUBLIC_APP_URL=https://example.com npm run build && npm start
npx lighthouse http://localhost:3000/ --view                # mobile
npx lighthouse http://localhost:3000/ --preset=desktop --view
```

Real-user numbers on the deployed domain (Vercel Speed Insights / PageSpeed Insights field data) matter
more than lab scores — check them a week after launch.
