// tests/buttons.spec.js — Comprehensive interactive element & button audit suite
// Run: npm run test:buttons
import { test, expect } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'

const RESULTS_DIR = path.resolve(process.cwd(), 'test-results')

const TINY_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="1000"><rect width="800" height="1000" fill="#242424"/></svg>'

// Stub slow/offline external assets so headless tests focus strictly on interactive controls
// and catch genuine app console errors & failed same-origin requests.
async function stubExternalAssets(page) {
  await page.route('**/*', async (route) => {
    const url = route.request().url()
    if (
      url.startsWith('http://127.0.0.1') ||
      url.startsWith('http://localhost') ||
      url.startsWith('data:') ||
      url.startsWith('blob:') ||
      url.includes('.supabase.co')
    ) {
      return route.continue()
    }
    if (url.includes('images.unsplash.com')) {
      return route.fulfill({ status: 200, contentType: 'image/svg+xml', body: TINY_SVG })
    }
    if (url.includes('fonts.googleapis.com') || url.includes('fonts.gstatic.com')) {
      return route.fulfill({ status: 200, contentType: 'text/css', body: '' })
    }
    if (url.includes('google.com/maps') || url.includes('youtube-nocookie.com') || url.includes('youtube.com')) {
      return route.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><html><body>stub</body></html>' })
    }
    return route.abort()
  })
}

// ── Shared helpers ──────────────────────────────────────────────────────────

function createCollector(page, projectName) {
  const results = []
  const consoleErrors = []
  const pageErrors = []
  const failedRequests = []

  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      const text = msg.text()
      if (!text.includes('fonts.googleapis') && !text.includes('unsplash')) {
        consoleErrors.push(text)
      }
    }
  })

  page.on('pageerror', (err) => {
    pageErrors.push(String(err))
  })

  page.on('requestfailed', (req) => {
    const url = req.url()
    if (url.startsWith('http://127.0.0.1') || url.startsWith('http://localhost')) {
      failedRequests.push(`${req.method()} ${url} (${req.failure()?.errorText || 'failed'})`)
    }
  })

  const record = (entry) => {
    results.push({
      project: projectName,
      ...entry,
    })
  }

  const flush = (label) => {
    fs.mkdirSync(RESULTS_DIR, { recursive: true })
    const safeProject = projectName.replace(/[^a-z0-9_-]/gi, '_')
    const outPath = path.join(RESULTS_DIR, `audit-${safeProject}-${label}.json`)
    fs.writeFileSync(
      outPath,
      JSON.stringify({ results, consoleErrors, pageErrors, failedRequests }, null, 2)
    )
  }

  return { results, consoleErrors, pageErrors, failedRequests, record, flush }
}

async function waitForAppReady(page) {
  await page.waitForLoadState('domcontentloaded')
  await page.waitForFunction(() => {
    const boot = document.getElementById('om-boot-failsafe')
    const loader = document.querySelector('[role="status"][aria-label="Loading OM DIGITAL"]')
    const bootHidden = !boot || getComputedStyle(boot).pointerEvents === 'none' || getComputedStyle(boot).visibility === 'hidden'
    const loaderHidden = !loader || getComputedStyle(loader).pointerEvents === 'none'
    return bootHidden && loaderHidden
  }, { timeout: 6000 })
  await page.waitForTimeout(250)
}

async function hitTestAndCheck(locator) {
  return locator.evaluate((el) => {
    const rect = el.getBoundingClientRect()
    const style = getComputedStyle(el)
    const cx = rect.left + rect.width / 2
    const cy = rect.top + rect.height / 2
    const visible =
      rect.width > 0 &&
      rect.height > 0 &&
      style.visibility !== 'hidden' &&
      style.display !== 'none' &&
      parseFloat(style.opacity || '1') > 0
    const disabled =
      Boolean(el.disabled) ||
      el.getAttribute('aria-disabled') === 'true'
    const pointerEventsNone = style.pointerEvents === 'none'
    const inViewport =
      cx >= 0 && cy >= 0 && cx <= window.innerWidth && cy <= window.innerHeight
    const topEl = inViewport ? document.elementFromPoint(cx, cy) : null
    const hitOk = Boolean(topEl && (topEl === el || el.contains(topEl)))
    const coveredBy =
      !hitOk && topEl
        ? `${topEl.tagName.toLowerCase()}${topEl.id ? '#' + topEl.id : ''}${topEl.className && typeof topEl.className === 'string'
          ? '.' + topEl.className.trim().split(/\s+/).slice(0, 3).join('.')
          : ''
        }`
        : null
    return {
      visible,
      disabled,
      pointerEventsNone,
      inViewport,
      hitOk,
      coveredBy,
      width: Math.round(rect.width),
      height: Math.round(rect.height),
      tag: el.tagName.toLowerCase(),
      type: el.getAttribute('type') || '',
      href: el.getAttribute('href') || '',
      target: el.getAttribute('target') || '',
      rel: el.getAttribute('rel') || '',
      ariaLabel: el.getAttribute('aria-label') || '',
      touchTargetOk: rect.width >= 44 && rect.height >= 44,
    }
  })
}

async function scrollToSectionTop(locator) {
  try {
    await locator.evaluate((el) => {
      const pinParent = el.closest('.pin-spacer') || el
      const rect = pinParent.getBoundingClientRect()
      const target = Math.max(0, Math.round(rect.top + window.scrollY))
      if (window.__omLenis) {
        window.__omLenis.scrollTo(target, { immediate: true, force: true })
      }
      window.scrollTo({ top: target, behavior: 'instant' })
    })
  } catch {
    await locator.scrollIntoViewIfNeeded({ timeout: 2000 }).catch(() => { })
  }
  await locator.page().waitForTimeout(180)
}

async function scrollIntoCenter(locator) {
  try {
    await locator.evaluate((el) => {
      const rect = el.getBoundingClientRect()
      const target = Math.max(0, rect.top + window.scrollY - window.innerHeight / 2 + rect.height / 2)
      if (window.__omLenis) {
        window.__omLenis.scrollTo(target, { immediate: true, force: true })
      }
      window.scrollTo({ top: target, behavior: 'instant' })
    })
  } catch {
    await locator.scrollIntoViewIfNeeded({ timeout: 2000 }).catch(() => { })
  }
  await locator.page().waitForTimeout(140)
}

