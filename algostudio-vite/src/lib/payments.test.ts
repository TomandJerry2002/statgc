// Phase 2: payment methods, references and US payout details.
import { describe, expect, it } from 'vitest';
import { abaValid, DEFAULT_PAYMENT_METHOD, INVOICE_DEFAULTS, PAYMENT_METHODS, PAYMENT_REFERENCE, setShownRegion, US_PAYOUT_KEYS, US_PAYOUTS, usesIndianTax, usPayoutErrors } from '@/lib/region';
import { billingPatch, brandPatch, DETAIL_FIELDS, fieldErrors, mergeDetails, sendErrors, toggleMethod } from '@/lib/invoiceFields';

describe('recording a payment', () => {
  it("India's methods, default and UTR label are exactly as before regions", () => {
    expect(PAYMENT_METHODS.IN).toEqual(['UPI', 'Bank transfer', 'Cheque', 'Cash', 'PayPal', 'Wise', 'Other']);
    expect(DEFAULT_PAYMENT_METHOD.IN).toBe('UPI');
    expect(PAYMENT_REFERENCE.IN).toMatchObject({ label: 'UTR', placeholder: 'Reference number', prefix: 'UTR ', none: 'No UTR' });
  });
  it('US creators get US methods, and both regions always offer Other', () => {
    expect(PAYMENT_METHODS.US).toEqual(['ACH', 'Wire', 'Check', 'Zelle', 'Venmo', 'PayPal', 'Stripe', 'Other']);
    expect(PAYMENT_METHODS.US).toContain(DEFAULT_PAYMENT_METHOD.US);
    for (const r of ['IN', 'US'] as const) expect(PAYMENT_METHODS[r].at(-1)).toBe('Other');
    expect(PAYMENT_REFERENCE.US.label).toMatch(/optional/);
  });
});

describe('invoice defaults', () => {
  it("India's new-invoice defaults are the ones it always had", () => {
    expect(INVOICE_DEFAULTS.IN).toEqual({ methods: ['bank', 'upi', 'paypal'], notes: 'Thank you for the collab! Please share the UTR once the payment is made.', paper: 'A4' });
    expect(usesIndianTax('IN')).toBe(true);
  });
  it('US invoices default to US methods, US paper and no Indian tax lines', () => {
    expect(INVOICE_DEFAULTS.US.paper).toBe('Letter');
    expect(INVOICE_DEFAULTS.US.notes).not.toMatch(/UTR/);
    expect(INVOICE_DEFAULTS.US.methods.every(k => US_PAYOUTS.some(m => m.k === k))).toBe(true);
    expect(usesIndianTax('US')).toBe(false);
  });
});

describe('ABA routing numbers', () => {
  it('accepts real-format routing numbers (checksum passes)', () => {
    expect(abaValid('021000021')).toBe(true);
    expect(abaValid('011000015')).toBe(true);
    expect(abaValid('121 000 358')).toBe(true);   // spaces are ignored
  });
  it('rejects wrong length or a bad checksum', () => {
    expect(abaValid('123456789')).toBe(false);
    expect(abaValid('02100002')).toBe(false);
    expect(abaValid('')).toBe(false);
  });
  it('field errors only for filled, wrong values', () => {
    expect(usPayoutErrors({})).toEqual({});
    expect(usPayoutErrors({ usRouting: '021000021', usAcct: '000123456789', usSwift: 'chasus33' })).toEqual({});
    expect(Object.keys(usPayoutErrors({ usRouting: '123456789', usAcct: '12', usSwift: 'CHASE' })).sort())
      .toEqual(['pay.usAcct', 'pay.usRouting', 'pay.usSwift']);
  });
});

describe('US payout details stay in the browser', () => {
  it('no US payout key is an account (profiles) field', () => {
    const synced = new Set(DETAIL_FIELDS.filter(f => f[0] === 'pay').map(f => f[1]));
    for (const k of US_PAYOUT_KEYS) expect(synced.has(k)).toBe(false);
  });
  it('what gets uploaded to the account never contains US payout details', () => {
    const pay: Record<string, string> = { name: '', bank: '', acct: '', ifsc: '', swift: '', upi: '' };
    for (const k of US_PAYOUT_KEYS) pay[k] = k === 'usRouting' || k === 'usWireRouting' ? '021000021' : k === 'usAcct' ? '000123456789' : 'x' + k;
    const S = { me: { address: '', state: '', pan: '', gstReg: false, gstin: '', sac: '', sig: '' }, pay, prefix: 'INV', to: {} };
    const patch = billingPatch(S, fieldErrors(S));
    const sent = JSON.stringify(patch);
    expect(sent).not.toMatch(/021000021|000123456789|xus|xzelle|xvenmo|xcheck|xpaypal|xstripe/);
    expect(Object.keys(patch).every(k => !/^us|zelle|venmo|check|paypal|stripe/.test(k))).toBe(true);
  });
});

