// tests/bookshelf-button.spec.js — Focused verification for Bookshelf3D inside-book CTA buttons
// Tests:
//   1. 60Hz geometry tracking while scrolling slowly & quickly (button inside book face <=2px, no lag)
//   2. Visual keyframe screenshots (settled, mid-turn, video dept) for frame-by-frame inspection
//   3. Click reliability (first, middle, last books, both departments, mouse, keyboard, touch, mid-motion)
//   4. Viewports: 390px, 768px, 1280px, 1920px, zero console errors
import { chromium } from '@playwright/test'
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

const OUT_DIR = path.resolve(process.cwd(), 'test-results-bookshelf')
fs.mkdirSync(OUT_DIR, { recursive: true })

const TINY_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="1000">' +
  '<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">' +
  '<stop offset="0%" stop-color="#3a2f1a"/><stop offset="100%" stop-color="#141414"/>' +
  '</linearGradient></defs><rect width="800" height="1000" fill="url(#g)"/>' +
  '<circle cx="400" cy="360" r="140" fill="none" stroke="#D4AF37" stroke-opacity="0.35" stroke-width="4"/>' +
  '</svg>'

const VIEWPORTS = [
  { name: '390px', width: 390, height: 844, isMobile: true, hasTouch: true },
  { name: '768px', width: 768, height: 1024, isMobile: false, hasTouch: false },
  { name: '1280px', width: 1280, height: 720, isMobile: false, hasTouch: false },
  { name: '1920px', width: 1920, height: 1080, isMobile: false, hasTouch: false },
]

async function waitReady(page) {
  await page.waitForLoadState('domcontentloaded')
  await page.waitForFunction(() => {
    const boot = document.getElementById('om-boot-failsafe')
    const loader = document.querySelector('[role="status"][aria-label="Loading OM DIGITAL"]')
    const bootOk = !boot || getComputedStyle(boot).pointerEvents === 'none' || getComputedStyle(boot).visibility === 'hidden'
    const loaderOk = !loader || getComputedStyle(loader).pointerEvents === 'none'
    return bootOk && loaderOk
  }, { timeout: 6000 })
  await page.waitForTimeout(350)
}

async function setupStubs(page) {
  await page.route('**/*', async (route) => {
    const url = route.request().url()
    if (url.startsWith('http://127.0.0.1') || url.startsWith('data:') || url.startsWith('blob:')) {
      return route.continue()
    }
    if (url.includes('images.unsplash.com')) {
      return route.fulfill({ status: 200, contentType: 'image/svg+xml', body: TINY_SVG })
    }
    if (url.includes('fonts.googleapis.com') || url.includes('fonts.gstatic.com')) {
      return route.fulfill({ status: 200, contentType: 'text/css', body: '' })
    }
    return route.abort()
  })
}

