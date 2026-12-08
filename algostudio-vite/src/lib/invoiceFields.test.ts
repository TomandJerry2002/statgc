// Account vs browser copy of invoice details (migration 18). "Browser copy" = what this device stored
// last time: the form's me/pay plus any leftovers still waiting for "Use them" / "Discard".
import { describe, expect, it } from 'vitest';
import { applyLeftovers, mergeDetails, pendingLeftovers, type Leftover } from '@/lib/invoiceFields';

const form = (pay: Record<string, string> = {}, me: Record<string, string> = {}) => ({
  me: { address: '', state: '', pan: '', gstin: '', sac: '', sig: '', ...me },
  pay: { name: '', bank: '', acct: '', ifsc: '', swift: '', upi: '', ...pay },
});
const account = (cols: Record<string, string | null>, savedAt: string | null) => ({
  address: null, state: null, pan: null, gstin: null, sac_code: null, signature_png: null,
  payout_account_name: null, payout_bank_name: null, payout_account_number: null,
  payout_ifsc: null, payout_swift: null, payout_upi: null, ...cols, billing_saved_at: savedAt,
});
const SAVED = '2026-12-08T10:00:00Z';

/** One load: merge, work out pending leftovers, and return what this browser would store afterwards. */
function load(stored: { me: any; pay: any; browserOnly?: Leftover[] | null }, acc: ReturnType<typeof account>, fromBrowser = true) {
  const m = mergeDetails(stored, acc, fromBrowser);
  const browserOnly = pendingLeftovers(m.leftovers, stored.browserOnly, acc);
  return { me: m.me, pay: m.pay, browserOnly };
}

describe('never saved to the account (billing_saved_at null): works as before', () => {
  it("fills the account's empty fields from this browser, with no note", () => {
    const r = load(form({ acct: '50100234567890', ifsc: 'HDFC0001234' }), account({ payout_ifsc: 'SBIN0000001' }, null));
    expect(r.pay.acct).toBe('50100234567890');   // browser-only detail kept, uploaded on the next save
    expect(r.pay.ifsc).toBe('SBIN0000001');      // account value wins where it has one
    expect(r.browserOnly).toBeNull();
  });
  it('with no account details at all (before migration 15), the form is untouched', () => {
    const f = form({ upi: 'riya@okhdfc' });
    expect(mergeDetails(f, null, true)).toEqual({ ...f, leftovers: [] });
  });
});

describe('saved to the account: the account wins, empty fields included', () => {
  it("an old copy in another browser doesn't come back; it waits in the note instead", () => {
    const r = load(form({ acct: '50100234567890', ifsc: 'HDFC0001234' }), account({ payout_ifsc: 'HDFC0001234' }, SAVED));
    expect(r.pay.acct).toBe('');
    expect(r.browserOnly).toEqual([{ group: 'pay', key: 'acct', label: 'Account number', value: '50100234567890' }]);
  });
  it('a different value in the browser loses to the account without a note', () => {
    const r = load(form({ ifsc: 'HDFC0001234' }), account({ payout_ifsc: 'ICIC0009876' }, SAVED));
    expect(r.pay.ifsc).toBe('ICIC0009876');
    expect(r.browserOnly).toBeNull();
  });
  it('defaults that were never saved in this browser (e.g. the prefilled name) are not leftovers', () => {
    const r = load(form({ name: 'Riya Sharma' }), account({}, SAVED), false);
    expect(r.pay.name).toBe('');
    expect(r.browserOnly).toBeNull();
  });
});

describe('clearing a field', () => {
  it("on this device: the local copy is cleared too, and it stays cleared on the next load", () => {
    // Before: account and browser both had the UPI ID. The creator clears it: the form (and so this
    // browser's stored copy) holds '' and the save sets the account field to null.
    const afterClear = { ...form({ upi: '' }), browserOnly: null };
    const acc = account({}, SAVED);
    const next = load(afterClear, acc);
    expect(next.pay.upi).toBe('');
    expect(next.browserOnly).toBeNull();
  });
  it("on another device: that device's old copy is not restored", () => {
    const otherDevice = { ...form({ upi: 'riya@okhdfc' }), browserOnly: null };
    const next = load(otherDevice, account({}, SAVED));
    expect(next.pay.upi).toBe('');
    expect(next.browserOnly?.map(l => l.key)).toEqual(['upi']);
  });
});

describe('the note: Use them / Discard', () => {
  const acc = account({}, SAVED);
  const first = load({ ...form({ acct: '50100234567890' }), browserOnly: null }, acc);

  it('stays until the creator decides (it is stored with the browser copy)', () => {
    // The form now holds the account's empty value, so the old value lives only in browserOnly.
    const again = load({ me: first.me, pay: first.pay, browserOnly: first.browserOnly }, acc);
    expect(again.browserOnly).toEqual(first.browserOnly);
  });
  it("Discard removes this browser's copy, so the note doesn't come back", () => {
    const discarded = { me: first.me, pay: first.pay, browserOnly: null };  // what the browser stores after Discard
    const again = load(discarded, acc);
    expect(again.browserOnly).toBeNull();
    expect(again.pay.acct).toBe('');
    expect(JSON.stringify(discarded)).not.toContain('50100234567890');
  });
  it('Use them puts the values back in the form (the normal save then uploads them)', () => {
    const used = applyLeftovers({ me: first.me, pay: first.pay }, first.browserOnly);
    expect(used.pay.acct).toBe('50100234567890');
  });
  it('a leftover the account has meanwhile filled in (e.g. from another device) is dropped', () => {
    const filledLater = account({ payout_account_number: '99998888777766' }, SAVED);
    const again = load({ me: first.me, pay: first.pay, browserOnly: first.browserOnly }, filledLater);
    expect(again.browserOnly).toBeNull();
    expect(again.pay.acct).toBe('99998888777766');
  });
});
