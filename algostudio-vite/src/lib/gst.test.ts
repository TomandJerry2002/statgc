// Baseline for the India invoice: these must not change when US support is added.
import { describe, expect, it } from 'vitest';
import { amountInWords, invoiceTotals, taxMode, taxNote } from '@/lib/gst';

describe('taxMode', () => {
  it('picks GST by registration and states', () => {
    expect(taxMode({ registered: false, creatorState: '27', brandState: '27' })).toBe('unregistered');
    expect(taxMode({ registered: true, creatorState: '27', brandState: '96' })).toBe('export');
    expect(taxMode({ registered: true, creatorState: '27', brandState: '27' })).toBe('intra');
    expect(taxMode({ registered: true, creatorState: '27', brandState: '06' })).toBe('inter');
    expect(taxMode({ registered: true, creatorState: '27' })).toBe('unknown');
  });
});

describe('invoiceTotals', () => {
  it('splits 18% into CGST + SGST within a state', () => {
    const t = invoiceTotals({ sub: 50000, mode: 'intra' });
    expect(t.taxes).toEqual([{ label: 'CGST @ 9%', amount: 4500 }, { label: 'SGST @ 9%', amount: 4500 }]);
    expect(t.total).toBe(59000);
  });
  it('charges IGST across states, after discount and before deposit', () => {
    const t = invoiceTotals({ sub: 10000, discPct: 10, deposit: 2000, mode: 'inter' });
    expect(t).toEqual({ discount: 1000, taxable: 9000, taxes: [{ label: 'IGST @ 18%', amount: 1620 }], total: 10620, due: 8620 });
  });
  it('adds no tax when unregistered or exporting', () => {
    expect(invoiceTotals({ sub: 1200, mode: 'export' }).total).toBe(1200);
    expect(taxNote('unregistered')).toBe('Not registered under GST. No GST charged.');
  });
});

describe('amountInWords', () => {
  it('uses lakh and crore for INR', () => {
    expect(amountInWords(118000, 'INR')).toBe('Indian Rupees One Lakh Eighteen Thousand Only');
    expect(amountInWords(12500000.5, 'INR')).toBe('Indian Rupees One Crore Twenty Five Lakh and Fifty Paise Only');
  });
  it('uses million for USD', () => {
    expect(amountInWords(1250000, 'USD')).toBe('US Dollars One Million Two Hundred Fifty Thousand Only');
  });
});
