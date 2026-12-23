// src/components/MouseSpotlight.jsx
// 1:1 real-time gold mouse spotlight portal attached to document.body.
// Uses shared pointerManager (pointermove + pointerrawupdate + getCoalescedEvents),
// follow factor = 1 (zero smoothing), no mix-blend-mode/blur, and contain: strict.
import React, { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useLocation } from 'react-router-dom'
import {
  subscribePointerImmediate,
  subscribePointerFrame,
  getCachedRect,
  getPointerState,
} from '../lib/pointerManager'

const SIZE = 200
const HALF = SIZE / 2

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
  const iframeOpenRef = useRef(false)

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

    const updateVisual = (st) => {
      const inner = innerRef.current
      if (!inner) return

      const hidden = !st.visible || st.iframeOpen || iframeOpenRef.current
      if (hidden) {
        inner.style.opacity = '0'
        return
      }

      const target = st.target
      let scale = 1
      let opacity = 0.92

      if (
        isAdminRoute ||
        (target && target.closest && target.closest('input, textarea, select, [data-admin-panel]'))
      ) {
        scale = 0.6 // 120px
        opacity = 0.12
      } else if (
        target &&
        target.closest &&
        target.closest('a, button, [role="button"], .bookshelf-book, .masonry-item')
      ) {
        scale = reducedMotion ? 1 : 1.3 // 260px
        opacity = reducedMotion ? 0.92 : 1
      }

      if (st.pressed && !reducedMotion) {
        scale = 0.85
      }

      inner.style.transform = `scale(${scale})`
      inner.style.opacity = String(opacity)
    }

    const applyImmediate = (st) => {
      const outer = outerRef.current
      if (!outer) return
      // 1:1 instant tracking with zero smoothing
      outer.style.transform = `translate3d(${st.x - HALF}px, ${st.y - HALF}px, 0)`
      updateVisual(st)
    }

    const applyFrame = (st, isFast) => {
      const outer = outerRef.current
      if (outer && st.visible) {
        outer.style.transform = `translate3d(${st.x - HALF}px, ${st.y - HALF}px, 0)`
      }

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

    // Watch for YouTube iframe popups opening/closing so light hides over iframes & restores on close
    const observer = new MutationObserver(() => {
      const hasIframe = Boolean(document.querySelector('.lightbox-overlay iframe'))
      if (hasIframe !== iframeOpenRef.current) {
        iframeOpenRef.current = hasIframe
        updateVisual(getPointerState())
      }
    })
    observer.observe(document.body, { childList: true, subtree: true })

    // Sync immediately on route change if pointer is already known
    const initialState = getPointerState()
    if (initialState.visible) {
      applyImmediate(initialState)
    }

    const unsubImmediate = subscribePointerImmediate(applyImmediate)
    const unsubFrame = subscribePointerFrame(applyFrame)

    return () => {
      observer.disconnect()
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
      aria-hidden="true"
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        width: `${SIZE}px`,
        height: `${SIZE}px`,
        borderRadius: '50%',
        pointerEvents: 'none',
        zIndex: 9999,
        willChange: 'transform',
        contain: 'strict',
        transform: `translate3d(-${SIZE}px, -${SIZE}px, 0)`,
      }}
    >
      <div
        ref={innerRef}
        style={{
          width: '100%',
          height: '100%',
          borderRadius: '50%',
          position: 'relative',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background:
            'radial-gradient(circle, rgba(212,175,55,0.34) 0%, rgba(212,175,55,0.14) 40%, rgba(212,175,55,0) 70%)',
          opacity: 0,
          transform: 'scale(1)',
          transition: reducedMotion ? 'none' : 'transform 0.2s ease-out, opacity 0.2s ease-out',
          willChange: 'transform, opacity',
        }}
      >
        <span
          style={{
            width: '6px',
            height: '6px',
            borderRadius: '50%',
            backgroundColor: '#F5E6BE',
            opacity: 0.9,
          }}
        />
      </div>
    </div>,
    document.body
  )
}
