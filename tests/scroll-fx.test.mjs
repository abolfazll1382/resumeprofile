import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clamp,
  computeBandLifecycle,
  computeHeroExit,
  computeIgniteProgress,
} from '../new-update/js/scroll-fx.js';

test('clamp constrains values to [min, max]', () => {
  assert.equal(clamp(-5, 0, 1), 0);
  assert.equal(clamp(0.4, 0, 1), 0.4);
  assert.equal(clamp(4, 0, 1), 1);
});

test('computeBandLifecycle transitions cleanly through below -> entering -> steady -> exiting -> above', () => {
  const vh = 900;
  const h = 200;

  const below = computeBandLifecycle(950, h, vh);
  assert.equal(below.phase, 'below');
  assert.equal(below.visibility, 0);
  assert.equal(below.clipBottom, 100);
  assert.ok(below.offsetY > 0);

  const entering = computeBandLifecycle(700, h, vh);
  assert.equal(entering.phase, 'entering');
  assert.ok(entering.enter > 0 && entering.enter < 1);
  assert.ok(entering.emberEdge > 0);
  assert.ok(entering.blurPx > 0);

  const forced = computeBandLifecycle(850, h, vh, { forceEntered: true });
  assert.equal(forced.phase, 'steady');
  assert.equal(forced.visibility, 1);
  assert.equal(forced.blurPx, 0);

  const steady = computeBandLifecycle(360, h, vh);
  assert.equal(steady.phase, 'steady');
  assert.equal(steady.visibility, 1);
  assert.equal(steady.blurPx, 0);
  assert.equal(steady.tiltDeg, 0);
  assert.equal(steady.clipTop, 0);
  assert.equal(steady.clipBottom, 0);

  const exiting = computeBandLifecycle(-50, h, vh);
  assert.equal(exiting.phase, 'exiting');
  assert.ok(exiting.exit > 0 && exiting.exit < 1);
  assert.ok(exiting.offsetY < 0);
  assert.ok(exiting.clipTop > 0);
  assert.ok(exiting.blurPx > 0);

  const above = computeBandLifecycle(-250, h, vh);
  assert.equal(above.phase, 'above');
  assert.equal(above.visibility, 0);
  assert.equal(above.clipTop, 100);
});

test('computeHeroExit keeps hero pristine at scrollY=0 and splits/clips as user scrolls', () => {
  const atTop = computeHeroExit(0, 800, 0.16);
  assert.equal(atTop.progress, 0);
  assert.equal(atTop.nameSplitX, 0);
  assert.equal(atTop.nameOpacity, 1);
  assert.equal(atTop.portraitClipTop, 0);
  assert.equal(atTop.copyBlur, 0);

  const mid = computeHeroExit(320, 800, 0.16);
  assert.ok(mid.progress > 0 && mid.progress < 1);
  assert.ok(mid.nameSplitX > 10);
  assert.ok(mid.nameScale < 1);
  assert.ok(mid.portraitClipTop > 0);
  assert.ok(mid.copyOpacity < 1);

  const past = computeHeroExit(900, 800, 0.16);
  assert.equal(past.progress, 1);
  assert.equal(past.nameOpacity, 0);
  assert.equal(past.portraitOpacity, 0);
  assert.equal(past.copyOpacity, 0);
});

test('computeIgniteProgress lights up in center and dims on exit', () => {
  const vh = 900;
  const h = 140;

  const low = computeIgniteProgress(850, h, vh);
  const center = computeIgniteProgress(320, h, vh);
  const leaving = computeIgniteProgress(-100, h, vh);

  assert.ok(low.combined < center.combined);
  assert.ok(center.combined > 0.9);
  assert.ok(leaving.combined < center.combined);
});
