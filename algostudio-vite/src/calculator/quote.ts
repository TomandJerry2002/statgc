import type { Answers } from './answers';
import type { Result } from './pricing/engine';

/** 8500 → "₹8,500", 150000 → "₹1,50,000" */
export const inr = (n: number) => '₹' + Math.round(n || 0).toLocaleString('en-IN');
export const capitalise = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);
export const longDate = (d = new Date()) => d.toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });

export type CardRate = 'recommended' | 'premium' | 'min';

/** What a brand sees: the scope and one price. Never the breakdown, the other two rates or how they were worked out. */
export function rateCard(a: Answers, r: Result, rate: CardRate = 'recommended') {
  const name = a.name.trim();
  const niche = a.niche && a.niche !== 'Other' ? `${a.niche} content` : '';
  const usage = r.usage.channels
    ? capitalise(r.usage.channels) + (r.usage.period ? ` for ${r.usage.period.toLowerCase() === 'perpetual' ? 'perpetual use' : r.usage.period}` : '')
    : 'Not included';
  return {
    heading: name || 'UGC rate card',
    sub: [name ? 'UGC rate card' : 'Prepared for your project', niche].filter(Boolean).join(' · '),
    deliverables: r.deliverables,
    usage,
    addOns: r.usage.addOns.map(capitalise),
    services: r.services.map(capitalise),
    total: r[rate],
  };
}

/** Plain text for WhatsApp, Instagram DMs or email. */
export function quoteText(a: Answers, r: Result, rate: CardRate = 'recommended') {
  const c = rateCard(a, r, rate);
  return [
    'Hi! Here’s my quote for this project.',
    '',
    'Deliverables:',
    ...c.deliverables.map((d) => `• ${capitalise(d.label)}${d.detail ? ` (${d.detail})` : ''}`),
    '',
    `Usage rights: ${c.usage}`,
    ...(c.addOns.length ? [`Also includes: ${c.addOns.join(', ')}`] : []),
    ...(c.services.length ? [`Extras: ${c.services.join(', ')}`] : []),
    '',
    `Total: ${inr(c.total)}`,
    ...(a.name.trim() ? ['', a.name.trim()] : []),
  ].join('\n');
}
