import type { EnrollmentEmailPayload } from './enqueue';

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

export function enrollmentEmail(p: EnrollmentEmailPayload) {
  const subject = `🎉 Welcome to Artwala Academy · Enrollment ID ${p.enrollmentCode}`;
  const appLines = [
    p.appLinks.android ? `<a href="${esc(p.appLinks.android)}">Android app</a>` : null,
    p.appLinks.ios ? `<a href="${esc(p.appLinks.ios)}">iPhone app</a>` : null,
    p.appLinks.web ? `<a href="${esc(p.appLinks.web)}">Web app</a>` : null,
  ].filter(Boolean);
  const html = `<!doctype html><html><body style="margin:0;background:#f8f4fb;font-family:Arial,Helvetica,sans-serif;color:#1e0f2b">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" style="max-width:520px;background:#fff;border-radius:16px;overflow:hidden">
<tr><td style="background:#28003f;color:#fff;padding:20px 24px;font-size:20px;font-weight:bold"><span style="background:#fdb800;color:#28003f;border-radius:6px;padding:2px 7px">ART</span> WALA ACADEMY</td></tr>
<tr><td style="padding:24px">
<h1 style="font-size:22px;margin:0 0 12px">🎉 Welcome, ${esc(p.name)}!</h1>
<p style="margin:0 0 16px;line-height:1.6">Aapka seat confirm ho gaya hai. Neeche aapki details hain:</p>
<table role="presentation" width="100%" style="background:#f8f4fb;border-radius:12px;padding:12px;font-size:15px;line-height:1.8">
<tr><td>Enrollment ID</td><td align="right"><b>${esc(p.enrollmentCode)}</b></td></tr>
<tr><td>Course</td><td align="right">Zero se Realistic Portrait · ${esc(p.planName)}</td></tr>
<tr><td>Batch</td><td align="right">${esc(p.batchLabel)} · Monday, ${esc(p.startDateText)}</td></tr>
<tr><td>Amount paid</td><td align="right"><b>${esc(p.amountText)}</b></td></tr>
</table>
<h2 style="font-size:17px;margin:20px 0 8px">Ab bas 3 kaam:</h2>
<ol style="margin:0;padding-left:20px;line-height:1.8">
<li>Artwala Academy app download karo${appLines.length ? ': ' + appLines.join(' · ') : ''}</li>
<li>${esc(p.loginInstructions)}</li>
<li>Class 1 Monday, ${esc(p.startDateText)} ko unlock hogi</li>
</ol>
<p style="margin:20px 0"><a href="${esc(p.invoiceUrl)}" style="display:inline-block;background:#fdb800;color:#28003f;font-weight:bold;text-decoration:none;padding:12px 18px;border-radius:10px">Receipt / invoice download karo</a></p>
<p style="font-size:13px;color:#665a73;line-height:1.6">Koi sawaal? Email: ${esc(p.supportEmail)}${p.supportPhone ? ' · WhatsApp: ' + esc(p.supportPhone) : ''}</p>
</td></tr></table></td></tr></table></body></html>`;
  const text = [
    `Welcome, ${p.name}! Aapka seat confirm ho gaya hai.`,
    `Enrollment ID: ${p.enrollmentCode}`,
    `Course: Zero se Realistic Portrait · ${p.planName}`,
    `Batch: ${p.batchLabel} · Monday, ${p.startDateText}`,
    `Amount paid: ${p.amountText}`,
    '',
    '1. Artwala Academy app download karo',
    `2. ${p.loginInstructions}`,
    `3. Class 1 Monday, ${p.startDateText} ko unlock hogi`,
    '',
    `Receipt: ${p.invoiceUrl}`,
    `Support: ${p.supportEmail}`,
  ].join('\n');
  return { subject, html, text };
}

/**
 * WhatsApp template body parameters, in order. The approved template in WhatsApp Manager must have
 * exactly these 5 variables, e.g.:
 * "Namaste {{1}}! 🎉 Aapka Artwala Academy enrollment confirm ho gaya. Enrollment ID: {{2}}. Plan: {{3}}.
 *  Amount: {{4}}. Class 1 Monday, {{5}} ko unlock hogi. App download karke isi number se login karo."
 */
export function enrollmentWhatsAppParams(p: EnrollmentEmailPayload): string[] {
  return [p.name, p.enrollmentCode, p.planName, p.amountText, p.startDateText];
}
