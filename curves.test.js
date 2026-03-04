import { describe, it, expect, beforeEach } from 'vitest';
import { JSDOM } from 'jsdom';
import { readFileSync } from 'fs';
import { samplePowerLawCurve, buildCurvePathD, renderCurves } from './main.js';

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

  it('applies power-law correctly for n=2 (parabola)', () => {
    const points = samplePowerLawCurve(2, 100, 100, 10);
    // At t=0.5: x=50, y=0.5^2 * 100 = 25
    const midPoint = points[5];
    expect(midPoint.x).toBeCloseTo(50);
    expect(midPoint.y).toBeCloseTo(25);
  });

  it('applies power-law correctly for n=1 (linear)', () => {
    const points = samplePowerLawCurve(1, 100, 100, 10);
    // Linear: y should equal x at all points
    for (const p of points) {
      expect(p.y).toBeCloseTo(p.x);
    }
  });

  it('applies power-law correctly for n=3', () => {
    const points = samplePowerLawCurve(3, 100, 100, 10);
    // At t=0.5: y = 0.5^3 * 100 = 12.5
    const midPoint = points[5];
    expect(midPoint.x).toBeCloseTo(50);
    expect(midPoint.y).toBeCloseTo(12.5);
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
    renderCurves();
    const paths = document.querySelectorAll('#logo-group path');
    expect(paths).toHaveLength(2);
  });

  it('paths have white stroke and no fill', () => {
    renderCurves();
    const paths = document.querySelectorAll('#logo-group path');
    for (const path of paths) {
      expect(path.getAttribute('stroke')).toBe('#ffffff');
      expect(path.getAttribute('fill')).toBe('none');
    }
  });

  it('paths have correct stroke-width', () => {
    renderCurves({ strokeWidth: 6 });
    const paths = document.querySelectorAll('#logo-group path');
    for (const path of paths) {
      expect(path.getAttribute('stroke-width')).toBe('6');
    }
  });

  it('paths have round linecap and linejoin', () => {
    renderCurves();
    const paths = document.querySelectorAll('#logo-group path');
    for (const path of paths) {
      expect(path.getAttribute('stroke-linecap')).toBe('round');
      expect(path.getAttribute('stroke-linejoin')).toBe('round');
    }
  });

  it('both paths start at the same tip point', () => {
    renderCurves();
    const paths = document.querySelectorAll('#logo-group path');
    const d0 = paths[0].getAttribute('d');
    const d1 = paths[1].getAttribute('d');
    const tip0 = d0.match(/^M (\S+ \S+)/)[1];
    const tip1 = d1.match(/^M (\S+ \S+)/)[1];
    expect(tip0).toBe(tip1);
  });

  it('curves are mirrored (one goes left, one goes right)', () => {
    renderCurves();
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
    renderCurves();
    renderCurves();
    const paths = document.querySelectorAll('#logo-group path');
    expect(paths).toHaveLength(2);
  });
});
