import { cleanUrl, toNumber, type Answers } from './answers';
import { DEFAULT_CONFIG, parseConfig, type PricingConfig } from './pricing/config';
import type { Result } from './pricing/engine';
import { appUrl } from '../lib/hosts';

/*
 * Anonymous usage tracking for the calculator, plus coach referral attribution.
 *
 * Two sinks, both fire-and-forget (a failure never affects the calculator):
 *   1. window.dataLayer, for the Google tag already on flowgc.co (index.html)
 *   2. Supabase RPCs (calc_track, calc_save_result), which validate every field server-side.
 *      Called with plain fetch and the public anon key, so the page doesn't load supabase-js.
 *
 * Nothing personal is sent: no name, no portfolio link, no expense descriptions.
 * The session id is random and lives only in this browser tab.
 */

const SB_URL = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.replace(/\/$/, '');
const SB_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

const SESSION_KEY = 'flowgc-calc-session';
const REF_KEY = 'flowgc-calc-ref';
const REF_DAYS = 90;
export const REF_RE = /^[A-Za-z0-9_-]{2,40}$/;

export type CalcEvent =
  | 'page_viewed' | 'calculator_started' | 'step_completed' | 'calculator_completed' | 'results_viewed'
  | 'rate_card_downloaded' | 'quote_copied' | 'cta_clicked' | 'referral_recorded';

const store = (s: () => Storage) => ({
  get: (k: string) => { try { return s().getItem(k); } catch { return null; } },
  set: (k: string, v: string) => { try { s().setItem(k, v); } catch { /* private mode */ } },
  del: (k: string) => { try { s().removeItem(k); } catch { /* private mode */ } },
});
const tab = store(() => sessionStorage);
const device = store(() => localStorage);

// randomUUID needs a secure context; older in-app browsers get the same v4 format by hand.
function uuid() {
  if (crypto.randomUUID) return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 15) | 64;
  b[8] = (b[8] & 63) | 128;
  const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

export function sessionId(): string {
  let id = tab.get(SESSION_KEY);
  if (!id) { id = uuid(); tab.set(SESSION_KEY, id); }
  return id;
}

/** "Calculate again" starts a new session, so each run is counted once. */
export function newSession() { tab.del(SESSION_KEY); sent.clear(); }

/**
 * The coach code from ?ref=…, remembered on this device for 90 days so a creator who comes back
 * later is still attributed. A new valid ?ref replaces the old one (last click wins).
 */
export function readRef(): string {
  const fromUrl = new URLSearchParams(location.search).get('ref')?.trim() ?? '';
  if (REF_RE.test(fromUrl)) {
    device.set(REF_KEY, JSON.stringify({ code: fromUrl, at: Date.now() }));
    return fromUrl;
  }
  try {
    const saved = JSON.parse(device.get(REF_KEY) || 'null');
    if (saved && REF_RE.test(saved.code) && Date.now() - saved.at < REF_DAYS * 864e5) return saved.code;
  } catch { /* ignore */ }
  return '';
}

function rpc(name: string, body: unknown) {
  if (!SB_URL || !SB_KEY) return;
  fetch(`${SB_URL}/rest/v1/rpc/${name}`, {
    method: 'POST',
    keepalive: true, // still sent when the next click leaves the page (the Flow GC button)
    headers: { apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  }).catch(() => { /* tracking never breaks the page */ });
}

// Events that should only count once per session
const ONCE: CalcEvent[] = ['page_viewed', 'calculator_started', 'referral_recorded'];
const sent = new Set<string>();

export function track(event: CalcEvent, extra: { step?: number; props?: Record<string, string | number | boolean> } = {}) {
  const key = event + (extra.step ?? '');
  if (ONCE.includes(event) || event === 'step_completed') {
    if (sent.has(key)) return;
    sent.add(key);
  }
  const ref = readRef();
  try {
    const w = window as unknown as { dataLayer?: unknown[] };
    w.dataLayer?.push({ event: `calculator_${event}`, calculator_step: extra.step, calculator_ref: ref || undefined, ...extra.props });
  } catch { /* ignore */ }
  rpc('calc_track', {
    p_session: sessionId(),
    p_event: event,
    p_ref: ref || null,
    p_step: extra.step ?? null,
    p_props: extra.props ?? {},
  });
}

/** What gets stored for calibration: the choices, never who made them. */
export function anonymise(a: Answers) {
  return {
    exp: a.exp, niche: a.niche, collabs: a.collabs.trim() ? toNumber(a.collabs) : null,
    city: a.city.trim().slice(0, 60) || null, followers: a.followers ? toNumber(a.followers) : null,
    has_portfolio: !!cleanUrl(a.portfolio),
    items: a.items, production: a.production,
    props: toNumber(a.props), travel: a.travel, travel_amt: toNumber(a.travelAmt),
    channels: a.channels, period: a.period, whitelisting: a.whitelisting, repurposing: a.repurposing, raw_rights: a.rawRights, excl: a.excl,
    revisions: a.revisions, rush: a.rush, hooks: a.hooks, raw: a.raw, variations: a.variations,
    expenses: a.expenses.map((e) => toNumber(e.amount)).filter(Boolean),
  };
}

export function saveResult(a: Answers, r: Result) {
  rpc('calc_save_result', {
    p_session: sessionId(),
    p_version: r.version,
    p_answers: anonymise(a),
    p_min: r.min, p_recommended: r.recommended, p_premium: r.premium,
    p_breakdown: Object.fromEntries(r.parts.map((p) => [p.id, p.amount])),
    p_floor: r.floor || null,
  });
}

/** The active pricing version from Supabase, or the bundled default if there is none or it fails checks. */
export async function loadConfig(): Promise<PricingConfig> {
  if (!SB_URL || !SB_KEY) return DEFAULT_CONFIG;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 3000);
  try {
    const res = await fetch(`${SB_URL}/rest/v1/calculator_pricing_versions?select=id,config&active=is.true&limit=1`, {
      headers: { apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}` }, signal: ctrl.signal,
    });
    if (!res.ok) return DEFAULT_CONFIG;
    const [row] = (await res.json()) as { id: string; config: unknown }[];
    return (row && parseConfig(row.id, row.config)) || DEFAULT_CONFIG;
  } catch {
    return DEFAULT_CONFIG;
  } finally {
    clearTimeout(timer);
  }
}

/** The Flow GC sign-up page (Google sign-in) on the app host, carrying the referral and this session. */
export function signupUrl() {
  const q = new URLSearchParams({ cs: sessionId() });
  const ref = readRef();
  if (ref) q.set('ref', ref);
  return appUrl('/login') + '?' + q;
}
