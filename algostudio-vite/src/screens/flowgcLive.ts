// Live data for FlowGCApp (the live dashboard only). Loads from the data layer and maps
// rows into the shapes the prototype logic already uses. Server-derived
// values (status, next action, balances) travel in `srv` and are shown
// as returned; the screen never recomputes them.
import { supabase } from '@/lib/supabase';
import { todayIn } from '@/lib/dates';
import { getMyProfile, updateFullName, updateTaxPct, updateRegion, updateTimezone } from '@/data/profile';
import { asRegion, setShownRegion, type Region } from '@/lib/region';
import { moreFromRow, MORE_COLUMNS, disclosurePatch } from '@/lib/dealTerms';
import { isMissingColumn } from '@/data/errors';
import { listBrands, createBrand, updateBrand, deleteBrand } from '@/data/brands';
import { listDeals, listWaitingDeals, createDeal, updateDeal, deleteDeal, previewStatus, BARTER_PR, type DealInput } from '@/data/deals';
import { listPayments, createPayment, setDisputed, setWrittenOff } from '@/data/payments';
import { listReceipts, createReceipt, deleteReceipt, signedUrls, signedUrl, checkScreenshot, updateReceiptExport, type ExportFields } from '@/data/receipts';
import { listLuts, saveLut, deleteLut, listSkips } from '@/data/exports';
import { moneySummary, countOwedPayments } from '@/data/money';
import { insightsSummary } from '@/data/insights';
import { listPosts, createPost, updatePost, deletePost, markPosted, type Post, type PostInput } from '@/data/posts';

/** Label of the payment added when a deal's price goes up after payments exist. */
export const BALANCE_LABEL = 'Balance after price change';

export type UIDates = { offerSent: string; reminded: string; agreed: string; delivered: string; invoiced: string; declined: string; cancelled: string; shipped?: string; received?: string };
/** Barter / PR product fields as the deal form edits them (migration 16). value is ₹, GST excluded. */
export type UIProduct = { content: boolean; desc: string; value: number | null; basis: string; kept: boolean; link: string };
/** What the price includes and the usage rights, as the deal form edits them. */
export type UITerms = { usage: string; usageEnd: string; rev: number; hooks: number };
/** A scheduled post as the calendar edits it. time is 'HH:MM' or ''. */
export type UIPost = {
  id: string; dealId: string | null; title: string; platform: string; format: string;
  date: string; time: string; draft: boolean; remind: 'none' | '1h' | '1d';
  caption: string; approval: string; postedAt: string; url: string;
  /** Needs an ad disclosure (#ad / Paid partnership), migration 19. */
  disclosure?: boolean;
  /** What it was when the form opened, so an untouched post doesn't send it. */
  disclosureWas?: boolean;
};

const REMIND_MIN = { none: null, '1h': 60, '1d': 1440 } as const;
const toUIPost = (p: Post): UIPost => ({
  id: p.id, dealId: p.deal_id, title: p.title, platform: p.platform, format: p.format,
  date: p.post_on, time: p.post_at ? p.post_at.slice(0, 5) : '', draft: p.is_draft,
  remind: p.remind_minutes_before === 60 ? '1h' : p.remind_minutes_before === 1440 ? '1d' : 'none',
  caption: p.caption ?? '', approval: p.approval_due_on ?? '', postedAt: p.posted_at ?? '', url: p.post_url ?? '',
  disclosure: !!(p as { disclosure_required?: boolean }).disclosure_required,
});
const postToDb = (x: Omit<UIPost, 'id' | 'postedAt' | 'url'>): PostInput => ({
  deal_id: x.dealId || null, title: x.title.trim(), platform: x.platform, format: x.format,
  post_on: x.date, post_at: x.time || null, is_draft: x.draft, remind_minutes_before: REMIND_MIN[x.remind],
  caption: x.caption.trim() || null, approval_due_on: x.approval || null,
  // Only when ticked or changed, so a post that never used it saves exactly as before.
  ...disclosurePatch(x.disclosure, x.disclosureWas),
});

