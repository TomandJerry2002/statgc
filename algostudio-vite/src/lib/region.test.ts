import { afterEach, describe, expect, it } from 'vitest';
import { asRegion, guessRegion, isUS, newDealCurrency, REGIONS, setShownRegion, shownTimeZone, switchRegion, tzShort, zoneFor } from '@/lib/region';

afterEach(() => setShownRegion('IN'));

describe('asRegion', () => {
  it('treats anything but US as India, so old or missing values behave like today', () => {
    expect(asRegion('US')).toBe('US');
    expect(asRegion('IN')).toBe('IN');
    expect(asRegion(null)).toBe('IN');
    expect(asRegion(undefined)).toBe('IN');
    expect(asRegion('us')).toBe('IN');
  });
});

describe('guessRegion', () => {
  it('needs both a US time zone and US English', () => {
    expect(guessRegion('America/Los_Angeles', ['en-US', 'en'])).toBe('US');
    expect(guessRegion('America/Indiana/Indianapolis', ['en-US'])).toBe('US');
    expect(guessRegion('Pacific/Honolulu', ['en-US'])).toBe('US');
    expect(guessRegion('Asia/Kolkata', ['en-US'])).toBe('IN');
    expect(guessRegion('America/New_York', ['en-IN', 'hi'])).toBe('IN');
    expect(guessRegion('America/Sao_Paulo', ['en-US'])).toBe('IN');  // not a US zone
    expect(guessRegion(undefined, undefined)).toBe('IN');
  });
});

describe('zoneFor and tzShort', () => {
  it('keeps a zone that belongs to the region, otherwise uses the region default', () => {
    expect(zoneFor('US', 'America/Chicago')).toBe('America/Chicago');
    expect(zoneFor('US', 'Asia/Kolkata')).toBe('America/New_York');
    expect(zoneFor('IN', 'America/Chicago')).toBe('Asia/Kolkata');
    expect(zoneFor('IN', null)).toBe('Asia/Kolkata');
  });
  it('labels the offered zones', () => {
    expect(tzShort('Asia/Kolkata')).toBe('IST');
    expect(tzShort('America/New_York')).toBe('ET');
    expect(tzShort('America/Los_Angeles')).toBe('PT');
  });
});

describe('switching region', () => {
  const deals = [
    { id: 'd1', currency: 'INR', amount: 50000 },
    { id: 'd2', currency: 'USD', amount: 1200 },
  ];

  it('changes the currency for new deals and nothing about saved deals', () => {
    const state = { region: 'IN' as const, tz: 'Asia/Kolkata', prefs: { cur: 'ALL' }, deals };
    const before = JSON.stringify(state.deals);
    const next = switchRegion({ region: state.region, tz: state.tz, cur: state.prefs.cur }, 'US');
    // This is the whole change a switch applies (FlowGCApp / FlowGCMobile setRegion).
    expect(Object.keys(next).sort()).toEqual(['newDealCurrency', 'region', 'tz']);
    const after = { ...state, region: next.region, tz: next.tz };

    expect(after.deals).toBe(deals);                   // same array, not rebuilt
    expect(JSON.stringify(after.deals)).toBe(before);  // every saved currency as it was
    expect(next).toEqual({ region: 'US', tz: 'America/New_York', newDealCurrency: 'USD' });
    expect(newDealCurrency(after.region, after.prefs.cur)).toBe('USD');
  });

  it('switching back to India gives INR again', () => {
    expect(switchRegion({ region: 'US', tz: 'America/Chicago', cur: 'ALL' }, 'IN'))
      .toEqual({ region: 'IN', tz: 'Asia/Kolkata', newDealCurrency: 'INR' });
  });

  it('a currency picked in Settings still wins over the region', () => {
    expect(newDealCurrency('US', 'INR')).toBe('INR');
    expect(newDealCurrency('IN', 'USD')).toBe('USD');
    expect(newDealCurrency('IN', 'ALL')).toBe('INR');
    expect(newDealCurrency('IN', null)).toBe(REGIONS.IN.currency);
  });

  it('a time zone picked with the switch is kept', () => {
    expect(switchRegion({ region: 'US', tz: 'America/New_York' }, 'US', 'America/Denver').tz).toBe('America/Denver');
  });
});

describe('shown region', () => {
  it('starts as India and follows setShownRegion', () => {
    expect(isUS()).toBe(false);
    expect(shownTimeZone()).toBe('Asia/Kolkata');
    setShownRegion('US', 'America/Los_Angeles');
    expect(isUS()).toBe(true);
    expect(shownTimeZone()).toBe('America/Los_Angeles');
    setShownRegion('US');
    expect(shownTimeZone()).toBe('America/New_York');
  });
});