async function auditControl(page, collector, info, locator, options = {}) {
  const {
    isMobile = false,
    doClick = true,
    doKeyboard = false,
    scroll = true,
    verify = null,
    doubleClick = false,
  } = options

  let status = 'PASS'
  let kbStatus = 'SKIP'
  const notes = []

  try {
    await locator.waitFor({ state: 'attached', timeout: 2500 })
    if (scroll) {
      await scrollIntoCenter(locator)
    }
    const probe = await hitTestAndCheck(locator)

    if (!probe.visible) {
      status = 'FAIL'
      notes.push('Not visible')
    }
    if (probe.disabled && !options.allowDisabled) {
      status = 'FAIL'
      notes.push('Disabled')
    }
    if (probe.pointerEventsNone) {
      status = 'FAIL'
      notes.push('pointer-events: none')
    }
    if (!probe.hitOk && !options.allowDisabled) {
      status = 'FAIL'
      notes.push(`Covered by ${probe.coveredBy || 'outside viewport'}`)
    }
    if (isMobile && !probe.touchTargetOk && !options.ignoreTouchSize) {
      notes.push(`Touch target ${probe.width}x${probe.height} (<44px)`)
    }

    if (doKeyboard && probe.visible && !probe.disabled) {
      try {
        await locator.focus({ timeout: 2000 })
        const isFocused = await locator.evaluate((el) => document.activeElement === el)
        if (!isFocused) {
          kbStatus = 'FAIL'
          notes.push('Could not focus')
        } else {
          const outline = await locator.evaluate((el) => {
            const s = getComputedStyle(el)
            return { outlineStyle: s.outlineStyle, outlineWidth: s.outlineWidth, boxShadow: s.boxShadow }
          })
          const hasFocusRing =
            (outline.outlineStyle !== 'none' && parseFloat(outline.outlineWidth) > 0) ||
            (outline.boxShadow && outline.boxShadow !== 'none')
          if (options.pressKey) {
            await page.keyboard.press(options.pressKey)
            await page.waitForTimeout(120)
          }
          kbStatus = hasFocusRing ? 'PASS' : 'WARN (no visible focus ring)'
        }
      } catch (e) {
        kbStatus = `FAIL (${String(e.message || e).split('\n')[0]})`
      }
    }

    if (doClick && probe.visible && !probe.disabled && !probe.pointerEventsNone && probe.hitOk) {
      if (doubleClick) {
        await locator.dblclick({ timeout: 3000 })
      } else if (isMobile) {
        await locator.tap({ timeout: 3000 })
      } else {
        await locator.click({ timeout: 3000 })
      }
      await page.waitForTimeout(options.waitAfterMs ?? 160)
    }

    if (verify) {
      const ok = await verify(probe)
      if (ok === false) {
        status = 'FAIL'
        notes.push('Verification failed')
      } else if (typeof ok === 'string') {
        status = 'FAIL'
        notes.push(ok)
      }
    }
  } catch (err) {
    status = 'FAIL'
    notes.push(String(err.message || err).split('\n')[0])
  }

  collector.record({
    page: info.page,
    section: info.section,
    label: info.label,
    status,
    kbStatus,
    notes: notes.join('; '),
  })

  return status === 'PASS'
}

async function mockAdminSupabase(page) {
  const fakeUser = {
    id: '00000000-0000-0000-0000-000000000001',
    aud: 'authenticated',
    role: 'authenticated',
    email: 'audit-admin@omdigital.test',
    app_metadata: { provider: 'email', providers: ['email'] },
    user_metadata: {},
    created_at: new Date().toISOString(),
  }
  const fakeSession = {
    access_token: 'fake-access-token',
    token_type: 'bearer',
    expires_in: 3600,
    expires_at: Math.floor(Date.now() / 1000) + 3600,
    refresh_token: 'fake-refresh-token',
    user: fakeUser,
  }

  await page.route('**/*.supabase.co/**', async (route) => {
    const url = route.request().url()
    if (url.includes('/auth/v1/token')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(fakeSession),
      })
    }
    if (url.includes('/auth/v1/user')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(fakeUser),
      })
    }
    if (url.includes('/auth/v1/logout')) {
      return route.fulfill({ status: 204, body: '' })
    }
    if (url.includes('/rest/v1/rpc/is_admin')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(true),
      })
    }
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify([]),
    })
  })
}

function validateWhatsAppHref(href) {
  if (!href.startsWith('https://wa.me/')) return `Invalid WhatsApp prefix: ${href}`
  const match = href.match(/^https:\/\/wa\.me\/([^?]+)(?:\?(.*))?$/)
  if (!match) return `Malformed WhatsApp URL: ${href}`
  const number = match[1]
  if (!/^\d{10,15}$/.test(number)) return `Invalid WhatsApp number: ${number}`
  const qs = match[2] || ''
  if (qs.includes('text=')) {
    const rawText = qs.split('text=')[1].split('&')[0]
    if (/\s/.test(rawText)) return `WhatsApp text not URL-encoded`
  }
  return true
}

function validateTelHref(href) {
  if (!href.startsWith('tel:')) return `Missing tel: prefix`
  if (/\s/.test(href.slice(4))) return `tel: contains whitespace: ${href}`
  return true
}

// ── TESTS ───────────────────────────────────────────────────────────────────

