// Invoice numbers: which database function is called, and when a failure may fall back to local numbering.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const rpc = vi.fn();
vi.mock('@/lib/supabase', () => ({ supabase: () => ({ rpc }) }));

import { claimInvoiceNumber, peekInvoiceNumber } from '@/data/billing';
import { DataError } from '@/data/errors';
import { setShownRegion } from '@/lib/region';

beforeEach(() => { rpc.mockReset(); vi.spyOn(console, 'error').mockImplementation(() => {}); });
afterEach(() => setShownRegion('IN'));

describe('invoice numbers', () => {
  it("India calls the financial-year functions, as before", async () => {
    rpc.mockResolvedValue({ data: 'INV/26-27/001', error: null });
    expect(await claimInvoiceNumber('2026-12-08')).toBe('INV/26-27/001');
    expect(rpc).toHaveBeenCalledWith('claim_invoice_number', { p_issue_on: '2026-12-08' });
    await peekInvoiceNumber('2026-12-08');
    expect(rpc).toHaveBeenLastCalledWith('peek_invoice_number', { p_issue_on: '2026-12-08' });
  });

  it('US creators call the calendar-year functions', async () => {
    setShownRegion('US');
    rpc.mockResolvedValue({ data: 'INV-2026-001', error: null });
    expect(await claimInvoiceNumber('2026-12-08')).toBe('INV-2026-001');
    expect(rpc).toHaveBeenCalledWith('claim_invoice_number_cy', { p_issue_on: '2026-12-08' });
  });

  it('US: a missing _cy function (migration 20 not live) falls back to local numbering (null)', async () => {
    setShownRegion('US');
    for (const code of ['PGRST202', '42883']) {
      rpc.mockResolvedValue({ data: null, error: { code, message: 'function not found' } });
      expect(await claimInvoiceNumber('2026-12-08')).toBeNull();
      expect(await peekInvoiceNumber('2026-12-08')).toBeNull();
    }
  });

  it('US: any other error stops the invoice instead of handing out a local number', async () => {
    setShownRegion('US');
    for (const code of ['42501', '08006', 'PGRST301', '42703', 'PGRST204', '']) {
      rpc.mockResolvedValue({ data: null, error: { code, message: 'failed' } });
      await expect(claimInvoiceNumber('2026-12-08')).rejects.toBeInstanceOf(DataError);
    }
  });

  it('a network failure (the call itself throws) is never turned into a local number', async () => {
    setShownRegion('US');
    rpc.mockRejectedValue(new TypeError('Failed to fetch'));
    await expect(claimInvoiceNumber('2026-12-08')).rejects.toThrow();
    setShownRegion('IN');
    await expect(claimInvoiceNumber('2026-12-08')).rejects.toThrow();
  });
});
