// Deals → Calendar. A planner for reels and posts, plus each brand deal's
// timeline from Agreed to Paid. Nothing is posted for the creator.
// FlowGCApp owns the data and the writes; this component only shows it and
// calls back. Post states (Draft / Scheduled / Posted / Missed) are derived
// from the dates here, never stored.
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { UIPost } from './flowgcLive';
import { isUS } from '@/lib/region';
import { usMoney, usDateShort } from '@/lib/format';

export type CalDeal = {
  id: string; brand: string; project: string;
  /** Server status: agreed | delivered | invoiced | paid. */
  status: string;
  agreed: string; delivered: string; invoiced: string; paid: string;
  /** Payments still owed (not fully paid, not written off). */
  openPays: { amount: number; currency: string; due: string }[];
  /** Disclosure on this deal's posts (lib/region.ts dealExtrasFor): show the checkbox, and its default for new posts. */
  disclosure?: { show: boolean; on: boolean };
};
export type PostFields = Omit<UIPost, 'id' | 'postedAt' | 'url'>;
export type CalendarProps = {
  today: string;
  timezone?: string | null;
  deals: CalDeal[];
  /** null: the calendar table isn't available yet. */
  posts: UIPost[] | null;
  /** Show "Disclosure required" on posts without a deal (US creators, or the extra-terms toggle). */
  disclosurePersonal?: boolean;
  onSave: (id: string | null, x: PostFields) => Promise<boolean>;
  onDelete: (id: string) => Promise<boolean>;
  onMarkPosted: (id: string, url: string) => Promise<boolean>;
  onDealStep: (dealId: string, step: 'delivered' | 'invoiced') => Promise<boolean>;
  onOpenDeal: (dealId: string) => void;
};

