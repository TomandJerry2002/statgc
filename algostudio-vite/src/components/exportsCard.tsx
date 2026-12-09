// India creators with foreign clients (Phase 4d, lib/exports.ts). One card for desktop (Money) and mobile (Home):
// LUT status for the year, foreign receipts still missing a FIRA or rupee details, and invoices sent without IGST
// while no LUT was on file. Planning help only; every number comes from what the creator entered.
import { useState } from 'react';
import { EXPORT_NOTE, effectiveRate, type ExportReceipt, type ExportSummary } from '@/lib/exports';
import { fyLabel } from '@/lib/barter';

const CARD = { background: 'rgba(255,255,255,.82)', border: '1px solid rgba(255,255,255,.95)', boxShadow: 'inset 0 1px 0 #FFFFFF,0 1px 2px rgba(17,17,17,.04),0 10px 30px rgba(126,101,214,.07)', borderRadius: '20px', padding: '20px', display: 'flex', flexDirection: 'column' as const, gap: '14px' };
const LBL = { display: 'flex', flexDirection: 'column' as const, gap: '6px', fontSize: '13px', fontWeight: 800, color: '#2E2E33', minWidth: '0', flex: '1 1 140px' };
const IN = { height: '42px', border: '1px solid #E7E8EA', borderRadius: '12px', padding: '0 12px', fontSize: '15px', fontWeight: 600, background: '#FFFFFF', width: '100%', minWidth: '0' };
const BTN = { appearance: 'none' as const, border: '1px solid #D9D0F5', background: '#FFFFFF', color: '#6D55C9', cursor: 'pointer', minHeight: '36px', padding: '0 14px', borderRadius: '12px', fontSize: '14px', fontWeight: 800 };
const PRIMARY = { ...BTN, background: '#6D55C9', color: '#FFFFFF', border: '1px solid #6D55C9' };
const MUTED = { fontSize: '13px', fontWeight: 600, lineHeight: 1.5, color: '#5E5E66' };
const WARN = { padding: '10px 12px', borderRadius: '12px', background: '#FFF6EC', border: '1px solid #F5D9B8', color: '#7A3E0B', fontSize: '13px', fontWeight: 600, lineHeight: 1.5 };
const num = (v: string) => { const n = Number(String(v).replace(/[,\s]/g, '')); return Number.isFinite(n) && n > 0 ? n : null; };

/** The four export fields of one receipt, as entered (strings). */
export type ExpDraft = { fira: string; credited: string; fees: string; feesCur: string };
export const expDraftOf = (r: { fira?: string | null; creditedInr?: number | null; fees?: number | null; feesCurrency?: string | null; currency: string }): ExpDraft =>
  ({ fira: r.fira || '', credited: r.creditedInr != null ? String(r.creditedInr) : '', fees: r.fees != null ? String(r.fees) : '', feesCur: r.feesCurrency || 'INR' });
/** Draft → database fields. Fees without an amount clear the currency too. */
export const expFields = (d: ExpDraft) => {
  const fees = num(d.fees);
  return { fira_received_on: d.fira || null, credited_inr: num(d.credited), fees, fees_currency: fees != null ? d.feesCur : null };
};

/** FIRA date, INR credited and fees for one foreign payment. Used in the card and in desktop's Record payment form. */
export function ExportFieldsEditor({ d, cur, today, onChange }: { d: ExpDraft; cur: string; today: string; onChange: (d: ExpDraft) => void }) {
  const set = (k: keyof ExpDraft) => (e: { target: { value: string } }) => onChange({ ...d, [k]: e.target.value });
  const amountIn = (v: string) => v.replace(/[^\d.,]/g, '');
  return (
    <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
      <label style={LBL}>FIRA received on<input type="date" value={d.fira} max={today} onChange={set('fira')} style={IN} /></label>
      <label style={LBL}>Rupees credited<input inputMode="decimal" placeholder="e.g. 83,250" value={d.credited} onChange={e => onChange({ ...d, credited: amountIn(e.target.value) })} style={IN} /></label>
      <label style={LBL}>Fees
        <span style={{ display: 'flex', gap: '6px' }}>
          <select value={d.feesCur} onChange={set('feesCur')} style={{ ...IN, width: '84px', flex: 'none' }} aria-label="Fees currency">
            {[...new Set(['INR', cur])].map(c => <option key={c} value={c}>{c}</option>)}</select>
          <input inputMode="decimal" placeholder="0" value={d.fees} onChange={e => onChange({ ...d, fees: amountIn(e.target.value) })} style={IN} aria-label="Fees amount" />
        </span></label>
    </div>
  );
}

