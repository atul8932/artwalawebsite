import 'server-only';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import type { InvoiceSnapshot } from './snapshot';

const inr = (paise: number) =>
  'INR ' + (paise / 100).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Renders an invoice snapshot to PDF. Standard PDF fonts have no ₹ glyph, so amounts use "INR". */
export async function renderInvoicePdf(s: InvoiceSnapshot): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle(`${s.kind === 'TAX_INVOICE' ? 'Tax Invoice' : 'Receipt'} ${s.number}`);
  doc.setAuthor(s.seller.brandName);
  const page = doc.addPage([595.28, 841.89]); // A4
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const purple = rgb(0.157, 0, 0.247);
  const muted = rgb(0.4, 0.35, 0.45);
  let y = 790;
  const text = (
    t: string,
    x: number,
    opts: { size?: number; f?: typeof font; color?: ReturnType<typeof rgb> } = {},
  ) => {
    // strip characters outside WinAnsi to avoid encoding errors
    const safe = t.replace(/[^\x20-\x7E -ÿ]/g, '');
    page.drawText(safe, {
      x,
      y,
      size: opts.size ?? 10,
      font: opts.f ?? font,
      color: opts.color ?? rgb(0.12, 0.06, 0.17),
    });
  };
  const line = () => {
    page.drawLine({
      start: { x: 50, y: y + 6 },
      end: { x: 545, y: y + 6 },
      thickness: 0.6,
      color: rgb(0.92, 0.89, 0.94),
    });
  };

  page.drawRectangle({ x: 0, y: 800, width: 595.28, height: 42, color: rgb(0.992, 0.722, 0) });
  y = 815;
  text('ARTWALA ACADEMY', 50, { size: 16, f: bold, color: purple });
  y = 760;
  text(s.kind === 'TAX_INVOICE' ? 'TAX INVOICE' : 'PAYMENT RECEIPT', 50, {
    size: 18,
    f: bold,
    color: purple,
  });
  y -= 22;
  text(`No: ${s.number}`, 50);
  text(
    `Date: ${new Date(s.issuedAt).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', year: 'numeric' })}`,
    350,
  );
  y -= 16;
  text(`Enrollment ID: ${s.enrollmentCode}`, 50);
  y -= 30;

  text('From', 50, { f: bold });
  text('Billed to', 320, { f: bold });
  y -= 16;
  const sellerLines = [
    s.seller.legalName ?? s.seller.brandName,
    ...(s.seller.address?.split(/\n|, /) ?? []),
    s.seller.gstin ? `GSTIN: ${s.seller.gstin}` : null,
    s.seller.email,
    s.seller.phone,
  ].filter(Boolean) as string[];
  const buyerLines = [s.buyer.name, s.buyer.email, '+91 ' + s.buyer.phone].filter(Boolean) as string[];
  const rows = Math.max(sellerLines.length, buyerLines.length);
  for (let i = 0; i < rows; i++) {
    if (sellerLines[i]) text(sellerLines[i]!.slice(0, 48), 50, { color: muted });
    if (buyerLines[i]) text(buyerLines[i]!.slice(0, 48), 320, { color: muted });
    y -= 14;
  }
  y -= 20;
  text('Description', 50, { f: bold });
  if (s.item.sac) text('SAC', 380, { f: bold });
  text('Amount', 470, { f: bold });
  y -= 8;
  line();
  y -= 14;
  text(s.item.description.slice(0, 60), 50);
  if (s.item.sac) text(s.item.sac, 380);
  text(inr(s.tax ? s.tax.taxablePaise : s.item.amountPaise), 470);
  y -= 22;
  if (s.tax) {
    text(`CGST @ ${s.tax.ratePercent / 2}%`, 320);
    text(inr(s.tax.cgstPaise), 470);
    y -= 16;
    text(`SGST @ ${s.tax.ratePercent / 2}%`, 320);
    text(inr(s.tax.sgstPaise), 470);
    y -= 16;
    if (s.tax.placeOfSupply) {
      text(`Place of supply: ${s.tax.placeOfSupply}`, 50, { color: muted });
      y -= 16;
    }
  }
  line();
  y -= 14;
  text('Total paid', 320, { f: bold });
  text(inr(s.totalPaise), 470, { f: bold });
  y -= 36;
  text(`Payment: Razorpay ${s.payment.method ? '(' + s.payment.method + ')' : ''}`, 50, { color: muted });
  y -= 14;
  text(`Payment ID: ${s.payment.razorpayPaymentId}   Order ID: ${s.payment.razorpayOrderId}`, 50, {
    color: muted,
    size: 9,
  });
  y -= 28;
  for (const n of s.notes) {
    text(n, 50, { color: muted, size: 9 });
    y -= 14;
  }
  text('Computer-generated document; no signature required.', 50, { color: muted, size: 9 });
  return doc.save();
}
