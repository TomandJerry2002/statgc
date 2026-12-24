import { hasRaw, toNumber, type Answers } from '../answers';
import { CHANNELS, DELIVERABLES, DURATIONS, EXCLUSIVITY, EXPERIENCE, PERIODS, PRODUCTION, RUSH, label } from '../options';
import type { DurationId, PricingConfig } from './config';

/*
 * The pricing engine. Pure: the same answers and config always give the same result, and nothing
 * here touches the page. Fees are built in five parts that never overlap:
 *
 *   creation     the deliverables themselves (core content, raw footage, hooks, own-account posts)
 *   production   scripting, concept, filming and editing, as a share of the core content
 *   usage        where and how long the brand may use it, plus whitelisting, repurposing,
 *                raw footage rights and exclusivity, all as shares of the core content
 *   services     extra revisions, rush, variations, and hooks or raw footage added in Extras
 *                (only when they were not already chosen as deliverables)
 *   expenses     props, travel and custom costs, passed through at cost and never scaled
 *
 * Follower count only affects the "post it on my own account" deliverable.
 */

export type PartId = 'creation' | 'production' | 'usage' | 'services' | 'expenses';

export interface Part { id: PartId; label: string; amount: number; notes: string[] }

export interface Line { label: string; detail: string }

export interface Result {
  version: string;
  min: number;
  recommended: number;
  premium: number;
  /** The creator's own minimum, when it replaced the suggested one. */
  floor: number;
  floorAboveRecommended: boolean;
  parts: Part[];
  deliverables: Line[];
  usage: { channels: string; period: string; addOns: string[] };
  services: string[];
  reasons: string[];
}

const PART_LABELS: Record<PartId, string> = {
  creation: 'Content creation', production: 'Production', usage: 'Usage rights', services: 'Additional services', expenses: 'Expenses',
};

