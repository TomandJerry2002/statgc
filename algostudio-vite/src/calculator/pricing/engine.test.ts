import { describe, expect, it } from 'vitest';
import { EMPTY_ANSWERS, stepIssues, type Answers } from '../answers';
import { DEFAULT_CONFIG as C, parseConfig } from './config';
import { calculate, durationMult } from './engine';

const base = (patch: Partial<Answers> = {}): Answers => ({
  ...EMPTY_ANSWERS,
  exp: 'intermediate', niche: 'Food',
  items: { video: { qty: 1, dur: '30', seconds: '' } },
  channels: ['organic'], period: '30',
  ...patch,
});
const part = (r: ReturnType<typeof calculate>, id: string) => r.parts.find((p) => p.id === id)!.amount;

describe('rate calculator engine', () => {
  it('orders the three rates and the breakdown adds up to the recommended rate', () => {
    const r = calculate(base(), C);
    expect(r.min).toBeLessThan(r.recommended);
    expect(r.premium).toBeGreaterThan(r.recommended);
    expect(r.parts.reduce((s, p) => s + p.amount, 0)).toBe(r.recommended);
    expect(r.recommended % 100).toBe(0);
  });

  it('prices established creators above beginners for the same scope', () => {
    const beginner = calculate(base({ exp: 'beginner' }), C);
    const established = calculate(base({ exp: 'established' }), C);
    expect(established.recommended).toBeGreaterThan(beginner.recommended);
  });

  it('ignores follower count unless the creator also posts to their own account', () => {
    const few = calculate(base({ followers: '500' }), C);
    const many = calculate(base({ followers: '900000' }), C);
    expect(many.recommended).toBe(few.recommended);
    const post = (followers: string) => calculate(base({ followers, items: { ...base().items, ownPost: { qty: 1, dur: '30', seconds: '' } } }), C);
    expect(post('100000').recommended).toBeGreaterThan(post('1000').recommended);
  });

  it('charges more for paid usage than organic, and more for longer periods', () => {
    const organic = calculate(base(), C);
    const paid = calculate(base({ channels: ['paid'] }), C);
    expect(part(paid, 'usage')).toBeGreaterThan(part(organic, 'usage'));
    const periods = (['30', '60', '90', '6m', '12m', 'perpetual'] as const).map((period) => part(calculate(base({ channels: ['paid'], period }), C), 'usage'));
    for (let i = 1; i < periods.length; i++) expect(periods[i]).toBeGreaterThan(periods[i - 1]);
  });

  it('adds whitelisting and exclusivity to usage rights', () => {
    const plain = calculate(base({ channels: ['paid'] }), C);
    const wl = calculate(base({ channels: ['paid'], whitelisting: true }), C);
    const ex = calculate(base({ channels: ['paid'], excl: '90' }), C);
    expect(part(wl, 'usage')).toBeGreaterThan(part(plain, 'usage'));
    expect(part(ex, 'usage')).toBeGreaterThan(part(plain, 'usage'));
  });

  it('does not charge hooks or raw footage twice', () => {
    const items = { ...base().items, hooks: { qty: 2, dur: '30' as const, seconds: '' }, raw: { qty: 1, dur: '30' as const, seconds: '' } };
    const once = calculate(base({ items }), C);
    const twice = calculate(base({ items, hooks: 2, raw: 1 }), C);
    expect(twice.recommended).toBe(once.recommended);
  });

  it('only charges raw footage rights when raw footage is delivered', () => {
    const without = calculate(base({ rawRights: true }), C);
    expect(without.recommended).toBe(calculate(base(), C).recommended);
    const withRaw = calculate(base({ rawRights: true, raw: 1 }), C);
    expect(part(withRaw, 'usage')).toBeGreaterThan(part(calculate(base({ raw: 1 }), C), 'usage'));
  });

  it('passes expenses through at cost, the same in all three rates', () => {
    const r = calculate(base({ props: '1500', travel: 'local', travelAmt: '800', expenses: [{ label: 'Studio', amount: '2000' }] }), C);
    expect(part(r, 'expenses')).toBe(4300);
    const noCost = calculate(base(), C);
    expect(r.min - noCost.min).toBe(4300);
    expect(r.premium - noCost.premium).toBe(4300);
  });

  it('scales with quantity and duration', () => {
    const one = calculate(base(), C).recommended;
    const three = calculate(base({ items: { video: { qty: 3, dur: '30', seconds: '' } } }), C).recommended;
    expect(three).toBeGreaterThan(one * 2);
    expect(three).toBeLessThan(one * 3);
    expect(durationMult('custom', 20, C)).toBeGreaterThan(C.duration['15']);
    expect(durationMult('custom', 20, C)).toBeLessThan(C.duration['30']);
    expect(durationMult('custom', 90, C)).toBeGreaterThan(C.duration['60']);
  });

  it('lets the creator set their own minimum', () => {
    const r = calculate(base(), C);
    const low = calculate(base(), C, 1000);
    expect(low.min).toBe(1000);
    expect(low.recommended).toBe(r.recommended);
    const high = calculate(base(), C, r.recommended + 5000);
    expect(high.floorAboveRecommended).toBe(true);
    expect(high.recommended).toBe(r.recommended + 5000);
    expect(high.premium).toBeGreaterThan(high.recommended);
  });

  it('does not show formulas in its explanation', () => {
    const r = calculate(base({ channels: ['paid'], period: '12m', excl: '30' }), C);
    expect(r.reasons.join(' ')).not.toMatch(/%|×|multipl/i);
  });

  it('validates configs loaded from the database', () => {
    const json = JSON.parse(JSON.stringify(C));
    expect(parseConfig('v2', json)?.collabNudge.at(-1)?.upTo).toBe(Infinity);
    expect(parseConfig('v2', { ...json, channels: { ...json.channels, paid: 'lots' } })).toBeNull();
    expect(parseConfig('v2', { ...json, periods: undefined })).toBeNull();
    expect(parseConfig('v2', null)).toBeNull();
  });
});

describe('step validation', () => {
  it('needs experience and niche', () => {
    expect(stepIssues(EMPTY_ANSWERS, 1)).toHaveLength(2);
    expect(stepIssues(base(), 1)).toHaveLength(0);
    expect(stepIssues(base({ portfolio: 'not a link' }), 1)).toHaveLength(1);
    expect(stepIssues(base({ portfolio: 'instagram.com/me' }), 1)).toHaveLength(0);
  });
  it('needs a main deliverable and custom seconds', () => {
    expect(stepIssues(base({ items: {} }), 2)).toHaveLength(1);
    expect(stepIssues(base({ items: { hooks: { qty: 1, dur: '30', seconds: '' } } }), 2)).toHaveLength(1);
    expect(stepIssues(base({ items: { video: { qty: 1, dur: 'custom', seconds: '' } } }), 2)).toHaveLength(1);
  });
  it('needs a channel and a period', () => {
    expect(stepIssues(base({ channels: [] }), 4)).toHaveLength(1);
    expect(stepIssues(base({ period: '' }), 4)).toHaveLength(1);
  });
});
