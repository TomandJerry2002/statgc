import { describe, expect, it } from 'vitest';
import { estimatedTaxQuarters, federalHolidays, k1099ByPlatform, necByBrand, necThreshold, nextEstimatedTax, nextTaxBusinessDay, receivedBetween, taxFormFor, taxFormStatus, w8benLapses, type TaxReceipt } from '@/lib/tax';

describe('US federal holidays', () => {
  it('2026, with 4 July (a Saturday) observed on Friday 3 July', () => {
    expect(federalHolidays(2026)).toEqual(['2026-01-01', '2026-01-19', '2026-02-16', '2026-05-25', '2026-06-19',
      '2026-07-03', '2026-09-07', '2026-10-12', '2026-11-11', '2026-11-26', '2026-12-25']);
  });
  it('2027: Christmas (Saturday) observed 24 Dec, and New Year 2028 (Saturday) observed 31 Dec 2027', () => {
    const h = federalHolidays(2027);
    expect(h).toContain('2027-12-24');
    expect(h).toContain('2027-12-31');
    expect(federalHolidays(2028)).not.toContain('2027-12-31');
  });
});

describe('IRS deadlines move past weekends and holidays', () => {
  it('a business day stays put', () => expect(nextTaxBusinessDay('2026-04-15')).toBe('2026-04-15'));
  it('Saturday → Monday', () => expect(nextTaxBusinessDay('2026-08-15')).toBe('2026-08-17'));
  it('DC Emancipation Day: 15 Apr 2022 (observed holiday) → Monday 18 Apr', () => expect(nextTaxBusinessDay('2022-04-15')).toBe('2022-04-18'));
  it('DC Emancipation Day: 15 Apr 2023 (Saturday) → Tuesday 18 Apr', () => expect(nextTaxBusinessDay('2023-04-15')).toBe('2023-04-18'));
  it('15 Jan 2029 is Martin Luther King Jr. Day → 16 Jan', () => expect(nextTaxBusinessDay('2029-01-15')).toBe('2029-01-16'));
});

describe('quarterly estimated tax', () => {
  it('2026 periods and due dates', () => {
    expect(estimatedTaxQuarters(2026)).toEqual([
      { label: 'Q1 2026', from: '2026-01-01', to: '2026-03-31', due: '2026-04-15' },
      { label: 'Q2 2026', from: '2026-04-01', to: '2026-05-31', due: '2026-06-15' },
      { label: 'Q3 2026', from: '2026-06-01', to: '2026-08-31', due: '2026-09-15' },
      { label: 'Q4 2026', from: '2026-09-01', to: '2026-12-31', due: '2027-01-15' },
    ]);
  });
  it('past due dates that moved: 16 Sep 2024, 16 Jun 2025, 18 Jan 2028 (Saturday, then MLK Day)', () => {
    expect(estimatedTaxQuarters(2024)[2].due).toBe('2024-09-16');
    expect(estimatedTaxQuarters(2025)[1].due).toBe('2025-06-16');
    expect(estimatedTaxQuarters(2027)[3].due).toBe('2028-01-18');
  });
  it('the next payment: due day itself counts, then rolls to the next quarter', () => {
    expect(nextEstimatedTax('2026-12-09').label).toBe('Q4 2026');
    expect(nextEstimatedTax('2027-01-15').label).toBe('Q4 2026');
    expect(nextEstimatedTax('2027-01-16').label).toBe('Q1 2027');
    expect(nextEstimatedTax('2026-04-16')).toMatchObject({ label: 'Q2 2026', due: '2026-06-15' });
  });
});

const r = (brandId: string, amount: number, date: string, method = 'ACH', currency = 'USD'): TaxReceipt => ({ brandId, amount, currency, date, method });

