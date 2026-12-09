/**
 * Tax helpers for US creators (Phase 4a): planning estimates only, never tax or legal advice.
 * Nothing here is filed or sent; the app only shows dates and totals from what the creator recorded.
 *
 * Dates are 'YYYY-MM-DD' calendar days, worked out in UTC so no time zone can shift them.
 */

export const NOT_ADVICE = 'Planning estimate, not tax or legal advice.';

// ---------------------------------------------------------------------
// Calendar days
// ---------------------------------------------------------------------
const ymd = (d: Date) => d.toISOString().slice(0, 10);
const day = (y: number, m: number, d: number) => new Date(Date.UTC(y, m - 1, d));
const parse = (iso: string) => { const [y, m, d] = iso.slice(0, 10).split('-').map(Number); return day(y, m, d); };
const addDays = (iso: string, n: number) => { const d = parse(iso); d.setUTCDate(d.getUTCDate() + n); return ymd(d); };
const weekday = (iso: string) => parse(iso).getUTCDay();   // 0 Sunday … 6 Saturday

/** The nth given weekday of a month (n = -1: the last one). */
function nthWeekday(y: number, m: number, wd: number, n: number): string {
  if (n > 0) { const first = day(y, m, 1).getUTCDay(); return ymd(day(y, m, 1 + ((wd - first + 7) % 7) + (n - 1) * 7)); }
  const last = day(y, m + 1, 0), back = (last.getUTCDay() - wd + 7) % 7;
  return ymd(day(y, m, last.getUTCDate() - back));
}
/** A fixed-date holiday as observed: Saturday → the Friday before, Sunday → the Monday after. */
function observed(y: number, m: number, d: number): string {
  const iso = ymd(day(y, m, d)), wd = weekday(iso);
  return wd === 6 ? addDays(iso, -1) : wd === 0 ? addDays(iso, 1) : iso;
}

/** US federal holidays (5 U.S.C. 6103) as observed in a year. New Year's Day observed on 31 Dec counts for the year before. */
export function federalHolidays(y: number): string[] {
  return [
    observed(y, 1, 1), nthWeekday(y, 1, 1, 3), nthWeekday(y, 2, 1, 3), nthWeekday(y, 5, 1, -1), observed(y, 6, 19),
    observed(y, 7, 4), nthWeekday(y, 9, 1, 1), nthWeekday(y, 10, 1, 2), observed(y, 11, 11), nthWeekday(y, 11, 4, 4),
    observed(y, 12, 25), observed(y + 1, 1, 1),
  ].filter(d => d.startsWith(String(y))).sort();
}

/**
 * Days an IRS deadline can't fall on, besides weekends: federal holidays plus DC Emancipation Day (16 April, observed),
 * which is a legal holiday in the District of Columbia and is why the April deadline sometimes moves to the 17th or 18th.
 */
export function taxHolidays(y: number): string[] {
  return [...federalHolidays(y), observed(y, 4, 16)].sort();
}

/** The date itself if it's a business day for IRS deadlines, else the next one. */
export function nextTaxBusinessDay(iso: string): string {
  let d = iso.slice(0, 10);
  for (;;) {
    const wd = weekday(d);
    if (wd !== 0 && wd !== 6 && !taxHolidays(Number(d.slice(0, 4))).includes(d)) return d;
    d = addDays(d, 1);
  }
}

// ---------------------------------------------------------------------
// Quarterly estimated tax (Form 1040-ES)
// ---------------------------------------------------------------------
export type Quarter = { label: string; from: string; to: string; due: string };

/** The four estimated-tax periods of a tax year and when each payment is due (moved past weekends and holidays). */
export function estimatedTaxQuarters(y: number): Quarter[] {
  return [
    { label: `Q1 ${y}`, from: `${y}-01-01`, to: `${y}-03-31`, due: nextTaxBusinessDay(`${y}-04-15`) },
    { label: `Q2 ${y}`, from: `${y}-04-01`, to: `${y}-05-31`, due: nextTaxBusinessDay(`${y}-06-15`) },
    { label: `Q3 ${y}`, from: `${y}-06-01`, to: `${y}-08-31`, due: nextTaxBusinessDay(`${y}-09-15`) },
    { label: `Q4 ${y}`, from: `${y}-09-01`, to: `${y}-12-31`, due: nextTaxBusinessDay(`${y + 1}-01-15`) },
  ];
}

