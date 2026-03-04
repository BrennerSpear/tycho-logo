// Tycho Logo Designer — main entry point

const DEFAULTS = {
  exponent: 10,
  curveHeight: 300,
  curveWidth: 200,
  strokeWidth: 4,
  strokeColor: '#ffffff',
  numSamples: 64,
  baselineGap: 20,
  gapOffset: 8,
  baselineThickness: 4,
  lineCap: 'round',
  heightCutoff: 500,
  widthCutoff: 500,
  flipped: true,
  filled: true,
};

export const PRESETS = {
  'Golden Ratio': { exponent: 1.618 },
  'Euler': { exponent: 2.718 },
  'Sharp': { exponent: 4 },
  'Soft': { exponent: 1.2 },
};

/**
 * Sample points along a concave (inward-bowing) power-law curve.
 * 
 * The curve goes from the tip (top center) down and outward to the base.
 * At t=0: point is at the tip (x=0, y=0)
 * At t=1: point is at the base (x=width, y=height)
 * 
 * We use y = height * (1 - (1 - t)^n) which for n>1 drops steeply
 * near the tip then flattens toward the base — creating an inward
 * bow (concave, like a slide/ski jump). n=1 is linear.
 * 
 * x is linear in t so the horizontal spread is uniform.
 */
export function samplePowerLawCurve(n, width, height, numSamples) {
  const clamped = Math.max(1, n);
  const points = [];
  for (let i = 0; i <= numSamples; i++) {
    const t = i / numSamples;
    const x = t * width;
    // Concave curve: drops fast from tip, flattens toward base
    const y = height * (1 - Math.pow(1 - t, clamped));
    points.push({ x, y });
  }
  return points;
}

/**
 * Convert sampled points into an SVG path `d` attribute string.
 * Positions relative to a center point (cx, cy) which is the tip.
 * side: 1 for right curve, -1 for left curve (mirrored).
 */
export function buildCurvePathD(points, cx, cy, side, gapOffset = 0) {
  if (points.length === 0) return '';
  const offset = side * gapOffset;
  const parts = [`M ${cx + offset + side * points[0].x} ${cy + points[0].y}`];
  for (let i = 1; i < points.length; i++) {
    parts.push(`L ${cx + offset + side * points[i].x} ${cy + points[i].y}`);
  }
  return parts.join(' ');
}

/**
 * Build a single closed path encompassing both curves and the baseline area.
 * Used in fill mode to create a solid shape.
 */
export function buildFilledPathD(points, cx, cy, gapOffset = 0, baselineGap = 20) {
  if (points.length === 0) return '';
  const baselineY = cy + points[points.length - 1].y + baselineGap;

  const parts = [];

  // Right curve: tip to bottom-right
  parts.push(`M ${cx + gapOffset + points[0].x} ${cy + points[0].y}`);
  for (let i = 1; i < points.length; i++) {
    parts.push(`L ${cx + gapOffset + points[i].x} ${cy + points[i].y}`);
  }

  // Down to baseline at right edge
  const rightX = cx + gapOffset + points[points.length - 1].x;
  parts.push(`L ${rightX} ${baselineY}`);

  // Across to left edge at baseline
  const leftX = cx - gapOffset - points[points.length - 1].x;
  parts.push(`L ${leftX} ${baselineY}`);

  // Left curve: bottom-left back up to tip (reversed)
  for (let i = points.length - 1; i >= 0; i--) {
    parts.push(`L ${cx - gapOffset - points[i].x} ${cy + points[i].y}`);
  }

  parts.push('Z');
  return parts.join(' ');
}

/** Render the horizontal baseline below the curves. */
export function renderBaseline(group, { x1, x2, y, strokeWidth, strokeColor, lineCap = 'round' }) {
  const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
  line.setAttribute('x1', String(x1));
  line.setAttribute('y1', String(y));
  line.setAttribute('x2', String(x2));
  line.setAttribute('y2', String(y));
  line.setAttribute('stroke', strokeColor);
  line.setAttribute('stroke-width', String(strokeWidth));
  line.setAttribute('stroke-linecap', lineCap);
  group.appendChild(line);
}

