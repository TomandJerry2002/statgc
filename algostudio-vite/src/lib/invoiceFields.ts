/**
 * Invoice fields shared by /invoice and the mobile invoice: which fields fail their
 * check, and what gets saved to the account (profiles) and to the brand (migration 15).
 * Both screens pass their invoice in the same shape:
 *   { me: { address, state, pan, gstReg, gstin, sac, sig }, pay: { name, bank, acct, ifsc, swift, upi },
 *     prefix, to: { legal, address, gstin, state } }
 */
import { RE, tidy, check } from './gst';

// Account fields (migration 15) ← invoice state. Values that fail a check are left out (and shown as errors).
const ME_KEYS = [['address', 'address'], ['state', 'state'], ['pan', 'pan'], ['gstin', 'gstin'], ['sac', 'sac_code'], ['sig', 'signature_png']];
const PAY_KEYS = [['name', 'payout_account_name'], ['bank', 'payout_bank_name'], ['acct', 'payout_account_number'], ['ifsc', 'payout_ifsc'], ['swift', 'payout_swift'], ['upi', 'payout_upi']];
// Every field error, keyed "group.key".
export function fieldErrors(S: any): Record<string, string> {
  const e: Record<string, string> = {}, me = S.me, to = S.to, pay = S.pay;
  const set = (k: string, msg: string) => { if (msg) e[k] = msg; };
  set('me.pan', check('pan', tidy.code(me.pan)));
  set('me.gstin', check('gstin', tidy.code(me.gstin)) || (me.gstReg && !me.gstin ? "Add your GSTIN, or switch to Not registered" : ''));
  if (!e['me.gstin'] && me.gstin && me.pan && RE.pan.test(tidy.code(me.pan)) && tidy.code(me.gstin).slice(2, 12) !== tidy.code(me.pan)) set('me.pan', "This PAN doesn't match your GSTIN");
  set('me.sac', check('sac', tidy.sac(me.sac)));
  set('prefix', check('prefix', (S.prefix || '').trim()) || (!(S.prefix || '').trim() ? 'Add a prefix, like INV' : ''));
  set('to.gstin', check('gstin', tidy.code(to.gstin)));
  set('pay.acct', check('account', tidy.account(pay.acct)));
  set('pay.ifsc', check('ifsc', tidy.code(pay.ifsc)));
  set('pay.swift', check('swift', tidy.code(pay.swift)));
  set('pay.upi', check('upi', tidy.upi(pay.upi)));
  return e;
}
// What to write to the profile: only fields that pass their check; '' clears a field.
export function billingPatch(S: any, errs: Record<string, string>): Record<string, any> {
  const out: Record<string, any> = {}, val = (g: string, k: string) => { const v = S[g][k]; return k === 'acct' ? tidy.account(v) : ['pan', 'gstin', 'ifsc', 'swift'].includes(k) ? tidy.code(v) : k === 'sac' ? tidy.sac(v) : (v || '').trim(); };
  for (const [k, col] of ME_KEYS) if (!errs['me.' + k]) out[col] = (k === 'sig' ? S.me.sig : val('me', k)) || null;
  for (const [k, col] of PAY_KEYS) if (!errs['pay.' + k]) out[col] = val('pay', k) || null;
  // Registered needs a valid GSTIN (the database checks it too).
  if (!S.me.gstReg || (S.me.gstin && !errs['me.gstin'])) out.gst_registered = !!S.me.gstReg;
  if (!errs.prefix) out.invoice_prefix = S.prefix.trim();
  return out;
}
export const brandPatch = (to: any, errs: Record<string, string>) => ({ legal_name: (to.legal || '').trim() || null, billing_address: (to.address || '').trim() || null,
  state: to.state || null, ...(errs['to.gstin'] ? {} : { gstin: tidy.code(to.gstin) || null }),
  // Country (migration 19) only when it changed, so India's brand saves stay exactly as before.
  ...((to.country || '') !== (to.countryOrig || '') ? { country: to.country || null } : {}) });

// Signature: scaled down to at most 600×200 and saved as PNG (the database allows ~150 KB).
export const readSignature = (file: File) => new Promise<string>((res, rej) => {
  const img = new Image(), url = URL.createObjectURL(file);
  img.onload = () => {
    URL.revokeObjectURL(url);
    let k = Math.min(1, 600 / img.width, 200 / img.height), out = '';
    for (let i = 0; i < 4; i++, k *= 0.7) {
      const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k));
      c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height); out = c.toDataURL('image/png');
      if (out.length <= 190000) return res(out);
    }
    rej(new Error('Signature image is too detailed. Try a smaller or simpler image.'));
  };
  img.onerror = () => { URL.revokeObjectURL(url); rej(new Error("That file isn't an image.")); };
  img.src = url;
});