/** The next payment due on or after today (Q4 of last year until its January due date has passed). */
export function nextEstimatedTax(today: string): Quarter {
  const y = Number(today.slice(0, 4));
  return [...estimatedTaxQuarters(y - 1), ...estimatedTaxQuarters(y)].find(q => q.due >= today)!;
}

// ---------------------------------------------------------------------
// 1099 forms
// ---------------------------------------------------------------------
/**
 * 1099-NEC: a business files one when it pays you at least this much in a calendar year.
 * $600 through 2025; $2,000 from 2026 (One Big Beautiful Bill Act), to be indexed for inflation from 2027.
 */
const NEC_THRESHOLDS: [number, number][] = [[2025, 600], [2026, 2000]];
export function necThreshold(y: number): { amount: number; estimated: boolean } {
  const known = NEC_THRESHOLDS.filter(([yr]) => yr <= y).pop() ?? NEC_THRESHOLDS[0];
  return { amount: known[1], estimated: y > NEC_THRESHOLDS[NEC_THRESHOLDS.length - 1][0] };
}

/** Card and app payments: the platform reports these on a 1099-K, so the brand doesn't put them on a 1099-NEC. */
export const PLATFORM_METHODS = ['PayPal', 'Stripe', 'Venmo'];
const isPlatform = (method: string) => PLATFORM_METHODS.some(m => m.toLowerCase() === (method || '').trim().toLowerCase());

/** 1099-K: a platform reports you when, in one calendar year, you receive more than $20,000 AND more than 200 payments through it. */
export const K_THRESHOLD = { amount: 20000, count: 200 };

/** One recorded receipt, flattened: which brand paid, how much, in which currency, when and how. */
export type TaxReceipt = { brandId: string; amount: number; currency: string; date: string; method: string };

/** USD receipts from each brand in a calendar year, not counting platform payments. Flags brands at or over the 1099-NEC threshold. */
export function necByBrand(receipts: TaxReceipt[], y: number): { brandId: string; total: number; expected: boolean }[] {
  const t = necThreshold(y).amount, by: Record<string, number> = {};
  for (const r of receipts)
    if (r.currency === 'USD' && r.date.startsWith(String(y)) && !isPlatform(r.method)) by[r.brandId] = (by[r.brandId] || 0) + (Number(r.amount) || 0);
  return Object.entries(by).map(([brandId, total]) => ({ brandId, total, expected: total >= t }));
}

/** USD receipts through each platform in a calendar year, and whether they pass the 1099-K reporting threshold. */
export function k1099ByPlatform(receipts: TaxReceipt[], y: number): { method: string; total: number; count: number; reportable: boolean }[] {
  return PLATFORM_METHODS.map(method => {
    const list = receipts.filter(r => r.currency === 'USD' && r.date.startsWith(String(y)) && isPlatform(r.method) && r.method.trim().toLowerCase() === method.toLowerCase());
    const total = list.reduce((a, r) => a + (Number(r.amount) || 0), 0);
    return { method, total, count: list.length, reportable: total > K_THRESHOLD.amount && list.length > K_THRESHOLD.count };
  }).filter(p => p.count > 0);
}

/** USD received within a period (inclusive), for the estimated-tax set-aside. */
export const receivedBetween = (receipts: TaxReceipt[], from: string, to: string) =>
  receipts.filter(r => r.currency === 'USD' && r.date >= from && r.date <= to).reduce((a, r) => a + (Number(r.amount) || 0), 0);

/** Settings note for US creators next to "Set aside for tax". */
export const US_SET_ASIDE_NOTE = 'Self-employment tax alone is about 15.3% of your net earnings, before income tax, so many US creators set aside 25–30%.';

