import { describe, it, expect, beforeEach } from 'vitest';
import { JSDOM } from 'jsdom';
import { readFileSync } from 'fs';
import { samplePowerLawCurve, buildCurvePathD, buildFilledPathD, renderCurves, renderBaseline, getExponentLabel, initExponentSlider, buildExportSVG } from './main.js';

describe('samplePowerLawCurve', () => {
  it('returns numSamples + 1 points', () => {
    const points = samplePowerLawCurve(2, 200, 300, 10);
    expect(points).toHaveLength(11);
  });

  it('starts at origin (0, 0)', () => {
    const points = samplePowerLawCurve(2, 200, 300, 10);
    expect(points[0]).toEqual({ x: 0, y: 0 });
  });

  it('ends at (width, height)', () => {
    const points = samplePowerLawCurve(2, 200, 300, 10);
    const last = points[points.length - 1];
    expect(last.x).toBeCloseTo(200);
    expect(last.y).toBeCloseTo(300);
  });

  it('applies power-law correctly for n=2 (concave curve)', () => {
    const points = samplePowerLawCurve(2, 100, 100, 10);
    // At t=0.5: x=50, y=100*(1 - (1-0.5)^2) = 100*(1-0.25) = 75
    const midPoint = points[5];
    expect(midPoint.x).toBeCloseTo(50);
    expect(midPoint.y).toBeCloseTo(75);
  });

  it('applies power-law correctly for n=1 (linear)', () => {
    const points = samplePowerLawCurve(1, 100, 100, 10);
    // Linear: y should equal x at all points
    for (const p of points) {
      expect(p.y).toBeCloseTo(p.x);
    }
  });

  it('applies power-law correctly for n=3 (concave curve)', () => {
    const points = samplePowerLawCurve(3, 100, 100, 10);
    // At t=0.5: y = 100*(1 - (1-0.5)^3) = 100*(1-0.125) = 87.5
    const midPoint = points[5];
    expect(midPoint.x).toBeCloseTo(50);
    expect(midPoint.y).toBeCloseTo(87.5);
  });
});

describe('buildCurvePathD', () => {
  it('returns empty string for empty points', () => {
    expect(buildCurvePathD([], 400, 250, 1)).toBe('');
  });

  it('starts with M command at tip for right curve', () => {
    const points = [{ x: 0, y: 0 }, { x: 10, y: 5 }];
    const d = buildCurvePathD(points, 400, 250, 1);
    expect(d).toMatch(/^M 400 250/);
  });

  it('mirrors x for left curve (side=-1)', () => {
    const points = [{ x: 0, y: 0 }, { x: 10, y: 5 }];
    const d = buildCurvePathD(points, 400, 250, -1);
    // Second point: x = 400 + (-1)*10 = 390
    expect(d).toContain('L 390 255');
  });

  it('right curve goes right (positive x offset)', () => {
    const points = [{ x: 0, y: 0 }, { x: 10, y: 5 }];
    const d = buildCurvePathD(points, 400, 250, 1);
    // Second point: x = 400 + 1*10 = 410
    expect(d).toContain('L 410 255');
  });

  it('both curves share the same tip point', () => {
    const points = [{ x: 0, y: 0 }, { x: 50, y: 100 }];
    const dRight = buildCurvePathD(points, 400, 250, 1);
    const dLeft = buildCurvePathD(points, 400, 250, -1);
    // Both start at (400, 250)
    expect(dRight.startsWith('M 400 250')).toBe(true);
    expect(dLeft.startsWith('M 400 250')).toBe(true);
  });
});

