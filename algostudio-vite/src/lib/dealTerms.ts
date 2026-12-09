/**
 * The optional deal terms added in migration 19 (Phase 3): payment terms, PO number, usage type and start,
 * exclusivity, kill fee, raw footage, gifted product value, agency commission, and the disclosure default for
 * new planned posts. Everything is optional; an empty form means "behaves as before".
 */
export type PaymentTerms = 'receipt' | 'net15' | 'net30' | 'net45' | 'net60';
export const TERMS_DAYS: Record<PaymentTerms, number> = { receipt: 0, net15: 15, net30: 30, net45: 45, net60: 60 };

/** Due date for an invoice dated `invoiceOn` (YYYY-MM-DD) under these terms. Calendar days, computed in UTC. */
export function dueDateFor(invoiceOn: string, terms: PaymentTerms): string {
  const [y, m, d] = invoiceOn.slice(0, 10).split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + TERMS_DAYS[terms])).toISOString().slice(0, 10);
}

const round2 = (n: number) => Math.round(n * 100) / 100;

/** Gross, the agency's commission and what the creator keeps. Null when no commission is set. */
export function commissionSplit(gross: number | null | undefined, pct: number | null | undefined) {
  if (!(gross! > 0) || pct == null || !(pct > 0)) return null;
  const commission = round2(gross! * pct / 100);
  return { gross: round2(gross!), pct, commission, net: round2(gross! - commission) };
}

/** The form's values: strings for inputs, booleans for toggles. */
export type DealMore = {
  terms: string; po: string; usageType: string; usageStart: string; exclCat: string; exclEnd: string;
  killFee: string; raw: boolean; rawFee: string; gifted: string; commission: string; disclose: boolean;
};
/** What a deal has when none of these are set (and what the database gives a deal created after migration 19). */
export const MORE_DEFAULTS: DealMore = {
  terms: '', po: '', usageType: '', usageStart: '', exclCat: '', exclEnd: '',
  killFee: '', raw: false, rawFee: '', gifted: '', commission: '', disclose: true,
};
/** [form key, deals column, kind] */
const COLUMNS: [keyof DealMore, string, 'text' | 'date' | 'money' | 'pct' | 'bool'][] = [
  ['terms', 'payment_terms', 'text'], ['po', 'po_number', 'text'], ['usageType', 'usage_type', 'text'],
  ['usageStart', 'usage_starts_on', 'date'], ['exclCat', 'exclusivity_category', 'text'], ['exclEnd', 'exclusivity_ends_on', 'date'],
  ['killFee', 'kill_fee', 'money'], ['raw', 'raw_footage_included', 'bool'], ['rawFee', 'raw_footage_fee', 'money'],
  ['gifted', 'gifted_value', 'money'], ['commission', 'agency_commission_pct', 'pct'], ['disclose', 'disclosure_default', 'bool'],
];

/**
 * A deals / deals_with_status row → form values. Missing columns (before migration 19 is live) read as
 * not set, and a missing disclosure_default reads as false, like every deal made before migration 19.
 */
export function moreFromRow(row: Record<string, unknown>): DealMore {
  const out = { ...MORE_DEFAULTS };
  for (const [k, col, kind] of COLUMNS) {
    const v = row[col];
    if (kind === 'bool') (out as Record<string, unknown>)[k] = v === true;
    else (out as Record<string, unknown>)[k] = v == null ? '' : String(v);
  }
  return out;
}

const parseNum = (s: string) => { const t = (s || '').replace(/,/g, '').trim(); return t === '' ? null : Number(t); };

/** Problems with the form's values, keyed by form key. `usageEnd` is the existing usage end date. */
export function moreErrors(m: DealMore, usageEnd?: string): Partial<Record<keyof DealMore, string>> {
  const e: Partial<Record<keyof DealMore, string>> = {};
  for (const k of ['killFee', 'rawFee', 'gifted'] as const) { const n = parseNum(m[k]); if (n !== null && !(n >= 0)) e[k] = 'Enter an amount of 0 or more'; }
  const c = parseNum(m.commission); if (c !== null && !(c >= 0 && c <= 100)) e.commission = 'Commission is a percentage from 0 to 100';
  if (m.usageStart && usageEnd && m.usageStart > usageEnd) e.usageStart = 'Usage can’t start after it ends';
  if (m.po.trim().length > 100) e.po = 'Up to 100 characters';
  if (m.exclCat.trim().length > 100) e.exclCat = 'Up to 100 characters';
  return e;
}

/**
 * Only the columns whose value changed, in database form ('' → null, amounts as numbers).
 * Unchanged fields are left out, so saving a deal that doesn't use these terms sends none of them.
 */
export function morePatch(orig: DealMore, cur: DealMore): Record<string, string | number | boolean | null> {
  const out: Record<string, string | number | boolean | null> = {};
  const dbValue = (kind: string, v: string | boolean) => kind === 'bool' ? v as boolean
    : kind === 'money' || kind === 'pct' ? (n => n === null ? null : Math.round(n * 100) / 100)(parseNum(v as string))
    : (v as string).trim() || null;
  for (const [k, col, kind] of COLUMNS) {
    const before = dbValue(kind, orig[k]), after = dbValue(kind, cur[k]);
    if (before !== after) out[col] = after;   // compared as stored, so "  " vs "" is no change
  }
  // Raw footage switched off: its fee goes too.
  if (!cur.raw && orig.raw && cur.rawFee) out.raw_footage_fee = null;
  return out;
}

/**
 * Whether a deal has extra terms someone actually entered. Database defaults don't count:
 * raw_footage_included = false is "not entered", and disclosure_default is ignored entirely
 * (migration 19 sets it to true on every new deal, so it can't tell us anything about the user).
 */
export function hasEnteredExtras(m: DealMore): boolean {
  return !!(m.terms || m.po.trim() || m.usageType || m.usageStart || m.exclCat.trim() || m.exclEnd
    || m.killFee !== '' || m.raw || m.rawFee !== '' || m.gifted !== '' || m.commission !== '');
}

/** Column names of the patch, so a save can retry without them if the database doesn't have them yet. */
export const MORE_COLUMNS = COLUMNS.map(c => c[1]);

/**
 * scheduled_posts.disclosure_required for a save: only when it is ticked or was ticked when the form opened,
 * so a post that never used disclosure saves exactly as before (and works before migration 19).
 */
export const disclosurePatch = (now?: boolean, was?: boolean): { disclosure_required?: boolean } =>
  now || was ? { disclosure_required: !!now } : {};
