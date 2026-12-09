/**
 * Everything that differs between India and US creators lives here (profiles.region,
 * migration 17). The region only picks defaults: currency for new deals, date and
 * number formats, labels. Saved deals, payments and invoices never change with it.
 */
export type Region = 'IN' | 'US';

type RegionConfig = {
  label: string;
  /** Currency for new deals when the creator hasn't picked one. */
  currency: string;
  /** Time zone a creator in this region starts with. */
  timeZone: string;
  /** Time zones offered in Settings: [IANA name, label, short label]. */
  timeZones: [string, string, string][];
};

export const REGIONS: Record<Region, RegionConfig> = {
  IN: {
    label: 'India', currency: 'INR', timeZone: 'Asia/Kolkata',
    timeZones: [['Asia/Kolkata', 'India', 'IST']],
  },
  US: {
    label: 'United States', currency: 'USD', timeZone: 'America/New_York',
    timeZones: [
      ['America/New_York', 'Eastern', 'ET'],
      ['America/Chicago', 'Central', 'CT'],
      ['America/Denver', 'Mountain', 'MT'],
      ['America/Phoenix', 'Arizona', 'MST'],
      ['America/Los_Angeles', 'Pacific', 'PT'],
      ['America/Anchorage', 'Alaska', 'AKT'],
      ['Pacific/Honolulu', 'Hawaii', 'HT'],
    ],
  },
};

export const REGION_CHOICES: [Region, string][] = [['IN', REGIONS.IN.label], ['US', REGIONS.US.label]];

/** Anything that isn't 'US' is India, so a missing or unknown value behaves like today. */
export const asRegion = (v: unknown): Region => (v === 'US' ? 'US' : 'IN');

/** Every time zone the Settings picker offers, both regions. */
export const ALL_TIME_ZONES = [...REGIONS.IN.timeZones, ...REGIONS.US.timeZones];

/** "ET", "PT", "IST"… for the zones FlowGC offers; other zones get the browser's short name. */
export function tzShort(timeZone: string): string {
  const known = ALL_TIME_ZONES.find(z => z[0] === timeZone);
  if (known) return known[2];
  try {
    return new Intl.DateTimeFormat('en-US', { timeZone, timeZoneName: 'short' })
      .formatToParts(new Date()).find(p => p.type === 'timeZoneName')?.value ?? timeZone;
  } catch { return timeZone; }
}

const US_ZONE = /^(America\/(New_York|Detroit|Indiana\/|Kentucky\/|Chicago|Menominee|North_Dakota\/|Denver|Boise|Phoenix|Los_Angeles|Anchorage|Juneau|Sitka|Metlakatla|Yakutat|Nome|Adak)|Pacific\/Honolulu)/;

/**
 * Pre-selected answer for "Where are you based?": US only when the browser is on a
 * US time zone and lists US English. The creator always confirms; nothing else is used.
 */
export function guessRegion(timeZone: string | undefined, languages: readonly string[] | undefined): Region {
  const usLang = (languages ?? []).some(l => /^en-US$/i.test(l));
  return timeZone && US_ZONE.test(timeZone) && usLang ? 'US' : 'IN';
}

/** The time zone to save with a region: keep the current one if it belongs to that region. */
export function zoneFor(region: Region, current?: string | null): string {
  return current && REGIONS[region].timeZones.some(z => z[0] === current) ? current : REGIONS[region].timeZone;
}

/**
 * Currency for a new deal. An explicit pick (Settings currency other than "All") wins;
 * otherwise the region's currency. Saved deals keep their own currency.
 */
export const newDealCurrency = (region: Region, pick?: string | null): string =>
  pick && pick !== 'ALL' ? pick : REGIONS[region].currency;

/**
 * What a region switch changes: the region, its time zone (kept when it belongs to the
 * new region, unless one is given) and the currency new deals start with. Saved deals
 * are deliberately not an input: switching never rewrites them.
 */
export function switchRegion(prev: { region: Region; tz?: string | null; cur?: string | null }, region: Region, tz?: string) {
  return { region, tz: tz || zoneFor(region, prev.tz), newDealCurrency: newDealCurrency(region, prev.cur) };
}

