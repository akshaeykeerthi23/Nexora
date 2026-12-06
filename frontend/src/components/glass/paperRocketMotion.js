export const AMBIENT_COUNT = 12;
export const BURST_POOL = 12;
export const TOTAL_ROCKETS = AMBIENT_COUNT + BURST_POOL;
export const RIPPLE_POOL = 6;

export const SPRITE_W = 80;
export const SPRITE_H = 38;
export const ORIGIN_X = 52;
export const ORIGIN_Y = 19;
export const EDGE_MARGIN = 110;
export const KEYFRAME_STEPS = 28;
const FINE_STEPS = 80;

const spriteCache = new Map();

export function rand(min, max, random = Math.random) {
  return min + random() * (max - min);
}

export function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

/**
 * Unwraps target degrees relative to prevDeg so CSS transform rotation
 * interpolates smoothly through the +/-180 deg seam without spinning backwards.
 */
export function unwrapAngleDeg(prevDeg, targetDeg) {
  let diff = targetDeg - prevDeg;
  while (diff > 180) diff -= 360;
  while (diff < -180) diff += 360;
  return prevDeg + diff;
}

/**
 * Computes the exit point of a ray (x0, y0) + d * dir(angleRad)
 * hitting the viewport boundary expanded by `margin`.
 */
export function rayExitPoint(x0, y0, angleRad, width, height, margin = EDGE_MARGIN) {
  const cos = Math.cos(angleRad);
  const sin = Math.sin(angleRad);
  const minX = -margin;
  const maxX = width + margin;
  const minY = -margin;
  const maxY = height + margin;

  let minT = Infinity;

  if (cos > 1e-4) {
    const t = (maxX - x0) / cos;
    if (t > 0 && t < minT) minT = t;
  } else if (cos < -1e-4) {
    const t = (minX - x0) / cos;
    if (t > 0 && t < minT) minT = t;
  }

  if (sin > 1e-4) {
    const t = (maxY - y0) / sin;
    if (t > 0 && t < minT) minT = t;
  } else if (sin < -1e-4) {
    const t = (minY - y0) / sin;
    if (t > 0 && t < minT) minT = t;
  }

  if (!Number.isFinite(minT) || minT < 160) {
    minT = Math.max(width, height, 600) + margin * 2;
  }

  return {
    x: x0 + cos * minT,
    y: y0 + sin * minT
  };
}

/**
 * Arc-length re-parameterizes a cubic Bezier curve into evenly-paced compositor
 * samples with C1 continuous headings.
 */
export function sampleBezierFlight({
  p0,
  p1,
  p2,
  p3,
  baseSpeedPxSec,
  speedMode = 'cruise',
  initialAngleRad = null
}) {
  const bx = new Float64Array(FINE_STEPS + 1);
  const by = new Float64Array(FINE_STEPS + 1);
  const cumLen = new Float64Array(FINE_STEPS + 1);

  for (let j = 0; j <= FINE_STEPS; j += 1) {
    const t = j / FINE_STEPS;
    const mt = 1 - t;
    const mt2 = mt * mt;
    const t2 = t * t;

    const w0 = mt2 * mt;
    const w1 = 3 * mt2 * t;
    const w2 = 3 * mt * t2;
    const w3 = t2 * t;

    const x = w0 * p0.x + w1 * p1.x + w2 * p2.x + w3 * p3.x;
    const y = w0 * p0.y + w1 * p1.y + w2 * p2.y + w3 * p3.y;
    bx[j] = x;
    by[j] = y;

    if (j > 0) {
      cumLen[j] = cumLen[j - 1] + Math.hypot(x - bx[j - 1], y - by[j - 1]);
    }
  }

  const totalLen = Math.max(cumLen[FINE_STEPS], 1);
  const speed = Math.max(baseSpeedPxSec, 40);
  const durationMs = clamp((totalLen / speed) * 1000, 650, 22000);

  const xs = new Float64Array(KEYFRAME_STEPS + 1);
  const ys = new Float64Array(KEYFRAME_STEPS + 1);
  const offsets = new Float64Array(KEYFRAME_STEPS + 1);

  let fineCursor = 0;
  for (let k = 0; k <= KEYFRAME_STEPS; k += 1) {
    const u = k / KEYFRAME_STEPS;
    offsets[k] = u;

    let arcFrac = u;
    if (speedMode === 'launch') {
      arcFrac = Math.min(1, u + 0.14 * Math.sin(u * Math.PI));
    } else if (speedMode === 'dodge') {
      arcFrac = Math.min(1, u + 0.11 * Math.sin(u * Math.PI));
    }

    const targetLen = arcFrac * totalLen;
    while (fineCursor < FINE_STEPS - 1 && cumLen[fineCursor + 1] < targetLen) {
      fineCursor += 1;
    }

    const segStart = cumLen[fineCursor];
    const segEnd = cumLen[fineCursor + 1];
    const span = segEnd - segStart;
    const frac = span > 1e-6 ? clamp((targetLen - segStart) / span, 0, 1) : 0;

    xs[k] = bx[fineCursor] + (bx[fineCursor + 1] - bx[fineCursor]) * frac;
    ys[k] = by[fineCursor] + (by[fineCursor + 1] - by[fineCursor]) * frac;
  }

  const samples = new Array(KEYFRAME_STEPS + 1);
  let prevDeg = initialAngleRad !== null ? (initialAngleRad * 180) / Math.PI : null;

  for (let k = 0; k <= KEYFRAME_STEPS; k += 1) {
    let rawRad;
    if (k === 0 && initialAngleRad !== null) {
      rawRad = initialAngleRad;
    } else if (k === 0) {
      rawRad = Math.atan2(ys[1] - ys[0], xs[1] - xs[0]);
    } else if (k === KEYFRAME_STEPS) {
      rawRad = Math.atan2(ys[k] - ys[k - 1], xs[k] - xs[k - 1]);
    } else {
      rawRad = Math.atan2(ys[k + 1] - ys[k - 1], xs[k + 1] - xs[k - 1]);
    }

    const rawDeg = (rawRad * 180) / Math.PI;
    const deg = prevDeg === null ? rawDeg : unwrapAngleDeg(prevDeg, rawDeg);
    prevDeg = deg;

    samples[k] = {
      offset: offsets[k],
      x: xs[k],
      y: ys[k],
      deg
    };
  }

  return { samples, durationMs };
}

