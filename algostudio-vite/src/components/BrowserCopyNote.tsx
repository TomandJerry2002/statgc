// "This browser has invoice details your account doesn't" (lib/invoiceFields.ts, migration 18).
// Shown on the desktop and mobile invoice until the creator picks Use them or Discard. Labels only:
// the values themselves aren't shown, so nothing sensitive is on screen.
import type { Leftover } from '@/lib/invoiceFields';

const list = (ls: Leftover[]) => {
  const names = ls.map(l => l.label);
  return names.length > 1 ? names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1] : names[0];
};

export default function BrowserCopyNote({ leftovers, onUse, onDiscard, bottom = 24 }: {
  leftovers: Leftover[] | null | undefined; onUse: () => void; onDiscard: () => void; bottom?: number;
}) {
  if (!leftovers || !leftovers.length) return null;
  return (
    <div role="region" aria-label="Details only in this browser" style={{ position: 'fixed', left: '50%', bottom: bottom + 'px', transform: 'translateX(-50%)', zIndex: 50, width: 'min(520px, calc(100vw - 32px))', display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap', padding: '14px 14px 14px 18px', borderRadius: '16px', background: '#FFFFFF', border: '1px solid #E4E2EC', boxShadow: '0 12px 32px rgba(38,26,92,.18)', fontFamily: "'Satoshi',ui-sans-serif,system-ui,sans-serif", color: '#111111' }}>
      <span style={{ flex: '1', minWidth: '200px', display: 'flex', flexDirection: 'column', gap: '2px' }}>
        <b style={{ fontSize: '15px', fontWeight: 800 }}>This browser has details your account doesn't</b>
        <span style={{ fontSize: '13px', fontWeight: 600, color: '#5E5E66', lineHeight: 1.45 }}>
          {list(leftovers)}. They may have been cleared on another device. Use them to save them to your account, or discard this browser's copy.
        </span>
      </span>
      <button type="button" onClick={onDiscard} style={{ appearance: 'none', cursor: 'pointer', height: '40px', padding: '0 14px', borderRadius: '12px', border: '1px solid #E4E2EC', background: '#FFFFFF', fontSize: '14px', fontWeight: 800, color: '#111111' }}>Discard</button>
      <button type="button" onClick={onUse} style={{ appearance: 'none', border: 0, cursor: 'pointer', height: '40px', padding: '0 16px', borderRadius: '12px', background: '#6D55C9', color: '#FFFFFF', fontSize: '14px', fontWeight: 800 }}>Use them</button>
    </div>
  );
}