// ---------------------------------------------------------------------
// Payments (Phase 2). FlowGC only records payments; it never moves money.
// ---------------------------------------------------------------------

/**
 * "How did they pay?" when recording a payment. Stored as plain text, so payments recorded
 * earlier keep whatever method they had. India's list is unchanged from before regions existed.
 */
export const PAYMENT_METHODS: Record<Region, string[]> = {
  IN: ['UPI', 'Bank transfer', 'Cheque', 'Cash', 'PayPal', 'Wise', 'Other'],
  US: ['ACH', 'Wire', 'Check', 'Zelle', 'Venmo', 'PayPal', 'Stripe', 'Other'],
};
export const DEFAULT_PAYMENT_METHOD: Record<Region, string> = { IN: 'UPI', US: 'ACH' };

/** The payment's reference (payment_receipts.utr): free text, optional. */
export const PAYMENT_REFERENCE: Record<Region, { label: string; placeholder: string; prefix: string; none: string }> = {
  IN: { label: 'UTR', placeholder: 'Reference number', prefix: 'UTR ', none: 'No UTR' },
  US: { label: 'Transaction or check number (optional)', placeholder: 'ACH trace, wire reference or check no.', prefix: 'Ref ', none: 'No reference' },
};

/** Defaults for a new invoice. India's are the ones it always had. */
export const INVOICE_DEFAULTS: Record<Region, { methods: string[]; notes: string; paper: 'A4' | 'Letter' }> = {
  IN: { methods: ['bank', 'upi', 'paypal'], notes: 'Thank you for the collab! Please share the UTR once the payment is made.', paper: 'A4' },
  US: { methods: ['ach', 'zelle'], notes: 'Thank you for the collab! Please include the invoice number with your payment.', paper: 'Letter' },
};

/** GST, PAN, SAC, state codes, "place of supply" and amount in words are Indian invoice rules. */
export const usesIndianTax = (region: Region) => region === 'IN';

/**
 * How a US creator can be paid, as printed on the invoice. Every field key here is kept in this
 * browser only: none of them is a profiles column, so they are never sent to FlowGC's servers.
 * fields: [key, label, placeholder, inputmode]; rows: [label on the invoice, key].
 */
export type PayoutMethod = { k: string; label: string; icon: string; via: string; fields: [string, string, string?, string?][]; rows: [string, string][]; link?: string };
export const US_PAYOUTS: PayoutMethod[] = [
  { k: 'ach', label: 'ACH bank transfer', icon: 'landmark', via: 'ACH bank transfer',
    fields: [['usName', 'Account holder name'], ['usBank', 'Bank name', 'e.g. Chase'], ['usRouting', 'Routing number (ABA)', '9 digits', 'numeric'],
      ['usAcct', 'Account number', '', 'numeric'], ['usType', 'Account type', 'Checking or savings']],
    rows: [['Name', 'usName'], ['Bank', 'usBank'], ['Routing', 'usRouting'], ['Account', 'usAcct'], ['Type', 'usType']] },
  { k: 'wire', label: 'Wire transfer', icon: 'building-2', via: 'wire transfer',
    fields: [['usName', 'Account holder name'], ['usBank', 'Bank name', 'e.g. Chase'], ['usWireRouting', 'Wire routing number', 'If different from the ACH one', 'numeric'],
      ['usAcct', 'Account number', '', 'numeric'], ['usSwift', 'SWIFT code (international wires)', 'e.g. CHASUS33'], ['usBankAddress', 'Bank address (optional)']],
    rows: [['Name', 'usName'], ['Bank', 'usBank'], ['Wire routing', 'usWireRouting'], ['Account', 'usAcct'], ['SWIFT', 'usSwift'], ['Bank address', 'usBankAddress']] },
  { k: 'check', label: 'Check', icon: 'mail', via: 'check',
    fields: [['checkPayee', 'Make checks payable to'], ['checkAddress', 'Mail checks to', 'Street, city, state, ZIP']],
    rows: [['Payable to', 'checkPayee'], ['Mail to', 'checkAddress']] },
  { k: 'zelle', label: 'Zelle', icon: 'smartphone', via: 'Zelle', fields: [['zelle', 'Zelle email or phone', 'you@email.com']], rows: [['Zelle', 'zelle']] },
  { k: 'venmo', label: 'Venmo', icon: 'wallet', via: 'Venmo', fields: [['venmo', 'Venmo username', '@yourname']], rows: [['Venmo', 'venmo']] },
  { k: 'paypal', label: 'PayPal', icon: 'globe', via: 'PayPal', fields: [['paypal', 'PayPal email', 'you@email.com']], rows: [['Email', 'paypal']] },
  { k: 'stripe', label: 'Stripe', icon: 'credit-card', via: 'Stripe link', fields: [['stripe', 'Stripe payment link', 'https://buy.stripe.com/…']], rows: [], link: 'stripe' },
];
/** Every key the US payout fields use (all browser-only). */
export const US_PAYOUT_KEYS = [...new Set(US_PAYOUTS.flatMap(m => m.fields.map(f => f[0])))];

