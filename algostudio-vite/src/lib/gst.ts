/**
 * GST for invoices: state codes, format checks, the CGST+SGST / IGST split and
 * the amount in words. Shared by /invoice, the mobile invoice and the PDF.
 * The database stores only the details (migration 15); tax is worked out here.
 */

/** GST state codes. 96 = outside India (GST's "other countries"), 97 = other territory. */
export const STATES: [string, string][] = [
  ['35', 'Andaman and Nicobar Islands'], ['37', 'Andhra Pradesh'], ['12', 'Arunachal Pradesh'], ['18', 'Assam'],
  ['10', 'Bihar'], ['04', 'Chandigarh'], ['22', 'Chhattisgarh'], ['26', 'Dadra and Nagar Haveli and Daman and Diu'],
  ['07', 'Delhi'], ['30', 'Goa'], ['24', 'Gujarat'], ['06', 'Haryana'], ['02', 'Himachal Pradesh'],
  ['01', 'Jammu and Kashmir'], ['20', 'Jharkhand'], ['29', 'Karnataka'], ['32', 'Kerala'], ['38', 'Ladakh'],
  ['31', 'Lakshadweep'], ['23', 'Madhya Pradesh'], ['27', 'Maharashtra'], ['14', 'Manipur'], ['17', 'Meghalaya'],
  ['15', 'Mizoram'], ['13', 'Nagaland'], ['21', 'Odisha'], ['34', 'Puducherry'], ['03', 'Punjab'], ['08', 'Rajasthan'],
  ['11', 'Sikkim'], ['33', 'Tamil Nadu'], ['36', 'Telangana'], ['16', 'Tripura'], ['09', 'Uttar Pradesh'],
  ['05', 'Uttarakhand'], ['19', 'West Bengal'], ['97', 'Other Territory']
];
export const OUTSIDE_INDIA = '96';
export const stateName = (code?: string | null) =>
  code === OUTSIDE_INDIA ? 'Outside India' : (STATES.find(s => s[0] === code) || [])[1] || '';

/** Suggested SAC code. Placeholder only, never filled in by itself: confirm the right code with a CA. */
export const SAC_SUGGESTION = '998314';

// Same rules as the database checks in migration 15.
export const RE = {
  pan: /^[A-Z]{5}[0-9]{4}[A-Z]$/,
  gstin: /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/,
  ifsc: /^[A-Z]{4}0[A-Z0-9]{6}$/,
  swift: /^[A-Z]{6}[A-Z0-9]{2}([A-Z0-9]{3})?$/,
  account: /^[0-9]{9,18}$/,
  upi: /^[A-Za-z0-9._-]{2,255}@[A-Za-z][A-Za-z0-9]{1,63}$/,
  sac: /^[0-9]{6}$/,
  prefix: /^[A-Za-z0-9]{1,5}$/
};

/** How each field is tidied before it's checked or saved. */
export const tidy = {
  code: (v: string) => (v || '').toUpperCase().replace(/\s+/g, ''),   // PAN, GSTIN, IFSC, SWIFT
  account: (v: string) => (v || '').replace(/[\s-]+/g, ''),
  upi: (v: string) => (v || '').trim(),
  sac: (v: string) => (v || '').replace(/\s+/g, '')
};

/** An error message for a filled-in field that doesn't match, '' when it's fine or empty. */
export function check(kind: keyof typeof RE, v: string): string {
  if (!v) return '';
  const msg: Record<keyof typeof RE, string> = {
    pan: 'PAN is 10 characters, like ABCDE1234F', gstin: 'GSTIN is 15 characters, like 27ABCDE1234F1Z5',
    ifsc: 'IFSC is 11 characters, like HDFC0001234', swift: 'SWIFT is 8 or 11 characters, like HDFCINBB',
    account: 'Account number is 9–18 digits', upi: 'UPI ID looks like name@bank', sac: 'SAC code is 6 digits',
    prefix: 'Up to 5 letters or digits'
  };
  return RE[kind].test(v) ? '' : msg[kind];
}

/** A GSTIN's state code (its first 2 digits), or '' when it isn't a valid GSTIN. */
export const gstinState = (g: string) => (RE.gstin.test(g) ? g.slice(0, 2) : '');

export type TaxMode = 'unregistered' | 'export' | 'intra' | 'inter' | 'unknown';

/**
 * Which GST applies. Not registered → none. Brand outside India → export (no GST).
 * Same state → CGST + SGST, different states → IGST. A missing state → unknown
 * (the invoice can't be finished until both states are known).
 */
export function taxMode(x: { registered: boolean; creatorState?: string; brandState?: string }): TaxMode {
  if (!x.registered) return 'unregistered';
  if (x.brandState === OUTSIDE_INDIA) return 'export';
  if (!x.creatorState || !x.brandState) return 'unknown';
  return x.creatorState === x.brandState ? 'intra' : 'inter';
}