/**
 * Evaluates exact compositor-interpolated sample position and angle at progress u in [0, 1].
 */
export function evaluateFlightSample(samples, u, out = { x: 0, y: 0, deg: 0 }) {
  const clampedU = clamp(u, 0, 1);
  const lastIdx = samples.length - 1;
  const exact = clampedU * lastIdx;
  const i0 = Math.min(Math.floor(exact), lastIdx - 1);
  const frac = exact - i0;
  const s0 = samples[i0];
  const s1 = samples[i0 + 1];

  out.x = s0.x + (s1.x - s0.x) * frac;
  out.y = s0.y + (s1.y - s0.y) * frac;
  out.deg = s0.deg + (s1.deg - s0.deg) * frac;
  return out;
}

export function formatRocketTransform(x, y, deg, scale) {
  const px = x - ORIGIN_X;
  const py = y - ORIGIN_Y;
  return `translate3d(${px.toFixed(2)}px, ${py.toFixed(2)}px, 0) rotate(${deg.toFixed(2)}deg) scale(${scale.toFixed(3)})`;
}

export function buildWaapiKeyframes(samples, scale, { fadeInOut = false, peakAlpha = 0.96 } = {}) {
  const last = samples.length - 1;
  return samples.map((s, idx) => {
    const scaleFactor = fadeInOut && idx === 0 ? scale * 0.72 : scale;
    const frame = {
      offset: s.offset,
      transform: formatRocketTransform(s.x, s.y, s.deg, scaleFactor)
    };
    if (fadeInOut) {
      if (idx === 0 || idx === last) frame.opacity = 0;
      else frame.opacity = peakAlpha;
    }
    return frame;
  });
}

export function createAmbientFlight(width, height, random = Math.random) {
  const depth = rand(0.74, 1.14, random);
  const scale = depth;
  const alpha = clamp(0.46 + (depth - 0.74) * 1.1, 0.44, 0.92);
  const baseSpeedPxSec = 118 + (depth - 0.74) * 190; // 118..194 px/s

  let p0;
  let heading;
  if (random() < 0.68) {
    p0 = { x: -EDGE_MARGIN, y: rand(height * 0.1, height * 0.92, random) };
    heading = rand(-0.38, 0.14, random);
  } else {
    p0 = { x: rand(-30, width * 0.75, random), y: height + EDGE_MARGIN };
    heading = rand(-1.08, -0.44, random);
  }

  const p3 = rayExitPoint(p0.x, p0.y, heading, width, height, EDGE_MARGIN);
  const dx = p3.x - p0.x;
  const dy = p3.y - p0.y;
  const chord = Math.max(Math.hypot(dx, dy), 1);
  const nx = -dy / chord;
  const ny = dx / chord;
  const sway = rand(28, 78, random) * (random() < 0.5 ? 1 : -1);

  const p1 = {
    x: p0.x + Math.cos(heading) * (chord * 0.33) + nx * sway * 0.7,
    y: p0.y + Math.sin(heading) * (chord * 0.33) + ny * sway * 0.7
  };
  const p2 = {
    x: p0.x + dx * 0.67 - nx * sway * 0.7,
    y: p0.y + dy * 0.67 - ny * sway * 0.7
  };

  const { samples, durationMs } = sampleBezierFlight({
    p0,
    p1,
    p2,
    p3,
    baseSpeedPxSec,
    speedMode: 'cruise'
  });

  return {
    samples,
    durationMs,
    scale,
    alpha,
    burst: false
  };
}

