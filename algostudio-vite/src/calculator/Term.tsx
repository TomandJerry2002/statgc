import { createContext, useContext, useEffect, useId, useMemo, useState, type PointerEvent, type ReactNode } from 'react';
import { CloseIcon, InfoIcon } from './ui';

/** Plain-language explanations shown by the information icons: [title, text]. */
export const TERMS = {
  usage: ['Usage rights', 'Usage rights determine where and how long a brand can use the content you create.'],
  organic: ['Organic usage', 'When a brand posts your content on its own social media without paying to promote it.'],
  paid: ['Paid usage', 'When a brand uses your content in advertisements, such as Instagram or YouTube ads.'],
  website: ['Website usage', 'When a brand puts your content on its own website, such as the home page or a landing page.'],
  ecommerce: ['E-commerce product pages', 'When your content appears on product listings, on the brand’s store or on marketplaces like Amazon, Flipkart, Nykaa or Myntra.'],
  email: ['Email marketing', 'When a brand uses your content in its emails or newsletters.'],
  period: ['Usage duration', 'How long the brand can keep using your content. After this, they need to pay you again to keep using it.'],
  whitelisting: ['Whitelisting', 'When a brand receives permission to run advertisements through your social media account or creator identity.'],
  repurposing: ['Editing and repurposing', 'When a brand can cut, edit or remix your content into new versions, such as shorter ads or different formats.'],
  exclusivity: ['Exclusivity', 'When you agree not to create content for competing brands for a specific period.'],
  raw: ['Raw footage', 'The original, unedited video clips recorded during production.'],
  rawRights: ['Raw footage rights', 'Permission for the brand to edit and use your raw clips themselves. Only charged when you deliver raw footage.'],
  hooks: ['Hooks', 'Different openings for the same video, so a brand can test which one works best.'],
  variations: ['Video variations', 'Extra versions of a video, such as a different length, format or call to action.'],
  ownPost: ['Posting on your account', 'When you also publish the content to your own followers. This is the only part of your rate your follower count affects.'],
  revisions: ['Revisions', 'Changes a brand asks for after you deliver. One round is usually included.'],
  rush: ['Rush delivery', 'When the brand needs the content faster than your usual turnaround.'],
  props: ['Props and setup', 'What you spend to make the content, such as props, backdrops or outfits. It’s passed on at cost.'],
} satisfies Record<string, [string, string]>;

export type TermId = keyof typeof TERMS;

interface Open { id: string; pinned: boolean; up: boolean }
const CLOSED: Open = { id: '', pinned: false, up: false };
const TermContext = createContext<{ open: Open; setOpen: (o: Open) => void }>({ open: CLOSED, setOpen: () => {} });

/** Keeps one explanation open at a time. Tapping anywhere else, or Escape, closes it. */
export function TermProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(CLOSED);
  useEffect(() => {
    if (!open.id) return undefined;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(CLOSED); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open.id]);
  const value = useMemo(() => ({ open, setOpen }), [open]);
  return (
    <TermContext.Provider value={value}>
      {open.pinned && <button type="button" className="fg-scrim" tabIndex={-1} aria-label="Close explanation" onClick={() => setOpen(CLOSED)} />}
      {children}
    </TermContext.Provider>
  );
}

// Opens upwards when there isn't room below
const nearBottom = (el: Element) => el.getBoundingClientRect().bottom > window.innerHeight - 250;

/** Information icon: hover on desktop, tap on mobile, Enter or Space on a keyboard. */
export default function Term({ id }: { id: TermId }) {
  const { open, setOpen } = useContext(TermContext);
  const [title, text] = TERMS[id];
  const key = useId();
  const isOpen = open.id === key;
  const mouse = (e: PointerEvent) => e.pointerType === 'mouse' && !open.pinned;
  return (
    <span
      className="fg-tip"
      onPointerEnter={(e) => mouse(e) && setOpen({ id: key, pinned: false, up: nearBottom(e.currentTarget) })}
      onPointerLeave={(e) => mouse(e) && setOpen(CLOSED)}
    >
      <button
        type="button"
        className="fg-i"
        aria-label={`What does ${title.toLowerCase()} mean?`}
        aria-expanded={isOpen}
        aria-describedby={isOpen ? key + 'pop' : undefined}
        onClick={(e) => setOpen(isOpen && open.pinned ? CLOSED : { id: key, pinned: true, up: nearBottom(e.currentTarget) })}
      >
        <InfoIcon />
      </button>
      {isOpen && (
        <span className={`fg-pop${open.up ? ' up' : ''}`} role="tooltip" id={key + 'pop'}>
          <b>{title}</b>
          <span>{text}</span>
          <button type="button" aria-label="Close" onClick={() => setOpen(CLOSED)}><CloseIcon /></button>
        </span>
      )}
    </span>
  );
}