test('Audit Home page interactive elements', async ({ page }, testInfo) => {
  const isMobile = testInfo.project.name.includes('mobile')
  const collector = createCollector(page, testInfo.project.name)
  await stubExternalAssets(page)

  try {
    await page.addInitScript(() => {
      window.__openedUrls = []
      window.open = (url, target, features) => {
        window.__openedUrls.push({ url, target, features })
        return null
      }
    })

    await page.goto('/', { waitUntil: 'domcontentloaded' })
    await waitForAppReady(page)

    // ── NAVBAR ──
    await auditControl(
      page, collector,
      { page: 'Home', section: 'Navbar', label: 'Logo' },
      page.locator('header nav a').first(),
      { isMobile, doClick: false, scroll: false, doKeyboard: true, verify: (p) => p.href === '/' }
    )

    if (isMobile) {
      const menuBtn = page.locator('header button[aria-label="Toggle menu"]')
      await auditControl(
        page, collector,
        { page: 'Home', section: 'Navbar', label: 'Mobile Menu Open' },
        menuBtn,
        {
          isMobile, scroll: false, doKeyboard: true,
          verify: async () => await page.locator('header ul a:has-text("Gallery")').last().isVisible(),
        }
      )
      await auditControl(
        page, collector,
        { page: 'Home', section: 'Navbar', label: 'Mobile Menu - Home Link' },
        page.locator('header ul a:has-text("Home")').last(),
        { isMobile, doClick: false, scroll: false, verify: (p) => p.href === '/' }
      )
      await auditControl(
        page, collector,
        { page: 'Home', section: 'Navbar', label: 'Mobile Menu - Gallery Link' },
        page.locator('header ul a:has-text("Gallery")').last(),
        { isMobile, doClick: false, scroll: false, verify: (p) => p.href === '/gallery' }
      )
      await auditControl(
        page, collector,
        { page: 'Home', section: 'Navbar', label: 'Mobile Menu - Book Now' },
        page.locator('header ul a:has-text("Book Now")').last(),
        {
          isMobile, doClick: false, scroll: false,
          verify: (p) => {
            if (p.target !== '_blank' || !p.rel.includes('noopener') || !p.rel.includes('noreferrer')) {
              return 'Missing target=_blank or rel=noopener noreferrer'
            }
            return validateWhatsAppHref(p.href)
          },
        }
      )
      await auditControl(
        page, collector,
        { page: 'Home', section: 'Navbar', label: 'Mobile Menu Close' },
        menuBtn,
        {
          isMobile, scroll: false, waitAfterMs: 300,
          verify: async () => !(await page.locator('header ul a:has-text("Gallery")').last().isVisible().catch(() => false)),
        }
      )
    } else {
      await auditControl(
        page, collector,
        { page: 'Home', section: 'Navbar', label: 'Home link' },
        page.locator('header nav ul a:has-text("Home")'),
        { isMobile, doClick: false, scroll: false, doKeyboard: true, verify: (p) => p.href === '/' }
      )
      await auditControl(
        page, collector,
        { page: 'Home', section: 'Navbar', label: 'Gallery link' },
        page.locator('header nav ul a:has-text("Gallery")'),
        { isMobile, doClick: false, scroll: false, doKeyboard: true, verify: (p) => p.href === '/gallery' }
      )
      await auditControl(
        page, collector,
        { page: 'Home', section: 'Navbar', label: 'Book Now' },
        page.locator('header nav > a:has-text("Book Now")'),
        {
          isMobile, doClick: false, scroll: false, doKeyboard: true,
          verify: (p) => {
            if (p.target !== '_blank' || !p.rel.includes('noopener') || !p.rel.includes('noreferrer')) {
              return 'Missing target=_blank or rel=noopener noreferrer'
            }
            return validateWhatsAppHref(p.href)
          },
        }
      )
    }

    // ── FLOATING WHATSAPP ──
    await auditControl(
      page, collector,
      { page: 'Home', section: 'Floating', label: 'WhatsApp Button' },
      page.locator('a[aria-label="Chat on WhatsApp"]'),
      {
        isMobile, doClick: false, scroll: false, doKeyboard: true,
        verify: (p) => {
          if (p.target !== '_blank' || !p.rel.includes('noopener') || !p.rel.includes('noreferrer')) {
            return 'Missing target=_blank or rel=noopener noreferrer'
          }
          return validateWhatsAppHref(p.href)
        },
      }
    )

    // ── HERO BUTTONS ──
    await auditControl(
      page, collector,
      { page: 'Home', section: 'Hero', label: 'View Gallery' },
      page.locator('section a:has-text("View Gallery")').first(),
      { isMobile, doClick: false, scroll: false, doKeyboard: true, verify: (p) => p.href === '/gallery' }
    )
    await auditControl(
      page, collector,
      { page: 'Home', section: 'Hero', label: 'Explore Services' },
      page.locator('section a:has-text("Explore Services")').first(),
      {
        isMobile, scroll: false, doKeyboard: true, waitAfterMs: 350,
        verify: async (p) => {
          if (p.href !== '#services') return `Unexpected href ${p.href}`
          if ((await page.locator('#services').count()) === 0) return '#services target missing'
          const loaderVisible = await page.locator('[role="status"][aria-label="Loading OM DIGITAL"]').isVisible().catch(() => false)
          if (loaderVisible) return 'Loading screen re-triggered on hash link!'
          return true
        },
      }
    )

    // ── COVERFLOW CAROUSEL ──
    const coverflow = page.locator('section[aria-label="Featured Masterpieces Coverflow"]')
    await scrollToSectionTop(coverflow)
    await page.waitForTimeout(300)

    await auditControl(
      page, collector,
      { page: 'Home', section: 'Featured Masterpieces', label: 'Next masterpiece arrow' },
      coverflow.locator('button[aria-label="Next masterpiece"]'),
      {
        isMobile, doKeyboard: true, waitAfterMs: 650,
        verify: async () => {
          const text = await coverflow.locator('span.tabular-nums').textContent()
          return text?.includes('02 / 05') || `Expected 02 / 05, got ${text}`
        },
      }
    )
    await auditControl(
      page, collector,
      { page: 'Home', section: 'Featured Masterpieces', label: 'Previous masterpiece arrow' },
      coverflow.locator('button[aria-label="Previous masterpiece"]'),
      {
        isMobile, doKeyboard: true, waitAfterMs: 650,
        verify: async () => {
          const text = await coverflow.locator('span.tabular-nums').textContent()
          return text?.includes('01 / 05') || `Expected 01 / 05, got ${text}`
        },
      }
    )

    // Side card click
    await auditControl(
      page, collector,
      { page: 'Home', section: 'Featured Masterpieces', label: 'Side card click' },
      coverflow.locator('[role="button"]').nth(1),
      {
        isMobile, scroll: false, waitAfterMs: 650,
        verify: async () => {
          const text = await coverflow.locator('span.tabular-nums').textContent()
          return text?.includes('02 / 05') || `Expected 02 / 05 after side card click, got ${text}`
        },
      }
    )

    // Dot click
    await auditControl(
      page, collector,
      { page: 'Home', section: 'Featured Masterpieces', label: 'Carousel dot #3' },
      coverflow.locator('button[aria-label^="Show "]').nth(2),
      {
        isMobile, doKeyboard: true, waitAfterMs: 650,
        verify: async () => {
          const text = await coverflow.locator('span.tabular-nums').textContent()
          return text?.includes('03 / 05') || `Expected 03 / 05 after dot click, got ${text}`
        },
      }
    )

    // Keyboard ArrowRight
    await page.keyboard.press('ArrowRight')
    await page.waitForTimeout(650)
    const afterArrowRight = await coverflow.locator('span.tabular-nums').textContent()
    collector.record({
      project: testInfo.project.name,
      page: 'Home',
      section: 'Featured Masterpieces',
      label: 'Keyboard ArrowRight',
      status: afterArrowRight?.includes('04 / 05') ? 'PASS' : 'FAIL',
      kbStatus: afterArrowRight?.includes('04 / 05') ? 'PASS' : 'FAIL',
      notes: afterArrowRight?.includes('04 / 05') ? '' : `Expected 04 / 05, got ${afterArrowRight}`,
    })

    // View all 50+ works link
    await auditControl(
      page, collector,
      { page: 'Home', section: 'Featured Masterpieces', label: 'View all 50+ works link' },
      coverflow.locator('a:has-text("View all 50+ works")'),
      { isMobile, doClick: false, doKeyboard: true, verify: (p) => p.href === '/gallery' }
    )

    // ── CINEMATIC SERVICES ──
    const services = page.locator('#services')
    await scrollToSectionTop(services)
    await page.waitForTimeout(300)

    if (isMobile) {
      await auditControl(
        page, collector,
        { page: 'Home', section: 'Services', label: 'Mobile dot - Song Shoot' },
        services.locator('button[aria-label="Go to Song Shoot"]'),
        { isMobile, scroll: false, waitAfterMs: 400 }
      )
    } else {
      await auditControl(
        page, collector,
        { page: 'Home', section: 'Services', label: 'Index button - Song Shoot' },
        services.locator('nav[aria-label="Services scene index"] button:has-text("Song Shoot")'),
        { isMobile, scroll: false, doKeyboard: true, waitAfterMs: 500 }
      )
    }

    await auditControl(
      page, collector,
      { page: 'Home', section: 'Services', label: 'Explore active service link' },
      services.locator('[aria-hidden="false"] a:has-text("Explore ")').first(),
      {
        isMobile, doClick: false, scroll: false, doKeyboard: true,
        verify: (p) => p.href.startsWith('/gallery?category='),
      }
    )

    // ── CONTACT INFO & ENQUIRY FORM ──
    const contact = page.locator('#contact')
    await scrollIntoCenter(contact)

    await auditControl(
      page, collector,
      { page: 'Home', section: 'Contact Info', label: 'Call phone link (tel:)' },
      contact.locator('a[href^="tel:"]'),
      { isMobile, doClick: false, doKeyboard: true, verify: (p) => validateTelHref(p.href) }
    )
    await auditControl(
      page, collector,
      { page: 'Home', section: 'Contact Info', label: 'WhatsApp direct chat' },
      contact.locator('a[href^="https://wa.me/"]'),
      {
        isMobile, doClick: false, doKeyboard: true,
        verify: (p) => {
          if (p.target !== '_blank' || !p.rel.includes('noopener') || !p.rel.includes('noreferrer')) {
            return 'Missing target=_blank or rel=noopener noreferrer'
          }
          return validateWhatsAppHref(p.href)
        },
      }
    )
    await auditControl(
      page, collector,
      { page: 'Home', section: 'Contact Info', label: 'Email link (mailto:)' },
      contact.locator('a[href^="mailto:"]'),
      { isMobile, doClick: false, doKeyboard: true, verify: (p) => /^mailto:[^@\s]+@[^@\s]+\.[^@\s]+$/.test(p.href) }
    )

    // Enquiry Form fields & submission
    const nameInput = contact.locator('input[name="name"]')
    const phoneInput = contact.locator('input[name="phone"]')
    const typeSelect = contact.locator('select[name="eventType"]')
    const dateInput = contact.locator('input[name="eventDate"]')
    const msgTextarea = contact.locator('textarea[name="message"]')
    const submitBtn = contact.locator('button[type="submit"]:has-text("Submit & Chat on WhatsApp")')

    await nameInput.fill('Audit User')
    await phoneInput.fill('+91 98765 43210')
    await typeSelect.selectOption('Engagement')
    await dateInput.fill('2027-02-14')
    await msgTextarea.fill('Testing enquiry form submission')

    await auditControl(page, collector, { page: 'Home', section: 'Enquiry Form', label: 'Name input' }, nameInput, { isMobile, doClick: false, doKeyboard: true })
    await auditControl(page, collector, { page: 'Home', section: 'Enquiry Form', label: 'Phone input' }, phoneInput, { isMobile, doClick: false, doKeyboard: true })
    await auditControl(page, collector, { page: 'Home', section: 'Enquiry Form', label: 'Event Type select' }, typeSelect, { isMobile, doClick: false, doKeyboard: true })
    await auditControl(page, collector, { page: 'Home', section: 'Enquiry Form', label: 'Event Date picker' }, dateInput, { isMobile, doClick: false, doKeyboard: true })
    await auditControl(page, collector, { page: 'Home', section: 'Enquiry Form', label: 'Message textarea' }, msgTextarea, { isMobile, doClick: false, doKeyboard: true })

    await auditControl(
      page, collector,
      { page: 'Home', section: 'Enquiry Form', label: 'Submit & Chat on WhatsApp' },
      submitBtn,
      {
        isMobile, doKeyboard: true, waitAfterMs: 300,
        verify: async () => {
          const opened = await page.evaluate(() => window.__openedUrls || [])
          if (opened.length === 0) return 'WhatsApp URL was not opened'
          const waCheck = validateWhatsAppHref(opened[0].url)
          if (waCheck !== true) return waCheck
          if (!String(opened[0].features || '').includes('noopener')) return 'window.open missing noopener,noreferrer'
          return await contact.locator('text=Thank You!').isVisible()
        },
      }
    )

    await auditControl(
      page, collector,
      { page: 'Home', section: 'Enquiry Form', label: 'Send Another Enquiry' },
      contact.locator('button:has-text("Send Another Enquiry")'),
      {
        isMobile, doKeyboard: true, waitAfterMs: 200,
        verify: async () => await submitBtn.isVisible(),
      }
    )

    // ── FOOTER ──
    const footer = page.locator('footer')
    await scrollIntoCenter(footer)

    await auditControl(
      page, collector,
      { page: 'Home', section: 'Footer', label: 'Footer Logo' },
      footer.locator('a[href="/"]').first(),
      { isMobile, doClick: false, doKeyboard: true, verify: (p) => p.href === '/' }
    )

    const socialLinks = footer.locator('a[target="_blank"]')
    const socialCount = await socialLinks.count()
    for (let i = 0; i < socialCount; i++) {
      const label = ['Instagram', 'Facebook', 'YouTube'][i] || `Social #${i + 1}`
      await auditControl(
        page, collector,
        { page: 'Home', section: 'Footer', label: `${label} icon` },
        socialLinks.nth(i),
        {
          isMobile, doClick: false, doKeyboard: true,
          verify: (p) => {
            if (!p.ariaLabel) return 'Missing aria-label on icon-only link'
            if (!p.rel.includes('noopener') || !p.rel.includes('noreferrer')) return 'Missing rel=noopener noreferrer'
            return true
          },
        }
      )
    }

    await auditControl(
      page, collector,
      { page: 'Home', section: 'Footer', label: 'Quick Link - Home' },
      footer.locator('ul a:has-text("Home")'),
      { isMobile, doClick: false, doKeyboard: true, verify: (p) => p.href === '/' }
    )
    await auditControl(
      page, collector,
      { page: 'Home', section: 'Footer', label: 'Quick Link - Gallery' },
      footer.locator('ul a:has-text("Photo & Video Gallery")'),
      { isMobile, doClick: false, doKeyboard: true, verify: (p) => p.href === '/gallery' }
    )
    await auditControl(
      page, collector,
      { page: 'Home', section: 'Footer', label: 'Footer tel: link' },
      footer.locator('a[href^="tel:"]'),
      { isMobile, doClick: false, doKeyboard: true, verify: (p) => validateTelHref(p.href) }
    )
    await auditControl(
      page, collector,
      { page: 'Home', section: 'Footer', label: 'Footer mailto: link' },
      footer.locator('a[href^="mailto:"]'),
      { isMobile, doClick: false, doKeyboard: true, verify: (p) => p.href.startsWith('mailto:') }
    )

    expect(collector.pageErrors, 'Uncaught page errors on Home').toEqual([])
    expect(collector.results.filter((r) => r.status === 'FAIL'), 'Failed Home button checks').toEqual([])
  } finally {
    collector.flush('home')
  }
})

