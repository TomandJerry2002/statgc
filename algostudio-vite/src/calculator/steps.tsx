import { cleanUrl, hasRaw, stepIssues, toNumber, videoCount, type Answers, type Item } from './answers';
import { Question, StepLayout } from './chrome';
import {
  CHANNELS, DELIVERABLES, DURATIONS, EXCLUSIVITY, EXPERIENCE, NICHES, PERIODS, PRODUCTION, RUSH, TRAVEL, WORK_LEVELS,
} from './options';
import type { ChannelId, DeliverableId } from './pricing/config';
import { inr } from './quote';
import Term from './Term';
import { CheckRow, Chips, ErrorText, MoneyField, NumberField, Quantity, Segmented, SelectionCards, TextField } from './ui';

export interface StepProps { a: Answers; update: (patch: Partial<Answers>) => void; go: (n: number) => void; reached: number }

const NICHE_OPTIONS = NICHES.map((n) => ({ id: n, label: n }));
const has = (issues: string[], text: string) => issues.some((i) => i.includes(text));

// ── Step 1 ─────────────────────────────────────────────────────────────

export function AboutYou({ a, update, go, reached }: StepProps) {
  const issues = stepIssues(a, 1);
  return (
    <StepLayout step={1} reached={reached} go={go} issues={issues} title="Let’s start with you."
      description="Two quick choices, and a few optional details. Your answers stay in this browser.">
      {(tried) => (
        <>
          <Question title="How experienced are you with UGC?" error={tried && !a.exp}>
            <SelectionCards label="Experience" options={EXPERIENCE} value={a.exp} onChange={(exp) => update({ exp })} />
            {tried && !a.exp && <ErrorText>Choose the one that fits you best.</ErrorText>}
          </Question>
          <Question title="What is your main content niche?" error={tried && !a.niche}>
            <Chips label="Content niche" options={NICHE_OPTIONS} value={a.niche} onChange={(niche) => update({ niche })} />
            {tried && !a.niche && <ErrorText>Pick a niche. You can choose Other.</ErrorText>}
          </Question>
          <div className="fg-pair">
            <section className="fg-q tight">
              <label className="fg-ql" htmlFor="collabs">Paid collaborations completed <em>(optional)</em></label>
              <NumberField id="collabs" placeholder="For example, 3" max={4} value={a.collabs} onChange={(collabs) => update({ collabs })} />
            </section>
            <section className="fg-q tight">
              <label className="fg-ql" htmlFor="city">City <em>(optional)</em></label>
              <TextField id="city" maxLength={60} autoComplete="address-level2" placeholder="For example, Pune" value={a.city} onChange={(city) => update({ city })} />
            </section>
          </div>
          <section className="fg-q tight">
            <label className="fg-ql" htmlFor="portfolio">Portfolio or social media link <em>(optional)</em></label>
            <TextField id="portfolio" maxLength={200} inputMode="url" autoComplete="url" placeholder="instagram.com/yourname" invalid={tried && has(issues, 'portfolio')}
              value={a.portfolio} onChange={(portfolio) => update({ portfolio })} />
            {tried && a.portfolio.trim() && !cleanUrl(a.portfolio) && <ErrorText>Check your link, or leave it empty.</ErrorText>}
          </section>
          <section className="fg-q tight">
            <label className="fg-ql" htmlFor="followers">Followers <em>(optional)</em></label>
            <NumberField id="followers" placeholder="For example, 5,000" value={a.followers} onChange={(followers) => update({ followers })} />
            <p className="fg-small fg-muted">UGC is priced on the work, not your audience, so this only counts if you also post the content on your own account.</p>
          </section>
        </>
      )}
    </StepLayout>
  );
}

// ── Step 2 ─────────────────────────────────────────────────────────────

const VIDEO: DeliverableId[] = ['video', 'unboxing', 'testimonial', 'demo', 'lifestyle'];