// ---------------------------------------------------------------------
// Account vs browser copy (migration 18: profiles.billing_saved_at)
// ---------------------------------------------------------------------
// Before the account has ever saved its invoice details (billing_saved_at null), an empty account field
// means "not saved yet" and this browser's copy fills it, as before; the next save uploads it. Once the
// account has saved them, the account wins, empty fields included, so a detail cleared on one device
// doesn't come back from another device's old copy. A browser value the account doesn't have is not
// dropped silently: it becomes a "leftover" the creator can use or discard.

export type DetailGroup = 'me' | 'pay';
/** [group, form key, profiles column, label shown in the note] */
export const DETAIL_FIELDS: [DetailGroup, string, string, string][] = [
  ['me', 'address', 'address', 'Address'], ['me', 'state', 'state', 'State'], ['me', 'pan', 'pan', 'PAN'],
  ['me', 'gstin', 'gstin', 'GSTIN'], ['me', 'sac', 'sac_code', 'SAC code'], ['me', 'sig', 'signature_png', 'Signature'],
  ['pay', 'name', 'payout_account_name', 'Account name'], ['pay', 'bank', 'payout_bank_name', 'Bank name'],
  ['pay', 'acct', 'payout_account_number', 'Account number'], ['pay', 'ifsc', 'payout_ifsc', 'IFSC'],
  ['pay', 'swift', 'payout_swift', 'SWIFT code'], ['pay', 'upi', 'payout_upi', 'UPI ID'],
];
export type Leftover = { group: DetailGroup; key: string; label: string; value: string };
type Details = { me: Record<string, any>; pay: Record<string, any> };
type Account = Record<string, any> & { billing_saved_at?: string | null };

const filled = (v: unknown) => typeof v === 'string' ? v.trim() !== '' : v != null && v !== false;
const columnOf = (group: string, key: string) => DETAIL_FIELDS.find(f => f[0] === group && f[1] === key)?.[2];

/**
 * The details to show after loading: the account's, merged with this browser's copy.
 * `fromBrowser` is false when the form only holds defaults (e.g. the name prefilled from the profile),
 * so those never count as leftovers.
 */
export function mergeDetails(form: Details, account: Account | null, fromBrowser: boolean): Details & { leftovers: Leftover[] } {
  const me = { ...form.me }, pay = { ...form.pay }, out: Details = { me, pay }, leftovers: Leftover[] = [];
  if (!account) return { ...out, leftovers };
  const saved = !!account.billing_saved_at;
  for (const [group, key, col, label] of DETAIL_FIELDS) {
    const acc = account[col], cur = out[group][key];
    if (acc !== null && acc !== undefined) { out[group][key] = acc; continue; }
    if (!saved) continue;                       // never saved: keep the browser's value (uploaded on next save)
    out[group][key] = '';                       // saved: the account's empty field wins
    if (fromBrowser && filled(cur)) leftovers.push({ group, key, label, value: String(cur) });
  }
  return { ...out, leftovers };
}

/**
 * Leftovers still waiting for "Use them" / "Discard": the ones found now plus the ones stored in this
 * browser from earlier visits, minus any the account has meanwhile filled in. Null when there are none.
 */
export function pendingLeftovers(found: Leftover[], stored: Leftover[] | null | undefined, account: Account | null): Leftover[] | null {
  const byKey = new Map<string, Leftover>();
  for (const l of [...(stored || []), ...found]) byKey.set(l.group + '.' + l.key, l);
  const open = [...byKey.values()].filter(l => { const c = columnOf(l.group, l.key); return !account || !c || account[c] == null; });
  return open.length ? open : null;
}

/** "Use them": puts the leftover values into the form (the normal save then uploads them). */
export function applyLeftovers(form: Details, leftovers: Leftover[] | null): Details {
  const me = { ...form.me }, pay = { ...form.pay };
  for (const l of leftovers || []) (l.group === 'me' ? me : pay)[l.key] = l.value;
  return { me, pay };
}

/**
 * Errors that stop an invoice from being sent. India: every field check, as before. US creators don't see
 * the Indian fields (PAN, GSTIN, IFSC, UPI…), so only the prefix and their US payout fields count.
 */
export function sendErrors(errs: Record<string, string>, indianTax: boolean, usErrs: Record<string, string> = {}): string[] {
  return indianTax ? Object.values(errs) : [errs.prefix, ...Object.values(usErrs)].filter(Boolean) as string[];
}

/**
 * Turns an invoice payment method on or off. `shown` is the current region's method keys, in display
 * order. Methods picked under the other region stay picked, so switching region and back restores them.
 */
export function toggleMethod(cur: string[], k: string, shown: string[]): string[] {
  if (cur.includes(k)) return cur.filter(x => x !== k);
  return [...cur.filter(x => !shown.includes(x)), ...shown.filter(x => x === k || cur.includes(x))];
}
