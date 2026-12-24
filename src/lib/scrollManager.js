// src/lib/scrollManager.js
// Centralized scroll helper, navigation lock (with 1s safety timeout), and debounced ScrollTrigger refresh.
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

gsap.registerPlugin(ScrollTrigger)

const MAX_LOCK_MS = 1000

let initialized = false
let hasUserScrolled = false
let isNavigating = false
let navSafetyTimer = null
let refreshTimer = null
let refreshCount = 0
let inputIgnoreCleanup = null
let inputIgnoreTimer = null

export function initScrollEnvironment() {
  if (typeof window === 'undefined') return
  if (!initialized) {
    initialized = true
    if ('scrollRestoration' in window.history) {
      window.history.scrollRestoration = 'manual'
    }
    ScrollTrigger.clearScrollMemory('manual')
    ScrollTrigger.config({ ignoreMobileResize: true })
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
  setIsNavigating(false)
  cleanupScrollInputIgnore()
  if (typeof document !== 'undefined') {
    document.body.style.overflow = ''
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
    e.preventDefault()
    e.stopPropagation()
  }

  window.addEventListener('wheel', blockInput, { passive: false, capture: true })
  window.addEventListener('touchmove', blockInput, { passive: false, capture: true })

  inputIgnoreCleanup = () => {
    window.removeEventListener('wheel', blockInput, { capture: true })
    window.removeEventListener('touchmove', blockInput, { capture: true })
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

  if (lockMs > 0) {
    setIsNavigating(true)
    killAllScrollMotion()
    ignoreScrollInputFor(lockMs)
  }

  if (window.__omLenis) {
    window.__omLenis.scrollTo(clampedTop, { immediate, force: true })
  }
  window.scrollTo({
    top: clampedTop,
    behavior: immediate ? 'instant' : 'smooth',
  })

  if (lockMs > 0) {
    window.setTimeout(() => {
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
  const el = typeof target === 'string' ? document.querySelector(target) : target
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

  const onResize = () => scheduleDebouncedRefresh(200)
  const onOrientation = () => scheduleDebouncedRefresh(200)
  const onFullscreen = () => scheduleDebouncedRefresh(200)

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
