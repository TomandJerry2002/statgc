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
  state: to.state || null, ...(errs['to.gstin'] ? {} : { gstin: tidy.code(to.gstin) || null }) });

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
