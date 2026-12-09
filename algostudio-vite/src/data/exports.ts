import { supabase } from '@/lib/supabase';
import type { Tables } from '@/lib/database.types';
import { fail } from './errors';

/** GST Letters of Undertaking (migration 21): one row per financial year. */
export type LutRow = Tables<'gst_luts'>;
/** Export invoices sent without IGST while no LUT was on file (migration 21). Written by the invoice in Phase 4e. */
export type SkipRow = Tables<'igst_skips'>;

export async function listLuts(): Promise<LutRow[]> {
  const { data, error } = await supabase().from('gst_luts').select('*').order('fy_start', { ascending: false });
  if (error) fail(error);
  return data;
}

/** Adds or replaces the LUT for a financial year (the year is the key). */
export async function saveLut(x: { fy_start: number; arn?: string | null; filed_on?: string | null }): Promise<void> {
  const { error } = await supabase().from('gst_luts').upsert({ fy_start: x.fy_start, arn: x.arn?.trim() || null, filed_on: x.filed_on || null }, { onConflict: 'user_id,fy_start' });
  if (error) fail(error);
}

export async function deleteLut(fyStart: number): Promise<void> {
  const { error } = await supabase().from('gst_luts').delete().eq('fy_start', fyStart);
  if (error) fail(error);
}

export async function listSkips(): Promise<SkipRow[]> {
  const { data, error } = await supabase().from('igst_skips').select('*').order('issued_on');
  if (error) fail(error);
  return data;
}

/** Records an export invoice sent without IGST and without a LUT. Sending the same invoice again keeps the first record. */
export async function addSkip(x: { invoice_number: string; billed_to: string | null; issued_on: string; deal_id: string | null }): Promise<void> {
  const { error } = await supabase().from('igst_skips').upsert(x, { onConflict: 'user_id,invoice_number', ignoreDuplicates: true });
  if (error) fail(error);
}
