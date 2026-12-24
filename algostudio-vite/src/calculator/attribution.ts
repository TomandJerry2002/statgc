import { supabase } from '../lib/supabase';

/*
 * Carries a calculator visit through sign-up, so a coach's referral (and the calculator session)
 * is linked to the account it led to.
 *
 *   1. The calculator's "Explore FlowGC" button opens /login?cs=<session>&ref=<code> on the app host.
 *   2. rememberSignupSource() (main.tsx, on every app boot) saves those two values on this device.
 *      Google sign-in leaves the site and returns to the same host, so they survive the round trip.
 *   3. claimSignupSource() (RequireSession, once signed in) sends them to calc_claim_signup, which
 *      records the attribution once per account and logs signup_completed only for a new account.
 */

const KEY = 'flowgc-signup-source';
const DAYS = 30;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const REF = /^[A-Za-z0-9_-]{2,40}$/;

export function rememberSignupSource() {
  try {
    const q = new URLSearchParams(location.search);
    const cs = q.get('cs') ?? '', ref = q.get('ref') ?? '';
    if (!UUID.test(cs) && !REF.test(ref)) return;
    localStorage.setItem(KEY, JSON.stringify({ cs: UUID.test(cs) ? cs : null, ref: REF.test(ref) ? ref : null, at: Date.now() }));
  } catch { /* private mode */ }
}

let claiming = false;

export async function claimSignupSource() {
  if (claiming) return;
  let saved: { cs: string | null; ref: string | null; at: number } | null = null;
  try { saved = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { /* ignore */ }
  if (!saved) return;
  if (Date.now() - saved.at > DAYS * 864e5) { localStorage.removeItem(KEY); return; }
  claiming = true;
  try {
    const { error } = await supabase().rpc('calc_claim_signup', { p_session: saved.cs, p_ref: saved.ref });
    // Kept for the next visit only if the call itself failed (offline, say). A refusal is final.
    if (!error || error.code) localStorage.removeItem(KEY);
    if (error) console.error(error);
  } catch (e) {
    console.error(e);
  } finally {
    claiming = false;
  }
}
