import { tzShort } from './region';

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const DAY = 864e5;

export const inr = (n: number) => '₹ ' + Number(n).toLocaleString('en-IN');

export const fmtDate = (iso: string | number) => {
  const d = new Date(iso);
  return String(d.getDate()).padStart(2, '0') + ' ' + MON[d.getMonth()] + ' ' + d.getFullYear();
};

export const fmtShort = (iso: string | number) => {
  const d = new Date(iso);
  return String(d.getDate()).padStart(2, '0') + ' ' + MON[d.getMonth()];
};

/** "07 Dec 2026, 14:05 IST" in the given zone (India by default; US zones read "… ET", "… PT"). */
export const fmtTime = (iso: string | number, timeZone = 'Asia/Kolkata') => {
  const p = new Intl.DateTimeFormat('en-GB', { timeZone, day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false })
    .formatToParts(new Date(iso))
    .reduce<Record<string, string>>((o, x) => ((o[x.type] = x.value), o), {});
  return `${p.day} ${p.month} ${p.year}, ${p.hour}:${p.minute} ${tzShort(timeZone)}`;
};

// ---------------------------------------------------------------------
// US formats (lib/region.ts). India screens keep their own formats, unchanged.
// Date-only values ('YYYY-MM-DD') are read as UTC midnight and formatted in UTC,
// so the day never shifts with the browser's or the server's time zone.
// ---------------------------------------------------------------------
const utcDay = (iso: string) => { const [y, m, d] = iso.slice(0, 10).split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)); };
const US_NUM = new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', month: '2-digit', day: '2-digit', year: 'numeric' });
const US_NUM_SHORT = new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', month: '2-digit', day: '2-digit' });
const US_MEDIUM = new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', dateStyle: 'medium' });

/** $1,234 or $1,234.56 (cents only when there are any). Other currencies keep their own symbol. */
export const usMoney = (n: number, cur = 'USD') => {
  const v = Math.round((Number(n) || 0) * 100) / 100, cents = v % 1 ? 2 : 0;
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: cur || 'USD', minimumFractionDigits: cents, maximumFractionDigits: cents }).format(v);
};
/** 12/07/2026: tables, lists and other compact places. '' stays ''. */
export const usDate = (iso: string) => (iso ? US_NUM.format(utcDay(iso)) : '');
/** 12/07: compact, when the year is obvious. */
export const usDateShort = (iso: string) => (iso ? US_NUM_SHORT.format(utcDay(iso)) : '');
/** Dec 7, 2026: invoices, PDFs and messages to brands. */
export const usDateLong = (iso: string) => (iso ? US_MEDIUM.format(utcDay(iso)) : '');

const DAY_PARTS = (locale: string) => new Intl.DateTimeFormat(locale, { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const IN_DAY = DAY_PARTS('en-GB'), US_DAY = DAY_PARTS('en-US');
/** Home header: "Wednesday, 9 December 2026" (India) or "Wednesday, December 9, 2026" (US). Built from parts so the comma doesn't depend on the browser. */
export const dayHeading = (iso: string, us = false) => {
  const p = (us ? US_DAY : IN_DAY).formatToParts(utcDay(iso)).reduce<Record<string, string>>((o, x) => ((o[x.type] = x.value), o), {});
  return us ? `${p.weekday}, ${p.month} ${p.day}, ${p.year}` : `${p.weekday}, ${p.day} ${p.month} ${p.year}`;
};

export const mask = (e: string) => {
  e = String(e || '');
  if (e.includes('•')) return e;
  const [u, dm] = e.split('@');
  return dm ? (u[0] || '') + '•••@' + dm : e;
};

export const firstName = (s?: string) => (s || 'The brand').split(' ')[0];
export const initials = (s: string) => s.split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase();
export const todayISO = () => new Date().toISOString().slice(0, 10);
export const daysFrom = (iso: string) => Math.round((Date.parse(iso) - Date.parse(todayISO())) / DAY);
export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');

/** Home greeting by the hour in the creator's time zone: morning 5–11, afternoon 12–16, evening otherwise. */
export const greeting = (now: Date, timeZone: string) => {
  const h = Number(new Intl.DateTimeFormat('en-GB', { timeZone, hour: '2-digit', hourCycle: 'h23' }).format(now));
  return h >= 5 && h < 12 ? 'Good morning' : h >= 12 && h < 17 ? 'Good afternoon' : 'Good evening';
};
/** First name for greetings: the first word, split on any run of whitespace (never on a letter); '' when blank. */
export const firstWord = (name: string | null | undefined, fallback = '') => (name || '').trim().split(/\s+/)[0] || fallback;
