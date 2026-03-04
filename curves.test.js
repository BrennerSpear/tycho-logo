import { describe, it, expect, beforeEach } from 'vitest';
import { JSDOM } from 'jsdom';
import { readFileSync } from 'fs';
import { samplePowerLawCurve, buildCurvePathD, buildFilledPathD, renderCurves, renderBaseline, getExponentLabel, initExponentSlider, buildExportSVG, PRESETS, animateSlider } from './main.js';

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

  it('both paths start at the same tip point', () => {
    renderCurves({ filled: false, flipped: false });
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
    // centered at 400, curveWidth=200: x1=200, x2=600
    expect(x1).toBe(200);
    expect(x2).toBe(600);
  });

  it('baseline sits below curves by baselineGap', () => {
    renderCurves({ baselineGap: 30, filled: false, flipped: false });
    const line = document.querySelector('#logo-group line');
    const baselineY = Number(line.getAttribute('y1'));
    // cy = (800 - 300) / 2 = 250, curveHeight = 300, gap = 30
    // baselineY = 250 + 300 + 30 = 580
    expect(baselineY).toBe(580);
  });

  it('default baselineGap is 20', () => {
    renderCurves({ filled: false, flipped: false });
    const line = document.querySelector('#logo-group line');
    const baselineY = Number(line.getAttribute('y1'));
    // cy = (800 - 300) / 2 = 250, curveHeight = 300, gap = 20
    expect(baselineY).toBe(570);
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

  it('sets initial value display to 2.00', () => {
    initExponentSlider();
    const display = document.getElementById('exponent-input');
    expect(display.value).toBe('2.00');
  });

  it('sets initial label to parabola', () => {
    initExponentSlider();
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

  it('clicking a mark sets the slider value', () => {
    initExponentSlider();
    const mark = document.querySelector('.slider-mark[data-value="1.618"]');
    mark.click();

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

  it('gap slider initial value is 0', () => {
    initExponentSlider();
    const display = document.getElementById('gap-value');
    expect(display.textContent).toBe('0');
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
    // cy = (800 - 300) / 2 = 250, curveHeight = 300, gap = 50
    expect(baselineY).toBe(600);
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

  it('linecap button click changes stroke-linecap', () => {
    initExponentSlider();
    // Switch to outline mode (filled is default)
    const fillTgl = document.getElementById('fill-toggle');
    fillTgl.checked = false;
    fillTgl.dispatchEvent(new win.Event('change'));
    const buttBtn = document.querySelector('.linecap-btn[data-value="butt"]');
    buttBtn.click();

    const paths = document.querySelectorAll('#logo-group path');
    for (const path of paths) {
      expect(path.getAttribute('stroke-linecap')).toBe('butt');
    }
    const line = document.querySelector('#logo-group line');
    expect(line.getAttribute('stroke-linecap')).toBe('butt');
  });

  it('linecap button click toggles active class', () => {
    initExponentSlider();
    const squareBtn = document.querySelector('.linecap-btn[data-value="square"]');
    squareBtn.click();

    expect(squareBtn.classList.contains('active')).toBe(true);
    const roundBtn = document.querySelector('.linecap-btn[data-value="round"]');
    expect(roundBtn.classList.contains('active')).toBe(false);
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

  it('activates the correct mark button', () => {
    initExponentSlider();
    const mark2 = document.querySelector('.slider-mark[data-value="2"]');
    expect(mark2.classList.contains('active')).toBe(true);

    const markPhi = document.querySelector('.slider-mark[data-value="1.618"]');
    expect(markPhi.classList.contains('active')).toBe(false);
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
    // Default curveWidth=200, center=400: x1=400-200-25=175, x2=400+200+25=625
    expect(x1).toBe(175);
    expect(x2).toBe(625);
  });

  it('default gapOffset is 0 (no gap)', () => {
    renderCurves({ filled: false, flipped: false });
    const paths = document.querySelectorAll('#logo-group path');
    const d0 = paths[0].getAttribute('d');
    const d1 = paths[1].getAttribute('d');
    const tip0 = d0.match(/^M (\S+)/)[1];
    const tip1 = d1.match(/^M (\S+)/)[1];
    expect(tip0).toBe(tip1);
  });
});

describe('renderCurves with heightCutoff', () => {
  beforeEach(() => {
    const html = readFileSync('index.html', 'utf-8');
    const dom = new JSDOM(html, { url: 'http://localhost' });
    global.document = dom.window.document;
  });

  it('creates a clipPath element in the SVG', () => {
    renderCurves({ filled: false, flipped: false });
    const clip = document.querySelector('#height-cutoff-clip');
    expect(clip).not.toBeNull();
    expect(clip.tagName.toLowerCase()).toBe('clippath');
  });

  it('sets clip-path attribute on logo-group', () => {
    renderCurves({ filled: false, flipped: false });
    const group = document.getElementById('logo-group');
    expect(group.getAttribute('clip-path')).toBe('url(#height-cutoff-clip)');
  });

  it('clipPath rect top is at curveBottom - heightCutoff', () => {
    renderCurves({ heightCutoff: 200, filled: false, flipped: false });
    const rect = document.querySelector('#height-cutoff-clip rect');
    // cy = (800 - 300) / 2 = 250, curveBottom = 250 + 300 = 550
    // clipTop = 550 - 200 = 350
    expect(rect.getAttribute('y')).toBe('350');
  });

  it('default heightCutoff shows full curve (clipTop = cy)', () => {
    renderCurves({ filled: false, flipped: false });
    const rect = document.querySelector('#height-cutoff-clip rect');
    // cy = (800 - 300) / 2 = 250, curveBottom = 550, clipTop = 550 - 300 = 250
    expect(rect.getAttribute('y')).toBe('250');
  });

  it('clipPath rect width matches widthCutoff * 2', () => {
    renderCurves({ filled: false, flipped: false });
    const rect = document.querySelector('#height-cutoff-clip rect');
    // default widthCutoff=200, so width = 400
    expect(rect.getAttribute('width')).toBe('400');
  });

  it('clipPath rect height covers curves plus baseline', () => {
    renderCurves({ heightCutoff: 150, baselineGap: 20, baselineThickness: 4, filled: false, flipped: false });
    const rect = document.querySelector('#height-cutoff-clip rect');
    // height = heightCutoff + baselineGap + baselineThickness = 150 + 20 + 4 = 174
    expect(rect.getAttribute('height')).toBe('174');
  });

  it('removes previous clipPath on re-render', () => {
    renderCurves({ filled: false, flipped: false });
    renderCurves({ filled: false, flipped: false });
    const clips = document.querySelectorAll('#height-cutoff-clip');
    expect(clips).toHaveLength(1);
  });
});

describe('initExponentSlider heightCutoff', () => {
  let win;

  beforeEach(() => {
    const html = readFileSync('index.html', 'utf-8');
    const dom = new JSDOM(html, { url: 'http://localhost' });
    win = dom.window;
    global.document = win.document;
  });

  it('height cutoff slider initial value is 300', () => {
    initExponentSlider();
    const display = document.getElementById('height-cutoff-value');
    expect(display.textContent).toBe('300');
  });

  it('height cutoff slider updates value display', () => {
    initExponentSlider();
    const slider = document.getElementById('height-cutoff-slider');
    slider.value = '150';
    slider.dispatchEvent(new win.Event('input'));
    const display = document.getElementById('height-cutoff-value');
    expect(display.textContent).toBe('150');
  });

  it('height cutoff slider changes clipPath rect position', () => {
    initExponentSlider();
    const slider = document.getElementById('height-cutoff-slider');
    slider.value = '200';
    slider.dispatchEvent(new win.Event('input'));
    const rect = document.querySelector('#height-cutoff-clip rect');
    // cy = (800 - 300) / 2 = 250, curveBottom = 550, clipTop = 550 - 200 = 350
    expect(rect.getAttribute('y')).toBe('350');
  });
});

describe('renderCurves with widthCutoff', () => {
  beforeEach(() => {
    const html = readFileSync('index.html', 'utf-8');
    const dom = new JSDOM(html, { url: 'http://localhost' });
    global.document = dom.window.document;
  });

  it('clipPath rect x is centered based on widthCutoff', () => {
    renderCurves({ widthCutoff: 150, filled: false, flipped: false });
    const rect = document.querySelector('#height-cutoff-clip rect');
    // cx = 400, clipLeft = 400 - 150 = 250
    expect(rect.getAttribute('x')).toBe('250');
  });

  it('clipPath rect width is widthCutoff * 2', () => {
    renderCurves({ widthCutoff: 150, filled: false, flipped: false });
    const rect = document.querySelector('#height-cutoff-clip rect');
    expect(rect.getAttribute('width')).toBe('300');
  });

  it('default widthCutoff is 200', () => {
    renderCurves({ filled: false, flipped: false });
    const rect = document.querySelector('#height-cutoff-clip rect');
    // cx = 400, clipLeft = 400 - 200 = 200
    expect(rect.getAttribute('x')).toBe('200');
    expect(rect.getAttribute('width')).toBe('400');
  });

  it('widthCutoff of 500 gives full spread', () => {
    renderCurves({ widthCutoff: 500, filled: false, flipped: false });
    const rect = document.querySelector('#height-cutoff-clip rect');
    // cx = 400, clipLeft = 400 - 500 = -100
    expect(rect.getAttribute('x')).toBe('-100');
    expect(rect.getAttribute('width')).toBe('1000');
  });
});

describe('initExponentSlider widthCutoff', () => {
  let win;

  beforeEach(() => {
    const html = readFileSync('index.html', 'utf-8');
    const dom = new JSDOM(html, { url: 'http://localhost' });
    win = dom.window;
    global.document = win.document;
  });

  it('width cutoff slider initial value is 200', () => {
    initExponentSlider();
    const display = document.getElementById('width-cutoff-value');
    expect(display.textContent).toBe('200');
  });

  it('width cutoff slider updates value display', () => {
    initExponentSlider();
    const slider = document.getElementById('width-cutoff-slider');
    slider.value = '100';
    slider.dispatchEvent(new win.Event('input'));
    const display = document.getElementById('width-cutoff-value');
    expect(display.textContent).toBe('100');
  });

  it('width cutoff slider changes clipPath rect x position', () => {
    initExponentSlider();
    const slider = document.getElementById('width-cutoff-slider');
    slider.value = '150';
    slider.dispatchEvent(new win.Event('input'));
    const rect = document.querySelector('#height-cutoff-clip rect');
    // cx = 400, clipLeft = 400 - 150 = 250
    expect(rect.getAttribute('x')).toBe('250');
  });

  it('width cutoff slider changes clipPath rect width', () => {
    initExponentSlider();
    const slider = document.getElementById('width-cutoff-slider');
    slider.value = '150';
    slider.dispatchEvent(new win.Event('input'));
    const rect = document.querySelector('#height-cutoff-clip rect');
    expect(rect.getAttribute('width')).toBe('300');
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

  it('includes clipPath in defs when present', () => {
    renderCurves({ filled: false, flipped: false });
    const svg = buildExportSVG();
    expect(svg).toContain('<defs>');
    expect(svg).toContain('height-cutoff-clip');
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

describe('PRESETS', () => {
  it('exports a PRESETS object', () => {
    expect(PRESETS).toBeDefined();
    expect(typeof PRESETS).toBe('object');
  });

  it('has Golden Ratio preset with φ exponent', () => {
    expect(PRESETS['Golden Ratio'].exponent).toBeCloseTo(1.618);
  });

  it('has Euler preset with e exponent', () => {
    expect(PRESETS['Euler'].exponent).toBeCloseTo(2.718);
  });

  it('has Sharp preset with exponent 4', () => {
    expect(PRESETS['Sharp'].exponent).toBe(4);
  });

  it('has Soft preset with exponent 1.2', () => {
    expect(PRESETS['Soft'].exponent).toBe(1.2);
  });
});

describe('animateSlider', () => {
  it('does nothing when delta is negligible', () => {
    const slider = { value: '2.000' };
    let called = false;
    animateSlider(slider, 2.0005, 300, () => { called = true; });
    expect(called).toBe(false);
    expect(slider.value).toBe('2.000');
  });
});

describe('initExponentSlider preset buttons', () => {
  let win;

  beforeEach(() => {
    const html = readFileSync('index.html', 'utf-8');
    const dom = new JSDOM(html, { url: 'http://localhost' });
    win = dom.window;
    global.document = win.document;
    // Stub requestAnimationFrame for animation tests
    global.requestAnimationFrame = (cb) => { cb(performance.now() + 1000); };
    global.performance = { now: () => Date.now() };
  });

  it('preset buttons exist in the DOM', () => {
    const btns = document.querySelectorAll('.preset-btn');
    expect(btns).toHaveLength(4);
  });

  it('clicking a preset button sets it as active', () => {
    initExponentSlider();
    const btn = document.querySelector('.preset-btn[data-preset="Sharp"]');
    btn.click();
    expect(btn.classList.contains('active')).toBe(true);
  });

  it('clicking a preset deactivates other presets', () => {
    initExponentSlider();
    const sharp = document.querySelector('.preset-btn[data-preset="Sharp"]');
    const soft = document.querySelector('.preset-btn[data-preset="Soft"]');
    sharp.click();
    soft.click();
    expect(sharp.classList.contains('active')).toBe(false);
    expect(soft.classList.contains('active')).toBe(true);
  });

  it('clicking a preset updates the exponent slider value', () => {
    initExponentSlider();
    const btn = document.querySelector('.preset-btn[data-preset="Sharp"]');
    btn.click();
    const slider = document.getElementById('exponent-slider');
    // After animation completes (our stub runs immediately to end)
    expect(parseFloat(slider.value)).toBeCloseTo(4, 0);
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

    expect(slider.value).toBe('2');
  });

  it('reset restores gap offset to default', () => {
    initExponentSlider();
    const gapSlider = document.getElementById('gap-slider');
    gapSlider.value = '50';
    gapSlider.dispatchEvent(new win.Event('input'));

    document.getElementById('reset-btn').click();
    expect(gapSlider.value).toBe('0');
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

  it('reset restores linecap to round', () => {
    initExponentSlider();
    const buttBtn = document.querySelector('.linecap-btn[data-value="butt"]');
    buttBtn.click();

    document.getElementById('reset-btn').click();

    const roundBtn = document.querySelector('.linecap-btn[data-value="round"]');
    expect(roundBtn.classList.contains('active')).toBe(true);
    expect(buttBtn.classList.contains('active')).toBe(false);
  });

  it('reset clears preset active state', () => {
    initExponentSlider();
    global.requestAnimationFrame = (cb) => { cb(performance.now() + 1000); };
    global.performance = { now: () => Date.now() };

    const presetBtn = document.querySelector('.preset-btn[data-preset="Sharp"]');
    presetBtn.click();
    expect(presetBtn.classList.contains('active')).toBe(true);

    document.getElementById('reset-btn').click();
    expect(presetBtn.classList.contains('active')).toBe(false);
  });

  it('reset renders curves with default values', () => {
    initExponentSlider();
    const slider = document.getElementById('exponent-slider');
    slider.value = '3.5';
    slider.dispatchEvent(new win.Event('input'));

    document.getElementById('reset-btn').click();

    const display = document.getElementById('exponent-input');
    expect(parseFloat(display.value)).toBeCloseTo(2);
    const label = document.getElementById('exponent-label');
    expect(label.textContent).toBe('parabola');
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

  it('all presets have exponent >= 1', () => {
    for (const [name, preset] of Object.entries(PRESETS)) {
      expect(preset.exponent).toBeGreaterThanOrEqual(1);
    }
  });

  it('exponent slider min is 1 in HTML', () => {
    const slider = document.getElementById('exponent-slider');
    expect(slider.getAttribute('min')).toBe('1');
  });

  it('exponent slider label says Curve Steepness', () => {
    const label = document.querySelector('label[for="exponent-slider"]');
    expect(label.textContent.trim()).toBe('Curve Steepness (n)');
  });
});
