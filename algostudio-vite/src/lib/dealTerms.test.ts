import { describe, expect, it } from 'vitest';
import { commissionSplit, disclosurePatch, dueDateFor, MORE_DEFAULTS, moreErrors, moreFromRow, morePatch } from '@/lib/dealTerms';

describe('payment terms: due date = invoice date + terms', () => {
  it('counts calendar days from the invoice date', () => {
    expect(dueDateFor('2026-12-08', 'receipt')).toBe('2026-12-08');
    expect(dueDateFor('2026-12-08', 'net15')).toBe('2026-12-23');
    expect(dueDateFor('2026-12-08', 'net30')).toBe('2027-01-07');
    expect(dueDateFor('2026-12-08', 'net45')).toBe('2027-01-22');
    expect(dueDateFor('2026-12-08', 'net60')).toBe('2027-02-06');
  });
  it('handles month ends and February (2028 is a leap year)', () => {
    expect(dueDateFor('2026-01-31', 'net30')).toBe('2026-03-02');
    expect(dueDateFor('2028-01-31', 'net30')).toBe('2028-03-01');
    expect(dueDateFor('2026-12-31', 'net60')).toBe('2027-03-01');
  });
});

describe('agency commission', () => {
  it('splits gross into commission and net', () => {
    expect(commissionSplit(50000, 20)).toEqual({ gross: 50000, pct: 20, commission: 10000, net: 40000 });
    expect(commissionSplit(1000, 33.33)).toEqual({ gross: 1000, pct: 33.33, commission: 333.3, net: 666.7 });
  });
  it('shows nothing when there is no commission or no amount', () => {
    expect(commissionSplit(50000, null)).toBeNull();
    expect(commissionSplit(50000, 0)).toBeNull();
    expect(commissionSplit(null, 20)).toBeNull();
  });
});

describe('form ↔ database', () => {
  it('a deal from before migration 19 reads as nothing set, disclosure off', () => {
    expect(moreFromRow({ id: 'd1', currency: 'INR' })).toEqual({ ...MORE_DEFAULTS, disclose: false });
  });
  it('reads stored values', () => {
    const m = moreFromRow({ payment_terms: 'net60', po_number: 'PO-1', kill_fee: 250, raw_footage_included: true, agency_commission_pct: 20, disclosure_default: true });
    expect(m).toMatchObject({ terms: 'net60', po: 'PO-1', killFee: '250', raw: true, commission: '20', disclose: true });
  });
  it('saving an untouched deal sends none of the new columns', () => {
    const orig = moreFromRow({});
    expect(morePatch(orig, { ...orig })).toEqual({});
  });
  it('sends only what changed, in database form', () => {
    const orig = moreFromRow({});
    const cur = { ...orig, terms: 'net30', killFee: '1,250.5', commission: '15', po: '  ' };
    expect(morePatch(orig, cur)).toEqual({ payment_terms: 'net30', kill_fee: 1250.5, agency_commission_pct: 15 });
    expect(morePatch(cur, { ...cur, terms: '' })).toEqual({ payment_terms: null });
  });
  it('turning raw footage off clears its fee', () => {
    const on = { ...moreFromRow({}), raw: true, rawFee: '150' };
    expect(morePatch(on, { ...on, raw: false })).toEqual({ raw_footage_included: false, raw_footage_fee: null });
  });
  it('checks amounts, commission range and usage dates', () => {
    const m = { ...MORE_DEFAULTS, killFee: '-5', commission: '120', usageStart: '2027-03-01' };
    expect(Object.keys(moreErrors(m, '2027-02-28')).sort()).toEqual(['commission', 'killFee', 'usageStart']);
    expect(moreErrors(MORE_DEFAULTS)).toEqual({});
  });
});

describe('planned post disclosure (Phase 3e)', () => {
  it('a post that never used disclosure sends nothing new', () => {
    expect(disclosurePatch(false, false)).toEqual({});
    expect(disclosurePatch(undefined, undefined)).toEqual({});
  });
  it('ticking sends true; unticking a ticked post sends false; keeping it ticked sends true', () => {
    expect(disclosurePatch(true, false)).toEqual({ disclosure_required: true });
    expect(disclosurePatch(false, true)).toEqual({ disclosure_required: false });
    expect(disclosurePatch(true, true)).toEqual({ disclosure_required: true });
  });
});
