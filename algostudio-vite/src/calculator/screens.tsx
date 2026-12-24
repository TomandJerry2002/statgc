import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { cleanUrl, hasRaw, stepIssues, toNumber, type Answers } from './answers';
import { Footer, Header, Logo, ProgressHeader } from './chrome';
import { DELIVERABLES, DURATIONS, EXCLUSIVITY, EXPERIENCE, PRODUCTION, RUSH, TRAVEL, WORK_LEVELS, label } from './options';
import type { PricingConfig } from './pricing/config';
import { calculate, type Result } from './pricing/engine';
import { inr, longDate, quoteText, rateCard, type CardRate } from './quote';
import type { StepProps } from './steps';
import { TermProvider } from './Term';
import { saveResult, signupUrl, track } from './track';
import { Button, ErrorText, MoneyField, useCopy } from './ui';

// ── Landing ────────────────────────────────────────────────────────────

const CONSIDERS = [
  ['Your content', 'What you’re making, how many and how long.'],
  ['Production', 'Scripting, concepts, filming and editing.'],
  ['Usage rights', 'Where the brand runs it, for how long, and paid ads.'],
  ['Extras and costs', 'Revisions, rush delivery, exclusivity and expenses.'],
];

export function Landing({ go }: { go: (n: number) => void }) {
  return (
    <div className="fg">
      <Header>
        <nav className="fg-nav" aria-label="Main">
          <a href="#what">What it considers</a>
          <a href="/">About FlowGC</a>
        </nav>
      </Header>
      <main>
        <section className="fg-hero">
          <h1>Know what your UGC content is <span className="fg-gold">worth.</span></h1>
          <div className="fg-hero-b">
            <p>Calculate a fair rate for your content, production work, and usage rights. Get a clear starting point before sending your next brand quote.</p>
            <div className="fg-cta">
              <Button onClick={() => { track('calculator_started'); go(1); }}>Calculate my rate</Button>
              <span className="fg-muted fg-small">Free. Built for Indian UGC creators.</span>
            </div>
          </div>
        </section>
        <section className="fg-what" id="what">
          <div>
            <div>
              <h2 className="fg-h2">What goes into your rate</h2>
              <p className="sub">Six short steps. You get a minimum, recommended and premium rate in rupees, with a rate card you can send.</p>
            </div>
            <ul className="fg-led plain">
              {CONSIDERS.map(([t, d]) => <li key={t}><b>{t}</b><p>{d}</p></li>)}
            </ul>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}

// ── Step 6: Review ─────────────────────────────────────────────────────

const YES = (b: boolean) => (b ? 'Yes' : '');

function summary(a: Answers): { step: number; title: string; rows: [string, string][] }[] {
  const items = DELIVERABLES.filter((d) => a.items[d.id]).map((d) => {
    const it = a.items[d.id]!;
    const dur = ['video', 'unboxing', 'testimonial', 'demo', 'lifestyle'].includes(d.id)
      ? `, ${it.dur === 'custom' ? `${toNumber(it.seconds) || '?'} sec` : label(DURATIONS, it.dur)}` : '';
    return [d.label, `${it.qty}${dur}`] as [string, string];
  });
  const costs = [
    toNumber(a.props) ? `Props ${inr(toNumber(a.props))}` : '',
    a.travel !== 'none' ? `${label(TRAVEL, a.travel)} ${inr(toNumber(a.travelAmt))}` : '',
    ...a.expenses.filter((e) => toNumber(e.amount)).map((e) => `${e.label.trim() || 'Other'} ${inr(toNumber(e.amount))}`),
  ].filter(Boolean).join(', ');
  return [
    { step: 1, title: 'About you', rows: [
      ['Experience', label(EXPERIENCE, a.exp)], ['Niche', a.niche],
      ['Paid collaborations', a.collabs], ['City', a.city.trim()], ['Portfolio', cleanUrl(a.portfolio) ? a.portfolio.trim() : ''], ['Followers', a.followers ? toNumber(a.followers).toLocaleString('en-IN') : ''],
    ] },
    { step: 2, title: 'Content', rows: items },
    { step: 3, title: 'Production', rows: [
      ...PRODUCTION.map((p) => [p.label, label(WORK_LEVELS, a.production[p.id])] as [string, string]),
      ['Props, travel and costs', costs],
    ] },
    { step: 4, title: 'Usage rights', rows: [
      ['Where', a.channels.map((c) => ({ organic: 'Organic social', paid: 'Paid ads', website: 'Website', ecommerce: 'E-commerce pages', email: 'Email' })[c]).join(', ')],
      ['How long', a.period ? ({ '30': '30 days', '60': '60 days', '90': '90 days', '6m': '6 months', '12m': '12 months', perpetual: 'Perpetual' })[a.period] : ''],
      ['Whitelisting', YES(a.whitelisting)], ['Repurposing rights', YES(a.repurposing)], ['Raw footage rights', YES(a.rawRights)],
      ['Category exclusivity', a.excl ? label(EXCLUSIVITY, a.excl) : ''],
    ] },
    { step: 5, title: 'Extras', rows: [
      ['Extra revisions', a.revisions ? String(a.revisions) : ''], ['Rush delivery', a.rush ? label(RUSH, a.rush) : ''],
      ['Extra hooks', !a.items.hooks && a.hooks ? String(a.hooks) : ''], ['Raw footage', !a.items.raw && a.raw ? `From ${a.raw} video${a.raw > 1 ? 's' : ''}` : ''],
      ['Video variations', a.variations ? String(a.variations) : ''],
    ] },
  ];
}

export function Review({ a, go, reached }: StepProps) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { heading.current?.focus({ preventScroll: true }); }, []);
  const issues = [1, 2, 4].flatMap((s) => stepIssues(a, s).map((m) => ({ step: s, m })));
  const warnings = a.rawRights && !hasRaw(a) ? ['You chose raw footage rights, but no raw footage is being delivered, so it won’t be charged.'] : [];
  const calc = () => {
    if (issues.length) return;
    track('step_completed', { step: 6 });
    track('calculator_completed');
    go(7);
  };
  return (
    <div className="fg">
      <TermProvider>
        <ProgressHeader step={6} reached={reached} go={go} />
        <main className="fg-step">
          <div className="fg-intro">
            <h1 ref={heading} tabIndex={-1}>Check your answers.</h1>
            <p>Edit anything that’s not right, then see your rate.</p>
          </div>
          <div className="fg-form">
            {issues.map((i) => (
              <div className="fg-fix" key={i.m}><ErrorText>{i.m}</ErrorText><Button kind="text" onClick={() => go(i.step)}>Fix</Button></div>
            ))}
            {warnings.map((w) => <p className="fg-small fg-muted" key={w}>{w}</p>)}
            {summary(a).map((s) => {
              const rows = s.rows.filter(([, v]) => v);
              return (
                <section className="fg-sum" key={s.title}>
                  <div className="fg-sum-h">
                    <h2>{s.title}</h2>
                    <Button kind="text" onClick={() => go(s.step)} aria-label={`Edit ${s.title}`}>Edit</Button>
                  </div>
                  {rows.length ? (
                    <dl>{rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
                  ) : <p className="fg-muted fg-small">Nothing added.</p>}
                </section>
              );
            })}
          </div>
        </main>
        <div className="fg-bar">
          <div>
            <Button kind="text" onClick={() => go(5)}>Back</Button>
            <Button onClick={calc} disabled={issues.length > 0}>Calculate my rate</Button>
          </div>
        </div>
      </TermProvider>
    </div>
  );
}

