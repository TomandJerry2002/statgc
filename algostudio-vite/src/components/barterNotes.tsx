// Advisory notes for Barter / PR deals (src/lib/barter.ts). Every note ends with
// "Confirm with your CA." and none of them blocks saving or editing.
import { CA, type Note } from '@/lib/barter';

const TONES = {
  info: { bg: '#F6F4FF', bd: '#E4DEF7', fg: '#3B2F73', ic: 'alert-circle' },
  warn: { bg: '#FFF6EC', bd: '#F5D9B8', fg: '#7A3E0B', ic: 'alert-triangle' },
};

export function Notes({ list }: { list?: Note[] | null }) {
  if (!list || !list.length) return null;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
      {list.map(n => {
        const t = TONES[n.tone];
        return (
          <div key={n.id} role="note" style={{ display: 'flex', gap: '10px', alignItems: 'flex-start', padding: '10px 12px', borderRadius: '12px', background: t.bg, border: `1px solid ${t.bd}`, color: t.fg }}>
            <span aria-hidden="true" style={{ width: '16px', height: '16px', flex: 'none', marginTop: '2px', background: 'currentColor', WebkitMask: `url(/assets/icons/${t.ic}.svg) center/contain no-repeat`, mask: `url(/assets/icons/${t.ic}.svg) center/contain no-repeat` }} />
            <span style={{ flex: '1', minWidth: '0', fontSize: '13px', fontWeight: 600, lineHeight: 1.5 }}>
              {n.text}{n.text.includes('confirm with your CA') ? null : <> <span style={{ fontWeight: 800 }}>{CA}</span></>}
            </span>
            {n.dismiss ? (
              <button type="button" onClick={n.dismiss} style={{ appearance: 'none', border: '0', background: 'transparent', cursor: 'pointer', padding: '2px 0', fontSize: '13px', fontWeight: 800, color: 'inherit', whiteSpace: 'nowrap', minHeight: '24px' }}>Got it</button>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}

/** The per-brand FY tracker: one line, plus the 194R banner once ₹20,000 is crossed. */
export function TdsTracker({ x }: { x?: { line: string; crossed: boolean; banner: string } | null }) {
  if (!x) return null;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
      <span style={{ fontSize: '13px', fontWeight: 700, color: x.crossed ? '#9A4A0C' : '#5E5E66' }}>{x.line}</span>
      {x.banner ? <Notes list={[{ id: 'tds-banner', tone: 'warn', text: x.banner }]} /> : null}
    </div>
  );
}

export type FyCardVM = {
  title: string; total: string; brands: string; crossed: { name: string; total: string; outside: boolean }[];
  fys: { label: string; value: number }[]; fy: number; onFy: (fy: number) => void; exportCsv: () => void; empty: boolean;
};

/** Dashboard card: kept Barter / PR products in one financial year, with a CSV for the CA. */
export function FyProductCard({ x }: { x?: FyCardVM | null }) {
  if (!x) return null;
  const stat = (label: string, value: string) => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', minWidth: '0' }}>
      <span style={{ fontSize: '13px', fontWeight: 700, color: '#5E5E66' }}>{label}</span>
      <span style={{ fontSize: '22px', fontWeight: 800, letterSpacing: '-0.01em' }}>{value}</span>
    </div>);
  return (
    <section aria-label="Barter and PR products this financial year" style={{ background: 'rgba(255,255,255,.82)', border: '1px solid rgba(255,255,255,.95)', boxShadow: 'inset 0 1px 0 #FFFFFF,0 1px 2px rgba(17,17,17,.04),0 10px 30px rgba(126,101,214,.07)', borderRadius: '20px', padding: '20px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', flexWrap: 'wrap' }}>
        <h2 style={{ margin: 0, fontSize: '18px', fontWeight: 800 }}>{x.title}</h2>
        <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
          {x.fys.length > 1 ? (
            <select aria-label="Financial year" value={x.fy} onChange={e => x.onFy(+e.target.value)} style={{ height: '40px', border: '1px solid #E7E8EA', borderRadius: '12px', padding: '0 10px', fontSize: '14px', fontWeight: 700, background: '#FFFFFF' }}>
              {x.fys.map(f => <option key={f.value} value={f.value}>{f.label}</option>)}
            </select>) : null}
          <button type="button" onClick={x.exportCsv} disabled={x.empty} style={{ appearance: 'none', border: '1px solid #E7E8EA', background: '#FFFFFF', cursor: x.empty ? 'not-allowed' : 'pointer', opacity: x.empty ? 0.5 : 1, height: '40px', padding: '0 14px', borderRadius: '12px', fontSize: '14px', fontWeight: 800 }}>Export CSV for your CA</button>
        </div>
      </div>
      {x.empty ? <span style={{ fontSize: '14px', fontWeight: 600, color: '#5E5E66' }}>No products received in this financial year yet. Add a Received date on a Barter / PR deal to count it.</span> : (<>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(160px,1fr))', gap: '12px' }}>
          {stat('Kept products received', x.total)}
          {stat('Brands', x.brands)}
          {stat('Crossed ₹20,000', String(x.crossed.length))}
        </div>
        {x.crossed.length ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <span style={{ fontSize: '13px', fontWeight: 800, color: '#9A4A0C' }}>Over ₹20,000 this financial year (section 194R threshold):</span>
            {x.crossed.map(c => <span key={c.name} style={{ fontSize: '14px', fontWeight: 700 }}>{c.name} · {c.total}{c.outside ? ' · outside India' : ''}</span>)}
          </div>) : null}
      </>)}
      <span style={{ fontSize: '12px', fontWeight: 600, lineHeight: 1.45, color: '#5E5E66' }}>Kept products only, barter and PR gifts together, by the date received (April–March). Returned products count as ₹0. <span style={{ fontWeight: 800 }}>{CA}</span></span>
    </section>
  );
}
