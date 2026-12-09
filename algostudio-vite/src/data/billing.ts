import type { PostgrestError } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';
import type { Tables, TablesUpdate } from '@/lib/database.types';
import { fail } from './errors';
import { shownRegion } from '@/lib/region';

/** US creators number invoices by calendar year (PREFIX-2026-001, migration 20); India keeps PREFIX/26-27/001. */
const numberFn = (name: 'peek_invoice_number' | 'claim_invoice_number') => (shownRegion() === 'US' ? `${name}_cy` : name) as 'peek_invoice_number';

/**
 * Invoice details kept on the account (migration 15): the creator's GST, PAN,
 * address and payout details, each brand's billing details, and invoice numbers.
 *
 * Until migration 15 is live these reads return null (the columns or functions
 * don't exist yet) and the invoice keeps using what's saved in the browser.
 */

const BILLING = ['pan', 'gstin', 'gst_registered', 'address', 'state', 'invoice_prefix', 'sac_code', 'signature_png',
  'payout_account_name', 'payout_bank_name', 'payout_account_number', 'payout_ifsc', 'payout_swift', 'payout_upi'] as const;
export type Billing = Pick<Tables<'profiles'>, typeof BILLING[number]>;
export type BillingPatch = Partial<Billing>;

const BRAND = ['legal_name', 'gstin', 'billing_address', 'state'] as const;
export type BrandBilling = Pick<Tables<'brands'>, typeof BRAND[number]>;

// Missing column (42703 / PGRST204) or function (42883 / PGRST202): migration 15 isn't live.
const notLive = (e: PostgrestError) => ['42703', 'PGRST204', '42883', 'PGRST202'].includes(e.code);
// Missing function only (42883 / PGRST202). US numbering falls back to local numbers just for this: any other
// error (network, permission…) must stop the invoice, or two devices could hand out the same number.
const missingFunction = (e: PostgrestError) => ['42883', 'PGRST202'].includes(e.code);
/** When a failed number call may fall back to local numbering: India as before (migration 15 not live); US only if migration 20 isn't. */
const fallsBack = (e: PostgrestError) => (shownRegion() === 'US' ? missingFunction(e) : notLive(e));

/**
 * What the invoice reads: the details plus billing_saved_at (migration 18), which says whether the
 * account has ever saved them. Null = never saved: browser copies may fill empty fields.
 */
export type LoadedBilling = Billing & { billing_saved_at: string | null };

/** The signed-in creator's invoice details, or null before migration 15. */
export async function getBilling(): Promise<LoadedBilling | null> {
  const { data, error } = await supabase().from('profiles').select(BILLING.join(', ') + ', billing_saved_at').maybeSingle();
  if (!error) return data as unknown as LoadedBilling | null;
  if (!notLive(error)) fail(error);
  // Before migration 18 the column is missing: read without it, as "never saved" (the old behaviour).
  const old = await supabase().from('profiles').select(BILLING.join(', ')).maybeSingle();
  if (old.error) { if (notLive(old.error)) return null; fail(old.error); }
  return old.data ? { ...(old.data as unknown as Billing), billing_saved_at: null } : null;
}

/** Only the keys present are written. `id` is the profile row; RLS still checks it. */
export async function saveBilling(id: string, patch: BillingPatch): Promise<void> {
  const { error } = await supabase().from('profiles').update(patch as TablesUpdate<'profiles'>).eq('id', id);
  if (error) fail(error);
}

/** The brand's billing details plus its country (migration 19; null before it is live). */
export async function getBrandBilling(id: string): Promise<(BrandBilling & { country: string | null }) | null> {
  const { data, error } = await supabase().from('brands').select(BRAND.join(', ') + ', country').eq('id', id).maybeSingle();
  if (!error) return data as unknown as (BrandBilling & { country: string | null }) | null;
  if (!notLive(error)) fail(error);
  const old = await supabase().from('brands').select(BRAND.join(', ')).eq('id', id).maybeSingle();
  if (old.error) { if (notLive(old.error)) return null; fail(old.error); }
  return old.data ? { ...(old.data as unknown as BrandBilling), country: null } : null;
}

export async function saveBrandBilling(id: string, patch: Partial<BrandBilling> & { country?: string | null }): Promise<void> {
  let { error } = await supabase().from('brands').update(patch).eq('id', id);
  // Before migration 19 there is no country column: save the rest.
  if (error && 'country' in patch && notLive(error)) { const { country: _c, ...rest } = patch; ({ error } = await supabase().from('brands').update(rest).eq('id', id)); }
  if (error) fail(error);
}

/** The number the next invoice will get, without taking it. Null before migration 15. */
export async function peekInvoiceNumber(issueOn: string): Promise<string | null> {
  const { data, error } = await supabase().rpc(numberFn('peek_invoice_number'), { p_issue_on: issueOn });
  if (error) { if (fallsBack(error)) return null; fail(error); }
  return data;
}

/** Takes the next number for good (never handed out again). Null before migration 15. */
export async function claimInvoiceNumber(issueOn: string): Promise<string | null> {
  const { data, error } = await supabase().rpc(numberFn('claim_invoice_number') as 'claim_invoice_number', { p_issue_on: issueOn });
  if (error) { if (fallsBack(error)) return null; fail(error); }
  return data;
}