export type ExportsCardVM = {
  summary: ExportSummary; years: number[]; onFy: (fy: number) => void; gstReg: boolean; today: string;
  money: (cur: string, n: number) => string; date: (iso: string) => string;
  saveLut: (x: { fy_start: number; arn: string | null; filed_on: string | null }) => Promise<boolean>;
  deleteLut: (fy: number) => Promise<boolean>;
  saveReceipt: (id: string, fields: ReturnType<typeof expFields>) => Promise<boolean>;
};

function ReceiptRow({ r, x, missing }: { r: ExportReceipt; x: ExportsCardVM; missing: string }) {
  const [open, setOpen] = useState(false), [d, setD] = useState<ExpDraft>(() => expDraftOf(r)), [busy, setBusy] = useState(false);
  const rate = effectiveRate(r.amount, r.currency, r.creditedInr, r.fees, r.feesCurrency);
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', paddingTop: '10px', borderTop: '1px solid #EEEFF2' }}>
      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: '10px', flexWrap: 'wrap' }}>
        <span style={{ fontSize: '14px', fontWeight: 800 }}>{r.brand} · {x.money(r.currency, r.amount)}
          <span style={{ ...MUTED, fontWeight: 600 }}> · {r.project} · {x.date(r.date)}</span></span>
        <button type="button" style={BTN} onClick={() => setOpen(!open)} aria-expanded={open}>{open ? 'Close' : 'Add details'}</button>
      </div>
      <span style={{ ...MUTED, color: '#7A3E0B' }}>{missing}{rate ? ` · rate ₹${rate.toFixed(2)}` : ''}</span>
      {open ? (<>
        <ExportFieldsEditor d={d} cur={r.currency} today={x.today} onChange={setD} />
        <div><button type="button" style={PRIMARY} disabled={busy}
          onClick={async () => { setBusy(true); const ok = await x.saveReceipt(r.id, expFields(d)); setBusy(false); if (ok) setOpen(false); }}>{busy ? 'Saving…' : 'Save'}</button></div>
      </>) : null}
    </div>
  );
}

function LutBlock({ x }: { x: ExportsCardVM }) {
  const s = x.summary, l = s.lut;
  const [edit, setEdit] = useState(false), [arn, setArn] = useState(l?.arn || ''), [filed, setFiled] = useState(l?.filedOn || ''), [busy, setBusy] = useState(false);
  // Removing a LUT is a tax record going away: it takes a second, explicit tap.
  const [confirm, setConfirm] = useState(false);
  const save = async () => { setBusy(true); const ok = await x.saveLut({ fy_start: s.fy, arn: arn.trim() || null, filed_on: filed || null }); setBusy(false); if (ok) setEdit(false); };
  if (!edit && l && confirm) return (
    <div role="alertdialog" aria-label={`Remove the LUT for ${s.label}?`} style={{ ...WARN, display: 'flex', flexDirection: 'column', gap: '10px' }}>
      <span>Remove the LUT for {s.label}{l.arn ? ` (ARN ${l.arn})` : ''}? Invoices it covered will show as needing a LUT again. Only do this if you entered it by mistake.</span>
      <span style={{ display: 'flex', gap: '8px' }}>
        <button type="button" style={{ ...BTN, color: '#B42318', borderColor: '#F0C2BC' }} disabled={busy}
          onClick={async () => { setBusy(true); await x.deleteLut(s.fy); setBusy(false); setConfirm(false); }}>{busy ? 'Removing…' : 'Yes, remove'}</button>
        <button type="button" style={BTN} onClick={() => setConfirm(false)}>Cancel</button></span>
    </div>);
  if (!edit && l) return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', flexWrap: 'wrap' }}>
      <span style={{ fontSize: '14px', fontWeight: 700 }}>LUT on file for {s.label}{l.arn ? ` · ARN ${l.arn}` : ''}{l.filedOn ? ` · filed ${x.date(l.filedOn)}` : ' · add the filed date'}</span>
      <span style={{ display: 'flex', gap: '8px' }}>
        <button type="button" style={BTN} onClick={() => { setArn(l.arn || ''); setFiled(l.filedOn || ''); setEdit(true); }}>Edit</button>
        <button type="button" style={BTN} onClick={() => setConfirm(true)}>Remove</button></span>
    </div>);
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
      {!l ? <span style={WARN}>No LUT on file for {s.label}. A LUT (Letter of Undertaking) is a free form you file once a year on the GST portal (Form GST RFD-11). It lets you bill brands outside India without adding GST. Once filed, enter it here: the ARN is the acknowledgement number the portal gives you.</span> : null}
      <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'flex-end' }}>
        <label style={LBL}>ARN<input value={arn} maxLength={50} placeholder="e.g. AD290426001234X" onChange={e => setArn(e.target.value)} style={IN} /></label>
        <label style={LBL}>Filed on<input type="date" value={filed} max={x.today} onChange={e => setFiled(e.target.value)} style={IN} /></label>
        <span style={{ display: 'flex', gap: '8px' }}>
          <button type="button" style={PRIMARY} disabled={busy} onClick={save}>{busy ? 'Saving…' : l ? 'Save' : 'Add LUT'}</button>
          {l ? <button type="button" style={BTN} onClick={() => setEdit(false)}>Cancel</button> : null}</span>
      </div>
    </div>);
}

