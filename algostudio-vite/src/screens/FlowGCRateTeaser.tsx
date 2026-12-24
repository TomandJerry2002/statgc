// Website section: points creators to the free rate calculator at /calculator.
// The example rates come from the calculator's own engine (1 × 30 sec UGC video, intermediate, organic use for 30 days).
import { useEffect, useRef, useState } from 'react';

const CSS = `
.rt{position:relative;background:#07060F;color:#F3F4F8;padding:clamp(88px,12vw,160px) clamp(16px,5vw,48px);overflow:hidden;font-family:'Satoshi',ui-sans-serif,sans-serif}
.rt *{box-sizing:border-box}
.rt-glow{position:absolute;inset:0;pointer-events:none;background:radial-gradient(700px 480px at 78% 50%,rgba(126,101,214,.20),rgba(126,101,214,0) 70%),radial-gradient(520px 380px at 12% 20%,rgba(240,190,94,.07),rgba(240,190,94,0) 70%)}
.rt-in{position:relative;max-width:1120px;margin:0 auto;display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,420px),1fr));gap:clamp(40px,6vw,80px);align-items:center}
.rt-rise{opacity:0;transform:translateY(24px);transition:opacity 700ms cubic-bezier(.22,1,.36,1),transform 700ms cubic-bezier(.22,1,.36,1)}
.rt.on .rt-rise{opacity:1;transform:none}
.rt-eyebrow{display:inline-flex;align-items:center;gap:8px;padding:6px 12px;border-radius:999px;background:rgba(240,190,94,.10);border:1px solid rgba(240,190,94,.28);color:#F0BE5E;font-size:13px;font-weight:700}
.rt h2{margin:20px 0 0;font-family:'Bricolage Grotesque',sans-serif;font-weight:500;font-size:clamp(34px,4.6vw,56px);line-height:1.05;letter-spacing:-.01em;color:#F3F4F8;text-wrap:balance}
.rt h2 em{font-style:normal;color:#F0BE5E}
.rt p{margin:20px 0 0;max-width:520px;font-size:clamp(16px,1.3vw,18px);font-weight:500;line-height:1.55;color:#A9ADBF;text-wrap:pretty}
.rt-cta{margin-top:32px;display:inline-flex;align-items:center;gap:8px;height:52px;padding:0 24px;border-radius:12px;background:#F0BE5E;color:#1A1433;font-size:16px;font-weight:700;text-decoration:none;white-space:nowrap;transition:background 200ms ease,box-shadow 200ms ease,transform 160ms ease}
.rt-cta:hover{background:#F5CD7A;color:#1A1433;box-shadow:0 12px 36px -10px rgba(240,190,94,.55)}
.rt-cta:active{transform:scale(.98)}
.rt-cta i{width:16px;height:16px;background:currentColor;-webkit-mask:url(/assets/icons/arrow-right.svg) center/contain no-repeat;mask:url(/assets/icons/arrow-right.svg) center/contain no-repeat;transition:transform 200ms ease}
.rt-cta:hover i{transform:translateX(3px)}
.rt-note{margin-top:14px;font-size:13px;font-weight:500;color:#6E6E86}
.rt-card{position:relative;width:100%;max-width:480px;justify-self:center;padding:clamp(20px,3vw,28px);border-radius:22px;background:rgba(18,16,36,.72);border:1px solid rgba(255,255,255,.10);-webkit-backdrop-filter:blur(20px) saturate(140%);backdrop-filter:blur(20px) saturate(140%);box-shadow:0 50px 100px -40px rgba(0,0,0,.85),inset 0 1px 0 rgba(255,255,255,.06),0 0 80px -30px rgba(164,142,234,.45);transition-delay:120ms}
.rt-head{display:flex;flex-direction:column;gap:4px;padding-bottom:18px;border-bottom:1px solid rgba(255,255,255,.08)}
.rt-k{font-size:11px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:#7D7A96}
.rt-scope{font-size:15px;font-weight:600;color:#E9E6F5}
.rt-rows{display:flex;flex-direction:column;gap:10px;margin-top:18px}
.rt-row{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:14px 16px;border-radius:14px;background:rgba(255,255,255,.03);border:1px solid rgba(255,255,255,.06);opacity:0;transform:translateY(10px);transition:opacity 500ms cubic-bezier(.22,1,.36,1),transform 500ms cubic-bezier(.22,1,.36,1)}
.rt.on .rt-row{opacity:1;transform:none}
.rt-row.rec{background:rgba(240,190,94,.09);border-color:rgba(240,190,94,.45)}
.rt-row b{display:block;font-size:14px;font-weight:700;color:#F3F4F8}
.rt-row small{display:block;margin-top:2px;font-size:12px;font-weight:500;line-height:1.4;color:#8A87A3}
.rt-row span.n{font-size:clamp(20px,2.2vw,24px);font-weight:700;color:#F3F4F8;white-space:nowrap;font-variant-numeric:tabular-nums}
.rt-row.rec span.n{color:#F0BE5E}
.rt-foot{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px 16px;margin-top:18px;font-size:12px;font-weight:500;color:#6E6E86}
.rt-chip{display:inline-flex;align-items:center;gap:6px;padding:6px 10px;border-radius:999px;background:rgba(164,142,234,.14);color:#C9BCF5;font-weight:700}
.rt-chip i{width:12px;height:12px;background:currentColor;-webkit-mask:url(/assets/icons/arrow-down-to-line.svg) center/contain no-repeat;mask:url(/assets/icons/arrow-down-to-line.svg) center/contain no-repeat}
@media (prefers-reduced-motion:reduce){.rt-rise,.rt-row{opacity:1;transform:none;transition:none}}
`;