export function Content({ a, update, go, reached }: StepProps) {
  const issues = stepIssues(a, 2);
  const setItem = (id: DeliverableId, item: Item | null) => {
    const items = { ...a.items };
    if (item) items[id] = item; else delete items[id];
    update({ items });
  };
  return (
    <StepLayout step={2} reached={reached} go={go} issues={issues} title="What are you creating?" description="Choose everything the brand has asked for, and how many of each.">
      {(tried) => (
        <Question>
          {tried && has(issues, 'Select at least one') && <ErrorText>Select at least one thing you’ll create.</ErrorText>}
          {tried && has(issues, 'main content') && <ErrorText>Add the main content too, such as a UGC video or photos.</ErrorText>}
          <ul className="fg-rows">
            {DELIVERABLES.map((d) => {
              const item = a.items[d.id];
              const isVideo = VIDEO.includes(d.id);
              const badSecs = tried && item?.dur === 'custom' && !toNumber(item.seconds);
              return (
                <CheckRow key={d.id} label={d.label} term={d.term && <Term id={d.term as 'raw'} />} checked={!!item}
                  onToggle={() => setItem(d.id, item ? null : { qty: 1, dur: '30', seconds: '' })}>
                  {isVideo && item && (
                    <div className="grow">
                      <span className="lb">How long is each video?</span>
                      <Segmented label={`${d.label} duration`} options={DURATIONS} value={item.dur} onChange={(dur) => setItem(d.id, { ...item, dur })} />
                      {item.dur === 'custom' && (
                        <>
                          <NumberField aria-label="Video length in seconds" placeholder="For example, 90" suffix="seconds" max={3} invalid={badSecs}
                            value={item.seconds} onChange={(seconds) => setItem(d.id, { ...item, seconds })} />
                          {badSecs && <ErrorText>Enter the length in seconds.</ErrorText>}
                        </>
                      )}
                    </div>
                  )}
                  {d.id === 'ownPost' && item && (
                    <div className="grow">
                      <label className="lb" htmlFor="followers-2">Your followers</label>
                      <NumberField id="followers-2" placeholder="For example, 12,000" invalid={tried && !toNumber(a.followers)} value={a.followers} onChange={(followers) => update({ followers })} />
                      {tried && !toNumber(a.followers) && <ErrorText>Add your follower count.</ErrorText>}
                    </div>
                  )}
                  {item && (
                    <div className="line">
                      <span className="lb">{d.ask}</span>
                      <Quantity label={d.ask} value={item.qty} onChange={(qty) => setItem(d.id, { ...item, qty })} />
                    </div>
                  )}
                </CheckRow>
              );
            })}
          </ul>
        </Question>
      )}
    </StepLayout>
  );
}

// ── Step 3 ─────────────────────────────────────────────────────────────

const PROPS_PRESETS = ['', '500', '1000', '2500'];
const PROPS_OPTIONS = [...PROPS_PRESETS.map((n) => ({ id: n || 'none', label: n ? inr(Number(n)) : 'None' })), { id: 'other', label: 'Other amount' }];

export function Production({ a, update, go, reached }: StepProps) {
  const propsChoice = PROPS_PRESETS.includes(a.props) ? a.props || 'none' : 'other';
  return (
    <StepLayout step={3} reached={reached} go={go} title="What goes into making it?"
      description="Tell us how much of the work is yours. “Included” is the usual amount; choose “Extra work” when it takes more.">
      {() => (
        <>
          {PRODUCTION.map((p) => (
            <Question key={p.id} title={p.label} className="fg-prod">
              <Segmented label={p.label} options={WORK_LEVELS} value={a.production[p.id]}
                onChange={(level) => update({ production: { ...a.production, [p.id]: level } })} />
              <p className="fg-muted fg-small">{p.notes[a.production[p.id]]}</p>
            </Question>
          ))}
          <Question title="Props and setup" term={<Term id="props" />}>
            <Chips label="Props and setup" options={PROPS_OPTIONS} value={propsChoice}
              onChange={(v) => update({ props: v === 'none' ? '' : v === 'other' ? (PROPS_PRESETS.includes(a.props) ? '0' : a.props) : v })} />
            {propsChoice === 'other' && <MoneyField label="Props and setup in rupees" value={a.props === '0' ? '' : a.props} onChange={(props) => update({ props: props || '0' })} />}
          </Question>
          <TravelQuestion a={a} update={update} />
        </>
      )}
    </StepLayout>
  );
}

