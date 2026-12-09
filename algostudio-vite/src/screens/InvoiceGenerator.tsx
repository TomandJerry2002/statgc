// @ts-nocheck
// Generated from "Invoice Generator.dc.html" by scripts/dc-convert.js. Inline styles and logic are kept as in the prototype so it renders the same.
import React from 'react';
import { DCLogic, DCHost, sty, T, S, L, R, hostPos, XImport } from '@/dc/runtime';
import { supabase } from '@/lib/supabase';
import { Loader } from '@/lib/auth';
import { getMyProfile, updateGstRate } from '@/data/profile';
import { listLuts, addSkip } from '@/data/exports';
import { exportInvoice, inrEquivalent, rbiRate } from '@/lib/exports';
import { dealForInvoice } from '@/data/invoice';
import { updateDeal } from '@/data/deals';
import { split } from '@/lib/hosts';
import { invoiceSubject, invoiceBody, gmailHref, mailtoHref, copyText } from '@/lib/invoiceEmail';
import { STATES, OUTSIDE_INDIA, SAC_SUGGESTION, tidy, gstinState, stateName, taxMode, invoiceTotals, taxNote, amountInWords, GST_RATE } from '@/lib/gst';
import { getBilling, saveBilling, getBrandBilling, saveBrandBilling, peekInvoiceNumber, claimInvoiceNumber } from '@/data/billing';
import { listBrands } from '@/data/brands';
import { fieldErrors, billingPatch, brandPatch, readSignature, mergeDetails, pendingLeftovers, applyLeftovers, sendErrors, toggleMethod } from '@/lib/invoiceFields';
import BrowserCopyNote from '@/components/BrowserCopyNote';
import { downloadInvoicePdf, pdfName, preloadInvoicePdf } from '@/lib/invoicePdf';
import { asRegion, isUS, newDealCurrency, setShownRegion, shownRegion, US_PAYOUTS, US_PAYOUT_KEYS, INVOICE_DEFAULTS, usesIndianTax, usPayoutErrors, COUNTRIES, brandCountryShown, stateForCountry, LUT_NOTE, extraTermsKey, dealExtrasFor } from '@/lib/region';
// Payment terms → days after the issue date (lib/dealTerms.ts uses the same values).
const DUE_DAYS = { net15: 15, net30: 30, net45: 45, net60: 60 };
const DUE_SUB = { receipt: 'On receipt', net15: 'Net 15', net30: 'Net 30', net45: 'Net 45', net60: 'Net 60', custom: '' };
// "Show extra deal terms" (Settings, India creators) is kept in this browser.
const readExtras = id => { try { return localStorage.getItem(extraTermsKey(id)) === '1'; } catch (_) { return false; } };
import { usDateLong } from '@/lib/format';
import { todayIn } from '@/lib/dates';


const CSS = `
@font-face{font-family:'Satoshi';src:url('/assets/Satoshi-Variable.woff2') format('woff2');font-weight:300 900;font-display:swap}
html,body{margin:0;padding:0;background:#F6F4FF}
body{font-family:'Satoshi',ui-sans-serif,system-ui,sans-serif;color:#111111;-webkit-font-smoothing:antialiased}
*{box-sizing:border-box}
a{color:#6D55C9;text-decoration:none}
a:hover{color:#4A38C8}
input,button,textarea,select{font-family:inherit;color:inherit}
button:focus-visible,input:focus-visible,textarea:focus-visible,a:focus-visible{outline:3px solid #7E65D6;outline-offset:2px}
@keyframes awRise{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}
@media print{
  html,body{background:#FFFFFF !important}
  body *{visibility:hidden !important}
  [data-inv-paper],[data-inv-paper] *{visibility:visible !important}
  [data-inv-paper]{position:absolute !important;left:0;top:0;width:100% !important;min-height:0 !important;box-shadow:none !important;border-radius:0 !important;border:0 !important;animation:none !important}
  [data-inv-paper]{aspect-ratio:auto !important;min-height:100vh !important;padding:14mm 14mm 10mm !important;box-sizing:border-box !important}
  [data-inv-row],[data-inv-keep]{break-inside:avoid;page-break-inside:avoid}
  [data-inv-paylink]{text-decoration:none !important}
  *{-webkit-print-color-adjust:exact;print-color-adjust:exact}
}
@page{margin:0}

.p-invoicegenerator-0:hover{background:rgba(126,101,214,.1) !important;color:#111111 !important}
.p-invoicegenerator-1:hover{background:#F7F6FB !important;color:#111111 !important}
.p-invoicegenerator-2:active{transform:scale(.97) !important}
.p-invoicegenerator-3:focus{border-color:#7E65D6 !important;outline:none !important}
.p-invoicegenerator-4:hover{background:rgba(126,101,214,.16) !important}
.p-invoicegenerator-5:hover{background:#F6F4FF !important;border-color:#7E65D6 !important}
.p-invoicegenerator-6:hover{background:#FFF1EF !important;color:#B42318 !important}
`;
const LINKS: string[] = [];

const KEY = 'statgc.invoice';
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const LOC = { INR: 'en-IN', USD: 'en-US', EUR: 'en-IE', GBP: 'en-GB' };
const RATE = { INR: 1, USD: 1 / 84, EUR: 1 / 91, GBP: 1 / 107 };
const PRESETS = [['UGC video (30–60s)', 15000], ['Instagram Reel', 20000], ['Photo set (5 images)', 8000], ['Usage rights (30 days)', 10000], ['Raw footage', 5000], ['Rush delivery (48h)', 4000]];
const fmt = (c, n) => new Intl.NumberFormat(LOC[c], { style: 'currency', currency: c, minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 }).format(n || 0);
// Invoice and PDF dates: "7 Dec 2026" in India (unchanged), "Dec 7, 2026" for US creators (lib/region.ts).
const fd = s => { if (!s) return '—'; if (isUS()) return usDateLong(s); const [y, m, d] = s.split('-'); return `${+d} ${MON[+m - 1]} ${y}`; };
// A cleared or half-typed date gives '' instead of throwing.
const add = (s, n) => { const t = Date.parse(s); return isNaN(t) ? '' : new Date(t + n * 864e5).toISOString().slice(0, 10); };
let uid = 10;
const DEF = {
  me: { name: 'Riya Sharma', email: 'riya@riyacreates.in', phone: '+91 98765 43210', address: 'Bandra West, Mumbai 400050',
    state: '27', pan: 'ABCDE1234F', gstReg: true, gstin: '27ABCDE1234F1Z5', sac: '', sig: '' },
  to: { name: 'Leafline Naturals', legal: 'Leafline Naturals Private Limited', contact: 'collabs@leafline.example',
    address: 'Sector 44, Gurugram, Haryana 122003', gstin: '06AAACL1234M1Z2', state: '06', brandId: null },
  num: 'INV/26-27/014', prefix: 'INV', numClaimed: false, issue: '2026-11-04', due: 'net15', dueCustom: '', cur: 'INR',
  items: [{ id: 1, desc: 'Diwali reel series: Instagram Reel', qty: 3, rate: 40000 }, { id: 2, desc: 'Usage rights (30 days, paid ads)', qty: 1, rate: 30000 }],
  disc: 0, dep: 50000,
  pay: { name: 'Riya Sharma', bank: 'HDFC Bank', acct: '50100 2345 6789', ifsc: 'HDFC0001234', swift: '', upi: 'riya@okhdfc', paypal: 'riya@riyacreates.in', stripe: 'https://buy.stripe.com/riya-invoice', wise: '' },
  methods: ['bank', 'upi', 'paypal'],
  notes: 'Thank you for the collab! Please share the UTR once the payment is made.', paper: 'A4'
};
// Live (/invoice): a blank invoice, so nobody sends the demo creator's bank details.
// Name and email come from the signed-in account in componentDidMount.
const BLANK = {
  ...DEF,
  me: { name: '', email: '', phone: '', address: '', state: '', pan: '', gstReg: false, gstin: '', sac: '', sig: '' },
  to: { name: '', legal: '', contact: '', address: '', gstin: '', state: '', brandId: null },
  num: 'INV-001', prefix: 'INV', numClaimed: false, issue: todayIn(),
  items: [{ id: 1, desc: '', qty: 1, rate: 0 }], disc: 0, dep: 0,
  pay: { name: '', bank: '', acct: '', ifsc: '', swift: '', upi: '', paypal: '', stripe: '', wise: '', ...Object.fromEntries(US_PAYOUT_KEYS.map(k => [k, ''])) }
};
// Your details and payment info, shared by every invoice (a draft per deal keeps the rest).
const SENDER = ['me', 'pay', 'methods', 'paper', 'prefix', 'browserOnly'];
// Drafts saved before GST fields existed had one free-text "tax" line: pull a GSTIN / PAN out of it.
const upgradeMe = me => {
  if (!me || me.pan !== undefined) return me;
  const t = (me.tax || '').toUpperCase(), g = (t.match(/[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]/) || [])[0] || '';
  const p = (t.match(/\b[A-Z]{5}[0-9]{4}[A-Z]\b/) || [])[0] || (g ? g.slice(2, 12) : '');
  const { tax, ...rest } = me;
  return { ...rest, gstin: g, pan: p, gstReg: !!g, state: g ? g.slice(0, 2) : '', sac: '', sig: '' };
};
// INV-007 -> INV-008, keeping the zero padding.
const nextNum = n => { const m = /^(.*?)(\d+)(\D*)$/.exec(n || ''); return m ? m[1] + String(+m[2] + 1).padStart(m[2].length, '0') + m[3] : 'INV-001'; };
const plural = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');
// A new invoice for a deal: the brand, the project at the deal value, what was already
// received (as the deposit), the next payment's due date, and what the price includes.
const fromDeal = ({ deal: d, brand: b, payments: ps }) => {
  const open = ps.find(p => !p.written_off_on && (p.outstanding_amount || 0) > 0);
  const incl = [d.revisions ? plural(d.revisions, 'round') + ' of revisions' : '', d.hook_variants ? plural(d.hook_variants, 'hook variant') : ''].filter(Boolean).join(' and ');
  const usage = d.usage_rights ? `Usage rights: ${d.usage_rights}${d.usage_ends_on ? ', until ' + fd(d.usage_ends_on) : ''}.` : '';
  return {
    to: { name: b ? b.name : '', contact: (b && b.email) || '', address: '', ...(b && b.country ? { country: b.country } : {}) },
    cur: LOC[d.currency] ? d.currency : 'INR',
    items: [{ id: 1, desc: d.project_name, qty: 1, rate: d.offer_amount || 0 }],
    dep: ps.reduce((a, p) => a + (p.received_amount || 0), 0),
    ...(open && open.due_date ? { due: 'custom', dueCustom: open.due_date } : d.payment_terms ? { due: d.payment_terms } : {}),
    ...(d.po_number ? { po: d.po_number } : {}),
    notes: [incl && `Includes ${incl}.`, usage, isUS() ? INVOICE_DEFAULTS.US.notes : DEF.notes].filter(Boolean).join('\n')
  };
};
const restore = (base, v) => (v && v.items ? { ...base, ...v, me: { ...base.me, ...(upgradeMe(v.me) || {}) }, to: { ...base.to, ...(v.to || {}) }, pay: { ...base.pay, ...(v.pay || {}) } } : null);
// Shared sender details saved in the browser before migration 15 (or before GST fields).
const upgradeShared = sh => (sh.me ? { ...sh, me: { ...BLANK.me, ...upgradeMe(sh.me) } } : sh);