test('Audit Gallery Photo & Video Departments', async ({ page }, testInfo) => {
  const isMobile = testInfo.project.name.includes('mobile')
  const collector = createCollector(page, testInfo.project.name)
  await stubExternalAssets(page)

  try {
    await page.addInitScript(() => {
      const photos = Array.from({ length: 28 }, (_, i) => ({
        id: 1000 + i,
        category: 'Wedding',
        url: 'https://images.unsplash.com/photo-1519741497674-611481863552?w=800',
        alt: `Wedding Photo ${i + 1}`,
      }))
      window.localStorage.setItem('om_digital_photos_v1', JSON.stringify(photos))

      const videos = Array.from({ length: 28 }, (_, i) => ({
        id: 2000 + i,
        category: i === 0 ? 'Wedding Demo' : 'Wedding Reel',
        title: i === 0 ? 'Wedding Demo Film 1' : `Wedding Reel ${i}`,
        thumb: 'https://images.unsplash.com/photo-1519741497674-611481863552?w=600',
        youtubeId: 'dQw4w9WgXcQ',
        isReel: i !== 0,
      }))
      window.localStorage.setItem('om_digital_videos_v1', JSON.stringify(videos))
    })

    await page.goto('/gallery', { waitUntil: 'domcontentloaded' })
    await waitForAppReady(page)

    const photoTabBtn = page.locator('button:has-text("Photo Department")')
    const videoTabBtn = page.locator('button:has-text("Video Department")')

    await auditControl(
      page, collector,
      { page: 'Gallery', section: 'Tabs', label: 'Photo Department tab' },
      photoTabBtn,
      { isMobile, doClick: false, scroll: false, doKeyboard: true }
    )

    // ── PHOTO BOOKSHELF ──
    const photoShelf = page.locator('#photo-bookshelf')
    await scrollToSectionTop(photoShelf)
    await page.waitForTimeout(250)

    await auditControl(
      page, collector,
      { page: 'Gallery - Photo', section: 'Bookshelf', label: 'Next book arrow' },
      photoShelf.locator('button[aria-label="Next book"]'),
      {
        isMobile, doKeyboard: true, waitAfterMs: 650,
        verify: async () => (await photoShelf.locator('span.tabular-nums').last().textContent())?.includes('02 /'),
      }
    )
    await auditControl(
      page, collector,
      { page: 'Gallery - Photo', section: 'Bookshelf', label: 'Previous book arrow' },
      photoShelf.locator('button[aria-label="Previous book"]'),
      {
        isMobile, doKeyboard: true, waitAfterMs: 650,
        verify: async () => (await photoShelf.locator('span.tabular-nums').last().textContent())?.includes('01 /'),
      }
    )
    await auditControl(
      page, collector,
      { page: 'Gallery - Photo', section: 'Bookshelf', label: 'Shelf dot #1' },
      photoShelf.locator('button[aria-label^="Select "]').first(),
      { isMobile, doKeyboard: true, waitAfterMs: 350 }
    )

    // Click Open Album mid-snap (select next book, wait 60ms, click Open Album)
    await photoShelf.locator('button[aria-label="Next book"]').click()
    await page.waitForTimeout(350)
    await auditControl(
      page, collector,
      { page: 'Gallery - Photo', section: 'Bookshelf', label: 'Open Album (mid-snap)' },
      photoShelf.locator('button[data-book-cta="true"][data-active="true"]').first(),
      {
        isMobile, scroll: false, waitAfterMs: 450,
        verify: async () => {
          const heading = await page.locator('#photo-album-section h3').textContent()
          return heading && heading !== 'All Photos' ? true : `Album did not switch mid-snap (heading: ${heading})`
        },
      }
    )

    await auditControl(
      page, collector,
      { page: 'Gallery - Photo', section: 'Album', label: 'Back to shelf' },
      page.locator('#photo-album-section button:has-text("Back to shelf")'),
      { isMobile, doKeyboard: true, waitAfterMs: 450 }
    )

    await photoShelf.locator('button[aria-label="Previous book"]').click()
    await page.waitForTimeout(750)

    // Settled Open Album + double-click resilience
    await auditControl(
      page, collector,
      { page: 'Gallery - Photo', section: 'Bookshelf', label: 'Open Album (settled)' },
      photoShelf.locator('button[data-book-cta="true"][data-active="true"]').first(),
      {
        isMobile, scroll: false, waitAfterMs: 450,
        verify: async () => (await page.locator('#photo-album-section h3').textContent()) === 'Wedding',
      }
    )

    await auditControl(
      page, collector,
      { page: 'Gallery - Photo', section: 'Album', label: 'Show all' },
      page.locator('#photo-album-section button:has-text("Show all")'),
      {
        isMobile, doKeyboard: true, waitAfterMs: 200,
        verify: async () => (await page.locator('#photo-album-section h3').textContent()) === 'All Photos',
      }
    )
    await auditControl(
      page, collector,
      { page: 'Gallery - Photo', section: 'Album', label: 'Category chip - Wedding' },
      page.locator('#photo-album-section button:has-text("Wedding")').first(),
      {
        isMobile, doKeyboard: true, waitAfterMs: 200,
        verify: async () => (await page.locator('#photo-album-section h3').textContent()) === 'Wedding',
      }
    )
    await auditControl(
      page, collector,
      { page: 'Gallery - Photo', section: 'Album', label: 'All chip' },
      page.locator('#photo-album-section button:text-is("All")'),
      {
        isMobile, doKeyboard: true, waitAfterMs: 200,
        verify: async () => (await page.locator('#photo-album-section h3').textContent()) === 'All Photos',
      }
    )
    await auditControl(
      page, collector,
      { page: 'Gallery - Photo', section: 'Album', label: 'Load more' },
      page.locator('#photo-album-section button:has-text("Load more")'),
      {
        isMobile, doKeyboard: true, waitAfterMs: 250,
        verify: async () => (await page.locator('#photo-album-section .masonry-item').count()) === 28,
      }
    )

    // Photo card & lightbox
    await auditControl(
      page, collector,
      { page: 'Gallery - Photo', section: 'Album', label: 'Photo card' },
      page.locator('#photo-album-section .masonry-item [role="button"]').first(),
      {
        isMobile, doKeyboard: true, waitAfterMs: 250,
        verify: async () => await page.locator('.lightbox-overlay').isVisible(),
      }
    )
    await auditControl(
      page, collector,
      { page: 'Gallery - Photo', section: 'Lightbox', label: 'Zoom in / out' },
      page.locator('.lightbox-overlay button[aria-label="Zoom in"]'),
      {
        isMobile, scroll: false, doKeyboard: true, waitAfterMs: 180,
        verify: async () => await page.locator('.lightbox-overlay button[aria-label="Zoom out"]').isVisible(),
      }
    )
    await auditControl(
      page, collector,
      { page: 'Gallery - Photo', section: 'Lightbox', label: 'Next photo' },
      page.locator('.lightbox-overlay button[aria-label="Next photo"]'),
      {
        isMobile, scroll: false, doKeyboard: true, waitAfterMs: 180,
        verify: async () => (await page.locator('.lightbox-overlay').textContent())?.includes('2 / 28'),
      }
    )
    await auditControl(
      page, collector,
      { page: 'Gallery - Photo', section: 'Lightbox', label: 'Previous photo' },
      page.locator('.lightbox-overlay button[aria-label="Previous photo"]'),
      {
        isMobile, scroll: false, doKeyboard: true, waitAfterMs: 180,
        verify: async () => (await page.locator('.lightbox-overlay').textContent())?.includes('1 / 28'),
      }
    )
    await auditControl(
      page, collector,
      { page: 'Gallery - Photo', section: 'Lightbox', label: 'Enquire Shoot link' },
      page.locator('.lightbox-overlay a:has-text("Enquire Shoot")'),
      {
        isMobile, doClick: false, scroll: false, doKeyboard: true,
        verify: (p) => {
          if (!p.rel.includes('noopener') || !p.rel.includes('noreferrer')) return 'Missing rel=noopener noreferrer'
          return validateWhatsAppHref(p.href)
        },
      }
    )
    await auditControl(
      page, collector,
      { page: 'Gallery - Photo', section: 'Lightbox', label: 'Close lightbox' },
      page.locator('.lightbox-overlay button[aria-label="Close lightbox"]'),
      {
        isMobile, scroll: false, doKeyboard: true, waitAfterMs: 250,
        verify: async () => !(await page.locator('.lightbox-overlay').isVisible().catch(() => false)),
      }
    )

    // Escape close photo lightbox
    await page.locator('#photo-album-section .masonry-item [role="button"]').first().click()
    await page.waitForTimeout(200)
    await page.keyboard.press('Escape')
    await page.waitForTimeout(250)
    const closedByEsc = !(await page.locator('.lightbox-overlay').isVisible().catch(() => false))
    collector.record({
      project: testInfo.project.name,
      page: 'Gallery - Photo',
      section: 'Lightbox',
      label: 'Escape key close',
      status: closedByEsc ? 'PASS' : 'FAIL',
      kbStatus: closedByEsc ? 'PASS' : 'FAIL',
      notes: closedByEsc ? '' : 'Lightbox stayed open after Esc',
    })

    // ── SWITCH TO VIDEO DEPARTMENT ──
    await auditControl(
      page, collector,
      { page: 'Gallery', section: 'Tabs', label: 'Video Department tab' },
      videoTabBtn,
      {
        isMobile, waitAfterMs: 450,
        verify: async () => await page.locator('#video-bookshelf').isVisible(),
      }
    )

    const videoShelf = page.locator('#video-bookshelf')
    await scrollToSectionTop(videoShelf)
    await page.waitForTimeout(250)

    await auditControl(
      page, collector,
      { page: 'Gallery - Video', section: 'Bookshelf', label: 'Watch Videos CTA' },
      videoShelf.locator('button[data-book-cta="true"][data-active="true"]').first(),
      {
        isMobile, scroll: false, waitAfterMs: 450,
        verify: async () => {
          const heading = await page.locator('#video-grid-section h3').textContent()
          return heading && heading !== 'All Videos'
        },
      }
    )
    await auditControl(
      page, collector,
      { page: 'Gallery - Video', section: 'Grid', label: 'Back to shelf (Video)' },
      page.locator('#video-grid-section button:has-text("Back to shelf")'),
      { isMobile, doKeyboard: true, waitAfterMs: 450 }
    )
    await auditControl(
      page, collector,
      { page: 'Gallery - Video', section: 'Bookshelf', label: 'Play icon button' },
      videoShelf.locator('button[data-book-play="true"][data-active="true"]').first(),
      { isMobile, scroll: false, waitAfterMs: 450 }
    )
    await auditControl(
      page, collector,
      { page: 'Gallery - Video', section: 'Grid', label: 'Show all (Video)' },
      page.locator('#video-grid-section button:has-text("Show all")'),
      { isMobile, doKeyboard: true, waitAfterMs: 200 }
    )
    await auditControl(
      page, collector,
      { page: 'Gallery - Video', section: 'Grid', label: 'Load more (Video)' },
      page.locator('#video-grid-section button:has-text("Load more")'),
      {
        isMobile, doKeyboard: true, waitAfterMs: 250,
        verify: async () => (await page.locator('#video-grid-section [role="button"]').count()) === 28,
      }
    )

    // Video card -> player modal
    await auditControl(
      page, collector,
      { page: 'Gallery - Video', section: 'Grid', label: 'Video card' },
      page.locator('#video-grid-section [role="button"]').first(),
      {
        isMobile, doKeyboard: true, waitAfterMs: 300,
        verify: async () => {
          const modal = page.locator('.lightbox-overlay')
          if (!(await modal.isVisible())) return 'Video modal did not open'
          if ((await modal.locator('iframe, video').count()) === 0) {
            return 'Video player missing iframe/video (youtubeId ignored!)'
          }
          return true
        },
      }
    )
    await auditControl(
      page, collector,
      { page: 'Gallery - Video', section: 'Video Player', label: 'Next video' },
      page.locator('.lightbox-overlay button[aria-label="Next video"]'),
      { isMobile, scroll: false, doKeyboard: true, waitAfterMs: 180 }
    )
    await auditControl(
      page, collector,
      { page: 'Gallery - Video', section: 'Video Player', label: 'Previous video' },
      page.locator('.lightbox-overlay button[aria-label="Previous video"]'),
      { isMobile, scroll: false, doKeyboard: true, waitAfterMs: 180 }
    )
    await auditControl(
      page, collector,
      { page: 'Gallery - Video', section: 'Video Player', label: 'Close video player' },
      page.locator('.lightbox-overlay button[aria-label="Close video player"]'),
      {
        isMobile, scroll: false, doKeyboard: true, waitAfterMs: 250,
        verify: async () => !(await page.locator('.lightbox-overlay').isVisible().catch(() => false)),
      }
    )

    await page.locator('#video-grid-section [role="button"]').first().click()
    await page.waitForTimeout(200)
    await page.keyboard.press('Escape')
    await page.waitForTimeout(250)
    const vidEscClosed = !(await page.locator('.lightbox-overlay').isVisible().catch(() => false))
    collector.record({
      project: testInfo.project.name,
      page: 'Gallery - Video',
      section: 'Video Player',
      label: 'Escape key close',
      status: vidEscClosed ? 'PASS' : 'FAIL',
      kbStatus: vidEscClosed ? 'PASS' : 'FAIL',
      notes: vidEscClosed ? '' : 'Video modal stayed open after Esc',
    })

    expect(collector.pageErrors, 'Uncaught page errors on Gallery').toEqual([])
    expect(collector.results.filter((r) => r.status === 'FAIL'), 'Failed Gallery button checks').toEqual([])
  } finally {
    collector.flush('gallery')
  }
})