async function runGeometrySample(page, shelfSelector, durationMs = 10000, isMobile = false) {
  return page.evaluate(
    async ({ shelfSelector, durationMs, isMobile }) => {
      const shelf = document.querySelector(shelfSelector)
      if (!shelf) return { error: `Missing shelf ${shelfSelector}` }
      const pinParent = shelf.closest('.pin-spacer') || shelf
      const baseTop = Math.max(0, Math.round(pinParent.getBoundingClientRect().top + window.scrollY))
      const pinHeight = pinParent.getBoundingClientRect().height
      const maxTravel = Math.max(0, pinHeight - window.innerHeight)

      const books = Array.from(shelf.querySelectorAll('.bookshelf-book'))
      const faces = books.map((b) => b.querySelector('[data-book-face="true"]'))
      const buttons = books.map((b) => b.querySelector('[data-book-cta="true"]'))

      // Verify button is a genuine descendant of the book face (not an overlay/portal)
      const structuralOk = books.every((b, idx) => faces[idx] && buttons[idx] && faces[idx].contains(buttons[idx]))

      // Walk ancestor chain between perspective container and button for flattening rules
      const flatIssues = []
      const stage = shelf.querySelector('.bs-mobile-stage, [style*="perspective"]')
      buttons.forEach((btn, idx) => {
        if (!btn) return
        let node = btn.parentElement
        while (node && node !== stage) {
          const cs = getComputedStyle(node)
          if (node !== faces[idx] && cs.overflow === 'hidden') {
            flatIssues.push(`Book ${idx} ancestor ${node.className} has overflow:hidden`)
          }
          if (cs.filter && cs.filter !== 'none') {
            flatIssues.push(`Book ${idx} ancestor has filter:${cs.filter}`)
          }
          if (cs.mixBlendMode && cs.mixBlendMode !== 'normal') {
            flatIssues.push(`Book ${idx} ancestor has mix-blend-mode:${cs.mixBlendMode}`)
          }
          if (cs.clipPath && cs.clipPath !== 'none') {
            flatIssues.push(`Book ${idx} ancestor has clip-path:${cs.clipPath}`)
          }
          if (parseFloat(cs.opacity || '1') < 0.999) {
            flatIssues.push(`Book ${idx} ancestor has opacity:${cs.opacity}`)
          }
          if (cs.transformStyle !== 'preserve-3d') {
            flatIssues.push(`Book ${idx} ancestor has transform-style:${cs.transformStyle}`)
          }
          node = node.parentElement
        }
      })

      let frames = 0
      let visibleSamples = 0
      let maxOutsidePx = 0
      let outsideDetail = ''
      let maxLagPx = 0
      const prevBtnOffsets = new Array(books.length).fill(null)

      const start = performance.now()
      const nextBtn = shelf.querySelector('button[aria-label="Next book"]')
      const prevBtn = shelf.querySelector('button[aria-label="Previous book"]')
      let lastSwitch = start

      await new Promise((resolve) => {
        const tick = (now) => {
          const elapsed = now - start
          frames += 1

          // Drive slow & quick motion across all books
          if (!isMobile && maxTravel > 100) {
            const t = elapsed / durationMs
            // First 6s: slow sweep 0 -> 0.85 -> 0; Last 4s: fast jumps across books
            const progress =
              t < 0.6
                ? Math.sin((t / 0.6) * Math.PI) * 0.82
                : ((Math.floor((elapsed - 6000) / 450) % 4) / 3) * 0.82
            const targetY = Math.round(baseTop + maxTravel * progress)
            if (window.__omLenis) window.__omLenis.scrollTo(targetY, { immediate: true, force: true })
            window.scrollTo({ top: targetY, behavior: 'instant' })
          } else if (now - lastSwitch > 900) {
            lastSwitch = now
            if (Math.floor(elapsed / 900) % 4 < 2 && nextBtn && !nextBtn.disabled) nextBtn.click()
            else if (prevBtn && !prevBtn.disabled) prevBtn.click()
          }

          for (let i = 0; i < books.length; i++) {
            const btn = buttons[i]
            const face = faces[i]
            if (!btn || !face) continue
            const cs = getComputedStyle(btn)
            if (cs.visibility === 'hidden' || parseFloat(cs.opacity || '0') <= 0.05) {
              prevBtnOffsets[i] = null
              continue
            }
            const br = btn.getBoundingClientRect()
            const fr = face.getBoundingClientRect()
            if (fr.width < 10 || br.width < 10) continue
            visibleSamples += 1

            const outLeft = fr.left - br.left
            const outRight = br.right - fr.right
            const outTop = fr.top - br.top
            const outBottom = br.bottom - fr.bottom
            const worst = Math.max(outLeft, outRight, outTop, outBottom)
            if (worst > maxOutsidePx) {
              maxOutsidePx = worst
              outsideDetail = `book ${i}: L=${outLeft.toFixed(1)} R=${outRight.toFixed(1)} T=${outTop.toFixed(1)} B=${outBottom.toFixed(1)} faceW=${fr.width.toFixed(1)} btnW=${br.width.toFixed(1)}`
            }

            // Track relative center offset vs face center across frames (detects drift/lag)
            const relX = (br.left + br.right) / 2 - (fr.left + fr.right) / 2
            const relY = (br.top + br.bottom) / 2 - (fr.top + fr.bottom) / 2
            if (prevBtnOffsets[i]) {
              const jump = Math.hypot(relX - prevBtnOffsets[i].x, relY - prevBtnOffsets[i].y)
              if (jump > maxLagPx) maxLagPx = jump
            }
            prevBtnOffsets[i] = { x: relX, y: relY }
          }

          if (elapsed < durationMs) {
            requestAnimationFrame(tick)
          } else {
            resolve()
          }
        }
        requestAnimationFrame(tick)
      })

      return {
        structuralOk,
        flatIssues: [...new Set(flatIssues)],
        frames,
        visibleSamples,
        maxOutsidePx: Number(maxOutsidePx.toFixed(2)),
        outsideDetail,
        maxLagPx: Number(maxLagPx.toFixed(2)),
      }
    },
    { shelfSelector, durationMs, isMobile }
  )
}

