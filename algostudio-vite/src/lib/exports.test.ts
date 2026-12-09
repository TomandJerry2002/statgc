import { describe, expect, it } from 'vitest';
import { effectiveRate, exportInvoice, exportSummary, exportYears, feesInInr, inrEquivalent, isForeign, lutCovers, rbiRate, type ExportReceipt } from '@/lib/exports';

const r = (id: string, date: string, amount: number, extra: Partial<ExportReceipt> = {}): ExportReceipt =>
  ({ id, date, amount, currency: 'USD', brand: 'Acme', project: 'Reel', ...extra });

describe('foreign receipts', () => {
  it('foreign = not in rupees, or the brand is outside India', () => {
    expect(isForeign({ currency: 'USD' })).toBe(true);
    expect(isForeign({ currency: 'INR', brandCountry: 'US' })).toBe(true);
    expect(isForeign({ currency: 'INR', brandState: '96' })).toBe(true);
    expect(isForeign({ currency: 'INR', brandCountry: 'IN', brandState: '27' })).toBe(false);
    expect(isForeign({ currency: 'INR' })).toBe(false);
  });
  it('effective rate from INR credited; none for rupee deals or without it', () => {
    expect(effectiveRate(1000, 'USD', 83250)).toBe(83.25);
    // A $10 fee taken before conversion: only $990 was converted.
    expect(effectiveRate(1000, 'USD', 83250, 10, 'USD')).toBeCloseTo(84.0909, 4);
    // Fees in rupees come off after conversion: the rate uses the full amount.
    expect(effectiveRate(1000, 'USD', 83250, 450, 'INR')).toBe(83.25);
    expect(effectiveRate(1000, 'USD', null)).toBeNull();
    expect(effectiveRate(1000, 'INR', 1000)).toBeNull();
  });
  it('fees: INR as is, deal currency at that payment\'s rate, otherwise not convertible yet', () => {
    expect(feesInInr({ amount: 1000, currency: 'USD', fees: 450, feesCurrency: 'INR' })).toBe(450);
    expect(feesInInr({ amount: 1000, currency: 'USD', fees: 10, feesCurrency: 'USD', creditedInr: 83250 })).toBeCloseTo(840.91, 2);   // $10 × (83,250 ÷ 990)
    expect(feesInInr({ amount: 1000, currency: 'USD', fees: 10, feesCurrency: 'USD' })).toBeNull();
    expect(feesInInr({ amount: 1000, currency: 'USD', fees: 10, feesCurrency: 'EUR', creditedInr: 83000 })).toBeNull();
    expect(feesInInr({ amount: 1000, currency: 'USD' })).toBe(0);
  });
});

describe('export summary for a financial year', () => {
  const receipts = [
    r('a', '2026-03-31', 500, { fira: '2026-04-10', fees: 300, feesCurrency: 'INR', creditedInr: 41000 }),   // FY 2025-26
    r('b', '2026-04-01', 1000, { fees: 10, feesCurrency: 'USD', creditedInr: 99000 }),                         // FY 2026-27, no FIRA; $990 converted at ₹100
    r('c', '2026-11-20', 2000, { fira: '2026-12-01', fees: 25, feesCurrency: 'USD' }),                         // no INR credited
    r('d', '2027-03-31', 400, { fees: 200, feesCurrency: 'INR', creditedInr: 33000 }),                         // FY 2026-27, no FIRA
  ];
  const skips = [
    { invoice: 'INV/25-26/004', issuedOn: '2025-12-09', fy: 2025, billedTo: 'Acme' },
    { invoice: 'INV/26-27/002', issuedOn: '2026-06-01', fy: 2026, billedTo: 'Acme' },
  ];
  it('splits by April–March, lists missing FIRAs, totals INR credited and fees, flags unconvertible fees', () => {
    const s = exportSummary(2026, receipts, [], skips);
    expect(s.label).toBe('FY 2026–27');
    expect(s.receipts.map(x => x.id)).toEqual(['b', 'c', 'd']);
    expect(s.missingFira.map(x => x.id)).toEqual(['b', 'd']);
    expect(s.creditedInr).toBe(132000);
    expect(s.feesInr).toBe(1200);   // $10 × ₹100 + ₹200
    expect(s.unconverted.map(x => x.id)).toEqual(['c']);
    expect(s.lut).toBeNull();
    expect(s.openSkips.map(x => x.invoice)).toEqual(['INV/25-26/004', 'INV/26-27/002']);
  });
  it('a LUT for a year resolves that year\'s skips only; the rows themselves are untouched', () => {
    const s = exportSummary(2026, receipts, [{ fy: 2026, arn: 'AD29', filedOn: '2026-03-20' }], skips);
    expect(s.lut).toMatchObject({ fy: 2026 });
    expect(s.openSkips.map(x => x.invoice)).toEqual(['INV/25-26/004']);
    expect(exportSummary(2026, receipts, [{ fy: 2026 }, { fy: 2025 }], skips).openSkips).toEqual([]);
    expect(skips).toHaveLength(2);
  });
  it('years offered: this one plus any with data, newest first', () => {
    expect(exportYears('2026-12-09', receipts, [{ fy: 2024 }], skips)).toEqual([2026, 2025, 2024]);
  });
  it('a LUT covers an invoice only from its filed date, within its year', () => {
    const lut = { fy: 2026, filedOn: '2026-05-01' };
    expect(lutCovers(lut, '2026-05-01')).toBe(true);
    expect(lutCovers(lut, '2026-04-20')).toBe(false);   // exported before filing
    expect(lutCovers(lut, '2027-04-02')).toBe(false);   // next year
    expect(lutCovers({ fy: 2026 }, '2026-04-02')).toBe(true);   // no filed date recorded
    expect(lutCovers(null, '2026-06-01')).toBe(false);
  });
});