/** ABA routing number: 9 digits with the 3-7-1 checksum. */
export function abaValid(v: string): boolean {
  const d = (v || '').replace(/[\s-]/g, '');
  if (!/^\d{9}$/.test(d)) return false;
  const n = d.split('').map(Number);
  return (3 * (n[0] + n[3] + n[6]) + 7 * (n[1] + n[4] + n[7]) + (n[2] + n[5] + n[8])) % 10 === 0;
}
/** Problems with US bank fields, keyed "pay.<key>" like fieldErrors. Empty fields are fine. */
export function usPayoutErrors(pay: Record<string, string | undefined>): Record<string, string> {
  const e: Record<string, string> = {}, digits = (s?: string) => (s || '').replace(/[\s-]/g, '');
  for (const k of ['usRouting', 'usWireRouting']) if (pay[k] && !abaValid(pay[k]!)) e['pay.' + k] = 'A routing number is 9 digits; check it against your bank';
  if (pay.usAcct && !/^\d{4,17}$/.test(digits(pay.usAcct))) e['pay.usAcct'] = 'Account number is 4–17 digits';
  if (pay.usSwift && !/^[A-Z]{6}[A-Z0-9]{2}([A-Z0-9]{3})?$/.test((pay.usSwift || '').toUpperCase().trim())) e['pay.usSwift'] = 'SWIFT is 8 or 11 characters, like CHASUS33';
  return e;
}

// ---------------------------------------------------------------------
// Deal terms (Phase 3, migration 19). All optional.
// ---------------------------------------------------------------------
export const PAYMENT_TERMS: [string, string][] = [
  ['receipt', 'Due on receipt'], ['net15', 'Net 15'], ['net30', 'Net 30'], ['net45', 'Net 45'], ['net60', 'Net 60'],
];
/** Payment terms a new deal starts with (decision D). India: none, as before. US brands of India creators: Net 60 (Phase 3c). */
export const DEFAULT_PAYMENT_TERMS: Record<Region, string> = { IN: '', US: 'net30' };
export const USAGE_TYPES: [string, string][] = [
  ['organic', 'Organic (their own posts)'], ['paid', 'Paid ads'], ['whitelisting', 'Whitelisting (ads from your handle)'], ['spark', 'Spark Ads (TikTok)'],
];
/**
 * Which Phase 3 deal fields to show. India creators see today's app unless they turn on
 * "Show extra deal terms" in Settings (kept in this browser). US creators see everything.
 * An India creator's US brand gets the US touches for that brand only: PO number, payment
 * terms incl. Net 45/60, USD for new deals, and an international payment-reference label.
 * A deal that already has extras someone entered always shows them, so stored data is never
 * hidden (pass hasEnteredExtras() from lib/dealTerms.ts, which ignores database defaults).
 */
