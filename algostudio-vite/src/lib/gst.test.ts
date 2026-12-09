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
  it('an unregistered creator never charges GST, whatever the states (the 18% default rate must not leak in)', () => {
    for (const [c, b] of [['27', '27'], ['27', '06'], ['27', '96'], ['27', undefined], [undefined, undefined]] as const) {
      const mode = taxMode({ registered: false, creatorState: c, brandState: b });
      expect(mode).toBe('unregistered');
      const t = invoiceTotals({ sub: 50000, discPct: 10, deposit: 5000, mode });
      expect(t).toEqual({ discount: 5000, taxable: 45000, taxes: [], total: 45000, due: 40000 });
      expect(taxNote(mode)).toBe('Not registered under GST. No GST charged.');
    }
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

describe('GST rate setting and exports (Phase 4e)', () => {
  it('at the default 18% every mode is exactly as before', () => {
    for (const mode of ['intra', 'inter', 'export', 'unregistered'] as const)
      for (const sub of [50000, 9999.99, 1234.5, 0.07])
        expect(invoiceTotals({ sub, discPct: 7, deposit: 100, mode, rate: 18 })).toEqual(invoiceTotals({ sub, discPct: 7, deposit: 100, mode }));
    expect(invoiceTotals({ sub: 50000, mode: 'intra' }).taxes[0].label).toBe('CGST @ 9%');
  });
  it('another rate: half and half within a state, all IGST across states', () => {
    expect(invoiceTotals({ sub: 10000, mode: 'intra', rate: 5 }).taxes).toEqual([{ label: 'CGST @ 2.5%', amount: 250 }, { label: 'SGST @ 2.5%', amount: 250 }]);
    expect(invoiceTotals({ sub: 10000, mode: 'inter', rate: 40 }).taxes).toEqual([{ label: 'IGST @ 40%', amount: 4000 }]);
  });
  it('an export charges IGST only when asked (no LUT), at the creator\'s rate', () => {
    expect(invoiceTotals({ sub: 1000, mode: 'export' }).taxes).toEqual([]);
    expect(invoiceTotals({ sub: 1000, mode: 'export', exportIgst: true })).toMatchObject({ taxes: [{ label: 'IGST @ 18%', amount: 180 }], total: 1180 });
    // An unregistered creator never charges it, even if the flag were set.
    expect(invoiceTotals({ sub: 1000, mode: 'unregistered', exportIgst: true, rate: 18 }).taxes).toEqual([]);
  });
  it('export notes: LUT endorsement, IGST basis (payable in INR on a foreign invoice), or zero-rated as before', () => {
    expect(taxNote('export')).toBe('Export of services: zero-rated supply, no GST charged.');
    expect(taxNote('export', { lut: true, lutArn: 'AD2904260012345' })).toBe('Supply meant for export under LUT without payment of IGST (ARN AD2904260012345).');
    expect(taxNote('export', { lut: true })).toBe('Supply meant for export under LUT without payment of IGST.');
    expect(taxNote('export', { igst: true, currency: 'USD' })).toBe('Export of services with payment of IGST. IGST is payable in INR at the exchange rate on the invoice date.');
    expect(taxNote('export', { igst: true, currency: 'INR' })).toBe('Export of services with payment of IGST.');
    expect(taxNote('unregistered', { lut: true, igst: true })).toBe('Not registered under GST. No GST charged.');
    expect(taxNote('inter', { lut: true })).toBe('');
  });
});
