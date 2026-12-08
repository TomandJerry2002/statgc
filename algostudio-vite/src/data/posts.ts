import { supabase } from '@/lib/supabase';
import type { Tables, TablesInsert } from '@/lib/database.types';
import { fail } from './errors';

/** A planned reel or post (Deals → Calendar). Its state is derived, never stored. */
export type Post = Tables<'scheduled_posts'>;

/** What the app may send. user_id is set by the database (default auth.uid()). */
export type PostInput = Pick<TablesInsert<'scheduled_posts'>,
  'deal_id' | 'title' | 'platform' | 'format' | 'post_on' | 'post_at' | 'is_draft' | 'remind_minutes_before' | 'caption' | 'approval_due_on' | 'disclosure_required'>;

const pickPost = (x: Partial<PostInput>): Partial<PostInput> => {
  const keys = ['deal_id', 'title', 'platform', 'format', 'post_on', 'post_at', 'is_draft', 'remind_minutes_before', 'caption', 'approval_due_on', 'disclosure_required'] as const;
  const out: Record<string, unknown> = {};
  for (const k of keys) if (k in x) out[k] = x[k];
  return out as Partial<PostInput>;
};

export async function listPosts(): Promise<Post[]> {
  const { data, error } = await supabase().from('scheduled_posts').select('*').order('post_on').order('post_at', { nullsFirst: false });
  if (error) fail(error);
  return data;
}

/** True for "column doesn't exist yet": disclosure_required comes from migration 19. */
const missingColumn = (code: string) => ['PGRST204', '42703'].includes(code);
const withoutDisclosure = (row: Partial<PostInput>) => { const { disclosure_required: _d, ...rest } = row; return rest; };

/** Returns the new post's id. */
export async function createPost(input: PostInput): Promise<string> {
  const row = pickPost(input), insert = (r: Partial<PostInput>) => supabase().from('scheduled_posts').insert(r as PostInput).select('id').single();
  let { data, error } = await insert(row);
  if (error && 'disclosure_required' in row && missingColumn(error.code)) ({ data, error } = await insert(withoutDisclosure(row)));
  if (error) fail(error);
  return data!.id;
}

export async function updatePost(id: string, patch: Partial<PostInput>): Promise<void> {
  const row = pickPost(patch), update = (r: Partial<PostInput>) => supabase().from('scheduled_posts').update(r).eq('id', id);
  let { error } = await update(row);
  if (error && 'disclosure_required' in row && missingColumn(error.code)) ({ error } = await update(withoutDisclosure(row)));
  if (error) fail(error);
}

export async function deletePost(id: string): Promise<void> {
  const { error } = await supabase().from('scheduled_posts').delete().eq('id', id);
  if (error) fail(error);
}

/** Marks a post as posted now, with its link when the creator pastes one. */
export async function markPosted(id: string, url: string | null): Promise<void> {
  const { error } = await supabase().from('scheduled_posts')
    .update({ posted_at: new Date().toISOString(), post_url: url, is_draft: false }).eq('id', id);
  if (error) fail(error);
}
