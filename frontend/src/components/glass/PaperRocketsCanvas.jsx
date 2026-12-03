import React, { useEffect, useRef } from 'react';
import { useTheme } from '../../context/ThemeContext';

const AMBIENT_COUNT = 12;
const MAX_ROCKETS = 28;
const TRAIL_LEN = 12;

function rand(min, max) {
  return min + Math.random() * (max - min);
}

function normalizeAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

/**
 * Pre-renders a crisp origami paper rocket sprite once per theme to eliminate
 * per-frame path tessellation and gradient allocations.
 */
function buildRocketSprite(isDark) {
  const size = 96;
  const off = document.createElement('canvas');
  off.width = size;
  off.height = size;
  const c = off.getContext('2d');
  if (!c) return off;

  const cx = size / 2;
  const cy = size / 2;
  const s = 34;

  c.translate(cx, cy);

  // Upper bright wing
  c.beginPath();
  c.moveTo(s, 0);
  c.lineTo(-s * 0.85, -s * 0.64);
  c.lineTo(-s * 0.36, 0);
  c.closePath();
  c.fillStyle = isDark ? 'rgba(248, 250, 252, 0.96)' : 'rgba(255, 255, 255, 0.98)';
  c.fill();

  // Lower tinted wing
  c.beginPath();
  c.moveTo(s, 0);
  c.lineTo(-s * 0.36, 0);
  c.lineTo(-s * 0.85, s * 0.64);
  c.closePath();
  c.fillStyle = isDark ? 'rgba(139, 157, 255, 0.84)' : 'rgba(129, 140, 248, 0.82)';
  c.fill();

  // Inner shaded fold keel
  c.beginPath();
  c.moveTo(s, 0);
  c.lineTo(-s * 0.36, 0);
  c.lineTo(-s * 0.56, s * 0.25);
  c.closePath();
  c.fillStyle = isDark ? 'rgba(99, 102, 241, 0.72)' : 'rgba(79, 70, 229, 0.62)';
  c.fill();

  // Crisp wing edge highlight
  c.beginPath();
  c.moveTo(s, 0);
  c.lineTo(-s * 0.85, -s * 0.64);
  c.lineTo(-s * 0.36, 0);
  c.lineTo(-s * 0.85, s * 0.64);
  c.closePath();
  c.strokeStyle = isDark ? 'rgba(255, 255, 255, 0.4)' : 'rgba(79, 99, 255, 0.34)';
  c.lineWidth = 2;
  c.lineJoin = 'round';
  c.stroke();

  return off;
}

function createRocket(width, height, { x = null, y = null, angle = null, speed = null, burst = false } = {}) {
  const heading = angle !== null ? angle : rand(-0.48, 0.16);
  const startX = x !== null ? x : rand(-30, width * 0.9);
  const startY = y !== null ? y : rand(height * 0.1, height * 0.92);
  const baseSpeed = rand(0.9, 1.55);

  return {
    x: startX,
    y: startY,
    angle: heading,
    targetAngle: heading,
    baseSpeed,
    speed: speed !== null ? speed : baseSpeed,
    size: burst ? rand(15, 20) : rand(12, 18),
    wobblePhase: rand(0, Math.PI * 2),
    wobbleFreq: rand(0.02, 0.035),
    alpha: burst ? 0.94 : rand(0.45, 0.82),
    burst,
    trailX: new Float32Array(TRAIL_LEN),
    trailY: new Float32Array(TRAIL_LEN),
    trailHead: 0,
    trailCount: 0,
    trailAccum: 0
  };
}