// One form field: text/email input, select, two-way choice or image upload, with its error or hint below.
const INPUT = { height: '44px', border: '1px solid #E7E8EA', borderRadius: '12px', padding: '0 12px', fontSize: '15px', fontWeight: '600', background: '#FFFFFF', minWidth: '0', width: '100%', transition: 'border-color 150ms ease' };
function fieldEl(f) {
  if (!f) return null;
  const bad = f.err ? { borderColor: '#D92D20' } : null;
  let el;
  if (f.kind === 'select') el = (<select value={f.value ?? ''} onChange={f.on} aria-invalid={!!f.err} style={{ ...INPUT, ...bad }} className="p-invoicegenerator-3">
    <option value="">{f.ph || 'Select'}</option>{f.options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>);
  else if (f.kind === 'seg') el = (<span role="radiogroup" aria-label={f.label} style={{ display: 'flex', gap: '2px', padding: '4px', borderRadius: '12px', background: '#F2F3F5', alignSelf: 'flex-start' }}>
    {f.options.map(([v, l]) => { const on = f.value === v; return <button key={String(v)} type="button" role="radio" aria-checked={on} onClick={() => f.pick(v)} style={{ appearance: 'none', border: '0', cursor: 'pointer', height: '34px', padding: '0 14px', borderRadius: '9px', background: on ? '#FFFFFF' : 'transparent', boxShadow: on ? '0 1px 2px rgba(17,17,17,.08)' : 'none', color: on ? '#6D55C9' : '#5E5E66', fontSize: '13px', fontWeight: '800' }}>{l}</button>; })}</span>);
  else if (f.kind === 'file') el = (<span style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
    <input type="file" accept="image/png,image/jpeg" onChange={f.on} style={{ display: 'none' }} />
    {f.value ? <img src={f.value} alt="Your signature" style={{ height: '44px', maxWidth: '180px', objectFit: 'contain', border: '1px solid #E7E8EA', borderRadius: '10px', background: '#FFFFFF', padding: '4px' }} /> : null}
    <span style={{ cursor: 'pointer', height: '38px', padding: '0 14px', borderRadius: '11px', border: '1px dashed #CFC8EC', background: '#FFFFFF', color: '#4A35A8', fontSize: '13px', fontWeight: '800', display: 'inline-flex', alignItems: 'center' }}>{f.value ? 'Replace image' : 'Upload image'}</span>
    {f.value ? <button type="button" onClick={e => { e.preventDefault(); f.clear(); }} style={{ appearance: 'none', border: '0', cursor: 'pointer', background: 'transparent', color: '#B42318', fontSize: '13px', fontWeight: '800' }}>Remove</button> : null}</span>);
  else el = (<input type={f.type || 'text'} value={f.value ?? ''} onChange={f.on} placeholder={f.ph} list={f.list} readOnly={f.ro} inputMode={f.im} aria-invalid={!!f.err}
    style={{ ...INPUT, ...bad, ...(f.ro ? { background: '#F7F6FB', color: '#2E2E33' } : null) }} className="p-invoicegenerator-3" />);
  return (<>{el}{f.err ? <span role="alert" style={{ fontSize: '12px', fontWeight: '700', color: '#B42318' }}>{f.err}</span>
    : f.hint ? <span style={{ fontSize: '12px', fontWeight: '600', color: '#5E5E66' }}>{f.hint}</span> : null}
    {f.warn ? <span role="note" style={{ padding: '10px 12px', borderRadius: '12px', background: '#FFF6EC', border: '1px solid #F5D9B8', color: '#7A3E0B', fontSize: '12px', fontWeight: '600', lineHeight: '1.5' }}>{f.warn}{f.link ? <> <a href={f.link.href} style={{ color: '#6D55C9', fontWeight: '800' }}>{f.link.label}</a></> : null}</span> : null}</>);
}
const readDraft = key => { try { return JSON.parse(localStorage.getItem(key) || 'null'); } catch (_) { return null; } };

// Payment methods: form fields [key, label, placeholder, grid span, inputmode] and invoice rows [label, key].
const IC = n => '/assets/icons/' + n + '.svg';
const MD_IN = [
  { k: 'bank', label: 'Bank transfer', icon: IC('landmark'), f: [['name', 'Account name'], ['bank', 'Bank name'], ['acct', 'Account number', '', 'auto', 'numeric'], ['ifsc', 'IFSC', 'HDFC0001234'], ['swift', 'SWIFT (optional)', 'For payments from abroad']],
    rows: [['Name', 'name'], ['Bank', 'bank'], ['Account', 'acct'], ['IFSC', 'ifsc'], ['SWIFT', 'swift']] },
  { k: 'upi', label: 'UPI', icon: IC('smartphone'), f: [['upi', 'UPI ID', 'name@bank']], rows: [['UPI ID', 'upi']] },
  { k: 'paypal', label: 'PayPal', icon: IC('wallet'), f: [['paypal', 'PayPal email', 'you@email.com']], rows: [['Email', 'paypal']] },
  { k: 'stripe', label: 'Stripe', icon: IC('credit-card'), f: [['stripe', 'Stripe payment link', 'https://buy.stripe.com/…', '1 / -1']], rows: [], link: 'stripe' },
  { k: 'wise', label: 'Wise', icon: IC('globe'), f: [['wise', 'Wise email or @handle', 'you@email.com']], rows: [['Wise', 'wise']] }
];
// US creators (lib/region.ts): their fields are kept in this browser only, never on the account.
const MD_US = US_PAYOUTS.map(m => ({ k: m.k, label: m.label, icon: IC(m.icon), via: m.via, rows: m.rows, link: m.link,
  f: m.fields.map(([k, label, ph, im]) => [k, label, ph || '', /Address$/.test(k) ? '1 / -1' : 'auto', im || '']) }));
const MDS = () => (isUS() ? MD_US : MD_IN);
/** Indian invoice rules (GST, PAN, SAC, state, amount in words) apply to India-based creators only. */
const indianTax = () => usesIndianTax(shownRegion());

class Component extends DCLogic {
  // Live drafts are saved per account (statgc.invoice.<user id>), never under the shared demo key.
  state = this.props.live ? { ...BLANK, ready: false } : (restore(DEF, readDraft(KEY)) || DEF);
  componentDidMount() {
    this.pageStyle();
    preloadInvoicePdf();
    if (this.props.live) this.loadLive();
  }
  async loadLive() {
    try {
      const { data } = await supabase().auth.getSession();
      const user = data.session && data.session.user; if (!user) { this.setState({ ready: true }); return; }
      // /invoice?deal=<id> starts from that deal and keeps its own draft.
      const dealId = new URLSearchParams(location.search).get('deal'), base = KEY + '.' + user.id;
      this._dealId = dealId;
      this._key = dealId ? base + '.deal.' + dealId : base;
      this._sender = base + '.sender';
      const general = readDraft(base), sender = readDraft(this._sender) || general;
      const shared = upgradeShared(sender ? Object.fromEntries(SENDER.filter(k => sender[k]).map(k => [k, sender[k]])) : {});
      const [x, p, billing, brands] = await Promise.all([
        dealId ? dealForInvoice(dealId).catch(e => { console.error(e); return null; }) : null,
        getMyProfile().catch(e => { console.error(e); return null; }),
        getBilling().catch(e => { console.error(e); return null; }),
        listBrands().catch(e => { console.error(e); return []; })
      ]);
      // LUTs per financial year (migration 21): an export invoice with one that covers its date carries no IGST.
      this._luts = await listLuts().then(ls => ls.map(l => ({ fy: l.fy_start, arn: l.arn, filedOn: l.filed_on })), e => { console.error(e); return []; });
      this._deal = x && x.deal;
      this._profileId = p && p.id;
      this._gstRate = (p && p.gst_rate) || GST_RATE;
      // Dates follow the creator's region; "today" is today in their time zone.
      this._tz = p && p.timezone;
      setShownRegion(asRegion(p && p.region), this._tz);
      // Null until migration 15 is live: then everything stays in the browser, as before.
      this._billingLive = !!billing;
      this._brands = brands;
      const saved = restore(BLANK, readDraft(this._key));
      let start;
      if (saved) start = { ...saved, ...shared };
      else {
        start = { ...BLANK, ...(isUS() ? INVOICE_DEFAULTS.US : {}), ...shared, num: sender && sender.num ? nextNum(sender.num) : BLANK.num, issue: todayIn(this._tz), cur: newDealCurrency(shownRegion()) };
        if (!shared.me) {
          const name = (p && p.full_name) || '';
          Object.assign(start, { me: { ...BLANK.me, name, email: user.email || '' }, pay: { ...BLANK.pay, name } });
        }
        if (x) Object.assign(start, fromDeal(x));
      }
      if (x && x.deal.brand_id) start.to = { ...start.to, brandId: x.deal.brand_id };
      // Account vs this browser's copy (lib/invoiceFields.ts): once the account has saved its details it wins,
      // empty fields included; browser values it lacks wait in the note. Before that, the browser fills gaps.
      start.browserOnly = null;
      if (billing) {
        const b = billing, fromBrowser = !!(saved || shared.me || shared.pay);
        const m = mergeDetails({ me: start.me, pay: start.pay }, b, fromBrowser);
        start.me = { ...m.me, gstReg: b.gst_registered };
        start.pay = m.pay;
        start.browserOnly = pendingLeftovers(m.leftovers, shared.browserOnly, b);
        start.prefix = b.invoice_prefix;
        this._lastBilling = JSON.stringify(billingPatch(start, fieldErrors(start)));
      }
      if (start.to.brandId) await this.fillBrand(start.to.brandId, start);
      this.setState({ ...start, gstRate: String(this._gstRate), ready: true });
      if (billing && !start.numClaimed) this.peekNum(start.issue);
    } catch (e) {
      console.error(e);
      this.setState({ ready: true });  // still usable as a blank invoice
    }
  }
  // Server numbering (migration 15) is on for live invoices once the migration is live.
  serverNums() { return !!(this.props.live && this._billingLive); }
  peekNum(issue) {
    peekInvoiceNumber(issue || this.state.issue).then(n => { if (n && !this.state.numClaimed) this.setState({ num: n }); }, e => console.error(e));
  }
  // A saved brand's billing details fill the Bill to fields (into `into`, or straight into state).
  async fillBrand(id, into) {
    const b = this._billingLive ? await getBrandBilling(id).catch(e => { console.error(e); return null; }) : null;
    const brand = (this._brands || []).find(x => x.id === id);
    const cur = into ? into.to : this.state.to;
    const to = { ...cur, brandId: id, ...(brand && !cur.contact && brand.email ? { contact: brand.email } : {}),
      ...(b ? { legal: b.legal_name || cur.legal || '', gstin: b.gstin || cur.gstin || '', state: b.state || cur.state || '', address: b.billing_address || cur.address || '',
        country: b.country || cur.country || '', countryOrig: b.country || '' } : {}) };
    this._lastBrand = b ? JSON.stringify(brandPatch(to, fieldErrors({ ...(into || this.state), to }))) : '';
    if (into) into.to = to; else this.setState({ to });
  }
  componentDidUpdate(_, prev) {
    const key = this.props.live ? this._key : KEY;
    if (key && this.state.ready !== false) { try { const { ready, sentNote, askSent, ...draft } = this.state; localStorage.setItem(key, JSON.stringify(draft));
      if (this._sender) localStorage.setItem(this._sender, JSON.stringify({ ...Object.fromEntries(SENDER.map(k => [k, draft[k]])), num: draft.num })); } catch (_) {} }
    this.pageStyle();
    if (!this.serverNums() || this.state.ready === false || !prev) return;
    const S = this.state;
    if (prev.me !== S.me || prev.pay !== S.pay || prev.prefix !== S.prefix) this.queueSave();
    if (prev.to !== S.to && S.to.brandId) this.queueBrandSave();
    if ((prev.issue !== S.issue || prev.prefix !== S.prefix) && !S.numClaimed) { clearTimeout(this._pt); this._pt = setTimeout(() => this.peekNum(), 900); }
  }
  // Your details and payout details save to the account a moment after typing stops.
  queueSave() {
    clearTimeout(this._st);
    this._st = setTimeout(() => {
      const patch = billingPatch(this.state, fieldErrors(this.state)), json = JSON.stringify(patch);
      if (!this._profileId || json === this._lastBilling) return;
      saveBilling(this._profileId, patch).then(() => { this._lastBilling = json; }, e => { console.error(e); this.note("Couldn't save your invoice details to your account. Check the highlighted fields."); });
    }, 800);
  }
  queueBrandSave() {
    clearTimeout(this._bt);
    this._bt = setTimeout(() => {
      const to = this.state.to, patch = brandPatch(to, fieldErrors(this.state)), json = JSON.stringify(patch);
      if (!to.brandId || json === this._lastBrand) return;
      saveBrandBilling(to.brandId, patch).then(() => { this._lastBrand = json; }, e => { console.error(e); this.note("Couldn't save the brand's billing details."); });
    }, 800);
  }
  onCountry = e => { const c = e.target.value, st = stateForCountry(shownRegion(), c, this.state.to.state); this.setState(s => ({ to: { ...s.to, country: c, ...(st ? { state: st } : {}) } })); };
  // Only a deal that's agreed, not cancelled and not yet invoiced can be marked.
  canMark = () => { const d = this._deal; return !!(d && !d.invoiced_on && d.terms_agreed_on && !d.cancelled_on); };
  // Opening Gmail isn't sending, so the deal is marked Invoiced only when the creator says they sent it.
  markSent = () => {
    this.setState({ askSent: false });
    if (!this.canMark()) return;
    const d = this._deal;
    d.invoiced_on = todayIn(this._tz);
    updateDeal(this._dealId, { invoiced_on: d.invoiced_on }).then(() => this.note('Deal marked as invoiced'),
      e => { console.error(e); d.invoiced_on = null; this.note("Couldn't mark the deal as invoiced. Set the Invoiced date on the deal."); });
  };
  makePdf(data, lead) {
    if (this._pdfBusy) return; this._pdfBusy = true;
    this.note((lead ? lead + ' · ' : '') + 'Making the PDF…');
    downloadInvoicePdf(data).then(() => this.note(`${pdfName(data.num)} downloaded${lead ? '. Attach it to the email.' : ''}`),
      e => { console.error(e); this.note("Couldn't make the PDF. Try again."); }).finally(() => { this._pdfBusy = false; });
  }
  note(t) { clearTimeout(this._nt); this.setState({ sentNote: t }); this._nt = setTimeout(() => this.setState({ sentNote: '' }), 4000); }
  componentWillUnmount() {
    clearTimeout(this._nt); clearTimeout(this._pt);
    // Leaving mid-typing: save now instead of in 800 ms.
    const flush = (t, fn) => { if (t) { clearTimeout(t); fn(); } };
    flush(this._st, () => { const p = billingPatch(this.state, fieldErrors(this.state)); if (this._profileId && JSON.stringify(p) !== this._lastBilling) saveBilling(this._profileId, p).catch(e => console.error(e)); });
    flush(this._bt, () => { const to = this.state.to, p = brandPatch(to, fieldErrors(this.state)); if (to.brandId && JSON.stringify(p) !== this._lastBrand) saveBrandBilling(to.brandId, p).catch(e => console.error(e)); });
  }
  pageStyle() {
    let el = document.getElementById('inv-page');
    if (!el) { el = document.createElement('style'); el.id = 'inv-page'; document.head.appendChild(el); }
    el.textContent = `@page{size:${this.state.paper === 'Letter' ? 'letter' : 'A4'};margin:0}`;
  }
  setIn = (g, k) => e => { const v = e.target.value; this.setState(s => ({ [g]: { ...s[g], [k]: v } })); };
  setTop = (k, n) => e => { const v = e.target.value; this.setState({ [k]: n ? Math.max(0, +v || 0) : v }); };
  setItem = (id, k, n) => e => { const v = e.target.value; this.setState(s => ({ items: s.items.map(it => it.id === id ? { ...it, [k]: n ? Math.max(0, +v || 0) : v } : it) })); };
  // A full GSTIN also fills in the state (its first 2 digits) and, for you, an empty PAN (characters 3–12).
  onGstin = g => e => {
    const v = tidy.code(e.target.value).slice(0, 15), st = gstinState(v);
    this.setState(s => ({ [g]: { ...s[g], gstin: v, ...(st ? { state: st } : {}), ...(g === 'me' && st && !s.me.pan ? { pan: v.slice(2, 12) } : {}) } }));
  };
  // Typing a saved brand's name links the invoice to it and fills its billing details.
  onBrandName = e => {
    const v = e.target.value, prevId = this.state.to.brandId;
    const m = this.serverNums() && !this._deal ? (this._brands || []).find(b => b.name.toLowerCase() === v.trim().toLowerCase()) : null;
    const brandId = this._deal ? prevId : m ? m.id : null;
    this.setState(s => ({ to: { ...s.to, name: v, brandId } }), () => { if (m && m.id !== prevId) this.fillBrand(m.id); });
  };
  onSig = e => {
    const f = e.target.files && e.target.files[0]; e.target.value = '';
    if (f) readSignature(f).then(sig => this.setState(s => ({ me: { ...s.me, sig } })), err => this.note(err.message));
  };
  // What stops the invoice going out, or ''.
  problem() {
    const S = this.state, errs = sendErrors(fieldErrors(S), indianTax(), usPayoutErrors(S.pay));
    if (errs.length) return 'Fix the highlighted fields first: ' + errs[0];
    if (taxMode({ registered: indianTax() && !!S.me.gstReg, creatorState: S.me.state, brandState: S.to.state }) === 'unknown')
      return "Pick your state and the brand's state so GST can be worked out.";
    if (this.build(S).needsInr && !rbiRate(S.rbiRate)) return 'Add the RBI reference rate for the invoice date, so the invoice shows the IGST in rupees.';
    return '';
  }
  // The invoice keeps its number for good: taken from the account the first time it's downloaded or emailed.
  async ensureNum() {
    if (!this.serverNums() || this.state.numClaimed) return this.state.num;
    const n = await claimInvoiceNumber(this.state.issue);
    if (!n) return this.state.num;
    this.setState({ num: n, numClaimed: true });
    return n;
  }
  // Download PDF, Email brand (Gmail) or another mail app.
  async send(how) {
    const bad = this.problem(); if (bad) { this.note(bad); return; }
    const first = this.build(this.state);
    // Both have to happen inside the click: the clipboard refuses once a new tab has focus,
    // and a tab opened later is blocked as a pop-up. The tab gets its address once the number is known.
    const copied = how === 'pdf' ? null : copyText(first.body);
    const w = how === 'gmail' ? window.open('', '_blank') : null;
    if (how === 'gmail' && !w) { this.note('Your browser blocked the Gmail tab. Allow pop-ups, or use another mail app.'); return; }
    let num;
    try { num = await this.ensureNum(); }
    catch (e) { console.error(e); if (w) w.close(); this.note("Couldn't get an invoice number. Check your connection and try again."); return; }
    const B = num === first.num ? first : this.build({ ...this.state, num });
    // Export without IGST and without a LUT (Phase 4e): keep a record so the Exports card reminds the creator.
    if (this.serverNums() && B.ex && B.ex.recordSkip)
      addSkip({ invoice_number: num, billed_to: (this.state.to.legal || '').trim() || this.state.to.name.trim() || null, issued_on: this.state.issue, deal_id: this._dealId || null })
        .catch(e => { console.error(e); this.note("Sent, but couldn't record it as sent without IGST. Add the LUT on Money, or note the invoice number."); });
    if (how === 'pdf') { this.makePdf(B.pdfData); return; }
    if (w) { w.opener = null; w.location.href = gmailHref(B.to, B.subject, B.body); }
    else location.href = mailtoHref(B.to, B.subject, B.body);
    this.setState({ askSent: this.canMark() });
    const ok = await copied;
    if (ok && B.body !== first.body) copyText(B.body);
    this.makePdf(B.pdfData, (w ? 'Gmail opened' : 'Mail app opened') + (ok ? ' · message copied' : ''));
  }
  // Everything worked out from the invoice: totals and GST, the email, and the PDF.
  build(S) {
    const c = S.cur, me = S.me, to = S.to;
    const ms = S.methods || [], act = MDS().filter(m => ms.includes(m.k));
    const payGroups = act.map(m => ({ k: m.k, label: m.label, icon: m.icon, rows: m.rows.filter(r => S.pay[r[1]]).map(([k, key]) => ({ k, v: S.pay[key] })), isLink: !!(m.link && S.pay[m.link]), link: m.link ? S.pay[m.link] : '' }));
    const items = S.items.map(it => ({ ...it, descTxt: it.desc || 'Untitled deliverable', rateTxt: fmt(c, it.rate), amtTxt: fmt(c, it.qty * it.rate) }));
    const sub = S.items.reduce((a, it) => a + it.qty * it.rate, 0);
    const tax = indianTax(), mode = taxMode({ registered: tax && !!me.gstReg, creatorState: me.state, brandState: to.state });
    // GST rate (profiles.gst_rate, default 18) and, for an export, the LUT / IGST decision (lib/exports.ts).
    const rate = Number(S.gstRate) > 0 && Number(S.gstRate) <= 40 ? Number(S.gstRate) : (this._gstRate || GST_RATE);
    const ex = mode === 'export' ? exportInvoice({ issue: S.issue, luts: this._luts || [], igstOn: S.igstOn !== false, rate, currency: c,
      extra: fmt(c, (invoiceTotals({ sub, discPct: S.disc, mode, rate, exportIgst: true }).taxes[0] || { amount: 0 }).amount), date: fd }) : null;
    const tot = invoiceTotals({ sub, discPct: S.disc, deposit: S.dep, mode, rate, exportIgst: !!(ex && ex.igst) });
    // IGST on a foreign-currency export: the taxable value and IGST in rupees at the RBI reference rate the creator enters.
    const needsInr = !!(ex && ex.igst && c !== 'INR');
    const inrLine = needsInr ? inrEquivalent({ currency: c, taxable: tot.taxable, igst: (tot.taxes[0] || { amount: 0 }).amount, rate: rbiRate(S.rbiRate), date: fd(S.issue) }) : '';
    const dueDate = S.due === 'receipt' ? S.issue : DUE_DAYS[S.due] ? add(S.issue, DUE_DAYS[S.due]) : (S.dueCustom || S.issue);
    const dueSub = DUE_SUB[S.due];
    const dueLine = S.due === 'receipt' ? 'Payment is due on receipt.' : DUE_DAYS[S.due] ? `Payment is due within ${DUE_DAYS[S.due]} days (by ${fd(dueDate)}).` : `Payment is due by ${fd(dueDate)}.`;
    const via = act.map(m => m.via ? m.via : m.k === 'upi' ? (S.pay.upi ? 'UPI: ' + S.pay.upi : 'UPI') : { bank: 'bank transfer', stripe: 'Stripe link' }[m.k] || m.label);
    const project = (this._deal && this._deal.project_name) || (S.items.find(it => it.desc) || {}).desc || '';
    const subject = invoiceSubject({ num: S.num, name: me.name });
    const body = invoiceBody({ brand: to.name, num: S.num, project, dueLine, methods: via, name: me.name });
    const pan = tidy.code(me.pan), gstin = tidy.code(me.gstin), bGstin = tidy.code(to.gstin);
    const meIds = !tax ? [] : (me.gstReg ? [gstin && 'GSTIN ' + gstin, pan && 'PAN ' + pan] : [pan && 'PAN ' + pan, 'Not registered under GST']).filter(Boolean);
    const supply = to.state ? 'Place of supply: ' + stateName(to.state) + (to.state === OUTSIDE_INDIA ? '' : ` (${to.state})`) : '';
    const toIds = tax ? [bGstin && 'GSTIN ' + bGstin, supply].filter(Boolean) : [];
    const taxes = tot.taxes.map(t => ({ label: t.label, amount: fmt(c, t.amount) }));
    const showTotal = taxes.length > 0 || S.dep > 0;
    const words = tax ? 'Total in words: ' + amountInWords(tot.total, c) : '';
    const sac = tax ? tidy.sac(me.sac) : '';
    const pdfData = {
      paper: S.paper, num: S.num, ...((S.to.po || '').trim() ? { po: S.to.po.trim() } : {}), issue: fd(S.issue), due: fd(dueDate), dueSub, message: body,
      me: { name: me.name, email: me.email, phone: me.phone, address: me.address, ids: meIds },
      to: { name: to.name, legal: (to.legal || '').trim(), contact: to.contact, address: to.address, ids: toIds }, sac,
      items: items.map(it => ({ desc: it.descTxt, qty: it.qty, rate: it.rateTxt, amount: it.amtTxt })),
      subtotal: fmt(c, sub), discount: S.disc > 0 ? { pct: S.disc, amount: fmt(c, tot.discount) } : undefined,
      taxes, total: showTotal ? fmt(c, tot.total) : undefined, deposit: S.dep > 0 ? fmt(c, S.dep) : undefined,
      amountDue: fmt(c, tot.due), words, taxNote: tax ? [taxNote(mode, ex ? ex.note : {}), inrLine].filter(Boolean).join(' ') : '',
      signature: me.sig ? { name: me.name, img: me.sig } : undefined,
      pay: payGroups.map(g => ({ label: g.label, rows: g.rows, link: g.isLink ? g.link : undefined })), notes: S.notes
    };
    return { num: S.num, to: (to.contact || '').trim(), subject, body, pdfData, act, payGroups, items, sub, tot, taxes, showTotal, words, mode, dueDate, dueSub, meIds, toIds, sac, ex, rate, needsInr, inrLine };
  }
  renderVals() {
    const S = this.state, c = S.cur, B = this.build(S), errs = { ...fieldErrors(S), ...usPayoutErrors(S.pay) }, live = this.serverNums(), tax = indianTax();
    // Phase 3 visibility (lib/region.ts): India creators with Indian brands and the toggle off see today's invoice.
    const vis = dealExtrasFor({ region: shownRegion(), showExtraTerms: readExtras(this._profileId), brandCountry: S.to.country, dealHasExtras: !!DUE_DAYS[S.due] && (S.due === 'net45' || S.due === 'net60'), dealHasPo: !!(S.to.po || '').trim() });
    const F = (g, k, label, ph, span, type, extra) => ({ label, value: S[g][k], on: this.setIn(g, k), ph: ph || '', span: span || 'auto', type: type || 'text', err: errs[g + '.' + k] || '', ...(extra || {}) });
    const brandHint = !live ? '' : S.to.brandId ? 'Saved brand: billing details are saved to it' : S.to.name.trim() ? 'Not a saved brand: these details stay on this invoice' : '';
    const groups = [
      { title: 'Your details', fields: [
        F('me', 'name', 'Name'), F('me', 'email', 'Email', '', 'auto', 'email'), F('me', 'phone', 'Phone'),
        ...(tax ? [F('me', 'state', 'State', '', 'auto', '', { kind: 'select', options: STATES, ph: 'Select your state', err: S.me.gstReg && !S.me.state ? 'Needed to work out GST' : '' })] : []),
        F('me', 'address', 'Address', '', '1 / -1'),
        ...(tax ? [F('me', 'pan', 'PAN', 'ABCDE1234F', 'auto', '', { on: e => this.setState({ me: { ...this.state.me, pan: tidy.code(e.target.value).slice(0, 10) } }), hint: "Printed for the brand's TDS" }),
        { label: 'GST', kind: 'seg', value: !!S.me.gstReg, options: [[false, 'Not registered'], [true, 'Registered']], span: 'auto',
          pick: v => this.setState(s => ({ me: { ...s.me, gstReg: v } })), hint: S.me.gstReg ? B.rate + '% GST is added to the invoice' : 'The invoice says "Not registered under GST"' },
        ...(S.me.gstReg ? [F('me', 'gstin', 'GSTIN', '27ABCDE1234F1Z5', 'auto', '', { on: this.onGstin('me') })] : []),
        // GST rate (migration 21), saved to the account after typing pauses.
        ...(S.me.gstReg && live ? [{ label: 'GST rate (%)', value: S.gstRate, ph: '18', span: 'auto', im: 'decimal', err: Number(S.gstRate) > 0 && Number(S.gstRate) <= 40 ? '' : 'Between 0 and 40',
          on: e => { const v = e.target.value.replace(/[^d.]/g, '').slice(0, 5); this.setState({ gstRate: v }); const n = Number(v);
            if (this._profileId && n > 0 && n <= 40) { clearTimeout(this._gr); this._gr = setTimeout(() => updateGstRate(this._profileId, n).then(() => { this._gstRate = n; }, e2 => { console.error(e2); this.note("Couldn't save the GST rate."); }), 800); } },
          hint: 'Most creator and advertising services are 18%. Confirm with your CA.' }] : []),
        F('me', 'sac', 'SAC code', 'e.g. ' + SAC_SUGGESTION, 'auto', '', { im: 'numeric', hint: 'Optional. Confirm the right code with your CA' })] : []),
        ...(live ? [{ label: 'Invoice number prefix', value: S.prefix, ph: 'INV', span: 'auto', err: errs.prefix || '',
          on: e => this.setState({ prefix: e.target.value.replace(/[^A-Za-z0-9]/g, '').slice(0, 5) }), hint: isUS() ? `Numbers look like ${(S.prefix || 'INV')}-${(S.issue || '2026').slice(0, 4)}-001` : `Numbers look like ${(S.prefix || 'INV')}/26-27/001` }] : []),
        { label: 'Signature (optional)', kind: 'file', value: S.me.sig, on: this.onSig, clear: () => this.setState(s => ({ me: { ...s.me, sig: '' } })), span: '1 / -1' }
      ] },
      { title: 'Bill to', fields: [
        F('to', 'name', 'Brand', '', 'auto', '', { list: live ? 'inv-brands' : undefined, on: this.onBrandName, hint: brandHint }),
        F('to', 'contact', 'Contact email', '', 'auto', 'email'),
        F('to', 'legal', 'Legal name', 'Registered company name, if different', '1 / -1'),
        ...(tax ? [F('to', 'gstin', 'Brand GSTIN', 'Optional', 'auto', '', { on: this.onGstin('to') }),
        F('to', 'state', 'State', '', 'auto', '', { kind: 'select', options: [...STATES, [OUTSIDE_INDIA, 'Outside India']], ph: 'Select state', err: S.me.gstReg && !S.to.state ? 'Needed to work out GST' : '' })] : []),
        ...(brandCountryShown({ region: shownRegion(), showExtraTerms: readExtras(this._profileId), brandState: S.to.state, brandCountry: S.to.country })
          ? [F('to', 'country', 'Country', '', 'auto', '', { kind: 'select', options: COUNTRIES, ph: 'Not set', on: this.onCountry,
              hint: tax && S.me.gstReg && S.to.country && S.to.country !== 'IN' ? LUT_NOTE : '' })] : []),
        F('to', 'address', 'Billing address', '', '1 / -1'),
        // Export without a LUT covering the date (Phase 4e): IGST on by default, with what it means and a way to add the LUT.
        ...(B.ex && B.ex.choice ? [{ label: 'IGST on this export', kind: 'seg', value: B.ex.choice.on, options: [[true, 'Charge IGST ' + B.rate + '%'], [false, "Don't charge"]], span: '1 / -1',
          pick: v => this.setState({ igstOn: v }), warn: B.ex.choice.warn, link: live ? { href: (split ? '' : '/app') + '/money', label: 'Add LUT' } : null }] : []),
        ...(B.needsInr ? [{ label: 'RBI reference rate (₹ per ' + S.cur + ', ' + fd(S.issue) + ')', value: S.rbiRate || '', ph: 'e.g. 84.1234', span: 'auto', im: 'decimal',
          on: e => this.setState({ rbiRate: e.target.value.replace(/[^\d.]/g, '').slice(0, 10) }), err: rbiRate(S.rbiRate) ? '' : 'Needed for the rupee amounts on the invoice',
          hint: 'The RBI reference rate for the invoice date. The invoice shows the taxable value and IGST in rupees at this rate; confirm with your CA.' }] : []),
        ...(vis.poNumber ? [F('to', 'po', 'PO number', "The brand's purchase order, if they gave one", 'auto')] : [])
      ] }
    ];
    const ms = S.methods || [];
    const methods = MDS().map(m => { const on = ms.includes(m.k); return { label: m.label, icon: m.icon, on: on ? 'true' : 'false', bg: on ? '#F1EDFF' : '#FFFFFF', fg: on ? '#4A35A8' : '#2E2E33', bd: on ? '#7E65D6' : '#E7E8EA',
      toggle: () => this.setState(s => { const cur = s.methods || []; return { methods: toggleMethod(cur, m.k, MDS().map(x => x.k)) }; }) }; });
    const payFields = B.act.flatMap(m => m.f.map(([k, label, ph, span, im]) => F('pay', k, label, ph, span, 'text', im ? { im } : null)));
    const seg = (on) => ({ on: on ? 'true' : 'false', bg: on ? '#FFFFFF' : 'transparent', fg: on ? '#6D55C9' : '#5E5E66', sh: on ? '0 1px 2px rgba(17,17,17,.08)' : 'none' });
    const items = B.items.map(it => ({ ...it, onDesc: this.setItem(it.id, 'desc'), onQty: this.setItem(it.id, 'qty', 1), onRate: this.setItem(it.id, 'rate', 1),
      remove: () => this.setState(s => ({ items: s.items.filter(x => x.id !== it.id) })) }));
    const numField = live
      ? { value: S.num, ro: true, hint: S.numClaimed ? "This invoice's number. It won't be used again." : 'Next in your series. Kept once you download or email.' }
      : { value: S.num, on: this.setTop('num') };
    return {
      groups, payFields, payGroups: B.payGroups, methods, noMethods: !B.act.length, items, me: S.me, to: S.to, num: S.num, issue: S.issue, dueCustom: S.dueCustom, disc: S.disc, dep: S.dep, notes: S.notes,
      numField, onIssue: this.setTop('issue'), onDueCustom: this.setTop('dueCustom'), onDisc: this.setTop('disc', 1), onDep: this.setTop('dep', 1), onNotes: this.setTop('notes'),
      isCustom: S.due === 'custom',
      dues: [['receipt', 'On receipt'], ['net15', 'Net 15'], ['net30', 'Net 30'], ...(vis.paymentTerms ? [['net45', 'Net 45'], ['net60', 'Net 60']] : []), ['custom', 'Custom']].map(([k, label]) => { const on = S.due === k;
        return { label, on: on ? 'true' : 'false', bg: on ? '#6D55C9' : '#FFFFFF', fg: on ? '#FFFFFF' : '#2E2E33', bd: on ? '#6D55C9' : '#E7E8EA', pick: () => this.setState({ due: k, dueCustom: k === 'custom' && !S.dueCustom ? add(S.issue, 7) : S.dueCustom }) }; }),
      curs: ['INR', 'USD', 'EUR', 'GBP'].map(k => ({ label: k, ...seg(S.cur === k), pick: () => this.setState({ cur: k }) })),
      papers: ['A4', 'Letter'].map(k => ({ label: k, ...seg(S.paper === k), pick: () => this.setState({ paper: k }) })),
      presets: PRESETS.map(([label, inr]) => ({ label, add: () => { const r = c === 'INR' ? inr : Math.round(inr * RATE[c] / 10) * 10; this.setState(s => ({ items: [...s.items, { id: ++uid + Date.now(), desc: label, qty: 1, rate: r }] })); } })),
      addItem: () => this.setState(s => ({ items: [...s.items, { id: ++uid + Date.now(), desc: '', qty: 1, rate: 0 }] })),
      ratio: S.paper === 'Letter' ? '8.5 / 11' : '210 / 297',
      issueTxt: fd(S.issue), dueTxt: fd(B.dueDate), dueSub: B.dueSub, poTxt: B.pdfData.po || '',
      subTxt: fmt(c, B.sub), hasDisc: S.disc > 0, discTxt: fmt(c, B.tot.discount), hasDep: S.dep > 0, depTxt: fmt(c, S.dep), dueAmtTxt: fmt(c, B.tot.due),
      meIds: B.meIds.join('\n'), toName: (S.to.legal || '').trim() || S.to.name, toIds: B.toIds.join('\n'), sacTxt: B.sac ? 'SAC ' + B.sac : '',
      taxRows: B.taxes, hasTotal: B.showTotal, totalTxt: fmt(c, B.tot.total), wordsTxt: B.words, taxNoteTxt: B.pdfData.taxNote, sig: S.me.sig,
      brandNames: live ? (this._brands || []).map(b => b.name) : [],
      mailto: mailtoHref(B.to, B.subject, B.body),
      gmail: () => this.send('gmail'),
      otherMail: e => { e.preventDefault(); this.send('other'); },
      print: () => this.send('pdf'), sentNote: S.sentNote || '',
      askSent: !!S.askSent, markSent: this.markSent, notYet: () => this.setState({ askSent: false }),
      back: (split ? '' : '/app') + (this._dealId ? '/deals/' + encodeURIComponent(this._dealId) : '') || '/'
    };
  }
}

export default class InvoiceGenerator extends Component {
  render() {
    if (this.props.live && !this.state.ready) return <Loader />;
    const v = { ...this.props, ...(this.renderVals() || {}) };
    return (
      <DCHost id="InvoiceGenerator" css={CSS} links={LINKS} hostStyle={this.props.__hostStyle}>
        <datalist id="inv-brands">{(v.brandNames || []).map(n => <option key={n} value={n} />)}</datalist>
        {v.askSent ? null : <BrowserCopyNote leftovers={this.state.browserOnly}
          onUse={() => this.setState(s => ({ ...applyLeftovers(s, s.browserOnly), browserOnly: null }))}
          onDiscard={() => this.setState({ browserOnly: null })} />}
        {v.askSent ? (<div role="dialog" aria-label="Did you send it?" style={{"position":"fixed","left":"50%","bottom":"24px","transform":"translateX(-50%)","zIndex":"50","width":"min(460px, calc(100vw - 32px))","display":"flex","alignItems":"center","gap":"12px","flexWrap":"wrap","padding":"14px 14px 14px 18px","borderRadius":"16px","background":"#FFFFFF","border":"1px solid #E4E2EC","boxShadow":"0 12px 32px rgba(38,26,92,.18)"}}>
          <span style={{"flex":"1","minWidth":"180px","display":"flex","flexDirection":"column","gap":"2px"}}><b style={{"fontSize":"15px","fontWeight":"800"}}>Did you send it?</b><span style={{"fontSize":"13px","fontWeight":"600","color":"#5E5E66"}}>We'll mark the deal as invoiced.</span></span>
          <button type="button" onClick={v.notYet} style={{"appearance":"none","cursor":"pointer","height":"40px","padding":"0 14px","borderRadius":"12px","border":"1px solid #E4E2EC","background":"#FFFFFF","fontSize":"14px","fontWeight":"800"}} className="p-invoicegenerator-1">Not yet</button>
          <button type="button" onClick={v.markSent} style={{"appearance":"none","border":"0","cursor":"pointer","height":"40px","padding":"0 16px","borderRadius":"12px","background":"#6D55C9","color":"#FFFFFF","fontSize":"14px","fontWeight":"800"}}>Mark as sent</button>
        </div>) : null}
        {v.sentNote ? (<div role="status" style={{"position":"fixed","left":"50%","bottom":v.askSent ? "116px" : "24px","transform":"translateX(-50%)","zIndex":"50","maxWidth":"calc(100vw - 32px)","padding":"12px 16px","borderRadius":"12px","background":"#15122B","color":"#FFFFFF","fontSize":"14px","fontWeight":"700","boxShadow":"0 8px 24px rgba(21,18,43,.24)"}}>{v.sentNote}</div>) : null}
        <div data-screen-label="Invoice Generator" style={{"minHeight":"100vh","background":"radial-gradient(1100px 620px at 88% -12%,#DCD5FF 0%,rgba(220,213,255,0) 62%),radial-gradient(900px 560px at -8% 108%,#E4ECFF 0%,rgba(228,236,255,0) 60%),#F6F4FF","fontVariantNumeric":"tabular-nums"}}>{"\n\n  "}<header style={{"position":"sticky","top":"0","zIndex":"10","display":"flex","alignItems":"center","gap":"14px","flexWrap":"wrap","padding":"14px clamp(16px,3vw,32px)","background":"rgba(246,244,255,.78)","WebkitBackdropFilter":"blur(20px) saturate(180%)","backdropFilter":"blur(20px) saturate(180%)","borderBottom":"1px solid rgba(255,255,255,.8)"}}>{"\n    "}<a href={v.back} aria-label="Back to FlowGC" style={{"display":"flex","alignItems":"center","gap":"8px","color":"#5E5E66","fontSize":"14px","fontWeight":"700","height":"40px","padding":"0 12px 0 8px","borderRadius":"12px","transition":"background 150ms ease"}} className="p-invoicegenerator-0">{"\n      "}<span aria-hidden="true" style={{"width":"18px","height":"18px","background":"currentColor","WebkitMask":"url(/assets/icons/arrow-left.svg) center/contain no-repeat","mask":"url(/assets/icons/arrow-left.svg) center/contain no-repeat"}}></span>{"\n      "}<span aria-hidden="true" style={{"width":"24px","height":"20px","background":"#7E65D6","WebkitMask":"url(/assets/logo-mark-white.png) center/contain no-repeat","mask":"url(/assets/logo-mark-white.png) center/contain no-repeat"}}></span>{"\n      "}<span style={{"fontFamily":"'Jost',sans-serif","fontWeight":"600","fontSize":"18px","color":"#111111"}}>FlowGC</span>{"\n    "}</a>{"\n    "}<span aria-hidden="true" style={{"width":"1px","height":"22px","background":"#DEDAEE"}}></span>{"\n    "}<h1 style={{"margin":"0","fontSize":"17px","fontWeight":"800"}}>New invoice</h1>{"\n    "}<div style={{"flex":"1"}}></div>{"\n    "}<div role="radiogroup" aria-label="Paper size" style={{"display":"flex","gap":"2px","padding":"4px","borderRadius":"12px","background":"rgba(17,17,17,.05)"}}>{"\n      "}{L(v.papers).map(($it1, $i1) => { const v1 = { ...v, p: $it1, $index: $i1 }; return (<React.Fragment key={$i1}>{"\n        "}<button type="button" role="radio" aria-checked={v1.p?.on} onClick={v1.p?.pick} style={sty(`appearance:none;border:0;cursor:pointer;height:32px;padding:0 12px;border-radius:9px;background:${S(v1.p?.bg)};box-shadow:${S(v1.p?.sh)};color:${S(v1.p?.fg)};font-size:13px;font-weight:800`)}>{T(v1.p?.label)}</button>{"\n      "}</React.Fragment>); })}{"\n    "}</div>{"\n    "}<a href={v.mailto} onClick={v.otherMail} style={{"whiteSpace":"nowrap","fontSize":"13px","fontWeight":"700","color":"#5E5E66","textDecoration":"underline","textUnderlineOffset":"3px","padding":"0 4px"}}>Use another mail app</a>{"\n    "}<button type="button" onClick={v.gmail} style={{"appearance":"none","cursor":"pointer","whiteSpace":"nowrap","flex":"none","display":"flex","alignItems":"center","gap":"8px","height":"42px","padding":"0 16px","borderRadius":"13px","border":"1px solid #E4E2EC","background":"#FFFFFF","color":"#111111","fontSize":"14px","fontWeight":"800","transition":"background 150ms ease"}} className="p-invoicegenerator-1">{"\n      "}<span aria-hidden="true" style={{"width":"17px","height":"17px","background":"currentColor","WebkitMask":"url(/assets/icons/mail.svg) center/contain no-repeat","mask":"url(/assets/icons/mail.svg) center/contain no-repeat"}}></span>{"Email brand (PDF will download)\n    "}</button>{"\n    "}<button type="button" onClick={v.print} style={{"whiteSpace":"nowrap","flex":"none","appearance":"none","border":"0","cursor":"pointer","display":"flex","alignItems":"center","gap":"8px","height":"42px","padding":"0 18px","borderRadius":"13px","background":"linear-gradient(180deg,#937DDC 0%,#7E65D6 52%,#755CD0 100%)","boxShadow":"inset 0 1px 0 rgba(255,255,255,.38),inset 0 -1px 0 rgba(40,20,140,.18),0 6px 16px rgba(126,101,214,.28)","color":"#FFFFFF","fontSize":"14px","fontWeight":"800","transition":"transform 140ms cubic-bezier(.23,1,.32,1)"}} className="p-invoicegenerator-2">{"\n      "}<span aria-hidden="true" style={{"width":"17px","height":"17px","background":"currentColor","WebkitMask":"url(/assets/icons/download.svg) center/contain no-repeat","mask":"url(/assets/icons/download.svg) center/contain no-repeat"}}></span>{"Download PDF\n    "}</button>{"\n  "}</header>{"\n\n  "}<main style={{"maxWidth":"1400px","margin":"0 auto","padding":"24px clamp(16px,3vw,32px) 48px","display":"grid","gridTemplateColumns":"repeat(auto-fit,minmax(min(100%,460px),1fr))","gap":"24px","alignItems":"start"}}>{"\n\n    "}<div style={{"display":"flex","flexDirection":"column","gap":"16px","minWidth":"0"}}>{"\n      "}{L(v.groups).map(($it1, $i1) => { const v1 = { ...v, g: $it1, $index: $i1 }; return (<React.Fragment key={$i1}>{"\n        "}<section style={{"background":"rgba(255,255,255,.82)","border":"1px solid rgba(255,255,255,.95)","boxShadow":"inset 0 1px 0 #FFFFFF,0 1px 2px rgba(17,17,17,.04),0 10px 30px rgba(126,101,214,.07)","borderRadius":"20px","padding":"20px 22px 22px","display":"flex","flexDirection":"column","gap":"14px","animation":"awRise 420ms cubic-bezier(.23,1,.32,1) both"}}>{"\n          "}<h2 style={{"margin":"0","fontSize":"16px","fontWeight":"800"}}>{T(v1.g?.title)}</h2>{"\n          "}<div style={{"display":"grid","gridTemplateColumns":"repeat(2,minmax(0,1fr))","gap":"12px"}}>{"\n            "}{L(v1.g?.fields).map(($it2, $i2) => { const v2 = { ...v1, f: $it2, $index: $i2 }; return (<React.Fragment key={$i2}>{"\n              "}<label style={sty(`grid-column:${S(v2.f?.span)};display:flex;flex-direction:column;gap:6px;font-size:13px;font-weight:800;color:#2E2E33;min-width:0`)}>{T(v2.f?.label)}{"\n                "}{fieldEl(v2.f)}{"\n              "}</label>{"\n            "}</React.Fragment>); })}{"\n          "}</div>{"\n        "}</section>{"\n      "}</React.Fragment>); })}{"\n\n      "}<section style={{"background":"rgba(255,255,255,.82)","border":"1px solid rgba(255,255,255,.95)","boxShadow":"inset 0 1px 0 #FFFFFF,0 1px 2px rgba(17,17,17,.04),0 10px 30px rgba(126,101,214,.07)","borderRadius":"20px","padding":"20px 22px 22px","display":"flex","flexDirection":"column","gap":"14px"}}>{"\n        "}<h2 style={{"margin":"0","fontSize":"16px","fontWeight":"800"}}>Invoice</h2>{"\n        "}<div style={{"display":"grid","gridTemplateColumns":"repeat(2,minmax(0,1fr))","gap":"12px"}}>{"\n          "}<label style={{"display":"flex","flexDirection":"column","gap":"6px","fontSize":"13px","fontWeight":"800","color":"#2E2E33","minWidth":"0"}}>{"Invoice number\n            "}{fieldEl(v.numField)}{"\n          "}</label>{"\n          "}<label style={{"display":"flex","flexDirection":"column","gap":"6px","fontSize":"13px","fontWeight":"800","color":"#2E2E33","minWidth":"0"}}>{"Issue date\n            "}<input type="date" value={(v.issue) ?? ''} onChange={v.onIssue} style={{"height":"44px","border":"1px solid #E7E8EA","borderRadius":"12px","padding":"0 12px","fontSize":"15px","fontWeight":"600","background":"#FFFFFF","minWidth":"0"}} className="p-invoicegenerator-3" />{"\n          "}</label>{"\n        "}</div>{"\n        "}<div style={{"display":"flex","flexDirection":"column","gap":"6px"}}>{"\n          "}<span style={{"fontSize":"13px","fontWeight":"800","color":"#2E2E33"}}>Payment due</span>{"\n          "}<div style={{"display":"flex","flexWrap":"wrap","gap":"8px","alignItems":"center"}}>{"\n            "}{L(v.dues).map(($it1, $i1) => { const v1 = { ...v, d: $it1, $index: $i1 }; return (<React.Fragment key={$i1}>{"\n              "}<button type="button" aria-pressed={v1.d?.on} onClick={v1.d?.pick} style={sty(`appearance:none;cursor:pointer;height:38px;padding:0 14px;border-radius:11px;border:1px solid ${S(v1.d?.bd)};background:${S(v1.d?.bg)};color:${S(v1.d?.fg)};font-size:14px;font-weight:800;transition:background 150ms ease,color 150ms ease,border-color 150ms ease`)}>{T(v1.d?.label)}</button>{"\n            "}</React.Fragment>); })}{"\n            "}{(v.isCustom) ? (<>{"\n              "}<input type="date" aria-label="Custom due date" value={(v.dueCustom) ?? ''} onChange={v.onDueCustom} style={{"height":"38px","border":"1px solid #E7E8EA","borderRadius":"11px","padding":"0 10px","fontSize":"14px","fontWeight":"600","background":"#FFFFFF"}} />{"\n            "}</>) : null}{"\n          "}</div>{"\n        "}</div>{"\n        "}<div style={{"display":"flex","flexDirection":"column","gap":"6px"}}>{"\n          "}<span style={{"fontSize":"13px","fontWeight":"800","color":"#2E2E33"}}>Currency</span>{"\n          "}<div style={{"display":"flex","gap":"2px","padding":"4px","borderRadius":"12px","background":"#F2F3F5","alignSelf":"flex-start"}}>{"\n            "}{L(v.curs).map(($it1, $i1) => { const v1 = { ...v, c: $it1, $index: $i1 }; return (<React.Fragment key={$i1}>{"\n              "}<button type="button" aria-pressed={v1.c?.on} onClick={v1.c?.pick} style={sty(`appearance:none;border:0;cursor:pointer;height:34px;padding:0 14px;border-radius:9px;background:${S(v1.c?.bg)};box-shadow:${S(v1.c?.sh)};color:${S(v1.c?.fg)};font-size:13px;font-weight:800;letter-spacing:.04em`)}>{T(v1.c?.label)}</button>{"\n            "}</React.Fragment>); })}{"\n          "}</div>{"\n        "}</div>{"\n      "}</section>{"\n\n      "}<section style={{"background":"rgba(255,255,255,.82)","border":"1px solid rgba(255,255,255,.95)","boxShadow":"inset 0 1px 0 #FFFFFF,0 1px 2px rgba(17,17,17,.04),0 10px 30px rgba(126,101,214,.07)","borderRadius":"20px","padding":"20px 22px 22px","display":"flex","flexDirection":"column","gap":"14px"}}>{"\n        "}<div style={{"display":"flex","alignItems":"center","justifyContent":"space-between","gap":"12px"}}>{"\n          "}<h2 style={{"margin":"0","fontSize":"16px","fontWeight":"800"}}>Deliverables</h2>{"\n          "}<button type="button" onClick={v.addItem} style={{"appearance":"none","border":"0","cursor":"pointer","height":"34px","padding":"0 12px","borderRadius":"10px","background":"rgba(126,101,214,.1)","color":"#6D55C9","fontSize":"13px","fontWeight":"800","display":"flex","alignItems":"center","gap":"6px"}} className="p-invoicegenerator-4"><span aria-hidden="true" style={{"width":"15px","height":"15px","background":"currentColor","WebkitMask":"url(/assets/icons/plus.svg) center/contain no-repeat","mask":"url(/assets/icons/plus.svg) center/contain no-repeat"}}></span>Add line</button>{"\n        "}</div>{"\n        "}<div style={{"display":"flex","flexWrap":"wrap","gap":"6px"}}>{"\n          "}{L(v.presets).map(($it1, $i1) => { const v1 = { ...v, p: $it1, $index: $i1 }; return (<React.Fragment key={$i1}>{"\n            "}<button type="button" onClick={v1.p?.add} style={{"appearance":"none","cursor":"pointer","height":"32px","padding":"0 11px","borderRadius":"999px","border":"1px dashed #CFC8EC","background":"#FFFFFF","color":"#4A35A8","fontSize":"13px","fontWeight":"700","transition":"background 150ms ease,border-color 150ms ease"}} className="p-invoicegenerator-5">{"+ "}{T(v1.p?.label)}</button>{"\n          "}</React.Fragment>); })}{"\n        "}</div>{"\n        "}<div style={{"display":"flex","flexDirection":"column","gap":"10px"}}>{"\n          "}{L(v.items).map(($it1, $i1) => { const v1 = { ...v, it: $it1, $index: $i1 }; return (<React.Fragment key={$i1}>{"\n            "}<div style={{"display":"grid","gridTemplateColumns":"minmax(0,1fr) 64px 110px 36px","gap":"8px","alignItems":"center"}}>{"\n              "}<input type="text" aria-label="Description" value={(v1.it?.desc) ?? ''} onChange={v1.it?.onDesc} placeholder="What you delivered" style={{"height":"42px","border":"1px solid #E7E8EA","borderRadius":"11px","padding":"0 11px","fontSize":"14px","fontWeight":"600","background":"#FFFFFF","minWidth":"0"}} className="p-invoicegenerator-3" />{"\n              "}<input type="number" min="0" aria-label="Quantity" value={(v1.it?.qty) ?? ''} onChange={v1.it?.onQty} style={{"height":"42px","border":"1px solid #E7E8EA","borderRadius":"11px","padding":"0 8px","fontSize":"14px","fontWeight":"600","background":"#FFFFFF","minWidth":"0","textAlign":"center"}} className="p-invoicegenerator-3" />{"\n              "}<input type="number" min="0" aria-label="Rate" value={(v1.it?.rate) ?? ''} onChange={v1.it?.onRate} style={{"height":"42px","border":"1px solid #E7E8EA","borderRadius":"11px","padding":"0 10px","fontSize":"14px","fontWeight":"600","background":"#FFFFFF","minWidth":"0","textAlign":"right"}} className="p-invoicegenerator-3" />{"\n              "}<button type="button" onClick={v1.it?.remove} aria-label="Remove line" style={{"appearance":"none","border":"0","cursor":"pointer","width":"36px","height":"36px","borderRadius":"10px","background":"transparent","color":"#8A8A93","display":"grid","placeItems":"center"}} className="p-invoicegenerator-6"><span aria-hidden="true" style={{"width":"16px","height":"16px","background":"currentColor","WebkitMask":"url(/assets/icons/trash-2.svg) center/contain no-repeat","mask":"url(/assets/icons/trash-2.svg) center/contain no-repeat"}}></span></button>{"\n            "}</div>{"\n          "}</React.Fragment>); })}{"\n        "}</div>{"\n        "}<div style={{"display":"grid","gridTemplateColumns":"repeat(2,minmax(0,1fr))","gap":"12px","paddingTop":"14px","borderTop":"1px solid #EEEFF2"}}>{"\n          "}<label style={{"display":"flex","flexDirection":"column","gap":"6px","fontSize":"13px","fontWeight":"800","color":"#2E2E33","minWidth":"0"}}>{"Discount (%)\n            "}<input type="number" min="0" max="100" value={(v.disc) ?? ''} onChange={v.onDisc} style={{"height":"44px","border":"1px solid #E7E8EA","borderRadius":"12px","padding":"0 12px","fontSize":"15px","fontWeight":"600","background":"#FFFFFF","minWidth":"0"}} className="p-invoicegenerator-3" />{"\n          "}</label>{"\n          "}<label style={{"display":"flex","flexDirection":"column","gap":"6px","fontSize":"13px","fontWeight":"800","color":"#2E2E33","minWidth":"0"}}>{"Deposit already received\n            "}<input type="number" min="0" value={(v.dep) ?? ''} onChange={v.onDep} style={{"height":"44px","border":"1px solid #E7E8EA","borderRadius":"12px","padding":"0 12px","fontSize":"15px","fontWeight":"600","background":"#FFFFFF","minWidth":"0"}} className="p-invoicegenerator-3" />{"\n          "}</label>{"\n        "}</div>{"\n      "}</section>{"\n\n      "}<section style={{"background":"rgba(255,255,255,.82)","border":"1px solid rgba(255,255,255,.95)","boxShadow":"inset 0 1px 0 #FFFFFF,0 1px 2px rgba(17,17,17,.04),0 10px 30px rgba(126,101,214,.07)","borderRadius":"20px","padding":"20px 22px 22px","display":"flex","flexDirection":"column","gap":"14px"}}>{"\n        "}<h2 style={{"margin":"0","fontSize":"16px","fontWeight":"800"}}>Payment instructions</h2>{"\n        "}<div style={{"display":"flex","flexDirection":"column","gap":"8px"}}>{"\n          "}<span style={{"fontSize":"13px","fontWeight":"800","color":"#2E2E33"}}>How the brand can pay</span>{"\n          "}<div role="group" aria-label="Accepted payment methods" style={{"display":"flex","flexWrap":"wrap","gap":"8px"}}>{"\n            "}{L(v.methods).map(($it1, $i1) => { const v1 = { ...v, m: $it1, $index: $i1 }; return (<React.Fragment key={$i1}>{"\n              "}<button type="button" aria-pressed={v1.m?.on} onClick={v1.m?.toggle} style={sty(`appearance:none;cursor:pointer;height:40px;padding:0 14px 0 11px;border-radius:12px;border:1px solid ${S(v1.m?.bd)};background:${S(v1.m?.bg)};color:${S(v1.m?.fg)};font-size:14px;font-weight:800;display:flex;align-items:center;gap:8px;transition:background 150ms ease,color 150ms ease,border-color 150ms ease,transform 120ms ease`)} className="p-invoicegenerator-2"><span aria-hidden="true" style={sty(`width:17px;height:17px;background:currentColor;-webkit-mask:url(${S(v1.m?.icon)}) center/contain no-repeat;mask:url(${S(v1.m?.icon)}) center/contain no-repeat`)}></span>{T(v1.m?.label)}</button>{"\n            "}</React.Fragment>); })}{"\n          "}</div>{"\n          "}{(v.noMethods) ? (<><span style={{"fontSize":"13px","fontWeight":"700","color":"#B42318"}}>Pick at least one way to get paid.</span></>) : null}{"\n        "}</div>{"\n        "}<div style={{"display":"grid","gridTemplateColumns":"repeat(2,minmax(0,1fr))","gap":"12px"}}>{"\n          "}{L(v.payFields).map(($it1, $i1) => { const v1 = { ...v, f: $it1, $index: $i1 }; return (<React.Fragment key={$i1}>{"\n            "}<label style={sty(`grid-column:${S(v1.f?.span)};display:flex;flex-direction:column;gap:6px;font-size:13px;font-weight:800;color:#2E2E33;min-width:0`)}>{T(v1.f?.label)}{"\n              "}{fieldEl(v1.f)}{"\n            "}</label>{"\n          "}</React.Fragment>); })}{"\n        "}</div>{"\n        "}<label style={{"display":"flex","flexDirection":"column","gap":"6px","fontSize":"13px","fontWeight":"800","color":"#2E2E33"}}>{"Note to the brand\n          "}<textarea rows="3" value={(v.notes) ?? ''} onChange={v.onNotes} style={{"border":"1px solid #E7E8EA","borderRadius":"12px","padding":"10px 12px","fontSize":"15px","fontWeight":"600","lineHeight":"1.5","background":"#FFFFFF","resize":"vertical"}} className="p-invoicegenerator-3"></textarea>{"\n        "}</label>{"\n      "}</section>{"\n    "}</div>{"\n\n    "}<div style={{"position":"sticky","top":"88px","minWidth":"0","display":"flex","flexDirection":"column","gap":"10px"}}>{"\n      "}<span style={{"fontSize":"13px","fontWeight":"700","color":"#5E5E66","paddingLeft":"4px"}}>Preview · updates as you type</span>{"\n      "}<article data-inv-paper="" aria-label="Invoice preview" style={sty(`background:#FFFFFF;border-radius:6px;box-shadow:0 1px 2px rgba(17,17,17,.06),0 30px 70px -30px rgba(38,26,92,.35);aspect-ratio:${S(v.ratio)};padding:clamp(28px,5%,52px);display:flex;flex-direction:column;gap:28px;font-size:13px;color:#111111;animation:awRise 480ms cubic-bezier(.23,1,.32,1) 80ms both`)}>{"\n        "}<div style={{"display":"flex","justifyContent":"space-between","alignItems":"flex-start","gap":"20px"}}>{"\n          "}<div style={{"display":"flex","flexDirection":"column","gap":"4px","minWidth":"0"}}>{"\n            "}<span style={{"fontFamily":"'Jost','Satoshi',sans-serif","fontWeight":"500","fontSize":"26px","letterSpacing":"-0.01em","lineHeight":"1.1"}}>{T(v.me?.name)}</span>{"\n            "}<span style={{"color":"#5E5E66","fontWeight":"600","lineHeight":"1.5"}}>{T(v.me?.email)}<br />{T(v.me?.phone)}<br />{T(v.me?.address)}</span>{"\n            "}<span style={{"color":"#111111","fontWeight":"600","whiteSpace":"pre-line","lineHeight":"1.5"}}>{T(v.meIds)}</span>{"\n          "}</div>{"\n          "}<div style={{"display":"flex","flexDirection":"column","alignItems":"flex-end","gap":"6px","textAlign":"right"}}>{"\n            "}<span style={{"fontSize":"12px","fontWeight":"800","letterSpacing":".2em","color":"#6D55C9"}}>INVOICE</span>{"\n            "}<span style={{"fontSize":"15px","fontWeight":"800"}}>{T(v.num)}</span>{v.poTxt ? (<span style={{"fontSize":"12px","fontWeight":"600","color":"#5E5E66"}}>PO {v.poTxt}</span>) : null}{"\n          "}</div>{"\n        "}</div>{"\n\n        "}<div style={{"display":"grid","gridTemplateColumns":"minmax(0,1.4fr) minmax(0,1fr) minmax(0,1fr)","gap":"16px","padding":"16px 18px","borderRadius":"12px","background":"#F7F5FF"}}>{"\n          "}<div style={{"display":"flex","flexDirection":"column","gap":"4px","minWidth":"0"}}><span style={{"fontSize":"11px","fontWeight":"800","letterSpacing":".12em","color":"#6D55C9"}}>BILLED TO</span><span style={{"fontSize":"14px","fontWeight":"800"}}>{T(v.toName)}</span><span style={{"color":"#5E5E66","fontWeight":"600","lineHeight":"1.45"}}>{T(v.to?.contact)}<br />{T(v.to?.address)}{v.toIds ? (<><br /><span style={{"color":"#111111","whiteSpace":"pre-line"}}>{v.toIds}</span></>) : null}</span></div>{"\n          "}<div style={{"display":"flex","flexDirection":"column","gap":"4px"}}><span style={{"fontSize":"11px","fontWeight":"800","letterSpacing":".12em","color":"#6D55C9"}}>ISSUED</span><span style={{"fontSize":"14px","fontWeight":"800"}}>{T(v.issueTxt)}</span></div>{"\n          "}<div style={{"display":"flex","flexDirection":"column","gap":"4px"}}><span style={{"fontSize":"11px","fontWeight":"800","letterSpacing":".12em","color":"#6D55C9"}}>DUE</span><span style={{"fontSize":"14px","fontWeight":"800"}}>{T(v.dueTxt)}</span><span style={{"color":"#5E5E66","fontWeight":"600"}}>{T(v.dueSub)}</span></div>{"\n        "}</div>{"\n\n        "}<div style={{"display":"flex","flexDirection":"column"}}>{"\n          "}<div style={{"display":"grid","gridTemplateColumns":"minmax(0,1fr) 48px 96px 104px","gap":"12px","padding":"0 0 10px","borderBottom":"1.5px solid #111111","fontSize":"11px","fontWeight":"800","letterSpacing":".1em","color":"#5E5E66"}}><span>DELIVERABLE</span><span style={{"textAlign":"center"}}>QTY</span><span style={{"textAlign":"right"}}>RATE</span><span style={{"textAlign":"right"}}>AMOUNT</span></div>{"\n          "}{L(v.items).map(($it1, $i1) => { const v1 = { ...v, it: $it1, $index: $i1 }; return (<React.Fragment key={$i1}>{"\n            "}<div data-inv-row="" style={{"display":"grid","gridTemplateColumns":"minmax(0,1fr) 48px 96px 104px","gap":"12px","padding":"12px 0","borderBottom":"1px solid #EEEDF3","fontWeight":"600"}}><span style={{"fontWeight":"700","overflowWrap":"anywhere"}}>{T(v1.it?.descTxt)}</span><span style={{"textAlign":"center"}}>{T(v1.it?.qty)}</span><span style={{"textAlign":"right"}}>{T(v1.it?.rateTxt)}</span><span style={{"textAlign":"right","fontWeight":"800"}}>{T(v1.it?.amtTxt)}</span></div>{"\n          "}</React.Fragment>); })}{v.sacTxt ? (<span style={{"paddingTop":"8px","fontSize":"11px","fontWeight":"700","color":"#5E5E66"}}>{v.sacTxt}</span>) : null}{"\n        "}</div>{"\n\n        "}<div data-inv-keep="" style={{"display":"flex","justifyContent":"flex-end"}}>{"\n          "}<div style={{"width":"min(300px,100%)","display":"flex","flexDirection":"column","gap":"8px","fontWeight":"600"}}>{"\n            "}<span style={{"display":"flex","justifyContent":"space-between","gap":"12px","color":"#5E5E66"}}><span>Subtotal</span><span style={{"color":"#111111"}}>{T(v.subTxt)}</span></span>{"\n            "}{(v.hasDisc) ? (<><span style={{"display":"flex","justifyContent":"space-between","gap":"12px","color":"#5E5E66"}}><span>{"Discount ("}{T(v.disc)}{"%)"}</span><span style={{"color":"#111111"}}>{"− "}{T(v.discTxt)}</span></span></>) : null}{"\n            "}{L(v.taxRows).map((t, i) => (<span key={i} style={{"display":"flex","justifyContent":"space-between","gap":"12px","color":"#5E5E66"}}><span>{t.label}</span><span style={{"color":"#111111"}}>{t.amount}</span></span>))}{(v.hasTotal) ? (<span style={{"display":"flex","justifyContent":"space-between","gap":"12px","paddingTop":"8px","borderTop":"1px solid #EEEDF3","fontWeight":"800"}}><span>Total</span><span>{T(v.totalTxt)}</span></span>) : null}{(v.hasDep) ? (<><span style={{"display":"flex","justifyContent":"space-between","gap":"12px","color":"#5E5E66"}}><span>Deposit received</span><span style={{"color":"#111111"}}>{"− "}{T(v.depTxt)}</span></span></>) : null}{"\n            "}<div style={{"display":"flex","justifyContent":"space-between","alignItems":"baseline","gap":"12px","marginTop":"6px","padding":"14px 16px","borderRadius":"12px","background":"#17132B","color":"#FFFFFF"}}><span style={{"fontSize":"12px","fontWeight":"800","letterSpacing":".12em","color":"#C9BFF2"}}>AMOUNT DUE</span><span style={{"fontFamily":"'Jost','Satoshi',sans-serif","fontWeight":"500","fontSize":"24px","letterSpacing":"-0.01em"}}>{T(v.dueAmtTxt)}</span></div><span style={{"fontSize":"11px","fontWeight":"600","color":"#5E5E66","textAlign":"right","lineHeight":"1.4"}}>{T(v.wordsTxt)}</span>{v.taxNoteTxt ? (<span style={{"fontSize":"11px","fontWeight":"600","color":"#5E5E66","textAlign":"right"}}>{v.taxNoteTxt}</span>) : null}{"\n          "}</div>{"\n        "}</div>{"\n\n        "}<div style={{"flex":"1"}}></div>{"\n\n        "}<div data-inv-keep="" style={{"display":"grid","gridTemplateColumns":"minmax(0,1fr) minmax(0,1fr)","gap":"20px","paddingTop":"18px","borderTop":"1px solid #EEEDF3"}}>{"\n          "}<div style={{"display":"flex","flexDirection":"column","gap":"6px","minWidth":"0"}}>{"\n            "}<span style={{"fontSize":"11px","fontWeight":"800","letterSpacing":".12em","color":"#6D55C9"}}>HOW TO PAY</span>{"\n            "}{L(v.payGroups).map(($it1, $i1) => { const v1 = { ...v, g: $it1, $index: $i1 }; return (<React.Fragment key={$i1}>{"\n              "}<div style={{"display":"flex","flexDirection":"column","gap":"4px","padding":"10px 0","borderBottom":"1px solid #F1F0F5"}}>{"\n                "}<span style={{"display":"flex","alignItems":"center","gap":"7px","fontWeight":"800"}}><span aria-hidden="true" style={sty(`width:14px;height:14px;background:#6D55C9;-webkit-mask:url(${S(v1.g?.icon)}) center/contain no-repeat;mask:url(${S(v1.g?.icon)}) center/contain no-repeat`)}></span>{T(v1.g?.label)}</span>{"\n                "}{L(v1.g?.rows).map(($it2, $i2) => { const v2 = { ...v1, r: $it2, $index: $i2 }; return (<React.Fragment key={$i2}>{"\n                  "}<span style={{"display":"flex","gap":"10px","fontWeight":"600"}}><span style={{"width":"84px","flex":"none","color":"#5E5E66"}}>{T(v2.r?.k)}</span><span style={{"fontWeight":"700","overflowWrap":"anywhere"}}>{T(v2.r?.v)}</span></span>{"\n                "}</React.Fragment>); })}{"\n                "}{(v1.g?.isLink) ? (<>{"\n                  "}<a data-inv-paylink="" href={v1.g?.link} style={{"alignSelf":"flex-start","marginTop":"4px","display":"inline-flex","alignItems":"center","height":"30px","padding":"0 12px","borderRadius":"8px","background":"#6D55C9","color":"#FFFFFF","fontSize":"12px","fontWeight":"800"}}>{"Pay "}{T(v1.dueAmtTxt)}{" online"}</a>{"\n                "}</>) : null}{"\n              "}</div>{"\n            "}</React.Fragment>); })}{"\n          "}</div>{"\n          "}<div style={{"display":"flex","flexDirection":"column","gap":"6px","minWidth":"0"}}>{"\n            "}<span style={{"fontSize":"11px","fontWeight":"800","letterSpacing":".12em","color":"#6D55C9"}}>NOTE</span>{"\n            "}<span style={{"fontWeight":"600","color":"#2E2E33","lineHeight":"1.55","whiteSpace":"pre-wrap","textWrap":"pretty"}}>{T(v.notes)}</span>{"\n          "}</div>{"\n        "}</div>{"\n        "}{v.sig ? (<div data-inv-keep="" style={{"display":"flex","justifyContent":"flex-end"}}><div style={{"display":"flex","flexDirection":"column","alignItems":"center","gap":"4px","minWidth":"180px"}}><span style={{"fontSize":"11px","fontWeight":"600","color":"#5E5E66"}}>{"For "}{T(v.me?.name)}</span><img src={v.sig} alt="Signature" style={{"height":"44px","maxWidth":"200px","objectFit":"contain"}} /><span style={{"alignSelf":"stretch","textAlign":"center","paddingTop":"4px","borderTop":"1px solid #EEEDF3","fontSize":"11px","fontWeight":"800"}}>Authorised signatory</span></div></div>) : null}<div data-inv-keep="" style={{"display":"flex","alignItems":"center","justifyContent":"center","gap":"6px","marginTop":"-10px","fontSize":"10px","fontWeight":"600","color":"#8B8B94"}}>{"\n          "}<img src="/assets/logo-as.png" alt="" style={{"width":"11px","height":"auto","display":"block"}} />{"\n          "}<span>{"Made with "}<b style={{"fontWeight":"800","color":"#5E5E66"}}>FlowGC</b></span>{"\n        "}</div>{"\n      "}</article>{"\n    "}</div>{"\n  "}</main></div>
      </DCHost>
    );
  }
}
