// Barter / PR deals (migration 16): a product instead of money.
//   barter     = content owed for the product (content_required = true)
//   PR package = free product, no obligation   (content_required = false)
// Their stage comes from the dates here, not from compute_deal_status,
// whose blocker and next action are about payments.

/** The deal dates as the app edits them (UIDates plus the two barter dates). */
export type BarterDates = {
  offerSent?: string; reminded?: string; agreed?: string; delivered?: string;
  declined?: string; cancelled?: string; shipped?: string; received?: string;
};

/**
 * PR:     cancelled > declined > posted > received > sent > requested > draft_offer
 * Barter: cancelled > declined > delivered > received > agreed > offer_follow_up > offer_sent > draft_offer
 * Codes are labelled by statusLabel (src/data/deals.ts).
 */
export function barterStatus(t: BarterDates, contentRequired: boolean): string {
  if (t.cancelled) return 'cancelled';
  if (t.declined) return 'declined';
  if (!contentRequired) {
    if (t.delivered) return 'posted';
    if (t.received) return 'received';
    if (t.shipped) return 'sent';
    if (t.offerSent) return 'requested';
    return 'draft_offer';
  }
  if (t.delivered) return 'delivered';
  if (t.received) return 'received';
  if (t.agreed) return 'agreed';
  if (t.reminded) return 'offer_follow_up';
  if (t.offerSent) return 'offer_sent';
  return 'draft_offer';
}

/** Date fields shown on a barter / PR deal, in pipeline order. */
export const barterDateFields = (contentRequired: boolean): [keyof BarterDates, string][] => contentRequired
  ? [['offerSent', 'Offer sent'], ['reminded', 'Reminded'], ['agreed', 'Agreed'], ['received', 'Product received'], ['delivered', 'Content delivered'], ['declined', 'Declined'], ['cancelled', 'Cancelled']]
  : [['offerSent', 'Requested'], ['shipped', 'Sent by brand'], ['received', 'Received'], ['delivered', 'Posted (optional)'], ['declined', 'Declined'], ['cancelled', 'Cancelled']];

/** Declined only before the brand says yes or ships; Cancelled only after. A date already set always shows. */
export const barterDateShown = (k: keyof BarterDates, t: BarterDates) => {
  const started = !!(t.agreed || t.shipped || t.received);
  return k === 'declined' ? !!(t.declined || (t.offerSent && !started)) : k === 'cancelled' ? !!(t.cancelled || started) : true;
};

/** The product value tooltip (spec wording). */
export const VALUE_TIP = "Use the brand's purchase price, or its selling price if it makes the product — not MRP. GST is excluded.";

/** An evidence link must be a plain http(s) URL (matches the database check). */
export const okLink = (s: string) => !s.trim() || (/^https?:\/\/\S+$/i.test(s.trim()) && s.trim().length <= 2000);

// ---------------------------------------------------------------------
// TDS threshold tracker (section 194R) and advisory warnings.
// Computed, never stored. Warnings never block saving or editing.
// ---------------------------------------------------------------------

/** 194R: TDS applies once a brand's benefits to you cross ₹20,000 in a financial year. */
export const TDS_LIMIT = 20000;
/** GST code for "Outside India" (src/lib/gst.ts OUTSIDE_INDIA). */
const OUTSIDE = '96';

/** Year the April–March financial year of a 'YYYY-MM-DD' date starts in. */
export const fyStart = (iso: string) => { const y = +iso.slice(0, 4), m = +iso.slice(5, 7); return m >= 4 ? y : y - 1; };
export const fyLabel = (y: number) => `FY ${y}–${String((y + 1) % 100).padStart(2, '0')}`;

/** The minimum a deal needs for the tracker. */
export type ProductDeal = { brandId: string; barter?: boolean; product?: { value: number | null; kept: boolean } | null; dates?: { received?: string } | null };

/**
 * Kept products received in one financial year, per brand. Counts only Barter / PR
 * deals with received_on set and product_kept = true (returned products are ₹0).
 * Barter and PR gifts share one total: the same ₹20,000 rule covers both.
 */
export function productTotal(deals: ProductDeal[], brandId: string, fy: number): number {
  let t = 0;
  for (const d of deals) {
    const r = d.dates?.received, p = d.product;
    if (d.barter && d.brandId === brandId && r && p && p.kept && p.value != null && fyStart(r) === fy) t += Number(p.value) || 0;
  }
  return Math.round(t * 100) / 100;
}

