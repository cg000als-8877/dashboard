'use client';

import { useEffect, useRef, memo } from 'react';
import { useTheme } from '@/components/ThemeProvider';

function sampleClusteredX(width, clusterCenter, clusterSpread) {
  // 55% natural full-width wander, 45% soft squall pocket so density varies across space
  if (Math.random() < 0.55) {
    return Math.random() * width;
  }
  const u1 = Math.random() + Math.random() - 1; // triangular distribution (-1..1)
  return (clusterCenter + u1 * clusterSpread + width) % width;
}

function drawSixPointCrystal(ctx, x, y, r, angle, alpha, colorRgb) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.strokeStyle = `rgba(${colorRgb}, ${alpha.toFixed(2)})`;
  ctx.lineWidth = Math.max(0.65, r * 0.22);
  ctx.lineCap = 'round';

  for (let i = 0; i < 3; i += 1) {
    ctx.rotate(Math.PI / 3);
    ctx.beginPath();
    ctx.moveTo(-r, 0);
    ctx.lineTo(r, 0);
    ctx.stroke();

    if (r >= 2.8) {
      const branch = r * 0.34;
      const tip = r * 0.56;
      ctx.beginPath();
      ctx.moveTo(tip, 0);
      ctx.lineTo(tip + branch * 0.55, branch * 0.55);
      ctx.moveTo(tip, 0);
      ctx.lineTo(tip + branch * 0.55, -branch * 0.55);
      ctx.moveTo(-tip, 0);
      ctx.lineTo(-tip - branch * 0.55, branch * 0.55);
      ctx.moveTo(-tip, 0);
      ctx.lineTo(-tip - branch * 0.55, -branch * 0.55);
      ctx.stroke();
    }
  }
  ctx.restore();
}

/**
 * Renders subtle, sparse, translucent flakes IN FRONT OF all UI panels (`z-[60]`),
 * creating 3D depth without obscuring numbers, charts, or controls.
 */
export const ForegroundSnow = memo(function ForegroundSnow() {
  const { bgEffect, mode } = useTheme();
  const canvasRef = useRef(null);

  const active = bgEffect === 'snowfall';
  const isDark = mode !== 'light';

  useEffect(() => {
    if (!active) return undefined;
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return undefined;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    // Gentle foreground count & low opacity so data stays 100% readable
    const count = width < 768 ? 14 : 24;
    let gustOrigin = width * (0.25 + Math.random() * 0.5);

    const flakes = Array.from({ length: count }, (_, idx) => {
      const kind = idx % 5 === 0 ? 'crystal' : idx % 3 === 0 ? 'bokeh' : 'soft';
      const r =
        kind === 'bokeh'
          ? 2.8 + Math.random() * 2.2
          : kind === 'crystal'
            ? 2.4 + Math.random() * 1.4
            : 1.3 + Math.random() * 1.3;
      return {
        kind,
        x: sampleClusteredX(width, gustOrigin, width * 0.28),
        y: Math.random() * height,
        r,
        speedY: 38 + Math.random() * 34,
        driftX: (Math.random() - 0.35) * 18,
        swayAmp: 12 + Math.random() * 22,
        swayFreq: 0.35 + Math.random() * 0.65,
        phase: Math.random() * Math.PI * 2,
        angle: Math.random() * Math.PI * 2,
        spin: (Math.random() - 0.5) * 0.8,
        alpha:
          kind === 'bokeh'
            ? isDark
              ? 0.14 + Math.random() * 0.12
              : 0.22 + Math.random() * 0.16
            : isDark
              ? 0.22 + Math.random() * 0.14
              : 0.32 + Math.random() * 0.18,
        coolTint: idx % 2 === 0,
      };
    });

    let rafId = null;
    let lastTime = performance.now();
    const startTime = lastTime;

    const tick = (now) => {
      if (document.visibilityState === 'hidden') {
        lastTime = now;
        rafId = requestAnimationFrame(tick);
        return;
      }

      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      const elapsed = (now - startTime) / 1000;
      const windWave = Math.sin(elapsed * 0.24) * 16 + Math.cos(elapsed * 0.52) * 7;
      gustOrigin = ((width * 0.5) + Math.sin(elapsed * 0.12) * (width * 0.35));

      ctx.clearRect(0, 0, width, height);

      for (let i = 0; i < flakes.length; i += 1) {
        const f = flakes[i];
        f.y += f.speedY * dt;
        f.x +=
          (f.driftX + windWave * 0.65 + Math.sin(elapsed * f.swayFreq + f.phase) * f.swayAmp) * dt;
        f.angle += f.spin * dt;

        if (f.y - f.r * 2 > height) {
          f.y = -f.r * 2 - Math.random() * 40;
          f.x = sampleClusteredX(width, gustOrigin, width * 0.28);
        }
        if (f.x - f.r * 2 > width) f.x = -f.r * 2;
        if (f.x + f.r * 2 < 0) f.x = width + f.r * 2;

        const rgb = f.coolTint
          ? isDark
            ? '186, 230, 253'
            : '224, 242, 254'
          : '255, 255, 255';

        if (f.kind === 'crystal') {
          drawSixPointCrystal(ctx, f.x, f.y, f.r, f.angle, f.alpha, rgb);
        } else if (f.kind === 'bokeh') {
          const grad = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.r);
          grad.addColorStop(0, `rgba(${rgb}, ${f.alpha.toFixed(2)})`);
          grad.addColorStop(0.55, `rgba(${rgb}, ${(f.alpha * 0.45).toFixed(2)})`);
          grad.addColorStop(1, `rgba(${rgb}, 0)`);
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(${rgb}, ${f.alpha.toFixed(2)})`;
          ctx.fill();
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    window.addEventListener('resize', resize);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [active, isDark]);

  if (!active) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 z-[60] w-full h-full pointer-events-none select-none"
    />
  );
});