async function testClicksOnShelf(page, shelfSelector, gridSelector, isMobile) {
  const results = []
  const count = await page.locator(`${shelfSelector} .bookshelf-book`).count()
  const indices = count >= 3 ? [0, Math.floor(count / 2), count - 1] : [0]

  for (const idx of indices) {
    // Allow any previous openAlbum 300ms lock to clear, then return to shelf at target book
    await page.waitForTimeout(350)
    await page.evaluate(({ shelfId, index }) => {
      window.dispatchEvent(new CustomEvent('om-bookshelf-return', { detail: { shelfId, index } }))
    }, { shelfId: shelfSelector.replace('#', ''), index: idx })
    await page.waitForTimeout(450)

    const btn = page.locator(`${shelfSelector} .bookshelf-book`).nth(idx).locator('[data-book-cta="true"]')
    const expectedLabel = (await btn.getAttribute('aria-label'))?.replace(/^(Open album|Watch videos):\s*/i, '').trim()
    let debugState = ''

    // Measure click-to-album-heading update
    const t0 = Date.now()
    if (isMobile) {
      await btn.tap({ timeout: 4000 })
    } else if (idx === Math.floor(count / 2)) {
      // Test keyboard Enter on middle book!
      await btn.focus()
      debugState = await btn.evaluate((el) => {
        const cs = getComputedStyle(el)
        return `focused=${document.activeElement === el} pe=${cs.pointerEvents} vis=${cs.visibility} op=${cs.opacity} idx=${el.dataset.bookIndex} scrollY=${Math.round(window.scrollY)}`
      })
      await page.keyboard.press('Enter')
    } else {
      await btn.click({ timeout: 4000 })
    }

    let openedOk = false
    let elapsed = 0
    while (Date.now() - t0 < 1200) {
      const heading = (await page.locator(`${gridSelector} h3`).textContent())?.trim()
      if (heading === expectedLabel) {
        elapsed = Date.now() - t0
        openedOk = true
        break
      }
      await page.waitForTimeout(25)
    }
    const finalHeading = (await page.locator(`${gridSelector} h3`).textContent())?.trim()
    results.push({
      bookIndex: idx,
      expectedLabel,
      finalHeading,
      method: isMobile ? 'touch' : idx === Math.floor(count / 2) ? 'keyboard-Enter' : 'mouse',
      openedOk,
      openMs: elapsed,
      ...(openedOk ? {} : { debugState }),
    })
  }

  // Test mid-motion click: start moving to book 1 and click as soon as abs(d) < 0.35
  await page.waitForTimeout(350)
  await page.evaluate(({ shelfId }) => {
    window.dispatchEvent(new CustomEvent('om-bookshelf-return', { detail: { shelfId, index: 0 } }))
  }, { shelfId: shelfSelector.replace('#', '') })
  await page.waitForTimeout(450)
  await page.locator(`${shelfSelector} button[aria-label="Next book"]`).click()
  await page.waitForTimeout(160) // mid-transition
  const movingBtn = page.locator(`${shelfSelector} [data-book-cta="true"][data-book-index="1"]`)
  const movingExpected = (await movingBtn.getAttribute('aria-label'))?.replace(/^(Open album|Watch videos):\s*/i, '').trim()
  const tMove = Date.now()
  let movingOk = false
  let movingMs = 0
  try {
    if (isMobile) await movingBtn.tap({ timeout: 3000 })
    else await movingBtn.click({ timeout: 3000 })
    while (Date.now() - tMove < 1200) {
      const h = (await page.locator(`${gridSelector} h3`).textContent())?.trim()
      if (h === movingExpected) {
        movingMs = Date.now() - tMove
        movingOk = true
        break
      }
      await page.waitForTimeout(25)
    }
  } catch (err) {
    movingOk = false
    results.push({ bookIndex: '1 (mid-motion)', error: String(err.message).split('\n')[0] })
  }
  if (!results.some((r) => r.bookIndex === '1 (mid-motion)')) {
    results.push({
      bookIndex: '1 (mid-motion)',
      expectedLabel: movingExpected,
      method: isMobile ? 'touch-moving' : 'mouse-moving',
      openedOk: movingOk,
      openMs: movingMs,
    })
  }

  return results
}

async function waitForServer(url, timeoutMs = 15000) {
  const start = Date.now()
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url)
      if (res.ok) return
    } catch {
      // retry until preview server listens
    }
    await new Promise((r) => setTimeout(r, 200))
  }
  throw new Error(`Preview server did not respond at ${url} within ${timeoutMs}ms`)
}

const srv = spawn(
  'node',
  ['./node_modules/vite/bin/vite.js', 'preview', '--host', '127.0.0.1', '--port', '4176', '--strictPort'],
  { stdio: 'ignore' }
)

const report = []
let browser = null

