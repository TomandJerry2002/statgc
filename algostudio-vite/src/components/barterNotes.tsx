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
