// "Where are you based?": asked once, only of accounts created after migration 17
// (profiles.region_confirmed = false). Pre-selected from the browser; the creator confirms.
import { useEffect, useRef, useState } from 'react';
import { REGION_CHOICES, REGIONS, type Region } from '@/lib/region';

const PRIMARY = 'linear-gradient(180deg,#937DDC 0%,#7E65D6 52%,#755CD0 100%)';
const SUB: Record<Region, string> = {
  IN: 'Rupees, GST invoices, UPI and bank transfer',
  US: 'Dollars, US invoices and dates (MM/DD/YYYY)',
};

export default function RegionAsk({ guess, onPick }: { guess: Region; onPick: (r: Region) => void }) {
  const [pick, setPick] = useState<Region>(guess);
  const first = useRef<HTMLButtonElement>(null);
  useEffect(() => { first.current?.focus(); }, []);
  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 1000, display: 'grid', placeItems: 'center', padding: '16px', background: 'rgba(21,18,43,.42)', fontFamily: "'Satoshi',ui-sans-serif,system-ui,sans-serif" }}>
      <div role="dialog" aria-modal="true" aria-labelledby="region-ask-h" style={{ width: '100%', maxWidth: '420px', background: '#FFFFFF', borderRadius: '20px', padding: '24px', display: 'flex', flexDirection: 'column', gap: '16px', boxShadow: '0 24px 60px rgba(21,18,43,.25)', color: '#111111' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <h2 id="region-ask-h" style={{ margin: 0, fontSize: '20px', fontWeight: 800 }}>Where are you based?</h2>
          <p style={{ margin: 0, fontSize: '14px', fontWeight: 500, lineHeight: 1.5, color: '#5E5E66' }}>This sets your currency, date format and invoice details. You can change it later in Settings.</p>
        </div>
        <div role="radiogroup" aria-labelledby="region-ask-h" style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {REGION_CHOICES.map(([r, label], i) => {
            const on = pick === r;
            return (
              <button key={r} ref={i === 0 ? first : undefined} type="button" role="radio" aria-checked={on} onClick={() => setPick(r)}
                style={{ appearance: 'none', cursor: 'pointer', textAlign: 'left', padding: '12px 14px', borderRadius: '14px', border: `2px solid ${on ? '#7E65D6' : '#E7E8EA'}`, background: on ? '#F6F4FF' : '#FFFFFF', display: 'flex', flexDirection: 'column', gap: '2px', color: '#111111' }}>
                <span style={{ fontSize: '15px', fontWeight: 800 }}>{label} <span style={{ color: '#5E5E66', fontWeight: 700 }}>· {REGIONS[r].currency}</span></span>
                <span style={{ fontSize: '13px', fontWeight: 600, color: '#5E5E66' }}>{SUB[r]}</span>
              </button>
            );
          })}
        </div>
        <button type="button" onClick={() => onPick(pick)}
          style={{ appearance: 'none', border: 0, cursor: 'pointer', height: '44px', borderRadius: '12px', background: PRIMARY, color: '#FFFFFF', fontSize: '15px', fontWeight: 800 }}>
          Continue
        </button>
      </div>
    </div>
  );
}
