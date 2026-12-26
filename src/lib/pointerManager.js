// src/lib/pointerManager.js
// Single shared pointer manager using passive pointermove + pointerrawupdate,
// getCoalescedEvents / getPredictedEvents, cached element rects (no per-move layout reads),
// and a single rAF loop that pauses secondary effects above 2000px/s.

const state = {
  x: -999,
  y: -999,
  speed: 0,
  lastTs: 0,
  visible: false,
  pressed: false,
  target: null,
}

const immediateListeners = new Set()
const frameListeners = new Set()
const rectEntries = new Map() // Element -> { rect, lastScrollY }

let initialized = false
let rafId = null
let needsFrame = false

function refreshCachedRects() {
  for (const [el, entry] of rectEntries.entries()) {
    if (!el || !el.isConnected) {
      rectEntries.delete(el)
      continue
    }
    entry.rect = el.getBoundingClientRect()
  }
}

export function getCachedRect(el) {
  if (!el) return null
  if (rectEntries.size > 64) {
    for (const [node] of rectEntries.entries()) {
      if (!node || !node.isConnected) rectEntries.delete(node)
    }
  }
  let entry = rectEntries.get(el)
  if (!entry) {
    entry = { rect: el.getBoundingClientRect() }
    rectEntries.set(el, entry)
  }
  return entry.rect
}

export function registerRectElement(el) {
  if (!el) return () => { }
  rectEntries.set(el, { rect: el.getBoundingClientRect() })
  return () => {
    rectEntries.delete(el)
  }
}

function runFrame() {
  rafId = null
  if (!needsFrame) return
  needsFrame = false

  const isFast = state.speed > 2000
  for (const fn of frameListeners) {
    fn(state, isFast)
  }
}

function scheduleFrame() {
  needsFrame = true
  if (rafId === null && typeof window !== 'undefined') {
    rafId = window.requestAnimationFrame(runFrame)
  }
}

function onPointerUpdate(e) {
  const coalesced = typeof e.getCoalescedEvents === 'function' ? e.getCoalescedEvents() : null
  const latest = coalesced && coalesced.length > 0 ? coalesced[coalesced.length - 1] : e

  const nextX = latest.clientX
  const nextY = latest.clientY

  const now = performance.now()
  const dt = state.lastTs > 0 ? Math.max((now - state.lastTs) / 1000, 0.001) : 0.016
  if (state.visible) {
    const dist = Math.hypot(nextX - state.x, nextY - state.y)
    state.speed = dist / dt
  } else {
    state.speed = 0
  }

  state.x = nextX
  state.y = nextY
  state.lastTs = now
  state.visible = true
  state.target = e.target

  // Move primary spotlight immediately in the event handler (1:1, zero lag)
  for (const fn of immediateListeners) {
    fn(state)
  }

  scheduleFrame()
}

function onPointerDown() {
  state.pressed = true
  for (const fn of immediateListeners) fn(state)
}

function onPointerUp() {
  state.pressed = false
  for (const fn of immediateListeners) fn(state)
}

function onPointerLeave() {
  state.visible = false
  state.pressed = false
  state.speed = 0
  state.target = null
  needsFrame = false
  for (const fn of immediateListeners) fn(state)
  if (rafId !== null) {
    window.cancelAnimationFrame(rafId)
    rafId = null
  }
}

function onVisibilityOrFocus() {
  if (document.hidden) {
    onPointerLeave()
  } else {
    refreshCachedRects()
    for (const fn of immediateListeners) fn(state)
  }
}

function attach() {
  if (initialized || typeof window === 'undefined') return
  initialized = true

  window.addEventListener('pointermove', onPointerUpdate, { passive: true })
  window.addEventListener('pointerdown', onPointerDown, { passive: true })
  window.addEventListener('pointerup', onPointerUp, { passive: true })
  window.addEventListener('pointercancel', onPointerUp, { passive: true })
  window.addEventListener('resize', refreshCachedRects, { passive: true })
  window.addEventListener('scroll', refreshCachedRects, { passive: true })
  window.addEventListener('focus', onVisibilityOrFocus)
  window.addEventListener('blur', onPointerLeave)
  document.documentElement.addEventListener('mouseleave', onPointerLeave)
  document.addEventListener('visibilitychange', onVisibilityOrFocus)
}

function detachIfUnused() {
  if (!initialized) return
  if (immediateListeners.size > 0 || frameListeners.size > 0) return
  initialized = false

  window.removeEventListener('pointermove', onPointerUpdate)
  window.removeEventListener('pointerdown', onPointerDown)
  window.removeEventListener('pointerup', onPointerUp)
  window.removeEventListener('pointercancel', onPointerUp)
  window.removeEventListener('resize', refreshCachedRects)
  window.removeEventListener('scroll', refreshCachedRects)
  window.removeEventListener('focus', onVisibilityOrFocus)
  window.removeEventListener('blur', onPointerLeave)
  document.documentElement.removeEventListener('mouseleave', onPointerLeave)
  document.removeEventListener('visibilitychange', onVisibilityOrFocus)

  state.target = null
  needsFrame = false
  rectEntries.clear()

  if (rafId !== null) {
    window.cancelAnimationFrame(rafId)
    rafId = null
  }
}

export function subscribePointerImmediate(fn) {
  attach()
  immediateListeners.add(fn)
  return () => {
    immediateListeners.delete(fn)
    detachIfUnused()
  }
}

export function subscribePointerFrame(fn) {
  attach()
  frameListeners.add(fn)
  return () => {
    frameListeners.delete(fn)
    detachIfUnused()
  }
}

export function getPointerState() {
  return state
}
