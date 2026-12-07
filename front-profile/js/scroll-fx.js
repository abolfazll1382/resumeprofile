export function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

export function easeOutCubic(t) {
  const x = clamp(t, 0, 1);
  return 1 - Math.pow(1 - x, 3);
}

export function easeInCubic(t) {
  const x = clamp(t, 0, 1);
  return x * x * x;
}

/**
 * Computes a continuous three-zone scroll lifecycle (enter -> reading zone -> exit)
 * for text blocks, headings, and cards so elements reveal with directional masking,
 * 3D perspective depth, and ember highlight, stay 100% sharp in the reading band,
 * and compress/dissolve upward as they leave the top of the viewport.
 */
export function computeBandLifecycle(rectTop, rectHeight, viewportHeight, options = {}) {
  const vh = Math.max(1, viewportHeight);
  const h = Math.max(1, rectHeight);
  const enterStart = options.enterStart ?? 0.96;
  const enterEnd = options.enterEnd ?? 0.62;
  const exitStart = options.exitStart ?? 0.30;
  const exitEnd = options.exitEnd ?? 0.04;
  const maxEnterShift = options.maxEnterShift ?? 44;
  const maxExitShift = options.maxExitShift ?? 40;
  const maxBlur = options.maxBlur ?? 9;
  const maxTilt = options.maxTilt ?? 8;

  const rawEnter = options.forceEntered
    ? 1
    : clamp((vh * enterStart - rectTop) / Math.max(1, vh * (enterStart - enterEnd)), 0, 1);
  const enter = easeOutCubic(rawEnter);

  const rectBottom = rectTop + h;
  const rawExit = clamp((rectBottom - vh * exitEnd) / Math.max(1, vh * (exitStart - exitEnd)), 0, 1);
  const exit = easeOutCubic(rawExit);

  const visibility = Math.min(enter, exit);
  const offsetY = (1 - enter) * maxEnterShift - (1 - exit) * maxExitShift;
  const scale = 0.935 + 0.065 * visibility;
  const tiltDeg = (1 - enter) * maxTilt - (1 - exit) * (maxTilt * 0.85);
  const blurPx = (1 - enter) * maxBlur + (1 - exit) * maxBlur;
  const clipBottom = (1 - enter) * 100;
  const clipTop = (1 - exit) * 100;

  // Peaks when actively crossing the enter or exit transition boundary.
  const enterEdge = Math.sin(clamp(rawEnter, 0, 1) * Math.PI);
  const exitEdge = Math.sin(clamp(rawExit, 0, 1) * Math.PI);
  const emberEdge = clamp(Math.max(enterEdge, exitEdge), 0, 1);

  let phase = 'steady';
  if (rawEnter <= 0) phase = 'below';
  else if (rawEnter < 1) phase = 'entering';
  else if (rawExit <= 0) phase = 'above';
  else if (rawExit < 1) phase = 'exiting';

  return {
    rawEnter,
    rawExit,
    enter,
    exit,
    visibility,
    offsetY,
    scale,
    tiltDeg,
    blurPx,
    clipBottom,
    clipTop,
    emberEdge,
    phase,
  };
}

/**
 * Computes staggered scroll-out transforms for the hero section:
 * name lines split horizontally in opposite directions while lifting,
 * the portrait executes a shutter clip and scale recession,
 * and supporting copy cascades upward with soft charcoal blur.
 */
export function computeHeroExit(scrollY, heroHeight, drift = 0.16) {
  const h = Math.max(240, heroHeight || 700);
  const raw = clamp(scrollY / (h * 0.72), 0, 1);
  const eased = easeInCubic(raw);

  return {
    progress: raw,
    eased,
    nameSplitX: raw * 46,
    nameLiftY: -scrollY * (drift * 1.25),
    nameScale: 1 - eased * 0.09,
    nameBlur: eased * 9,
    nameOpacity: clamp(1 - eased * 1.1, 0, 1),
    portraitLiftY: -scrollY * (drift * 0.7),
    portraitClipTop: eased * 64,
    portraitScale: 1 - eased * 0.08,
    portraitBlur: eased * 6,
    portraitOpacity: clamp(1 - eased * 1.12, 0, 1),
    copyLiftY: -scrollY * (drift * 1.45),
    copyBlur: Math.max(0, (raw - 0.08) / 0.92) * 8,
    copyOpacity: clamp(1 - Math.pow(clamp((raw - 0.04) / 0.82, 0, 1), 1.5), 0, 1),
  };
}

/**
 * Computes bidirectional word-ignition progress for the editorial bio lead:
 * lights up from 0 -> 1 as the paragraph climbs into view, then dims and fades
 * cleanly as it exits past the top reading edge.
 */
export function computeIgniteProgress(rectTop, rectHeight, viewportHeight) {
  const vh = Math.max(1, viewportHeight);
  const h = Math.max(1, rectHeight);
  const enterP = clamp((vh * 0.90 - rectTop) / Math.max(1, vh * 0.42 + h * 0.65), 0, 1);
  const exitP = clamp((rectTop + h - vh * 0.06) / Math.max(1, vh * 0.30), 0, 1);
  return {
    enterP,
    exitP,
    combined: clamp(enterP * exitP, 0, 1),
  };
}