const inr = (n: number) => '₹' + Math.round(n).toLocaleString('en-IN');
export const CA = 'Confirm with your CA.';

/** Tracker line and banner for one brand and financial year. No banner for brands outside India. */
export function tdsView(total: number, brand: string, brandState: string, fy: number, currentFy: number) {
  const when = fy === currentFy ? 'this financial year' : 'in ' + fyLabel(fy);
  const crossed = total > TDS_LIMIT;
  return {
    line: `${inr(total)} of ${inr(TDS_LIMIT)} in kept products from ${brand} · ${fyLabel(fy)}`,
    crossed,
    banner: crossed && brandState !== OUTSIDE
      ? `You've received ${inr(total)} in products from ${brand} ${when} — the ₹20,000 TDS threshold is crossed. ${brand} may be required to deduct 10% TDS under section 194R. Ask ${brand} to share the TDS certificate.`
      : '',
  };
}

export const TIP_TDS = 'Brands must deduct 10% TDS once their total gifts to you cross ₹20,000 in a financial year. Check Form 26AS that the TDS was deposited against your PAN.';
export const TIP_KEPT = "Products you keep count as income for tax. Products returned after the shoot don't.";
export const TIP_MRP = 'Double-check this is the brand’s purchase/selling price, not MRP — overstating value overstates your own taxable income.';
export const TIP_GST = 'Barter deals may count as taxable supply under GST (Rule 27). This is legally unsettled — confirm with your CA.';
export const TIP_LUT = 'Zero-rating exports requires a valid LUT filed for this financial year.';

/** Looks like an MRP-style price: above ₹5,000 and ending in 99 (so 999 too), e.g. 5,999 or 12,999. */
export const looksLikeMrp = (v: number | null) => v != null && v > 5000 && Math.floor(v) % 100 === 99;
export const isOutsideIndia = (state: string | null | undefined) => state === OUTSIDE;

// Dismissed tips, remembered per user in this browser (localStorage can be unavailable).
const tipKey = (uid: string | null | undefined) => 'flowgc.tips.' + (uid || 'anon');
export function tipSeen(uid: string | null | undefined, id: string): boolean {
  try { return (JSON.parse(localStorage.getItem(tipKey(uid)) || '[]') as string[]).includes(id); } catch { return false; }
}
export function dismissTip(uid: string | null | undefined, id: string): void {
  try { const k = tipKey(uid), l = JSON.parse(localStorage.getItem(k) || '[]') as string[]; if (!l.includes(id)) localStorage.setItem(k, JSON.stringify([...l, id])); } catch { /* not remembered */ }
}

export type Note = { id: string; tone: 'info' | 'warn'; text: string; dismiss?: () => void };

/**
 * The warnings for a Barter / PR deal being edited, in display order.
 * dealKey identifies the deal for the once-per-deal MRP hint ('new' for an unsaved draft).
 * done(id) records a dismissal and should re-render.
 */
export function formNotes(o: { uid: string | null; dealKey: string; value: number | null; kept: boolean; gstReg: boolean; brandState: string; done: (id: string) => void }): Note[] {
  const out: Note[] = [];
  const once = (id: string, tone: Note['tone'], text: string) => { if (!tipSeen(o.uid, id)) out.push({ id, tone, text, dismiss: () => o.done(id) }); };
  if (looksLikeMrp(o.value)) once('mrp.' + o.dealKey, 'warn', TIP_MRP);
  once('tds', 'info', TIP_TDS);
  if (o.kept) once('kept', 'info', TIP_KEPT);
  if (o.gstReg) once('gst', 'info', TIP_GST);
  if (o.gstReg && isOutsideIndia(o.brandState)) out.push({ id: 'lut', tone: 'warn', text: TIP_LUT });
  return out;
}

// ---------------------------------------------------------------------
// Financial-year product summary (dashboard card + CSV for the CA).
// Same counting rules as the tracker: kept products with a received date.
// Brands outside India are included here (they only skip the banner).
// ---------------------------------------------------------------------

