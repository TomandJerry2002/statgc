/**
 * "Paid off" vault: an APPROVED strip drops into an open vault, the door swings shut,
 * the dial spins to lock and a green check pops on. Every element's resting style is
 * its final state, so with animations off (reduced motion) it shows a closed vault.
 * Timings are exported so callers can line up confetti and text with the door closing.
 */
import React from 'react';

export const VAULT_CLOSE_MS = 1450; // the door lands
export const VAULT_DONE_MS = 2000; // dial locked, check on

const CSS = `
@keyframes vsDrop{0%{opacity:0;transform:translate(-50%,-64px) rotate(-6deg)}25%{opacity:1}70%{transform:translate(-50%,6px) rotate(0)}100%{opacity:1;transform:translate(-50%,0)}}
@keyframes vsDoor{0%{transform:rotateY(-108deg)}78%{transform:rotateY(4deg)}100%{transform:rotateY(0)}}
@keyframes vsDial{from{transform:rotate(0)}to{transform:rotate(-300deg)}}
@keyframes vsThunk{0%,100%{transform:none}30%{transform:translateY(2px)}60%{transform:translateY(-1px)}}
@keyframes vsPop{0%{opacity:0;transform:scale(0)}60%{opacity:1;transform:scale(1.2)}100%{opacity:1;transform:none}}
@keyframes vsCheck{from{stroke-dashoffset:1}to{stroke-dashoffset:0}}
@keyframes vsUp{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}
@media (prefers-reduced-motion:reduce){.vs-vault,.vs-vault *,.vs-up{animation:none!important}}
`;

/** Fades text in just after the vault locks. Use as a style on the card's lines. */
export const vaultText = (i = 0): React.CSSProperties => ({ animation: `vsUp 360ms cubic-bezier(.23,1,.32,1) ${VAULT_CLOSE_MS + 120 + i * 80}ms both` });

const ease = 'cubic-bezier(.23,1,.32,1)';

export default function VaultSeal({ amount }: { amount: string }) {
  return (
    <>
      <style>{CSS}</style>
      <div className="vs-vault" aria-hidden="true" style={{ position: 'relative', width: '132px', height: '118px', margin: '0 auto 16px', perspective: '520px', animation: `vsThunk 260ms ease ${VAULT_CLOSE_MS}ms both` }}>
        {/* Body and dark interior */}
        <div style={{ position: 'absolute', left: '10px', right: '10px', bottom: '0', height: '96px', borderRadius: '16px', background: '#2A2550', boxShadow: '0 14px 30px -12px rgba(21,18,43,.55)' }}>
          <div style={{ position: 'absolute', inset: '9px', borderRadius: '10px', background: '#0F0C22', boxShadow: 'inset 0 6px 14px rgba(0,0,0,.6)' }} />
        </div>
        {/* The strip: hidden behind the closed door at rest */}
        <div style={{ position: 'absolute', left: '50%', top: '48px', width: '84px', padding: '6px 0 7px', borderRadius: '6px', background: '#FFFFFF', border: '1.5px solid #2E9E5B', textAlign: 'center', transform: 'translate(-50%,0)', animation: `vsDrop 700ms ${ease} 250ms both` }}>
          <div style={{ fontSize: '9px', fontWeight: 800, letterSpacing: '.14em', color: '#2E9E5B' }}>APPROVED</div>
          <div style={{ marginTop: '1px', fontSize: '12px', fontWeight: 800, color: '#15122B', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', padding: '0 4px' }}>{amount}</div>
        </div>
        {/* Door, hinged on the left */}
        <div style={{ position: 'absolute', left: '10px', right: '10px', bottom: '0', height: '96px', borderRadius: '16px', background: 'linear-gradient(145deg,#4A4290,#2E2860)', border: '1px solid rgba(255,255,255,.12)', transformOrigin: 'left center', backfaceVisibility: 'visible', animation: `vsDoor 520ms cubic-bezier(.55,0,.4,1) ${VAULT_CLOSE_MS - 520}ms both` }}>
          <span style={{ position: 'absolute', left: '-4px', top: '16px', width: '6px', height: '16px', borderRadius: '3px', background: '#8F86C9' }} />
          <span style={{ position: 'absolute', left: '-4px', bottom: '16px', width: '6px', height: '16px', borderRadius: '3px', background: '#8F86C9' }} />
          {/* Dial */}
          <div style={{ position: 'absolute', left: '50%', top: '50%', width: '44px', height: '44px', margin: '-22px 0 0 -22px', borderRadius: '50%', background: '#D9D3F5', boxShadow: '0 0 0 4px rgba(217,211,245,.18)', animation: `vsDial 520ms cubic-bezier(.65,0,.35,1) ${VAULT_CLOSE_MS + 40}ms both` }}>
            {[0, 60, 120].map(a => <span key={a} style={{ position: 'absolute', left: '50%', top: '4px', bottom: '4px', width: '4px', marginLeft: '-2px', borderRadius: '2px', background: '#4A4290', transform: `rotate(${a}deg)` }} />)}
            <span style={{ position: 'absolute', inset: '14px', borderRadius: '50%', background: '#4A4290' }} />
          </div>
        </div>
        {/* Locked check */}
        <svg viewBox="0 0 28 28" style={{ position: 'absolute', right: '0', bottom: '-6px', width: '30px', height: '30px', animation: `vsPop 360ms ${ease} ${VAULT_DONE_MS - 360}ms both` }}>
          <circle cx="14" cy="14" r="13" fill="#2E9E5B" stroke="#FFFFFF" strokeWidth="2" />
          <path d="M8.5 14.5 L12.5 18.5 L19.5 10" fill="none" stroke="#FFFFFF" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray="1" style={{ animation: `vsCheck 300ms ease ${VAULT_DONE_MS - 200}ms both` }} />
        </svg>
      </div>
    </>
  );
}