describe('1099-NEC', () => {
  it('threshold: $600 through 2025, $2,000 from 2026, later years marked as estimates', () => {
    expect(necThreshold(2024)).toEqual({ amount: 600, estimated: false });
    expect(necThreshold(2025)).toEqual({ amount: 600, estimated: false });
    expect(necThreshold(2026)).toEqual({ amount: 2000, estimated: false });
    expect(necThreshold(2027)).toEqual({ amount: 2000, estimated: true });
  });
  it('per brand and year, USD only, platform payments left out, "at least" the threshold', () => {
    const list = [r('a', 1500, '2026-03-01'), r('a', 500, '2026-11-01', 'Zelle'), r('a', 9000, '2025-12-31'),
      r('b', 1999, '2026-05-01'), r('b', 5000, '2026-05-02', 'PayPal'), r('c', 300000, '2026-01-01', 'Bank transfer', 'INR')];
    expect(necByBrand(list, 2026)).toEqual([{ brandId: 'a', total: 2000, expected: true }, { brandId: 'b', total: 1999, expected: false }]);
    expect(necByBrand(list, 2025)).toEqual([{ brandId: 'a', total: 9000, expected: true }]);
  });
});

describe('1099-K', () => {
  it('per platform; more than $20,000 AND more than 200 payments', () => {
    const many = Array.from({ length: 201 }, (_, i) => r('a', 100, '2026-06-01', i % 2 ? 'PayPal' : 'paypal'));
    expect(k1099ByPlatform(many, 2026)).toEqual([{ method: 'PayPal', total: 20100, count: 201, reportable: true }]);
    const big = [r('a', 50000, '2026-06-01', 'Stripe')];
    expect(k1099ByPlatform(big, 2026)).toEqual([{ method: 'Stripe', total: 50000, count: 1, reportable: false }]);
    expect(k1099ByPlatform([r('a', 100, '2026-06-01')], 2026)).toEqual([]);
  });
});

it('received in a period: USD only, both ends included', () => {
  const list = [r('a', 100, '2026-09-01'), r('a', 200, '2026-12-31'), r('a', 400, '2027-01-01'), r('a', 800, '2026-10-01', 'ACH', 'INR')];
  expect(receivedBetween(list, '2026-09-01', '2026-12-31')).toBe(300);
});

describe('W-9 / W-8BEN', () => {
  const f = (iso: string) => iso;   // dates as-is, to keep the expectations readable
  it('which form: US creator + US (or unset) brand → W-9; India creator + US brand → W-8BEN; otherwise none', () => {
    expect(taxFormFor('US', 'US')).toBe('w9');
    expect(taxFormFor('US', '')).toBe('w9');
    expect(taxFormFor('US', 'IN')).toBeNull();
    expect(taxFormFor('IN', 'US')).toBe('w8ben');
    expect(taxFormFor('IN', '')).toBeNull();
    expect(taxFormFor('IN', 'GB')).toBeNull();
  });
  it('a W-8BEN signed in 2026 lapses at the end of 2029, whatever the day it was signed', () => {
    expect(w8benLapses('2026-01-01')).toBe('2029-12-31');
    expect(w8benLapses('2026-12-31')).toBe('2029-12-31');
  });
  it('W-8BEN: valid, then "resend soon" in the last 90 days, then lapsed', () => {
    expect(taxFormStatus('w8ben', '2026-03-01', '2029-10-01', f)).toMatchObject({ tone: 'ok', badge: '' });
    expect(taxFormStatus('w8ben', '2026-03-01', '2029-10-02', f)).toMatchObject({ tone: 'soon', badge: 'W-8BEN: resend soon' });
    expect(taxFormStatus('w8ben', '2026-03-01', '2029-12-31', f)).toMatchObject({ tone: 'soon' });
    expect(taxFormStatus('w8ben', '2026-03-01', '2030-01-01', f)).toMatchObject({ tone: 'lapsed', badge: 'W-8BEN lapsed' });
  });
  it('W-9 never lapses; no form → nothing; form without a date → asks for it', () => {
    expect(taxFormStatus('w9', '2020-01-01', '2035-01-01', f)).toMatchObject({ tone: 'ok', badge: '' });
    expect(taxFormStatus(null, '2026-01-01', '2026-06-01', f)).toBeNull();
    expect(taxFormStatus('w8ben', null, '2026-06-01', f)).toMatchObject({ tone: 'missing' });
  });
});
