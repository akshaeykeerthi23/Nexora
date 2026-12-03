import React, { useEffect, useRef } from 'react';
import { useTheme } from '../../context/ThemeContext';

const AMBIENT_COUNT = 18;
const MAX_ROCKETS = 40;
const TRAIL_LENGTH = 16;

function randomBetween(min, max) {
  return min + Math.random() * (max - min);
}

function createRocket(width, height, { x = null, y = null, angle = null, speed = null, burst = false } = {}) {
  const dirAngle = angle !== null ? angle : randomBetween(-0.55, 0.25);
  const startX = x !== null ? x : randomBetween(-40, width * 0.9);
  const startY = y !== null ? y : randomBetween(height * 0.12, height * 0.95);
  const baseSpeed = speed !== null ? speed : randomBetween(0.75, 1.55);

  return {
    x: startX,
    y: startY,
    vx: Math.cos(dirAngle) * baseSpeed,
    vy: Math.sin(dirAngle) * baseSpeed,
    size: burst ? randomBetween(13, 18) : randomBetween(10, 17),
    baseSpeed,
    boost: burst ? 2.4 : 0,
    wobblePhase: randomBetween(0, Math.PI * 2),
    wobbleSpeed: randomBetween(0.018, 0.036),
    alpha: burst ? 0.92 : randomBetween(0.38, 0.78),
    burst,
    trail: []
  };
}

function drawOrigamiRocket(ctx, rocket, isDark) {
  const angle = Math.atan2(rocket.vy, rocket.vx);
  const s = rocket.size;

  // Soft contrail curve behind the paper rocket
  if (rocket.trail.length > 2) {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(rocket.trail[0].x, rocket.trail[0].y);
    for (let i = 1; i < rocket.trail.length; i += 1) {
      ctx.lineTo(rocket.trail[i].x, rocket.trail[i].y);
    }
    const tailGrad = ctx.createLinearGradient(
      rocket.trail[0].x,
      rocket.trail[0].y,
      rocket.x,
      rocket.y
    );
    if (isDark) {
      tailGrad.addColorStop(0, 'rgba(113, 133, 255, 0)');
      tailGrad.addColorStop(1, `rgba(167, 139, 250, ${rocket.alpha * 0.45})`);
    } else {
      tailGrad.addColorStop(0, 'rgba(79, 99, 255, 0)');
      tailGrad.addColorStop(1, `rgba(79, 99, 255, ${rocket.alpha * 0.32})`);
    }
    ctx.strokeStyle = tailGrad;
    ctx.lineWidth = rocket.burst ? 1.8 : 1.25;
    ctx.lineCap = 'round';
    ctx.setLineDash(rocket.burst ? [] : [3, 4]);
    ctx.stroke();
    ctx.restore();
  }

  ctx.save();
  ctx.translate(rocket.x, rocket.y);
  ctx.rotate(angle);
  ctx.globalAlpha = rocket.alpha;

  // Upper wing (lit origami fold)
  ctx.beginPath();
  ctx.moveTo(s, 0);
  ctx.lineTo(-s * 0.82, -s * 0.62);
  ctx.lineTo(-s * 0.35, 0);
  ctx.closePath();
  ctx.fillStyle = isDark ? 'rgba(248, 250, 252, 0.92)' : 'rgba(255, 255, 255, 0.95)';
  ctx.fill();

  // Lower wing (soft tinted fold)
  ctx.beginPath();
  ctx.moveTo(s, 0);
  ctx.lineTo(-s * 0.35, 0);
  ctx.lineTo(-s * 0.82, s * 0.62);
  ctx.closePath();
  ctx.fillStyle = isDark ? 'rgba(147, 165, 255, 0.78)' : 'rgba(129, 140, 248, 0.75)';
  ctx.fill();

  // Center shaded keel crease
  ctx.beginPath();
  ctx.moveTo(s, 0);
  ctx.lineTo(-s * 0.35, 0);
  ctx.lineTo(-s * 0.56, s * 0.24);
  ctx.closePath();
  ctx.fillStyle = isDark ? 'rgba(99, 102, 241, 0.65)' : 'rgba(79, 70, 229, 0.55)';
  ctx.fill();

  // Crisp wing outline for glass contrast
  ctx.beginPath();
  ctx.moveTo(s, 0);
  ctx.lineTo(-s * 0.82, -s * 0.62);
  ctx.lineTo(-s * 0.35, 0);
  ctx.lineTo(-s * 0.82, s * 0.62);
  ctx.closePath();
  ctx.strokeStyle = isDark ? 'rgba(255, 255, 255, 0.32)' : 'rgba(79, 99, 255, 0.3)';
  ctx.lineWidth = 0.75;
  ctx.stroke();

  ctx.restore();
}