describe('renderCurves (DOM)', () => {
  let doc;

  beforeEach(() => {
    const html = readFileSync('index.html', 'utf-8');
    const dom = new JSDOM(html, { url: 'http://localhost' });
    global.document = dom.window.document;
  });

  it('renders two path elements into logo-group', () => {
    renderCurves({ filled: false, flipped: false });
    const paths = document.querySelectorAll('#logo-group path');
    expect(paths).toHaveLength(2);
  });

  it('paths have white stroke and no fill', () => {
    renderCurves({ filled: false, flipped: false });
    const paths = document.querySelectorAll('#logo-group path');
    for (const path of paths) {
      expect(path.getAttribute('stroke')).toBe('#ffffff');
      expect(path.getAttribute('fill')).toBe('none');
    }
  });

  it('paths have correct stroke-width', () => {
    renderCurves({ strokeWidth: 6, filled: false, flipped: false });
    const paths = document.querySelectorAll('#logo-group path');
    for (const path of paths) {
      expect(path.getAttribute('stroke-width')).toBe('6');
    }
  });

  it('paths have round linecap and linejoin', () => {
    renderCurves({ filled: false, flipped: false });
    const paths = document.querySelectorAll('#logo-group path');
    for (const path of paths) {
      expect(path.getAttribute('stroke-linecap')).toBe('round');
      expect(path.getAttribute('stroke-linejoin')).toBe('round');
    }
  });

  it('both paths start at the same tip point when the gap is zero', () => {
    renderCurves({ gapOffset: 0, filled: false, flipped: false });
    const paths = document.querySelectorAll('#logo-group path');
    const d0 = paths[0].getAttribute('d');
    const d1 = paths[1].getAttribute('d');
    const tip0 = d0.match(/^M (\S+ \S+)/)[1];
    const tip1 = d1.match(/^M (\S+ \S+)/)[1];
    expect(tip0).toBe(tip1);
  });

  it('curves are mirrored (one goes left, one goes right)', () => {
    renderCurves({ filled: false, flipped: false });
    const paths = document.querySelectorAll('#logo-group path');
    const d0 = paths[0].getAttribute('d');
    const d1 = paths[1].getAttribute('d');

    // Extract last point x from each path
    const lastX0 = Number(d0.split(' ').at(-2));
    const lastX1 = Number(d1.split(' ').at(-2));

    // One should be > 400 (right), one < 400 (left)
    expect(Math.max(lastX0, lastX1)).toBeGreaterThan(400);
    expect(Math.min(lastX0, lastX1)).toBeLessThan(400);
  });

  it('clears previous paths on re-render', () => {
    renderCurves({ filled: false, flipped: false });
    renderCurves({ filled: false, flipped: false });
    const paths = document.querySelectorAll('#logo-group path');
    expect(paths).toHaveLength(2);
  });

  it('renders a baseline line element', () => {
    renderCurves({ filled: false, flipped: false });
    const lines = document.querySelectorAll('#logo-group line');
    expect(lines).toHaveLength(1);
  });

  it('baseline has white stroke with independent thickness', () => {
    renderCurves({ strokeWidth: 6, baselineThickness: 10, filled: false, flipped: false });
    const line = document.querySelector('#logo-group line');
    expect(line.getAttribute('stroke')).toBe('#ffffff');
    expect(line.getAttribute('stroke-width')).toBe('10');
  });

  it('baseline uses default baselineThickness of 4', () => {
    renderCurves({ filled: false, flipped: false });
    const line = document.querySelector('#logo-group line');
    expect(line.getAttribute('stroke-width')).toBe('4');
  });

  it('baseline is horizontal (same y1 and y2)', () => {
    renderCurves({ filled: false, flipped: false });
    const line = document.querySelector('#logo-group line');
    expect(line.getAttribute('y1')).toBe(line.getAttribute('y2'));
  });

  it('baseline spans the curve width on both sides', () => {
    renderCurves({ filled: false, flipped: false });
    const line = document.querySelector('#logo-group line');
    const x1 = Number(line.getAttribute('x1'));
    const x2 = Number(line.getAttribute('x2'));
    expect(x1).toBe(400 - 500 - 8);
    expect(x2).toBe(400 + 500 + 8);
  });

  it('baseline sits below curves by baselineGap', () => {
    renderCurves({ baselineGap: 30, filled: false, flipped: false });
    const line = document.querySelector('#logo-group line');
    const baselineY = Number(line.getAttribute('y1'));
    // The 600-unit curve is centered in an 800-unit viewBox.
    expect(baselineY).toBe(100 + 600 + 30);
  });

  it('default baselineGap is 20', () => {
    renderCurves({ filled: false, flipped: false });
    const line = document.querySelector('#logo-group line');
    const baselineY = Number(line.getAttribute('y1'));
    expect(baselineY).toBe(700 + 20);
  });

  it('baseline has round linecap by default', () => {
    renderCurves({ filled: false, flipped: false });
    const line = document.querySelector('#logo-group line');
    expect(line.getAttribute('stroke-linecap')).toBe('round');
  });

  it('applies custom lineCap to curves and baseline', () => {
    renderCurves({ lineCap: 'square', filled: false, flipped: false });
    const paths = document.querySelectorAll('#logo-group path');
    for (const path of paths) {
      expect(path.getAttribute('stroke-linecap')).toBe('square');
      expect(path.getAttribute('stroke-linejoin')).toBe('square');
    }
    const line = document.querySelector('#logo-group line');
    expect(line.getAttribute('stroke-linecap')).toBe('square');
  });

  it('uses miter linejoin when lineCap is butt', () => {
    renderCurves({ lineCap: 'butt', filled: false, flipped: false });
    const paths = document.querySelectorAll('#logo-group path');
    for (const path of paths) {
      expect(path.getAttribute('stroke-linecap')).toBe('butt');
      expect(path.getAttribute('stroke-linejoin')).toBe('miter');
    }
    const line = document.querySelector('#logo-group line');
    expect(line.getAttribute('stroke-linecap')).toBe('butt');
  });

  it('clears baseline on re-render', () => {
    renderCurves({ filled: false, flipped: false });
    renderCurves({ filled: false, flipped: false });
    const lines = document.querySelectorAll('#logo-group line');
    expect(lines).toHaveLength(1);
  });
});