export function createClickFlight(x, y, width, height, random = Math.random) {
  const angle = rand(-0.96, -0.2, random);
  const scale = rand(0.92, 1.14, random);
  const alpha = 0.95;
  const baseSpeedPxSec = rand(300, 410, random);

  const p0 = { x, y };
  const p3 = rayExitPoint(x, y, angle, width, height, EDGE_MARGIN);
  const dx = p3.x - p0.x;
  const dy = p3.y - p0.y;
  const chord = Math.max(Math.hypot(dx, dy), 1);
  const nx = -dy / chord;
  const ny = dx / chord;
  const arch = rand(-55, 55, random);

  const p1 = {
    x: p0.x + Math.cos(angle) * (chord * 0.34),
    y: p0.y + Math.sin(angle) * (chord * 0.34)
  };
  const p2 = {
    x: p0.x + dx * 0.68 + nx * arch,
    y: p0.y + dy * 0.68 + ny * arch
  };

  const { samples, durationMs } = sampleBezierFlight({
    p0,
    p1,
    p2,
    p3,
    baseSpeedPxSec,
    speedMode: 'launch',
    initialAngleRad: angle
  });

  return {
    samples,
    durationMs,
    scale,
    alpha,
    burst: true
  };
}

export function createDeflectFlight(
  rx,
  ry,
  currentRad,
  px,
  py,
  width,
  height,
  { scale, alpha, burst = false },
  random = Math.random
) {
  let escapeAngle = Math.atan2(ry - py, rx - px);
  escapeAngle += Math.cos(escapeAngle) >= 0 ? -0.18 : 0.18;
  escapeAngle += rand(-0.1, 0.1, random);

  const p0 = { x: rx, y: ry };
  const p3 = rayExitPoint(rx, ry, escapeAngle, width, height, EDGE_MARGIN);
  const dx = p3.x - p0.x;
  const dy = p3.y - p0.y;
  const chord = Math.max(Math.hypot(dx, dy), 1);

  const lead = clamp(chord * 0.32, 48, 210);
  const p1 = {
    x: p0.x + Math.cos(currentRad) * lead,
    y: p0.y + Math.sin(currentRad) * lead
  };
  const p2 = {
    x: p3.x - Math.cos(escapeAngle) * (chord * 0.32),
    y: p3.y - Math.sin(escapeAngle) * (chord * 0.32)
  };

  const baseSpeedPxSec = burst ? rand(310, 390, random) : rand(245, 325, random);
  const { samples, durationMs } = sampleBezierFlight({
    p0,
    p1,
    p2,
    p3,
    baseSpeedPxSec,
    speedMode: 'dodge',
    initialAngleRad: currentRad
  });

  return {
    samples,
    durationMs,
    scale,
    alpha,
    burst
  };
}