const ROWS = [
  { t: 'Minimum rate', b: 'The lowest you should consider accepting.', n: '₹4,200' },
  { t: 'Recommended rate', b: 'A fair price for this scope.', n: '₹5,300', rec: true },
  { t: 'Premium rate', b: 'For bigger brands, wider use or when you’re in demand.', n: '₹7,200' },
];

export default function FlowGCRateTeaser() {
  const ref = useRef<HTMLElement>(null);
  const [on, setOn] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') { setOn(true); return; }
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setOn(true); io.disconnect(); } }, { threshold: 0.25 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <section ref={ref} id="rates" data-screen-label="Rate calculator" className={'rt' + (on ? ' on' : '')}>
      <style>{CSS}</style>
      <div className="rt-glow" aria-hidden="true" />
      <div className="rt-in">
        <div className="rt-rise">
          <span className="rt-eyebrow">Free rate calculator</span>
          <h2>Know your rate <em>before</em> you reply to a brand</h2>
          <p>Answer six short steps about the content, the production work and the usage rights. You get a minimum, recommended and premium rate in rupees, plus a rate card you can send to the brand.</p>
          <a href="/calculator" className="rt-cta">Calculate my rate<i aria-hidden="true" /></a>
          <div className="rt-note">Free. No sign-up needed.</div>
        </div>
        <div className="rt-card rt-rise" aria-label="Example result from the rate calculator">
          <div className="rt-head">
            <span className="rt-k">Example result</span>
            <span className="rt-scope">1 UGC video, 30 sec · organic use for 30 days</span>
          </div>
          <div className="rt-rows">
            {ROWS.map((r, i) => (
              <div key={r.t} className={'rt-row' + (r.rec ? ' rec' : '')} style={{ transitionDelay: `${300 + i * 110}ms` }}>
                <div><b>{r.t}</b><small>{r.b}</small></div>
                <span className="n">{r.n}</span>
              </div>
            ))}
          </div>
          <div className="rt-foot">
            <span>Estimates, not guaranteed market rates.</span>
            <span className="rt-chip"><i aria-hidden="true" />Rate card PDF</span>
          </div>
        </div>
      </div>
    </section>
  );
}
