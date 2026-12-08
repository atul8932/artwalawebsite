import type { Tx } from '@/lib/database/prisma';
import type { SiteContent } from '@/features/content/schema';

/** Indian financial year label, e.g. 2026-27 for any date between 1 Apr 2026 and 31 Mar 2027 (IST). */
export function financialYear(date: Date): string {
  const ist = new Date(date.getTime() + 330 * 60_000);
  const y = ist.getUTCFullYear();
  const start = ist.getUTCMonth() >= 3 ? y : y - 1;
  return `${start}-${String((start + 1) % 100).padStart(2, '0')}`;
}

/** Gap-free, per-financial-year sequential numbering (atomic UPSERT, safe under concurrency). */
export async function allocateInvoiceNumber(tx: Tx, prefix: string, now = new Date()): Promise<string> {
  const fy = financialYear(now);
  const key = `${prefix}/${fy}`;
  const rows = await tx.$queryRaw<{ n: number }[]>`
    INSERT INTO "InvoiceCounter" ("prefix", "next") VALUES (${key}, 2)
    ON CONFLICT ("prefix") DO UPDATE SET "next" = "InvoiceCounter"."next" + 1
    RETURNING "next" - 1 AS n`;
  const n = Number(rows[0]?.n ?? 1);
  return `${key}/${String(n).padStart(5, '0')}`;
}

export interface InvoiceSnapshot {
  version: 1;
  number: string;
  kind: 'TAX_INVOICE' | 'RECEIPT';
  issuedAt: string;
  seller: {
    brandName: string;
    legalName: string | null;
    address: string | null;
    gstin: string | null;
    email: string;
    phone: string | null;
  };
  buyer: { name: string; email: string; phone: string };
  item: { description: string; sac: string | null; amountPaise: number };
  tax: null | {
    ratePercent: number;
    taxablePaise: number;
    cgstPaise: number;
    sgstPaise: number;
    placeOfSupply: string | null;
    inclusive: boolean;
  };
  totalPaise: number;
  payment: { razorpayPaymentId: string; razorpayOrderId: string; method: string | null };
  enrollmentCode: string;
  notes: string[];
}

/**
 * Builds an immutable invoice/receipt record. A GST "Tax Invoice" is produced ONLY when GST
 * registration, GSTIN and rate are all configured by the business; otherwise a plain payment receipt.
 * No tax rate or registration is ever assumed.
 */
export function buildInvoiceSnapshot(p: {
  number: string;
  issuedAt: Date;
  content: SiteContent;
  buyer: { name: string; email: string; phone: string };
  item: { description: string; amountPaise: number };
  payment: { razorpayPaymentId: string; razorpayOrderId: string; method: string | null };
  enrollmentCode: string;
}): InvoiceSnapshot {
  const { business, tax } = p.content;
  const isTax = Boolean(tax.gstRegistered && business.gstin && tax.gstRatePercent != null);
  let taxBlock: InvoiceSnapshot['tax'] = null;
  let total = p.item.amountPaise;
  if (isTax) {
    const rate = tax.gstRatePercent!;
    let taxable: number;
    if (tax.pricesIncludeGst) {
      taxable = Math.round((p.item.amountPaise * 100) / (100 + rate));
    } else {
      taxable = p.item.amountPaise;
      total = Math.round(p.item.amountPaise * (1 + rate / 100));
    }
    const gst = total - taxable;
    const cgst = Math.floor(gst / 2);
    taxBlock = {
      ratePercent: rate,
      taxablePaise: taxable,
      cgstPaise: cgst,
      sgstPaise: gst - cgst,
      placeOfSupply: tax.placeOfSupplyState,
      inclusive: tax.pricesIncludeGst,
    };
  }
  return {
    version: 1,
    number: p.number,
    kind: isTax ? 'TAX_INVOICE' : 'RECEIPT',
    issuedAt: p.issuedAt.toISOString(),
    seller: {
      brandName: business.brandName,
      legalName: business.legalName,
      address: business.registeredAddress,
      gstin: isTax ? business.gstin : null,
      email: business.supportEmail,
      phone: business.phone,
    },
    buyer: p.buyer,
    item: {
      description: p.item.description,
      sac: isTax ? tax.sacCode : null,
      amountPaise: p.item.amountPaise,
    },
    tax: taxBlock,
    totalPaise: total,
    payment: p.payment,
    enrollmentCode: p.enrollmentCode,
    notes: isTax ? [] : ['This is a payment receipt, not a GST tax invoice.'],
  };
}
