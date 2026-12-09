// US tax helpers (src/lib/tax.ts): planning estimates only. Shared by the desktop app and mobile.
import type { EstTaxVM, K1099VM } from '@/lib/tax';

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
export function NecBadge({ x }: { x?: { text: string; tip: string } | null }) {
  if (!x) return null;
  return <span title={x.tip} aria-label={x.tip} style={{ flex: 'none', alignSelf: 'flex-start', fontSize: '12px', fontWeight: 800, color: '#4B3A9C', background: '#EEEAFD', borderRadius: '999px', padding: '3px 9px', whiteSpace: 'nowrap' }}>{x.text}</span>;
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
