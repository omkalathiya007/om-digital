# Button & Interactive Control Guide

This document explains how to run the automated interactive audit and how to keep every button, link, and control reliable as the site grows.

## Running the Audit

1. Build the production bundle (Playwright previews `dist/`):
   ```bash
   npm run build
   ```
2. Run the full Playwright suite (`1920x1080`, `1280x720`, `390x844` mobile touch, and WebKit `1280x720`):
   ```bash
   npm run test:buttons
   ```
3. Print a readable summary table from `test-results/`:
   ```bash
   node scripts/summarize-button-audit.mjs test-results
   ```

To run a single browser project while iterating:
```bash
npx playwright test --config=playwright.config.js --project=chromium-1280
```

## Development-Only Overlap Checker

When running `npm run dev`, [src/lib/devButtonAudit.js](src/lib/devButtonAudit.js) scans every visible `button`, `a[href]`, and `[role="button"]` every 2 seconds and logs a console warning if:
- an interactive element has `pointer-events: none`, or
- its center point is covered by another element (with the covering element's selector).

It is loaded strictly behind `if (import.meta.env.DEV)` in [src/main.jsx](src/main.jsx), so Vite strips it from production builds.

## Rules for Adding New Buttons & Links

- **Element types**: Use `<button type="button">` for actions, `<button type="submit">` for form submits, and `<a href>` / `<Link to>` for navigation. Never nest a button inside a link or another button.
- **Z-index scale**:
  - Background / particle canvas: `z-0` (with `pointer-events: none`)
  - Page content & interactive widgets (including `Bookshelf3D`): `z-10`
  - Navbar: `z-50`
  - Scroll progress bar: `z-[55]` (with `pointer-events: none`)
  - Floating buttons (WhatsApp): `z-[60]`
  - Modals / lightboxes (rendered via `createPortal(..., document.body)`): `z-[150]`
  - Toasts / lazy spinner / loading screen: `z-[190]` to `z-[200]`
  - Mouse spotlight: `z-[9999]` (with `pointer-events: none`)
- **Decorative layers**: Always add `pointer-events-none` to gradients, glow rings, overlays, and canvas layers.
- **Links**: Use helpers from [src/lib/links.js](src/lib/links.js) (`buildWhatsAppUrl`, `buildTelUrl`, `buildMailtoUrl`). External links must include `target="_blank" rel="noopener noreferrer"`.
- **Programmatic scrolling**: Always use `scrollToPosition` or `scrollToElement` from [src/lib/scrollManager.js](src/lib/scrollManager.js). Any navigation lock (`setIsNavigating(true)`) automatically resets after 1 second max.
- **Touch targets & accessibility**: Keep interactive hit areas at least `44x44px` on mobile, give icon-only buttons an `aria-label`, support `Escape` to close modals, and rely on the global gold `:focus-visible` ring in [src/index.css](src/index.css).
- **Async actions & forms**: Validate inputs, prevent double-submit, wrap async calls in `try/catch`, show loading state, and display clear success and error messages.
- **Register in Playwright**: Add a corresponding `auditControl(...)` check in [tests/buttons.spec.js](tests/buttons.spec.js) for every new button or link.