describe('getExponentLabel', () => {
  it('returns "parabola" for n=2', () => {
    expect(getExponentLabel(2)).toBe('parabola');
  });

  it('returns golden ratio label for n≈1.618', () => {
    expect(getExponentLabel(1.618)).toBe('golden ratio (φ)');
  });

  it('returns Euler label for n≈2.718', () => {
    expect(getExponentLabel(2.718)).toBe("Euler's number (e)");
  });

  it('returns empty string for non-notable values', () => {
    expect(getExponentLabel(3.5)).toBe('');
  });

  it('matches within tolerance of 0.005', () => {
    expect(getExponentLabel(2.004)).toBe('parabola');
    expect(getExponentLabel(2.006)).toBe('');
  });
});

describe('initExponentSlider', () => {
  let win;

  beforeEach(() => {
    const html = readFileSync('index.html', 'utf-8');
    const dom = new JSDOM(html, { url: 'http://localhost' });
    win = dom.window;
    global.document = win.document;
  });

  it('exponent slider min is 1 in HTML', () => {
    const slider = document.getElementById('exponent-slider');
    expect(slider.getAttribute('min')).toBe('1');
  });

  it('exponent slider label says Curve Steepness', () => {
    const label = document.querySelector('label[for="exponent-slider"]');
    expect(label.textContent.trim()).toBe('Curve Steepness (n)');
  });

  it('sets initial value display to 10.00', () => {
    initExponentSlider();
    const display = document.getElementById('exponent-input');
    expect(display.value).toBe('10.00');
    expect(document.querySelector('#equation-display sup').textContent).toBe('10');
  });

  it('shows the parabola label for exponent 2', () => {
    initExponentSlider();
    const slider = document.getElementById('exponent-slider');
    slider.value = '2';
    slider.dispatchEvent(new win.Event('input'));
    const label = document.getElementById('exponent-label');
    expect(label.textContent).toBe('parabola');
  });

  it('renders filled path on init (filled by default)', () => {
    initExponentSlider();
    const paths = document.querySelectorAll('#logo-group path');
    expect(paths).toHaveLength(1);
  });

  it('updates curves when slider value changes', () => {
    initExponentSlider();
    const slider = document.getElementById('exponent-slider');
    slider.value = '3';
    slider.dispatchEvent(new win.Event('input'));

    const display = document.getElementById('exponent-input');
    expect(display.value).toBe('3.00');
  });

  it('updates label to empty for non-notable values', () => {
    initExponentSlider();
    const slider = document.getElementById('exponent-slider');
    slider.value = '3.5';
    slider.dispatchEvent(new win.Event('input'));

    const label = document.getElementById('exponent-label');
    expect(label.textContent).toBe('');
  });

  it('entering the golden ratio updates the slider and label', () => {
    initExponentSlider();
    const input = document.getElementById('exponent-input');
    input.value = '1.618';
    input.dispatchEvent(new win.Event('input'));

    const slider = document.getElementById('exponent-slider');
    expect(slider.value).toBe('1.618');

    const label = document.getElementById('exponent-label');
    expect(label.textContent).toBe('golden ratio (φ)');
  });

  it('gap slider updates value display', () => {
    initExponentSlider();
    const gapSlider = document.getElementById('gap-slider');
    gapSlider.value = '42';
    gapSlider.dispatchEvent(new win.Event('input'));

    const display = document.getElementById('gap-value');
    expect(display.textContent).toBe('42');
  });

  it('gap slider separates curve tips', () => {
    initExponentSlider();
    // Switch to outline mode (filled is default)
    const fillTgl = document.getElementById('fill-toggle');
    fillTgl.checked = false;
    fillTgl.dispatchEvent(new win.Event('change'));
    const gapSlider = document.getElementById('gap-slider');
    gapSlider.value = '50';
    gapSlider.dispatchEvent(new win.Event('input'));

    const paths = document.querySelectorAll('#logo-group path');
    const d0 = paths[0].getAttribute('d');
    const d1 = paths[1].getAttribute('d');
    const tip0 = Number(d0.match(/^M (\S+)/)[1]);
    const tip1 = Number(d1.match(/^M (\S+)/)[1]);
    expect(Math.abs(tip0 - tip1)).toBeCloseTo(100);
  });

  it('gap slider initial value is 8', () => {
    initExponentSlider();
    const display = document.getElementById('gap-value');
    expect(display.textContent).toBe('8');
  });

  it('baseline gap slider updates value display', () => {
    initExponentSlider();
    const slider = document.getElementById('baseline-gap-slider');
    slider.value = '50';
    slider.dispatchEvent(new win.Event('input'));

    const display = document.getElementById('baseline-gap-value');
    expect(display.textContent).toBe('50');
  });

  it('baseline gap slider initial value is 20', () => {
    initExponentSlider();
    const display = document.getElementById('baseline-gap-value');
    expect(display.textContent).toBe('20');
  });

  it('baseline gap slider changes baseline position', () => {
    initExponentSlider();
    // Switch to outline mode (filled is default)
    const fillTgl = document.getElementById('fill-toggle');
    fillTgl.checked = false;
    fillTgl.dispatchEvent(new win.Event('change'));
    const slider = document.getElementById('baseline-gap-slider');
    slider.value = '50';
    slider.dispatchEvent(new win.Event('input'));

    const line = document.querySelector('#logo-group line');
    const baselineY = Number(line.getAttribute('y1'));
    expect(baselineY).toBe(700 + 50);
  });

  it('thickness slider updates value display', () => {
    initExponentSlider();
    const slider = document.getElementById('thickness-slider');
    slider.value = '10';
    slider.dispatchEvent(new win.Event('input'));

    const display = document.getElementById('thickness-value');
    expect(display.textContent).toBe('10');
  });

  it('thickness slider initial value is 4', () => {
    initExponentSlider();
    const display = document.getElementById('thickness-value');
    expect(display.textContent).toBe('4');
  });

  it('thickness slider changes stroke-width of curves only', () => {
    initExponentSlider();
    // Switch to outline mode (filled is default)
    const fillTgl = document.getElementById('fill-toggle');
    fillTgl.checked = false;
    fillTgl.dispatchEvent(new win.Event('change'));
    const slider = document.getElementById('thickness-slider');
    slider.value = '12';
    slider.dispatchEvent(new win.Event('input'));

    const paths = document.querySelectorAll('#logo-group path');
    for (const path of paths) {
      expect(path.getAttribute('stroke-width')).toBe('12');
    }
    const line = document.querySelector('#logo-group line');
    expect(line.getAttribute('stroke-width')).toBe('4');
  });

  it('baseline thickness slider updates value display', () => {
    initExponentSlider();
    const slider = document.getElementById('baseline-thickness-slider');
    slider.value = '15';
    slider.dispatchEvent(new win.Event('input'));

    const display = document.getElementById('baseline-thickness-value');
    expect(display.textContent).toBe('15');
  });

  it('baseline thickness slider initial value is 4', () => {
    initExponentSlider();
    const display = document.getElementById('baseline-thickness-value');
    expect(display.textContent).toBe('4');
  });

  it('baseline thickness slider changes baseline stroke-width independently', () => {
    initExponentSlider();
    // Switch to outline mode (filled is default)
    const fillTgl = document.getElementById('fill-toggle');
    fillTgl.checked = false;
    fillTgl.dispatchEvent(new win.Event('change'));
    const slider = document.getElementById('baseline-thickness-slider');
    slider.value = '20';
    slider.dispatchEvent(new win.Event('input'));

    const line = document.querySelector('#logo-group line');
    expect(line.getAttribute('stroke-width')).toBe('20');

    const paths = document.querySelectorAll('#logo-group path');
    for (const path of paths) {
      expect(path.getAttribute('stroke-width')).toBe('4');
    }
  });

  it('default linecap is round', () => {
    initExponentSlider();
    // Switch to outline mode (filled is default)
    const fillTgl = document.getElementById('fill-toggle');
    fillTgl.checked = false;
    fillTgl.dispatchEvent(new win.Event('change'));
    const paths = document.querySelectorAll('#logo-group path');
    for (const path of paths) {
      expect(path.getAttribute('stroke-linecap')).toBe('round');
      expect(path.getAttribute('stroke-linejoin')).toBe('round');
    }
  });

  it('shows stroke controls only in outline mode', () => {
    initExponentSlider();
    const controls = document.getElementById('stroke-controls');
    const fill = document.getElementById('fill-toggle');
    expect(controls.classList.contains('visible')).toBe(false);
    fill.click();
    expect(controls.classList.contains('visible')).toBe(true);
    fill.click();
    expect(controls.classList.contains('visible')).toBe(false);
  });
});