const r2 = (n: number) => Math.round(n * 100) / 100;

/** The default GST rate (profiles.gst_rate defaults to it too). */
export const GST_RATE = 18;
const pct = (n: number) => String(Math.round(n * 100) / 100);

/**
 * The money lines of an invoice. Deposit already received comes off after tax.
 * rate: the creator's GST rate (profiles.gst_rate, default 18): within a state half CGST + half SGST, otherwise IGST.
 * exportIgst: an export (no LUT on file) that charges IGST. At 18% the amounts are exactly what they were
 * before the rate became a setting (18 / 200 and 18 / 100 are the same numbers as 0.09 and 0.18).
 */
export function invoiceTotals(x: { sub: number; discPct?: number; deposit?: number; mode: TaxMode; rate?: number; exportIgst?: boolean }) {
  const rate = x.rate && x.rate > 0 ? x.rate : GST_RATE;
  const discount = r2(x.sub * Math.min(100, Math.max(0, x.discPct || 0)) / 100);
  const taxable = r2(x.sub - discount);
  const taxes = x.mode === 'intra' ? [{ label: `CGST @ ${pct(rate / 2)}%`, amount: r2(taxable * (rate / 200)) }, { label: `SGST @ ${pct(rate / 2)}%`, amount: r2(taxable * (rate / 200)) }]
    : x.mode === 'inter' || (x.mode === 'export' && x.exportIgst) ? [{ label: `IGST @ ${pct(rate)}%`, amount: r2(taxable * (rate / 100)) }] : [];
  const total = r2(taxable + taxes.reduce((a, t) => a + t.amount, 0));
  return { discount, taxable, taxes, total, due: Math.max(0, r2(total - (x.deposit || 0))) };
}

/**
 * One line for the invoice explaining the tax, or '' when the tax lines say it all.
 * Exports: under a LUT, the endorsement; with IGST, the basis (and that IGST is paid in rupees on a foreign-currency
 * invoice); otherwise the zero-rated line, as before.
 */
export function taxNote(mode: TaxMode, o: { lutArn?: string | null; lut?: boolean; igst?: boolean; currency?: string } = {}): string {
  if (mode === 'unregistered') return 'Not registered under GST. No GST charged.';
  if (mode !== 'export') return '';
  if (o.lut) return 'Supply meant for export under LUT without payment of IGST' + (o.lutArn ? ` (ARN ${o.lutArn})` : '') + '.';
  if (o.igst) return 'Export of services with payment of IGST.' + (o.currency && o.currency !== 'INR' ? ' IGST is payable in INR at the exchange rate on the invoice date.' : '');
  return 'Export of services: zero-rated supply, no GST charged.';
}

// ---------------------------------------------------------------------
// Amount in words
// ---------------------------------------------------------------------
const ONES = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve',
  'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

function upTo999(n: number): string {
  const h = Math.floor(n / 100), rest = n % 100;
  const tail = rest < 20 ? ONES[rest] : TENS[Math.floor(rest / 10)] + (rest % 10 ? ' ' + ONES[rest % 10] : '');
  return [h ? ONES[h] + ' Hundred' : '', tail].filter(Boolean).join(' ');
}

/** Whole number in words: Indian grouping (lakh, crore) or international (million, billion). */
function inWords(n: number, indian: boolean): string {
  if (n === 0) return 'Zero';
  // [count, name]. The top group can be any size ("One Thousand Two Hundred Crore"), so it recurses.
  const groups: [number, string][] = indian
    ? [[Math.floor(n / 1e7), 'Crore'], [Math.floor(n / 1e5) % 100, 'Lakh'], [Math.floor(n / 1e3) % 100, 'Thousand'], [n % 1000, '']]
    : [[Math.floor(n / 1e9), 'Billion'], [Math.floor(n / 1e6) % 1000, 'Million'], [Math.floor(n / 1e3) % 1000, 'Thousand'], [n % 1000, '']];
  return groups.filter(([q]) => q)
    .map(([q, name]) => (q >= 1000 ? inWords(q, indian) : upTo999(q)) + (name ? ' ' + name : ''))
    .join(' ');
}

const CUR_WORDS: Record<string, [string, string]> = {
  INR: ['Indian Rupees', 'Paise'], USD: ['US Dollars', 'Cents'], EUR: ['Euros', 'Cents'], GBP: ['Pounds Sterling', 'Pence']
};

/** "Indian Rupees One Lakh Eighteen Thousand Only", with paise/cents when there are any. */
export function amountInWords(amount: number, cur: string): string {
  const [main, minor] = CUR_WORDS[cur] || [cur, 'Cents'];
  const cents = Math.round(Math.abs(amount) * 100), whole = Math.floor(cents / 100), frac = cents % 100;
  const indian = cur === 'INR';
  return `${main} ${inWords(whole, indian)}${frac ? ` and ${upTo999(frac)} ${minor}` : ''} Only`;
}