export type SummaryDeal = {
  brandId: string; barter?: boolean; project: string;
  product?: { content: boolean; desc: string; value: number | null; basis: string; kept: boolean; link: string } | null;
  dates?: { received?: string } | null;
};
export type SummaryBrand = { id: string; name: string; state?: string };

/** Financial years that have a received Barter / PR product, plus the current one, newest first. */
export function fyOptions(deals: SummaryDeal[], currentFy: number): number[] {
  const set = new Set([currentFy]);
  for (const d of deals) if (d.barter && d.dates?.received) set.add(fyStart(d.dates.received));
  return [...set].sort((a, b) => b - a);
}

export function fySummary(deals: SummaryDeal[], brands: SummaryBrand[], fy: number) {
  const byId = new Map(brands.map(b => [b.id, b]));
  const rows = deals
    .filter(d => d.barter && d.dates?.received && fyStart(d.dates.received) === fy)
    .sort((a, b) => a.dates!.received!.localeCompare(b.dates!.received!))
    .map(d => {
      const p = d.product, b = byId.get(d.brandId), counted = p && p.kept && p.value != null ? Number(p.value) || 0 : 0;
      return { received: d.dates!.received!, brandId: d.brandId, brand: b?.name ?? 'Brand', outside: isOutsideIndia(b?.state), project: d.project,
        type: p && !p.content ? 'PR gift' : 'Barter', product: p?.desc ?? '', basis: p?.basis ?? '', value: p?.value ?? null, kept: !!p?.kept, counted, link: p?.link ?? '' };
    });
  const totals = new Map<string, { brand: string; outside: boolean; total: number }>();
  for (const r of rows) {
    const t = totals.get(r.brandId) ?? { brand: r.brand, outside: r.outside, total: 0 };
    t.total += r.counted; totals.set(r.brandId, t);
  }
  const perBrand = [...totals.values()].map(t => ({ ...t, total: Math.round(t.total * 100) / 100, crossed: t.total > TDS_LIMIT }))
    .sort((a, b) => b.total - a.total || a.brand.localeCompare(b.brand));
  return {
    fy, rows, perBrand,
    total: Math.round(rows.reduce((a, r) => a + r.counted, 0) * 100) / 100,
    brandCount: perBrand.filter(b => b.total > 0).length,
    crossed: perBrand.filter(b => b.crossed),
  };
}

const BASIS_NAME: Record<string, string> = { purchase_price: "Brand's purchase price", selling_price: "Brand's selling price", market_value: 'Market value' };
const cell = (v: unknown) => { const t = v == null ? '' : String(v); return /[",\n\r]/.test(t) || /^[=+\-@]/.test(t) ? '"' + (/^[=+\-@]/.test(t) ? "'" : '') + t.replace(/"/g, '""') + '"' : t; };
const line = (xs: unknown[]) => xs.map(cell).join(',');

/** CSV for the CA: one row per product received in the year, then the per-brand totals. */
export function summaryCsv(s: ReturnType<typeof fySummary>): string {
  const out = [
    line(['FlowGC Barter / PR products', fyLabel(s.fy)]),
    line(['Kept products with a received date count toward the ₹20,000 TDS threshold (section 194R). Returned products count as 0. Advisory only. Confirm with your CA.']),
    '',
    line(['Received on', 'Brand', 'Brand location', 'Project', 'Type', 'Product', 'Value basis', 'Product value (INR, excl. GST)', 'Kept', 'Counted (INR)', 'Evidence link']),
    ...s.rows.map(r => line([r.received, r.brand, r.outside ? 'Outside India' : 'India', r.project, r.type, r.product, BASIS_NAME[r.basis] ?? '', r.value ?? '', r.kept ? 'Yes' : 'No (returned)', r.counted, r.link])),
    '',
    line(['Brand', 'Brand location', 'Kept products (INR)', 'Crossed ₹20,000']),
    ...s.perBrand.map(b => line([b.brand, b.outside ? 'Outside India' : 'India', b.total, b.crossed ? 'Yes' : 'No'])),
    line(['Total', '', s.total, '']),
  ];
  return out.join('\r\n') + '\r\n';
}

/** Saves text as a file in the browser. The BOM lets Excel read ₹ correctly. */
export function downloadCsv(name: string, text: string) {
  const url = URL.createObjectURL(new Blob(['﻿' + text], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
