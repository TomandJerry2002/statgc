import '@/index.css';
import { useState } from 'react';
import { POSTS, TOPICS, type Topic } from '@/content/blog';

// flowgc.co/blog: posts are filed like entries in a ledger (date, topic, title, read time),
// the same way a payment record reads in the app. With nothing filed, the page is a blank ruled sheet.

const mono = "font-['IBM_Plex_Mono',ui-monospace,monospace]";
const jost = "font-['Jost','Satoshi',sans-serif]";
const cols = 'md:grid md:grid-cols-[120px_120px_minmax(0,1fr)_72px] md:gap-6';

const fmt = (iso: string) =>
  new Date(iso + 'T00:00:00').toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });

export default function Blog() {
  const [topic, setTopic] = useState<Topic | 'All'>('All');
  const posts = [...POSTS].sort((a, b) => b.filed.localeCompare(a.filed));
  const shown = topic === 'All' ? posts : posts.filter(p => p.topic === topic);
  const count = (t: Topic | 'All') => (t === 'All' ? posts.length : posts.filter(p => p.topic === t).length);
  const latest = posts[0]?.filed;

  return (
    <div className="flex min-h-dvh flex-col bg-white font-sans text-[#2E2E33] antialiased">
      <header className="sticky top-0 z-10 border-b border-[#E4E4E8] bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1120px] items-center justify-between gap-4 px-6 py-[18px]">
          <a href="/" aria-label="FlowGC home" className="flex items-center gap-2.5 font-['Bricolage_Grotesque',sans-serif] text-[22px] font-semibold tracking-[-.02em] text-[#111111] no-underline">
            <img src="/assets/logo-as.png" alt="" className="block h-auto w-[26px]" />
            FlowGC
          </a>
          <a href="/" className="inline-flex h-10 items-center rounded-full border-[1.5px] border-[#E4E4E8] px-4 text-sm font-semibold text-[#111111] no-underline transition-colors hover:border-[#111111]">
            Back to site
          </a>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1120px] flex-1 px-4 pb-24 sm:px-6">
        {/* Masthead: title and standfirst sit on a heavy rule, like the top of a ledger page */}
        <section className="grid gap-6 pt-16 pb-8 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] md:items-end md:gap-12 md:pt-24">
          <h1 className={`${jost} m-0 text-[clamp(44px,7vw,88px)] leading-[.95] font-medium tracking-[-.01em] text-[#111111] [text-wrap:balance]`}>
            Notes on getting paid
          </h1>
          <p className="m-0 max-w-[380px] text-[17px] leading-[1.55] font-medium text-[#5E5E66] [text-wrap:pretty]">
            Rates, payment terms, GST and TDS, and what to do when a brand pays late. Written for creators in India.
          </p>
        </section>
        <div className={`${mono} flex flex-wrap items-center justify-between gap-x-6 gap-y-1 border-y-2 border-[#111111] py-2.5 text-[12px] text-[#111111]`}>
          <span>FlowGC Journal</span>
          <span className="text-[#5E5E66]">
            {posts.length} {posts.length === 1 ? 'entry' : 'entries'} · Last filed {latest ? fmt(latest) : '—'}
          </span>
        </div>

        {/* Topic index: filters the ledger, with a running count per topic */}
        <nav aria-label="Topics" className="-mx-4 mt-8 overflow-x-auto border-b border-[#E4E4E8] px-4 sm:mx-0 sm:px-0">
          <div className="flex w-max gap-1">
            {(['All', ...TOPICS] as const).map(t => {
              const on = t === topic;
              return (
                <button
                  key={t}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setTopic(t)}
                  className={`relative -mb-px flex cursor-pointer items-baseline gap-2 border-0 border-b-2 bg-transparent px-3 pt-2 pb-3 text-[15px] font-semibold transition-colors ${on ? 'border-[#6D55C9] text-[#111111]' : 'border-transparent text-[#5E5E66] hover:text-[#111111]'}`}
                >
                  {t}
                  <span className={`${mono} text-[11px] font-medium ${on ? 'text-[#6D55C9]' : 'text-[#86868E]'}`}>{count(t)}</span>
                </button>
              );
            })}
          </div>
        </nav>

        {/* The ledger */}
        <section aria-label="Posts" className="mt-6">
          <div className={`${mono} ${cols} hidden border-b border-[#111111] pb-2 text-[11px] tracking-[.06em] text-[#5E5E66] uppercase md:grid`}>
            <span>Filed</span>
            <span>Topic</span>
            <span>Title</span>
            <span className="text-right">Read</span>
          </div>

          {shown.length > 0 ? (
            <ol className="m-0 list-none p-0">
              {shown.map(p => (
                <li key={p.slug} className="border-b border-[#E4E4E8]">
                  <a href={`/blog/${p.slug}`} className={`${cols} group block py-6 text-inherit no-underline hover:no-underline`}>
                    <span className={`${mono} text-[13px] text-[#5E5E66]`}>{fmt(p.filed)}</span>
                    <span className={`${mono} text-[13px] text-[#5A43B5] max-md:ml-3`}>{p.topic}</span>
                    <span className="mt-2 flex flex-col gap-1.5 md:mt-0">
                      <span className={`${jost} text-[24px] leading-[1.15] font-medium text-[#111111] group-hover:text-[#5A43B5]`}>{p.title}</span>
                      <span className="text-[15px] leading-[1.5] font-medium text-[#5E5E66]">{p.summary}</span>
                    </span>
                    <span className={`${mono} text-[13px] text-[#5E5E66] max-md:mt-2 max-md:block md:text-right`}>{p.minutes} min</span>
                  </a>
                </li>
              ))}
            </ol>
          ) : (
            <EmptySheet topic={topic} />
          )}
        </section>
      </main>

      <footer className="border-t border-[#E4E4E8]">
        <div className="mx-auto flex max-w-[1120px] flex-wrap items-center justify-between gap-4 px-6 py-7">
          <div className="flex items-center gap-2.5">
            <img src="/assets/logo-as.png" alt="" className="block h-auto w-[22px]" />
            <span className="text-[13px] font-medium text-[#5E5E66]">© 2026 FlowGC</span>
          </div>
          <nav aria-label="Site" className="flex flex-wrap gap-x-5 gap-y-2 text-[13px] font-medium">
            <a href="/" className="text-[#5E5E66]">Home</a>
            <a href="/blog" aria-current="page" className="text-[#111111]">Blog</a>
            <a href="/privacy" className="text-[#5E5E66]">Privacy</a>
            <a href="/terms" className="text-[#5E5E66]">Terms</a>
            <a href="/data" className="text-[#5E5E66]">Data collection</a>
          </nav>
        </div>
      </footer>
    </div>
  );
}

// A blank ruled sheet: the first line says nothing is filed, the rest are empty rules that fade out.
function EmptySheet({ topic }: { topic: Topic | 'All' }) {
  return (
    <div>
      <div className={`${cols} border-b border-[#E4E4E8] py-6`}>
        <span className={`${mono} hidden text-[13px] text-[#86868E] md:block`}>—</span>
        <span className={`${mono} text-[13px] text-[#86868E] ${topic === 'All' ? 'hidden md:block' : ''}`}>{topic === 'All' ? '—' : topic}</span>
        <span className="mt-2 flex flex-col gap-1.5 md:mt-0">
          <span className={`${jost} text-[24px] leading-[1.15] font-medium text-[#111111]`}>
            {topic === 'All' ? 'Nothing filed yet' : `Nothing filed under ${topic} yet`}
          </span>
          <span className="text-[15px] leading-[1.5] font-medium text-[#5E5E66]">The first note will be filed on this line.</span>
        </span>
        <span className="hidden md:block" />
      </div>
      {[0.7, 0.5, 0.32, 0.18].map(o => (
        <div key={o} aria-hidden="true" className="h-[76px] border-b border-[#E4E4E8]" style={{ opacity: o }} />
      ))}
    </div>
  );
}