try {
  await waitForServer('http://127.0.0.1:4176/gallery')
  browser = await chromium.launch()

  for (const vp of VIEWPORTS) {
    const context = await browser.newContext({
      viewport: { width: vp.width, height: vp.height },
      isMobile: vp.isMobile,
      hasTouch: vp.hasTouch,
    })
    const page = await context.newPage()
    const consoleErrors = []
    const pageErrors = []
    page.on('console', (m) => {
      if (m.type() === 'error') consoleErrors.push(m.text())
    })
    page.on('pageerror', (e) => pageErrors.push(String(e)))
    await setupStubs(page)

    await page.goto('http://127.0.0.1:4176/gallery', { waitUntil: 'domcontentloaded' })
    await waitReady(page)

    // Capture keyframe visual screenshots at 1280px for inspection
    if (vp.name === '1280px') {
      await page.locator('#photo-bookshelf').evaluate((el) => {
        const p = el.closest('.pin-spacer') || el
        const t = Math.max(0, Math.round(p.getBoundingClientRect().top + window.scrollY))
        if (window.__omLenis) window.__omLenis.scrollTo(t, { immediate: true, force: true })
        window.scrollTo({ top: t, behavior: 'instant' })
      })
      await page.waitForTimeout(350)
      await page.screenshot({ path: path.join(OUT_DIR, 'photo-settled.png') })

      // Scroll slightly to capture mid-turn state (d ≈ 0.25)
      await page.locator('#photo-bookshelf').evaluate((el) => {
        const p = el.closest('.pin-spacer') || el
        const base = Math.max(0, Math.round(p.getBoundingClientRect().top + window.scrollY))
        const travel = p.getBoundingClientRect().height - window.innerHeight
        const t = Math.round(base + travel * 0.055)
        if (window.__omLenis) window.__omLenis.scrollTo(t, { immediate: true, force: true })
        window.scrollTo({ top: t, behavior: 'instant' })
      })
      await page.waitForTimeout(550)
      await page.screenshot({ path: path.join(OUT_DIR, 'photo-midturn.png') })
    }

    // 1. Photo Department geometry check (10s at 60Hz)
    const photoGeo = await runGeometrySample(page, '#photo-bookshelf', 10000, vp.isMobile)
    // 2. Photo Department clicks (first, middle, last, mid-motion)
    await page.waitForTimeout(450)
    let photoClicks = []
    let videoClicks = []
    try {
      photoClicks = await testClicksOnShelf(page, '#photo-bookshelf', '#photo-album-section', vp.isMobile)
    } catch (err) {
      photoClicks = [{ error: String(err.message).split('\n')[0] }]
    }

    // Switch to Video Department
    await page.locator('button:has-text("Video Department")').click()
    await page.waitForTimeout(500)

    if (vp.name === '1280px') {
      await page.locator('#video-bookshelf').evaluate((el) => {
        const p = el.closest('.pin-spacer') || el
        const t = Math.max(0, Math.round(p.getBoundingClientRect().top + window.scrollY))
        if (window.__omLenis) window.__omLenis.scrollTo(t, { immediate: true, force: true })
        window.scrollTo({ top: t, behavior: 'instant' })
      })
      await page.waitForTimeout(350)
      await page.screenshot({ path: path.join(OUT_DIR, 'video-settled.png') })

      await page.locator('#video-bookshelf').evaluate((el) => {
        const p = el.closest('.pin-spacer') || el
        const base = Math.max(0, Math.round(p.getBoundingClientRect().top + window.scrollY))
        const travel = p.getBoundingClientRect().height - window.innerHeight
        const t = Math.round(base + travel * 0.05)
        if (window.__omLenis) window.__omLenis.scrollTo(t, { immediate: true, force: true })
        window.scrollTo({ top: t, behavior: 'instant' })
      })
      await page.waitForTimeout(550)
      await page.screenshot({ path: path.join(OUT_DIR, 'video-midturn.png') })
    }

    // 3. Video Department geometry check (10s at 60Hz)
    const videoGeo = await runGeometrySample(page, '#video-bookshelf', 10000, vp.isMobile)
    // 4. Video Department clicks
    await page.waitForTimeout(450)
    try {
      videoClicks = await testClicksOnShelf(page, '#video-bookshelf', '#video-grid-section', vp.isMobile)
    } catch (err) {
      videoClicks = [{ error: String(err.message).split('\n')[0] }]
    }

    report.push({
      viewport: vp.name,
      photoGeo,
      photoClicks,
      videoGeo,
      videoClicks,
      consoleErrors,
      pageErrors,
    })

    await context.close()
  }
} finally {
  if (browser) await browser.close()
  srv.kill()
}

fs.writeFileSync(path.join(OUT_DIR, 'report.json'), JSON.stringify(report, null, 2))
console.log(JSON.stringify(report, null, 2))