// ---------------------------------------------------------------------
// What the screens show (desktop and mobile share these)
// ---------------------------------------------------------------------
const usd = (n: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(Math.round(n));
const MED = new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', month: 'short', day: 'numeric', year: 'numeric' });
const SHORT = new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', month: 'short', day: 'numeric' });
const med = (iso: string) => MED.format(parse(iso)), short = (iso: string) => SHORT.format(parse(iso));

export type EstTaxVM = { title: string; due: string; sub: string; line: string; note: string };

/** Home card: the next quarterly payment and how much of that period's USD income to set aside. */
export function estTaxCard(today: string, receipts: TaxReceipt[], pct: number): EstTaxVM {
  const q = nextEstimatedTax(today), rec = receivedBetween(receipts, q.from, q.to);
  return {
    title: 'Next estimated tax payment', due: med(q.due),
    sub: `${q.label} · income from ${short(q.from)} to ${short(q.to)}`,
    line: rec ? `Set aside about ${usd(rec * pct / 100)}: ${pct}% of ${usd(rec)} received in that period.` : 'Nothing received in that period yet.',
    note: `The IRS generally expects quarterly payments if you'll owe $1,000 or more for the year. ${NOT_ADVICE}`,
  };
}

/**
 * Brands that will probably send a 1099-NEC. In January, last year's forms are the ones on their way (due Jan 31);
 * after that, this year's running total. Only brands in the US (or with no country set) send one.
 */
export function necBadges(today: string, receipts: TaxReceipt[], brands: { id: string; name: string; country?: string }[]): Record<string, { text: string; tip: string }> {
  const y = Number(today.slice(0, 4)), year = today.slice(5, 7) === '01' ? y - 1 : y, t = necThreshold(year);
  const out: Record<string, { text: string; tip: string }> = {};
  for (const n of necByBrand(receipts, year)) {
    const b = brands.find(x => x.id === n.brandId);
    if (!n.expected || !b || (b.country && b.country !== 'US')) continue;
    out[b.id] = { text: `1099-NEC ${year}`,
      tip: `${b.name} paid you ${usd(n.total)} in ${year}, not counting PayPal, Stripe or Venmo. A business that pays you ${usd(t.amount)} or more in a year${t.estimated ? ' (the latest known figure)' : ''} sends a 1099-NEC by Jan 31 of the next year. ${NOT_ADVICE}` };
  }
  return out;
}

export type K1099VM = { title: string; rows: { method: string; line: string; over: boolean }[]; note: string } | null;

/** Money note: what came in through PayPal, Stripe and Venmo this year, against the 1099-K threshold. */
export function k1099Note(today: string, receipts: TaxReceipt[]): K1099VM {
  const y = Number(today.slice(0, 4)), list = k1099ByPlatform(receipts, y);
  if (!list.length) return null;
  return {
    title: `Card and app payments in ${y}`,
    rows: list.map(p => ({ method: p.method, over: p.reportable,
      line: `${usd(p.total)} from ${p.count} payment${p.count === 1 ? '' : 's'}` + (p.reportable ? ` · ${p.method} will likely send a 1099-K` : '') })),
    note: `A platform sends a 1099-K when it handles more than ${usd(K_THRESHOLD.amount)} and more than ${K_THRESHOLD.count} payments for you in a year, counted per platform and including payments FlowGC doesn't know about. Either way, the income is taxable. ${NOT_ADVICE}`,
  };
}

/** Every receipt on a set of deals, flattened for the helpers above. */
export const receiptsOf = (deals: { brandId: string; currency: string; payments: { receipts: { amount: number; date: string; method?: string }[] }[] }[]): TaxReceipt[] =>
  deals.flatMap(d => d.payments.flatMap(p => p.receipts.map(r => ({ brandId: d.brandId, amount: r.amount, currency: d.currency, date: r.date, method: r.method || '' }))));

// ---------------------------------------------------------------------
// W-9 / W-8BEN per brand (Phase 4c, migration 21). Only the form and the date are kept, never the form itself.
// ---------------------------------------------------------------------
export type TaxForm = 'w9' | 'w8ben';
export const TAX_FORM_LABEL: Record<TaxForm, string> = { w9: 'W-9', w8ben: 'W-8BEN' };

/** Which form a brand usually asks for: a US creator gives a US brand a W-9; an India creator gives a US brand a W-8BEN. */
export function taxFormFor(region: string, brandCountry?: string | null): TaxForm | null {
  if (region === 'US') return !brandCountry || brandCountry === 'US' ? 'w9' : null;
  return brandCountry === 'US' ? 'w8ben' : null;
}

/** A W-8BEN stays valid until the end of the third calendar year after it was signed (signed in 2026 → 31 Dec 2029). */
export const w8benLapses = (signedOn: string) => `${Number(signedOn.slice(0, 4)) + 3}-12-31`;

export const RESEND_SOON_DAYS = 90;

export type TaxFormStatus = { tone: 'ok' | 'soon' | 'lapsed' | 'missing'; text: string; badge: string };

/** What the brand screens say about the form. fmt formats a 'YYYY-MM-DD' date for the creator's region. */
export function taxFormStatus(form: TaxForm | null | undefined, signedOn: string | null | undefined, today: string, fmt: (iso: string) => string): TaxFormStatus | null {
  if (!form) return null;
  const L = TAX_FORM_LABEL[form];
  if (!signedOn) return { tone: 'missing', badge: '', text: `Add the date you signed and sent the ${L}.` };
  if (form === 'w9') return { tone: 'ok', badge: '', text: `${L} sent ${fmt(signedOn)}. It doesn't expire: send a new one only if your name, address or tax ID changes.` };
  const lapse = w8benLapses(signedOn);
  if (today > lapse) return { tone: 'lapsed', badge: `${L} lapsed`, text: `${L} lapsed on ${fmt(lapse)}. Send a new one before their next payment, or they may withhold US tax.` };
  if (today >= addDays(lapse, -RESEND_SOON_DAYS)) return { tone: 'soon', badge: `${L}: resend soon`, text: `${L} lapses on ${fmt(lapse)}. Send a new one before then.` };
  return { tone: 'ok', badge: '', text: `${L} signed ${fmt(signedOn)}, valid until ${fmt(lapse)}.` };
}

/** The hint under the form picker: why a brand asks for it. */
export const TAX_FORM_HINT: Record<TaxForm, string> = {
  w9: 'US brands usually ask for a W-9 before they pay you, so they can send you a 1099.',
  w8ben: 'US brands usually ask for a W-8BEN to confirm you are not a US person, so they don\'t withhold US tax.',
};

const KEPT = 'FlowGC keeps only which form and the date, never the form itself. ' + NOT_ADVICE;

/** The brand form's tax-form field: shown when the brand usually asks for one, or one is already tracked. */
export function taxFormField<E>(x: { region: string; country?: string | null; form?: string | null; date?: string | null; today: string; fmt: (iso: string) => string; onForm: (e: E) => void; onDate: (e: E) => void }) {
  const suggested = taxFormFor(x.region, x.country), form = (x.form === 'w9' || x.form === 'w8ben' ? x.form : '') as TaxForm | '';
  if (!suggested && !form) return null;
  return {
    value: form, options: [['', 'Not tracked'], ['w9', 'W-9'], ['w8ben', 'W-8BEN']] as [string, string][],
    onForm: x.onForm, date: x.date || '', onDate: x.onDate, dateMax: x.today,
    hint: !form && suggested ? TAX_FORM_HINT[suggested] : '', status: taxFormStatus(form || null, x.date, x.today, x.fmt), note: KEPT,
  };
}

/** Brand rows: a warning badge only when a W-8BEN needs resending (lapsing within 90 days, or lapsed). */
export function taxFormBadge(form: string | null | undefined, date: string | null | undefined, today: string, fmt: (iso: string) => string) {
  const st = taxFormStatus(form === 'w9' || form === 'w8ben' ? form : null, date, today, fmt);
  return st && st.badge ? { text: st.badge, tip: st.text, warn: true } : null;
}