const toDb = (t: UIDates) => ({
  offer_sent_on: t.offerSent || null,
  offer_reminded_on: t.reminded || null,
  terms_agreed_on: t.agreed || null,
  delivered_on: t.delivered || null,
  invoiced_on: t.invoiced || null,
  declined_on: t.declined || null,
  cancelled_on: t.cancelled || null,
});

export async function loadAll() {
  const [profile, session] = await Promise.all([getMyProfile(), supabase().auth.getSession()]);
  const today = todayIn(profile?.timezone);
  // Formatters (lib/format.ts) follow the creator's region from here on.
  const region = asRegion(profile?.region);
  setShownRegion(region, profile?.timezone);
  const [brands, deals, waiting, payments, receipts, money, insights, posts] = await Promise.all([
    listBrands(), listDeals(), listWaitingDeals(), listPayments(), listReceipts(), moneySummary(today),
    // Insights are optional: if they fail (already logged), hide the box instead of failing the app.
    insightsSummary(today).catch(() => []),
    // Calendar posts are optional too: until migration 14 is applied the table is missing,
    // and the calendar says so instead of the whole app failing (null = unavailable).
    listPosts().catch(() => null),
  ]);
  // LUTs and skipped-IGST records (migration 21) are optional extras: if they fail (already logged), show none.
  const [luts, skips] = await Promise.all([listLuts().catch(() => []), listSkips().catch(() => [])]);

  const receiptsBy: Record<string, object[]> = {};
  for (const r of receipts) {
    (receiptsBy[r.payment_id] ??= []).push({ id: r.id, amount: r.amount_received, date: r.received_on, method: r.method ?? '', utr: r.utr ?? '', shot: r.screenshot_path ? { path: r.screenshot_path, name: '', url: '' } : null,
      fira: r.fira_received_on ?? '', fees: r.fees, feesCurrency: r.fees_currency ?? '', creditedInr: r.credited_inr });
  }
  const paymentsBy: Record<string, object[]> = {};
  for (const p of payments) {
    if (!p.id || !p.deal_id) continue;
    (paymentsBy[p.deal_id] ??= []).push({
      id: p.id, label: p.label ?? '', amount: p.amount ?? 0, dueDate: p.due_date ?? '',
      disputedAt: p.disputed_on ?? '', writtenOffAt: p.written_off_on ?? '',
      receipts: receiptsBy[p.id] ?? [],
      srv: { received: p.received_amount ?? 0, outstanding: p.outstanding_amount ?? 0, fullyPaid: !!p.is_fully_paid },
    });
  }

  return {
    today,
    timezone: profile?.timezone ?? null,
    region,
    /** false only for new accounts that haven't answered "Where are you based?". */
    regionConfirmed: profile?.region_confirmed ?? true,
    profileId: profile?.id ?? null,
    gstReg: !!profile?.gst_registered,
    fullName: profile?.full_name ?? '',
    taxPct: profile?.tax_set_aside_pct ?? 20,
    /** GST rate in % (migration 21, default 18). */
    gstRate: profile?.gst_rate ?? 18,
    email: session.data.session?.user.email ?? '',
    brands: brands.map(b => ({ id: b.id, name: b.name, phone: b.phone ?? '', email: b.email ?? '', instagram: b.instagram ?? '', state: b.state ?? '', country: (b as { country?: string | null }).country ?? '', taxForm: b.tax_form ?? '', taxFormOn: b.tax_form_signed_on ?? '' })),
    deals: deals.filter(d => d.id).map(d => ({
      id: d.id!, brandId: d.brand_id, project: d.project_name ?? '', currency: d.currency ?? 'INR', amount: d.offer_amount,
      barter: d.deal_type === BARTER_PR,
      product: { content: d.content_required ?? true, desc: d.product_description ?? '', value: d.product_value, basis: d.value_basis ?? '', kept: d.product_kept ?? true, link: d.evidence_link ?? '' } as UIProduct,
      dates: { offerSent: d.offer_sent_on ?? '', reminded: d.offer_reminded_on ?? '', agreed: d.terms_agreed_on ?? '', delivered: d.delivered_on ?? '', invoiced: d.invoiced_on ?? '', declined: d.declined_on ?? '', cancelled: d.cancelled_on ?? '', shipped: d.shipped_on ?? '', received: d.received_on ?? '' },
      usage: d.usage_rights ?? '', usageEnd: d.usage_ends_on ?? '', rev: d.revisions ?? 2, hooks: d.hook_variants ?? 1,
      // Optional terms (migration 19). Before it is live the columns are missing and read as not set.
      more: moreFromRow(d as unknown as Record<string, unknown>),
      payments: paymentsBy[d.id!] ?? [],
      srv: { status: d.status, nextAction: d.next_action, paymentCount: d.payment_count ?? 0, openPaymentCount: d.open_payment_count ?? 0 },
    })),
    waitingIds: waiting.map(d => d.id),
    money,
    owedCount: countOwedPayments(payments, deals),
    insights,
    posts: posts ? posts.map(toUIPost) : null,
    luts: luts.map(l => ({ fy: l.fy_start, arn: l.arn ?? '', filedOn: l.filed_on ?? '' })),
    skips: skips.map(k => ({ invoice: k.invoice_number, issuedOn: k.issued_on, fy: k.fy_start, billedTo: k.billed_to ?? '' })),
  };
}

