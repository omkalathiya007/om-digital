// src/lib/scrollManager.js
// Centralized scroll helper, navigation lock (with 1s safety timeout), and debounced ScrollTrigger refresh.
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

gsap.registerPlugin(ScrollTrigger)

const MAX_LOCK_MS = 1000
const HORIZONTAL_SWIPE_TAN = Math.tan((30 * Math.PI) / 180) // tan(30deg) ~ 0.57735
const SWIPE_INTENT_MIN_PX = 12

let initialized = false
let hasUserScrolled = false
let isNavigating = false
let navSafetyTimer = null
let refreshTimer = null
let refreshCount = 0
let inputIgnoreCleanup = null
let inputIgnoreTimer = null
let unlockScrollTimer = null
let stableViewportHeight = 0
let lastMeasuredWidth = 0

export function isTouchDevice() {
  if (typeof window === 'undefined') return false
  return window.matchMedia('(pointer: coarse)').matches
}

export function measureStableViewportHeight() {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return 720
  }
  let svh = 0
  try {
    const probe = document.createElement('div')
    probe.setAttribute('aria-hidden', 'true')
    probe.style.cssText =
      'position:fixed;top:0;left:0;width:0;height:100vh;height:100svh;visibility:hidden;pointer-events:none;'
    document.body.appendChild(probe)
    svh = probe.getBoundingClientRect().height
    probe.remove()
  } catch {
    svh = 0
  }
  const fallback = window.innerHeight || 720
  const measured = svh > 0 ? Math.round(svh) : fallback
  stableViewportHeight = measured
  lastMeasuredWidth = window.innerWidth
  return measured
}

export function getStableViewportHeight() {
  if (typeof window === 'undefined') return 720
  if (stableViewportHeight <= 0) {
    return measureStableViewportHeight()
  }
  return stableViewportHeight
}

/**
 * Classifies a touch gesture once displacement exceeds 12px.
 * Returns 'horizontal' only when angle from horizontal is strictly < 30 degrees.
 */
export function classifySwipeIntent(dx, dy) {
  const dist = Math.hypot(dx, dy)
  if (dist <= SWIPE_INTENT_MIN_PX) return null
  const absDx = Math.abs(dx)
  const absDy = Math.abs(dy)
  return absDy < absDx * HORIZONTAL_SWIPE_TAN ? 'horizontal' : 'vertical'
}

export function initScrollEnvironment() {
  if (typeof window === 'undefined') return
  if (!initialized) {
    initialized = true
    if ('scrollRestoration' in window.history) {
      window.history.scrollRestoration = 'manual'
    }
    ScrollTrigger.clearScrollMemory('manual')
    ScrollTrigger.config({ ignoreMobileResize: true })
    measureStableViewportHeight()
  }
}

export function getHasUserScrolled() {
  return hasUserScrolled
}

export function resetHasUserScrolled() {
  hasUserScrolled = false
}

export function markUserScrolled() {
  hasUserScrolled = true
}

export function getIsNavigating() {
  return isNavigating
}

export function setIsNavigating(val) {
  const next = Boolean(val)
  isNavigating = next
  if (navSafetyTimer) {
    window.clearTimeout(navSafetyTimer)
    navSafetyTimer = null
  }
  if (!next && unlockScrollTimer) {
    window.clearTimeout(unlockScrollTimer)
    unlockScrollTimer = null
  }
  if (next && typeof window !== 'undefined') {
    // Safety timeout: never allow a navigation lock to stay stuck > 1s
    navSafetyTimer = window.setTimeout(() => {
      navSafetyTimer = null
      isNavigating = false
      cleanupScrollInputIgnore()
      if (window.__omLenis && document.body.style.overflow !== 'hidden') {
        window.__omLenis.start()
      }
    }, MAX_LOCK_MS)
  }
}

export function cleanupScrollInputIgnore() {
  if (inputIgnoreCleanup) {
    inputIgnoreCleanup()
    inputIgnoreCleanup = null
  }
  if (inputIgnoreTimer) {
    window.clearTimeout(inputIgnoreTimer)
    inputIgnoreTimer = null
  }
}

export function releaseAllScrollLocks() {
  if (unlockScrollTimer) {
    window.clearTimeout(unlockScrollTimer)
    unlockScrollTimer = null
  }
  setIsNavigating(false)
  cleanupScrollInputIgnore()
  if (typeof document !== 'undefined') {
    document.body.style.overflow = ''
    document.documentElement.style.overflow = ''
    document.body.style.paddingRight = ''
  }
  if (typeof window !== 'undefined' && window.__omLenis) {
    window.__omLenis.start()
  }
}

export function killAllScrollMotion() {
  if (typeof window === 'undefined') return
  if (window.__omLenis) {
    window.__omLenis.stop()
  }
  gsap.killTweensOf(window)
  if (document.documentElement) gsap.killTweensOf(document.documentElement)
  if (document.body) gsap.killTweensOf(document.body)
}

export function ignoreScrollInputFor(ms = 350) {
  if (typeof window === 'undefined') return
  cleanupScrollInputIgnore()
  const safeMs = Math.min(Math.max(Number(ms) || 0, 0), MAX_LOCK_MS)
  if (safeMs === 0) return

  const blockInput = (e) => {
    if (e.cancelable) e.preventDefault()
    e.stopPropagation()
  }

  const blockTouch = !isTouchDevice()
  window.addEventListener('wheel', blockInput, { passive: false, capture: true })
  if (blockTouch) {
    window.addEventListener('touchmove', blockInput, { passive: false, capture: true })
  }

  inputIgnoreCleanup = () => {
    window.removeEventListener('wheel', blockInput, { capture: true })
    if (blockTouch) {
      window.removeEventListener('touchmove', blockInput, { capture: true })
    }
  }

  inputIgnoreTimer = window.setTimeout(() => {
    cleanupScrollInputIgnore()
  }, safeMs)
}