export default function PaperRocketsCanvas() {
  const canvasRef = useRef(null);
  const { isDark } = useTheme();
  const isDarkRef = useRef(isDark);

  useEffect(() => {
    isDarkRef.current = isDark;
  }, [isDark]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;

    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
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

    const rockets = Array.from({ length: AMBIENT_COUNT }, () => createRocket(width, height));
    const ripples = [];
    const pointer = { x: -9999, y: -9999, active: false };

    const handlePointerMove = (e) => {
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      pointer.active = true;
    };

    const handlePointerLeave = () => {
      pointer.active = false;
    };

    const handlePointerDown = (e) => {
      if (reducedMotion) return;
      // Launch directly from where the user clicks/taps unless clicking an interactive button/link
      const interactive = e.target?.closest?.('button, a, input, select, textarea');
      const launchCount = interactive ? 1 : 3;
      const baseAngle = randomBetween(-0.85, -0.15);

      ripples.push({ x: e.clientX, y: e.clientY, r: 4, alpha: 0.45 });
      for (let i = 0; i < launchCount; i += 1) {
        if (rockets.length >= MAX_ROCKETS) {
          const removable = rockets.findIndex((r) => r.burst);
          if (removable !== -1) rockets.splice(removable, 1);
          else rockets.shift();
        }
        const spread = (i - (launchCount - 1) / 2) * 0.42 + randomBetween(-0.14, 0.14);
        rockets.push(
          createRocket(width, height, {
            x: e.clientX,
            y: e.clientY,
            angle: baseAngle + spread,
            speed: randomBetween(2.1, 3.1),
            burst: true
          })
        );
      }
    };

    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('pointerleave', handlePointerLeave);
    window.addEventListener('pointerdown', handlePointerDown);

    if (reducedMotion) {
      rockets.forEach((r) => drawOrigamiRocket(ctx, r, isDarkRef.current));
      return () => {
        window.removeEventListener('resize', resize);
        window.removeEventListener('pointermove', handlePointerMove);
        window.removeEventListener('pointerleave', handlePointerLeave);
        window.removeEventListener('pointerdown', handlePointerDown);
      };
    }

    let rafId = 0;

    const frame = () => {
      ctx.clearRect(0, 0, width, height);
      const dark = isDarkRef.current;

      // Subtle glass launch ripples
      for (let i = ripples.length - 1; i >= 0; i -= 1) {
        const rp = ripples[i];
        rp.r += 2.2;
        rp.alpha *= 0.93;
        if (rp.alpha < 0.02) {
          ripples.splice(i, 1);
          continue;
        }
        ctx.beginPath();
        ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
        ctx.strokeStyle = dark
          ? `rgba(167, 139, 250, ${rp.alpha})`
          : `rgba(79, 99, 255, ${rp.alpha})`;
        ctx.lineWidth = 1.25;
        ctx.stroke();
      }

      for (let i = rockets.length - 1; i >= 0; i -= 1) {
        const r = rockets[i];
        r.wobblePhase += r.wobbleSpeed;

        // Gentle aerodynamic draft around cursor
        if (pointer.active) {
          const dx = r.x - pointer.x;
          const dy = r.y - pointer.y;
          const distSq = dx * dx + dy * dy;
          if (distSq < 22500 && distSq > 9) {
            const dist = Math.sqrt(distSq);
            const force = (1 - dist / 150) * 0.24;
            // Tangential swirl + slight lift away from cursor
            r.vx += (dx / dist) * force * 0.7 - (dy / dist) * force * 0.45;
            r.vy += (dy / dist) * force * 0.7 + (dx / dist) * force * 0.45;
            r.boost = Math.min(2.6, Math.max(r.boost, force * 6));
          }
        }

        // Smooth air damping back to gentle cruising speed
        r.boost *= 0.965;
        const speedNow = Math.hypot(r.vx, r.vy) || 1;
        const targetSpeed = r.baseSpeed + r.boost;
        const blended = speedNow + (targetSpeed - speedNow) * 0.08;
        const wobbleAngle = Math.sin(r.wobblePhase) * 0.012;
        const cos = Math.cos(wobbleAngle);
        const sin = Math.sin(wobbleAngle);
        const nvx = ((r.vx * cos - r.vy * sin) / speedNow) * blended;
        const nvy = ((r.vx * sin + r.vy * cos) / speedNow) * blended;
        r.vx = nvx;
        r.vy = nvy;

        r.x += r.vx;
        r.y += r.vy;

        r.trail.push({ x: r.x, y: r.y });
        if (r.trail.length > (r.burst ? TRAIL_LENGTH + 6 : TRAIL_LENGTH)) {
          r.trail.shift();
        }

        const outOfBounds =
          r.x < -80 || r.x > width + 80 || r.y < -80 || r.y > height + 80;

        if (outOfBounds) {
          if (r.burst && rockets.length > AMBIENT_COUNT) {
            rockets.splice(i, 1);
            continue;
          }
          // Re-enter gracefully from left or bottom edge
          if (Math.random() < 0.65) {
            r.x = -35;
            r.y = randomBetween(height * 0.15, height * 0.92);
            const angle = randomBetween(-0.45, 0.18);
            r.vx = Math.cos(angle) * r.baseSpeed;
            r.vy = Math.sin(angle) * r.baseSpeed;
          } else {
            r.x = randomBetween(width * 0.05, width * 0.75);
            r.y = height + 35;
            const angle = randomBetween(-1.15, -0.45);
            r.vx = Math.cos(angle) * r.baseSpeed;
            r.vy = Math.sin(angle) * r.baseSpeed;
          }
          r.trail = [];
          r.burst = false;
        }

        drawOrigamiRocket(ctx, r, dark);
      }

      rafId = window.requestAnimationFrame(frame);
    };

    rafId = window.requestAnimationFrame(frame);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerleave', handlePointerLeave);
      window.removeEventListener('pointerdown', handlePointerDown);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 z-0 pointer-events-none"
    />
  );
}