function TravelQuestion({ a, update }: Pick<StepProps, 'a' | 'update'>) {
  return (
    <Question title="Travel or location">
      <Segmented label="Travel" options={TRAVEL} value={a.travel} onChange={(travel) => update({ travel })} />
      {a.travel !== 'none' && (
        <div className="fg-q tight">
          <span className="fg-small fg-muted">Estimated travel or location cost</span>
          <MoneyField label="Travel cost in rupees" value={a.travelAmt} onChange={(travelAmt) => update({ travelAmt })} />
        </div>
      )}
    </Question>
  );
}

// ── Step 4 ─────────────────────────────────────────────────────────────

export function UsageRights({ a, update, go, reached }: StepProps) {
  const issues = stepIssues(a, 4);
  const any = a.channels.length > 0;
  const toggle = (id: ChannelId) => update({ channels: a.channels.includes(id) ? a.channels.filter((x) => x !== id) : [...a.channels, id] });
  return (
    <StepLayout step={4} reached={reached} go={go} issues={issues} title="How will the brand use your content?"
      description="The more places it runs and the longer it stays up, the more it’s worth to the brand.">
      {(tried) => (
        <>
          <Question title="Where can the brand use it?" term={<Term id="usage" />} error={tried && !any}>
            {tried && !any && <ErrorText>Choose at least one. If you’re not sure, choose organic social media.</ErrorText>}
            <ul className="fg-rows">
              {CHANNELS.map((ch) => <CheckRow key={ch.id} label={ch.label} term={<Term id={ch.id} />} checked={a.channels.includes(ch.id)} onToggle={() => toggle(ch.id)} />)}
            </ul>
          </Question>
          <Question title="For how long?" term={<Term id="period" />} error={tried && any && !a.period}>
            <Segmented className="wrap" label="Usage duration" options={PERIODS} value={a.period} disabled={!any} onChange={(period) => update({ period })} />
            {!any && <p className="fg-small fg-muted">Choose where they’ll use it first.</p>}
            {tried && any && !a.period && <ErrorText>Choose how long the brand can use your content.</ErrorText>}
          </Question>
          <Question title="Anything else the brand is asking for?">
            <ul className="fg-rows">
              <CheckRow label="Whitelisting" term={<Term id="whitelisting" />} checked={a.whitelisting} onToggle={() => update({ whitelisting: !a.whitelisting })} />
              <CheckRow label="Editing and repurposing rights" term={<Term id="repurposing" />} checked={a.repurposing} onToggle={() => update({ repurposing: !a.repurposing })} />
              <ExclusivityRow a={a} update={update} />
              <CheckRow label="Raw footage rights" term={<Term id="rawRights" />} checked={a.rawRights} onToggle={() => update({ rawRights: !a.rawRights })}>
                {!hasRaw(a) && <p className="fg-small fg-muted">Add raw footage in Content or Extras, or this won’t be charged.</p>}
              </CheckRow>
            </ul>
          </Question>
        </>
      )}
    </StepLayout>
  );
}

/** Shown in Usage rights and in Extras. Both edit the same answer, so it is only ever charged once. */
function ExclusivityRow({ a, update }: Pick<StepProps, 'a' | 'update'>) {
  return (
    <CheckRow label="Category exclusivity" term={<Term id="exclusivity" />} checked={!!a.excl} onToggle={() => update({ excl: a.excl ? '' : '30' })}>
      <div className="grow"><span className="lb">For how long?</span><Segmented label="Exclusivity period" options={EXCLUSIVITY} value={a.excl} onChange={(excl) => update({ excl })} /></div>
    </CheckRow>
  );
}