describe('buildCurvePathD with gapOffset', () => {
  it('shifts right curve rightward by gapOffset', () => {
    const points = [{ x: 0, y: 0 }, { x: 10, y: 5 }];
    const d = buildCurvePathD(points, 400, 250, 1, 20);
    // First point: 400 + 20 + 0 = 420
    expect(d).toMatch(/^M 420 250/);
    // Second point: 400 + 20 + 10 = 430
    expect(d).toContain('L 430 255');
  });

  it('shifts left curve leftward by gapOffset', () => {
    const points = [{ x: 0, y: 0 }, { x: 10, y: 5 }];
    const d = buildCurvePathD(points, 400, 250, -1, 20);
    // First point: 400 + (-1)*20 + 0 = 380
    expect(d).toMatch(/^M 380 250/);
    // Second point: 400 + (-1)*20 + (-1)*10 = 370
    expect(d).toContain('L 370 255');
  });

  it('gapOffset=0 produces same result as no offset', () => {
    const points = [{ x: 0, y: 0 }, { x: 10, y: 5 }];
    const withZero = buildCurvePathD(points, 400, 250, 1, 0);
    const withoutArg = buildCurvePathD(points, 400, 250, 1);
    expect(withZero).toBe(withoutArg);
  });
});

describe('renderCurves with gapOffset', () => {
  beforeEach(() => {
    const html = readFileSync('index.html', 'utf-8');
    const dom = new JSDOM(html, { url: 'http://localhost' });
    global.document = dom.window.document;
  });

  it('curves are separated when gapOffset > 0', () => {
    renderCurves({ gapOffset: 30, filled: false, flipped: false });
    const paths = document.querySelectorAll('#logo-group path');
    const d0 = paths[0].getAttribute('d');
    const d1 = paths[1].getAttribute('d');
    const tip0 = d0.match(/^M (\S+)/)[1];
    const tip1 = d1.match(/^M (\S+)/)[1];
    // Tips should be 60px apart (30 each side)
    expect(Math.abs(Number(tip0) - Number(tip1))).toBeCloseTo(60);
  });

  it('curves meet at center when gapOffset is 0', () => {
    renderCurves({ gapOffset: 0, filled: false, flipped: false });
    const paths = document.querySelectorAll('#logo-group path');
    const d0 = paths[0].getAttribute('d');
    const d1 = paths[1].getAttribute('d');
    const tip0 = d0.match(/^M (\S+) (\S+)/);
    const tip1 = d1.match(/^M (\S+) (\S+)/);
    expect(tip0[1]).toBe(tip1[1]);
    expect(tip0[2]).toBe(tip1[2]);
  });

  it('baseline widens with gapOffset', () => {
    renderCurves({ gapOffset: 25, filled: false, flipped: false });
    const line = document.querySelector('#logo-group line');
    const x1 = Number(line.getAttribute('x1'));
    const x2 = Number(line.getAttribute('x2'));
    expect(x1).toBe(400 - 500 - 25);
    expect(x2).toBe(400 + 500 + 25);
  });

  it('offsets both tips by 8 from the center by default', () => {
    renderCurves({ filled: false, flipped: false });
    const paths = document.querySelectorAll('#logo-group path');
    expect(paths[0].getAttribute('d')).toMatch(/^M 408 100 /);
    expect(paths[1].getAttribute('d')).toMatch(/^M 392 100 /);
  });
});