test('Audit Bookshelf3D reduced-motion CTA', async ({ page }, testInfo) => {
  const collector = createCollector(page, testInfo.project.name)
  await stubExternalAssets(page)
  await page.emulateMedia({ reducedMotion: 'reduce' })

  try {
    await page.goto('/gallery', { waitUntil: 'domcontentloaded' })
    await waitForAppReady(page)

    const cta = page.locator('#photo-bookshelf button:has-text("Open Album")').first()
    await auditControl(
      page, collector,
      { page: 'Gallery - ReducedMotion', section: 'Bookshelf', label: 'Open Album (reduced motion)' },
      cta,
      {
        isMobile: testInfo.project.name.includes('mobile'),
        waitAfterMs: 400,
        verify: async () => {
          if (collector.pageErrors.length > 0) {
            return `Runtime error: ${collector.pageErrors[0]}`
          }
          const heading = await page.locator('#photo-album-section h3').textContent()
          return heading && heading !== 'All Photos'
        },
      }
    )
    expect(collector.pageErrors, 'Runtime error in reduced-motion bookshelf').toEqual([])
    expect(collector.results.filter((r) => r.status === 'FAIL'), 'Failed reduced-motion bookshelf checks').toEqual([])
  } finally {
    collector.flush('reduced-motion')
  }
})