export default function PaperRocketsCanvas() {
  const canvasRef = useRef(null);
  const { isDark } = useTheme();
  const darkRef = useRef(isDark);
  const spriteRef = useRef(null);

  useEffect(() => {
    darkRef.current = isDark;
    if (typeof document !== 'undefined') {
      spriteRef.current = buildRocketSprite(isDark);
    }
  }, [isDark]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;

    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return undefined;

    spriteRef.current = buildRocketSprite(darkRef.current);

    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 1.5);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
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
      const interactive = e.target?.closest?.('button, a, input, select, textarea');
      const launchCount = interactive ? 1 : 3;
      const baseAngle = rand(-0.85, -0.15);

      ripples.push({ x: e.clientX, y: e.clientY, r: 4, alpha: 0.45 });
      for (let i = 0; i < launchCount; i += 1) {
        if (rockets.length >= MAX_ROCKETS) {
          const idx = rockets.findIndex((r) => r.burst);
          if (idx !== -1) rockets.splice(idx, 1);
          else rockets.shift();
        }
        const spread = (i - (launchCount - 1) / 2) * 0.42 + rand(-0.12, 0.12);
        rockets.push(
          createRocket(width, height, {
            x: e.clientX,
            y: e.clientY,
            angle: baseAngle + spread,
            speed: rand(2.3, 3.2),
            burst: true
          })
        );
      }
    };

    window.addEventListener('resize', resize, { passive: true });
    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('pointerleave', handlePointerLeave);
    window.addEventListener('pointerdown', handlePointerDown);

    const drawRocket = (r, dark) => {
      // Smooth single-stroke contrail using zero-GC circular buffer
      if (r.trailCount > 1) {
        ctx.beginPath();
        const startIdx = (r.trailHead - r.trailCount + TRAIL_LEN) % TRAIL_LEN;
        ctx.moveTo(r.trailX[startIdx], r.trailY[startIdx]);
        for (let k = 1; k < r.trailCount; k += 1) {
          const idx = (startIdx + k) % TRAIL_LEN;
          ctx.lineTo(r.trailX[idx], r.trailY[idx]);
        }
        ctx.lineTo(r.x, r.y);
        ctx.strokeStyle = dark
          ? `rgba(147, 165, 255, ${r.alpha * (r.burst ? 0.34 : 0.2)})`
          : `rgba(79, 99, 255, ${r.alpha * (r.burst ? 0.26 : 0.16)})`;
        ctx.lineWidth = r.burst ? 1.8 : 1.2;
        ctx.lineCap = 'round';
        ctx.stroke();
      }

      const sprite = spriteRef.current;
      if (sprite) {
        const drawSize = r.size * 2.4;
        ctx.save();
        ctx.globalAlpha = r.alpha;
        ctx.translate(r.x, r.y);
        ctx.rotate(r.angle);
        ctx.drawImage(sprite, -drawSize * 0.5, -drawSize * 0.5, drawSize, drawSize);
        ctx.restore();
      }
    };

    if (reducedMotion) {
      rockets.forEach((r) => drawRocket(r, darkRef.current));
      return () => {
        window.removeEventListener('resize', resize);
        window.removeEventListener('pointermove', handlePointerMove);
        window.removeEventListener('pointerleave', handlePointerLeave);
        window.removeEventListener('pointerdown', handlePointerDown);
      };
    }

    let rafId = 0;
    let lastTime = performance.now();

    const frame = (now) => {
      // Normalized 60fps delta-time factor (prevents velocity jumps / micro-stutter)
      const rawDt = (now - lastTime) / 16.6667;
      lastTime = now;
      const dt = rawDt > 0 ? Math.min(rawDt, 2.5) : 1;

      ctx.clearRect(0, 0, width, height);
      const dark = darkRef.current;

      // Launch ripples
      for (let i = ripples.length - 1; i >= 0; i -= 1) {
        const rp = ripples[i];
        rp.r += 2.3 * dt;
        rp.alpha *= Math.pow(0.92, dt);
        if (rp.alpha < 0.025) {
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
        r.wobblePhase += r.wobbleFreq * dt;

        let desiredAngle = r.targetAngle + Math.sin(r.wobblePhase) * 0.14;
        let desiredSpeed = r.baseSpeed;

        // Smooth aerodynamic swirl & speed glide near cursor
        if (pointer.active) {
          const dx = r.x - pointer.x;
          const dy = r.y - pointer.y;
          const distSq = dx * dx + dy * dy;
          if (distSq < 25600 && distSq > 16) {
            const dist = Math.sqrt(distSq);
            const strength = 1 - dist / 160;
            const repelAngle = Math.atan2(dy, dx);
            desiredAngle = repelAngle + 0.45 * strength;
            desiredSpeed = r.baseSpeed + strength * 2.1;
          }
        }

        const angleDiff = normalizeAngle(desiredAngle - r.angle);
        r.angle = normalizeAngle(r.angle + angleDiff * (1 - Math.pow(0.9, dt)));
        r.speed += (desiredSpeed - r.speed) * (1 - Math.pow(0.94, dt));

        r.x += Math.cos(r.angle) * r.speed * dt;
        r.y += Math.sin(r.angle) * r.speed * dt;

        // Sample trail evenly by delta time for uniform curve spacing
        r.trailAccum += dt;
        if (r.trailAccum >= 1.4) {
          r.trailAccum = 0;
          r.trailX[r.trailHead] = r.x;
          r.trailY[r.trailHead] = r.y;
          r.trailHead = (r.trailHead + 1) % TRAIL_LEN;
          if (r.trailCount < TRAIL_LEN) r.trailCount += 1;
        }

        if (r.x < -70 || r.x > width + 70 || r.y < -70 || r.y > height + 70) {
          if (r.burst && rockets.length > AMBIENT_COUNT) {
            rockets.splice(i, 1);
            continue;
          }
          if (Math.random() < 0.65) {
            r.x = -35;
            r.y = rand(height * 0.12, height * 0.92);
            r.angle = rand(-0.42, 0.16);
          } else {
            r.x = rand(width * 0.05, width * 0.78);
            r.y = height + 35;
            r.angle = rand(-1.12, -0.45);
          }
          r.targetAngle = r.angle;
          r.speed = r.baseSpeed;
          r.trailCount = 0;
          r.trailHead = 0;
          r.burst = false;
        }

        drawRocket(r, dark);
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