describe('renderCurves with flipped', () => {
  beforeEach(() => {
    const html = readFileSync('index.html', 'utf-8');
    const dom = new JSDOM(html, { url: 'http://localhost' });
    global.document = dom.window.document;
  });

  it('does not set transform when flipped is false', () => {
    renderCurves({ flipped: false, filled: false });
    const group = document.getElementById('logo-group');
    expect(group.hasAttribute('transform')).toBe(false);
  });

  it('sets transform with scale(1, -1) when flipped is true', () => {
    renderCurves({ flipped: true, filled: false });
    const group = document.getElementById('logo-group');
    const transform = group.getAttribute('transform');
    expect(transform).toContain('scale(1, -1)');
  });

  it('sets translate(0, viewBoxHeight) when flipped is true', () => {
    renderCurves({ flipped: true, filled: false });
    const group = document.getElementById('logo-group');
    const transform = group.getAttribute('transform');
    expect(transform).toContain('translate(0, 800)');
  });

  it('default flipped is false (no transform)', () => {
    renderCurves({ filled: false, flipped: false });
    const group = document.getElementById('logo-group');
    expect(group.hasAttribute('transform')).toBe(false);
  });

  it('removes transform when flipped toggled back to false', () => {
    renderCurves({ flipped: true, filled: false });
    renderCurves({ flipped: false, filled: false });
    const group = document.getElementById('logo-group');
    expect(group.hasAttribute('transform')).toBe(false);
  });

  it('still renders curves and baseline when flipped', () => {
    renderCurves({ flipped: true, filled: false });
    const paths = document.querySelectorAll('#logo-group path');
    expect(paths).toHaveLength(2);
    const lines = document.querySelectorAll('#logo-group line');
    expect(lines).toHaveLength(1);
  });
});

describe('initExponentSlider flip toggle', () => {
  let win;

  beforeEach(() => {
    const html = readFileSync('index.html', 'utf-8');
    const dom = new JSDOM(html, { url: 'http://localhost' });
    win = dom.window;
    global.document = win.document;
  });

  it('flip toggle is checked by default', () => {
    initExponentSlider();
    const toggle = document.getElementById('flip-toggle');
    expect(toggle.checked).toBe(true);
  });

  it('transform applied on init (flipped by default)', () => {
    initExponentSlider();
    const group = document.getElementById('logo-group');
    expect(group.hasAttribute('transform')).toBe(true);
    expect(group.getAttribute('transform')).toContain('scale(1, -1)');
  });

  it('checking flip toggle applies transform', () => {
    initExponentSlider();
    const toggle = document.getElementById('flip-toggle');
    toggle.checked = true;
    toggle.dispatchEvent(new win.Event('change'));
    const group = document.getElementById('logo-group');
    const transform = group.getAttribute('transform');
    expect(transform).toContain('scale(1, -1)');
    expect(transform).toContain('translate(0, 800)');
  });

  it('unchecking flip toggle removes transform', () => {
    initExponentSlider();
    const toggle = document.getElementById('flip-toggle');
    toggle.checked = true;
    toggle.dispatchEvent(new win.Event('change'));
    toggle.checked = false;
    toggle.dispatchEvent(new win.Event('change'));
    const group = document.getElementById('logo-group');
    expect(group.hasAttribute('transform')).toBe(false);
  });
});

