// src/lib/scrollManager.js
// Centralized scroll initialization, user-scroll gating, and debounced ScrollTrigger refresh.
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

gsap.registerPlugin(ScrollTrigger)

let initialized = false
let hasUserScrolled = false
let isNavigating = false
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
  isNavigating = Boolean(val)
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

export function ignoreScrollInputFor(ms = 400) {
  if (typeof window === 'undefined') return
  if (inputIgnoreCleanup) {
    inputIgnoreCleanup()
    inputIgnoreCleanup = null
  }
  if (inputIgnoreTimer) {
    window.clearTimeout(inputIgnoreTimer)
    inputIgnoreTimer = null
  }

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
    if (inputIgnoreCleanup) {
      inputIgnoreCleanup()
      inputIgnoreCleanup = null
    }
    inputIgnoreTimer = null
  }, ms)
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
  if (typeof window === 'undefined') return () => {}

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
    // Detect scrollbar drag (pointer near right edge of viewport)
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
  if (typeof window === 'undefined') return () => {}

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
