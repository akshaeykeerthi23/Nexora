import test from 'node:test';
import assert from 'node:assert/strict';

import {
  AMBIENT_COUNT,
  BURST_POOL,
  EDGE_MARGIN,
  KEYFRAME_STEPS,
  TOTAL_ROCKETS,
  buildWaapiKeyframes,
  createAmbientFlight,
  createClickFlight,
  createDeflectFlight,
  evaluateFlightSample,
  getRocketSpriteUrl,
  rayExitPoint,
  unwrapAngleDeg
} from '../src/components/glass/paperRocketMotion.js';

function makeSeededRandom(seed = 42) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

test('Paper rocket pool sizing and angle unwrapping across +/-180 deg boundary', () => {
  assert.equal(TOTAL_ROCKETS, AMBIENT_COUNT + BURST_POOL);
  assert.ok(KEYFRAME_STEPS >= 20);

  // Moving smoothly across -178 deg -> +179 deg should produce -181 deg, not +179 deg (+357 deg spin)
  const unwrapped = unwrapAngleDeg(-178, 179);
  assert.ok(Math.abs(unwrapped - -181) < 1e-9);

  const unwrappedPos = unwrapAngleDeg(178, -179);
  assert.ok(Math.abs(unwrappedPos - 181) < 1e-9);
});

test('Ambient Bezier flights have constant cruise spacing and exit cleanly offscreen', () => {
  const rng = makeSeededRandom(101);
  const w = 1440;
  const h = 900;

  for (let i = 0; i < 10; i += 1) {
    const flight = createAmbientFlight(w, h, rng);
    assert.equal(flight.burst, false);
    assert.equal(flight.samples.length, KEYFRAME_STEPS + 1);
    assert.ok(flight.durationMs >= 650 && flight.durationMs <= 22000);

    const last = flight.samples[flight.samples.length - 1];
    const outsideViewport =
      last.x <= -EDGE_MARGIN + 2 ||
      last.x >= w + EDGE_MARGIN - 2 ||
      last.y <= -EDGE_MARGIN + 2 ||
      last.y >= h + EDGE_MARGIN - 2;
    assert.equal(outsideViewport, true);

    // Check segment arc lengths are smooth & uniform (zero sudden jumps)
    const segLengths = [];
    for (let k = 1; k < flight.samples.length; k += 1) {
      const a = flight.samples[k - 1];
      const b = flight.samples[k];
      segLengths.push(Math.hypot(b.x - a.x, b.y - a.y));
      assert.ok(Math.abs(b.deg - a.deg) < 45, 'angle delta between samples must stay smooth');
    }

    const avg = segLengths.reduce((acc, v) => acc + v, 0) / segLengths.length;
    for (const seg of segLengths) {
      assert.ok(seg > avg * 0.72 && seg < avg * 1.28, `segment ${seg} should track uniform speed ~${avg}`);
    }
  }
});

test('Click launch starts exactly at click coordinates and builds smooth fade keyframes', () => {
  const rng = makeSeededRandom(202);
  const flight = createClickFlight(520, 410, 1280, 800, rng);

  assert.equal(flight.burst, true);
  assert.ok(Math.abs(flight.samples[0].x - 520) < 1e-6);
  assert.ok(Math.abs(flight.samples[0].y - 410) < 1e-6);

  const end = flight.samples[flight.samples.length - 1];
  assert.ok(end.x >= 1280 + EDGE_MARGIN - 2 || end.y <= -EDGE_MARGIN + 2);

  const keyframes = buildWaapiKeyframes(flight.samples, flight.scale, {
    fadeInOut: true,
    peakAlpha: flight.alpha
  });
  assert.equal(keyframes.length, flight.samples.length);
  assert.equal(keyframes[0].opacity, 0);
  assert.equal(keyframes[1].opacity, flight.alpha);
  assert.equal(keyframes[keyframes.length - 1].opacity, 0);
  assert.match(keyframes[1].transform, /^translate3d\(/);
});

test('Pointer deflection preserves current position & heading tangent continuously', () => {
  const rng = makeSeededRandom(303);
  const currentRad = -0.35;
  const expectedDeg = (currentRad * 180) / Math.PI;
  const deflect = createDeflectFlight(640, 360, currentRad, 670, 390, 1280, 720, {
    scale: 1,
    alpha: 0.85,
    burst: false
  }, rng);

  assert.equal(deflect.burst, false);
  assert.ok(Math.abs(deflect.samples[0].x - 640) < 1e-6);
  assert.ok(Math.abs(deflect.samples[0].y - 360) < 1e-6);
  assert.ok(Math.abs(deflect.samples[0].deg - expectedDeg) < 1e-6);

  const exit = rayExitPoint(640, 360, currentRad, 1280, 720, EDGE_MARGIN);
  assert.ok(exit.x >= 1280 + EDGE_MARGIN - 2 || exit.y <= -EDGE_MARGIN + 2);

  const mid = evaluateFlightSample(deflect.samples, 0.5);
  assert.ok(Number.isFinite(mid.x) && Number.isFinite(mid.y) && Number.isFinite(mid.deg));
});

test('Rocket sprite generator returns valid SVG data URI fallback in non-DOM test runtime', () => {
  const lightSprite = getRocketSpriteUrl(false);
  const darkSprite = getRocketSpriteUrl(true);

  assert.ok(lightSprite.startsWith('data:image/svg+xml;utf8,'));
  assert.ok(darkSprite.startsWith('data:image/svg+xml;utf8,'));
  assert.notEqual(lightSprite, darkSprite);
});