const join = (a: string[]) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}`);
const plural = (n: number, one: string, many = one + 's') => `${n} ${n === 1 ? one : many}`;

export function roundTo(n: number, c: PricingConfig) {
  const step = n >= c.rounding.bigFrom ? c.rounding.bigStep : c.rounding.step;
  return Math.round(n / step) * step;
}

/** Duration multiplier. Custom lengths are interpolated between the preset points, flat beyond the ends. */
export function durationMult(dur: DurationId, seconds: number, c: PricingConfig) {
  if (dur !== 'custom') return c.duration[dur];
  const pts = (['15', '30', '45', '60'] as const).map((k) => [Number(k), c.duration[k]] as const);
  const s = Math.min(c.customSeconds.max, Math.max(c.customSeconds.min, seconds));
  if (s <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
    if (s <= x1) return y0 + ((s - x0) * (y1 - y0)) / (x1 - x0);
  }
  // Past 60 seconds keep the last slope going, so a 90 second video costs more than a 60 second one.
  const [xa, ya] = pts[2], [xb, yb] = pts[3];
  return yb + ((s - xb) * (yb - ya)) / (xb - xa);
}

export function creatorMult(a: Answers, c: PricingConfig) {
  const exp = a.exp ? c.experience[a.exp] : c.experience.intermediate;
  if (!a.collabs.trim()) return exp;
  const n = toNumber(a.collabs);
  return exp * (c.collabNudge.find((t) => n <= t.upTo)?.mult ?? 1);
}

export function calculate(a: Answers, c: PricingConfig, floorInput = 0): Result {
  const who = creatorMult(a, c);
  const rawDelivered = hasRaw(a);

  // Content creation
  let core = 0, flat = 0, oneVideo = 0;
  const deliverables: Line[] = [];
  for (const d of DELIVERABLES) {
    const it = a.items[d.id];
    if (!it || it.qty < 1) continue;
    const p = c.deliverables[d.id];
    const qty = it.qty;
    const units = 1 + (qty - 1) * c.repeatUnit;
    let detail = '';
    if (d.id === 'ownPost') {
      const audience = Math.min(c.ownPost.cap, (toNumber(a.followers) / 1000) * c.ownPost.per1k);
      flat += (p.base + audience) * qty;
    } else if (p.flat) {
      flat += p.base * qty * who;
    } else {
      const secs = toNumber(it.seconds);
      const m = p.video ? durationMult(it.dur, secs, c) : 1;
      const unit = p.base * m * who;
      core += unit * units;
      if (p.video) {
        oneVideo = Math.max(oneVideo, unit);
        detail = it.dur === 'custom' ? `${Math.min(c.customSeconds.max, Math.max(c.customSeconds.min, secs))} sec` : label(DURATIONS, it.dur);
        if (qty > 1) detail += ' each';
      }
    }
    deliverables.push({ label: plural(qty, d.one, d.many), detail });
  }

  // Production, on the core content only
  const prodShare = PRODUCTION.reduce((s, p) => s + c.production[p.id][a.production[p.id]], 0);
  const production = core * prodShare;
  const prodNotes = PRODUCTION.filter((p) => a.production[p.id] !== 'none')
    .map((p) => (a.production[p.id] === 'extra' ? `${p.label.toLowerCase()} (extra work)` : p.label.toLowerCase()));

  // Usage rights
  const period = a.period ? c.periods[a.period] : 1;
  const periodLabel = a.period ? label(PERIODS, a.period) : '';
  const chosen = CHANNELS.filter((ch) => a.channels.includes(ch.id));
  let usage = core * chosen.reduce((s, ch) => s + c.channels[ch.id], 0) * period;
  const addOns: string[] = [];
  if (a.whitelisting) { usage += core * c.addOns.whitelisting * period; addOns.push('whitelisting'); }
  if (a.repurposing) { usage += core * c.addOns.repurposing; addOns.push('editing and repurposing rights'); }
  if (a.rawRights && rawDelivered) { usage += core * c.addOns.rawRights; addOns.push('raw footage rights'); }
  if (a.excl) { usage += core * c.exclusivity[a.excl]; addOns.push(`${label(EXCLUSIVITY, a.excl)} category exclusivity`); }
  const channelText = join(chosen.map((ch) => ch.short));

  // Additional services. Hooks and raw footage chosen as deliverables are not charged again.
  let services = 0;
  const serviceNotes: string[] = [];
  if (a.revisions > 0) { services += a.revisions * c.revision.perRound * core; serviceNotes.push(plural(a.revisions, 'extra revision round')); }
  if (a.rush) { services += (core + production) * c.rush[a.rush]; serviceNotes.push(`rush delivery ${label(RUSH, a.rush).toLowerCase()}`); }
  if (a.hooks > 0 && !a.items.hooks) { services += a.hooks * c.deliverables.hooks.base * who; serviceNotes.push(plural(a.hooks, 'extra hook')); }
  if (a.raw > 0 && !a.items.raw) { services += a.raw * c.deliverables.raw.base * who; serviceNotes.push(`raw footage from ${plural(a.raw, 'video')}`); }
  if (a.variations > 0 && oneVideo > 0) { services += a.variations * c.variation * oneVideo; serviceNotes.push(plural(a.variations, 'video variation')); }

  // Expenses, at cost
  const expenseNotes: string[] = [];
  let expenses = 0;
  const addCost = (amount: number, note: string) => { if (amount > 0) { expenses += amount; expenseNotes.push(note); } };
  addCost(toNumber(a.props), 'props and setup');
  addCost(a.travel === 'none' ? 0 : toNumber(a.travelAmt), a.travel === 'local' ? 'local travel' : 'travel to another city');
  for (const e of a.expenses) addCost(toNumber(e.amount), e.label.trim().toLowerCase() || 'other costs');

  const amounts: Record<PartId, number> = {
    creation: roundTo(core + flat, c),
    production: roundTo(production, c),
    usage: roundTo(usage, c),
    services: roundTo(services, c),
    expenses,
  };
  const notes: Record<PartId, string[]> = {
    creation: deliverables.map((d) => d.label + (d.detail ? ` (${d.detail})` : '')),
    production: prodNotes,
    usage: chosen.length ? [`${channelText}${periodLabel ? `, ${periodLabel.toLowerCase()}` : ''}`, ...addOns] : [],
    services: serviceNotes,
    expenses: expenseNotes,
  };
  const parts = (Object.keys(PART_LABELS) as PartId[]).map((id) => ({ id, label: PART_LABELS[id], amount: amounts[id], notes: notes[id] }));

  const fees = amounts.creation + amounts.production + amounts.usage + amounts.services;
  let recommended = fees + expenses;
  let min = roundTo(fees * c.range.min, c) + expenses;
  let premium = roundTo(fees * c.range.premium, c) + expenses;

  // The creator's own minimum always wins. If it is above the suggestion, the other rates move up with it.
  const floor = Math.max(0, Math.round(floorInput));
  const floorAboveRecommended = floor > recommended;
  if (floor > 0) {
    min = floor;
    if (floorAboveRecommended) {
      recommended = floor;
      premium = Math.max(premium, roundTo(floor * c.range.premium, c));
    }
  }

  return {
    version: c.version,
    min, recommended, premium,
    floor: floor > 0 ? floor : 0,
    floorAboveRecommended,
    parts,
    deliverables,
    usage: { channels: channelText, period: periodLabel, addOns },
    services: serviceNotes,
    reasons: explain(a, amounts, fees, chosen.map((ch) => ch.id), periodLabel, prodNotes),
  };
}

/** A few plain sentences on what drives the recommended rate. No formulas or percentages. */
function explain(a: Answers, amt: Record<PartId, number>, fees: number, channels: string[], period: string, prod: string[]): string[] {
  const out: string[] = [];
  const phrase = EXPERIENCE.find((e) => e.id === a.exp)?.phrase ?? 'an intermediate creator';
  out.push(`It starts from the content you’re making, priced for ${phrase}. Your follower count doesn’t change this part.`);
  if (amt.production > 0 && prod.length) out.push(`Production adds the work behind the content: ${join(prod)}.`);
  if (amt.usage > 0) {
    const big = fees > 0 && amt.usage / fees >= 0.3;
    const paid = channels.includes('paid');
    const long = ['6 months', '12 months', 'Perpetual'].includes(period);
    if (paid && long) out.push('Usage rights are a big part of this quote: paid ads over a long period earn the brand money from your work, so they cost more.');
    else if (paid) out.push('Paid ads use your content to sell, so usage rights add more than organic posting would.');
    else if (big || long) out.push(`A longer usage period (${period.toLowerCase()}) means the brand gets more value from the same content.`);
    else out.push('Usage rights cover where and how long the brand can use your content.');
    if (a.excl) out.push('Exclusivity is included because it stops you working with competing brands for that time.');
  }
  if (amt.services > 0) out.push('Extras such as revisions or rush delivery are priced on top, so the base work isn’t discounted to fit them in.');
  if (amt.expenses > 0) out.push('Expenses are passed on at cost and stay the same in all three rates.');
  return out;
}