/** Render both mirrored power-law curves into the SVG logo group. */
export function renderCurves(config = {}) {
  const {
    exponent = DEFAULTS.exponent,
    curveHeight = DEFAULTS.curveHeight,
    curveWidth = DEFAULTS.curveWidth,
    strokeWidth = DEFAULTS.strokeWidth,
    strokeColor = DEFAULTS.strokeColor,
    numSamples = DEFAULTS.numSamples,
    baselineGap = DEFAULTS.baselineGap,
    gapOffset = DEFAULTS.gapOffset,
    baselineThickness = DEFAULTS.baselineThickness,
    lineCap = DEFAULTS.lineCap,
    heightCutoff = DEFAULTS.heightCutoff,
    widthCutoff = DEFAULTS.widthCutoff,
    flipped = DEFAULTS.flipped,
    filled = DEFAULTS.filled,
  } = config;

  const svg = document.getElementById('logo-canvas');
  const group = document.getElementById('logo-group');
  if (!svg || !group) return;

  // Clear existing curves
  group.innerHTML = '';

  // Remove any previous clipPath
  const oldClip = svg.querySelector('#height-cutoff-clip');
  if (oldClip) oldClip.remove();

  const viewBox = svg.getAttribute('viewBox').split(' ').map(Number);
  const cx = viewBox[2] / 2; // center x
  const cy = (viewBox[3] - curveHeight) / 2; // center the curve vertically

  // Apply cutoffs via clipPath — anchored to shape's baseline, cuts from top and sides
  const curveBottom = cy + curveHeight;
  const baselineBottom = curveBottom + baselineGap + baselineThickness + 10;
  // Height cutoff: measured up from the baseline (bottom of shape)
  const clipTop = baselineBottom - heightCutoff;
  // Width cutoff: measured from center outward
  const clipLeft = cx - widthCutoff;
  const clipWidth = widthCutoff * 2;
  const clipHeight = baselineBottom - clipTop;

  const defs = document.createElementNS('http://www.w3.org/2000/svg', 'clipPath');
  defs.setAttribute('id', 'height-cutoff-clip');
  const clipRect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
  clipRect.setAttribute('x', String(clipLeft));
  clipRect.setAttribute('y', String(clipTop));
  clipRect.setAttribute('width', String(clipWidth));
  clipRect.setAttribute('height', String(clipHeight));
  defs.appendChild(clipRect);
  svg.appendChild(defs);
  group.setAttribute('clip-path', 'url(#height-cutoff-clip)');

  // Curve shape uses fixed curveWidth/curveHeight — cutoffs only clip the visible area
  const points = samplePowerLawCurve(exponent, curveWidth, curveHeight, numSamples);

  if (filled) {
    const d = buildFilledPathD(points, cx, cy, gapOffset, baselineGap);
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', d);
    path.setAttribute('fill', strokeColor);
    path.setAttribute('stroke', 'none');
    group.appendChild(path);
  } else {
    for (const side of [1, -1]) {
      const d = buildCurvePathD(points, cx, cy, side, gapOffset);
      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      path.setAttribute('d', d);
      path.setAttribute('stroke', strokeColor);
      path.setAttribute('stroke-width', String(strokeWidth));
      path.setAttribute('fill', 'none');
      path.setAttribute('stroke-linecap', lineCap);
      path.setAttribute('stroke-linejoin', lineCap === 'butt' ? 'miter' : lineCap);
      group.appendChild(path);
    }

    // Render horizontal baseline below the curves
    const baselineY = cy + curveHeight + baselineGap;
    renderBaseline(group, {
      x1: cx - curveWidth - gapOffset,
      x2: cx + curveWidth + gapOffset,
      y: baselineY,
      strokeWidth: baselineThickness,
      strokeColor,
      lineCap,
    });
  }

  // Flip vertically: scale(1, -1) around the vertical center of the viewBox
  if (flipped) {
    const viewBoxHeight = viewBox[3];
    group.setAttribute('transform', `translate(0, ${viewBoxHeight}) scale(1, -1)`);
  } else {
    group.removeAttribute('transform');
  }
}

/** Notable exponent values with labels. */
const NOTABLE_EXPONENTS = [
  { value: 1.618, label: 'golden ratio (φ)' },
  { value: 2, label: 'parabola' },
  { value: 2.718, label: "Euler's number (e)" },
];

/** Return a label for notable exponent values, or empty string. */
export function getExponentLabel(n) {
  const match = NOTABLE_EXPONENTS.find((e) => Math.abs(e.value - n) < 0.005);
  return match ? match.label : '';
}

/** Build a clean standalone SVG string from the current logo canvas. */
export function buildExportSVG() {
  const svg = document.getElementById('logo-canvas');
  const group = document.getElementById('logo-group');
  if (!svg || !group) return '';

  const viewBox = svg.getAttribute('viewBox');
  const clipPath = svg.querySelector('#height-cutoff-clip');

  const lines = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}">`,
  ];

  if (clipPath) {
    lines.push(`  <defs>${clipPath.outerHTML}</defs>`);
  }

  lines.push(`  ${group.outerHTML}`);
  lines.push('</svg>');

  return lines.join('\n');
}