function buildSvgSpriteFallback(isDark) {
  const trailOuter = isDark ? 'rgba(139,92,246,0.22)' : 'rgba(79,99,255,0.18)';
  const trailInner = isDark ? 'rgba(165,180,252,0.40)' : 'rgba(109,124,255,0.34)';
  const topWing = isDark ? 'rgba(248,250,252,0.97)' : 'rgba(255,255,255,0.98)';
  const bottomWing = isDark ? 'rgba(139,157,255,0.88)' : 'rgba(129,140,248,0.88)';
  const keel = isDark ? 'rgba(99,102,241,0.78)' : 'rgba(79,70,229,0.68)';
  const stroke = isDark ? 'rgba(255,255,255,0.44)' : 'rgba(79,99,255,0.38)';

  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${SPRITE_W} ${SPRITE_H}">` +
    `<polygon points="2,19 46,17.5 46,20.5" fill="${trailOuter}"/>` +
    `<polygon points="20,19 47,18.2 47,19.8" fill="${trailInner}"/>` +
    `<polygon points="75,19 38,6 48,19" fill="${topWing}"/>` +
    `<polygon points="75,19 48,19 38,32" fill="${bottomWing}"/>` +
    `<polygon points="75,19 48,19 43,24.5" fill="${keel}"/>` +
    `<polyline points="38,6 75,19 38,32 48,19 38,6" fill="none" stroke="${stroke}" stroke-width="1" stroke-linejoin="round"/>` +
    `</svg>`;

  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

/**
 * Renders a 3x Retina pre-anti-aliased origami rocket bitmap once per theme so every
 * flying layer is a single hardware-composited texture with zero vector re-tessellation.
 */
export function getRocketSpriteUrl(isDark) {
  const key = isDark ? 'dark' : 'light';
  if (spriteCache.has(key)) return spriteCache.get(key);

  if (typeof document === 'undefined') {
    const uri = buildSvgSpriteFallback(isDark);
    spriteCache.set(key, uri);
    return uri;
  }

  try {
    const dpr = 3;
    const canvas = document.createElement('canvas');
    canvas.width = SPRITE_W * dpr;
    canvas.height = SPRITE_H * dpr;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      const uri = buildSvgSpriteFallback(isDark);
      spriteCache.set(key, uri);
      return uri;
    }

    ctx.scale(dpr, dpr);

    // Tapered soft gradient contrail
    const outerGrad = ctx.createLinearGradient(2, 19, 47, 19);
    outerGrad.addColorStop(0, isDark ? 'rgba(139, 92, 246, 0)' : 'rgba(79, 99, 255, 0)');
    outerGrad.addColorStop(1, isDark ? 'rgba(139, 92, 246, 0.24)' : 'rgba(79, 99, 255, 0.20)');
    ctx.beginPath();
    ctx.moveTo(2, 19);
    ctx.lineTo(47, 17.5);
    ctx.lineTo(47, 20.5);
    ctx.closePath();
    ctx.fillStyle = outerGrad;
    ctx.fill();

    const innerGrad = ctx.createLinearGradient(16, 19, 47.5, 19);
    innerGrad.addColorStop(0, isDark ? 'rgba(165, 180, 252, 0)' : 'rgba(109, 124, 255, 0)');
    innerGrad.addColorStop(1, isDark ? 'rgba(165, 180, 252, 0.42)' : 'rgba(109, 124, 255, 0.36)');
    ctx.beginPath();
    ctx.moveTo(16, 19);
    ctx.lineTo(47.5, 18.2);
    ctx.lineTo(47.5, 19.8);
    ctx.closePath();
    ctx.fillStyle = innerGrad;
    ctx.fill();

    // Subtle soft atmospheric lift baked into cached sprite (0ms runtime shader cost)
    ctx.save();
    ctx.shadowColor = isDark ? 'rgba(99, 102, 241, 0.34)' : 'rgba(79, 99, 255, 0.18)';
    ctx.shadowBlur = 3;
    ctx.shadowOffsetY = 1.5;

    // Upper bright wing
    ctx.beginPath();
    ctx.moveTo(75, 19);
    ctx.lineTo(38, 6);
    ctx.lineTo(48, 19);
    ctx.closePath();
    ctx.fillStyle = isDark ? 'rgba(248, 250, 252, 0.97)' : 'rgba(255, 255, 255, 0.98)';
    ctx.fill();

    // Lower tinted wing
    ctx.beginPath();
    ctx.moveTo(75, 19);
    ctx.lineTo(48, 19);
    ctx.lineTo(38, 32);
    ctx.closePath();
    ctx.fillStyle = isDark ? 'rgba(139, 157, 255, 0.88)' : 'rgba(129, 140, 248, 0.88)';
    ctx.fill();
    ctx.restore();

    // Inner fold keel
    ctx.beginPath();
    ctx.moveTo(75, 19);
    ctx.lineTo(48, 19);
    ctx.lineTo(43, 24.5);
    ctx.closePath();
    ctx.fillStyle = isDark ? 'rgba(99, 102, 241, 0.78)' : 'rgba(79, 70, 229, 0.68)';
    ctx.fill();

    // Crisp wing contour stroke
    ctx.beginPath();
    ctx.moveTo(38, 6);
    ctx.lineTo(75, 19);
    ctx.lineTo(38, 32);
    ctx.lineTo(48, 19);
    ctx.closePath();
    ctx.strokeStyle = isDark ? 'rgba(255, 255, 255, 0.44)' : 'rgba(79, 99, 255, 0.38)';
    ctx.lineWidth = 1.05;
    ctx.lineJoin = 'round';
    ctx.stroke();

    const dataUrl = canvas.toDataURL('image/png');
    const result = dataUrl && dataUrl.startsWith('data:image/png') ? dataUrl : buildSvgSpriteFallback(isDark);
    spriteCache.set(key, result);
    return result;
  } catch {
    const uri = buildSvgSpriteFallback(isDark);
    spriteCache.set(key, uri);
    return uri;
  }
}
