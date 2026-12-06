import React, { useEffect, useRef } from 'react';
import { useTheme } from '../../context/ThemeContext';

const AMBIENT_COUNT = 12;
const BURST_POOL = 10;
const TOTAL_ROCKETS = AMBIENT_COUNT + BURST_POOL;
const RIPPLE_POOL = 5;

const ORIGIN_X = 41;
const ORIGIN_Y = 16;

function rand(min, max) {
  return min + Math.random() * (max - min);
}

function normalizeAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function initAmbientState(w, h, r = {}) {
  const depth = rand(0.72, 1.18);
  const heading = rand(-0.44, 0.14);
  r.active = true;
  r.burst = false;
  r.x = rand(-40, w * 0.92);
  r.y = rand(h * 0.08, h * 0.92);
  r.angle = heading;
  r.targetAngle = heading;
  r.baseSpeed = (1.65 + (depth - 0.72) * 2.1); // ~1.65 to 2.6 px @ 60Hz (99-156 px/s)
  r.speed = r.baseSpeed;
  r.scale = depth;
  r.alpha = 0.45 + (depth - 0.72) * 0.95;
  r.wobblePhase = rand(0, Math.PI * 2);
  r.wobbleFreq = rand(0.024, 0.042);
  return r;
}

function respawnEdgeState(w, h, r) {
  if (Math.random() < 0.68) {
    r.x = -70;
    r.y = rand(h * 0.1, h * 0.92);
    r.angle = rand(-0.4, 0.15);
  } else {
    r.x = rand(w * 0.05, w * 0.8);
    r.y = h + 60;
    r.angle = rand(-1.12, -0.42);
  }
  r.targetAngle = r.angle;
  r.speed = r.baseSpeed;
}