describe('buildFilledPathD', () => {
  it('returns empty string for empty points', () => {
    expect(buildFilledPathD([], 400, 250)).toBe('');
  });

  it('creates a closed path (ends with Z)', () => {
    const points = [{ x: 0, y: 0 }, { x: 100, y: 200 }];
    const d = buildFilledPathD(points, 400, 250);
    expect(d).toMatch(/Z$/);
  });

  it('starts at the right curve tip', () => {
    const points = [{ x: 0, y: 0 }, { x: 100, y: 200 }];
    const d = buildFilledPathD(points, 400, 250);
    expect(d).toMatch(/^M 400 250/);
  });

  it('includes baseline Y in path', () => {
    const points = [{ x: 0, y: 0 }, { x: 100, y: 200 }];
    // baselineY = cy + lastPoint.y + baselineGap = 250 + 200 + 20 = 470
    const d = buildFilledPathD(points, 400, 250, 0, 20);
    expect(d).toContain('500 470');
    expect(d).toContain('300 470');
  });

  it('applies gapOffset to separate curves', () => {
    const points = [{ x: 0, y: 0 }, { x: 100, y: 200 }];
    const d = buildFilledPathD(points, 400, 250, 30, 20);
    // Right tip starts at 400 + 30 = 430
    expect(d).toMatch(/^M 430 250/);
    // Right bottom: 400 + 30 + 100 = 530
    expect(d).toContain('530 450');
    // Left bottom: 400 - 30 - 100 = 270
    expect(d).toContain('270 450');
  });

  it('traces right curve then left curve reversed', () => {
    const points = [{ x: 0, y: 0 }, { x: 50, y: 100 }, { x: 100, y: 200 }];
    const d = buildFilledPathD(points, 400, 250, 0, 20);
    const parts = d.split(' ');
    // Right curve: M 400 250, L 450 350, L 500 450
    // Down to baseline: L 500 470
    // Across: L 300 470
    // Left curve reversed: L 300 450, L 350 350, L 400 250
    // Z
    expect(d).toContain('M 400 250');
    expect(d).toContain('L 450 350');
    expect(d).toContain('L 500 450');
    expect(d).toContain('L 500 470');
    expect(d).toContain('L 300 470');
    expect(d).toContain('L 300 450');
    expect(d).toContain('L 350 350');
  });
});

describe('renderCurves with filled', () => {
  beforeEach(() => {
    const html = readFileSync('index.html', 'utf-8');
    const dom = new JSDOM(html, { url: 'http://localhost' });
    global.document = dom.window.document;
  });

  it('renders one path in fill mode', () => {
    renderCurves({ filled: true });
    const paths = document.querySelectorAll('#logo-group path');
    expect(paths).toHaveLength(1);
  });

  it('filled path has fill color and no stroke', () => {
    renderCurves({ filled: true });
    const path = document.querySelector('#logo-group path');
    expect(path.getAttribute('fill')).toBe('#ffffff');
    expect(path.getAttribute('stroke')).toBe('none');
  });

  it('filled path is closed (ends with Z)', () => {
    renderCurves({ filled: true });
    const path = document.querySelector('#logo-group path');
    expect(path.getAttribute('d')).toMatch(/Z$/);
  });

  it('does not render baseline in fill mode', () => {
    renderCurves({ filled: true });
    const lines = document.querySelectorAll('#logo-group line');
    expect(lines).toHaveLength(0);
  });

  it('default is outline mode (filled=false)', () => {
    renderCurves({ filled: false, flipped: false });
    const paths = document.querySelectorAll('#logo-group path');
    expect(paths).toHaveLength(2);
    const lines = document.querySelectorAll('#logo-group line');
    expect(lines).toHaveLength(1);
  });

  it('uses strokeColor as fill color', () => {
    renderCurves({ filled: true, strokeColor: '#ff0000' });
    const path = document.querySelector('#logo-group path');
    expect(path.getAttribute('fill')).toBe('#ff0000');
  });

  it('clears previous paths on re-render', () => {
    renderCurves({ filled: true });
    renderCurves({ filled: true });
    const paths = document.querySelectorAll('#logo-group path');
    expect(paths).toHaveLength(1);
  });

  it('switching from filled to outline restores two paths and baseline', () => {
    renderCurves({ filled: true });
    renderCurves({ filled: false });
    const paths = document.querySelectorAll('#logo-group path');
    expect(paths).toHaveLength(2);
    const lines = document.querySelectorAll('#logo-group line');
    expect(lines).toHaveLength(1);
  });

  it('flipped still works in fill mode', () => {
    renderCurves({ filled: true, flipped: true });
    const group = document.getElementById('logo-group');
    expect(group.getAttribute('transform')).toContain('scale(1, -1)');
    const paths = document.querySelectorAll('#logo-group path');
    expect(paths).toHaveLength(1);
  });
});

