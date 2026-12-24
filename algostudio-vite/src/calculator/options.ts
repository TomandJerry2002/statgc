import type {
  ChannelId, DeliverableId, DurationId, ExclusivityId, ExperienceId, PeriodId, ProductionId, RushId, WorkLevel,
} from './pricing/config';

// What the creator sees. Prices live in pricing/config.ts.

export const EXPERIENCE: { id: ExperienceId; label: string; note: string; phrase: string }[] = [
  { id: 'beginner', label: 'Beginner', note: 'No brand work yet, or just starting', phrase: 'a beginner' },
  { id: 'intermediate', label: 'Intermediate', note: 'A few collaborations done', phrase: 'an intermediate creator' },
  { id: 'established', label: 'Established', note: 'Brands work with me regularly', phrase: 'an established creator' },
];

export const NICHES = [
  'Beauty and skincare', 'Fashion', 'Lifestyle', 'Fitness and wellness', 'Food', 'Technology', 'Travel', 'Home and decor', 'Other',
];

export const DELIVERABLES: { id: DeliverableId; label: string; one: string; many: string; ask: string; term?: string; hint?: string }[] = [
  { id: 'video', label: 'UGC video', one: 'UGC video', many: 'UGC videos', ask: 'How many videos?' },
  { id: 'photo', label: 'Product photography', one: 'product photo', many: 'product photos', ask: 'How many photos?' },
  { id: 'unboxing', label: 'Unboxing video', one: 'unboxing video', many: 'unboxing videos', ask: 'How many videos?' },
  { id: 'testimonial', label: 'Testimonial', one: 'testimonial video', many: 'testimonial videos', ask: 'How many videos?' },
  { id: 'demo', label: 'Product demonstration', one: 'product demo', many: 'product demos', ask: 'How many videos?' },
  { id: 'lifestyle', label: 'Lifestyle content', one: 'lifestyle video', many: 'lifestyle videos', ask: 'How many videos?' },
  { id: 'raw', label: 'Raw footage', one: 'raw footage set', many: 'raw footage sets', ask: 'From how many videos?', term: 'raw' },
  { id: 'hooks', label: 'Additional hooks or variations', one: 'additional hook', many: 'additional hooks', ask: 'How many hooks?', term: 'hooks' },
  { id: 'ownPost', label: 'Post it on my own account', one: 'post on my account', many: 'posts on my account', ask: 'How many posts?', term: 'ownPost' },
];

export const DURATIONS: { id: DurationId; label: string }[] = [
  { id: '15', label: '15 sec' }, { id: '30', label: '30 sec' }, { id: '45', label: '45 sec' }, { id: '60', label: '60 sec' }, { id: 'custom', label: 'Custom' },
];

export const WORK_LEVELS: { id: WorkLevel; label: string }[] = [
  { id: 'none', label: 'Not needed' }, { id: 'included', label: 'Included' }, { id: 'extra', label: 'Extra work' },
];

export const PRODUCTION: { id: ProductionId; label: string; notes: Record<WorkLevel, string> }[] = [
  { id: 'script', label: 'Scriptwriting', notes: {
    none: 'The brand sends a ready script.', included: 'You write a short script or talking points.', extra: 'You research and write full scripts, with rewrites.' } },
  { id: 'concept', label: 'Concept development', notes: {
    none: 'The brand has the idea worked out.', included: 'You suggest an angle for the brand to approve.', extra: 'You pitch several concepts and build the creative plan.' } },
  { id: 'filming', label: 'Filming complexity', notes: {
    none: 'Quick phone shots in one spot.', included: 'A planned shoot, one or two setups.', extra: 'Several locations, lighting, outfit changes or extra people.' } },
  { id: 'editing', label: 'Editing', notes: {
    none: 'The brand edits it, or simple trims only.', included: 'Cuts, captions and music.', extra: 'Graphics, effects, colour work and several formats.' } },
];

export const TRAVEL: { id: 'none' | 'local' | 'outstation'; label: string }[] = [
  { id: 'none', label: 'No travel' }, { id: 'local', label: 'Within my city' }, { id: 'outstation', label: 'Another city' },
];

export const CHANNELS: { id: ChannelId; label: string; short: string }[] = [
  { id: 'organic', label: 'Organic social media', short: 'organic social media' },
  { id: 'paid', label: 'Paid advertisements', short: 'paid ads' },
  { id: 'website', label: 'Website', short: 'website' },
  { id: 'ecommerce', label: 'E-commerce product pages', short: 'e-commerce product pages' },
  { id: 'email', label: 'Email marketing', short: 'email marketing' },
];

export const PERIODS: { id: PeriodId; label: string }[] = [
  { id: '30', label: '30 days' }, { id: '60', label: '60 days' }, { id: '90', label: '90 days' },
  { id: '6m', label: '6 months' }, { id: '12m', label: '12 months' }, { id: 'perpetual', label: 'Perpetual' },
];

export const EXCLUSIVITY: { id: ExclusivityId; label: string }[] = [
  { id: '30', label: '30 days' }, { id: '60', label: '60 days' }, { id: '90', label: '90 days' }, { id: '6m', label: '6 months' },
];

export const RUSH: { id: RushId; label: string }[] = [
  { id: '72', label: 'In 3 days' }, { id: '48', label: 'In 48 hours' }, { id: '24', label: 'In 24 hours' },
];

export const label = <T extends { id: string; label: string }>(list: T[], id: string) => list.find((x) => x.id === id)?.label ?? '';