test('Audit Admin Login & Dashboard (mocked auth)', async ({ page }, testInfo) => {
  const isMobile = testInfo.project.name.includes('mobile')
  const collector = createCollector(page, testInfo.project.name)
  await stubExternalAssets(page)
  await mockAdminSupabase(page)

  page.on('dialog', async (dialog) => {
    await dialog.accept()
  })

  try {
    await page.goto('/admin', { waitUntil: 'domcontentloaded' })
    await page.waitForTimeout(300)

    await auditControl(
      page, collector,
      { page: 'Admin Login', section: 'Header', label: 'Return to Website' },
      page.locator('button:has-text("Return to Website"), a:has-text("Return to Website")').first(),
      { isMobile, doClick: false, scroll: false, doKeyboard: true }
    )

    const pwdInput = page.locator('input[type="password"], input[placeholder*="••••"]').first()
    await pwdInput.fill('secret123')
    await auditControl(
      page, collector,
      { page: 'Admin Login', section: 'Form', label: 'Show/Hide Password' },
      page.locator('form button[type="button"]').first(),
      {
        isMobile, scroll: false, doKeyboard: true, waitAfterMs: 120,
        verify: async (p) => {
          if (!p.ariaLabel) return 'Missing aria-label on password toggle'
          return (await pwdInput.getAttribute('type')) === 'text'
        },
      }
    )

    await page.locator('input[type="email"]').fill('audit-admin@omdigital.test')
    await auditControl(
      page, collector,
      { page: 'Admin Login', section: 'Form', label: 'Sign In to Dashboard' },
      page.locator('button[type="submit"]:has-text("Sign In to Dashboard")'),
      {
        isMobile, doKeyboard: false, waitAfterMs: 700,
        verify: async () => page.url().includes('/admin/dashboard'),
      }
    )

    await page.waitForSelector('aside nav button', { timeout: 5000 })

    await auditControl(
      page, collector,
      { page: 'Admin Dashboard', section: 'Sidebar', label: 'Photos Management' },
      page.locator('aside nav button:has-text("Photos Management")'),
      { isMobile, doClick: false, doKeyboard: true }
    )

    await page.locator('input[placeholder="New Category Name"]').fill('Pre-Wedding Audit')
    await auditControl(
      page, collector,
      { page: 'Admin Dashboard', section: 'Photos Tab', label: 'Add Category (Photo)' },
      page.locator('button[type="submit"]:has-text("Add Category")'),
      {
        isMobile, waitAfterMs: 200,
        verify: async () => (await page.locator('input[value="Pre-Wedding Audit"]').count()) > 0,
      }
    )
    await auditControl(
      page, collector,
      { page: 'Admin Dashboard', section: 'Photos Tab', label: 'Move category up' },
      page.locator('button[aria-label="Move Pre-Wedding Audit up"]'),
      { isMobile, waitAfterMs: 150 }
    )
    await auditControl(
      page, collector,
      { page: 'Admin Dashboard', section: 'Photos Tab', label: 'Move category down' },
      page.locator('button[aria-label="Move Pre-Wedding Audit down"]'),
      { isMobile, waitAfterMs: 150 }
    )
    await auditControl(
      page, collector,
      { page: 'Admin Dashboard', section: 'Photos Tab', label: 'Delete photo category' },
      page.locator('button[aria-label="Delete Pre-Wedding Audit"]'),
      {
        isMobile, waitAfterMs: 150,
        verify: async () => (await page.locator('input[value="Pre-Wedding Audit"]').count()) === 0,
      }
    )

    await page.locator('input[placeholder*="Image URL"]').fill('https://images.unsplash.com/photo-1519741497674-611481863552?w=800')
    await page.locator('input[placeholder*="Caption / Alt text"]').fill('Audit Test Photo')
    await auditControl(
      page, collector,
      { page: 'Admin Dashboard', section: 'Photos Tab', label: 'Add to Portfolio' },
      page.locator('button[type="submit"]:has-text("Add to Portfolio")'),
      {
        isMobile, waitAfterMs: 200,
        verify: async () => (await page.locator('img[alt="Audit Test Photo"]').count()) > 0,
      }
    )
    await auditControl(
      page, collector,
      { page: 'Admin Dashboard', section: 'Photos Tab', label: 'Delete Photo' },
      page.locator('button[title="Delete Photo"], button[aria-label^="Delete photo"]').first(),
      { isMobile, waitAfterMs: 150 }
    )

    await auditControl(
      page, collector,
      { page: 'Admin Dashboard', section: 'Sidebar', label: 'Videos & Reels' },
      page.locator('aside nav button:has-text("Videos & Reels")'),
      { isMobile, doKeyboard: true, waitAfterMs: 200 }
    )

    await page.locator('input[placeholder="New Category Name"]').fill('Drone Audit')
    await auditControl(
      page, collector,
      { page: 'Admin Dashboard', section: 'Videos Tab', label: 'Add Category (Video)' },
      page.locator('button[type="submit"]:has-text("Add Category")'),
      {
        isMobile, waitAfterMs: 200,
        verify: async () => (await page.locator('input[value="Drone Audit"]').count()) > 0,
      }
    )
    await auditControl(
      page, collector,
      { page: 'Admin Dashboard', section: 'Videos Tab', label: 'Toggle 9:16 / 16:9 format' },
      page.locator('button[title="Toggle 9:16 Reel / 16:9 Demo"]').last(),
      { isMobile, waitAfterMs: 120 }
    )
    await auditControl(
      page, collector,
      { page: 'Admin Dashboard', section: 'Videos Tab', label: 'Delete video category' },
      page.locator('button[aria-label="Delete Drone Audit"]'),
      { isMobile, waitAfterMs: 150 }
    )

    await page.locator('input[placeholder="Video Title"]').fill('Empty Source Video')
    await auditControl(
      page, collector,
      { page: 'Admin Dashboard', section: 'Videos Tab', label: 'Save Video (empty validation)' },
      page.locator('button[type="submit"]:has-text("Save Video")'),
      {
        isMobile, waitAfterMs: 150,
        verify: async () => {
          const bodyText = await page.locator('main').textContent()
          return /provide|required|url|youtube|thumbnail/i.test(bodyText || '')
            ? true
            : 'Silent failure when saving video without YouTube ID/URL/thumbnail'
        },
      }
    )

    await page.locator('input[placeholder="YouTube Video ID or URL"]').fill('dQw4w9WgXcQ')
    await page.locator('input[placeholder="Thumbnail URL"]').fill('https://images.unsplash.com/photo-1519741497674-611481863552?w=600')
    await auditControl(
      page, collector,
      { page: 'Admin Dashboard', section: 'Videos Tab', label: 'Save Video (valid)' },
      page.locator('button[type="submit"]:has-text("Save Video")'),
      {
        isMobile, waitAfterMs: 200,
        verify: async () => (await page.locator('text=Empty Source Video').count()) > 0,
      }
    )

    await auditControl(
      page, collector,
      { page: 'Admin Dashboard', section: 'Sidebar', label: 'Contact & Settings' },
      page.locator('aside nav button:has-text("Contact & Settings")'),
      { isMobile, doKeyboard: true, waitAfterMs: 200 }
    )

    const taglineInput = page.locator('main input[type="text"]').first()
    await taglineInput.fill('Updated Audit Tagline')
    await auditControl(
      page, collector,
      { page: 'Admin Dashboard', section: 'Settings Tab', label: 'Save Settings' },
      page.locator('button:has-text("Save Settings")'),
      {
        isMobile, doKeyboard: true, waitAfterMs: 250,
        verify: async () => {
          await page.reload({ waitUntil: 'domcontentloaded' })
          await page.waitForSelector('aside nav button:has-text("Contact & Settings")', { timeout: 5000 })
          await page.locator('aside nav button:has-text("Contact & Settings")').click()
          await page.waitForTimeout(180)
          const val = await page.locator('main input[type="text"]').first().inputValue()
          return val === 'Updated Audit Tagline'
            ? true
            : `Settings did NOT persist after reload (got "${val}")`
        },
      }
    )

    await auditControl(
      page, collector,
      { page: 'Admin Dashboard', section: 'Sidebar', label: 'Preview Live Site' },
      page.locator('aside a:has-text("Preview Live Site")'),
      {
        isMobile, doClick: false, doKeyboard: true,
        verify: (p) => (p.href === '/' && p.rel.includes('noopener') && p.rel.includes('noreferrer')) || 'Missing rel=noopener noreferrer',
      }
    )

    await auditControl(
      page, collector,
      { page: 'Admin Dashboard', section: 'Sidebar', label: 'Sign Out' },
      page.locator('aside button:has-text("Sign Out")'),
      {
        isMobile, waitAfterMs: 450,
        verify: async () => page.url().endsWith('/admin'),
      }
    )

    expect(collector.pageErrors, 'Uncaught page errors on Admin').toEqual([])
    expect(collector.results.filter((r) => r.status === 'FAIL'), 'Failed Admin button checks').toEqual([])
  } finally {
    collector.flush('admin')
  }
})

test('Audit routes & removed pages redirect cleanly', async ({ page }, testInfo) => {
  const collector = createCollector(page, testInfo.project.name)
  await stubExternalAssets(page)

  try {
    for (const route of ['/cards', '/about', '/does-not-exist']) {
      await page.goto(route, { waitUntil: 'domcontentloaded' })
      await waitForAppReady(page)
      const ok = new URL(page.url()).pathname === '/'
      collector.record({
        project: testInfo.project.name,
        page: 'Routes',
        section: 'Redirect',
        label: route,
        status: ok ? 'PASS' : 'FAIL',
        kbStatus: 'SKIP',
        notes: ok ? '' : `Expected redirect to /, got ${page.url()}`,
      })
    }
    expect(collector.pageErrors).toEqual([])
    expect(collector.results.filter((r) => r.status === 'FAIL'), 'Failed route redirect checks').toEqual([])
  } finally {
    collector.flush('routes')
  }
})
