# Tycho Logo — Interactive Curve Designer

## Overview
An interactive web app to design the Tycho logo. The logo is an **upside-down T** formed by two mirrored power-law curves meeting at a sharp point at the top, with a horizontal baseline across the bottom. Think of a stylized inverted T where the vertical stroke is made from two elegant curves rather than straight lines.

## Visual Description
- Two power-law curves (y = x^n) mirrored across a vertical axis, meeting at a sharp cusp/point at the top
- A horizontal line across the bottom, forming the base of the T
- The gap between the curves and the baseline is adjustable
- The overall shape reads as an inverted "T"

## Tech Stack
- **Vite** for dev/build (already configured in package.json)
- **Vanilla HTML/CSS/JS** — no framework needed, this is a single-page canvas/SVG tool
- **SVG** for rendering (crisp at any resolution, exportable)

## Tasks

- [x] **1. Project setup & basic HTML scaffold** — Create `index.html` with a centered SVG canvas (800×800 viewport), a controls sidebar on the right, and basic CSS layout (dark background, clean controls). Install vite and verify `npm run dev` works. Add a `.gitignore` for node_modules/dist.

- [x] **2. Render the two mirrored power-law curves** — Draw two SVG paths representing mirrored power-law curves (y = x^n). The curves should meet at a sharp point at the top center. Use `<path>` elements with computed cubic bezier approximations or polylines sampled from the power-law equation. Default n=2 (parabola). The curves should be stroked (not filled) with white color on dark background.

- [x] **3. Add the horizontal baseline** — Render a horizontal line across the bottom of the logo shape. It should sit below the curves with an adjustable gap. Default stroke matches the curve thickness.

- [x] **4. Curve exponent slider (n)** — Add a range slider controlling the power-law exponent `n` (range: 0.5 to 5, step 0.01, default 2). Display the current value. The curves should update in real-time as the slider moves. Consider labeling interesting values: n=φ (1.618, golden ratio), n=e (2.718), n=2 (parabola).

- [x] **5. Gap between curves slider (B offset)** — Add a slider controlling the horizontal gap/spread between the two mirrored curves (the +B offset that separates them). Range 0–100px, default 0 (curves meet at a point). This shifts each curve outward from center.

- [x] **6. Gap between curves and baseline** — Add a slider controlling the vertical distance between where the curves end at the bottom and where the horizontal baseline sits. Range 0–100px, default 20px.

- [x] **7. Curve line thickness** — Add a slider for stroke-width of both curves (linked). Range 1–30px, default 4px. Both curves always have the same thickness.

- [x] **8. Baseline thickness** — Add an independent slider for the horizontal baseline stroke-width. Range 1–30px, default 4px.

- [x] **9. Line cap roundness** — Add a control (toggle or slider) for `stroke-linecap` and `stroke-linejoin` on all three elements. Options: `butt` / `round` / `square`. Default: `round`.

- [x] **10. Height cutoff** — Add a slider controlling how tall the curves extend upward (where they stop). This clips or limits the y-range of the curves. Range: 50–500px, default 300px.

- [x] **11. Width cutoff** — Add a slider controlling how wide the curves spread at their base (left/right bounds). This limits the x-range. Range: 50–500px, default 200px.

- [x] **12. Flip upside-down toggle** — Add a toggle/checkbox that flips the entire logo vertically. When flipped: curves point downward, baseline is on top. Use an SVG transform (scale(1, -1) + translate).

- [x] **13. Fill toggle** — Add a toggle between outline mode (stroked paths, current behavior) and filled mode (the area between the two curves and above the baseline is solid filled). In fill mode, create a single closed path encompassing both curves and the baseline area.

- [x] **14. Export as SVG button** — Add a button that downloads the current logo as a clean `.svg` file. Strip any non-essential attributes, use a proper SVG namespace, and set a reasonable viewBox. The exported SVG should look identical to what's on screen.

- [x] **15. Polish & golden ratio presets** — Add preset buttons for aesthetically interesting parameter combinations: "Golden Ratio" (n=φ≈1.618), "Euler" (n=e≈2.718), "Sharp" (n=4), "Soft" (n=1.2). Clicking a preset animates smoothly to those values. Also add a "Reset" button. Make the overall UI clean and polished — proper spacing, labels, subtle hover states.

## Design Notes
- Dark background (#0a0a0a or similar), white/light logo strokes
- Controls sidebar should be minimal and elegant — think design tool, not dev tool
- All sliders should update the SVG in real-time (no "apply" button)
- The SVG should be centered and prominent — this is about seeing the logo
- Consider showing a subtle grid or crosshair behind the logo for alignment reference

- [ ] **16. Enforce concave (inward-bowing) curves only** — The curve parameter slider must be constrained so the curves are always concave — bowing inward toward the axes like a slide/ski jump, never outward. At the minimum setting the curve should be close to a straight diagonal line (linear: high y at x=0, dropping to 0 as x increases). As you drag the slider up, the curve bends more aggressively inward — steeper drop near the origin, hugging the floor sooner (like y = x^n where n ≥ 1). Clamp the exponent minimum to 1.0 so n < 1 (which would bow outward/convex) is never reachable. Update the slider range, labels, and any preset values accordingly. The visual result: dragging the slider always makes the "slide" steeper, never puffier.