// ── Results ────────────────────────────────────────────────────────────

export function useResult(a: Answers, config: PricingConfig): Result {
  return useMemo(() => calculate(a, config, toNumber(a.floor)), [a, config]);
}

export function Results({ a, update, go, config, restart }: StepProps & { config: PricingConfig; restart: () => void }) {
  const r = useResult(a, config);
  const [copyLabel, copy] = useCopy('Copy quote');
  const rec = inr(r.recommended);

  // One results_viewed per visit; a result is stored again only when the price changes.
  useEffect(() => { track('results_viewed'); }, []);
  const saved = useRef('');
  useEffect(() => {
    const sig = `${r.version}|${r.min}|${r.recommended}|${r.premium}`;
    if (sig === saved.current) return undefined;
    const t = setTimeout(() => { saved.current = sig; saveResult(a, r); }, 800); // waits while the minimum is being typed
    return () => clearTimeout(t);
  }, [a, r]);

  const onCopy = async () => { if (await copy(quoteText(a, r))) track('quote_copied'); };

  return (
    <div className="fg">
      <Header />
      <main>
        <section className="fg-res">
          <div className="fg-res-top">
            <div>
              <h1>Your estimated UGC rates</h1>
              <p className="fg-rec-l">Recommended rate</p>
              <strong className="fg-num big" style={{ '--len': rec.length } as React.CSSProperties}>{rec}</strong>
            </div>
            <div className="fg-acts">
              <Button onClick={() => go(8)}>Download rate card</Button>
              <Button kind="secondary" onClick={onCopy}><span aria-live="polite">{copyLabel}</span></Button>
              <div className="fg-acts-t">
                <Button kind="text" onClick={() => go(6)}>Edit answers</Button>
                <Button kind="text" onClick={restart}>Calculate again</Button>
              </div>
            </div>
          </div>
          <dl className="fg-range">
            <div><dt>Minimum rate</dt><dd className="fg-num">{inr(r.min)}</dd><dd className="why">{r.floor ? 'Your own minimum for this project.' : 'The lowest you should consider accepting.'}</dd></div>
            <div className="rec"><dt>Recommended rate</dt><dd className="fg-num">{rec}</dd><dd className="why">A fair price for this scope.</dd></div>
            <div><dt>Premium rate</dt><dd className="fg-num">{inr(r.premium)}</dd><dd className="why">For bigger brands, wider use or when you’re in demand.</dd></div>
          </dl>
          <div className="fg-floor">
            <label htmlFor="floor">Your own minimum <span className="fg-muted">(optional)</span></label>
            <MoneyField id="floor" label="Your own minimum in rupees" placeholder="The least you’d accept" value={a.floor} onChange={(floor) => update({ floor })} />
            {r.floorAboveRecommended && <p className="fg-small fg-muted">That’s above our suggestion, so your recommended and premium rates have moved up to match.</p>}
          </div>
          <div className="fg-split">
            <div>
              <h2 className="fg-h2">Why this rate</h2>
              {r.reasons.map((s) => <p key={s}>{s}</p>)}
            </div>
            <ul className="fg-led">
              {r.parts.map((p) => (
                <li key={p.id}><b>{p.label}</b><span className="amt">{inr(p.amount)}</span><p>{p.notes.length ? capitaliseList(p.notes) : 'None added'}</p></li>
              ))}
              <li className="sum"><b>Recommended rate</b><span className="amt">{rec}</span></li>
            </ul>
          </div>
          <p className="fg-disc">These are estimated pricing suggestions based on your selected requirements, not guaranteed market rates. Your final quote should reflect your experience, costs, and agreement with the brand.</p>
        </section>
        <section className="fg-deal">
          <div>
            <div>
              <Logo />
              <h2 className="fg-h2">Got your rate? Now manage your brand deals.</h2>
              <p className="sub">Track your collaborations, invoices, usage rights, and payments in one place.</p>
              <Button href={signupUrl()} onClick={() => track('cta_clicked')}>Explore FlowGC</Button>
            </div>
            <div className="fg-pay" role="group" aria-label="Example of this quote as a deal in FlowGC">
              <div><b>This quote as a deal</b><b>{rec}</b></div>
              <div className="bar" aria-hidden="true"><i /><i /></div>
              <div className="ln"><span className="fg-muted">Advance, 50%</span><span>{inr(Math.round(r.recommended / 2))}</span></div>
              <div className="ln"><span className="fg-muted">Final, on delivery</span><span>{inr(r.recommended - Math.round(r.recommended / 2))}</span></div>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}

const capitaliseList = (notes: string[]) => {
  const s = notes.length < 2 ? notes.join('') : `${notes.slice(0, -1).join(', ')} and ${notes[notes.length - 1]}`;
  return s[0].toUpperCase() + s.slice(1);
};

// ── Rate card ──────────────────────────────────────────────────────────

const CARD_WIDTH = 794;
const loadPdf = () => import('./pdf');
const RATE_OPTIONS: { id: CardRate; label: string }[] = [
  { id: 'recommended', label: 'Recommended' }, { id: 'premium', label: 'Premium' }, { id: 'min', label: 'Minimum' },
];

/** Shrinks the A4 card to fit narrow screens. */
function useCardScale(): [React.RefObject<HTMLElement | null>, number] {
  const ref = useRef<HTMLElement>(null);
  const [zoom, setZoom] = useState(1);
  useLayoutEffect(() => {
    const el = ref.current!;
    const fit = () => {
      const s = getComputedStyle(el);
      setZoom(Math.min(1, (el.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight)) / CARD_WIDTH));
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, zoom];
}

export function RateCardScreen({ a, update, go, config }: StepProps & { config: PricingConfig }) {
  const r = useResult(a, config);
  const [rate, setRate] = useState<CardRate>('recommended');
  const [copyLabel, copy] = useCopy('Copy quote');
  const [main, zoom] = useCardScale();
  const [status, setStatus] = useState<'idle' | 'busy' | 'error'>('idle');

  // Fetch the PDF code while they look at the preview, so the download starts straight away
  useEffect(() => { loadPdf().catch(() => {}); }, []);

  const download = async () => {
    setStatus('busy');
    try {
      const { downloadRateCard } = await loadPdf();
      await downloadRateCard(rateCard(a, r, rate));
      track('rate_card_downloaded', { props: { rate } });
      setStatus('idle');
    } catch (e) {
      console.error(e);
      setStatus('error');
    }
  };
  const onCopy = async () => { if (await copy(quoteText(a, r, rate))) track('quote_copied', { props: { rate } }); };

  return (
    <div className="fg">
      <Header><div className="fg-top-end"><Button kind="text" onClick={() => go(7)}>Back to my rates</Button></div></Header>
      <main className="fg-prev" ref={main as React.RefObject<HTMLElement>}>
        <aside>
          <h1>Your rate card, ready to send</h1>
          <div>
            <label htmlFor="creator-name">Your name <span className="fg-muted">(optional)</span></label>
            <div className="fg-field"><input id="creator-name" type="text" autoComplete="name" maxLength={40} placeholder="Add your name" value={a.name} onChange={(e) => update({ name: e.target.value })} /></div>
          </div>
          <div>
            <span className="fg-lbl" id="rate-lbl">Rate to show the brand</span>
            <div className="fg-rates" role="radiogroup" aria-labelledby="rate-lbl">
              {RATE_OPTIONS.map((o) => (
                <button key={o.id} type="button" role="radio" aria-checked={rate === o.id} onClick={() => setRate(o.id)}>
                  <span>{o.label}</span><b>{inr(r[o.id])}</b>
                </button>
              ))}
            </div>
            <p className="fg-small fg-muted" style={{ marginTop: 10 }}>Only this one price appears on the card. Your other rates and the breakdown stay private.</p>
          </div>
          <div className="acts">
            <Button onClick={download} disabled={status === 'busy'}>{status === 'busy' ? 'Preparing PDF…' : 'Download PDF'}</Button>
            <Button kind="secondary" onClick={onCopy}><span aria-live="polite">{copyLabel}</span></Button>
          </div>
          {status === 'error' && <ErrorText>The PDF didn’t download. Try again, or open this page in Chrome or Safari.</ErrorText>}
        </aside>
        <div className="fg-paper" style={{ zoom }}><RateCard a={a} r={r} rate={rate} /></div>
      </main>
    </div>
  );
}

/** On-screen A4 preview. pdf.tsx draws the same layout, so change both together. */
function RateCard({ a, r, rate }: { a: Answers; r: Result; rate: CardRate }) {
  const c = rateCard(a, r, rate);
  return (
    <article className="rc">
      <header className="rc-head">
        <div className="rc-top"><Logo /><span>{longDate()}</span></div>
        <h2 className="rc-name">{c.heading}</h2>
        <p className="rc-sub">{c.sub}</p>
      </header>
      <div className="rc-body">
      <section className="rc-row first">
        <h3>Deliverables</h3>
        <div>{c.deliverables.map((d) => <p key={d.label} className="rc-line"><span>{d.label[0].toUpperCase() + d.label.slice(1)}</span><span className="dim">{d.detail}</span></p>)}</div>
      </section>
      <section className="rc-row">
        <h3>Usage rights</h3>
        <div>
          <p className="rc-line"><span>{c.usage}</span></p>
          {c.addOns.map((x) => <p key={x} className="rc-note">{x}</p>)}
        </div>
      </section>
      {c.services.length > 0 && (
        <section className="rc-row">
          <h3>Also included</h3>
          <div>{c.services.map((x) => <p key={x} className="rc-line"><span>{x}</span></p>)}</div>
        </section>
      )}
      </div>
      <div className="rc-total">
        <p>Project quote</p>
        <strong>{inr(c.total)}</strong>
      </div>
      <div className="rc-foot"><span>One round of revisions included. Usage beyond this period can be renewed for a fee.</span><span>Made with FlowGC · flowgc.co</span></div>
    </article>
  );
}