// ── Step 5 ─────────────────────────────────────────────────────────────

const IN_CONTENT = 'Already added in Content';
const MAX_EXPENSES = 5;

export function Extras({ a, update, go, reached }: StepProps) {
  const videos = videoCount(a);
  const count = (key: 'revisions' | 'hooks' | 'raw' | 'variations', name: string, ask: string, term: 'revisions' | 'hooks' | 'raw' | 'variations', done?: string | false) => (
    <CheckRow label={name} term={<Term id={term} />} done={done} checked={a[key] > 0} onToggle={() => update({ [key]: a[key] ? 0 : 1 })}>
      <div className="line"><span className="lb">{ask}</span><Quantity label={ask} max={20} value={a[key]} onChange={(n) => update({ [key]: n })} /></div>
    </CheckRow>
  );
  const setExpense = (i: number, patch: Partial<Answers['expenses'][number]>) =>
    update({ expenses: a.expenses.map((e, j) => (j === i ? { ...e, ...patch } : e)) });
  return (
    <StepLayout step={5} reached={reached} go={go} title="Anything else to include?" description="Skip this if the brand hasn’t asked for extras. One round of revisions is already included.">
      {() => (
        <Question>
          <ul className="fg-rows">
            {count('revisions', 'Additional revisions', 'How many extra rounds?', 'revisions')}
            <CheckRow label="Rush delivery" term={<Term id="rush" />} checked={!!a.rush} onToggle={() => update({ rush: a.rush ? '' : '72' })}>
              <div className="grow"><span className="lb">How soon do they need it?</span><Segmented label="Rush delivery" options={RUSH} value={a.rush} onChange={(rush) => update({ rush })} /></div>
            </CheckRow>
            {count('raw', 'Raw footage delivery', 'From how many videos?', 'raw', !!a.items.raw && IN_CONTENT)}
            {count('hooks', 'Additional hooks', 'How many hooks?', 'hooks', !!a.items.hooks && IN_CONTENT)}
            {count('variations', 'Additional video variations', 'How many variations?', 'variations', !videos && 'Needs a video in Content')}
            <ExclusivityRow a={a} update={update} />
            <CheckRow label="Travel expenses" checked={a.travel !== 'none'} onToggle={() => update({ travel: a.travel === 'none' ? 'local' : 'none' })}>
              <div className="grow">
                <span className="lb">Where?</span>
                <Segmented label="Travel" options={TRAVEL.slice(1)} value={a.travel === 'none' ? '' : a.travel} onChange={(travel) => update({ travel })} />
              </div>
              <div><span className="lb">Estimated cost</span><MoneyField label="Travel cost in rupees" value={a.travelAmt} onChange={(travelAmt) => update({ travelAmt })} /></div>
            </CheckRow>
            <CheckRow label="Other production costs" checked={a.expenses.length > 0}
              onToggle={() => update({ expenses: a.expenses.length ? [] : [{ label: '', amount: '' }] })}>
              <div className="grow fg-exp">
                <span className="lb">Studio hire, models, equipment and so on. Passed on at cost.</span>
                {a.expenses.map((e, i) => (
                  <div className="fg-exp-row" key={i}>
                    <TextField id={`exp-${i}`} aria-label={`Cost ${i + 1} description`} maxLength={40} placeholder="What is it for?" value={e.label} onChange={(label) => setExpense(i, { label })} />
                    <MoneyField label={`Cost ${i + 1} in rupees`} value={e.amount} onChange={(amount) => setExpense(i, { amount })} />
                    <button type="button" className="fg-link" onClick={() => update({ expenses: a.expenses.filter((_, j) => j !== i) })}>Remove</button>
                  </div>
                ))}
                {a.expenses.length < MAX_EXPENSES && (
                  <button type="button" className="fg-link" onClick={() => update({ expenses: [...a.expenses, { label: '', amount: '' }] })}>Add another cost</button>
                )}
              </div>
            </CheckRow>
          </ul>
        </Question>
      )}
    </StepLayout>
  );
}