/** Exports for one financial year. Hidden by the screens unless the creator has something foreign to track. */
export function ExportsCard({ x }: { x?: ExportsCardVM | null }) {
  if (!x) return null;
  const s = x.summary, needs = [...new Map([...s.missingFira, ...s.unconverted].map(r => [r.id, r])).values()];
  const why = (r: ExportReceipt) => [!r.fira && 'FIRA not received yet', s.unconverted.includes(r) && 'add rupees credited to convert the fees'].filter(Boolean).join(' · ');
  return (
    <section aria-label={`Exports ${s.label}`} style={CARD}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap' }}>
        <h2 style={{ margin: 0, fontSize: '18px', fontWeight: 800 }}>Exports</h2>
        <select value={s.fy} onChange={e => x.onFy(Number(e.target.value))} style={{ ...IN, width: 'auto' }} aria-label="Financial year">
          {x.years.map(y => <option key={y} value={y}>{fyLabel(y)}</option>)}</select>
      </div>
      {x.gstReg ? <LutBlock key={s.fy + ':' + (s.lut ? 'y' : 'n')} x={x} /> : null}
      {needs.length ? <span style={MUTED}>A FIRA (or FIRC) is your bank's certificate that a payment came from abroad. Download it from your bank and keep it for your GST records.</span> : null}
      <span style={MUTED}>{s.receipts.length
        ? `${s.receipts.length} foreign payment${s.receipts.length === 1 ? '' : 's'} in ${s.label} · ₹${Math.round(s.creditedInr).toLocaleString('en-IN')} credited · fees ₹${Math.round(s.feesInr).toLocaleString('en-IN')}`
        : `No foreign payments recorded in ${s.label}.`}</span>
      {needs.map(r => <ReceiptRow key={r.id} r={r} x={x} missing={why(r)} />)}
      {s.openSkips.length ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <span style={WARN}>Sent without IGST and no LUT on file for that year. Add the LUT for that year (pick the year above) to clear these.</span>
          {s.openSkips.map(k => <span key={k.invoice} style={{ fontSize: '14px', fontWeight: 700 }}>{k.invoice}<span style={MUTED}> · {k.billedTo || 'brand not recorded'} · {x.date(k.issuedOn)} · {fyLabel(k.fy)}</span></span>)}
        </div>) : null}
      {s.lateSkips.length ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <span style={{ ...MUTED, color: '#5E5E66' }}>LUT filed after these invoices: keep records in case condonation is needed.</span>
          {s.lateSkips.map(k => <span key={k.invoice} style={{ fontSize: '14px', fontWeight: 700 }}>{k.invoice}<span style={MUTED}> · {k.billedTo || 'brand not recorded'} · {x.date(k.issuedOn)} · LUT filed {s.lut && s.lut.fy === k.fy && s.lut.filedOn ? x.date(s.lut.filedOn) : 'later'}</span></span>)}
        </div>) : null}
      <span style={{ fontSize: '12px', fontWeight: 600, color: '#6B6B75' }}>{EXPORT_NOTE}</span>
    </section>
  );
}

/** Desktop's Record payment form: the same fields, optional, for a foreign payment. */
export function RecvExportFields({ m }: { m?: { d: ExpDraft; cur: string; today: string; onChange: (d: ExpDraft) => void } | null }) {
  if (!m) return null;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
      <span style={{ fontSize: '13px', fontWeight: 800, color: '#2E2E33' }}>Foreign payment details <span style={{ fontWeight: 600, color: '#5E5E66' }}>· optional, you can add them later from Money</span></span>
      <ExportFieldsEditor d={m.d} cur={m.cur} today={m.today} onChange={m.onChange} />
    </div>
  );
}