export type DealExtras = {
  /** Usage type and start, exclusivity, kill fee, raw footage, gifted value, commission. */
  extras: boolean;
  /** "Disclosure on new posts" on deals and "Disclosure required" on planned posts. */
  disclosure: boolean;
  /** The payment-terms field and the Net 45 / Net 60 choices (invoices, Settings). */
  paymentTerms: boolean;
  poNumber: boolean;
  /** New deals start in USD. */
  usdDefault: boolean;
  /** "SWIFT / wire reference" instead of "UTR" for this brand's payments. */
  intlReference: boolean;
};
export function dealExtrasFor(x: { region: Region; showExtraTerms?: boolean; brandCountry?: string | null; dealHasExtras?: boolean; dealHasPo?: boolean }): DealExtras {
  const us = x.region === 'US', usBrand = !us && x.brandCountry === 'US';
  const extras = us || !!x.showExtraTerms || !!x.dealHasExtras;
  return { extras, disclosure: extras, paymentTerms: extras || usBrand, poNumber: us || usBrand || !!x.dealHasPo, usdDefault: us || usBrand, intlReference: usBrand };
}
// ---------------------------------------------------------------------
// Brand country (Phase 3c, migration 19: brands.country). Empty = not set, treated like India.
// ---------------------------------------------------------------------
export const COUNTRIES: [string, string][] = [
  ['IN', 'India'], ['US', 'United States'], ['GB', 'United Kingdom'], ['CA', 'Canada'], ['AU', 'Australia'],
  ['AE', 'United Arab Emirates'], ['SG', 'Singapore'], ['DE', 'Germany'], ['FR', 'France'], ['NL', 'Netherlands'],
];
/** GST "state" code for a brand outside India (migration 15: brands.state). */
export const OUTSIDE_INDIA_STATE = '96';
/**
 * When the brand's Country field shows. US creators: always. India creators: only when it's relevant,
 * so a creator who only works with Indian brands never sees it: the brand's billing state is
 * "Outside India", the Settings toggle is on, or a country is already set.
 */
export function brandCountryShown(x: { region: Region; showExtraTerms?: boolean; brandState?: string | null; brandCountry?: string | null }): boolean {
  return x.region === 'US' || !!x.showExtraTerms || x.brandState === OUTSIDE_INDIA_STATE || !!x.brandCountry;
}
/**
 * The GST state to use after an India creator picks a brand country (decision B): a country other than
 * India makes it "Outside India" (zero-rated export). Returns null when the state should stay as it is.
 */
export function stateForCountry(region: Region, country: string | null | undefined, currentState: string | null | undefined): string | null {
  if (region !== 'IN' || !country || country === 'IN') return null;
  return currentState === OUTSIDE_INDIA_STATE ? null : OUTSIDE_INDIA_STATE;
}
/** Shown to GST-registered India creators billing a brand outside India. A planning hint, not tax advice. */
export const LUT_NOTE = 'Billing a brand outside India without charging GST (a zero-rated export) generally needs a Letter of Undertaking (LUT) filed for this financial year. Planning hint, not tax advice: confirm with your CA.';
/** A US brand's new deals start on Net 60 for India creators (decision D). */
export const US_BRAND_DEFAULT_TERMS = 'net60';
/** Payment reference label for an India creator's US-brand deals (international transfers). */
export const PAYMENT_REFERENCE_INTL = { label: 'SWIFT / wire reference', placeholder: 'Reference from the transfer, e.g. MT103 or wire ref', prefix: 'Ref ', none: 'No reference' };
/** Barter / PR deals: the product's value is in the creator's own currency (₹ in India, as before; $ for US creators). */
export const barterCurrency = (region: Region) => REGIONS[region].currency;

/** Settings' "Show extra deal terms" toggle is for India creators; it lives in this browser, per account. */
export const extraTermsKey = (profileId?: string | null) => 'flowgc.extraTerms.' + (profileId || 'demo');

// ---------------------------------------------------------------------
// Region the screens are showing. Set once the profile loads (and when
// Settings changes it); the formatters in format.ts read it. Demo and
// logged-out pages never set it, so they stay India.
// ---------------------------------------------------------------------
let shown: { region: Region; timeZone: string } = { region: 'IN', timeZone: REGIONS.IN.timeZone };

export function setShownRegion(region: Region, timeZone?: string | null) {
  shown = { region, timeZone: timeZone || REGIONS[region].timeZone };
}
export const shownRegion = () => shown.region;
export const shownTimeZone = () => shown.timeZone;
export const isUS = () => shown.region === 'US';
