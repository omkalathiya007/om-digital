// src/components/MouseSpotlight.jsx
// Single soft gold glow portal attached to document.body (no dot, no ring).
// Follows the pointer 1:1 (follow factor 1, zero smoothing) via pointerManager.
// Size comes from :root CSS variable --cursor-glow-size (120px default, capped at 160px).
import React, { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useLocation } from 'react-router-dom'
import {
  subscribePointerImmediate,
  subscribePointerFrame,
  getCachedRect,
  getPointerState,
} from '../lib/pointerManager'

const MAX_GLOW_SIZE = 160
const DEFAULT_GLOW_SIZE = 120
const HOVER_GLOW_SIZE = 150
const INPUT_GLOW_SIZE = 70
const PRESS_SCALE = 0.9

// Peak radial-gradient alpha is 0.22; default sits at 0.94 and brightens +0.06 to 1.0 on hover.
const DEFAULT_GLOW_OPACITY = 0.94
const HOVER_GLOW_OPACITY = 1
const INPUT_GLOW_OPACITY = 0.1

function readGlowSize() {
  if (typeof window === 'undefined') return DEFAULT_GLOW_SIZE
  const raw = parseFloat(
    window.getComputedStyle(document.documentElement).getPropertyValue('--cursor-glow-size')
  )
  return Math.min(
    MAX_GLOW_SIZE,
    Number.isFinite(raw) && raw > 0 ? raw : DEFAULT_GLOW_SIZE
  )
}

