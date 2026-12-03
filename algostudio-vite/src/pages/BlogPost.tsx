import '@/index.css';
import { Fragment, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { POSTS, type Block } from '@/content/blog';
import { BlogShell, fmt, jost, mono } from './BlogChrome';
import NotFound from './NotFound';

// flowgc.co/blog/:slug. The post opens with the same ledger line the index shows (filed, topic, read time),
// then reads as a single column. Scripts to copy sit in ruled boxes so they stand apart from the prose.

// **bold** and [link text](/path) inside any block's text. Links to our own pages open in the same tab.
function Inline({ text }: { text: string }) {
  return (
    <>
      {text.split(/(\*\*[^*]+\*\*|\[[^\]]+\]\([^)\s]+\))/).map((part, i) => {
        if (part.startsWith('**')) return <strong key={i} className="font-semibold text-[#111111]">{part.slice(2, -2)}</strong>;
        const link = part.match(/^\[([^\]]+)\]\(([^)\s]+)\)$/);
        if (link) {
          const external = /^https?:/.test(link[2]);
          return (
            <a key={i} href={link[2]} {...(external && { target: '_blank', rel: 'noopener' })}
              className="text-[#5A43B5] underline decoration-[#5A43B5]/40 underline-offset-[3px] transition-colors hover:decoration-[#5A43B5]">
              {link[1]}
            </a>
          );
        }
        return <Fragment key={i}>{part}</Fragment>;
      })}
    </>
  );
}

const prose = 'm-0 text-[18px] leading-[1.7] text-[#2E2E33] [text-wrap:pretty]';

function BlockView({ b }: { b: Block }) {
  if ('h' in b)
    return <h2 className={`${jost} m-0 mt-8 text-[30px] leading-[1.15] font-medium tracking-[-.01em] text-[#111111] [text-wrap:balance]`}>{b.h}</h2>;
  if ('p' in b) return <p className={prose}><Inline text={b.p} /></p>;
  if ('ul' in b)
    return (
      <ul className="m-0 flex flex-col gap-2.5 pl-5 marker:text-[#6D55C9]">
        {b.ul.map((li, i) => (
          <li key={i} className={`${prose} pl-1`}><Inline text={li} /></li>
        ))}
      </ul>
    );
  if ('quote' in b)
    return (
      <blockquote className="m-0 border-l-2 border-[#6D55C9] pl-5 text-[18px] leading-[1.65] font-medium text-[#111111] italic">
        <Inline text={b.quote} />
      </blockquote>
    );
  if ('script' in b)
    return (
      <figure className="m-0 border border-[#E4E4E8]">
        <figcaption className={`${mono} border-b border-[#E4E4E8] bg-[#F7F7F9] px-4 py-2.5 text-[12px] text-[#5A43B5]`}>{b.label}</figcaption>
        <p className="m-0 px-4 py-4 text-[17px] leading-[1.65] text-[#111111]"><Inline text={b.script} /></p>
      </figure>
    );
  return (
    <p className="m-0 mt-4">
      <a href={b.href} className="inline-flex h-12 items-center gap-2 rounded-full bg-[#111111] px-6 text-[15px] font-semibold text-white no-underline transition-colors hover:bg-[#5A43B5]">
        {b.cta} <span aria-hidden="true">→</span>
      </a>
    </p>
  );
}

export default function BlogPost() {
  const { slug } = useParams();
  const post = POSTS.find(p => p.slug === slug);

  useEffect(() => {
    if (post) document.title = post.title + ' · FlowGC';
  }, [post]);

  if (!post) return <NotFound />;

  return (
    <BlogShell back={{ href: '/blog', label: 'All posts' }}>
      <main className="mx-auto w-full max-w-[1120px] flex-1 px-4 pb-24 sm:px-6">
        <article className="mx-auto max-w-[680px]">
          <div className={`${mono} mt-12 flex flex-wrap gap-x-5 gap-y-1 border-y-2 border-[#111111] py-2.5 text-[12px] text-[#5E5E66] md:mt-20`}>
            <span className="text-[#111111]">{fmt(post.filed)}</span>
            <span className="text-[#5A43B5]">{post.topic}</span>
            <span>{post.minutes} min read</span>
          </div>
          <h1 className={`${jost} m-0 mt-8 text-[clamp(36px,5.5vw,56px)] leading-[1.02] font-medium tracking-[-.01em] text-[#111111] [text-wrap:balance]`}>
            {post.title}
          </h1>
          <div className="mt-10 flex flex-col gap-6">
            {post.body.map((b, i) => <BlockView key={i} b={b} />)}
          </div>
        </article>
      </main>
    </BlogShell>
  );
}
