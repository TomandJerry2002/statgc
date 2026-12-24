import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { STEP_COUNT } from './answers';
import { TermProvider } from './Term';
import { track } from './track';
import { Button, ErrorText } from './ui';

export const STEPS = ['About you', 'Content', 'Production', 'Usage rights', 'Extras', 'Review'];

export const Logo = () => (
  <span className="fg-mark"><img src="/assets/logo-as.png" alt="" width="26" height="26" />FlowGC</span>
);

function Brand() {
  return (
    <>
      <a className="fg-logo" href="/" aria-label="FlowGC home"><Logo /></a>
      <span className="fg-product">UGC Rate Calculator</span>
    </>
  );
}

export const Header = ({ children }: { children?: ReactNode }) => <header className="fg-top"><Brand />{children}</header>;

/** Labelled steps on desktop, "Step 2 of 6" with a bar on mobile. Any step already reached can be reopened. */
export function ProgressHeader({ step, reached, go }: { step: number; reached: number; go: (n: number) => void }) {
  return (
    <header className="fg-top steps" style={{ '--n': step } as CSSProperties}>
      <Brand />
      <ol className="fg-prog" aria-label="Progress">
        {STEPS.map((label, i) => {
          const n = i + 1;
          const state = n < step || (n <= reached && n !== step) ? ' done' : n === step ? ' now' : '';
          return (
            <li key={label}>
              <button type="button" className={`fg-prog-i${state}`} disabled={n > reached || n === step} aria-current={n === step ? 'step' : undefined} onClick={() => go(n)}>{label}</button>
            </li>
          );
        })}
      </ol>
      <p className="fg-prog-m">Step {step} of {STEP_COUNT}: <b>{STEPS[step - 1]}</b></p>
    </header>
  );
}

export function Footer() {
  return (
    <footer className="fg-foot">
      <div>
        <span>© {new Date().getFullYear()} FlowGC</span>
        <nav aria-label="Legal"><a href="/privacy">Privacy</a><a href="/terms">Terms</a></nav>
      </div>
    </footer>
  );
}

/**
 * Shared frame for the question steps. children receives "tried": true once Continue was pressed with something missing.
 * After the creator has seen the review once, the main button goes straight back to it.
 */
export function StepLayout({ step, reached, title, description, issues = [], go, children }: {
  step: number; reached: number; title: string; description: string; issues?: string[]; go: (n: number) => void;
  children: (tried: boolean) => ReactNode;
}) {
  const [tried, setTried] = useState(false);
  const form = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const toReview = reached >= STEP_COUNT;

  useEffect(() => { heading.current?.focus({ preventScroll: true }); }, []);

  const next = () => {
    if (!issues.length) {
      track('step_completed', { step });
      return go(toReview ? STEP_COUNT : step + 1);
    }
    setTried(true);
    requestAnimationFrame(() => form.current?.querySelector('.fg-err')?.scrollIntoView({ block: 'center', behavior: 'smooth' }));
    return undefined;
  };

  return (
    <div className="fg">
      <TermProvider>
        <ProgressHeader step={step} reached={reached} go={go} />
        <main className="fg-step">
          <div className="fg-intro">
            <h1 ref={heading} tabIndex={-1}>{title}</h1>
            <p>{description}</p>
          </div>
          <div className="fg-form" ref={form}>{children(tried)}</div>
        </main>
        <div className="fg-bar">
          <div>
            <Button kind="text" onClick={() => go(step - 1)}>Back</Button>
            {tried && issues.length > 0 && <span className="fg-bar-err"><ErrorText>{issues[0]}</ErrorText></span>}
            <Button onClick={next}>{toReview ? 'Back to review' : 'Continue'}</Button>
          </div>
        </div>
      </TermProvider>
    </div>
  );
}

export function Question({ title, term, error, className = '', children }: {
  title?: ReactNode; term?: ReactNode; error?: boolean; className?: string; children: ReactNode;
}) {
  return (
    <section className={`fg-q ${className}${error ? ' bad' : ''}`}>
      {title && <h2 className="fg-ql">{title}{term}</h2>}
      {children}
    </section>
  );
}