export default function PaperRocketsCanvas() {
  const { isDark } = useTheme();
  const rocketElsRef = useRef([]);
  const rippleElsRef = useRef([]);

  useEffect(() => {
    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    let width = window.innerWidth;
    let height = window.innerHeight;

    const states = Array.from({ length: TOTAL_ROCKETS }, (_, i) => {
      if (i < AMBIENT_COUNT) {
        return initAmbientState(width, height);
      }
      return {
        active: false,
        burst: true,
        x: -200,
        y: -200,
        angle: -0.5,
        targetAngle: -0.5,
        baseSpeed: 2.2,
        speed: 2.2,
        scale: 1,
        alpha: 0,
        wobblePhase: 0,
        wobbleFreq: 0.04
      };
    });

    const applyTransform = (idx, r) => {
      const el = rocketElsRef.current[idx];
      if (!el) return;
      if (!r.active) {
        el.style.opacity = '0';
        return;
      }
      const deg = (r.angle * 180) / Math.PI;
      const px = r.x - ORIGIN_X;
      const py = r.y - ORIGIN_Y;
      el.style.opacity = r.alpha.toFixed(3);
      el.style.transform = `translate3d(${px.toFixed(2)}px, ${py.toFixed(2)}px, 0) rotate(${deg.toFixed(2)}deg) scale(${r.scale.toFixed(3)})`;
    };

    if (reducedMotion) {
      states.forEach((r, idx) => applyTransform(idx, r));
      return undefined;
    }

    let burstCursor = 0;
    let rippleCursor = 0;
    const pointer = { x: -9999, y: -9999, active: false };

    const onResize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
    };

    const onPointerMove = (e) => {
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      pointer.active = true;
    };

    const onPointerLeave = () => {
      pointer.active = false;
    };

    const triggerRipple = (x, y) => {
      const el = rippleElsRef.current[rippleCursor];
      rippleCursor = (rippleCursor + 1) % RIPPLE_POOL;
      if (!el || typeof el.animate !== 'function') return;

      el.style.left = '0px';
      el.style.top = '0px';
      el.animate(
        [
          { transform: `translate3d(${x - 24}px, ${y - 24}px, 0) scale(0.25)`, opacity: 0.6 },
          { transform: `translate3d(${x - 24}px, ${y - 24}px, 0) scale(2.35)`, opacity: 0 }
        ],
        {
          duration: 520,
          easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
          fill: 'forwards'
        }
      );
    };

    const onPointerDown = (e) => {
      const interactive = e.target?.closest?.('button, a, input, select, textarea');
      const count = interactive ? 1 : 3;
      const baseAngle = rand(-0.92, -0.18);

      triggerRipple(e.clientX, e.clientY);

      for (let i = 0; i < count; i += 1) {
        const slot = AMBIENT_COUNT + burstCursor;
        burstCursor = (burstCursor + 1) % BURST_POOL;
        const r = states[slot];
        const spread = (i - (count - 1) / 2) * 0.42 + rand(-0.1, 0.1);
        const angle = baseAngle + spread;

        r.active = true;
        r.burst = true;
        r.x = e.clientX;
        r.y = e.clientY;
        r.angle = angle;
        r.targetAngle = angle;
        r.baseSpeed = rand(4.8, 6.8);
        r.speed = r.baseSpeed * 1.15;
        r.scale = rand(0.95, 1.24);
        r.alpha = 0.94;
        r.wobblePhase = rand(0, Math.PI * 2);
        r.wobbleFreq = rand(0.035, 0.055);
      }
    };

    window.addEventListener('resize', onResize, { passive: true });
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerleave', onPointerLeave);
    window.addEventListener('pointerdown', onPointerDown, { passive: true });

    let rafId = 0;
    let lastTime = performance.now();
    let smoothedDt = 1;

    const frame = (now) => {
      const rawDt = (now - lastTime) / 16.6667;
      lastTime = now;

      // Ignore tab-switch spikes; smooth sub-millisecond OS timer variance via EMA
      if (rawDt > 0 && rawDt < 4) {
        smoothedDt = smoothedDt * 0.85 + Math.min(rawDt, 2.0) * 0.15;
      }
      const dt = smoothedDt;

      const angleFactor = 1 - Math.pow(0.86, dt);
      const speedFactor = 1 - Math.pow(0.92, dt);

      for (let i = 0; i < TOTAL_ROCKETS; i += 1) {
        const r = states[i];
        if (!r.active) continue;

        r.wobblePhase += r.wobbleFreq * dt;
        let desiredAngle = r.targetAngle + Math.sin(r.wobblePhase) * 0.13;
        let desiredSpeed = r.baseSpeed;

        if (pointer.active) {
          const dx = r.x - pointer.x;
          const dy = r.y - pointer.y;
          const distSq = dx * dx + dy * dy;
          if (distSq < 36100 && distSq > 16) {
            const dist = Math.sqrt(distSq);
            const strength = 1 - dist / 190;
            desiredAngle = Math.atan2(dy, dx) + 0.4 * strength;
            desiredSpeed = r.baseSpeed + strength * 3.8;
          }
        }

        const diff = normalizeAngle(desiredAngle - r.angle);
        r.angle = normalizeAngle(r.angle + diff * angleFactor);
        r.speed += (desiredSpeed - r.speed) * speedFactor;

        r.x += Math.cos(r.angle) * r.speed * dt;
        r.y += Math.sin(r.angle) * r.speed * dt;

        if (r.x < -90 || r.x > width + 90 || r.y < -90 || r.y > height + 90) {
          if (r.burst) {
            r.active = false;
            applyTransform(i, r);
            continue;
          }
          respawnEdgeState(width, height, r);
        }

        applyTransform(i, r);
      }

      rafId = window.requestAnimationFrame(frame);
    };

    rafId = window.requestAnimationFrame(frame);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerleave', onPointerLeave);
      window.removeEventListener('pointerdown', onPointerDown);
    };
  }, []);

  const trailOuterFill = isDark ? 'rgba(139, 92, 246, 0.16)' : 'rgba(79, 99, 255, 0.14)';
  const trailInnerFill = isDark ? 'rgba(165, 180, 252, 0.34)' : 'rgba(109, 124, 255, 0.28)';
  const topWingFill = isDark ? 'rgba(248, 250, 252, 0.96)' : 'rgba(255, 255, 255, 0.98)';
  const bottomWingFill = isDark ? 'rgba(139, 157, 255, 0.88)' : 'rgba(129, 140, 248, 0.86)';
  const keelFill = isDark ? 'rgba(99, 102, 241, 0.76)' : 'rgba(79, 70, 229, 0.66)';
  const edgeStroke = isDark ? 'rgba(255, 255, 255, 0.42)' : 'rgba(79, 99, 255, 0.36)';

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-0 pointer-events-none overflow-hidden"
      style={{ contain: 'strict' }}
    >
      {/* Pre-allocated GPU Ripple Pool */}
      {Array.from({ length: RIPPLE_POOL }).map((_, idx) => (
        <div
          key={`ripple-${idx}`}
          ref={(el) => {
            rippleElsRef.current[idx] = el;
          }}
          className="absolute w-12 h-12 rounded-full border border-nexora-electric/50 dark:border-nexora-violet/50 opacity-0 will-change-transform"
        />
      ))}

      {/* Pre-allocated GPU Paper Rocket Pool */}
      {Array.from({ length: TOTAL_ROCKETS }).map((_, idx) => (
        <svg
          key={`rocket-${idx}`}
          ref={(el) => {
            rocketElsRef.current[idx] = el;
          }}
          viewBox="0 0 84 40"
          className="absolute top-0 left-0 w-[68px] h-[32px] opacity-0 will-change-transform"
          style={{
            transformOrigin: `${ORIGIN_X}px ${ORIGIN_Y}px`,
            backfaceVisibility: 'hidden',
            contain: 'layout style paint'
          }}
        >
          {/* Tapered soft contrail */}
          <polygon points="4,20 44,18.7 44,21.3" fill={trailOuterFill} />
          <polygon points="22,20 46,19.2 46,20.8" fill={trailInnerFill} />

          {/* Folded origami paper rocket */}
          <polygon points="78,20 40,6 50,20" fill={topWingFill} />
          <polygon points="78,20 50,20 40,34" fill={bottomWingFill} />
          <polygon points="78,20 50,20 45,25.5" fill={keelFill} />
          <polyline
            points="40,6 78,20 40,34 50,20 40,6"
            fill="none"
            stroke={edgeStroke}
            strokeWidth="1"
            strokeLinejoin="round"
          />
        </svg>
      ))}
    </div>
  );
}
