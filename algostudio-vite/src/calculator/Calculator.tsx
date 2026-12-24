import { useCallback, useEffect, useState } from 'react';
import { EMPTY_ANSWERS, firstIncomplete, STEP_COUNT, type Answers } from './answers';
import { DEFAULT_CONFIG, type PricingConfig } from './pricing/config';
import { Landing, RateCardScreen, Results, Review } from './screens';
import { AboutYou, Content, Extras, Production, UsageRights } from './steps';
import { loadConfig, newSession, readRef, track } from './track';
import './calculator.css';

/*
 * /calculator: the public UGC rate calculator. No sign-in.
 * Screens: 0 landing, 1–5 questions, 6 review, 7 results, 8 rate card.
 * Each screen is a history entry, so the phone's back button goes back a step instead of leaving.
 * Answers stay in this browser tab (sessionStorage), so a refresh doesn't lose them.
 */

const STORAGE_KEY = 'flowgc-rate-calculator';
const STEPS = [AboutYou, Content, Production, UsageRights, Extras];

interface Saved { answers: Answers; reached: number }

function load(): Saved | null {
  try {
    const s = JSON.parse(sessionStorage.getItem(STORAGE_KEY) || 'null');
    if (!s?.answers) return null;
    return { answers: { ...EMPTY_ANSWERS, ...s.answers, production: { ...EMPTY_ANSWERS.production, ...s.answers.production } }, reached: Number(s.reached) || 0 };
  } catch { return null; }
}

/** Results and the rate card need complete answers; send anyone who lands there early back to what's missing. */
function allowed(step: number, a: Answers, reached: number) {
  if (step <= 0) return 0;
  const need = firstIncomplete(a);
  if (step > STEP_COUNT && need) return need;
  return Math.min(step, Math.max(1, reached), 8);
}

export default function Calculator() {
  const [saved] = useState(load);
  const [answers, setAnswers] = useState<Answers>(saved?.answers ?? EMPTY_ANSWERS);
  const [reached, setReached] = useState(saved?.reached ?? 0);
  const [step, setStep] = useState(() => (saved ? allowed(Number(history.state?.calc) || 0, saved.answers, saved.reached) : 0));
  const [config, setConfig] = useState<PricingConfig>(DEFAULT_CONFIG);

  useEffect(() => {
    document.title = 'UGC Rate Calculator for Indian creators · FlowGC';
    track('page_viewed', { props: { path: location.pathname } });
    if (readRef()) track('referral_recorded');
    let alive = true;
    loadConfig().then((c) => { if (alive) setConfig(c); });
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    try { sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ answers, reached })); } catch { /* private mode */ }
  }, [answers, reached]);

  // history.state keeps React Router's own keys, so the router doesn't treat a step change as a new page.
  useEffect(() => {
    history.replaceState({ ...history.state, calc: step }, '');
    const onPop = (e: PopStateEvent) => setStep(Number(e.state?.calc) || 0);
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const go = useCallback((next: number) => {
    history.pushState({ ...history.state, calc: next }, '');
    setStep(next);
    setReached((r) => Math.max(r, next));
  }, []);

  useEffect(() => { window.scrollTo(0, 0); }, [step]);

  const update = useCallback((patch: Partial<Answers>) => setAnswers((a) => ({ ...a, ...patch })), []);

  const restart = useCallback(() => {
    newSession();
    setAnswers(EMPTY_ANSWERS);
    setReached(1);
    track('calculator_started');
    if (readRef()) track('referral_recorded');
    history.pushState({ ...history.state, calc: 1 }, '');
    setStep(1);
  }, []);

  const props = { a: answers, update, go, reached };
  if (step === 0) return <Landing go={go} />;
  if (step <= STEPS.length) { const S = STEPS[step - 1]; return <S key={step} {...props} />; }
  if (step === STEP_COUNT) return <Review {...props} />;
  if (step === 7) return <Results {...props} config={config} restart={restart} />;
  return <RateCardScreen {...props} config={config} />;
}
