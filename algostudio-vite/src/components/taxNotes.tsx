// US tax helpers (src/lib/tax.ts): planning estimates only. Shared by the desktop app and mobile.
import type { EstTaxVM, K1099VM, TaxFormStatus } from '@/lib/tax';

const CARD = { background: 'rgba(255,255,255,.82)', border: '1px solid rgba(255,255,255,.95)', boxShadow: 'inset 0 1px 0 #FFFFFF,0 1px 2px rgba(17,17,17,.04),0 10px 30px rgba(126,101,214,.07)', borderRadius: '20px', padding: '20px', display: 'flex', flexDirection: 'column' as const, gap: '10px' };
const NOTE = { margin: 0, fontSize: '12px', fontWeight: 600, lineHeight: 1.5, color: '#6B6B75' };

/** Home: the next quarterly estimated-tax payment (US creators). */
export function EstTaxCard({ x }: { x?: EstTaxVM | null }) {
  if (!x) return null;
  return (
    <section aria-label={x.title} style={CARD}>
      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap' }}>
        <h2 style={{ margin: 0, fontSize: '18px', fontWeight: 800 }}>{x.title}</h2>
        <span style={{ fontSize: '19px', fontWeight: 800 }}>{x.due}</span>
      </div>
      <span style={{ fontSize: '13px', fontWeight: 700, color: '#5E5E66' }}>{x.sub}</span>
      <span style={{ fontSize: '14px', fontWeight: 600, lineHeight: 1.5 }}>{x.line}</span>
      <p style={NOTE}>{x.note}</p>
    </section>
  );
}

/** Brand rows: "1099-NEC 2026" when that brand has paid at least the threshold; the reason is in the tooltip. */
export function NecBadge({ x }: { x?: { text: string; tip: string; warn?: boolean } | null }) {
  if (!x) return null;
  return <span title={x.tip} aria-label={x.tip} style={{ flex: 'none', alignSelf: 'flex-start', fontSize: '12px', fontWeight: 800, color: x.warn ? '#7A3E0B' : '#4B3A9C', background: x.warn ? '#FFF0DD' : '#EEEAFD', borderRadius: '999px', padding: '3px 9px', whiteSpace: 'nowrap' }}>{x.text}</span>;
}

/** Money: PayPal / Stripe / Venmo totals this year against the 1099-K threshold. */
export function K1099Note({ x }: { x?: K1099VM }) {
  if (!x) return null;
  return (
    <section aria-label={x.title} style={CARD}>
      <h2 style={{ margin: 0, fontSize: '16px', fontWeight: 800 }}>{x.title}</h2>
      {x.rows.map(r => (
        <div key={r.method} style={{ display: 'flex', justifyContent: 'space-between', gap: '12px', fontSize: '14px', fontWeight: 600 }}>
          <span style={{ fontWeight: 800 }}>{r.method}</span><span style={{ color: r.over ? '#7A3E0B' : '#2E2E33', textAlign: 'right' }}>{r.line}</span>
        </div>
      ))}
      <p style={NOTE}>{x.note}</p>
    </section>
  );
}

export type TaxFormFieldVM = {
  value: string; options: [string, string][]; onForm: (e: { target: { value: string } }) => void;
  date: string; onDate: (e: { target: { value: string } }) => void; dateMax: string; hint: string; status: TaxFormStatus | null; note: string;
};
const LBL = { display: 'flex', flexDirection: 'column' as const, gap: '6px', fontSize: '13px', fontWeight: 800, color: '#2E2E33', minWidth: '0', flex: '1 1 160px' };
const IN = { height: '44px', border: '1px solid #E7E8EA', borderRadius: '12px', padding: '0 12px', fontSize: '15px', fontWeight: 600, background: '#FFFFFF', width: '100%', minWidth: '0' };
const TONE = { ok: '#5E5E66', missing: '#5E5E66', soon: '#7A3E0B', lapsed: '#B42318' };

/** Mobile brand page: the brand's country (the desktop brand form has its own field). */
export function CountrySelect({ m }: { m?: { value: string; options: [string, string][]; on: (e: { target: { value: string } }) => void; hint: string } | null }) {
  if (!m) return null;
  return (<label style={{ ...LBL, flex: 'none' }}>Country
    <select value={m.value} onChange={m.on} style={IN}><option value="">Not set</option>{m.options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
    {m.hint ? <span style={{ fontSize: '12px', fontWeight: 600, lineHeight: 1.45, color: '#5E5E66' }}>{m.hint}</span> : null}</label>);
}

/** Brand form (desktop and mobile): which US tax form was sent and when. Only the form type and date are stored. */
export function TaxFormField({ m }: { m?: TaxFormFieldVM | null }) {
  if (!m) return null;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
      <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
        <label style={LBL}>US tax form
          <select value={m.value} onChange={m.onForm} style={IN}>{m.options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
        {m.value ? <label style={LBL}>Signed and sent on
          <input type="date" value={m.date} max={m.dateMax} onChange={m.onDate} style={IN} /></label> : null}
      </div>
      {m.status ? <span role="status" style={{ fontSize: '13px', fontWeight: 700, lineHeight: 1.45, color: TONE[m.status.tone] }}>{m.status.text}</span> : null}
      {m.hint ? <span style={{ fontSize: '12px', fontWeight: 600, lineHeight: 1.45, color: '#5E5E66' }}>{m.hint}</span> : null}
      <span style={NOTE}>{m.note}</span>
    </div>
  );
}
