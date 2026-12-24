/*
 * Pricing assumptions for the UGC rate calculator.
 *
 * These are STARTING ASSUMPTIONS, not market data. They exist so the engine has something to run on
 * and should be calibrated against real creator quotes (calculator_results in Supabase keeps every
 * answer set with the config version it was priced on).
 *
 * To change prices without touching the calculator: insert a new row in
 * public.calculator_pricing_versions with a full config of this shape and mark it active.
 * The page loads it on start; if it is missing or fails validation, this default is used.
 *
 * Amounts are rupees. A "share" is a fraction of the creation fee (0.3 = 30%).
 * A "mult" multiplies a price. Nothing here is shown to users.
 */

export type ExperienceId = 'beginner' | 'intermediate' | 'established';
export type DeliverableId = 'video' | 'photo' | 'unboxing' | 'testimonial' | 'demo' | 'lifestyle' | 'raw' | 'hooks' | 'ownPost';
export type DurationId = '15' | '30' | '45' | '60' | 'custom';
export type WorkLevel = 'none' | 'included' | 'extra';
export type ProductionId = 'script' | 'concept' | 'filming' | 'editing';
export type ChannelId = 'organic' | 'paid' | 'website' | 'ecommerce' | 'email';
export type PeriodId = '30' | '60' | '90' | '6m' | '12m' | 'perpetual';
export type ExclusivityId = '30' | '60' | '90' | '6m';
export type RushId = '72' | '48' | '24';

export interface PricingConfig {
  version: string;
  /** Multiplier on all creation and production fees. */
  experience: Record<ExperienceId, number>;
  /** Small nudge inside a level from the optional paid-collaboration count. Kept narrow so it can't double-count experience. */
  collabNudge: { upTo: number; mult: number }[];
  /** Fee for one unit. Videos are priced at the 30 second reference length. */
  deliverables: Record<DeliverableId, { base: number; video?: boolean; flat?: boolean }>;
  /** Own-account posting is the only place follower count is used: base + per 1,000 followers, capped. */
  ownPost: { per1k: number; cap: number };
  duration: Record<Exclude<DurationId, 'custom'>, number>;
  /** Custom durations: seconds are clamped to this range and interpolated between the preset points. */
  customSeconds: { min: number; max: number };
  /** Each extra unit of the same deliverable costs this share of the first (batch filming is cheaper). */
  repeatUnit: number;
  /** Share of the creation fee added per production task, by how much of it the creator does. */
  production: Record<ProductionId, Record<WorkLevel, number>>;
  /** Share of the creation fee per usage channel, for the 30 day reference period. */
  channels: Record<ChannelId, number>;
  /** Multiplier on usage fees for longer periods. */
  periods: Record<PeriodId, number>;
  addOns: {
    whitelisting: number;  // share, scaled by period
    repurposing: number;   // share, not scaled
    rawRights: number;     // share, only charged when raw footage is delivered
  };
  exclusivity: Record<ExclusivityId, number>;
  revision: { included: number; perRound: number };  // perRound is a share of the creation fee
  rush: Record<RushId, number>;                       // share of creation + production
  variation: number;                                  // share of one video's fee
  /** Recommended fee × these. Expenses are passed through at cost and never scaled. */
  range: { min: number; premium: number };
  rounding: { step: number; bigStep: number; bigFrom: number };
}

export const DEFAULT_CONFIG: PricingConfig = {
  version: 'default-2026-12-v1',
  experience: { beginner: 0.65, intermediate: 1, established: 1.6 },
  collabNudge: [
    { upTo: 0, mult: 0.95 },
    { upTo: 4, mult: 1 },
    { upTo: 14, mult: 1.04 },
    { upTo: Infinity, mult: 1.08 },
  ],
  deliverables: {
    video: { base: 3500, video: true },
    unboxing: { base: 3200, video: true },
    testimonial: { base: 3000, video: true },
    demo: { base: 3800, video: true },
    lifestyle: { base: 3600, video: true },
    photo: { base: 600 },
    raw: { base: 1200, flat: true },
    hooks: { base: 600, flat: true },
    ownPost: { base: 1000, flat: true },
  },
  ownPost: { per1k: 100, cap: 50000 },
  duration: { '15': 0.8, '30': 1, '45': 1.2, '60': 1.4 },
  customSeconds: { min: 5, max: 180 },
  repeatUnit: 0.9,
  production: {
    script: { none: 0, included: 0.1, extra: 0.2 },
    concept: { none: 0, included: 0.08, extra: 0.18 },
    filming: { none: 0, included: 0.1, extra: 0.3 },
    editing: { none: 0, included: 0.12, extra: 0.3 },
  },
  channels: { organic: 0.1, paid: 0.4, website: 0.12, ecommerce: 0.15, email: 0.06 },
  periods: { '30': 1, '60': 1.3, '90': 1.6, '6m': 2.2, '12m': 3, perpetual: 4.5 },
  addOns: { whitelisting: 0.3, repurposing: 0.15, rawRights: 0.2 },
  exclusivity: { '30': 0.2, '60': 0.3, '90': 0.4, '6m': 0.6 },
  revision: { included: 1, perRound: 0.1 },
  rush: { '72': 0.15, '48': 0.25, '24': 0.5 },
  variation: 0.35,
  range: { min: 0.8, premium: 1.35 },
  rounding: { step: 100, bigStep: 500, bigFrom: 50000 },
};

const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v < 1e7;

/** Same keys as the default, every leaf a sane number. Anything else is rejected, so a bad row can't break the page. */
function sameShape(def: unknown, v: unknown, key = ''): boolean {
  if (typeof def === 'number') return isNum(v) || (key === 'upTo' && v === null);
  if (Array.isArray(def)) return Array.isArray(v) && v.length > 0 && v.every((x) => sameShape(def[0], x));
  if (def && typeof def === 'object') {
    if (!v || typeof v !== 'object') return false;
    return Object.keys(def).every((k) => k === 'version' || sameShape((def as any)[k], (v as any)[k], k));
  }
  return typeof v === typeof def;
}

/** Validates a config loaded from the database. JSON can't hold Infinity, so the last collab tier may be null. */
export function parseConfig(id: string, raw: unknown): PricingConfig | null {
  if (!sameShape(DEFAULT_CONFIG, raw)) return null;
  const c = raw as PricingConfig;
  return {
    ...c,
    version: id,
    collabNudge: c.collabNudge.map((t) => ({ upTo: t.upTo ?? Infinity, mult: t.mult })),
  };
}
