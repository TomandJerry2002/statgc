/**
 * India creators with foreign clients (Phase 4d, migration 21): LUT status per financial year, FIRA and fees on
 * foreign receipts, and export invoices sent without IGST while no LUT was on file. Planning help only.
 *
 * Financial years are April–March, as integers: 2026 = FY 2026–27 (same as invoice numbers and gst_luts.fy_start).
 */
import { fyStart, fyLabel } from './barter';
import { OUTSIDE_INDIA_STATE } from './region';

export const EXPORT_NOTE = 'Planning help, not tax or legal advice: confirm with your CA.';

/** A receipt counts as foreign when the deal isn't in rupees or the brand is outside India. */
export const isForeign = (x: { currency: string; brandCountry?: string | null; brandState?: string | null }) =>
  x.currency !== 'INR' || (!!x.brandCountry && x.brandCountry !== 'IN') || x.brandState === OUTSIDE_INDIA_STATE;

/**
 * Rupees per unit of the deal's currency, from what reached the bank. Fees in the deal's currency are taken before
 * conversion (a PayPal or wire fee), so only amount − fees was converted; fees in rupees come off after. Null for
 * rupee deals or without INR credited.
 */
export const effectiveRate = (amount: number, currency: string, creditedInr: number | null | undefined, fees?: number | null, feesCurrency?: string | null) => {
  const converted = amount - (fees && feesCurrency === currency ? fees : 0);
  return currency !== 'INR' && creditedInr && converted > 0 ? creditedInr / converted : null;
};

/** Fees in rupees: INR fees as they are; fees in the deal's currency at that payment's own effective rate; else null (can't convert yet). */
export function feesInInr(r: { amount: number; currency: string; fees?: number | null; feesCurrency?: string | null; creditedInr?: number | null }): number | null {
  if (r.fees == null || !r.feesCurrency) return 0;
  if (r.feesCurrency === 'INR') return r.fees;
  const rate = r.feesCurrency === r.currency ? effectiveRate(r.amount, r.currency, r.creditedInr, r.fees, r.feesCurrency) : null;
  return rate ? r.fees * rate : null;
}

export type ExportReceipt = {
  id: string; date: string; amount: number; currency: string; brand: string; project: string;
  fira?: string | null; fees?: number | null; feesCurrency?: string | null; creditedInr?: number | null;
};
export type Lut = { fy: number; arn?: string | null; filedOn?: string | null };
export type Skip = { invoice: string; issuedOn: string; fy: number; billedTo?: string | null };

export type ExportSummary = {
  fy: number; label: string;
  lut: Lut | null;                                   // the LUT for this year, if on file
  receipts: ExportReceipt[];                         // foreign receipts received in this year
  missingFira: ExportReceipt[];                      // of those, FIRA not yet received
  creditedInr: number;                               // INR credited, over the receipts that have it
  feesInr: number;                                   // fees converted to rupees
  unconverted: ExportReceipt[];                      // fees in a foreign currency on receipts without INR credited
  openSkips: Skip[];                                 // invoices without IGST in a year that has no LUT (any year, not just this one)
  lateSkips: Skip[];                                 // the year has a LUT, but it was filed after the invoice: not covered, kept in view
};

/** Everything the Exports card shows for one financial year. Open skips are listed across all years until their LUT is entered. */
export function exportSummary(fy: number, receipts: ExportReceipt[], luts: Lut[], skips: Skip[]): ExportSummary {
  const inYear = receipts.filter(r => fyStart(r.date) === fy).sort((a, b) => a.date.localeCompare(b.date));
  const withLut = new Set(luts.map(l => l.fy));
  let feesInr = 0; const unconverted: ExportReceipt[] = [];
  for (const r of inYear) { const f = feesInInr(r); if (f == null) unconverted.push(r); else feesInr += f; }
  return {
    fy, label: fyLabel(fy), lut: luts.find(l => l.fy === fy) || null, receipts: inYear,
    missingFira: inYear.filter(r => !r.fira),
    creditedInr: inYear.reduce((a, r) => a + (r.creditedInr || 0), 0),
    feesInr: Math.round(feesInr * 100) / 100, unconverted,
    openSkips: skips.filter(s => !withLut.has(s.fy)).sort((a, b) => a.issuedOn.localeCompare(b.issuedOn)),
    // A LUT only covers exports on or after its filed date; earlier ones may need condonation, so they stay listed.
    lateSkips: skips.filter(s => withLut.has(s.fy) && !lutCovers(luts.find(l => l.fy === s.fy), s.issuedOn)).sort((a, b) => a.issuedOn.localeCompare(b.issuedOn)),
  };
}