/**
 * Single programmatic scroll helper used by all components.
 * Uses instant jumps by default and optional lock duration (capped at 1s).
 */
export function scrollToPosition(top, { immediate = true, lockMs = 0 } = {}) {
  if (typeof window === 'undefined') return false
  const clampedTop = Math.max(0, Math.round(top))

  if (unlockScrollTimer) {
    window.clearTimeout(unlockScrollTimer)
    unlockScrollTimer = null
  }

  if (lockMs > 0) {
    setIsNavigating(true)
    killAllScrollMotion()
    ignoreScrollInputFor(lockMs)
  }

  if (window.__omLenis) {
    window.__omLenis.scrollTo(clampedTop, { immediate, force: true })
    if (immediate) {
      window.scrollTo({ top: clampedTop, behavior: 'instant' })
    }
  } else {
    window.scrollTo({
      top: clampedTop,
      behavior: immediate ? 'instant' : 'smooth',
    })
  }

  if (lockMs > 0) {
    unlockScrollTimer = window.setTimeout(() => {
      unlockScrollTimer = null
      cleanupScrollInputIgnore()
      if (window.__omLenis && document.body.style.overflow !== 'hidden') {
        window.__omLenis.start()
      }
      setIsNavigating(false)
    }, Math.min(lockMs, MAX_LOCK_MS))
  }
  return true
}

export function scrollToElement(target, { offset = -80, immediate = true, lockMs = 0 } = {}) {
  if (typeof window === 'undefined') return false
  let el = null
  if (typeof target === 'string') {
    if (target.startsWith('#') && target.length > 1) {
      el = document.getElementById(target.slice(1))
    }
    if (!el) {
      try {
        el = document.querySelector(target)
      } catch {
        return false
      }
    }
  } else {
    el = target
  }
  if (!el) return false
  const top = el.getBoundingClientRect().top + window.scrollY + offset
  return scrollToPosition(top, { immediate, lockMs })
}

export function getScrollTriggerRefreshCount() {
  return refreshCount
}

export function resetScrollTriggerRefreshCount() {
  refreshCount = 0
}

export function runSingleScrollTriggerRefresh() {
  refreshCount += 1
  if (typeof window !== 'undefined') {
    window.__omRefreshCount = refreshCount
  }
  ScrollTrigger.refresh()
}

export function scheduleDebouncedRefresh(delay = 200) {
  if (typeof window === 'undefined') return
  if (refreshTimer) {
    window.clearTimeout(refreshTimer)
  }
  refreshTimer = window.setTimeout(() => {
    refreshTimer = null
    runSingleScrollTriggerRefresh()
  }, delay)
}

export function setupUserScrollListeners() {
  if (typeof window === 'undefined') return () => { }

  const onWheel = () => {
    hasUserScrolled = true
  }
  const onTouchMove = () => {
    hasUserScrolled = true
  }
  const onKeyDown = (e) => {
    const tag = e.target?.tagName?.toLowerCase()
    if (tag === 'input' || tag === 'textarea' || tag === 'select' || e.target?.isContentEditable) return
    const scrollKeys = [
      'ArrowDown',
      'ArrowUp',
      'PageDown',
      'PageUp',
      'Space',
      ' ',
      'Home',
      'End',
    ]
    if (scrollKeys.includes(e.key)) {
      hasUserScrolled = true
    }
  }
  const onPointerDown = (e) => {
    if (e.pointerType === 'touch') return
    if (document.documentElement.clientWidth >= window.innerWidth) return
    if (e.clientX >= document.documentElement.clientWidth - 20) {
      hasUserScrolled = true
    }
  }

  window.addEventListener('wheel', onWheel, { passive: true })
  window.addEventListener('touchmove', onTouchMove, { passive: true })
  window.addEventListener('keydown', onKeyDown, { passive: true })
  window.addEventListener('pointerdown', onPointerDown, { passive: true })

  return () => {
    window.removeEventListener('wheel', onWheel)
    window.removeEventListener('touchmove', onTouchMove)
    window.removeEventListener('keydown', onKeyDown)
    window.removeEventListener('pointerdown', onPointerDown)
  }
}

export function setupDebouncedResizeListeners() {
  if (typeof window === 'undefined') return () => { }

  if (lastMeasuredWidth === 0) {
    lastMeasuredWidth = window.innerWidth
  }

  const refreshWithStableHeight = () => {
    measureStableViewportHeight()
    scheduleDebouncedRefresh(250)
  }

  // Refresh ScrollTrigger ONLY on width changes — never on height-only address bar resizes
  const onResize = () => {
    const nextWidth = window.innerWidth
    if (nextWidth === lastMeasuredWidth) return
    lastMeasuredWidth = nextWidth
    refreshWithStableHeight()
  }

  const onOrientation = () => {
    refreshWithStableHeight()
  }

  const onFullscreen = () => {
    refreshWithStableHeight()
  }

  window.addEventListener('resize', onResize, { passive: true })
  window.addEventListener('orientationchange', onOrientation, { passive: true })
  document.addEventListener('fullscreenchange', onFullscreen)

  return () => {
    window.removeEventListener('resize', onResize)
    window.removeEventListener('orientationchange', onOrientation)
    document.removeEventListener('fullscreenchange', onFullscreen)
    if (refreshTimer) {
      window.clearTimeout(refreshTimer)
      refreshTimer = null
    }
  }
}