describe('initExponentSlider fill toggle', () => {
  let win;

  beforeEach(() => {
    const html = readFileSync('index.html', 'utf-8');
    const dom = new JSDOM(html, { url: 'http://localhost' });
    win = dom.window;
    global.document = win.document;
  });

  it('fill toggle is checked by default', () => {
    initExponentSlider();
    const toggle = document.getElementById('fill-toggle');
    expect(toggle.checked).toBe(true);
  });

  it('filled mode on init (one path, no baseline)', () => {
    initExponentSlider();
    const paths = document.querySelectorAll('#logo-group path');
    expect(paths).toHaveLength(1);
    const lines = document.querySelectorAll('#logo-group line');
    expect(lines).toHaveLength(0);
  });

  it('checking fill toggle switches to fill mode', () => {
    initExponentSlider();
    const toggle = document.getElementById('fill-toggle');
    toggle.checked = true;
    toggle.dispatchEvent(new win.Event('change'));
    const paths = document.querySelectorAll('#logo-group path');
    expect(paths).toHaveLength(1);
    expect(paths[0].getAttribute('fill')).toBe('#ffffff');
    expect(paths[0].getAttribute('stroke')).toBe('none');
    const lines = document.querySelectorAll('#logo-group line');
    expect(lines).toHaveLength(0);
  });

  it('unchecking fill toggle restores outline mode', () => {
    initExponentSlider();
    const toggle = document.getElementById('fill-toggle');
    toggle.checked = true;
    toggle.dispatchEvent(new win.Event('change'));
    toggle.checked = false;
    toggle.dispatchEvent(new win.Event('change'));
    const paths = document.querySelectorAll('#logo-group path');
    expect(paths).toHaveLength(2);
    const lines = document.querySelectorAll('#logo-group line');
    expect(lines).toHaveLength(1);
  });
});

describe('buildExportSVG', () => {
  beforeEach(() => {
    const html = readFileSync('index.html', 'utf-8');
    const dom = new JSDOM(html, { url: 'http://localhost' });
    global.document = dom.window.document;
  });

  it('returns a string starting with XML declaration', () => {
    renderCurves({ filled: false, flipped: false });
    const svg = buildExportSVG();
    expect(svg).toMatch(/^<\?xml version="1\.0" encoding="UTF-8"\?>/);
  });

  it('includes SVG namespace', () => {
    renderCurves({ filled: false, flipped: false });
    const svg = buildExportSVG();
    expect(svg).toContain('xmlns="http://www.w3.org/2000/svg"');
  });

  it('includes viewBox attribute', () => {
    renderCurves({ filled: false, flipped: false });
    const svg = buildExportSVG();
    expect(svg).toContain('viewBox="0 0 800 800"');
  });

  it('includes the logo-group content', () => {
    renderCurves({ filled: false, flipped: false });
    const svg = buildExportSVG();
    expect(svg).toContain('<g');
    expect(svg).toContain('<path');
  });

  it('exports both complete outline paths without a cutoff mask', () => {
    renderCurves({ filled: false, flipped: false });
    const svg = buildExportSVG();
    expect(svg).not.toMatch(/clipPath|clip-path/);
    const exported = new JSDOM(svg, { contentType: 'image/svg+xml' }).window.document;
    const paths = exported.querySelectorAll('path');
    expect(paths).toHaveLength(2);
    expect(paths[0].getAttribute('d')).toMatch(/^M 408 100 .*L 908 700$/);
    expect(paths[1].getAttribute('d')).toMatch(/^M 392 100 .*L -108 700$/);
  });

  it('closes with </svg>', () => {
    renderCurves({ filled: false, flipped: false });
    const svg = buildExportSVG();
    expect(svg).toMatch(/<\/svg>$/);
  });

  it('reflects current config (e.g. filled mode)', () => {
    renderCurves({ filled: true });
    const svg = buildExportSVG();
    // Filled mode has fill attribute set to color, no stroke paths
    expect(svg).toContain('fill="#ffffff"');
  });

  it('returns empty string if SVG element not found', () => {
    document.getElementById('logo-canvas').remove();
    expect(buildExportSVG()).toBe('');
  });
});

describe('renderBaseline', () => {
  let doc;

  beforeEach(() => {
    const html = readFileSync('index.html', 'utf-8');
    const dom = new JSDOM(html, { url: 'http://localhost' });
    global.document = dom.window.document;
  });

  it('creates a line element with correct attributes', () => {
    const group = document.getElementById('logo-group');
    renderBaseline(group, { x1: 100, x2: 500, y: 400, strokeWidth: 4, strokeColor: '#ff0000' });
    const line = group.querySelector('line');
    expect(line).not.toBeNull();
    expect(line.getAttribute('x1')).toBe('100');
    expect(line.getAttribute('x2')).toBe('500');
    expect(line.getAttribute('y1')).toBe('400');
    expect(line.getAttribute('y2')).toBe('400');
    expect(line.getAttribute('stroke')).toBe('#ff0000');
    expect(line.getAttribute('stroke-width')).toBe('4');
  });
});

