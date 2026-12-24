import type {
  ChannelId, DeliverableId, DurationId, ExclusivityId, ExperienceId, PeriodId, ProductionId, RushId, WorkLevel,
} from './pricing/config';

export interface Item { qty: number; dur: DurationId; seconds: string }
export interface Expense { label: string; amount: string }

/** Everything the creator answers. Numbers typed into fields stay strings (digits only) until priced. */
export interface Answers {
  name: string;
  exp: ExperienceId | '';
  niche: string;
  collabs: string;
  portfolio: string;
  city: string;
  followers: string;
  items: Partial<Record<DeliverableId, Item>>;
  production: Record<ProductionId, WorkLevel>;
  props: string;
  travel: 'none' | 'local' | 'outstation';
  travelAmt: string;
  channels: ChannelId[];
  period: PeriodId | '';
  whitelisting: boolean;
  repurposing: boolean;
  rawRights: boolean;
  excl: ExclusivityId | '';
  revisions: number;
  rush: RushId | '';
  hooks: number;
  raw: number;
  variations: number;
  expenses: Expense[];
  /** The creator's own minimum for this project, set on the results page. */
  floor: string;
}

export const EMPTY_ANSWERS: Answers = {
  name: '',
  exp: '', niche: '', collabs: '', portfolio: '', city: '', followers: '',
  items: {},
  production: { script: 'included', concept: 'included', filming: 'included', editing: 'included' },
  props: '', travel: 'none', travelAmt: '',
  channels: [], period: '', whitelisting: false, repurposing: false, rawRights: false, excl: '',
  revisions: 0, rush: '', hooks: 0, raw: 0, variations: 0,
  expenses: [],
  floor: '',
};

export const digits = (v: unknown, max = 8) => String(v ?? '').replace(/\D/g, '').slice(0, max);
export const toNumber = (v: unknown) => Number(digits(v)) || 0;

/** A usable http(s) link, or empty. Anything else is treated as not given. */
export function cleanUrl(v: string): string {
  const s = v.trim();
  if (!s) return '';
  try {
    const u = new URL(/^https?:\/\//i.test(s) ? s : 'https://' + s);
    return /^https?:$/.test(u.protocol) && u.hostname.includes('.') ? u.href : '';
  } catch { return ''; }
}

export const hasRaw = (a: Answers) => !!a.items.raw || a.raw > 0;
export const videoCount = (a: Answers) =>
  (['video', 'unboxing', 'testimonial', 'demo', 'lifestyle'] as const).reduce((n, id) => n + (a.items[id]?.qty ?? 0), 0);

/** Problems per step, in plain words. An empty list means the step is complete. */
export function stepIssues(a: Answers, step: number): string[] {
  const out: string[] = [];
  if (step === 1) {
    if (!a.exp) out.push('Choose your experience level.');
    if (!a.niche) out.push('Choose your content niche.');
    if (a.portfolio.trim() && !cleanUrl(a.portfolio)) out.push('Check your portfolio link, or leave it empty.');
  }
  if (step === 2) {
    const ids = Object.keys(a.items) as DeliverableId[];
    if (!ids.length) out.push('Select at least one thing you’ll create.');
    if (ids.length && ids.every((id) => ['raw', 'hooks', 'ownPost'].includes(id))) out.push('Add the main content too, such as a UGC video or photos.');
    for (const id of ids) {
      const it = a.items[id]!;
      if (it.dur === 'custom' && !toNumber(it.seconds)) out.push('Enter the length of your custom video in seconds.');
    }
    if (a.items.ownPost && !toNumber(a.followers)) out.push('Add your follower count to price posting on your own account.');
  }
  if (step === 4) {
    if (!a.channels.length) out.push('Choose at least one place the brand will use your content.');
    if (a.channels.length && !a.period) out.push('Choose how long the brand can use it.');
  }
  return [...new Set(out)];
}

export const STEP_COUNT = 6;
export const firstIncomplete = (a: Answers) => [1, 2, 3, 4, 5].find((s) => stepIssues(a, s).length) ?? 0;
