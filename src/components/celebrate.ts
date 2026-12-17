'use client';

const COLOURS = ['#e8810c', '#0b3c75', '#0a5fa8', '#1b7a3d', '#f4c430'];
const DURATION = 1200;

/**
 * Subtle one-shot confetti celebration for key milestones (e.g. Request Approved).
 * Respects Classic Look mode and OS prefers-reduced-motion.
 */
export function confettiBurst(x?: number, y?: number) {
  if (typeof window === 'undefined') return;
  if (document.documentElement.dataset.classic === 'true') return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const originX = x ?? window.innerWidth / 2;
  const originY = y ?? window.innerHeight / 3;

  const canvas = document.createElement('canvas');
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = window.innerWidth * dpr;
  canvas.height = window.innerHeight * dpr;
  canvas.setAttribute('aria-hidden', 'true');
  Object.assign(canvas.style, {
    position: 'fixed',
    inset: '0',
    width: '100vw',
    height: '100vh',
    pointerEvents: 'none',
    zIndex: '60',
  });
  document.body.appendChild(canvas);
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    canvas.remove();
    return;
  }
  ctx.scale(dpr, dpr);

  const bits = Array.from({ length: 80 }, () => {
    const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.1;
    const v = 5 + Math.random() * 7;
    return {
      x: originX,
      y: originY,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v,
      r: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 0.35,
      w: 5 + Math.random() * 5,
      h: 3 + Math.random() * 4,
      c: COLOURS[Math.floor(Math.random() * COLOURS.length)],
    };
  });

  const start = performance.now();
  const frame = (now: number) => {
    const t = now - start;
    ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
    ctx.globalAlpha = Math.max(0, 1 - t / DURATION);
    for (const b of bits) {
      b.vy += 0.32;
      b.vx *= 0.985;
      b.x += b.vx;
      b.y += b.vy;
      b.r += b.vr;
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(b.r);
      ctx.fillStyle = b.c;
      ctx.fillRect(-b.w / 2, -b.h / 2, b.w, b.h);
      ctx.restore();
    }
    if (t < DURATION) requestAnimationFrame(frame);
    else canvas.remove();
  };
  requestAnimationFrame(frame);
}
