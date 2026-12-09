import type { ReactNode } from 'react';

// Shared by /blog and /blog/:slug: fonts, the sticky header and the site footer.

export const mono = "font-['IBM_Plex_Mono',ui-monospace,monospace]";
export const jost = "font-['Jost','Satoshi',sans-serif]";

export const fmt = (iso: string) =>
  new Date(iso + 'T00:00:00Z').toLocaleDateString('en-IN', { timeZone: 'UTC', day: '2-digit', month: 'short', year: 'numeric' });

export function BlogShell({ back, children }: { back: { href: string; label: string }; children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-white font-sans text-[#2E2E33] antialiased">
      <header className="sticky top-0 z-10 border-b border-[#E4E4E8] bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1120px] items-center justify-between gap-4 px-6 py-[18px]">
          <a href="/" aria-label="FlowGC home" className="flex items-center gap-2.5 font-['Bricolage_Grotesque',sans-serif] text-[22px] font-semibold tracking-[-.02em] text-[#111111] no-underline">
            <img src="/assets/logo-as.png" alt="" className="block h-auto w-[26px]" />
            FlowGC
          </a>
          <a href={back.href} className="inline-flex h-10 items-center rounded-full border-[1.5px] border-[#E4E4E8] px-4 text-sm font-semibold text-[#111111] no-underline transition-colors hover:border-[#111111]">
            {back.label}
          </a>
        </div>
      </header>

      {children}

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
