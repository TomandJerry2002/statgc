// Live data for FlowGCMobile (/mobile). Uses the same data layer as the desktop app
// (flowgcLive), mapped into the mobile app's simple deal shape:
//   { id, brand, project, amount, cur, due, status: 'progress' | 'invoiced' | 'paid', paidOn }
//
// How the mobile stages map onto the backend (no schema changes):
// - Paid: the deal has payments and every one is fully paid (or written off).
//   paidOn is the latest receipt date.
// - Invoiced: at least one open payment's label starts with "Invoice".
// - Not invoiced: anything else. A deal with no payments yet has no due date.
// - due: the earliest due date among the deal's open payments.
// Declined and cancelled deals stay on the desktop app only.
// Barter / PR deals (a product instead of money) are kept apart in `products`,
// so they never reach the cash totals or the paid / invoiced actions.
import { loadAll, actions, type UIDates, type UIProduct, type UITerms } from './flowgcLive';
import { barterCurrency, shownRegion } from '@/lib/region';
import { createPayment, updatePayment } from '@/data/payments';

export const INVOICE = 'Invoice';
const PAYMENT = 'Payment';
const PREFIX = INVOICE + ' · ';

type Pay = { id: string; label: string; amount: number; dueDate: string; writtenOffAt: string; receipts: { id: string; amount: number; date: string }[]; srv: { outstanding: number; fullyPaid: boolean } };
type LiveDeal = { id: string; brandId: string; project: string; currency: string; amount: number; barter: boolean; product: UIProduct; dates: UIDates; usage: string; usageEnd: string; rev: number; hooks: number; payments: Pay[]; srv: { status: string } };

/** A Barter / PR deal on mobile. dates and terms are kept whole so a save never clears what the desktop set. */
export type MProduct = { id: string; brandId: string; brand: string; project: string; product: UIProduct; dates: UIDates; terms: UITerms };

export type MDeal = {
  id: string; brandId: string; brand: string; project: string; amount: number; cur: string;
  due: string; status: 'progress' | 'invoiced' | 'paid'; paidOn: string | null; pays: Pay[];
};

const isInvoice = (label: string) => label === INVOICE || label.startsWith(PREFIX);
const toInvoice = (label: string) => (isInvoice(label) ? label : label === PAYMENT ? INVOICE : PREFIX + label);
const fromInvoice = (label: string) => (label === INVOICE ? PAYMENT : label.startsWith(PREFIX) ? label.slice(PREFIX.length) : label);

function toMobile(d: LiveDeal, brandName: string): MDeal {
  const pays = d.payments.filter(p => !p.writtenOffAt);
  const open = pays.filter(p => !p.srv.fullyPaid);
  const base = { id: d.id, brandId: d.brandId, brand: brandName, project: d.project, amount: d.amount, cur: d.currency, pays };
  if (pays.length && !open.length) {
    const dates = pays.flatMap(p => p.receipts.map(r => r.date)).sort();
    return { ...base, due: pays.map(p => p.dueDate).filter(Boolean).sort()[0] || dates[dates.length - 1] || '', status: 'paid', paidOn: dates[dates.length - 1] || null };
  }
  const due = open.map(p => p.dueDate).filter(Boolean).sort()[0] || '';
  return { ...base, due, status: open.some(p => isInvoice(p.label)) ? 'invoiced' : 'progress', paidOn: null };
}

export async function loadMobile() {
  const all = await loadAll();
  const names: Record<string, string> = {};
  const brands: Record<string, { id: string; email: string; state: string; country: string; taxForm: string; taxFormOn: string }> = {};
  for (const b of all.brands) { names[b.id] = b.name; brands[b.name] = { id: b.id, email: b.email, state: (b as { state?: string }).state ?? '', country: (b as { country?: string }).country ?? '', taxForm: (b as { taxForm?: string }).taxForm ?? '', taxFormOn: (b as { taxFormOn?: string }).taxFormOn ?? '' }; }
  const open = (all.deals as unknown as LiveDeal[])
    .filter(d => !d.dates.cancelled && !d.dates.declined && d.srv.status !== 'cancelled' && d.srv.status !== 'declined');
  const deals = open.filter(d => !d.barter).map(d => toMobile(d, names[d.brandId] ?? 'Brand'));
  const products: MProduct[] = open.filter(d => d.barter).map(d => ({ id: d.id, brandId: d.brandId, brand: names[d.brandId] ?? 'Brand', project: d.project,
    product: d.product, dates: d.dates, terms: { usage: d.usage, usageEnd: d.usageEnd, rev: d.rev, hooks: d.hooks } }));
  return { today: all.today, region: all.region, regionConfirmed: all.regionConfirmed, timezone: all.timezone, profileId: all.profileId, taxPct: all.taxPct, gstRate: all.gstRate, luts: all.luts, skips: all.skips, gstReg: all.gstReg, name: all.fullName || all.email.split('@')[0] || '', email: all.email, deals, products, brands };
}