describe('what stops an invoice from being sent', () => {
  const errs = { 'me.pan': 'PAN is 10 characters', 'pay.ifsc': 'IFSC is 11 characters' };
  it('India: every field check, as before', () => {
    expect(sendErrors(errs, true)).toEqual(['PAN is 10 characters', 'IFSC is 11 characters']);
  });
  it("US: hidden Indian fields don't block; the prefix and US payout fields do", () => {
    expect(sendErrors(errs, false)).toEqual([]);
    expect(sendErrors({ ...errs, prefix: 'Up to 5 letters or digits' }, false, usPayoutErrors({ usRouting: '123456789' })))
      .toEqual(['Up to 5 letters or digits', 'A routing number is 9 digits; check it against your bank']);
  });
});

describe('switching region hides fields but keeps what was saved', () => {
  const IN_KEYS = ['bank', 'upi', 'paypal', 'stripe', 'wise'];
  const US_KEYS = US_PAYOUTS.map(m => m.k);
  const india = { me: { address: 'Bandra West, Mumbai', state: '27', pan: 'ABCDE1234F', gstReg: true, gstin: '27ABCDE1234F1Z5', sac: '998361', sig: '' },
    pay: { name: 'Riya Sharma', bank: 'HDFC Bank', acct: '50100234567890', ifsc: 'HDFC0001234', swift: '', upi: 'riya@okhdfc',
      usRouting: '021000021', usAcct: '000123456789', zelle: 'riya@example.com' }, prefix: 'INV', to: {} };

  it("India details are still uploaded unchanged while the creator is set to US (nothing is blanked)", () => {
    setShownRegion('IN'); const inPatch = billingPatch(india, fieldErrors(india));
    setShownRegion('US'); const usPatch = billingPatch(india, fieldErrors(india));
    setShownRegion('IN');
    expect(usPatch).toEqual(inPatch);
    expect(usPatch).toMatchObject({ pan: 'ABCDE1234F', gstin: '27ABCDE1234F1Z5', payout_ifsc: 'HDFC0001234', payout_upi: 'riya@okhdfc' });
  });
  it('loading the account never touches US payout values kept in the browser', () => {
    const account = { address: null, state: null, pan: 'ABCDE1234F', gstin: null, sac_code: null, signature_png: null, payout_account_name: null,
      payout_bank_name: null, payout_account_number: null, payout_ifsc: null, payout_swift: null, payout_upi: null, billing_saved_at: '2026-12-08T10:00:00Z' };
    const m = mergeDetails({ me: india.me, pay: india.pay }, account, true);
    expect(m.pay).toMatchObject({ usRouting: '021000021', usAcct: '000123456789', zelle: 'riya@example.com' });
  });
  it('payment methods picked under India stay picked after choosing US ones, and come back on switching to India', () => {
    let picked = ['bank', 'upi', 'paypal'];                 // ticked while in India
    picked = toggleMethod(picked, 'ach', US_KEYS);          // now US: tick ACH
    picked = toggleMethod(picked, 'zelle', US_KEYS);        //          and Zelle
    expect(picked).toEqual(expect.arrayContaining(['bank', 'upi', 'paypal', 'ach', 'zelle']));
    expect(IN_KEYS.filter(k => picked.includes(k))).toEqual(['bank', 'upi', 'paypal']);   // what India shows again
    expect(US_KEYS.filter(k => picked.includes(k))).toEqual(['ach', 'zelle', 'paypal']);  // what US shows
    expect(toggleMethod(picked, 'ach', US_KEYS)).not.toContain('ach');                    // turning one off still works
  });
});

describe('brand billing save (invoice Bill-to) and brand country', () => {
  const india = { legal: 'Leafline Naturals Private Limited', address: 'Sector 44, Gurugram', gstin: '06AAACL1234M1Z2', state: '06' };
  it("an Indian brand's save sends exactly the fields it always did (no country key)", () => {
    expect(Object.keys(brandPatch(india, {})).sort()).toEqual(['billing_address', 'gstin', 'legal_name', 'state']);
    expect(Object.keys(brandPatch({ ...india, country: '', countryOrig: '' }, {})).sort()).toEqual(['billing_address', 'gstin', 'legal_name', 'state']);
  });
  it('country is sent only when it changed', () => {
    expect(brandPatch({ ...india, state: '96', country: 'US', countryOrig: '' }, {})).toMatchObject({ country: 'US', state: '96' });
    expect('country' in brandPatch({ ...india, country: 'US', countryOrig: 'US' }, {})).toBe(false);
    expect(brandPatch({ ...india, country: '', countryOrig: 'US' }, {})).toMatchObject({ country: null });
  });
});