export default function MouseSpotlight() {
  const { pathname } = useLocation()
  const isAdminRoute = pathname.startsWith('/admin')

  const [enabled, setEnabled] = useState(() => {
    if (typeof window === 'undefined') return false
    return window.matchMedia('(hover: hover) and (pointer: fine)').matches
  })
  const [reducedMotion, setReducedMotion] = useState(() => {
    if (typeof window === 'undefined') return false
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches
  })

  const outerRef = useRef(null)
  const innerRef = useRef(null)
  const activeCardRef = useRef(null)
  const glowSizeRef = useRef(DEFAULT_GLOW_SIZE)

  useEffect(() => {
    const hoverMq = window.matchMedia('(hover: hover) and (pointer: fine)')
    const motionMq = window.matchMedia('(prefers-reduced-motion: reduce)')

    const onHoverChange = (e) => setEnabled(e.matches)
    const onMotionChange = (e) => setReducedMotion(e.matches)

    hoverMq.addEventListener('change', onHoverChange)
    motionMq.addEventListener('change', onMotionChange)
    return () => {
      hoverMq.removeEventListener('change', onHoverChange)
      motionMq.removeEventListener('change', onMotionChange)
    }
  }, [])

  useEffect(() => {
    if (!enabled) return

    glowSizeRef.current = readGlowSize()

    const applyVisual = (st) => {
      const inner = innerRef.current
      if (!inner) return

      // Hide only when the pointer leaves the window (never because of speed).
      if (!st.visible) {
        inner.style.opacity = '0'
        return
      }

      const glowSize = glowSizeRef.current
      const target = st.target
      const closest =
        target && typeof target.closest === 'function' ? target.closest.bind(target) : null

      const isInputOrAdmin =
        isAdminRoute ||
        Boolean(
          closest &&
          closest('input, textarea, select, [contenteditable="true"], [data-admin-panel]')
        )

      const isDirectMedia =
        !isInputOrAdmin &&
        Boolean(
          closest &&
          (closest('.lightbox-overlay img, .lightbox-overlay video') ||
            ((target.tagName === 'IMG' || target.tagName === 'VIDEO') &&
              !closest('a, button, [role="button"], .bookshelf-book, [data-book-cta], [data-book-play]')))
        )

      const isClickable =
        !isInputOrAdmin &&
        !isDirectMedia &&
        Boolean(closest && closest('a, button, [role="button"], .bookshelf-book, .masonry-item'))

      let scale = 1
      let opacity = DEFAULT_GLOW_OPACITY

      if (isInputOrAdmin) {
        scale = Math.min(INPUT_GLOW_SIZE, MAX_GLOW_SIZE) / glowSize
        opacity = INPUT_GLOW_OPACITY
      } else if (isClickable && !reducedMotion) {
        scale = Math.min(HOVER_GLOW_SIZE, MAX_GLOW_SIZE) / glowSize
        opacity = HOVER_GLOW_OPACITY
      }

      if (st.pressed && !reducedMotion) {
        scale = PRESS_SCALE
      }

      inner.style.transform = `scale(${scale})`
      inner.style.opacity = String(opacity)
    }

    const applyImmediate = (st) => {
      const outer = outerRef.current
      if (outer && st.visible) {
        const size = glowSizeRef.current
        outer.style.transform = `translate3d(${st.x - size / 2}px, ${st.y - size / 2}px, 0)`
      }
      applyVisual(st)
    }

    const applyFrame = (st, isFast) => {
      // Optional photo card edge highlight (cached rect, paused above 2000px/s)
      const nextCard =
        !isFast && st.target && st.target.closest ? st.target.closest('.photo-card-glow') : null
      if (activeCardRef.current && activeCardRef.current !== nextCard) {
        activeCardRef.current.style.removeProperty('--mx')
        activeCardRef.current.style.removeProperty('--my')
      }
      activeCardRef.current = nextCard
      if (nextCard && st.visible && !isFast) {
        const rect = getCachedRect(nextCard)
        if (rect) {
          nextCard.style.setProperty('--mx', `${st.x - rect.left}px`)
          nextCard.style.setProperty('--my', `${st.y - rect.top}px`)
        }
      }
    }

    const onResize = () => {
      glowSizeRef.current = readGlowSize()
      const current = getPointerState()
      if (current.visible) {
        applyImmediate(current)
      }
    }
    window.addEventListener('resize', onResize, { passive: true })

    // Sync immediately on route change if pointer is already known
    const initialState = getPointerState()
    if (initialState.visible) {
      applyImmediate(initialState)
    }

    const unsubImmediate = subscribePointerImmediate(applyImmediate)
    const unsubFrame = subscribePointerFrame(applyFrame)

    return () => {
      window.removeEventListener('resize', onResize)
      unsubImmediate()
      unsubFrame()
      if (activeCardRef.current) {
        activeCardRef.current.style.removeProperty('--mx')
        activeCardRef.current.style.removeProperty('--my')
        activeCardRef.current = null
      }
    }
  }, [enabled, reducedMotion, isAdminRoute])

  if (!enabled || typeof document === 'undefined') return null

  return createPortal(
    <div
      ref={outerRef}
      data-cursor-layer="glow"
      aria-hidden="true"
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        width: 'var(--cursor-glow-size)',
        height: 'var(--cursor-glow-size)',
        maxWidth: `${MAX_GLOW_SIZE}px`,
        maxHeight: `${MAX_GLOW_SIZE}px`,
        borderRadius: '50%',
        pointerEvents: 'none',
        zIndex: 45,
        willChange: 'transform',
        contain: 'layout style',
        transform: 'translate3d(-999px, -999px, 0)',
      }}
    >
      <div
        ref={innerRef}
        data-cursor-inner="glow"
        style={{
          width: '100%',
          height: '100%',
          borderRadius: '50%',
          background:
            'radial-gradient(circle, rgba(212,175,55,0.22) 0%, rgba(212,175,55,0.08) 45%, transparent 70%)',
          opacity: 0,
          transform: 'scale(1)',
          transformOrigin: 'center',
          transition: reducedMotion ? 'none' : 'transform 0.2s ease-out, opacity 0.2s ease-out',
          willChange: 'transform, opacity',
          pointerEvents: 'none',
        }}
      />
    </div>,
    document.body
  )
}