export const mobileActions = {
  /** New deal from the + sheet: an agreed deal with one payment for the full amount. */
  async createDeal(x: { brandId: string | null; brand: string; project: string; amount: number; cur: string; due: string; status: string }, today: string) {
    const id = await actions.saveDeal({
      id: null, brandId: x.brandId, brandName: x.brand, project: x.project, currency: x.cur, amount: x.amount,
      dates: { offerSent: '', reminded: '', agreed: today, delivered: '', invoiced: '', declined: '', cancelled: '' },
      terms: { usage: '', usageEnd: '', rev: 2, hooks: 1 },
    });
    await createPayment({ deal_id: id, currency: x.cur, label: x.status === 'invoiced' ? INVOICE : PAYMENT, amount: x.amount, due_date: x.due || null });
  },

  /** New or edited Barter / PR deal from the + sheet: no amount, no payment. */
  async saveBarter(x: { id: string | null; brandId: string | null; brand: string; project: string; product: UIProduct; dates: UIDates; terms: UITerms }) {
    await actions.saveDeal({ id: x.id, brandId: x.brandId, brandName: x.brand, project: x.project, currency: barterCurrency(shownRegion()), amount: null, barter: true, wasBarter: true,
      product: x.product, dates: x.dates, terms: x.terms });
  },

  /** Moves the deal to a mobile stage. */
  async setStage(d: MDeal, stage: string, today: string) {
    if (stage === d.status) return;
    if (d.status === 'paid') {
      // Undo "paid": remove the receipts recorded on the paid date, which is what "Mark as paid" adds.
      for (const p of d.pays) for (const r of p.receipts) if (r.date === d.paidOn) await actions.deleteReceipt(r.id);
      // Fall through so the labels match the stage picked (invoiced or not invoiced).
    }
    if (stage === 'paid') {
      let open = d.pays.filter(p => !p.srv.fullyPaid);
      if (!d.pays.length) {
        const id = await createPayment({ deal_id: d.id, currency: d.cur, label: INVOICE, amount: d.amount, due_date: d.due || today });
        open = [{ id, label: INVOICE, amount: d.amount, dueDate: d.due || today, writtenOffAt: '', receipts: [], srv: { outstanding: d.amount, fullyPaid: false } }];
      }
      for (const p of open) {
        const amt = p.srv.outstanding > 0 ? p.srv.outstanding : p.amount;
        await actions.addReceipt({ paymentId: p.id, amount: amt, date: today, method: '', utr: '', file: null });
      }
      return;
    }
    const want = stage === 'invoiced';
    if (!d.pays.length) {
      if (want) await createPayment({ deal_id: d.id, currency: d.cur, label: INVOICE, amount: d.amount, due_date: d.due || null });
      return;
    }
    for (const p of d.pays) {
      if (d.status !== 'paid' && p.srv.fullyPaid) continue;
      const label = want ? toInvoice(p.label) : fromInvoice(p.label);
      if (label !== p.label) await updatePayment(p.id, { label });
    }
  },

  /** Sets the due date on the earliest open payment, or adds a payment when there is none. */
  async setDue(d: MDeal, due: string) {
    const open = d.pays.filter(p => !p.srv.fullyPaid).sort((a, b) => (a.dueDate || '9').localeCompare(b.dueDate || '9'));
    if (open.length) return updatePayment(open[0].id, { due_date: due });
    if (!d.pays.length) await createPayment({ deal_id: d.id, currency: d.cur, label: PAYMENT, amount: d.amount, due_date: due });
  },

  /** After sending an invoice: label the open payments as invoiced and set the due date. */
  async invoiced(d: MDeal, due: string) {
    const open = d.pays.filter(p => !p.srv.fullyPaid);
    if (!open.length) {
      if (!d.pays.length) await createPayment({ deal_id: d.id, currency: d.cur, label: INVOICE, amount: d.amount, due_date: due });
      return;
    }
    for (const p of open) await updatePayment(p.id, { label: toInvoice(p.label), due_date: p.dueDate && p.dueDate < due ? p.dueDate : due });
  },

  deleteDeal: (d: MDeal, _today?: string) => actions.deleteDeal(d.id),

  setBrandEmail: (brandId: string, email: string) => actions.editBrand(brandId, { email }),
  /** Brand country (migration 19); st is the GST state it implies for an India creator (Outside India), or null to leave it. */
  setBrandCountry: (brandId: string, country: string, st: string | null) => actions.editBrand(brandId, { country, ...(st ? { state: st } : {}) }),
  /** Exports (Phase 4d, migration 21): FIRA / fees / rupees credited on a receipt, and LUTs per financial year. */
  setReceiptExport: actions.setReceiptExport,
  saveLut: actions.saveLut,
  deleteLut: actions.deleteLut,
  /** W-9 / W-8BEN and the date it was signed (migration 21). */
  setBrandTaxForm: (brandId: string, form: string, signedOn: string) => actions.editBrand(brandId, { tax_form: form || null, tax_form_signed_on: form ? signedOn || null : null }),
  saveName: actions.saveName,
  saveRegion: actions.saveRegion,
};
