# Media, videos, analytics and Search Console

## Images and videos

* **Manage everything in *Admin → Photos & videos*** (see ADMIN.md). Uploaded files are checked by
  their **content** (magic bytes), not their name: JPG, PNG, WebP, GIF, AVIF, MP4, MOV and WebM only;
  SVG/HTML and anything else is refused. Limits: `MEDIA_MAX_IMAGE_MB` (10) and `MEDIA_MAX_VIDEO_MB` (200).
* **Where files are stored:** with Cloudinary configured, uploads go to Cloudinary (below). Otherwise they
  are saved on the server in `MEDIA_LOCAL_DIR` (default `storage/uploads/<year>/<month>/<random>.ext`,
  ignored by git) and served from `/media/...` with long-lived caching and video seeking (HTTP Range).
  Back up that folder together with the database. On Vercel the disk is temporary, so local uploads are
  disabled there — use Cloudinary or paste links.
* **Easiest for long videos:** upload to YouTube (public or unlisted) and paste the link in
  *Admin → Photos & videos*. The site shows the original placeholder box with a ▶ (or your poster image) and loads the
  privacy-enhanced YouTube player (`youtube-nocookie.com`) only when tapped. YouTube handles adaptive
  bitrate streaming.
* **Cloudinary (optional, enables upload buttons in admin):** create an account → Dashboard → set
  `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`. Uploads go directly from the
  admin's browser to Cloudinary with a server-generated signature that restricts folder and file types
  (images: jpg/png/webp/avif up to 8 MB; videos: mp4/mov/webm up to 200 MB). Images are then served with
  automatic AVIF/WebP, quality and width transforms.
* Student artwork and testimonials appear only when **published** and (for artwork) **consent confirmed**.
  Until real assets exist, the original placeholder boxes (same size) are shown — nothing is invented.

## Google Analytics 4

1. Create a GA4 property → Web data stream → copy the Measurement ID (`G-…`) → `NEXT_PUBLIC_GA_MEASUREMENT_ID`.
2. Visitors see a small cookie notice; GA loads only after **Accept**.
3. Events sent: `page_view`, `begin_checkout`, `join_now_clicked`, `select_plan`,
   `enrollment_form_submitted`, `payment_initiated`, `payment_failed`, `payment_cancelled`, `purchase`
   (once per enrollment ID, only after server confirmation), `enrollment_completed`, `hero_video_play`,
   `demo_video_play`, `testimonial_play`. No names, phone numbers or emails are ever sent.
4. In GA4 → Admin → Events, mark `purchase` as a key event (conversion).
5. UTM parameters (`utm_source/medium/campaign/content/term`) are captured on landing (first touch),
   stored on the lead, and visible/exportable in *Admin → Leads*.

## Meta Pixel (optional)

Set `NEXT_PUBLIC_META_PIXEL_ID`. Loads only after consent. Maps to `PageView`, `ViewContent`, `Lead`,
`InitiateCheckout`, `Purchase` (with `eventID` = enrollment ID for de-duplication if you later add the
Conversions API).

## Google Search Console

1. Add a **Domain** property and verify via DNS (recommended), or a URL-prefix property with the HTML tag
   (`GOOGLE_SITE_VERIFICATION=<content value>`).
2. Submit `https://yourdomain/sitemap.xml`.
3. Structured data present: Organization (EducationalOrganization), Course with Offers, FAQPage, and
   BreadcrumbList on policy pages. Check with Google's Rich Results Test. Structured data makes pages
   *eligible* for rich results; Google decides whether to show them. No rating/review markup is emitted.
4. Admin, payment-status, API and offline pages are `noindex` and disallowed in `robots.txt`; staging
   and preview deployments disallow everything.
