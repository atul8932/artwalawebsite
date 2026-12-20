# Email, WhatsApp and receipts

After an enrollment is confirmed, two persistent jobs are created (`NotificationJob`, one per channel,
unique per enrollment). They are sent right after the response and retried by `/api/cron/jobs`
(1 min, 2 min, 4 min … up to 6 h; 6 attempts, then `DEAD` and visible in admin). A notification problem
never cancels a valid enrollment. Status `SENT` means the provider **accepted** the message;
`DELIVERED` is set only when WhatsApp reports delivery.

## Email (Resend)

1. Create an account at https://resend.com, add and verify your sending domain (DNS records).
2. Create an API key → `RESEND_API_KEY`. Set `EMAIL_FROM="Artwala Academy <hello@yourdomain>"`.
3. The email (Hinglish) contains: enrollment ID, plan, amount, batch & start date, app links, login
   instructions, support contact and a **signed receipt download link** (valid 180 days).
   Retries reuse an `Idempotency-Key`, so a student never gets duplicates.

## WhatsApp (official WhatsApp Business Platform / Cloud API)

1. Meta Business account → WhatsApp → add phone number → get **Phone number ID** and a **permanent
   access token** (System User) → `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_ACCESS_TOKEN`.
2. Create a **Utility** template (category "Utility", language e.g. English) with exactly 5 variables,
   for example:

   > Namaste {{1}}! 🎉 Aapka Artwala Academy enrollment confirm ho gaya.
   > Enrollment ID: {{2}} · Plan: {{3}} · Amount: {{4}}
   > Class 1 Monday, {{5}} ko unlock hogi. Artwala Academy app download karke isi number se login karo.

   Variables are filled as: name, enrollment ID, plan, amount, start date. Put the template name in
   `WHATSAPP_TEMPLATE_ENROLLMENT` and its language code in `WHATSAPP_TEMPLATE_LANGUAGE`.
3. Delivery status (optional): in the Meta app → Webhooks, callback URL
   `https://<domain>/api/webhooks/whatsapp`, verify token = `WHATSAPP_VERIFY_TOKEN`, subscribe to
   `messages`; set `WHATSAPP_APP_SECRET` so signatures are verified.
4. Marketing messages: only to leads with **marketing consent = yes** (filter in *Admin → Leads*), and
   only with approved marketing templates.

## Students' WhatsApp group

Set `WHATSAPP_GROUP_URL` (e.g. `https://chat.whatsapp.com/…`) and the "WhatsApp group join karo" button
appears on the payment-success screen and the `/enroll/status` page — only after a confirmed payment.
The link is never in the public page; it is returned by the private status API. Anything that is not an
https WhatsApp link is ignored. Leave it empty to hide the button. It is read at runtime: change it on
Render and restart, no rebuild needed.

## Receipts / GST invoices

* Numbering: `AW/2026-27/00001` — per Indian financial year, gap-free, safe under concurrency.
* Without GST configured you get a **payment receipt** (clearly says it is not a tax invoice).
* To issue **GST tax invoices**: in *Admin → Content → Tax* tick `gstRegistered`, enter `gstRatePercent`,
  `sacCode`, `placeOfSupplyState`, and your GSTIN under *Business*. Confirm the rate, SAC and
  intra/inter-state treatment with your CA — the app never assumes them. Each invoice stores an
  immutable snapshot, so later setting changes don't alter issued invoices.
* Download: signed link in the email/success screen, or *Admin → Students/Payments → Receipt*.
