# Intentional differences from the original HTML

The landing page reuses the original CSS **verbatim** (`src/app/globals.css`, between the
"ORIGINAL STYLES" markers) and the same markup/classes. Automated comparison (Playwright, same browser,
frozen clock, reduced motion) shows **≤0.031 % of pixels differ** at all 13 widths (320 → 2560 px) with
identical page heights; the remaining pixels are anti-aliasing and the masked live values listed below.

Every change below was required for truthfulness, consent, security, accessibility or real functionality.

| # | Where | Original | Now | Why |
|---|---|---|---|---|
| 1 | Checkout step 1 | Marketing consent checkbox **pre-ticked** | Unticked, labelled "(Optional)" | Consent must be opt-in and separate from transactional messages (DPDP Act / Meta policy) |
| 2 | Checkout step 1 | — | New required checkbox: accept Terms, Refund & Privacy Policy (links) | Needed for payment gateway compliance and enforceable terms; same visual style as the consent row |
| 3 | Checkout step 2 | Static "₹1,499" | Price, batch and name come from the server | Truthful pricing; amount can't be tampered |
| 4 | Checkout step 2 | "GST invoice email pe aayega" | Same text when GST is configured, otherwise "Payment receipt email pe aayega" | Don't promise a GST invoice without a GST registration |
| 5 | Checkout | Pay jumped straight to the welcome screen | Real Razorpay; pending / failed / cancelled / needs-review messages in the same sheet using the existing `.sum`/`.note-sm` look | Never show a fake success |
| 6 | Welcome step | "…bhej diye gaye hain" (have been sent) | "…bheje ja rahe hain" (are being sent); adds Enrollment ID + receipt link | Messages are sent after confirmation; we can't claim delivery in advance |
| 7 | Seats line | "[x]/200 seats filled" (placeholder) | Real count of **paid** enrollments ("–" if unknown); can be hidden in admin | No fake scarcity |
| 8 | Price ladder | Founding ₹999 box only via a manual flag | Shown only if a founding price really exists for the batch (running or sold out) | Truthful pricing |
| 9 | Pricing buttons | Always "Join" | "Seats full" (disabled) when a plan is genuinely sold out | Real availability |
| 10 | Dates/countdown | Computed in the browser each visit | From the batch stored in the database (same Sunday-23:59-IST rule by default) | Same for everyone, survives refresh, can't be faked |
| 11 | Footer | "GSTIN: [add] · Registered address: [add] · Phone: [add]" | Real values from admin; missing items shown in amber outside production, **hidden in production** | Don't publish placeholders |
| 12 | Testimonials | "⭐ Google rating: [rating] · [reviews count]" | Real values from admin; line hidden in production until set | No fabricated ratings |
| 13 | Footer links | `#refund`, `#privacy`, `#terms`, `#contact` (dead anchors) | Real pages `/refund-policy`, `/privacy-policy`, `/terms-and-conditions`, `/contact` | Required pages |
| 14 | Logo link | `aria-label="Artwala Academy home"` | Accessible name from the visible text | WCAG 2.5.3 Label in Name |
| 15 | Various | — | Screen-reader-only text ("Haan:"/"Nahi:" on fit list, step announcements), `aria-hidden` on decorative emoji/arrow and on the duplicated marquee copy, `role="progressbar"` on the seat bar, carousel region label, focus trap & focus restore in the modal | Accessibility, invisible |
| 16 | Videos | Placeholder boxes | Same boxes; when a video URL is set, a poster + ▶ inside the box, player loads on click | Performance; design unchanged |
| 17 | Images | Placeholder boxes | Same boxes; real images fill them (`object-fit: cover`) once uploaded | Design unchanged |
| 18 | Fonts | Google Fonts CDN | Same Poppins 500–800 / Hind 400–600 files, self-hosted | Privacy, speed, no third-party request |
| 19 | Off-screen marquee | Always animating | Paused while off-screen | Battery/CPU on low-end phones |
| 20 | Cookie notice | — | Small notice (toast style) **only if GA/Meta IDs are configured** | Analytics need consent |

Not changed: section order, copy, colours, typography, spacing, animations (all honour
`prefers-reduced-motion` exactly as before), responsive breakpoints, sticky bar, toast, FAQ, carousel,
marquee, bottom-sheet (mobile) / centred (desktop) checkout.

Known design-level accessibility notes left as-is (changing them would change the design — owner's call):
the 8 px "ACADEMY" under the logo (#c48e00 on white) is low-contrast (logotypes are exempt under WCAG 1.4.3).
