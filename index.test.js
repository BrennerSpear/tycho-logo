import { describe, it, expect, beforeEach } from "vitest";
import { readFileSync } from "fs";
import { JSDOM } from "jsdom";

const html = readFileSync("index.html", "utf-8");

describe("index.html scaffold", () => {
  let doc;

  beforeEach(() => {
    const dom = new JSDOM(html);
    doc = dom.window.document;
  });

  it("has a centered SVG canvas with 800x800 viewBox", () => {
    const svg = doc.getElementById("logo-canvas");
    expect(svg).not.toBeNull();
    expect(svg.getAttribute("viewBox")).toBe("0 0 800 800");
  });

  it("has a controls sidebar", () => {
    const controls = doc.querySelector(".controls");
    expect(controls).not.toBeNull();
    expect(controls.tagName.toLowerCase()).toBe("aside");
  });

  it("has a canvas area wrapper", () => {
    const canvasArea = doc.querySelector(".canvas-area");
    expect(canvasArea).not.toBeNull();
  });

  it("has a logo-group g element inside the SVG", () => {
    const group = doc.getElementById("logo-group");
    expect(group).not.toBeNull();
  });

  it("loads style.css", () => {
    const link = doc.querySelector('link[rel="stylesheet"]');
    expect(link).not.toBeNull();
    expect(link.getAttribute("href")).toBe("/style.css");
  });

  it("loads main.js as module", () => {
    const script = doc.querySelector('script[type="module"]');
    expect(script).not.toBeNull();
    expect(script.getAttribute("src")).toBe("/main.js");
  });
  it("has a gap offset slider with correct range", () => {
    const slider = doc.getElementById("gap-slider");
    expect(slider).not.toBeNull();
    expect(slider.getAttribute("min")).toBe("0");
    expect(slider.getAttribute("max")).toBe("100");
    expect(slider.getAttribute("value")).toBe("8");
  });

  it("has a gap value display", () => {
    const display = doc.getElementById("gap-value");
    expect(display).not.toBeNull();
  });

  it("has a baseline thickness slider with correct range and default", () => {
    const slider = doc.getElementById("baseline-thickness-slider");
    expect(slider).not.toBeNull();
    expect(slider.getAttribute("min")).toBe("1");
    expect(slider.getAttribute("max")).toBe("30");
    expect(slider.getAttribute("value")).toBe("4");
  });

  it("has a baseline thickness value display", () => {
    const display = doc.getElementById("baseline-thickness-value");
    expect(display).not.toBeNull();
  });

  it("has a baseline gap slider with correct range and default", () => {
    const slider = doc.getElementById("baseline-gap-slider");
    expect(slider).not.toBeNull();
    expect(slider.getAttribute("min")).toBe("0");
    expect(slider.getAttribute("max")).toBe("100");
    expect(slider.getAttribute("value")).toBe("20");
  });

  it("has a baseline gap value display", () => {
    const display = doc.getElementById("baseline-gap-value");
    expect(display).not.toBeNull();
  });

  it("groups both thickness sliders under the stroke-only controls", () => {
    const controls = doc.getElementById("stroke-controls");
    expect(controls.querySelector("#thickness-slider")).not.toBeNull();
    expect(controls.querySelector("#baseline-thickness-slider")).not.toBeNull();
  });

  it("has a fill toggle checkbox", () => {
    const toggle = doc.getElementById("fill-toggle");
    expect(toggle).not.toBeNull();
    expect(toggle.getAttribute("type")).toBe("checkbox");
  });

  it("fill toggle is checked by default", () => {
    const toggle = doc.getElementById("fill-toggle");
    expect(toggle.checked).toBe(true);
  });

  it("has an export SVG button", () => {
    const btn = doc.getElementById("export-svg-btn");
    expect(btn).not.toBeNull();
    expect(btn.getAttribute("type")).toBe("button");
    expect(btn.textContent).toBe("Export SVG");
  });

  it("has a flip toggle checkbox", () => {
    const toggle = doc.getElementById("flip-toggle");
    expect(toggle).not.toBeNull();
    expect(toggle.getAttribute("type")).toBe("checkbox");
  });

  it("flip toggle is checked by default", () => {
    const toggle = doc.getElementById("flip-toggle");
    expect(toggle.checked).toBe(true);
  });

  it("matches the numeric steepness input to the slider range and default", () => {
    for (const id of ["exponent-slider", "exponent-input"]) {
      const input = doc.getElementById(id);
      expect(input.min).toBe("1");
      expect(input.max).toBe("50");
      expect(input.step).toBe("0.01");
      expect(input.value).toBe("10");
    }
  });

  it("has a reset button", () => {
    const btn = doc.getElementById("reset-btn");
    expect(btn).not.toBeNull();
    expect(btn.getAttribute("type")).toBe("button");
    expect(btn.textContent).toBe("Reset");
  });
});

describe("style.css", () => {
  const css = readFileSync("style.css", "utf-8");

  it("sets dark background color", () => {
    expect(css).toContain("#0a0a0a");
  });

  it("uses flexbox layout for .app", () => {
    expect(css).toContain("display: flex");
  });

  it("defines controls sidebar width", () => {
    expect(css).toMatch(/\.controls\s*\{[^}]*width:\s*280px/s);
  });
});