describe('initExponentSlider reset button', () => {
  let win;

  beforeEach(() => {
    const html = readFileSync('index.html', 'utf-8');
    const dom = new JSDOM(html, { url: 'http://localhost' });
    win = dom.window;
    global.document = win.document;
  });

  it('reset button exists in the DOM', () => {
    const btn = document.getElementById('reset-btn');
    expect(btn).not.toBeNull();
  });

  it('reset restores exponent to default', () => {
    initExponentSlider();
    const slider = document.getElementById('exponent-slider');
    slider.value = '3.5';
    slider.dispatchEvent(new win.Event('input'));

    const resetBtn = document.getElementById('reset-btn');
    resetBtn.click();

    expect(slider.value).toBe('10');
  });

  it('reset restores gap offset to default', () => {
    initExponentSlider();
    const gapSlider = document.getElementById('gap-slider');
    gapSlider.value = '50';
    gapSlider.dispatchEvent(new win.Event('input'));

    document.getElementById('reset-btn').click();
    expect(gapSlider.value).toBe('8');
  });

  it('reset restores thickness to default', () => {
    initExponentSlider();
    const slider = document.getElementById('thickness-slider');
    slider.value = '15';
    slider.dispatchEvent(new win.Event('input'));

    document.getElementById('reset-btn').click();
    expect(slider.value).toBe('4');
  });

  it('reset restores flip toggle to checked (default)', () => {
    initExponentSlider();
    const toggle = document.getElementById('flip-toggle');
    toggle.checked = false;
    toggle.dispatchEvent(new win.Event('change'));

    document.getElementById('reset-btn').click();
    expect(toggle.checked).toBe(true);
  });

  it('reset restores fill toggle to checked (default)', () => {
    initExponentSlider();
    const toggle = document.getElementById('fill-toggle');
    toggle.checked = false;
    toggle.dispatchEvent(new win.Event('change'));

    document.getElementById('reset-btn').click();
    expect(toggle.checked).toBe(true);
  });

  it('reset restores white in both color inputs and the filled path', () => {
    initExponentSlider();
    const picker = document.getElementById('color-picker');
    picker.value = '#234567';
    picker.dispatchEvent(new win.Event('input'));
    expect(document.getElementById('color-hex-input').value).toBe('#234567');
    expect(document.querySelector('#logo-group path').getAttribute('fill')).toBe('#234567');

    document.getElementById('reset-btn').click();
    expect(picker.value).toBe('#ffffff');
    expect(document.getElementById('color-hex-input').value).toBe('#ffffff');
    expect(document.querySelector('#logo-group path').getAttribute('fill')).toBe('#ffffff');
  });

  it('reset renders curves with default values', () => {
    initExponentSlider();
    const initialPath = document.querySelector('#logo-group path').getAttribute('d');
    const slider = document.getElementById('exponent-slider');
    slider.value = '3.5';
    slider.dispatchEvent(new win.Event('input'));

    document.getElementById('reset-btn').click();

    const display = document.getElementById('exponent-input');
    expect(display.value).toBe('10.00');
    expect(document.getElementById('exponent-label').textContent).toBe('');
    expect(document.querySelector('#logo-group path').getAttribute('d')).toBe(initialPath);
  });
});

describe('concave curve enforcement', () => {
  it('samplePowerLawCurve clamps exponent below 1 to 1 (linear)', () => {
    const linearPoints = samplePowerLawCurve(1, 100, 100, 10);
    const clampedPoints = samplePowerLawCurve(0.5, 100, 100, 10);
    for (let i = 0; i < linearPoints.length; i++) {
      expect(clampedPoints[i].x).toBeCloseTo(linearPoints[i].x);
      expect(clampedPoints[i].y).toBeCloseTo(linearPoints[i].y);
    }
  });

  it('samplePowerLawCurve clamps negative exponent to 1', () => {
    const linearPoints = samplePowerLawCurve(1, 100, 100, 10);
    const clampedPoints = samplePowerLawCurve(-2, 100, 100, 10);
    for (let i = 0; i < linearPoints.length; i++) {
      expect(clampedPoints[i].x).toBeCloseTo(linearPoints[i].x);
      expect(clampedPoints[i].y).toBeCloseTo(linearPoints[i].y);
    }
  });

  it('samplePowerLawCurve allows exponent of exactly 1', () => {
    const points = samplePowerLawCurve(1, 100, 100, 10);
    for (const p of points) {
      expect(p.y).toBeCloseTo(p.x);
    }
  });

  it('samplePowerLawCurve allows exponent greater than 1', () => {
    const points = samplePowerLawCurve(2, 100, 100, 10);
    const midPoint = points[5];
    expect(midPoint.x).toBeCloseTo(50);
    // Concave: y = 100*(1 - 0.5^2) = 75
    expect(midPoint.y).toBeCloseTo(75);
  });
});
