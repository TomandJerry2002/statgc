type Bit = { x: number; y: number; vx: number; vy: number; w: number; h: number; r: number; vr: number; c: string; s: string; wob: number; life: number };

/** Full-screen confetti burst (skipped under reduced motion). from: an element to burst out of, too. */
export function confetti(from?: Element | null) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const cv = document.createElement('canvas'), dpr = Math.min(2, window.devicePixelRatio || 1), W = innerWidth, H = innerHeight;
  cv.width = W * dpr; cv.height = H * dpr; cv.setAttribute('aria-hidden', 'true');
  cv.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;z-index:80;pointer-events:none';
  document.body.appendChild(cv); const g = cv.getContext('2d')!; g.scale(dpr, dpr);
  const C = ['#7E65D6', '#A996E6', '#6D55C9', '#E2A947', '#D9963F', '#2E9E5B', '#F3B8C8', '#FFFFFF'], P: Bit[] = [], R = Math.random;
  const burst = (x: number, y: number, n: number, ang: number, spread: number, sp: number) => { for (let i = 0; i < n; i++) { const t = ang + (R() - .5) * spread, v = sp * (.55 + R() * .6);
    P.push({ x, y, vx: Math.cos(t) * v, vy: Math.sin(t) * v, w: 6 + R() * 7, h: 4 + R() * 6, r: R() * 6.28, vr: (R() - .5) * .35, c: C[(R() * C.length) | 0], s: R() < .22 ? 'c' : R() < .35 ? 'r' : 'p', wob: R() * 6.28, life: 1 }); } };
  const br = from ? from.getBoundingClientRect() : null;
  if (br && br.width) burst(br.left + br.width / 2, br.top + br.height / 2, 70, -Math.PI / 2, 2.2, 15);
  burst(-10, H * .85, 80, -Math.PI / 3.2, .9, 22); burst(W + 10, H * .85, 80, -Math.PI + Math.PI / 3.2, .9, 22);
  setTimeout(() => burst(W / 2, -20, 90, Math.PI / 2, 2.6, 7), 260);
  let last = performance.now(); const t0 = last;
  const tick = (now: number) => { const dt = Math.min(2.2, (now - last) / 16.67); last = now; g.clearRect(0, 0, W, H); let alive = 0;
    for (const p of P) { p.vx *= Math.pow(.985, dt); p.vy = p.vy * Math.pow(.985, dt) + .32 * dt; p.x += (p.vx + Math.sin(p.wob) * .8) * dt; p.y += p.vy * dt; p.r += p.vr * dt; p.wob += .12 * dt;
      if (now - t0 > 1800) p.life -= .018 * dt; if (p.life <= 0 || p.y > H + 40) continue; alive++;
      g.save(); g.globalAlpha = Math.max(0, p.life); g.translate(p.x, p.y); g.rotate(p.r); g.fillStyle = p.c;
      if (p.c === '#FFFFFF') { g.strokeStyle = 'rgba(126,101,214,.35)'; g.lineWidth = 1; }
      const sy = Math.abs(Math.cos(p.wob));
      if (p.s === 'c') { g.beginPath(); g.arc(0, 0, p.h / 2, 0, 6.28); g.fill(); }
      else if (p.s === 'r') { g.beginPath(); g.ellipse(0, 0, p.w * .9, p.h * .35 * (sy + .2), 0, 0, 6.28); g.fill(); }
      else { g.fillRect(-p.w / 2, -p.h * sy / 2, p.w, p.h * sy + .5); if (p.c === '#FFFFFF') g.strokeRect(-p.w / 2, -p.h * sy / 2, p.w, p.h * sy + .5); }
      g.restore(); }
    if (alive && now - t0 < 5000) requestAnimationFrame(tick); else cv.remove(); };
  requestAnimationFrame(tick);
}
