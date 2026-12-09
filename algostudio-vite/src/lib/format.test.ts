import { describe, expect, it } from 'vitest';
import { dayHeading, fmtTime, inr, usDate, usDateLong, usDateShort, usMoney } from '@/lib/format';
import { todayIn } from '@/lib/dates';

describe('US formats', () => {
  it('money: dollars with cents only when there are any', () => {
    expect(usMoney(1234.56)).toBe('$1,234.56');
    expect(usMoney(1234.5)).toBe('$1,234.50');
    expect(usMoney(1200)).toBe('$1,200');
    expect(usMoney(1234567)).toBe('$1,234,567');  // never lakh grouping
    expect(usMoney(0)).toBe('$0');
  });
  it('money in another currency keeps its own symbol', () => {
    expect(usMoney(50000, 'INR')).toBe('₹50,000');
  });
  it('dates: MM/DD/YYYY in the app, "Dec 7, 2026" on invoices', () => {
    expect(usDate('2026-12-07')).toBe('12/07/2026');
    expect(usDateShort('2026-12-07')).toBe('12/07');
    expect(usDateLong('2026-12-07')).toBe('Dec 7, 2026');
    expect(usDateLong('2026-09-30')).toBe('Sep 30, 2026');
    expect(usDate('')).toBe('');
  });
  it('a date never moves to the day before or after (first and last day of the year)', () => {
    expect(usDate('2026-01-01')).toBe('01/01/2026');
    expect(usDate('2026-12-31')).toBe('12/31/2026');
    expect(usDateLong('2027-01-01')).toBe('Jan 1, 2027');
  });
});

describe('India formats stay as they were', () => {
  it('inr keeps lakh grouping and the spaced sign', () => {
    expect(inr(118000)).toBe('₹ 1,18,000');
  });
  it('fmtTime defaults to IST with the same shape', () => {
    expect(fmtTime('2026-12-07T08:35:00Z')).toBe('07 Dec 2026, 14:05 IST');
  });
  it('fmtTime in a US zone says which zone', () => {
    expect(fmtTime('2026-12-07T20:35:00Z', 'America/New_York')).toBe('07 Dec 2026, 15:35 ET');
    expect(fmtTime('2026-12-07T20:35:00Z', 'America/Los_Angeles')).toBe('07 Dec 2026, 12:35 PT');
  });
});

describe('todayIn', () => {
  it('is a YYYY-MM-DD date in the zone it is given', () => {
    expect(todayIn('Asia/Kolkata')).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(todayIn('America/Los_Angeles')).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});

describe('Home header date', () => {
  it('India: "Wednesday, 9 December 2026"', () => {
    expect(dayHeading('2026-12-09')).toBe('Wednesday, 9 December 2026');
    expect(dayHeading('2026-11-04')).toBe('Wednesday, 4 November 2026');  // the demo's date, as before
  });
  it('US: "Wednesday, December 9, 2026"', () => {
    expect(dayHeading('2026-12-09', true)).toBe('Wednesday, December 9, 2026');
  });
  it('reads the date as a calendar day, so no time zone can shift it', () => {
    expect(dayHeading('2027-01-01')).toBe('Friday, 1 January 2027');
    expect(dayHeading('2027-01-01', true)).toBe('Friday, January 1, 2027');
  });
});