/** Years worth offering in the card: this one, plus any with foreign receipts, LUTs or skips, newest first. */
export const exportYears = (today: string, receipts: { date: string }[], luts: Lut[], skips: Skip[]) =>
  [...new Set([fyStart(today), ...receipts.map(r => fyStart(r.date)), ...luts.map(l => l.fy), ...skips.map(s => s.fy)])].sort((a, b) => b - a);

/** Whether a LUT filed on a date covers an invoice issued on another: filed on or before it, in the same financial year. */
export const lutCovers = (lut: Lut | null | undefined, issuedOn: string) =>
  !!lut && fyStart(issuedOn) === lut.fy && (!lut.filedOn || lut.filedOn <= issuedOn);

/**
 * Export invoice from a GST-registered India creator (Phase 4e). With a LUT that covers the invoice date: no IGST and
 * the LUT endorsement. Without one: IGST by default; the creator can switch it off, and then the invoice is recorded
 * (igst_skips) so the Exports card reminds them until that year's LUT is entered.
 */
export function exportInvoice(x: { issue: string; luts: Lut[]; igstOn: boolean; rate: number; currency: string; extra: string; date: (iso: string) => string }) {
  const fy = fyStart(x.issue), lut = x.luts.find(l => l.fy === fy) || null, covered = lutCovers(lut, x.issue);
  const igst = !covered && x.igstOn;
  // Plain words for a creator who has never heard of a LUT (Phase 4e, rewritten for beginners).
  const why = lut && !covered
    ? `Your LUT for ${fyLabel(fy)} was filed on ${x.date(lut.filedOn!)}, after this invoice's date, so it doesn't cover this invoice.`
    : `You haven't added a LUT for ${fyLabel(fy)}. A LUT (Letter of Undertaking) is a free yearly form on the GST portal that lets you bill brands outside India without GST.`;
  return {
    covered, igst, recordSkip: !covered && !x.igstOn, lutArn: covered ? lut!.arn || '' : '',
    note: { lut: covered, lutArn: covered ? lut!.arn : null, igst, currency: x.currency },
    // The choice and its explanation; null when a LUT covers the invoice.
    choice: covered ? null : {
      on: x.igstOn,
      warn: x.igstOn
        ? `${why} Without it, GST rules say you add ${x.rate}% IGST (${x.extra} here) to the invoice. You can claim that tax back later as a refund, so you don't need to lower your fee.`
        : `${why} Only skip IGST if you've already filed your LUT and just haven't added it here. FlowGC will remind you to add it.`,
    },
  };
}

/**
 * An IGST-charged export invoice in a foreign currency also states the taxable value and the IGST in rupees, at the
 * RBI reference rate for the invoice date (the creator enters it). Returns the line, or '' when not needed or no rate yet.
 * Wording to be confirmed with a CA.
 */
export function inrEquivalent(x: { currency: string; taxable: number; igst: number; rate: number | null; date: string }): string {
  if (x.currency === 'INR' || !x.rate || !(x.rate > 0)) return '';
  // 'INR', not '₹': the PDF's note font has no rupee sign, and the code is unambiguous on a tax document.
  const inr = (n: number) => 'INR ' + (Math.round(n * x.rate! * 100) / 100).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `Equivalent in INR at ${x.rate} INR per ${x.currency} (RBI reference rate, ${x.date}): taxable value ${inr(x.taxable)}, IGST ${inr(x.igst)}.`;
}

/** The rate as typed: a positive number with up to 4 decimals, or null. */
export const rbiRate = (v: string | number | null | undefined) => { const n = Number(String(v ?? '').replace(/[,\s₹]/g, '')); return Number.isFinite(n) && n > 0 && n < 100000 ? Math.round(n * 10000) / 10000 : null; };