// ---------- helpers ----------
const pad = (n: number) => String(n).padStart(2, '0');
const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const pd = (s: string) => { const [a, b, c] = s.split('-').map(Number); return new Date(a, b - 1, c); };
const addD = (s: string, n: number) => { const d = pd(s); d.setDate(d.getDate() + n); return ymd(d); };
const fTime = (t: string) => { if (!t) return ''; const [h0, m] = t.split(':').map(Number); const h = h0 % 12 || 12; return `${h}:${pad(m)} ${h0 >= 12 ? 'PM' : 'AM'}`; };
const fTimeShort = (t: string) => fTime(t).replace(':00', '');
// Dates are read as UTC midnight and formatted in UTC, so the day never shifts with the browser's zone.
// India keeps en-GB ("7 Dec"); US creators get en-US ("Mon, Dec 7", 12/07 in compact spots).
const utc = (s: string) => { const [a, b, c] = s.split('-').map(Number); return new Date(Date.UTC(a, b - 1, c)); };
const dLoc = () => (isUS() ? 'en-US' : 'en-GB');
const fShort = (s: string) => (isUS() ? usDateShort(s) : utc(s).toLocaleDateString('en-GB', { timeZone: 'UTC', day: 'numeric', month: 'short' }));
const fDay = (s: string) => utc(s).toLocaleDateString(dLoc(), { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short' });
const fLong = (s: string) => utc(s).toLocaleDateString(dLoc(), { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long' });
const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;
const money = (n: number, cur: string) => {
  if (isUS()) return usMoney(n, cur);
  try { return new Intl.NumberFormat('en-IN', { style: 'currency', currency: cur, maximumFractionDigits: 0 }).format(n); }
  catch { return `${cur} ${Math.round(n).toLocaleString('en-IN')}`; }
};
/** Totals per currency, never added across currencies. */
const moneyByCur = (xs: { amount: number; currency: string }[]) => {
  const by: Record<string, number> = {};
  for (const x of xs) by[x.currency] = (by[x.currency] ?? 0) + x.amount;
  return Object.entries(by).map(([c, n]) => money(n, c)).join(' + ');
};
/** Current time of day in the creator's timezone, as 'HH:MM'. */
function nowTime(timeZone?: string | null) {
  const f = (tz?: string) => new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date());
  if (timeZone) { try { return f(timeZone); } catch { /* unknown zone: use the browser's */ } }
  return f(Intl.DateTimeFormat().resolvedOptions().timeZone);
}

const STAGES = ['Agreed', 'Delivered', 'Invoiced', 'Paid'] as const;
const stageIndex = (d: CalDeal) => ({ agreed: 0, delivered: 1, invoiced: 2, paid: 3 } as Record<string, number>)[d.status] ?? 0;
const PLATFORMS: [string, string][] = [['instagram', 'Instagram'], ['youtube_shorts', 'YouTube Shorts'], ['tiktok', 'TikTok']];
const FORMATS: [string, string][] = [['reel', 'Reel'], ['post', 'Post'], ['story', 'Story'], ['carousel', 'Carousel']];
const label = (list: [string, string][], k: string) => list.find(x => x[0] === k)?.[1] ?? k;

type PostState = 'draft' | 'scheduled' | 'posted' | 'missed';
const STATE_LABEL: Record<PostState, string> = { draft: 'Draft', scheduled: 'Scheduled', posted: 'Posted', missed: 'Missed' };

type Item =
  | { type: 'post'; p: UIPost }
  | { type: 'pay'; deal: CalDeal; amount: number; currency: string; due: string }
  | { type: 'step'; name: string; deal: CalDeal };

type Overlay =
  | { kind: 'day'; date: string }
  | { kind: 'sheet'; post: UIPost | null; f: PostFields; more: boolean; err: { title?: boolean; date?: boolean }; confirmDelete?: boolean; /** The creator ticked or unticked disclosure themselves. */ discTouched?: boolean }
  | { kind: 'posted'; id: string; step: 1 | 2; dealId: string | null; url: string };

const ic = (name: string) => ({ ['--ic' as string]: `url(/assets/icons/${name}.svg)` }) as React.CSSProperties;
const Icon = ({ name, size = 16 }: { name: string; size?: number }) =>
  <span aria-hidden="true" className="dcal-ic" style={{ ...ic(name), width: size, height: size }} />;

export default function DealsCalendar(props: CalendarProps) {
  const { today, deals, posts } = props;
  const [month, setMonth] = useState(() => { const t = pd(today); return new Date(t.getFullYear(), t.getMonth(), 1); });
  const [dealSel, setDealSel] = useState<string | null>(null);
  const [ov, setOv] = useState<Overlay | null>(null);
  const [busy, setBusy] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const [narrow, setNarrow] = useState(false);

  // Phone-sized container: show a list instead of the month grid.
  useLayoutEffect(() => {
    const el = rootRef.current; if (!el) return;
    const ro = new ResizeObserver(([e]) => setNarrow(e.contentRect.width < 720));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  useEffect(() => {
    if (!ov) return;
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') setOv(null); };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [ov]);
  // A deal that disappears (deleted, cancelled) clears the filter.
  useEffect(() => { if (dealSel && !deals.some(d => d.id === dealSel)) setDealSel(null); }, [deals, dealSel]);

  const now = `${today} ${nowTime(props.timezone)}`;
  const stateOf = (p: UIPost): PostState => {
    if (p.postedAt) return 'posted';
    if (p.draft) return 'draft';
    return `${p.date} ${p.time || '23:59'}` < now ? 'missed' : 'scheduled';
  };
  const dealOf = (id: string | null) => (id ? deals.find(d => d.id === id) : undefined);
  /** New posts start from their deal's "Disclosure on new posts" (only where the checkbox shows). */
  const discDefault = (id: string | null) => { const d = dealOf(id); return !!(d && d.disclosure && d.disclosure.show && d.disclosure.on); };
  const discShown = (f: PostFields) => !!f.disclosure || (f.dealId ? !!dealOf(f.dealId)?.disclosure?.show : !!props.disclosurePersonal);
  const who = (p: UIPost) => dealOf(p.dealId)?.brand ?? 'Personal';
  const sel = dealOf(dealSel);
  const all = posts ?? [];
  const visible = all.filter(p => !sel || p.dealId === sel.id);

  function itemsOn(ds: string): Item[] {
    const out: Item[] = [];
    if (sel) [sel.agreed, sel.delivered, sel.invoiced, sel.paid].forEach((dt, i) => { if (dt === ds) out.push({ type: 'step', name: STAGES[i], deal: sel }); });
    visible.filter(p => p.date === ds).sort((a, b) => (a.time || '99').localeCompare(b.time || '99')).forEach(p => out.push({ type: 'post', p }));
    for (const d of sel ? [sel] : deals) for (const x of d.openPays) if (x.due === ds) out.push({ type: 'pay', deal: d, amount: x.amount, currency: x.currency, due: x.due });
    return out;
  }
  const range = sel ? [sel.agreed, sel.paid || sel.openPays.map(p => p.due).filter(Boolean).sort().pop() || today] : null;

  // ---------- actions ----------
  const run = async (fn: () => Promise<boolean>) => { if (busy) return false; setBusy(true); try { return await fn(); } finally { setBusy(false); } };
  const openDay = (date: string) => { const m = pd(date); setMonth(new Date(m.getFullYear(), m.getMonth(), 1)); setOv({ kind: 'day', date }); };
  const openSheet = (post: UIPost | null, date?: string, dealId?: string) => {
    const preDeal = dealId ?? (sel && sel.status !== 'paid' ? sel.id : null);
    setOv({ kind: 'sheet', post, more: !!(post?.caption || post?.approval), err: {}, f: post
      ? { dealId: post.dealId, title: post.title, platform: post.platform, format: post.format, date: post.date, time: post.time, draft: post.draft, remind: post.remind, caption: post.caption, approval: post.approval,
          disclosure: !!post.disclosure, disclosureWas: !!post.disclosure }
      : { dealId: preDeal, title: '', platform: 'instagram', format: 'reel', date: date ?? today, time: '18:00', draft: false, remind: '1h', caption: '', approval: '',
          disclosure: discDefault(preDeal), disclosureWas: false } });
  };
  const save = async (draft: boolean) => {
    if (ov?.kind !== 'sheet') return;
    const f = { ...ov.f, draft };
    const err = { title: !f.title.trim(), date: !f.date };
    if (err.title || err.date) { setOv({ ...ov, err }); return; }
    const ok = await run(() => props.onSave(ov.post?.id ?? null, f));
    if (ok) { const m = pd(f.date); setMonth(new Date(m.getFullYear(), m.getMonth(), 1)); setOv(null); }
  };
  const confirmPosted = async () => {
    if (ov?.kind !== 'posted') return;
    const ok = await run(() => props.onMarkPosted(ov.id, ov.url));
    if (!ok) return;
    const d = dealOf(ov.dealId);
    setOv(d && !d.delivered ? { ...ov, step: 2 } : null);
  };
  /** Filters the calendar to one deal and jumps to the month it was agreed. */
  const showDeal = (id: string) => {
    setDealSel(id);
    const d = dealOf(id);
    if (d?.agreed) { const a = pd(d.agreed); setMonth(new Date(a.getFullYear(), a.getMonth(), 1)); }
  };
  /** Deal list click: selects the deal, or clears it when it's already selected. */
  const pickDeal = (id: string | null) => { if (id && id !== dealSel) showDeal(id); else setDealSel(null); };

  if (posts === null) return (
    <div ref={rootRef} className="dcal">
      <style>{CSS}</style>
      <div className="dcal-box dcal-empty">
        <Icon name="calendar-plus" size={34} />
        <h3>The calendar isn't ready yet</h3>
        <p>We couldn't load your scheduled reels. Refresh the page, and if this keeps happening, try again later.</p>
      </div>
    </div>
  );

  // ---------- 1. What needs you ----------
  const todays = all.filter(p => p.date === today && stateOf(p) === 'scheduled');
  const missed = all.filter(p => stateOf(p) === 'missed').sort((a, b) => b.date.localeCompare(a.date));
  const soon = deals.flatMap(d => d.openPays.filter(x => x.due && x.due >= today && x.due <= addD(today, 7)).map(x => ({ ...x, d })))
    .sort((a, b) => a.due.localeCompare(b.due));
  const tile = (c: string, lb: string, v: string | number, s: string, date: string | null, cls: string) => (
    <button type="button" className={`dcal-tile ${cls}`} style={{ ['--c' as string]: c }} disabled={!date} onClick={() => date && openDay(date)}>
      <span className="lb"><i />{lb}</span><span className="v">{v}</span><span className="s">{s}</span>
    </button>
  );

  // ---------- 2. Calendar ----------
  const monthName = utc(ymd(month)).toLocaleDateString(dLoc(), { timeZone: 'UTC', month: 'long', year: 'numeric' });
  const monthDays = () => { const n = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate(); return Array.from({ length: n }, (_, i) => ymd(new Date(month.getFullYear(), month.getMonth(), i + 1))); };
  const chip = (it: Item, k: number) => {
    if (it.type === 'post') {
      const st = stateOf(it.p);
      return <button key={k} type="button" className={`dcal-chip st-${st}`} title={`${who(it.p)} · ${it.p.title}`} onClick={e => { e.stopPropagation(); openDay(it.p.date); }}>
        <span className="cn">{who(it.p)}</span>{it.p.time && <span className="ct">{fTimeShort(it.p.time)}</span>}{st === 'posted' && <span className="ok" aria-label="Posted">✓</span>}
      </button>;
    }
    if (it.type === 'pay') return <button key={k} type="button" className="dcal-chip pay" title={`${it.deal.brand}: payment due`} onClick={e => { e.stopPropagation(); openDay(it.due); }}>
      <span className="cn">{money(it.amount, it.currency)}</span>
    </button>;
    return null;
  };
  const grid = () => {
    const first = new Date(month.getFullYear(), month.getMonth(), 1), last = new Date(month.getFullYear(), month.getMonth() + 1, 0);
    const start = new Date(first); start.setDate(1 - ((first.getDay() + 6) % 7));
    const end = new Date(last); end.setDate(last.getDate() + (6 - ((last.getDay() + 6) % 7)));
    const cells: React.ReactNode[] = [];
    for (const d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
      const ds = ymd(d), items = itemsOn(ds);
      const steps = items.filter(x => x.type === 'step'), rest = items.filter(x => x.type !== 'step');
      const shown = rest.length > 3 ? rest.slice(0, 2) : rest;
      const inR = range && ds >= range[0] && ds <= range[1];
      cells.push(
        <div key={ds} role="button" tabIndex={0} aria-label={`${fLong(ds)}, ${plural(rest.length, 'item')}`}
          className={`dcal-cell${d.getMonth() !== month.getMonth() ? ' out' : ''}${inR ? ' range' : ''}`}
          onClick={() => openDay(ds)} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openDay(ds); } }}>
          <span className={`dn${ds === today ? ' is-today' : ''}`}>{d.getDate()}</span>
          {steps.map((x, i) => <span key={'s' + i} className="flag">{x.type === 'step' && x.name}</span>)}
          {shown.map(chip)}
          {rest.length > shown.length && <span className="more">+{rest.length - shown.length} more</span>}
        </div>
      );
    }
    return <>
      <div className="dcal-wk head">{['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(x => <div key={x}>{x}</div>)}</div>
      <div className="dcal-wk">{cells}</div>
    </>;
  };
  const agenda = () => {
    const groups = monthDays().map(ds => ({ ds, items: itemsOn(ds) })).filter(g => g.items.length || g.ds === today);
    if (!groups.length) return <div className="dcal-empty"><h3>Nothing this month</h3><p>Use Schedule reel to plan one.</p></div>;
    return <div className="dcal-agenda">{groups.map(g => {
      const w = g.ds === today ? 'Today' : g.ds === addD(today, 1) ? 'Tomorrow' : null;
      return <div key={g.ds} className="dcal-agday"><h4><b>{w ?? fDay(g.ds)}</b>{w ? fDay(g.ds) : ''}</h4>
        {g.items.length ? g.items.map(itemCard) : <div className="dcal-muted">Nothing planned.</div>}</div>;
    })}</div>;
  };
  const legend = (
    <div className="dcal-legend" aria-label="Legend">
      <span><i style={{ ['--c' as string]: '#6D55C9', ['--cb' as string]: '#F1EDFF' }} />Scheduled</span>
      <span><i style={{ ['--c' as string]: '#1F6F43', ['--cb' as string]: '#E7F3EC' }} />Posted</span>
      <span><i style={{ ['--c' as string]: '#B42318', ['--cb' as string]: '#FCECEA' }} />Missed</span>
      <span><i className="dash" />Draft</span>
      <span><i style={{ ['--c' as string]: '#9A4A0C', ['--cb' as string]: '#FBF2E6' }} />Payment due</span>
      {sel && <span><i className="flagi" />Deal step</span>}
    </div>
  );

  // one card style for every item: day panel and phone list
  function postActions(p: UIPost) {
    const st = stateOf(p);
    const posted = () => setOv({ kind: 'posted', id: p.id, step: 1, dealId: p.dealId, url: '' });
    if (st === 'posted') return <>{p.url && <a className="dcal-btn sm" href={p.url} target="_blank" rel="noopener noreferrer">View post</a>}<button type="button" className="dcal-btn sm ghost" onClick={() => openSheet(p)}>Edit</button></>;
    if (st === 'missed') return <><button type="button" className="dcal-btn sm primary" onClick={posted}>Mark as posted</button><button type="button" className="dcal-btn sm" onClick={() => openSheet(p)}>Reschedule</button></>;
    if (st === 'draft') return <button type="button" className="dcal-btn sm primary" onClick={() => openSheet(p)}>Finish and schedule</button>;
    return <><button type="button" className="dcal-btn sm" onClick={posted}>Mark as posted</button><button type="button" className="dcal-btn sm ghost" onClick={() => openSheet(p)}>Edit</button></>;
  }
  function itemCard(it: Item, k: number) {
    if (it.type === 'post') {
      const p = it.p, st = stateOf(p);
      return <div key={k} className={`dcal-item c-${st}`}>
        <div className="ih"><div className="tx"><div className="t1">{p.title}</div>
          <div className="t2">{who(p)} · {p.time ? fTime(p.time) : 'No time yet'} · {label(PLATFORMS, p.platform)} {label(FORMATS, p.format)}{p.disclosure ? ' · #ad' : ''}</div></div>
          <span className={`dcal-pill ${st}`}>{STATE_LABEL[st]}</span></div>
        <div className="ia">{postActions(p)}</div>
      </div>;
    }
    if (it.type === 'pay') return <div key={k} className="dcal-item c-money">
      <div className="ih"><div className="tx"><div className="t1">{money(it.amount, it.currency)} from {it.deal.brand}</div><div className="t2">{it.deal.project}</div></div>
        <span className="dcal-pill money">Payment due</span></div>
      <div className="ia"><button type="button" className="dcal-btn sm" onClick={() => { setOv(null); showDeal(it.deal.id); }}>See deal timeline</button></div>
    </div>;
    return <div key={k} className="dcal-item ms"><div className="t1">{it.name}</div><div className="t2">{it.deal.brand} · {it.deal.project}</div></div>;
  }

  // ---------- 3. Brand deals ----------
  const dealDetail = (d: CalDeal) => {
    const si = stageIndex(d), next = si === 3 ? -1 : si + 1;
    const dates = [d.agreed, d.delivered, d.invoiced, d.paid];
    const op = [...d.openPays].sort((a, b) => (a.due || '9999').localeCompare(b.due || '9999'))[0];
    const dp = all.filter(p => p.dealId === d.id), done = dp.filter(p => p.postedAt).length;
    const action = (i: number) => i === 1 ? <button type="button" className="dcal-link" disabled={busy} onClick={() => run(() => props.onDealStep(d.id, 'delivered'))}>Mark delivered</button>
      : i === 2 ? <button type="button" className="dcal-link" disabled={busy} onClick={() => run(() => props.onDealStep(d.id, 'invoiced'))}>Mark invoiced</button>
      : <button type="button" className="dcal-link" onClick={() => props.onOpenDeal(d.id)}>Record payment</button>;
    return <div className="dcal-dealopen">
      <ol className="dcal-vs">{STAGES.map((n, i) => {
        const reached = i <= si, cur = i === next;
        return <li key={n} className={`${reached ? 'reached' : ''}${cur ? ' cur' : ''}${i < si ? ' line' : ''}`}>
          <span className="pt" /><span className="nm">{n}</span>
          {reached ? <span className="dt">{dates[i] ? fShort(dates[i]) : 'Done'}</span> : cur ? action(i) : <span className="dt">{i === 3 && op?.due ? 'due ' + fShort(op.due) : ''}</span>}
        </li>;
      })}</ol>
      <div className="dcal-facts">
        <span><b>Reels:</b> {done} posted · {dp.length - done} to go</span>
        <span><b>Payment:</b> {d.openPays.length ? `${moneyByCur(d.openPays)} still owed${op?.due ? ', next due ' + fShort(op.due) : ''}` : 'Fully paid'}</span>
      </div>
      <div className="dcal-row">
        {si < 3 && <button type="button" className="dcal-btn sm" onClick={() => openSheet(null, undefined, d.id)}><Icon name="plus" size={14} />Schedule a reel</button>}
        <button type="button" className="dcal-btn sm ghost" onClick={() => props.onOpenDeal(d.id)}>Open deal</button>
      </div>
    </div>;
  };

  // ---------- overlays ----------
  const dayPanel = (date: string) => {
    const items = itemsOn(date);
    const grp = (title: string, list: Item[]) => list.length ? <div className="dcal-grp"><h4>{title}</h4>{list.map(itemCard)}</div> : null;
    const w = date === today ? 'Today, ' : date === addD(today, 1) ? 'Tomorrow, ' : '';
    return <aside className="dcal-panel" role="dialog" aria-modal="true" aria-label={fLong(date)}>
      <div className="dcal-panel-h"><h3>{w}{fLong(date)}</h3><button type="button" className="dcal-x" aria-label="Close" onClick={() => setOv(null)}><Icon name="x" /></button></div>
      <div className="dcal-panel-b">
        {grp('Reels', items.filter(x => x.type === 'post'))}
        {grp('Payments', items.filter(x => x.type === 'pay'))}
        {grp('Deal steps', items.filter(x => x.type === 'step'))}
        {!items.length && <p className="dcal-muted">Nothing planned for this day.</p>}
      </div>
      <div className="dcal-panel-f"><button type="button" className="dcal-btn primary wide" onClick={() => openSheet(null, date)}><Icon name="plus" size={15} />Schedule a reel on this day</button></div>
    </aside>;
  };
  const sheet = (o: Extract<Overlay, { kind: 'sheet' }>) => {
    const set = (patch: Partial<PostFields>) => setOv({ ...o, f: { ...o.f, ...patch }, err: { ...o.err, ...(patch.title !== undefined ? { title: false } : {}), ...(patch.date !== undefined ? { date: false } : {}) } });
    const dealOpts = deals.filter(d => d.status !== 'paid' || d.id === o.f.dealId);
    const opt = (name: string, val: string, text: string, cur: string, on: (v: string) => void) =>
      <label key={val}><input type="radio" name={name} value={val} checked={cur === val} onChange={() => on(val)} /><span>{text}</span></label>;
    const editing = !!o.post;
    return <div className="dcal-modal" role="dialog" aria-modal="true" aria-labelledby="dcal-sh-t">
      <div className="dcal-m-h"><h3 id="dcal-sh-t">{editing ? (stateOf(o.post!) === 'missed' ? 'Reschedule reel' : 'Edit reel') : 'Schedule a reel'}</h3>
        <button type="button" className="dcal-x" aria-label="Close" onClick={() => setOv(null)}><Icon name="x" /></button></div>
      <form className="dcal-m-b" noValidate onSubmit={e => { e.preventDefault(); void save(false); }}>
        <div className={`dcal-f${o.err.title ? ' bad' : ''}`}><label htmlFor="dcal-title">What's the reel?</label>
          <input id="dcal-title" type="text" autoFocus maxLength={200} value={o.f.title} placeholder="e.g. Morning routine with the new serum" autoComplete="off" onChange={e => set({ title: e.target.value })} />
          {o.err.title && <span className="err">Give the reel a name so you can find it later.</span>}</div>
        <div className={`dcal-f${o.err.date ? ' bad' : ''}`}><span className="lb">When?</span>
          <div className="two"><input type="date" aria-label="Date" value={o.f.date} onChange={e => set({ date: e.target.value })} /><input type="time" aria-label="Time" value={o.f.time} onChange={e => set({ time: e.target.value })} /></div>
          {o.err.date && <span className="err">Pick a date for the reel.</span>}</div>
        <div className="dcal-f"><label htmlFor="dcal-deal">For a brand deal?</label>
          <select id="dcal-deal" value={o.f.dealId ?? ''} onChange={e => { const id = e.target.value || null; set({ dealId: id, ...(o.discTouched || o.post ? {} : { disclosure: discDefault(id) }) }); }}>
            <option value="">No, it's personal</option>
            {dealOpts.map(d => <option key={d.id} value={d.id}>{d.brand} · {d.project}</option>)}
          </select></div>
        {discShown(o.f) && <div className="dcal-f"><label style={{ display: 'flex', gap: '10px', alignItems: 'flex-start', cursor: 'pointer' }}>
          <input type="checkbox" checked={!!o.f.disclosure} onChange={e => { setOv({ ...o, discTouched: true, f: { ...o.f, disclosure: e.target.checked } }); }} style={{ width: '18px', height: '18px', marginTop: '2px', accentColor: '#6D55C9' }} />
          <span>Disclosure required <span className="hint">· #ad / Paid partnership on the post</span></span></label></div>}
        <div className="dcal-f"><span className="lb">Remind me</span>
          <div className="dcal-opts" role="radiogroup" aria-label="Remind me">
            {opt('remind', 'none', "Don't remind me", o.f.remind, v => set({ remind: v as PostFields['remind'] }))}
            {opt('remind', '1h', '1 hour before', o.f.remind, v => set({ remind: v as PostFields['remind'] }))}
            {opt('remind', '1d', 'The day before', o.f.remind, v => set({ remind: v as PostFields['remind'] }))}
          </div>
          {o.f.remind !== 'none' && <span className="hint">Email reminders are coming soon. Your choice is saved for when they start.</span>}</div>
        <details className="dcal-more" open={o.more} onToggle={e => { const open = (e.target as HTMLDetailsElement).open; if (open !== o.more) setOv({ ...o, more: open }); }}>
          <summary>More options</summary>
          <div className="inner">
            <div className="dcal-f"><span className="lb">Platform</span><div className="dcal-opts">{PLATFORMS.map(([v, t]) => opt('platform', v, t, o.f.platform, x => set({ platform: x })))}</div></div>
            <div className="dcal-f"><span className="lb">Format</span><div className="dcal-opts">{FORMATS.map(([v, t]) => opt('format', v, t, o.f.format, x => set({ format: x })))}</div></div>
            <div className="dcal-f"><label htmlFor="dcal-caption">Caption <span className="hint">· optional</span></label>
              <textarea id="dcal-caption" maxLength={2200} value={o.f.caption} placeholder="Write it now so it's ready to paste" onChange={e => set({ caption: e.target.value })} /></div>
            <div className="dcal-f"><label htmlFor="dcal-approval">Brand approval needed by <span className="hint">· optional</span></label>
              <input id="dcal-approval" type="date" value={o.f.approval} onChange={e => set({ approval: e.target.value })} /></div>
          </div>
        </details>
        <button type="submit" hidden />
      </form>
      <div className="dcal-m-f">
        {editing && <div className="left">
          {o.confirmDelete
            ? <><button type="button" className="dcal-btn sm danger-fill" disabled={busy} onClick={async () => { if (await run(() => props.onDelete(o.post!.id))) setOv(null); }}>Yes, delete it</button>
                <button type="button" className="dcal-btn sm ghost" onClick={() => setOv({ ...o, confirmDelete: false })}>Keep</button></>
            : <button type="button" className="dcal-btn sm ghost danger" onClick={() => setOv({ ...o, confirmDelete: true })}>Delete</button>}
        </div>}
        <button type="button" className="dcal-btn" disabled={busy} onClick={() => save(true)}>Save draft</button>
        <button type="button" className="dcal-btn primary" disabled={busy} onClick={() => save(false)}>{editing ? 'Save changes' : 'Schedule'}</button>
      </div>
    </div>;
  };
  const postedModal = (o: Extract<Overlay, { kind: 'posted' }>) => {
    const p = all.find(x => x.id === o.id);
    if (o.step === 2) {
      const d = dealOf(o.dealId);
      return <div className="dcal-modal small" role="dialog" aria-modal="true" aria-labelledby="dcal-pm-t">
        <div className="dcal-m-h"><h3 id="dcal-pm-t">Mark the {d?.brand} deal as Delivered?</h3></div>
        <div className="dcal-m-b"><p>Only say yes if this was the last reel you owe them. The deal's next step will be <b>Invoiced</b>.</p></div>
        <div className="dcal-m-f">
          <button type="button" className="dcal-btn" onClick={() => setOv(null)}>Not yet</button>
          <button type="button" className="dcal-btn primary" disabled={busy} onClick={async () => { if (d && await run(() => props.onDealStep(d.id, 'delivered'))) setOv(null); }}>Yes, mark delivered</button>
        </div>
      </div>;
    }
    return <div className="dcal-modal small" role="dialog" aria-modal="true" aria-labelledby="dcal-pm-t">
      <div className="dcal-m-h"><h3 id="dcal-pm-t">Is it live?</h3><button type="button" className="dcal-x" aria-label="Close" onClick={() => setOv(null)}><Icon name="x" /></button></div>
      <form className="dcal-m-b" noValidate onSubmit={e => { e.preventDefault(); void confirmPosted(); }}>
        {p && <p>{p.title} · {who(p)}</p>}
        <div className="dcal-f"><label htmlFor="dcal-url">Post link <span className="hint">· optional</span></label>
          <input id="dcal-url" type="url" autoFocus maxLength={500} value={o.url} placeholder="https://instagram.com/reel/…" onChange={e => setOv({ ...o, url: e.target.value })} />
          {o.url.trim() && !/^https?:\/\//i.test(o.url.trim()) && <span className="err">Paste the full link, starting with https://</span>}</div>
      </form>
      <div className="dcal-m-f">
        <button type="button" className="dcal-btn" onClick={() => setOv(null)}>Cancel</button>
        <button type="button" className="dcal-btn primary" disabled={busy || (!!o.url.trim() && !/^https?:\/\//i.test(o.url.trim()))} onClick={confirmPosted}>Mark as posted</button>
      </div>
    </div>;
  };

  return (
    <div ref={rootRef} className={`dcal${narrow ? ' narrow' : ''}`}>
      <style>{CSS}</style>
      <div className="dcal-tiles">
        {tile('#6D55C9', 'To post today', todays.length, todays.length ? todays.map(p => p.time ? fTime(p.time) : 'Any time').join(' · ') : 'Nothing today', todays.length ? today : null, todays.length ? '' : 'calm')}
        {tile('#B42318', 'Not marked as posted', missed.length, missed.length ? `${who(missed[0])} · ${fShort(missed[0].date)}` : 'All caught up', missed.length ? missed[0].date : null, missed.length ? 'alert' : 'calm')}
        {tile('#9A4A0C', 'Payments due in 7 days', soon.length ? moneyByCur(soon) : 'None', soon.length ? [...new Set(soon.map(x => x.d.brand))].join(', ') : 'Nothing due this week', soon.length ? soon[0].due : null, soon.length ? '' : 'calm')}
      </div>

      <div className="dcal-layout">
        <section className="dcal-box" aria-label="Calendar">
          <div className="dcal-box-h">
            <div className="dcal-month">
              <button type="button" className="dcal-iconbtn" aria-label="Previous month" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}><Icon name="chevron-left" /></button>
              <h2>{monthName}</h2>
              <button type="button" className="dcal-iconbtn" aria-label="Next month" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}><Icon name="chevron-right" /></button>
              <button type="button" className="dcal-btn sm ghost" onClick={() => { const t = pd(today); setMonth(new Date(t.getFullYear(), t.getMonth(), 1)); }}>Today</button>
            </div>
            {sel && <span className="dcal-filter">Only {sel.brand}<button type="button" aria-label="Show all brands" onClick={() => setDealSel(null)}><Icon name="x" size={13} /></button></span>}
            <button type="button" className="dcal-btn primary" onClick={() => openSheet(null)}><Icon name="plus" size={15} />Schedule reel</button>
          </div>
          {!all.length && !sel && !deals.some(d => d.openPays.some(x => x.due))
            ? <div className="dcal-empty"><Icon name="calendar-plus" size={34} /><h3>Nothing scheduled yet</h3><p>Plan your reels here and see them next to your brand deals.</p>
                <button type="button" className="dcal-btn primary" onClick={() => openSheet(null)}><Icon name="plus" size={15} />Schedule your first reel</button></div>
            : narrow ? agenda() : grid()}
          {legend}
        </section>

        <div className="dcal-side">
          <section className="dcal-box" aria-label="Brand deals">
            <div className="dcal-box-h"><h2 className="grow">Brand deals</h2><span className="dcal-muted">Agreed → Paid</span></div>
            {deals.length ? <div className="dcal-deals">
              <button type="button" className="dcal-deal all" aria-pressed={!sel} onClick={() => pickDeal(null)}>All brands<span className="cnt">{plural(all.length, 'reel')}</span></button>
              {deals.map(d => {
                const si = stageIndex(d), on = d.id === dealSel;
                return <React.Fragment key={d.id}>
                  <button type="button" className="dcal-deal" aria-pressed={on} aria-expanded={on} onClick={() => pickDeal(d.id)}>
                    <span className="dh"><span className="bn">{d.brand}</span><span className={`dcal-pill${si === 3 ? ' posted' : ''}`}>{STAGES[si]}</span></span>
                    <span className="pj">{d.project}</span>
                    <span className="prog" aria-hidden="true">{STAGES.map((_, i) => <i key={i} className={i <= si ? 'on' : ''} />)}</span>
                  </button>
                  {on && dealDetail(d)}
                </React.Fragment>;
              })}
            </div> : <p className="dcal-muted dcal-pad">Deals show up here once a brand agrees.</p>}
          </section>
        </div>
      </div>

      {ov && createPortal(<div className="dcal">
        <style>{CSS}</style>
        <div className="dcal-scrim" onClick={() => setOv(null)} />
        {ov.kind === 'day' && dayPanel(ov.date)}
        {ov.kind === 'sheet' && sheet(ov)}
        {ov.kind === 'posted' && postedModal(ov)}
      </div>, document.body)}
    </div>
  );
}

// Matches FlowGCApp: Satoshi body, Jost headings, purple #6D55C9, white glass cards.
const CSS = `
.dcal{--ink:#111111;--ink2:#2E2E33;--muted:#5E5E66;--faint:#8A8A93;--line:#E7E8EA;--line2:#EEEFF2;--sunk:#F2F3F5;--accent:#6D55C9;--accent-strong:#5A43B5;--accent-soft:#F1EDFF;--accent-tint:#F8F6FF;--good:#1F6F43;--good-soft:#E7F3EC;--bad:#B42318;--bad-soft:#FCECEA;--money:#9A4A0C;--money-soft:#FBF2E6;
  display:flex;flex-direction:column;gap:18px;color:var(--ink);font-size:14px;line-height:1.45;min-width:0}
.dcal *{box-sizing:border-box}
.dcal h2,.dcal h3,.dcal h4{margin:0;font-family:'Jost','Satoshi',sans-serif;font-weight:600;letter-spacing:-.01em}
.dcal button{font-family:inherit;cursor:pointer}
.dcal button:disabled{cursor:default}
.dcal-ic{display:inline-block;flex:none;background:currentColor;-webkit-mask:var(--ic) center/contain no-repeat;mask:var(--ic) center/contain no-repeat}
.dcal-muted{color:var(--muted);font-size:13px;margin:0}
.dcal-pad{padding:16px}
.dcal-row{display:flex;gap:8px;flex-wrap:wrap}

.dcal-btn{appearance:none;border:1px solid var(--line);background:#FFFFFF;height:40px;padding:0 16px;border-radius:12px;font-size:14px;font-weight:700;color:var(--ink);display:inline-flex;align-items:center;justify-content:center;gap:6px;white-space:nowrap;text-decoration:none;transition:background 150ms ease,border-color 150ms ease,transform 120ms ease}
.dcal-btn:hover{border-color:#CFC8EC}
.dcal-btn:active{transform:scale(.97)}
.dcal-btn.primary{background:linear-gradient(180deg,#7E65D6,#6D55C9);border-color:transparent;color:#FFFFFF;box-shadow:0 1px 2px rgba(17,17,17,.08),0 6px 16px rgba(109,85,201,.24)}
.dcal-btn.primary:hover{background:linear-gradient(180deg,#755CD0,#5A43B5)}
.dcal-btn.ghost{border-color:transparent;background:transparent;color:var(--muted)}
.dcal-btn.ghost:hover{background:var(--sunk);color:var(--ink)}
.dcal-btn.sm{height:32px;padding:0 12px;font-size:13px;border-radius:10px}
.dcal-btn.danger{color:var(--bad)}
.dcal-btn.danger-fill{background:var(--bad);border-color:var(--bad);color:#FFFFFF}
.dcal-btn.wide{width:100%}
.dcal-btn:disabled{opacity:.6}
.dcal-link{appearance:none;border:0;background:none;padding:0;color:var(--accent-strong);font-weight:700;font-size:13px;text-decoration:underline;text-underline-offset:3px}
.dcal-iconbtn{width:34px;height:34px;border-radius:10px;border:1px solid var(--line);background:#FFFFFF;display:grid;place-items:center;color:var(--ink2)}
.dcal-iconbtn:hover{border-color:#CFC8EC}
.dcal :focus-visible{outline:3px solid #7E65D6;outline-offset:2px}

.dcal-tiles{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}
.dcal-tile{appearance:none;text-align:left;background:rgba(255,255,255,.82);border:1px solid rgba(255,255,255,.95);box-shadow:inset 0 1px 0 #FFFFFF,0 1px 2px rgba(17,17,17,.04),0 10px 30px rgba(126,101,214,.07);border-radius:18px;padding:14px 16px;display:flex;flex-direction:column;gap:2px;min-width:0;color:var(--ink);transition:transform 160ms ease}
.dcal-tile:not(:disabled):hover{transform:translateY(-1px)}
.dcal-tile .lb{font-size:13px;font-weight:600;color:var(--muted);display:flex;align-items:center;gap:7px}
.dcal-tile .lb i{width:8px;height:8px;border-radius:50%;background:var(--c);flex:none}
.dcal-tile .v{font-family:'Jost','Satoshi',sans-serif;font-size:26px;font-weight:600;line-height:1.2;font-variant-numeric:tabular-nums;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dcal-tile .s{font-size:13px;color:var(--muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dcal-tile.alert .v{color:var(--bad)}
.dcal-tile.calm .v{color:var(--faint)}

.dcal-layout{display:grid;grid-template-columns:minmax(0,1fr) 300px;gap:18px;align-items:start}
.dcal-box{background:rgba(255,255,255,.88);border:1px solid rgba(255,255,255,.95);box-shadow:inset 0 1px 0 #FFFFFF,0 1px 2px rgba(17,17,17,.04),0 10px 30px rgba(126,101,214,.07);border-radius:20px;overflow:hidden;min-width:0}
.dcal-box-h{display:flex;align-items:center;gap:8px;padding:14px 16px;border-bottom:1px solid var(--line);flex-wrap:wrap}
.dcal-box-h h2{font-size:18px}
.dcal-box-h .grow{margin-right:auto}
.dcal-side{display:flex;flex-direction:column;gap:18px;min-width:0}
.dcal-month{display:flex;align-items:center;gap:6px;margin-right:auto}
.dcal-month h2{min-width:150px;text-align:center}
.dcal-filter{display:inline-flex;align-items:center;gap:4px;background:var(--accent-soft);color:var(--accent-strong);border-radius:999px;padding:4px 4px 4px 12px;font-size:13px;font-weight:700}
.dcal-filter button{appearance:none;border:0;background:transparent;color:inherit;width:24px;height:24px;border-radius:50%;display:grid;place-items:center}
.dcal-filter button:hover{background:rgba(109,85,201,.14)}

.dcal-wk{display:grid;grid-template-columns:repeat(7,minmax(0,1fr))}
.dcal-wk.head div{padding:9px 10px;font-size:12px;color:var(--faint);font-weight:700;letter-spacing:.05em;text-transform:uppercase;border-bottom:1px solid var(--line)}
.dcal-cell{min-height:108px;border-right:1px solid var(--line2);border-bottom:1px solid var(--line2);padding:6px 6px 8px;display:flex;flex-direction:column;gap:4px;cursor:pointer;min-width:0;background:transparent}
.dcal-cell:nth-child(7n){border-right:0}
.dcal-cell:hover{background:rgba(126,101,214,.04)}
.dcal-cell.range{background:var(--accent-tint)}
.dcal-cell.out .dn{color:#B8B9BF}
.dcal-cell .dn{font-size:13px;font-weight:700;width:26px;height:26px;display:grid;place-items:center;border-radius:50%;color:var(--ink2);flex:none;font-variant-numeric:tabular-nums}
.dcal-cell .dn.is-today{background:var(--accent);color:#FFFFFF}
.dcal-cell .flag{font-size:11.5px;font-weight:700;color:var(--accent-strong);display:flex;align-items:center;gap:5px;padding-left:2px}
.dcal-cell .flag::before{content:'';width:7px;height:7px;border-radius:2px;background:var(--accent);transform:rotate(45deg);flex:none}
.dcal-cell .more{font-size:12px;color:var(--muted);padding-left:4px;font-weight:700}

.dcal-chip{--c:var(--accent);--cb:var(--accent-soft);appearance:none;display:flex;align-items:center;gap:5px;width:100%;min-width:0;font-size:12px;line-height:1.25;padding:4px 6px 4px 7px;border-radius:6px;border:0;border-left:3px solid var(--c);background:var(--cb);color:var(--ink2);text-align:left}
.dcal-chip .cn{font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0;flex:1}
.dcal-chip .ct{color:var(--muted);white-space:nowrap;font-variant-numeric:tabular-nums}
.dcal-chip .ok{color:var(--good);font-weight:800}
.dcal-chip.st-posted{--c:var(--good);--cb:var(--good-soft)}
.dcal-chip.st-missed{--c:var(--bad);--cb:var(--bad-soft)}
.dcal-chip.st-draft{--c:var(--faint);--cb:transparent;border:1px dashed #C9CAD0;border-left:3px dashed var(--faint);color:var(--muted)}
.dcal-chip.pay{--c:var(--money);--cb:var(--money-soft)}
.dcal-chip.pay .cn{color:var(--money);font-variant-numeric:tabular-nums}
.dcal-chip:hover{filter:brightness(.97)}

.dcal-legend{display:flex;flex-wrap:wrap;gap:6px 16px;padding:11px 16px;border-top:1px solid var(--line);font-size:12.5px;color:var(--muted)}
.dcal-legend span{display:inline-flex;align-items:center;gap:6px}
.dcal-legend i{width:12px;height:12px;border-radius:3px;background:var(--cb);border-left:3px solid var(--c)}
.dcal-legend i.dash{border:1px dashed #C9CAD0;border-left:3px dashed var(--faint);background:transparent}
.dcal-legend i.flagi{width:8px;height:8px;border:0;border-radius:2px;background:var(--accent);transform:rotate(45deg)}

.dcal-agenda{display:flex;flex-direction:column;gap:16px;padding:14px}
.dcal-agday{display:flex;flex-direction:column;gap:6px}
.dcal-agday h4{font-family:inherit;font-size:13px;font-weight:600;color:var(--muted);display:flex;gap:8px;align-items:baseline}
.dcal-agday h4 b{color:var(--ink);font-size:15px;font-family:'Jost','Satoshi',sans-serif}

.dcal-item{--c:var(--accent);display:flex;flex-direction:column;gap:8px;border:1px solid var(--line);border-radius:12px;padding:11px 12px 11px 15px;position:relative;background:#FFFFFF}
.dcal-item::before{content:'';position:absolute;left:0;top:10px;bottom:10px;width:3px;border-radius:0 3px 3px 0;background:var(--c)}
.dcal-item.c-posted{--c:var(--good)}.dcal-item.c-missed{--c:var(--bad)}.dcal-item.c-draft{--c:var(--faint)}.dcal-item.c-money{--c:var(--money)}
.dcal-item .ih{display:flex;gap:10px;align-items:flex-start}
.dcal-item .tx{flex:1;min-width:0}
.dcal-item .t1{font-weight:700;overflow-wrap:anywhere}
.dcal-item .t2{color:var(--muted);font-size:13px}
.dcal-item .ia{display:flex;gap:6px;flex-wrap:wrap}
.dcal-item.ms{background:var(--accent-tint);border-color:var(--accent-soft)}

.dcal-pill{display:inline-flex;align-items:center;font-size:12px;font-weight:700;padding:2px 8px;border-radius:999px;background:var(--accent-soft);color:var(--accent-strong);white-space:nowrap}
.dcal-pill.posted{background:var(--good-soft);color:var(--good)}
.dcal-pill.missed{background:var(--bad-soft);color:var(--bad)}
.dcal-pill.draft{background:var(--sunk);color:var(--muted)}
.dcal-pill.money{background:var(--money-soft);color:var(--money)}

.dcal-deals{display:flex;flex-direction:column}
.dcal-deal{appearance:none;border:0;border-bottom:1px solid var(--line2);background:transparent;text-align:left;padding:12px 16px;display:flex;flex-direction:column;gap:7px;width:100%;color:var(--ink)}
.dcal-deal:hover{background:rgba(126,101,214,.04)}
.dcal-deal .dh{display:flex;align-items:baseline;gap:8px}
.dcal-deal .bn{font-weight:700;margin-right:auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dcal-deal .pj{font-size:13px;color:var(--muted);margin-top:-5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dcal-deal .prog{display:grid;grid-template-columns:repeat(4,1fr);gap:3px}
.dcal-deal .prog i{height:4px;border-radius:2px;background:var(--line)}
.dcal-deal .prog i.on{background:var(--accent)}
.dcal-deal.all{flex-direction:row;align-items:center;font-weight:700}
.dcal-deal.all .cnt{margin-left:auto;color:var(--muted);font-weight:500;font-size:13px}
.dcal-deal[aria-pressed="true"]{background:var(--accent-tint);box-shadow:inset 3px 0 0 var(--accent)}
.dcal-deals > :last-child{border-bottom:0}
.dcal-dealopen{padding:4px 16px 16px;background:var(--accent-tint);border-bottom:1px solid var(--line2);box-shadow:inset 3px 0 0 var(--accent);display:flex;flex-direction:column;gap:12px}
.dcal-vs{list-style:none;margin:0;padding:0;display:flex;flex-direction:column}
.dcal-vs li{display:grid;grid-template-columns:22px minmax(0,1fr) auto;align-items:center;gap:8px;min-height:34px;position:relative}
.dcal-vs li::before{content:'';position:absolute;left:6px;top:50%;height:100%;width:2px;background:var(--line)}
.dcal-vs li:last-child::before{display:none}
.dcal-vs li.line::before{background:var(--accent)}
.dcal-vs .pt{width:14px;height:14px;border-radius:50%;border:2px solid #CFD0D6;background:#FFFFFF;position:relative;z-index:1}
.dcal-vs li.reached .pt{background:var(--accent);border-color:var(--accent)}
.dcal-vs li.cur .pt{border-color:var(--accent);box-shadow:0 0 0 4px var(--accent-soft)}
.dcal-vs .nm{color:var(--muted)}
.dcal-vs li.reached .nm{color:var(--ink);font-weight:600}
.dcal-vs li.cur .nm{color:var(--ink);font-weight:700}
.dcal-vs .dt{font-size:13px;color:var(--muted);text-align:right;font-variant-numeric:tabular-nums}
.dcal-facts{font-size:13px;color:var(--muted);display:flex;flex-direction:column;gap:3px;border-top:1px solid var(--accent-soft);padding-top:10px}
.dcal-facts b{color:var(--ink2);font-weight:600}

.dcal-empty{padding:40px 20px;text-align:center;display:flex;flex-direction:column;align-items:center;gap:8px;color:var(--accent)}
.dcal-empty h3{font-size:18px;color:var(--ink)}
.dcal-empty p{margin:0 0 8px;color:var(--muted);max-width:40ch}

.dcal-scrim{position:fixed;inset:0;background:rgba(17,17,17,.32);z-index:1000;animation:dcalFade .18s ease}
.dcal-panel{position:fixed;z-index:1001;top:0;right:0;bottom:0;width:min(400px,100%);background:#FFFFFF;box-shadow:0 12px 40px rgba(21,18,43,.14),0 2px 6px rgba(21,18,43,.06);display:flex;flex-direction:column;animation:dcalSlide .22s cubic-bezier(.2,.8,.2,1)}
.dcal-panel-h{display:flex;align-items:center;gap:10px;padding:18px 18px 8px}
.dcal-panel-h h3{font-size:20px;margin-right:auto}
.dcal-panel-b{flex:1;overflow:auto;padding:4px 18px 18px;display:flex;flex-direction:column;gap:18px}
.dcal-grp{display:flex;flex-direction:column;gap:8px}
.dcal-grp h4{font-family:inherit;font-size:12px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:var(--faint)}
.dcal-panel-f{padding:14px 18px;border-top:1px solid var(--line)}
.dcal-modal{position:fixed;z-index:1001;left:50%;top:50%;transform:translate(-50%,-50%);width:min(520px,calc(100% - 32px));max-height:calc(100% - 48px);overflow:auto;background:#FFFFFF;border-radius:20px;box-shadow:0 12px 40px rgba(21,18,43,.14),0 2px 6px rgba(21,18,43,.06);animation:dcalPop .2s cubic-bezier(.2,.8,.2,1)}
.dcal-modal.small{width:min(420px,calc(100% - 32px))}
.dcal-m-h{display:flex;align-items:center;padding:18px 20px 6px;gap:10px}
.dcal-m-h h3{font-size:20px;margin-right:auto}
.dcal-m-b{padding:8px 20px 4px;display:flex;flex-direction:column;gap:16px}
.dcal-m-b p{margin:0;color:var(--muted)}
.dcal-m-b p b{color:var(--ink)}
.dcal-m-f{display:flex;gap:8px;justify-content:flex-end;padding:16px 20px 18px;flex-wrap:wrap}
.dcal-m-f .left{margin-right:auto;display:flex;gap:6px}
.dcal-x{appearance:none;width:34px;height:34px;border-radius:10px;border:0;background:transparent;display:grid;place-items:center;color:var(--muted)}
.dcal-x:hover{background:var(--sunk);color:var(--ink)}

.dcal-f{display:flex;flex-direction:column;gap:6px}
.dcal-f > label,.dcal-f > .lb{font-weight:700;font-size:13.5px}
.dcal-f .hint{color:var(--faint);font-weight:500;font-size:12.5px}
.dcal-f input[type=text],.dcal-f input[type=url],.dcal-f input[type=date],.dcal-f input[type=time],.dcal-f select,.dcal-f textarea{width:100%;height:44px;border:1px solid var(--line);border-radius:12px;padding:0 12px;background:#FFFFFF;font-size:15px;font-weight:600;font-family:inherit;color:var(--ink)}
.dcal-f textarea{height:auto;min-height:76px;padding:10px 12px;resize:vertical;font-weight:500}
.dcal-f input:focus,.dcal-f select:focus,.dcal-f textarea:focus{outline:none;border-color:var(--accent);box-shadow:0 0 0 3px var(--accent-soft)}
.dcal-f .err{color:var(--bad);font-size:13px;font-weight:600}
.dcal-f.bad input{border-color:var(--bad)}
.dcal-f .two{display:grid;grid-template-columns:1.4fr 1fr;gap:10px}
.dcal-opts{display:flex;flex-wrap:wrap;gap:6px}
.dcal-opts label{position:relative}
.dcal-opts input{position:absolute;opacity:0;inset:0;margin:0;cursor:pointer}
.dcal-opts span{display:inline-block;border:1px solid var(--line);border-radius:999px;padding:7px 13px;font-size:13px;font-weight:600;color:var(--ink2)}
.dcal-opts input:checked + span{border-color:var(--accent);background:var(--accent-soft);color:var(--accent-strong)}
.dcal-opts input:focus-visible + span{outline:3px solid #7E65D6;outline-offset:2px}
.dcal-more{border-top:1px solid var(--line);padding-top:12px}
.dcal-more summary{cursor:pointer;font-weight:700;color:var(--muted);list-style:none;display:flex;align-items:center;gap:8px}
.dcal-more summary::-webkit-details-marker{display:none}
.dcal-more summary::before{content:'';width:6px;height:6px;border-right:1.5px solid currentColor;border-bottom:1.5px solid currentColor;transform:rotate(-45deg);transition:transform .15s}
.dcal-more[open] summary::before{transform:rotate(45deg)}
.dcal-more .inner{display:flex;flex-direction:column;gap:14px;padding-top:14px}

@keyframes dcalFade{from{opacity:0}}
@keyframes dcalSlide{from{transform:translateX(24px);opacity:0}}
@keyframes dcalPop{from{opacity:0;transform:translate(-50%,-46%)}}
@keyframes dcalUp{from{transform:translateY(30px);opacity:0}}
@media (prefers-reduced-motion: reduce){.dcal *{animation:none !important;transition:none !important}}

@media (max-width:1180px){.dcal-layout{grid-template-columns:minmax(0,1fr)}}
.dcal.narrow .dcal-tiles{gap:8px}
.dcal.narrow .dcal-tile{padding:10px 12px}
.dcal.narrow .dcal-tile .v{font-size:21px}
.dcal.narrow .dcal-tile .s{display:none}
.dcal.narrow .dcal-month h2{min-width:0;font-size:17px}
@media (max-width:640px){
  .dcal-panel{top:auto;width:100%;max-height:85%;border-radius:20px 20px 0 0;animation-name:dcalUp}
  .dcal-modal,.dcal-modal.small{top:auto;bottom:0;transform:translateX(-50%);width:100%;border-radius:20px 20px 0 0;max-height:92%;animation-name:dcalFade}
}
`;