/** Trigger a download of the current logo as an SVG file. */
export function downloadSVG() {
  const svgString = buildExportSVG();
  if (!svgString) return;

  const blob = new Blob([svgString], { type: 'image/svg+xml' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'tycho-logo.svg';
  a.click();
  URL.revokeObjectURL(url);
}

/** Animate a slider from its current value to a target value over duration ms. */
export function animateSlider(slider, target, duration, onUpdate) {
  const start = parseFloat(slider.value);
  const delta = target - start;
  if (Math.abs(delta) < 0.001) return;
  const startTime = performance.now();

  function tick(now) {
    const elapsed = now - startTime;
    const t = Math.min(elapsed / duration, 1);
    // ease-out cubic
    const eased = 1 - Math.pow(1 - t, 3);
    slider.value = String(start + delta * eased);
    onUpdate();
    if (t < 1) requestAnimationFrame(tick);
  }

  requestAnimationFrame(tick);
}

/** Initialize the exponent slider and wire it to renderCurves. */
export function initExponentSlider() {
  const slider = document.getElementById('exponent-slider');
  const numberInput = document.getElementById('exponent-input');
  const labelDisplay = document.getElementById('exponent-label');
  const equationDisplay = document.getElementById('equation-display');
  const marks = document.querySelectorAll('.slider-mark');
  const gapSlider = document.getElementById('gap-slider');
  const gapValueDisplay = document.getElementById('gap-value');
  const baselineGapSlider = document.getElementById('baseline-gap-slider');
  const baselineGapValueDisplay = document.getElementById('baseline-gap-value');
  const thicknessSlider = document.getElementById('thickness-slider');
  const thicknessValueDisplay = document.getElementById('thickness-value');
  const baselineThicknessSlider = document.getElementById('baseline-thickness-slider');
  const baselineThicknessValueDisplay = document.getElementById('baseline-thickness-value');
  const heightCutoffSlider = document.getElementById('height-cutoff-slider');
  const heightCutoffValueDisplay = document.getElementById('height-cutoff-value');
  const widthCutoffSlider = document.getElementById('width-cutoff-slider');
  const widthCutoffValueDisplay = document.getElementById('width-cutoff-value');
  const linecapOptions = document.getElementById('linecap-options');
  const linecapBtns = linecapOptions ? linecapOptions.querySelectorAll('.linecap-btn') : [];
  const colorPicker = document.getElementById('color-picker');
  const colorHexInput = document.getElementById('color-hex-input');
  const flipToggle = document.getElementById('flip-toggle');
  const fillToggle = document.getElementById('fill-toggle');
  const exportBtn = document.getElementById('export-svg-btn');
  if (!slider) return;

  function update(source) {
    let n;
    if (source === 'input') {
      n = parseFloat(numberInput.value);
      if (isNaN(n) || n < 1) n = 1;
      if (n > 50) n = 50;
      slider.value = String(n);
    } else {
      n = parseFloat(slider.value);
      if (numberInput) numberInput.value = n.toFixed(2);
    }
    if (labelDisplay) labelDisplay.textContent = getExponentLabel(n);
    if (equationDisplay) {
      const nStr = Number.isInteger(n) ? String(n) : n.toFixed(2);
      equationDisplay.innerHTML = `y = H × (1 − (1 − x/W)<sup>${nStr}</sup>)`;
    }

    for (const mark of marks) {
      const markVal = parseFloat(mark.dataset.value);
      mark.classList.toggle('active', Math.abs(markVal - n) < 0.005);
    }

    const gapOffset = gapSlider ? parseFloat(gapSlider.value) : 0;
    if (gapValueDisplay) gapValueDisplay.textContent = String(gapOffset);

    const baselineGap = baselineGapSlider ? parseFloat(baselineGapSlider.value) : DEFAULTS.baselineGap;
    if (baselineGapValueDisplay) baselineGapValueDisplay.textContent = String(baselineGap);

    const strokeWidth = thicknessSlider ? parseFloat(thicknessSlider.value) : DEFAULTS.strokeWidth;
    if (thicknessValueDisplay) thicknessValueDisplay.textContent = String(strokeWidth);

    const baselineThickness = baselineThicknessSlider ? parseFloat(baselineThicknessSlider.value) : DEFAULTS.baselineThickness;
    if (baselineThicknessValueDisplay) baselineThicknessValueDisplay.textContent = String(baselineThickness);

    const heightCutoff = heightCutoffSlider ? parseFloat(heightCutoffSlider.value) : DEFAULTS.heightCutoff;
    if (heightCutoffValueDisplay) heightCutoffValueDisplay.textContent = String(heightCutoff);

    const widthCutoff = widthCutoffSlider ? parseFloat(widthCutoffSlider.value) : DEFAULTS.widthCutoff;
    if (widthCutoffValueDisplay) widthCutoffValueDisplay.textContent = String(widthCutoff);

    const activeCapBtn = linecapOptions ? linecapOptions.querySelector('.linecap-btn.active') : null;
    const lineCap = activeCapBtn ? activeCapBtn.dataset.value : DEFAULTS.lineCap;

    const strokeColor = colorPicker ? colorPicker.value : DEFAULTS.strokeColor;
    const flipped = flipToggle ? flipToggle.checked : false;
    const filled = fillToggle ? fillToggle.checked : false;

    renderCurves({ exponent: n, gapOffset, baselineGap, strokeWidth, baselineThickness, strokeColor, lineCap, heightCutoff, widthCutoff, flipped, filled });
  }

  slider.addEventListener('input', () => update('slider'));

  if (numberInput) {
    numberInput.addEventListener('input', () => update('input'));
  }

  if (gapSlider) {
    gapSlider.addEventListener('input', update);
  }

  if (baselineGapSlider) {
    baselineGapSlider.addEventListener('input', update);
  }

  if (thicknessSlider) {
    thicknessSlider.addEventListener('input', update);
  }

  if (baselineThicknessSlider) {
    baselineThicknessSlider.addEventListener('input', update);
  }

  if (heightCutoffSlider) {
    heightCutoffSlider.addEventListener('input', update);
  }

  if (widthCutoffSlider) {
    widthCutoffSlider.addEventListener('input', update);
  }

  if (colorPicker) {
    colorPicker.addEventListener('input', () => {
      if (colorHexInput) colorHexInput.value = colorPicker.value;
      update();
    });
  }

  if (colorHexInput) {
    colorHexInput.addEventListener('input', () => {
      let val = colorHexInput.value.trim();
      if (!val.startsWith('#')) val = '#' + val;
      if (/^#[0-9a-fA-F]{6}$/.test(val)) {
        if (colorPicker) colorPicker.value = val;
        update();
      }
    });
  }

  if (flipToggle) {
    flipToggle.addEventListener('change', update);
  }

  if (fillToggle) {
    fillToggle.addEventListener('change', update);
  }

  for (const btn of linecapBtns) {
    btn.addEventListener('click', () => {
      for (const b of linecapBtns) b.classList.remove('active');
      btn.classList.add('active');
      update();
    });
  }

  for (const mark of marks) {
    mark.addEventListener('click', () => {
      slider.value = mark.dataset.value;
      update();
    });
  }

  if (exportBtn) {
    exportBtn.addEventListener('click', downloadSVG);
  }

  // Preset buttons
  const presetBtns = document.querySelectorAll('.preset-btn');
  for (const btn of presetBtns) {
    btn.addEventListener('click', () => {
      const presetName = btn.dataset.preset;
      const preset = PRESETS[presetName];
      if (!preset) return;

      // Update active state
      for (const b of presetBtns) b.classList.remove('active');
      btn.classList.add('active');

      if (preset.exponent !== undefined) {
        animateSlider(slider, preset.exponent, 300, update);
      }
    });
  }

  // Reset button
  const resetBtn = document.getElementById('reset-btn');
  if (resetBtn) {
    resetBtn.addEventListener('click', () => {
      slider.value = String(DEFAULTS.exponent);
      if (numberInput) numberInput.value = String(DEFAULTS.exponent);
      if (gapSlider) gapSlider.value = String(DEFAULTS.gapOffset);
      if (thicknessSlider) thicknessSlider.value = String(DEFAULTS.strokeWidth);
      if (baselineThicknessSlider) baselineThicknessSlider.value = String(DEFAULTS.baselineThickness);
      if (baselineGapSlider) baselineGapSlider.value = String(DEFAULTS.baselineGap);
      if (heightCutoffSlider) heightCutoffSlider.value = String(DEFAULTS.heightCutoff);
      if (widthCutoffSlider) widthCutoffSlider.value = String(DEFAULTS.widthCutoff);
      if (colorPicker) colorPicker.value = DEFAULTS.strokeColor;
      if (colorHexInput) colorHexInput.value = DEFAULTS.strokeColor;
      if (flipToggle) flipToggle.checked = DEFAULTS.flipped;
      if (fillToggle) fillToggle.checked = DEFAULTS.filled;

      // Reset linecap to default
      for (const b of linecapBtns) {
        b.classList.toggle('active', b.dataset.value === DEFAULTS.lineCap);
      }

      // Clear preset active state
      for (const b of presetBtns) b.classList.remove('active');

      update();
    });
  }

  update();
}

// Initialize on DOM ready
if (typeof document !== 'undefined') {
  document.addEventListener('DOMContentLoaded', () => {
    initExponentSlider();
  });
}
