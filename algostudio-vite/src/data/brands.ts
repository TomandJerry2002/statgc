import { supabase } from '@/lib/supabase';
import type { Tables, TablesInsert } from '@/lib/database.types';
import { fail } from './errors';

export type Brand = Tables<'brands'>;
/** What the app may send. user_id is set by the database (default auth.uid()). */
export type BrandInput = Pick<TablesInsert<'brands'>, 'name' | 'phone' | 'email' | 'instagram' | 'state' | 'country' | 'tax_form' | 'tax_form_signed_on'>;

/** Instagram handles are stored without the leading @ or profile URL. */
export const cleanInstagram = (v: string | null | undefined) =>
  (v ?? '').trim().replace(/^(https?:\/\/)?(www\.)?instagram\.com\//i, '').replace(/^@+/, '').replace(/\/+$/, '') || null;

const toRow = (input: Partial<BrandInput>) => {
  const row: Partial<BrandInput> = {};
  if ('name' in input) row.name = input.name;
  if ('phone' in input) row.phone = input.phone || null;
  if ('email' in input) row.email = input.email || null;
  if ('instagram' in input) row.instagram = cleanInstagram(input.instagram);
  // Billing state (GST code, migration 15) and country (migration 19): only sent when passed.
  if ('state' in input) row.state = input.state || null;
  if ('country' in input) row.country = (input.country || '').toUpperCase() || null;
  // W-9 / W-8BEN and the date it was signed (migration 21). A date without a form is dropped (the database refuses it).
  if ('tax_form' in input) row.tax_form = input.tax_form || null;
  if ('tax_form_signed_on' in input) row.tax_form_signed_on = input.tax_form_signed_on || null;
  if ('tax_form' in row && !row.tax_form) row.tax_form_signed_on = null;
  return row;
};
/** Inserts leave out an empty Instagram (the column default is null anyway). */
const toInsert = (input: BrandInput) => {
  const row = toRow(input);
  if (!row.instagram) delete row.instagram;
  if (!row.country) delete row.country;
  if (!row.state) delete row.state;
  if (!row.tax_form) { delete row.tax_form; delete row.tax_form_signed_on; }
  return row as BrandInput;
};

export async function listBrands(): Promise<Brand[]> {
  const { data, error } = await supabase().from('brands').select('*').order('name');
  if (error) fail(error);
  return data;
}

export async function createBrand(input: BrandInput): Promise<Brand> {
  const row = toInsert(input), insert = (r: BrandInput) => supabase().from('brands').insert(r).select('*').single();
  let { data, error } = await insert(row);
  // Before migration 19 there is no country column: add the brand without it.
  if (error && 'country' in row && ['PGRST204', '42703'].includes(error.code)) { const { country: _c, ...rest } = row; ({ data, error } = await insert(rest as BrandInput)); }
  if (error) fail(error);
  return data!;
}

/** Name and contact details. Only the keys present are written; empty strings clear a field. */
export async function updateBrand(id: string, patch: Partial<BrandInput>): Promise<void> {
  const row = toRow(patch), update = (r: Partial<BrandInput>) => supabase().from('brands').update(r).eq('id', id);
  let { error } = await update(row);
  // Before migration 19 there is no country column: save the rest.
  if (error && 'country' in row && ['PGRST204', '42703'].includes(error.code)) { const { country: _c, ...rest } = row; ({ error } = await update(rest)); }
  if (error) fail(error);
}

/** Fails with 23503 while the brand still has deals (see errors.ts). */
export async function deleteBrand(id: string): Promise<void> {
  const { error } = await supabase().from('brands').delete().eq('id', id);
  if (error) fail(error, 'brand.delete');
}
