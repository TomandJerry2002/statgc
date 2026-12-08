/**
 * Everything that differs between India and US creators lives here (profiles.region,
 * migration 17). The region only picks defaults: currency for new deals, date and
 * number formats, labels. Saved deals, payments and invoices never change with it.
 */
export type Region = 'IN' | 'US';

type RegionConfig = {
  label: string;
  /** Currency for new deals when the creator hasn't picked one. */
  currency: string;
  /** Time zone a creator in this region starts with. */
  timeZone: string;
  /** Time zones offered in Settings: [IANA name, label, short label]. */
  timeZones: [string, string, string][];
};

export const REGIONS: Record<Region, RegionConfig> = {
  IN: {
    label: 'India', currency: 'INR', timeZone: 'Asia/Kolkata',
    timeZones: [['Asia/Kolkata', 'India', 'IST']],
  },
  US: {
    label: 'United States', currency: 'USD', timeZone: 'America/New_York',
    timeZones: [
      ['America/New_York', 'Eastern', 'ET'],
      ['America/Chicago', 'Central', 'CT'],
      ['America/Denver', 'Mountain', 'MT'],
      ['America/Phoenix', 'Arizona', 'MST'],
      ['America/Los_Angeles', 'Pacific', 'PT'],
      ['America/Anchorage', 'Alaska', 'AKT'],
      ['Pacific/Honolulu', 'Hawaii', 'HT'],
    ],
  },
};

export const REGION_CHOICES: [Region, string][] = [['IN', REGIONS.IN.label], ['US', REGIONS.US.label]];

/** Anything that isn't 'US' is India, so a missing or unknown value behaves like today. */
export const asRegion = (v: unknown): Region => (v === 'US' ? 'US' : 'IN');

/** Every time zone the Settings picker offers, both regions. */
export const ALL_TIME_ZONES = [...REGIONS.IN.timeZones, ...REGIONS.US.timeZones];

/** "ET", "PT", "IST"… for the zones FlowGC offers; other zones get the browser's short name. */
export function tzShort(timeZone: string): string {
  const known = ALL_TIME_ZONES.find(z => z[0] === timeZone);
  if (known) return known[2];
  try {
    return new Intl.DateTimeFormat('en-US', { timeZone, timeZoneName: 'short' })
      .formatToParts(new Date()).find(p => p.type === 'timeZoneName')?.value ?? timeZone;
  } catch { return timeZone; }
}

const US_ZONE = /^(America\/(New_York|Detroit|Indiana\/|Kentucky\/|Chicago|Menominee|North_Dakota\/|Denver|Boise|Phoenix|Los_Angeles|Anchorage|Juneau|Sitka|Metlakatla|Yakutat|Nome|Adak)|Pacific\/Honolulu)/;

/**
 * Pre-selected answer for "Where are you based?": US only when the browser is on a
 * US time zone and lists US English. The creator always confirms; nothing else is used.
 */
export function guessRegion(timeZone: string | undefined, languages: readonly string[] | undefined): Region {
  const usLang = (languages ?? []).some(l => /^en-US$/i.test(l));
  return timeZone && US_ZONE.test(timeZone) && usLang ? 'US' : 'IN';
}

/** The time zone to save with a region: keep the current one if it belongs to that region. */
export function zoneFor(region: Region, current?: string | null): string {
  return current && REGIONS[region].timeZones.some(z => z[0] === current) ? current : REGIONS[region].timeZone;
}

/**
 * Currency for a new deal. An explicit pick (Settings currency other than "All") wins;
 * otherwise the region's currency. Saved deals keep their own currency.
 */
export const newDealCurrency = (region: Region, pick?: string | null): string =>
  pick && pick !== 'ALL' ? pick : REGIONS[region].currency;

/**
 * What a region switch changes: the region, its time zone (kept when it belongs to the
 * new region, unless one is given) and the currency new deals start with. Saved deals
 * are deliberately not an input: switching never rewrites them.
 */
export function switchRegion(prev: { region: Region; tz?: string | null; cur?: string | null }, region: Region, tz?: string) {
  return { region, tz: tz || zoneFor(region, prev.tz), newDealCurrency: newDealCurrency(region, prev.cur) };
}

// ---------------------------------------------------------------------
// Region the screens are showing. Set once the profile loads (and when
// Settings changes it); the formatters in format.ts read it. Demo and
// logged-out pages never set it, so they stay India.
// ---------------------------------------------------------------------
let shown: { region: Region; timeZone: string } = { region: 'IN', timeZone: REGIONS.IN.timeZone };

export function setShownRegion(region: Region, timeZone?: string | null) {
  shown = { region, timeZone: timeZone || REGIONS[region].timeZone };
}
export const shownRegion = () => shown.region;
export const shownTimeZone = () => shown.timeZone;
export const isUS = () => shown.region === 'US';
