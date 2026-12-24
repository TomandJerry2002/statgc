import { useEffect, useRef, useState, type ReactNode } from 'react';
import { digits } from './answers';

/* Shared controls for the calculator. Styles: calculator.css (.fg-*). */

const line = { fill: 'none', stroke: 'currentColor', strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true } as const;
export const CheckIcon = () => <svg width="14" height="14" viewBox="0 0 14 14" {...line} stroke="#fff" strokeWidth="2.2"><path d="M2.5 7.4 5.6 10.4 11.5 4" /></svg>;
export const InfoIcon = () => <svg width="20" height="20" viewBox="0 0 20 20" {...line} strokeWidth="1.6"><circle cx="10" cy="10" r="8" /><path d="M10 9.2v4.6M10 6.2v.1" /></svg>;
export const CloseIcon = () => <svg width="14" height="14" viewBox="0 0 14 14" {...line} strokeWidth="1.8"><path d="M2 2l10 10M12 2 2 12" /></svg>;
const MinusIcon = () => <svg width="16" height="16" viewBox="0 0 16 16" {...line} strokeWidth="1.8"><path d="M3 8h10" /></svg>;
const PlusIcon = () => <svg width="16" height="16" viewBox="0 0 16 16" {...line} strokeWidth="1.8"><path d="M3 8h10M8 3v10" /></svg>;

type ButtonProps = { kind?: 'primary' | 'secondary' | 'text'; href?: string; children: ReactNode } & Record<string, unknown>;
const KIND = { primary: 'p', secondary: 's', text: 't' };

/** Primary labels sit in .fg-l, which rolls on hover. Pass href to render a link. */
export function Button({ kind = 'primary', href, children, ...rest }: ButtonProps) {
  const className = `fg-btn ${KIND[kind]}`;
  const body = kind === 'primary' ? <span className="fg-l">{children}</span> : children;
  if (href) return <a className={className} href={href} {...rest}>{body}</a>;
  return <button type="button" className={className} {...rest}>{body}</button>;
}

interface Option<T> { id: T; label: string; note?: string }

export function SelectionCards<T extends string>({ label, options, value, onChange }: { label: string; options: Option<T>[]; value: T | ''; onChange: (v: T) => void }) {
  return (
    <div className="fg-cards" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o.id} type="button" className="fg-card" aria-pressed={value === o.id} onClick={() => onChange(o.id)}>
          <b>{o.label}</b>
          <span>{o.note}</span>
        </button>
      ))}
    </div>
  );
}

export function Chips<T extends string | number>({ label, options, value, onChange }: { label: string; options: Option<T>[]; value: T | ''; onChange: (v: T) => void }) {
  return (
    <div className="fg-chips" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o.id} type="button" className="fg-chip" aria-pressed={value === o.id} onClick={() => onChange(o.id)}>{o.label}</button>
      ))}
    </div>
  );
}

/** Segmented control with a sliding highlight. The CSS finds the selected button by position, so buttons stay direct children (2 to 6). */
export function Segmented<T extends string>({ label, options, value, onChange, disabled = false, className = '' }: {
  label: string; options: Option<T>[]; value: T | '' | undefined; onChange: (v: T) => void; disabled?: boolean; className?: string;
}) {
  return (
    <div className={`fg-seg ${className}`} role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o.id} type="button" aria-pressed={!disabled && value === o.id} disabled={disabled} onClick={() => onChange(o.id)}>{o.label}</button>
      ))}
    </div>
  );
}

export function Quantity({ label, value, onChange, min = 1, max = 50 }: { label: string; value: number; onChange: (n: number) => void; min?: number; max?: number }) {
  return (
    <div className="fg-qty" role="group" aria-label={label}>
      <button type="button" aria-label={`One less: ${label}`} disabled={value <= min} onClick={() => onChange(value - 1)}><MinusIcon /></button>
      <output aria-live="polite">{value}</output>
      <button type="button" aria-label={`One more: ${label}`} disabled={value >= max} onClick={() => onChange(value + 1)}><PlusIcon /></button>
    </div>
  );
}

/** Groups what someone types the Indian way: "150000" → "1,50,000" */
const group = (v: string) => { const d = digits(v); return d ? Number(d).toLocaleString('en-IN') : ''; };

export function NumberField({ value, onChange, max, prefix, suffix, invalid = false, ...rest }: {
  value: string; onChange: (v: string) => void; max?: number; prefix?: string; suffix?: string; invalid?: boolean;
} & Record<string, unknown>) {
  return (
    <div className={`fg-field${invalid ? ' bad' : ''}`}>
      {prefix && <span aria-hidden="true">{prefix}</span>}
      <input type="text" inputMode="numeric" value={group(value)} aria-invalid={invalid || undefined} onChange={(e) => onChange(digits(e.target.value, max))} {...rest} />
      {suffix && <span className="fg-muted" aria-hidden="true">{suffix}</span>}
    </div>
  );
}

export const MoneyField = ({ label, ...rest }: { label: string; value: string; onChange: (v: string) => void } & Record<string, unknown>) =>
  <NumberField prefix="₹" placeholder="0" aria-label={label} {...rest} />;

export function TextField({ id, value, onChange, invalid = false, ...rest }: { id: string; value: string; onChange: (v: string) => void; invalid?: boolean } & Record<string, unknown>) {
  return (
    <div className={`fg-field wide${invalid ? ' bad' : ''}`}>
      <input id={id} type="text" value={value} aria-invalid={invalid || undefined} onChange={(e) => onChange(e.target.value)} {...rest} />
    </div>
  );
}

/** Checkbox row. Children appear underneath while it is selected. "done" shows it as already added in another step. */
export function CheckRow({ label, checked, onToggle, term, done, children }: {
  label: string; checked: boolean; onToggle: () => void; term?: ReactNode; done?: string | false; children?: ReactNode;
}) {
  return (
    <li>
      <div className="fg-row">
        <button type="button" className="fg-check" aria-pressed={checked || !!done} disabled={!!done} onClick={onToggle}>
          <i aria-hidden="true"><CheckIcon /></i>
          {label}
        </button>
        {term}
        {done && <small>{done}</small>}
      </div>
      {checked && !done && children && <div className="fg-more">{children}</div>}
    </li>
  );
}

export const ErrorText = ({ children }: { children: ReactNode }) => <p className="fg-err" role="alert">{children}</p>;

async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Older and in-app browsers
    const el = document.createElement('textarea');
    el.value = text;
    el.setAttribute('readonly', '');
    el.style.cssText = 'position:fixed;opacity:0';
    document.body.append(el);
    el.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch { /* reported below */ }
    el.remove();
    return ok;
  }
}

/** Returns [label, copy]. The label confirms for two seconds, then goes back. copy resolves true when it worked. */
export function useCopy(idle: string): [string, (text: string) => Promise<boolean>] {
  const [label, setLabel] = useState(idle);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const copy = async (text: string) => {
    const ok = await copyText(text);
    setLabel(ok ? 'Copied' : 'Couldn’t copy');
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setLabel(idle), 2000);
    return ok;
  };
  return [label, copy];
}