export const actions = {
  /**
   * Creates the brand first when the name is new. Returns the deal id.
   * balance: when an edit raises the price of a deal that already has payments,
   * the extra amount is added as its own payment so it shows as owed everywhere.
   */
  /** True when the last saveDeal had to leave the optional terms out (migration 19 isn't on this database yet). */
  moreSkipped: false,
  async saveDeal(x: { id: string | null; brandId: string | null; brandName: string; project: string; currency: string; amount: number | null; dates: UIDates; terms: UITerms; balance?: number; barter?: boolean; wasBarter?: boolean; more?: Record<string, unknown>; product?: UIProduct }) {
    const brandId = x.brandId ?? (await createBrand({ name: x.brandName })).id;
    const fields: DealInput = { brand_id: brandId, project_name: x.project, offer_amount: x.barter ? null : x.amount, currency: x.barter ? (x.currency || 'INR') : x.currency, ...toDb(x.dates),
      usage_rights: x.terms.usage.trim() || null, usage_ends_on: x.terms.usageEnd || null, revisions: x.terms.rev, hook_variants: x.terms.hooks };
    // deal_type is only sent when barter is involved, so paid deals save as before.
    if (x.barter) {
      const p = x.product;
      Object.assign(fields, {
        deal_type: BARTER_PR, content_required: p ? p.content : true,
        product_description: p?.desc.trim() || null, product_value: p?.value ?? null, value_basis: p?.basis || null,
        product_kept: p ? p.kept : true, evidence_link: p?.link.trim() || null,
        shipped_on: x.dates.shipped || null, received_on: x.dates.received || null,
      });
    } else if (x.wasBarter) {
      // Back to a paid deal: clear the product fields so no stale value counts anywhere.
      Object.assign(fields, { deal_type: 'paid', content_required: true, product_description: null, product_value: null, value_basis: null, product_kept: true, evidence_link: null, shipped_on: null, received_on: null });
    }
    // Optional terms: only the changed columns (lib/dealTerms.ts morePatch).
    const more = x.more && Object.keys(x.more).length ? x.more : null;
    if (more) Object.assign(fields, more);
    actions.moreSkipped = false;
    // If this database doesn't have migration 19 yet, save the deal without the new terms rather than fail.
    const without = () => { const f = { ...fields } as Record<string, unknown>; for (const c of MORE_COLUMNS) delete f[c]; actions.moreSkipped = true; return f as DealInput; };
    if (!x.id) { try { return await createDeal(fields); } catch (e) { if (more && isMissingColumn(e)) return createDeal(without()); throw e; } }
    try { await updateDeal(x.id, fields); } catch (e) { if (more && isMissingColumn(e)) await updateDeal(x.id, without()); else throw e; }
    if (x.balance && x.balance > 0)
      await createPayment({ deal_id: x.id, currency: x.currency, label: BALANCE_LABEL, amount: x.balance, due_date: null });
    return x.id;
  },
  deleteDeal,
  /** Deletes the brand's deals (with their payments and screenshots), then the brand. */
  async deleteBrandAndDeals(brandId: string, dealIds: string[]) {
    for (const id of dealIds) await deleteDeal(id);
    await deleteBrand(brandId);
  },
  /** The brand's answer to the offer: agreed or declined on that date. */
  setReply: (dealId: string, agreed: boolean, date: string) =>
    updateDeal(dealId, agreed ? { terms_agreed_on: date } : { declined_on: date }),
  markDate: (dealId: string, key: 'offerSent' | 'reminded', today: string) =>
    updateDeal(dealId, key === 'offerSent' ? { offer_sent_on: today } : { offer_reminded_on: today }),
  addPayment: (x: { dealId: string; currency: string; label: string; amount: number; dueDate: string }) =>
    createPayment({ deal_id: x.dealId, currency: x.currency, label: x.label, amount: x.amount, due_date: x.dueDate || null }),
  addReceipt: (x: { paymentId: string; amount: number; date: string; method: string; utr: string; file: File | null; exp?: Partial<ExportFields> }) =>
    createReceipt({ payment_id: x.paymentId, amount_received: x.amount, received_on: x.date, method: x.method || null, utr: x.utr, ...(x.exp || {}) }, x.file),
  /** FIRA, fees and rupees credited on a receipt that already exists (migration 21). */
  setReceiptExport: (id: string, x: Partial<ExportFields>) => updateReceiptExport(id, x),
  saveLut: (x: { fy_start: number; arn?: string | null; filed_on?: string | null }) => saveLut(x),
  deleteLut: (fy: number) => deleteLut(fy),
  deleteReceipt,
  signedUrls,
  signedUrl,
  checkScreenshot,
  addBrand: async (x: { name: string; phone: string; email: string; instagram: string; state?: string; country?: string; tax_form?: string | null; tax_form_signed_on?: string | null }) =>
    (await createBrand({ name: x.name, phone: x.phone || null, email: x.email || null, instagram: x.instagram || null, state: x.state || null, country: x.country || null, tax_form: x.tax_form || null, tax_form_signed_on: x.tax_form_signed_on || null })).id,
  /** Only the fields passed are written (see updateBrand). */
  editBrand: (id: string, x: { name?: string; phone?: string; email?: string; instagram?: string; state?: string; country?: string; tax_form?: string | null; tax_form_signed_on?: string | null }) => updateBrand(id, x),
  deleteBrand,
  setDisputed,
  setWrittenOff,
  previewStatus: (dates: UIDates, paymentCount: number, openPaymentCount: number, receivedPaymentCount: number) =>
    previewStatus(toDb(dates), paymentCount, openPaymentCount, receivedPaymentCount),
  saveName: (profileId: string, name: string) => updateFullName(profileId, name),
  saveTaxPct: (profileId: string, pct: number) => updateTaxPct(profileId, pct),
  /** Region + time zone. Changes defaults for new deals only; saved deals are not touched. */
  saveRegion: (profileId: string, region: Region, timezone: string) =>
    updateRegion(profileId, region, timezone).then(() => setShownRegion(region, timezone)),
  saveTimezone: (profileId: string, region: Region, timezone: string) =>
    updateTimezone(profileId, timezone).then(() => setShownRegion(region, timezone)),
  /** Creates the post when id is null. Returns its id. */
  async savePost(id: string | null, x: Omit<UIPost, 'id' | 'postedAt' | 'url'>) {
    if (!id) return createPost(postToDb(x));
    await updatePost(id, postToDb(x));
    return id;
  },
  deletePost,
  markPosted: (id: string, url: string) => markPosted(id, url.trim() || null),
  /** Calendar timeline: marking a later step fills an empty earlier one with the same date. */
  setDealStep: (dealId: string, step: 'delivered' | 'invoiced', date: string, delivered: string) =>
    updateDeal(dealId, step === 'delivered' ? { delivered_on: date } : { invoiced_on: date, delivered_on: delivered || date }),
};
