import React, { useEffect, useMemo, useRef } from 'react';
import { useTheme } from '../../context/ThemeContext';
import {
  AMBIENT_COUNT,
  EDGE_MARGIN,
  ORIGIN_X,
  ORIGIN_Y,
  RIPPLE_POOL,
  SPRITE_H,
  SPRITE_W,
  TOTAL_ROCKETS,
  buildWaapiKeyframes,
  clamp,
  createAmbientFlight,
  createClickFlight,
  createDeflectFlight,
  evaluateFlightSample,
  formatRocketTransform,
  getRocketSpriteUrl,
  rand
} from './paperRocketMotion';

const DODGE_RADIUS_SQ = 145 * 145;
const DODGE_COOLDOWN_MS = 450;

function getAnimTimeMs(anim) {
  if (!anim) return 0;
  const t = anim.currentTime;
  if (typeof t === 'number') return t;
  if (t && typeof t.value === 'number') return t.value;
  return 0;
}

export default function PaperRocketsCanvas() {
  const { isDark } = useTheme();
  const rocketElsRef = useRef([]);
  const rippleElsRef = useRef([]);

  const spriteUrl = useMemo(() => getRocketSpriteUrl(isDark), [isDark]);

  useEffect(() => {
    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    let width = window.innerWidth;
    let height = window.innerHeight;
    let disposed = false;

    const firstEl = rocketElsRef.current[0];
    const supportsWaapi = Boolean(firstEl && typeof firstEl.animate === 'function');

    // Graceful static placement when reduced-motion is preferred or WAAPI is unavailable
    if (reducedMotion || !supportsWaapi) {
      for (let i = 0; i < AMBIENT_COUNT; i += 1) {
        const el = rocketElsRef.current[i];
        if (!el) continue;
        const flight = createAmbientFlight(width, height);
        const pos = evaluateFlightSample(flight.samples, rand(0.2, 0.8));
        el.style.opacity = flight.alpha.toFixed(3);
        el.style.transform = formatRocketTransform(pos.x, pos.y, pos.deg, flight.scale);
      }
      return undefined;
    }

    const slots = Array.from({ length: TOTAL_ROCKETS }, (_, i) => ({
      index: i,
      active: false,
      burst: i >= AMBIENT_COUNT,
      anim: null,
      samples: null,
      durationMs: 0,
      scale: 1,
      alpha: 0,
      cooldownUntil: 0
    }));

    const clearAnim = (slot) => {
      if (slot.anim) {
        slot.anim.onfinish = null;
        slot.anim.cancel();
        slot.anim = null;
      }
    };

    const startFlightOnSlot = (slot, flight, { fadeInOut = false, initialProgress = 0, cooldownMs = 0 } = {}) => {
      if (disposed) return;
      const el = rocketElsRef.current[slot.index];
      if (!el) return;

      clearAnim(slot);

      slot.active = true;
      slot.burst = flight.burst;
      slot.samples = flight.samples;
      slot.durationMs = flight.durationMs;
      slot.scale = flight.scale;
      slot.alpha = flight.alpha;
      slot.cooldownUntil = cooldownMs > 0 ? performance.now() + cooldownMs : 0;

      // Off-screen resting transform avoids frame-gap flicker on WAAPI fill: 'none' completion
      el.style.transform = 'translate3d(-320px, -320px, 0)';
      el.style.opacity = fadeInOut ? '0' : flight.alpha.toFixed(3);

      const keyframes = buildWaapiKeyframes(flight.samples, flight.scale, {
        fadeInOut,
        peakAlpha: flight.alpha
      });

      const anim = el.animate(keyframes, {
        duration: flight.durationMs,
        easing: 'linear',
        fill: 'none'
      });

      if (initialProgress > 0) {
        anim.currentTime = initialProgress * flight.durationMs;
      }

      slot.anim = anim;

      anim.onfinish = () => {
        if (disposed || slot.anim !== anim) return;
        clearAnim(slot);

        if (slot.burst) {
          slot.active = false;
          slot.samples = null;
          el.style.opacity = '0';
          return;
        }

        launchAmbient(slot, false);
      };
    };

    const launchAmbient = (slot, staggerOnMount = false) => {
      const flight = createAmbientFlight(width, height);
      const initialProgress = staggerOnMount ? rand(0.06, 0.88) : 0;
      startFlightOnSlot(slot, flight, { fadeInOut: false, initialProgress });
    };

    for (let i = 0; i < AMBIENT_COUNT; i += 1) {
      launchAmbient(slots[i], true);
    }

    let burstCursor = 0;
    let rippleCursor = 0;
    const activeRipples = new Set();
    const pointer = { x: -9999, y: -9999, active: false };
    let sensorRafId = 0;
    const sampleScratch = { x: 0, y: 0, deg: 0 };

    const stopSensor = () => {
      if (sensorRafId) {
        window.cancelAnimationFrame(sensorRafId);
        sensorRafId = 0;
      }
    };

    const checkPointerDraft = (now) => {
      sensorRafId = 0;
      if (disposed || !pointer.active) return;

      for (let i = 0; i < TOTAL_ROCKETS; i += 1) {
        const slot = slots[i];
        if (!slot.active || !slot.anim || !slot.samples || now < slot.cooldownUntil) {
          continue;
        }

        const u = clamp(getAnimTimeMs(slot.anim) / slot.durationMs, 0, 1);
        if (u > 0.92) continue;

        evaluateFlightSample(slot.samples, u, sampleScratch);
        const rx = sampleScratch.x;
        const ry = sampleScratch.y;

        if (rx < -20 || rx > width + 20 || ry < -20 || ry > height + 20) continue;

        const dx = rx - pointer.x;
        const dy = ry - pointer.y;
        const distSq = dx * dx + dy * dy;

        if (distSq < DODGE_RADIUS_SQ && distSq > 1) {
          const currentRad = (sampleScratch.deg * Math.PI) / 180;
          const deflectFlight = createDeflectFlight(
            rx,
            ry,
            currentRad,
            pointer.x,
            pointer.y,
            width,
            height,
            { scale: slot.scale, alpha: slot.alpha, burst: slot.burst }
          );
          startFlightOnSlot(slot, deflectFlight, {
            fadeInOut: false,
            cooldownMs: DODGE_COOLDOWN_MS
          });
        }
      }

      if (!disposed && pointer.active) {
        sensorRafId = window.requestAnimationFrame(checkPointerDraft);
      }
    };

    const ensureSensor = () => {
      if (!sensorRafId && pointer.active && !disposed) {
        sensorRafId = window.requestAnimationFrame(checkPointerDraft);
      }
    };

    const onResize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
    };

    const onPointerMove = (e) => {
      if (e.pointerType === 'touch') return;
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      pointer.active = true;
      ensureSensor();
    };

    const onPointerLeave = () => {
      pointer.active = false;
      stopSensor();
    };

    const onVisibilityChange = () => {
      if (document.hidden) {
        stopSensor();
      } else if (pointer.active) {
        ensureSensor();
      }
    };

    const triggerRipple = (x, y) => {
      const el = rippleElsRef.current[rippleCursor];
      rippleCursor = (rippleCursor + 1) % RIPPLE_POOL;
      if (!el || typeof el.animate !== 'function') return;

      el.style.transform = 'translate3d(-200px, -200px, 0)';
      el.style.opacity = '0';

      const anim = el.animate(
        [
          { transform: `translate3d(${x - 24}px, ${y - 24}px, 0) scale(0.25)`, opacity: 0.58 },
          { transform: `translate3d(${x - 24}px, ${y - 24}px, 0) scale(2.35)`, opacity: 0 }
        ],
        {
          duration: 540,
          easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
          fill: 'none'
        }
      );

      activeRipples.add(anim);
      anim.onfinish = () => {
        activeRipples.delete(anim);
        anim.cancel();
      };
    };

    const onPointerDown = (e) => {
      triggerRipple(e.clientX, e.clientY);

      const poolSpan = TOTAL_ROCKETS - AMBIENT_COUNT;
      const slot = slots[AMBIENT_COUNT + burstCursor];
      burstCursor = (burstCursor + 1) % poolSpan;

      const flight = createClickFlight(e.clientX, e.clientY, width, height);
      startFlightOnSlot(slot, flight, {
        fadeInOut: true,
        cooldownMs: DODGE_COOLDOWN_MS
      });
    };

    window.addEventListener('resize', onResize, { passive: true });
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerleave', onPointerLeave);
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      disposed = true;
      stopSensor();
      window.removeEventListener('resize', onResize);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerleave', onPointerLeave);
      window.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('visibilitychange', onVisibilityChange);

      for (let i = 0; i < slots.length; i += 1) {
        clearAnim(slots[i]);
      }
      activeRipples.forEach((anim) => {
        anim.onfinish = null;
        anim.cancel();
      });
      activeRipples.clear();
    };
  }, []);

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
          className="absolute top-0 left-0 w-12 h-12 rounded-full border border-nexora-electric/50 dark:border-nexora-violet/50 opacity-0 will-change-transform"
          style={{
            transform: 'translate3d(-200px, -200px, 0)',
            backfaceVisibility: 'hidden'
          }}
        />
      ))}

      {/* Pre-allocated GPU Compositor Paper Rocket Sprite Pool */}
      {Array.from({ length: TOTAL_ROCKETS }).map((_, idx) => (
        <img
          key={`rocket-${idx}`}
          ref={(el) => {
            rocketElsRef.current[idx] = el;
          }}
          src={spriteUrl}
          alt=""
          width={SPRITE_W}
          height={SPRITE_H}
          loading="eager"
          decoding="sync"
          draggable={false}
          className="absolute top-0 left-0 opacity-0 will-change-transform select-none pointer-events-none"
          style={{
            width: `${SPRITE_W}px`,
            height: `${SPRITE_H}px`,
            transform: `translate3d(-${EDGE_MARGIN * 2}px, -${EDGE_MARGIN * 2}px, 0)`,
            transformOrigin: `${ORIGIN_X}px ${ORIGIN_Y}px`,
            backfaceVisibility: 'hidden'
          }}
        />
      ))}
    </div>
  );
}