describe('export invoice (Phase 4e)', () => {
  const base = { rate: 18, currency: 'USD', extra: '$180', date: (d: string) => d };
  it('a LUT covering the date: no IGST, the endorsement, no switch, nothing recorded', () => {
    const e = exportInvoice({ ...base, issue: '2026-06-01', luts: [{ fy: 2026, arn: 'AD29', filedOn: '2026-04-02' }], igstOn: true });
    expect(e).toMatchObject({ covered: true, igst: false, recordSkip: false, choice: null, note: { lut: true, lutArn: 'AD29' } });
  });
  it('no LUT: IGST by default with the refund note; switched off, the invoice is recorded', () => {
    const on = exportInvoice({ ...base, issue: '2026-06-01', luts: [], igstOn: true });
    expect(on).toMatchObject({ covered: false, igst: true, recordSkip: false, note: { igst: true, currency: 'USD' } });
    expect(on.choice!.warn).toContain('add 18% IGST ($180 here)');
    expect(on.choice!.warn).toContain('claim that tax back later as a refund');
    const off = exportInvoice({ ...base, issue: '2026-06-01', luts: [], igstOn: false });
    expect(off).toMatchObject({ igst: false, recordSkip: true });
    expect(off.choice!.warn).toContain("Only skip IGST if you've already filed your LUT");
  });
  it('a LUT filed after the invoice date does not cover it, and says so', () => {
    const e = exportInvoice({ ...base, issue: '2026-04-20', luts: [{ fy: 2026, filedOn: '2026-05-01' }], igstOn: true });
    expect(e).toMatchObject({ covered: false, igst: true });
    expect(e.choice!.warn).toContain("filed on 2026-05-01, after this invoice's date, so it doesn't cover");
  });
  it('a LUT for another year does not count', () => {
    expect(exportInvoice({ ...base, issue: '2027-04-02', luts: [{ fy: 2026 }], igstOn: true }).covered).toBe(false);
  });
});

describe('late LUT and the INR line', () => {
  const skips = [
    { invoice: 'INV/26-27/001', issuedOn: '2026-04-20', fy: 2026 },
    { invoice: 'INV/26-27/002', issuedOn: '2026-06-01', fy: 2026 },
  ];
  it('a LUT filed after an invoice does not clear it: it moves to the late list; one filed before clears it', () => {
    const s = exportSummary(2026, [], [{ fy: 2026, filedOn: '2026-05-01' }], skips);
    expect(s.openSkips).toEqual([]);
    expect(s.lateSkips.map(k => k.invoice)).toEqual(['INV/26-27/001']);
    expect(exportSummary(2026, [], [{ fy: 2026, filedOn: '2026-04-01' }], skips).lateSkips).toEqual([]);
    expect(exportSummary(2026, [], [{ fy: 2026 }], skips).lateSkips).toEqual([]);   // no filed date recorded: treated as covering
  });
  it('INR equivalent at the entered rate; nothing for rupee invoices or without a rate', () => {
    expect(inrEquivalent({ currency: 'USD', taxable: 1000, igst: 180, rate: 84.1234, date: '9 Dec 2026' }))
      .toBe('Equivalent in INR at 84.1234 INR per USD (RBI reference rate, 9 Dec 2026): taxable value INR 84,123.40, IGST INR 15,142.21.');
    expect(inrEquivalent({ currency: 'INR', taxable: 1000, igst: 180, rate: 1, date: 'x' })).toBe('');
    expect(inrEquivalent({ currency: 'USD', taxable: 1000, igst: 180, rate: null, date: 'x' })).toBe('');
  });
  it('rate as typed', () => {
    expect(rbiRate('84.1234')).toBe(84.1234);
    expect(rbiRate('₹ 84.12345')).toBe(84.1235);
    expect(rbiRate('')).toBeNull();
    expect(rbiRate('0')).toBeNull();
    expect(rbiRate('abc')).toBeNull();
  });
});
