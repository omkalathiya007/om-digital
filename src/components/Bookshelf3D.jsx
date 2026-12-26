// src/components/Bookshelf3D.jsx
// Reusable scroll-driven 3D Bookshelf component for both Photo & Video departments.
// Driven by a single float (activeFloat) via GSAP ScrollTrigger + gsap.quickSetter
// with true 3D book faces (front cover, spine, and 14px solid side edge).
import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { Play, Film, ChevronLeft, ChevronRight, ArrowRight } from 'lucide-react'
import { toWebPThumb } from '../lib/videoStore'
import { useStartup } from '../lib/StartupContext'
import {
  initScrollEnvironment,
  getHasUserScrolled,
  getIsNavigating,
  setIsNavigating,
  killAllScrollMotion,
  ignoreScrollInputFor,
  getStableViewportHeight,
  isTouchDevice,
  classifySwipeIntent,
  scrollToPosition,
  scrollToElement,
} from '../lib/scrollManager'

gsap.registerPlugin(ScrollTrigger)
initScrollEnvironment()

// Luxury 3D spine palette in rotation (all pairs >= 4.5:1 contrast)
const SPINE_PALETTE = [
  { bg: '#242424', text: '#FFFFF0', num: '#F5E6BE', border: 'rgba(212, 175, 55, 0.25)', edge: '#181818' },
  { bg: '#CD7F32', text: '#101010', num: '#101010', border: 'rgba(16, 16, 16, 0.3)', edge: '#9E5E20' },
  { bg: '#F5E6BE', text: '#101010', num: '#101010', border: 'rgba(212, 175, 55, 0.45)', edge: '#D5C49A' },
  { bg: '#101010', text: '#F5E6BE', num: '#FFFFF0', border: '#D4AF37', edge: '#1C1C1C' },
  { bg: '#D4AF37', text: '#101010', num: '#101010', border: 'rgba(16, 16, 16, 0.28)', edge: '#AD8C24' },
]

function lerp(a, b, t) {
  return a + (b - a) * t
}

function smoothstep(edge0, edge1, x) {
  const t = Math.min(Math.max((x - edge0) / (edge1 - edge0), 0), 1)
  return t * t * (3 - 2 * t)
}

function getViewportMode() {
  if (typeof window === 'undefined') return 'desktop'
  if (window.innerWidth < 768) return 'mobile'
  if (window.innerWidth < 1024) return 'tablet'
  return 'desktop'
}

// Compute continuous 3D transform values from signed distance d = i - activeFloat
function computeBookPose(d, dims) {
  const absD = Math.abs(d)
  const openness = 1 - Math.min(absD, 1)
  const width = lerp(dims.spineW, dims.openW, openness)

  // Tilt toward center: left books (d < 0) positive Y, right books (d > 0) negative Y
  const sign = d < 0 ? 1 : d > 0 ? -1 : 0
  let tiltMag = 0
  if (absD <= 0.6) {
    tiltMag = lerp(0, 70, smoothstep(0, 0.6, absD))
  } else if (absD <= 1.0) {
    tiltMag = lerp(70, 32, smoothstep(0.6, 1.0, absD))
  } else if (absD <= 2.0) {
    tiltMag = lerp(32, 26, smoothstep(1.0, 2.0, absD))
  } else if (absD <= 4.0) {
    tiltMag = lerp(26, 12, smoothstep(2.0, 4.0, absD))
  } else {
    tiltMag = 12
  }
  const rotateY = sign * tiltMag

  // Scale: open = 1, neighbors = 0.95, far = 0.9
  let scale = 0.9
  if (absD <= 1) {
    scale = lerp(1, 0.95, absD)
  } else if (absD <= 2.5) {
    scale = lerp(0.95, 0.9, (absD - 1) / 1.5)
  }

  // Brightness via dark overlay opacity (0 = 1.0 brightness, 0.2 = 0.8, 0.35 = 0.65)
  let overlayOpacity = 0.35
  if (absD <= 1) {
    overlayOpacity = lerp(0, 0.2, absD)
  } else if (absD <= 2.5) {
    overlayOpacity = lerp(0.2, 0.35, (absD - 1) / 1.5)
  }

  // Depth: open book sits forward, neighbors back
  let translateZ = -24
  if (absD <= 1) {
    translateZ = lerp(24, 0, absD)
  } else if (absD <= 2) {
    translateZ = lerp(0, -24, absD - 1)
  }

  // Crossfade spine and front cover cleanly without CSS transitions.
  // Spine hides strictly below absD = 0.35 so it can never bleed through the open book button.
  // Cover & button fade strictly within absD < 0.5 so they never ghost over neighbor spines.
  const coverOpacity = Math.min(Math.max((0.5 - absD) / 0.35, 0), 1)
  const spineOpacity = Math.min(Math.max((absD - 0.35) / 0.25, 0), 1)

  // Button floats 18px above coverEl (+6px) = +24px total above the cover face when open,
  // gently tucking to 0 as book turns past 0.2..0.5 so it never projects past the tilted edge.
  let buttonZ = 0
  if (absD <= 0.2) {
    buttonZ = 18
  } else if (absD < 0.5) {
    buttonZ = lerp(18, 0, (absD - 0.2) / 0.3)
  }

  return {
    openness,
    width,
    rotateY,
    scale,
    overlayOpacity,
    translateZ,
    coverOpacity,
    spineOpacity,
    buttonZ,
    zIndex: Math.round(50 - absD * 5),
  }
}

const MOBILE_BS_VARS = {
  '--bs-perspective': '900px',
  '--bs-stage-height': '58svh',
  '--bs-spine-w': '38',
  '--bs-open-w': 'min(62vw, 250px)',
  '--bs-gap': '6',
  '--bs-edge-w': '10px',
  '--bs-neighbor-rot': '35',
  '--bs-far-rot': '18',
}

// 12 deterministic dust particles (zero Math.random during render)
const MOBILE_BS_DUST = Array.from({ length: 12 }, (_, i) => ({
  id: i,
  left: `${6 + ((i * 31) % 88)}%`,
  top: `${8 + ((i * 41) % 82)}%`,
  size: i % 3 === 0 ? 3 : 2,
  duration: `${5.8 + (i % 5) * 1.1}s`,
  delay: `${-(i * 0.65)}s`,
  opacity: 0.25 + (i % 4) * 0.1,
}))

function readCssNum(el, name, fallback) {
  if (!el || typeof window === 'undefined') return fallback
  const val = parseFloat(window.getComputedStyle(el).getPropertyValue(name))
  return Number.isFinite(val) ? val : fallback
}

function computeMobileBookPose(d, dims, neighborRot = 35, farRot = 18) {
  const absD = Math.abs(d)
  const openness = 1 - Math.min(absD, 1)
  const width = lerp(dims.spineW, dims.openW, openness)

  // Open book = 0 deg; left neighbors positive Y, right neighbors negative Y;
  // swings smoothly from spine to cover during transition, settling at 35deg (neighbors) & 18deg (far)
  const sign = d < 0 ? 1 : d > 0 ? -1 : 0
  let tiltMag = farRot
  if (absD <= 0.55) {
    tiltMag = lerp(0, 62, smoothstep(0, 0.55, absD))
  } else if (absD <= 1.0) {
    tiltMag = lerp(62, neighborRot, smoothstep(0.55, 1.0, absD))
  } else if (absD <= 2.0) {
    tiltMag = lerp(neighborRot, farRot, absD - 1.0)
  }
  const rotateY = sign * tiltMag

  // Scale: 1 open, 0.96 neighbors, 0.92 far
  let scale = 0.92
  if (absD <= 1) {
    scale = lerp(1, 0.96, absD)
  } else if (absD <= 2.5) {
    scale = lerp(0.96, 0.92, (absD - 1) / 1.5)
  }

  // Dimming overlay (never animated filter): 0 open (1.0), 0.2 neighbors (0.8), 0.35 far (0.65)
  let overlayOpacity = 0.35
  if (absD <= 1) {
    overlayOpacity = lerp(0, 0.2, absD)
  } else if (absD <= 2.5) {
    overlayOpacity = lerp(0.2, 0.35, (absD - 1) / 1.5)
  }

  // Depth with small +0.1px base offset to prevent iOS Safari flicker
  let translateZ = -18
  if (absD <= 1) {
    translateZ = lerp(24, 0.1, absD)
  } else if (absD <= 2) {
    translateZ = lerp(0.1, -18, absD - 1)
  }

  // Crossfade spine & front cover strictly from d (no CSS transitions)
  const coverOpacity = Math.min(Math.max((0.55 - absD) / 0.35, 0), 1)
  const spineOpacity = Math.min(Math.max((absD - 0.35) / 0.25, 0), 1)
  const buttonZ = absD <= 0.25 ? 16 : absD < 0.6 ? lerp(16, 0, (absD - 0.25) / 0.35) : 0

  return {
    openness,
    width,
    rotateY,
    scale,
    overlayOpacity,
    translateZ,
    coverOpacity,
    spineOpacity,
    buttonZ,
    zIndex: 100 - Math.round(absD * 10),
  }
}

function MobileBookshelf3D({
  id,
  title,
  subtitle,
  items,
  controlledIndex,
  onActiveChange,
  onOpenAction,
  showPlayIcon,
  showFormatBadge,
  ctaLabel,
  onBookHover,
  reducedMotion,
}) {
  const count = items.length
  const itemsKey = items.map((it) => it.id).join('|')
  const sectionRef = useRef(null)
  const pinRef = useRef(null)
  const stageRef = useRef(null)
  const trackRef = useRef(null)
  const counterRef = useRef(null)
  const bookElsRef = useRef([])
  const coverElsRef = useRef([])
  const coverBgElsRef = useRef([])
  const coverContentElsRef = useRef([])
  const ctaBtnElsRef = useRef([])
  const playBtnElsRef = useRef([])
  const spineElsRef = useRef([])
  const overlayElsRef = useRef([])
  const settersRef = useRef([])
  const trackSetterRef = useRef(null)
  const stRef = useRef(null)
  const activeFloatRef = useRef(0)
  const lastIdxRef = useRef(0)
  const targetIdxRef = useRef(0)
  const settleTimerRef = useRef(null)
  const floatTweenRef = useRef(null)
  const scrollTweenRef = useRef(null)
  const moveCompleteTimerRef = useRef(null)
  const returnTimerRef = useRef(null)
  const lenisMovingRef = useRef(false)
  const moveIdRef = useRef(0)
  const isMovingToBookRef = useRef(false)
  const moveIgnoreCleanupRef = useRef(null)
  const moveIgnoreTimerRef = useRef(null)
  const spinePointerRef = useRef(null)
  const spineTapTsRef = useRef(0)
  const draggingRef = useRef(false)
  const syncingScrollRef = useRef(false)
  const lastSwipeTsRef = useRef(0)
  const lastActionTsRef = useRef(0)
  const touchStateRef = useRef(null)
  const onActiveChangeRef = useRef(onActiveChange)
  const onOpenActionRef = useRef(onOpenAction)
  const isControlledRef = useRef(controlledIndex !== undefined)
  const dimsRef = useRef({ spineW: 38, openW: 234, gap: 6, height: 390, neighborRot: 35, farRot: 18 })

  const { layoutReady } = useStartup()

  const [internalIndex, setInternalIndex] = useState(0)
  const [isOnScreen, setIsOnScreen] = useState(true)
  const [bookHeight, setBookHeight] = useState(() => {
    if (typeof window === 'undefined') return 390
    return Math.min(Math.round(window.innerHeight * 0.54), Math.max(290, window.innerHeight - 280))
  })
  const [openWidth, setOpenWidth] = useState(() => {
    if (typeof window === 'undefined') return 234
    return Math.min(Math.round(window.innerWidth * 0.62), 250)
  })

  const activeIndex = useMemo(() => {
    const raw = controlledIndex !== undefined ? controlledIndex : internalIndex
    if (count === 0) return 0
    return Math.min(Math.max(raw, 0), count - 1)
  }, [controlledIndex, internalIndex, count])

  useEffect(() => {
    onActiveChangeRef.current = onActiveChange
    onOpenActionRef.current = onOpenAction
    isControlledRef.current = controlledIndex !== undefined
  })

  const syncActiveIndex = useCallback(
    (nextIdx) => {
      const clamped = Math.min(Math.max(nextIdx, 0), Math.max(count - 1, 0))
      if (!isControlledRef.current) {
        setInternalIndex(clamped)
      }
      if (onActiveChangeRef.current) {
        onActiveChangeRef.current(clamped)
      }
    },
    [count]
  )

  const clearSettle = useCallback(() => {
    if (settleTimerRef.current) {
      window.clearTimeout(settleTimerRef.current)
      settleTimerRef.current = null
    }
  }, [])

  const killFloatTween = useCallback(() => {
    if (floatTweenRef.current) {
      floatTweenRef.current.kill()
      floatTweenRef.current = null
    }
    if (lenisMovingRef.current) {
      lenisMovingRef.current = false
      if (typeof window !== 'undefined' && window.__omLenis && document.body.style.overflow !== 'hidden') {
        window.__omLenis.scrollTo(window.scrollY, { immediate: true, force: true })
      }
    }
  }, [])

  const clearMoveInputIgnore = useCallback(() => {
    if (moveIgnoreCleanupRef.current) {
      moveIgnoreCleanupRef.current()
      moveIgnoreCleanupRef.current = null
    }
    if (moveIgnoreTimerRef.current) {
      window.clearTimeout(moveIgnoreTimerRef.current)
      moveIgnoreTimerRef.current = null
    }
  }, [])

  const ignoreMoveInputBriefly = useCallback(
    (ms = 300) => {
      clearMoveInputIgnore()
      const block = (e) => {
        if (e.cancelable) e.preventDefault()
        e.stopPropagation()
      }
      window.addEventListener('wheel', block, { passive: false, capture: true })
      window.addEventListener('touchmove', block, { passive: false, capture: true })
      moveIgnoreCleanupRef.current = () => {
        window.removeEventListener('wheel', block, { capture: true })
        window.removeEventListener('touchmove', block, { capture: true })
      }
      moveIgnoreTimerRef.current = window.setTimeout(() => {
        clearMoveInputIgnore()
      }, ms)
    },
    [clearMoveInputIgnore]
  )

  const killScrollTween = useCallback(() => {
    moveIdRef.current += 1
    if (moveCompleteTimerRef.current) {
      window.clearTimeout(moveCompleteTimerRef.current)
      moveCompleteTimerRef.current = null
    }
    if (scrollTweenRef.current) {
      scrollTweenRef.current.kill()
      scrollTweenRef.current = null
    }
    if (lenisMovingRef.current) {
      lenisMovingRef.current = false
      if (typeof window !== 'undefined' && window.__omLenis && document.body.style.overflow !== 'hidden') {
        window.__omLenis.scrollTo(window.scrollY, { immediate: true, force: true })
      }
    }
  }, [])

  // Single update function: every book's visuals derive purely from d = i - activeFloat
  const applyPose = useCallback(
    (rawFloat) => {
      if (count === 0) return
      const clamped = Math.max(0, Math.min(count - 1, rawFloat))
      activeFloatRef.current = clamped

      const dims = dimsRef.current
      const widths = new Array(count)
      let totalW = Math.max(0, count - 1) * dims.gap

      for (let i = 0; i < count; i++) {
        const d = i - clamped
        const absD = Math.abs(d)
        const pose = computeMobileBookPose(d, dims, dims.neighborRot, dims.farRot)
        widths[i] = pose.width
        totalW += pose.width

        // Show all books visually (dimmer & tilted past |d| >= 2, clipped by outer overflow-x-clip)
        const s = settersRef.current[i]
        if (s) {
          s.width(pose.width)
          s.rotateY(pose.rotateY)
          s.scale(pose.scale)
          s.z(pose.translateZ)
          s.zIndex(pose.zIndex)
          if (s.coverBgOpacity) s.coverBgOpacity(pose.coverOpacity)
          if (s.coverContentOpacity) s.coverContentOpacity(pose.coverOpacity)
          if (s.ctaOpacity) s.ctaOpacity(pose.coverOpacity)
          if (s.ctaZ) s.ctaZ(pose.buttonZ)
          if (s.playOpacity) s.playOpacity(pose.coverOpacity)
          if (s.playZ) s.playZ(pose.buttonZ)
          if (s.spineOpacity) s.spineOpacity(pose.spineOpacity)
          if (s.overlayOpacity) s.overlayOpacity(pose.overlayOpacity)
        }

        const bookEl = bookElsRef.current[i]
        if (bookEl) {
          bookEl.style.visibility = 'visible'
          bookEl.style.pointerEvents = 'none'
        }

        const isCoverVisible = pose.coverOpacity > 0.001
        // Allow first tap on Open Album / Watch Videos even while the book is still turning
        const isCtaClickable = absD < 0.6
        const isCenterBook = absD < 0.55

        const coverEl = coverElsRef.current[i]
        if (coverEl) {
          coverEl.style.pointerEvents = isCenterBook ? 'auto' : 'none'
          coverEl.style.visibility = isCoverVisible ? 'visible' : 'hidden'
          coverEl.dataset.openCover = isCenterBook ? 'true' : 'false'
        }
        const ctaBtn = ctaBtnElsRef.current[i]
        if (ctaBtn) {
          ctaBtn.style.pointerEvents = isCtaClickable ? 'auto' : 'none'
          ctaBtn.style.visibility = isCoverVisible ? 'visible' : 'hidden'
          ctaBtn.dataset.active = isCtaClickable ? 'true' : 'false'
        }
        const playBtn = playBtnElsRef.current[i]
        if (playBtn) {
          playBtn.style.pointerEvents = isCtaClickable ? 'auto' : 'none'
          playBtn.style.visibility = isCoverVisible ? 'visible' : 'hidden'
          playBtn.dataset.active = isCtaClickable ? 'true' : 'false'
        }
        const spineEl = spineElsRef.current[i]
        if (spineEl) {
          spineEl.style.pointerEvents = isCenterBook ? 'none' : 'auto'
          spineEl.style.visibility = pose.spineOpacity > 0.001 ? 'visible' : 'hidden'
          spineEl.tabIndex = isCenterBook ? -1 : 0
          spineEl.setAttribute('aria-hidden', isCenterBook ? 'true' : 'false')
        }
        if (bookEl) {
          bookEl.dataset.isOpen = isCenterBook ? 'true' : 'false'
        }
      }

      // Slide book row so the open book stays dead-center in the screen
      const i0 = Math.min(Math.max(Math.floor(clamped), 0), count - 1)
      const i1 = Math.min(count - 1, i0 + 1)
      const frac = clamped - i0

      let prefix0 = 0
      for (let j = 0; j < i0; j++) prefix0 += widths[j] + dims.gap
      const center0 = prefix0 + widths[i0] / 2

      let prefix1 = 0
      for (let j = 0; j < i1; j++) prefix1 += widths[j] + dims.gap
      const center1 = prefix1 + widths[i1] / 2

      const activeCenter = lerp(center0, center1, frac)
      const trackOffsetX = totalW / 2 - activeCenter

      if (trackSetterRef.current) {
        trackSetterRef.current(trackOffsetX)
      }

      const rounded = Math.round(clamped)
      if (rounded !== lastIdxRef.current) {
        lastIdxRef.current = rounded
        if (counterRef.current) {
          counterRef.current.textContent = `${String(rounded + 1).padStart(2, '0')} / ${String(count).padStart(2, '0')}`
        }
        syncActiveIndex(rounded)
      }
    },
    [count, syncActiveIndex]
  )

  const tweenFloatTo = useCallback(
    (targetIdx, duration = 0.28) => {
      killFloatTween()
      const clampedTarget = Math.max(0, Math.min(count - 1, targetIdx))
      if (reducedMotion) {
        applyPose(clampedTarget)
        return
      }
      const proxy = { val: activeFloatRef.current }
      floatTweenRef.current = gsap.to(proxy, {
        val: clampedTarget,
        duration,
        ease: 'power2.out',
        onUpdate: () => applyPose(proxy.val),
        onComplete: () => {
          floatTweenRef.current = null
          applyPose(clampedTarget)
        },
      })
    },
    [count, reducedMotion, applyPose, killFloatTween]
  )

  const openBook = useCallback(
    (rawIndex) => {
      if (count === 0) return
      const index = Math.max(0, Math.min(count - 1, Number(rawIndex)))
      if (Number.isNaN(index)) return
      const currentFloat = activeFloatRef.current
      const currentIdx = Math.round(currentFloat)
      if (!isMovingToBookRef.current && currentIdx === index && Math.abs(currentFloat - index) < 0.01) {
        return
      }

      clearSettle()
      killFloatTween()
      killScrollTween()

      const st = stRef.current
      const isPinned = Boolean(st && count > 1 && !reducedMotion)
      const target = isPinned
        ? Math.max(0, Math.round(st.start + (st.end - st.start) * (index / (count - 1))))
        : null
      const duration = Math.min(1.0, 0.35 + 0.1 * Math.abs(index - currentIdx))

      if (reducedMotion) {
        isMovingToBookRef.current = false
        clearMoveInputIgnore()
        applyPose(index)
        lastIdxRef.current = index
        if (counterRef.current) {
          counterRef.current.textContent = `${String(index + 1).padStart(2, '0')} / ${String(count).padStart(2, '0')}`
        }
        syncActiveIndex(index)
        const fadeTargets = [
          coverBgElsRef.current[index],
          coverContentElsRef.current[index],
          ctaBtnElsRef.current[index],
          playBtnElsRef.current[index],
        ].filter(Boolean)
        if (fadeTargets.length > 0) {
          gsap.fromTo(
            fadeTargets,
            { opacity: 0 },
            { opacity: 1, duration: 0.22, ease: 'power1.out', overwrite: 'auto' }
          )
        }
        return
      }

      const moveId = moveIdRef.current
      const finishMove = (idToFinish) => {
        if (moveIdRef.current !== idToFinish) return
        if (moveCompleteTimerRef.current) {
          window.clearTimeout(moveCompleteTimerRef.current)
          moveCompleteTimerRef.current = null
        }
        scrollTweenRef.current = null
        lenisMovingRef.current = false
        isMovingToBookRef.current = false
        clearMoveInputIgnore()
        applyPose(index)
        lastIdxRef.current = index
        targetIdxRef.current = index
        if (counterRef.current) {
          counterRef.current.textContent = `${String(index + 1).padStart(2, '0')} / ${String(count).padStart(2, '0')}`
        }
        syncActiveIndex(index)
      }

      targetIdxRef.current = index
      if (isPinned && target !== null) {
        if (Math.abs(window.scrollY - target) < 2) {
          finishMove(moveId)
          return
        }
        isMovingToBookRef.current = true
        ignoreMoveInputBriefly(300)

        const lenis = typeof window !== 'undefined' ? window.__omLenis : null
        if (lenis && typeof lenis.scrollTo === 'function') {
          lenisMovingRef.current = true
          lenis.scrollTo(target, {
            duration,
            easing: (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2),
            force: true,
            onComplete: () => finishMove(moveId),
          })
          moveCompleteTimerRef.current = window.setTimeout(
            () => finishMove(moveId),
            Math.round((duration + 0.08) * 1000)
          )
        } else {
          const proxy = { y: window.scrollY }
          scrollTweenRef.current = gsap.to(proxy, {
            y: target,
            duration,
            ease: 'power2.inOut',
            onUpdate: () => {
              window.scrollTo({ top: proxy.y, behavior: 'instant' })
            },
            onComplete: () => finishMove(moveId),
          })
          moveCompleteTimerRef.current = window.setTimeout(
            () => finishMove(moveId),
            Math.round((duration + 0.08) * 1000)
          )
        }
      } else {
        isMovingToBookRef.current = true
        const proxy = { val: activeFloatRef.current }
        floatTweenRef.current = gsap.to(proxy, {
          val: index,
          duration: 0.5,
          ease: 'power2.inOut',
          onUpdate: () => applyPose(proxy.val),
          onComplete: () => {
            floatTweenRef.current = null
            finishMove(moveId)
          },
        })
      }
    },
    [
      count,
      reducedMotion,
      clearSettle,
      killFloatTween,
      killScrollTween,
      clearMoveInputIgnore,
      ignoreMoveInputBriefly,
      applyPose,
      syncActiveIndex,
    ]
  )

  const selectBook = openBook

  const triggerOpen = useCallback(
    (categoryId, idx) => {
      if (getIsNavigating()) return
      const now = Date.now()
      if (now - lastActionTsRef.current < 250) return
      lastActionTsRef.current = now

      clearSettle()
      killFloatTween()
      killScrollTween()
      clearMoveInputIgnore()
      isMovingToBookRef.current = false

      const resolvedIdx = typeof idx === 'number' && !Number.isNaN(idx) ? idx : lastIdxRef.current
      const item = items.find((it) => String(it.id) === String(categoryId)) || items[resolvedIdx]
      if (!item || !onOpenActionRef.current) return
      onOpenActionRef.current(item, resolvedIdx, categoryId || item.id, stRef.current)
    },
    [items, clearSettle, killFloatTween, killScrollTween, clearMoveInputIgnore]
  )

  // Read CSS variables & initialize gsap.quickSetters
  useEffect(() => {
    const sectionEl = sectionRef.current
    if (!sectionEl || count === 0) return

    const syncDims = () => {
      const svh = getStableViewportHeight()
      const vw = window.innerWidth
      const spineW = readCssNum(sectionEl, '--bs-spine-w', 38)
      const gap = readCssNum(sectionEl, '--bs-gap', 6)
      const neighborRot = readCssNum(sectionEl, '--bs-neighbor-rot', 35)
      const farRot = readCssNum(sectionEl, '--bs-far-rot', 18)
      const openW = Math.min(Math.round(vw * 0.62), 250)
      const stageH = Math.min(Math.round(svh * 0.58), Math.max(290, svh - 295))
      const bookH = Math.max(250, stageH - 18)
      dimsRef.current = { spineW, openW, gap, height: bookH, neighborRot, farRot }
      setOpenWidth(openW)
      setBookHeight(bookH)
    }

    syncDims()

    trackSetterRef.current = trackRef.current
      ? gsap.quickSetter(trackRef.current, 'x', 'px')
      : null

    settersRef.current = Array.from({ length: count }, (_, i) => {
      const bookEl = bookElsRef.current[i]
      if (!bookEl) return null
      return {
        width: gsap.quickSetter(bookEl, 'width', 'px'),
        rotateY: gsap.quickSetter(bookEl, 'rotateY', 'deg'),
        scale: gsap.quickSetter(bookEl, 'scale'),
        z: gsap.quickSetter(bookEl, 'z', 'px'),
        zIndex: gsap.quickSetter(bookEl, 'zIndex'),
        coverBgOpacity: coverBgElsRef.current[i]
          ? gsap.quickSetter(coverBgElsRef.current[i], 'opacity')
          : null,
        coverContentOpacity: coverContentElsRef.current[i]
          ? gsap.quickSetter(coverContentElsRef.current[i], 'opacity')
          : null,
        ctaOpacity: ctaBtnElsRef.current[i]
          ? gsap.quickSetter(ctaBtnElsRef.current[i], 'opacity')
          : null,
        ctaZ: ctaBtnElsRef.current[i]
          ? gsap.quickSetter(ctaBtnElsRef.current[i], 'z', 'px')
          : null,
        playOpacity: playBtnElsRef.current[i]
          ? gsap.quickSetter(playBtnElsRef.current[i], 'opacity')
          : null,
        playZ: playBtnElsRef.current[i]
          ? gsap.quickSetter(playBtnElsRef.current[i], 'z', 'px')
          : null,
        spineOpacity: spineElsRef.current[i]
          ? gsap.quickSetter(spineElsRef.current[i], 'opacity')
          : null,
        overlayOpacity: overlayElsRef.current[i]
          ? gsap.quickSetter(overlayElsRef.current[i], 'opacity')
          : null,
      }
    })

    // Sync initial open book (matches initial controlledIndex / category query param if any)
    const startIdx = Math.min(Math.max(activeIndex, 0), Math.max(count - 1, 0))
    activeFloatRef.current = startIdx
    lastIdxRef.current = startIdx
    if (counterRef.current) {
      counterRef.current.textContent = `${String(startIdx + 1).padStart(2, '0')} / ${String(count).padStart(2, '0')}`
    }
    applyPose(startIdx)

    // Only recalculate dims on width/orientation change (never height-only address bar resizes)
    let lastW = window.innerWidth
    const onResize = () => {
      if (window.innerWidth === lastW) return
      lastW = window.innerWidth
      syncDims()
      applyPose(activeFloatRef.current)
    }
    const onOrientation = () => {
      lastW = window.innerWidth
      syncDims()
      applyPose(activeFloatRef.current)
    }
    window.addEventListener('resize', onResize, { passive: true })
    window.addEventListener('orientationchange', onOrientation, { passive: true })
    return () => {
      window.removeEventListener('resize', onResize)
      window.removeEventListener('orientationchange', onOrientation)
      clearSettle()
      killFloatTween()
      killScrollTween()
      clearMoveInputIgnore()
      isMovingToBookRef.current = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [count, itemsKey, id, applyPose, clearSettle, killFloatTween, killScrollTween, clearMoveInputIgnore])

  // Track visibility to toggle will-change: transform and pause dust particles off screen
  useEffect(() => {
    const el = sectionRef.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    const io = new IntersectionObserver(
      (entries) => setIsOnScreen(Boolean(entries[0]?.isIntersecting)),
      { rootMargin: '120px 0px' }
    )
    io.observe(el)
    return () => io.disconnect()
  }, [])

  // ONE ScrollTrigger per tab on mobile: pin=true, pinSpacing=true, scrub=true, snap=OFF
  // Distance: bookCount * 60svh (300svh for 5 books) from stored svh height.
  useEffect(() => {
    if (!layoutReady || reducedMotion || count <= 1 || !sectionRef.current || !pinRef.current) {
      if (stRef.current) {
        stRef.current.kill()
        stRef.current = null
      }
      return
    }

    const ctx = gsap.context(() => {
      stRef.current = ScrollTrigger.create({
        trigger: sectionRef.current,
        pin: pinRef.current,
        pinSpacing: true,
        start: 'top top',
        end: () => `+=${Math.round(getStableViewportHeight() * count * 0.6)}`,
        scrub: true,
        anticipatePin: 0,
        onUpdate: (self) => {
          if (draggingRef.current || syncingScrollRef.current || getIsNavigating()) return
          killFloatTween()
          const targetFloat = Math.min(Math.max(self.progress, 0), 1) * (count - 1)
          targetIdxRef.current = Math.round(targetFloat)
          applyPose(targetFloat)

          if (isMovingToBookRef.current) {
            clearSettle()
            return
          }

          clearSettle()
          settleTimerRef.current = window.setTimeout(() => {
            settleTimerRef.current = null
            if (!draggingRef.current && !syncingScrollRef.current && !getIsNavigating() && !isMovingToBookRef.current) {
              tweenFloatTo(Math.round(activeFloatRef.current), 0.25)
            }
          }, 150)
        },
        onRefresh: (self) => {
          if (self.progress <= 0.001 && lastIdxRef.current === 0) {
            applyPose(0)
          }
        },
      })
      if (lastIdxRef.current > 0 && stRef.current) {
        const initTarget = Math.max(
          0,
          Math.round(stRef.current.start + (stRef.current.end - stRef.current.start) * (lastIdxRef.current / (count - 1)))
        )
        syncingScrollRef.current = true
        window.scrollTo({ top: initTarget, behavior: 'instant' })
        window.requestAnimationFrame(() => {
          syncingScrollRef.current = false
        })
      }
    }, sectionRef)

    return () => {
      clearSettle()
      killFloatTween()
      killScrollTween()
      clearMoveInputIgnore()
      isMovingToBookRef.current = false
      ctx.revert()
      stRef.current = null
    }
  }, [layoutReady, reducedMotion, count, id, applyPose, killFloatTween, killScrollTween, clearMoveInputIgnore, clearSettle, tweenFloatTo])

  // "Back to shelf" listener (returns cleanly to exact open book on mobile too)
  useEffect(() => {
    const onReturnToShelf = (e) => {
      const targetId = e?.detail?.shelfId
      if (targetId && targetId !== id) return
      if (getIsNavigating()) return

      const targetIdx = typeof e?.detail?.index === 'number' ? e.detail.index : lastIdxRef.current
      const clamped = Math.min(Math.max(targetIdx, 0), Math.max(count - 1, 0))

      setIsNavigating(true)
      clearSettle()
      killFloatTween()
      killScrollTween()
      clearMoveInputIgnore()
      isMovingToBookRef.current = false
      applyPose(clamped)
      syncActiveIndex(clamped)

      const st = stRef.current
      if (st && count > 1) {
        const targetY = Math.max(0, Math.round(st.start + (st.end - st.start) * (clamped / (count - 1))))
        scrollToPosition(targetY, { immediate: true })
      } else if (sectionRef.current) {
        scrollToElement(sectionRef.current, { offset: -72, immediate: true })
      }
      if (returnTimerRef.current) window.clearTimeout(returnTimerRef.current)
      returnTimerRef.current = window.setTimeout(() => {
        returnTimerRef.current = null
        setIsNavigating(false)
      }, 120)
    }
    window.addEventListener('om-bookshelf-return', onReturnToShelf)
    return () => {
      window.removeEventListener('om-bookshelf-return', onReturnToShelf)
      if (returnTimerRef.current) {
        window.clearTimeout(returnTimerRef.current)
        returnTimerRef.current = null
      }
    }
  }, [id, count, applyPose, syncActiveIndex, clearSettle, killFloatTween, killScrollTween, clearMoveInputIgnore])

  // Passive horizontal swipe on the shelf (attached to pinRef because stage/track have pointer-events:none)
  useEffect(() => {
    const el = pinRef.current
    if (!el || count <= 1) return

    const onTouchStart = (e) => {
      if (e.target?.closest?.('[data-book-cta="true"], [data-book-play="true"], [data-bs-control="true"]')) {
        touchStateRef.current = null
        return
      }
      const t = e.touches[0]
      if (!t) return
      clearSettle()
      touchStateRef.current = {
        x: t.clientX,
        y: t.clientY,
        startTime: performance.now(),
        startFloat: activeFloatRef.current,
        intent: null,
      }
    }

    const onTouchMove = (e) => {
      const state = touchStateRef.current
      if (!state) return
      const t = e.touches[0]
      if (!t) return
      const dx = t.clientX - state.x
      const dy = t.clientY - state.y

      if (!state.intent) {
        state.intent = classifySwipeIntent(dx, dy)
        if (state.intent === 'horizontal') {
          draggingRef.current = true
          killFloatTween()
          killScrollTween()
          isMovingToBookRef.current = false
        }
      }

      if (state.intent === 'horizontal') {
        const dragStep = Math.max(110, dimsRef.current.openW * 0.65)
        applyPose(state.startFloat - dx / dragStep)
      }
    }

    const onTouchEnd = (e) => {
      const state = touchStateRef.current
      touchStateRef.current = null
      draggingRef.current = false
      if (!state || state.intent !== 'horizontal') return
      lastSwipeTsRef.current = performance.now()

      const t = e.changedTouches[0]
      if (!t) {
        tweenFloatTo(Math.round(activeFloatRef.current), 0.25)
        return
      }
      const dx = t.clientX - state.x
      const dt = Math.max(16, performance.now() - state.startTime)
      const velocity = dx / dt
      const baseIdx = Math.round(state.startFloat)
      let targetIdx = baseIdx
      if (dx < -40 || velocity < -0.35) {
        targetIdx = Math.min(count - 1, baseIdx + 1)
      } else if (dx > 40 || velocity > 0.35) {
        targetIdx = Math.max(0, baseIdx - 1)
      } else {
        targetIdx = Math.round(activeFloatRef.current)
      }
      // Tween visuals forward from the dragged pose, then sync ScrollTrigger offset cleanly (no snap-back)
      killFloatTween()
      targetIdxRef.current = targetIdx
      const syncScroll = () => {
        const st = stRef.current
        if (!st || count <= 1) return
        const targetY = Math.max(0, Math.round(st.start + (st.end - st.start) * (targetIdx / (count - 1))))
        if (Math.abs(window.scrollY - targetY) > 2) {
          syncingScrollRef.current = true
          window.scrollTo({ top: targetY, behavior: 'instant' })
          window.requestAnimationFrame(() => {
            syncingScrollRef.current = false
          })
        }
      }
      if (reducedMotion) {
        applyPose(targetIdx)
        syncScroll()
        return
      }
      const proxy = { val: activeFloatRef.current }
      floatTweenRef.current = gsap.to(proxy, {
        val: targetIdx,
        duration: 0.28,
        ease: 'power2.out',
        onUpdate: () => applyPose(proxy.val),
        onComplete: () => {
          floatTweenRef.current = null
          applyPose(targetIdx)
          syncScroll()
        },
      })
    }

    const onTouchCancel = () => {
      const wasDragging = draggingRef.current
      touchStateRef.current = null
      draggingRef.current = false
      if (wasDragging) tweenFloatTo(Math.round(activeFloatRef.current), 0.22)
    }

    el.addEventListener('touchstart', onTouchStart, { passive: true })
    el.addEventListener('touchmove', onTouchMove, { passive: true })
    el.addEventListener('touchend', onTouchEnd, { passive: true })
    el.addEventListener('touchcancel', onTouchCancel, { passive: true })
    return () => {
      el.removeEventListener('touchstart', onTouchStart)
      el.removeEventListener('touchmove', onTouchMove)
      el.removeEventListener('touchend', onTouchEnd)
      el.removeEventListener('touchcancel', onTouchCancel)
    }
  }, [count, reducedMotion, applyPose, killFloatTween, killScrollTween, clearSettle, tweenFloatTo])

  // Single delegated pointer handler: elementsFromPoint -> 6px spine rect -> 24px closest spine center
  const handleShelfPointerDown = useCallback((e) => {
    const startedOnControl = Boolean(
      e.target?.closest?.('[data-book-cta="true"], [data-book-play="true"], [data-bs-control="true"], [data-open-cover="true"]')
    )
    spinePointerRef.current = {
      x: e.clientX,
      y: e.clientY,
      pointerId: e.pointerId,
      ignored: startedOnControl,
    }
  }, [])

  const handleShelfPointerCancel = useCallback(() => {
    spinePointerRef.current = null
  }, [])

  const handleShelfPointerUp = useCallback(
    (e) => {
      const down = spinePointerRef.current
      spinePointerRef.current = null
      if (!down || down.pointerId !== e.pointerId || down.ignored) return
      if (performance.now() - lastSwipeTsRef.current < 250) return
      if (Math.hypot(e.clientX - down.x, e.clientY - down.y) > 12) return

      const { clientX, clientY } = e
      // 1) Check elementsFromPoint for the first closed element with data-book-index
      let targetIdx = null
      if (typeof document.elementsFromPoint === 'function') {
        const stack = document.elementsFromPoint(clientX, clientY)
        for (const el of stack) {
          if (el.closest?.('[data-book-cta="true"], [data-book-play="true"], [data-bs-control="true"], [data-open-cover="true"]')) {
            return
          }
          const idxAttr = el.getAttribute?.('data-book-index')
          if (idxAttr !== null && idxAttr !== undefined) {
            const candidate = Number(idxAttr)
            const bookNode = bookElsRef.current[candidate]
            if (!Number.isNaN(candidate) && bookNode?.dataset?.isOpen !== 'true') {
              targetIdx = candidate
              break
            }
          }
        }
      }

      // 2) Fallback: closed spine rect with 6px tolerance
      if (targetIdx === null) {
        const hits = []
        for (let i = 0; i < count; i++) {
          const bookEl = bookElsRef.current[i]
          const spineEl = spineElsRef.current[i]
          if (!bookEl || !spineEl || bookEl.dataset?.isOpen === 'true') continue
          const face = spineEl.querySelector('.bs-spine-lift') || spineEl
          const r = face.getBoundingClientRect()
          if (clientX >= r.left - 6 && clientX <= r.right + 6 && clientY >= r.top - 6 && clientY <= r.bottom + 6) {
            hits.push({ idx: i, z: parseFloat(bookEl.style.zIndex || '0') })
          }
        }
        if (hits.length > 0) {
          hits.sort((a, b) => b.z - a.z)
          targetIdx = hits[0].idx
        }
      }

      // 3) Fallback: closest closed spine center within 24px horizontally (within spine vertical bounds)
      if (targetIdx === null) {
        let bestDist = 24
        for (let i = 0; i < count; i++) {
          const bookEl = bookElsRef.current[i]
          const spineEl = spineElsRef.current[i]
          if (!bookEl || !spineEl || bookEl.dataset?.isOpen === 'true') continue
          const face = spineEl.querySelector('.bs-spine-lift') || spineEl
          const r = face.getBoundingClientRect()
          if (clientY < r.top - 6 || clientY > r.bottom + 6) continue
          const dist = Math.abs(clientX - (r.left + r.width / 2))
          if (dist <= bestDist) {
            bestDist = dist
            targetIdx = i
          }
        }
      }

      if (targetIdx !== null) {
        spineTapTsRef.current = performance.now()
        openBook(targetIdx)
      }
    },
    [count, openBook]
  )

  const handleKeyDown = (e) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault()
      openBook(targetIdxRef.current + 1)
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault()
      openBook(targetIdxRef.current - 1)
    } else if (e.key === 'Home') {
      e.preventDefault()
      openBook(0)
    } else if (e.key === 'End') {
      e.preventDefault()
      openBook(count - 1)
    }
  }

  if (count === 0) {
    return (
      <section id={id} className="w-full py-12 text-center bg-transparent">
        <p style={{ color: 'var(--champagne)' }} className="font-['Poppins'] text-base">
          No categories available yet.
        </p>
      </section>
    )
  }

  return (
    <section
      id={id}
      ref={sectionRef}
      tabIndex={0}
      data-inview={isOnScreen ? 'true' : 'false'}
      data-mobile-bookshelf="true"
      onKeyDown={handleKeyDown}
      aria-label={title}
      style={MOBILE_BS_VARS}
      className="relative z-10 w-full bg-transparent overflow-x-clip isolate focus:outline-none"
    >
      <style>{`
        @keyframes bsDustDrift {
          0%, 100% { transform: translate3d(0, 0, 0); opacity: 0.25; }
          50% { transform: translate3d(5px, -14px, 0); opacity: 0.7; }
        }
        .bs-mobile-stage {
          height: 58vh;
          perspective: var(--bs-perspective, 900px);
          transform-style: preserve-3d;
          -webkit-transform-style: preserve-3d;
        }
        @supports (height: 100svh) {
          .bs-mobile-stage {
            height: min(var(--bs-stage-height, 58svh), calc(100svh - 295px));
          }
        }
        .bs-spine-btn {
          background: transparent;
          border: 0;
          cursor: pointer;
        }
        .bs-spine-btn:focus-visible {
          outline: none;
        }
        .bs-spine-btn:focus-visible .bs-spine-lift {
          outline: 2px solid var(--gold);
          outline-offset: 2px;
        }
        .bs-spine-lift {
          transition: transform 0.2s ease-out;
        }
        .bs-spine-tooltip {
          opacity: 0;
          transform: translate(-50%, -100%) translateY(0px);
          transition: opacity 0.2s ease-out, transform 0.2s ease-out;
          pointer-events: none;
        }
        .bs-spine-btn:focus-visible .bs-spine-tooltip {
          opacity: 1;
          transform: translate(-50%, -100%) translateY(-8px);
        }
        @media (hover: hover) and (pointer: fine) {
          .bs-spine-btn:hover .bs-spine-lift {
            transform: translateY(-8px);
          }
          .bs-spine-btn:hover .bs-spine-tooltip {
            opacity: 1;
            transform: translate(-50%, -100%) translateY(-8px);
          }
        }
        @media (prefers-reduced-motion: reduce) {
          .bs-spine-lift {
            transition: none;
          }
          .bs-spine-tooltip {
            transition: opacity 0.15s ease-out;
          }
          .bs-spine-btn:hover .bs-spine-lift {
            transform: none;
          }
        }
      `}</style>

      <div
        ref={pinRef}
        onPointerDown={handleShelfPointerDown}
        onPointerUp={handleShelfPointerUp}
        onPointerCancel={handleShelfPointerCancel}
        style={{ touchAction: 'pan-y pinch-zoom' }}
        className="h-svh-screen touch-pan-y-pinch w-full relative flex flex-col justify-between pt-[72px] pb-[78px] px-4 overflow-x-clip"
      >
        {/* ── Light Background: soft spotlight + 12 dust particles (pointer-events: none, z-0) ── */}
        <div
          aria-hidden="true"
          data-bs-bg="spotlight"
          className="absolute inset-0 z-0 pointer-events-none overflow-hidden"
        >
          <div
            className="absolute inset-0"
            style={{
              background:
                'radial-gradient(ellipse 68% 42% at 50% 18%, var(--glow) 0%, transparent 72%), radial-gradient(ellipse 90% 80% at 50% 55%, transparent 50%, rgba(16, 16, 16, 0.72) 100%)',
              opacity: 0.45,
            }}
          />
          <div data-bs-dust="true" className="absolute inset-0">
            {MOBILE_BS_DUST.map((p) => (
              <span
                key={p.id}
                style={{
                  position: 'absolute',
                  left: p.left,
                  top: p.top,
                  width: `${p.size}px`,
                  height: `${p.size}px`,
                  borderRadius: '9999px',
                  backgroundColor: 'var(--champagne)',
                  opacity: p.opacity,
                  animation: reducedMotion
                    ? 'none'
                    : `bsDustDrift ${p.duration} ease-in-out ${p.delay} infinite`,
                  animationPlayState: isOnScreen && !reducedMotion ? 'running' : 'paused',
                }}
              />
            ))}
          </div>
        </div>

        {/* ── Title & Subtitle (always above background and safely below fixed 64px header) ── */}
        <div className="text-center px-2 relative z-20 shrink-0">
          <div className="inline-flex items-center justify-center gap-3 mb-1.5">
            <span style={{ backgroundColor: 'var(--gold)' }} className="h-px w-8 opacity-80" />
            <h2
              style={{ color: 'var(--champagne)' }}
              className="font-['Playfair_Display'] text-lg uppercase tracking-[0.2em] font-bold"
            >
              {title}
            </h2>
            <span style={{ backgroundColor: 'var(--gold)' }} className="h-px w-8 opacity-80" />
          </div>
          <p style={{ color: 'var(--text)', opacity: 0.72 }} className="font-['Poppins'] text-xs tracking-wide">
            {subtitle}
          </p>
        </div>

        {/* ── 3D Perspective Stage (NO overflow:hidden, NO filter, NO opacity<1 between stage & books) ── */}
        <div
          ref={stageRef}
          className="bs-mobile-stage touch-pan-y-pinch relative z-10 w-full flex-1 min-h-0 flex flex-col items-center justify-center select-none pointer-events-none"
          style={{
            touchAction: 'pan-y pinch-zoom',
          }}
        >
          <div
            ref={trackRef}
            style={{
              height: `${bookHeight}px`,
              gap: '6px',
              transformStyle: 'preserve-3d',
              WebkitTransformStyle: 'preserve-3d',
              willChange: isOnScreen ? 'transform' : 'auto',
            }}
            className="flex shrink-0 items-center justify-center select-none pointer-events-none"
          >
            {items.map((item, idx) => {
              const isOpen = idx === activeIndex
              const palette = SPINE_PALETTE[idx % SPINE_PALETTE.length]
              const cover = toWebPThumb(item.coverUrl, 600)
              const isLeft = idx < activeIndex

              return (
                <div
                  key={item.id}
                  ref={(el) => {
                    bookElsRef.current[idx] = el
                  }}
                  data-category-id={item.id}
                  data-book-index={idx}
                  data-is-open={isOpen ? 'true' : 'false'}
                  style={{
                    width: '38px',
                    height: `${bookHeight}px`,
                    transformStyle: 'preserve-3d',
                    WebkitTransformStyle: 'preserve-3d',
                    backfaceVisibility: 'hidden',
                    WebkitBackfaceVisibility: 'hidden',
                    willChange: isOnScreen ? 'transform, width' : 'auto',
                  }}
                  className="bookshelf-book touch-pan-y-pinch relative shrink-0 pointer-events-none"
                >
                  {/* Visible 10px 3D Side Edge */}
                  <div
                    aria-hidden="true"
                    style={{
                      width: 'var(--bs-edge-w)',
                      backgroundColor: palette.edge,
                      borderColor: palette.border,
                      [isLeft ? 'left' : 'right']: 0,
                      transformOrigin: isLeft ? 'left center' : 'right center',
                      transform: isLeft
                        ? 'translateZ(7px) rotateY(90deg)'
                        : 'translateZ(7px) rotateY(-90deg)',
                      backfaceVisibility: 'hidden',
                      WebkitBackfaceVisibility: 'hidden',
                    }}
                    className="absolute inset-y-1 border-y pointer-events-none"
                  />

                  {/* Back Face (-7px) */}
                  <div
                    aria-hidden="true"
                    style={{
                      backgroundColor: 'var(--bg)',
                      transform: 'translateZ(-7px) rotateY(180deg)',
                      backfaceVisibility: 'hidden',
                      WebkitBackfaceVisibility: 'hidden',
                      border: `1px solid ${palette.border}`,
                    }}
                    className="absolute inset-0 rounded-xl pointer-events-none"
                  />

                  {/* Front Face (+7px): unflattened preserve-3d so button lives inside the front face */}
                  <div
                    data-book-face="true"
                    style={{
                      transform: 'translateZ(7px)',
                      transformStyle: 'preserve-3d',
                      WebkitTransformStyle: 'preserve-3d',
                      backfaceVisibility: 'hidden',
                      WebkitBackfaceVisibility: 'hidden',
                    }}
                    className="absolute inset-0"
                  >
                    {/* Inner clipped photo wrapper carries border-radius & overflow:hidden */}
                    <div
                      style={{
                        transform: 'translateZ(0px)',
                        backfaceVisibility: 'hidden',
                        WebkitBackfaceVisibility: 'hidden',
                        backgroundColor: isOpen ? 'var(--bg)' : palette.bg,
                        borderColor: isOpen ? 'var(--gold)' : palette.border,
                        boxShadow: isOpen
                          ? '0 22px 44px rgba(0, 0, 0, 0.72), 0 0 24px var(--glow)'
                          : `${isLeft ? '-6px' : '6px'} 0 0 ${palette.edge}, 0 14px 28px rgba(0, 0, 0, 0.55)`,
                      }}
                      className="absolute inset-0 rounded-xl border overflow-hidden pointer-events-none"
                    >
                      {/* Brightness dimming overlay (opacity driven by activeFloat, no animated filter) */}
                      <div
                        ref={(el) => {
                          overlayElsRef.current[idx] = el
                        }}
                        aria-hidden="true"
                        style={{ backgroundColor: 'var(--bg)', opacity: 0 }}
                        className="absolute inset-0 pointer-events-none z-20"
                      />

                      {/* Front cover photo & gradient */}
                      <div
                        ref={(el) => {
                          coverBgElsRef.current[idx] = el
                        }}
                        aria-hidden="true"
                        style={{ backgroundColor: 'var(--bg)', opacity: idx === 0 ? 1 : 0 }}
                        className="absolute inset-0 z-30 pointer-events-none"
                      >
                        {cover ? (
                          <img
                            src={cover}
                            alt={item.label}
                            loading={idx === 0 ? 'eager' : 'lazy'}
                            decoding="async"
                            width={openWidth}
                            height={bookHeight}
                            className="absolute inset-0 w-full h-full object-cover pointer-events-none"
                            draggable={false}
                          />
                        ) : (
                          <div style={{ backgroundColor: 'var(--card)' }} className="absolute inset-0 pointer-events-none" />
                        )}
                        <div
                          className="absolute inset-0 pointer-events-none"
                          style={{
                            background:
                              'linear-gradient(to top, var(--bg) 0%, rgba(16,16,16,0.82) 34%, rgba(16,16,16,0.16) 66%, transparent 100%)',
                          }}
                        />
                      </div>
                    </div>

                    {/* Closed Spine Face Button (real <button>, +6px hit padding, vertical title, tooltip) */}
                    <button
                      ref={(el) => {
                        spineElsRef.current[idx] = el
                      }}
                      type="button"
                      data-spine-btn="true"
                      data-category-id={item.id}
                      data-book-index={idx}
                      tabIndex={isOpen ? -1 : 0}
                      aria-hidden={isOpen ? 'true' : undefined}
                      aria-label={`Open ${item.label}`}
                      onMouseEnter={() => {
                        if (onBookHover) onBookHover(item, idx)
                      }}
                      onClick={(e) => {
                        e.stopPropagation()
                        if (performance.now() - lastSwipeTsRef.current < 250) return
                        if (performance.now() - spineTapTsRef.current < 400) return
                        openBook(idx)
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault()
                          e.stopPropagation()
                          openBook(idx)
                        }
                      }}
                      style={{
                        position: 'absolute',
                        inset: '-6px',
                        padding: '6px',
                        backfaceVisibility: 'hidden',
                        WebkitBackfaceVisibility: 'hidden',
                        transform: 'translateZ(2px)',
                        opacity: idx === 0 ? 0 : 1,
                        visibility: idx === 0 ? 'hidden' : 'visible',
                        pointerEvents: idx === 0 ? 'none' : 'auto',
                        touchAction: 'manipulation',
                      }}
                      className="bs-spine-btn z-20"
                    >
                      <span
                        aria-hidden="true"
                        style={{
                          backgroundColor: 'var(--card)',
                          borderColor: 'var(--gold)',
                          color: 'var(--champagne)',
                          position: 'absolute',
                          left: '50%',
                          top: '-2px',
                        }}
                        className="bs-spine-tooltip px-2.5 py-1 rounded-md border text-[10px] font-['Poppins'] font-semibold whitespace-nowrap shadow-lg z-50"
                      >
                        {item.label}
                      </span>
                      <span
                        style={{
                          backgroundColor: palette.bg,
                        }}
                        className="bs-spine-lift relative w-full h-full rounded-[11px] overflow-hidden flex flex-col items-center justify-between py-4 px-1"
                      >
                        <span
                          aria-hidden="true"
                          style={{
                            background: 'linear-gradient(to right, rgba(255,255,240,0.22), transparent 45%)',
                          }}
                          className="absolute inset-y-0 left-0 w-3 pointer-events-none"
                        />
                        <span
                          style={{ color: palette.num }}
                          className="font-['Poppins'] text-[10px] font-bold tabular-nums tracking-wider relative z-10 pointer-events-none"
                        >
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                        <span
                          style={{
                            color: palette.text,
                            writingMode: 'vertical-rl',
                            transform: 'rotate(180deg)',
                          }}
                          className="font-['Poppins'] text-[10px] font-bold tracking-[0.14em] uppercase whitespace-nowrap truncate max-h-[220px] relative z-10 pointer-events-none"
                        >
                          {item.label}
                        </span>
                        <span style={{ backgroundColor: palette.num }} className="w-3.5 h-px opacity-60 relative z-10 pointer-events-none" />
                      </span>
                    </button>

                    {/* Open Front Cover Layer (badge, title, count, play & 48px CTA INSIDE front face) */}
                    <div
                      ref={(el) => {
                        coverElsRef.current[idx] = el
                      }}
                      style={{
                        transformStyle: 'preserve-3d',
                        WebkitTransformStyle: 'preserve-3d',
                        transform: 'translateZ(6px)',
                        backfaceVisibility: 'hidden',
                        WebkitBackfaceVisibility: 'hidden',
                      }}
                      className="absolute inset-0 z-30"
                    >
                      <div
                        ref={(el) => {
                          coverContentElsRef.current[idx] = el
                        }}
                        style={{ opacity: idx === 0 ? 1 : 0 }}
                        className="absolute inset-0 flex flex-col justify-between pointer-events-none"
                      >
                        <div className="flex items-center justify-between p-3.5">
                          <span
                            style={{
                              borderColor: 'var(--gold)',
                              color: 'var(--champagne)',
                              backgroundColor: 'rgba(16, 16, 16, 0.85)',
                            }}
                            className="px-2.5 py-0.5 rounded-full text-[11px] font-['Poppins'] font-bold tabular-nums border"
                          >
                            {String(idx + 1).padStart(2, '0')}
                          </span>
                          {showFormatBadge &&
                            (item.isWide ? (
                              <span
                                style={{
                                  borderColor: 'var(--gold)',
                                  color: 'var(--gold)',
                                  backgroundColor: 'rgba(16, 16, 16, 0.88)',
                                }}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-['Poppins'] font-bold uppercase tracking-wider border"
                              >
                                <Film size={11} />
                                <span>16:9</span>
                              </span>
                            ) : (
                              <span
                                style={{
                                  borderColor: 'var(--border)',
                                  color: 'var(--champagne)',
                                  backgroundColor: 'rgba(16, 16, 16, 0.86)',
                                }}
                                className="px-2 py-0.5 rounded-md text-[10px] font-['Poppins'] font-bold uppercase tracking-wider border"
                              >
                                9:16 Reel
                              </span>
                            ))}
                        </div>

                        <div className="px-3.5 pb-[76px] flex flex-col gap-1 mt-auto">
                          <span
                            style={{
                              borderColor: 'var(--gold)',
                              color: 'var(--champagne)',
                              backgroundColor: 'rgba(16, 16, 16, 0.78)',
                            }}
                            className="self-start px-2 py-0.5 rounded-full border text-[10px] font-['Poppins'] font-semibold uppercase tracking-[0.14em]"
                          >
                            {item.badge || (item.isWide ? 'Demo Film' : 'Collection')}
                          </span>
                          <h3
                            style={{ color: 'var(--champagne)' }}
                            className="font-['Playfair_Display'] text-lg font-bold leading-tight"
                          >
                            {item.label}
                          </h3>
                          <p style={{ color: 'var(--text)', opacity: 0.82 }} className="font-['Poppins'] text-xs">
                            {item.countText}
                          </p>
                        </div>
                      </div>

                      {/* Play Button (Video Department only, inside front face) */}
                      {showPlayIcon && (
                        <button
                          key={`mplay-${item.id}`}
                          ref={(el) => {
                            playBtnElsRef.current[idx] = el
                          }}
                          type="button"
                          data-book-play="true"
                          data-category-id={item.id}
                          data-book-index={idx}
                          data-active={idx === 0 ? 'true' : 'false'}
                          tabIndex={isOpen ? 0 : -1}
                          aria-label={`Play ${item.label}`}
                          onClick={(e) => {
                            e.stopPropagation()
                            triggerOpen(item.id, idx)
                          }}
                          style={{
                            position: 'absolute',
                            left: '50%',
                            top: '40%',
                            width: '52px',
                            height: '52px',
                            marginLeft: '-26px',
                            marginTop: '-26px',
                            transform: 'translateZ(16px)',
                            opacity: idx === 0 ? 1 : 0,
                            visibility: idx === 0 ? 'visible' : 'hidden',
                            pointerEvents: idx === 0 ? 'auto' : 'none',
                            borderRadius: '9999px',
                          }}
                          className="bookshelf-play-btn cursor-pointer"
                        >
                          <span className="bookshelf-play-inner">
                            <Play size={22} className="fill-current ml-0.5" />
                          </span>
                        </button>
                      )}

                      {/* Raised 48px "Open Album" / "Watch Videos" CTA INSIDE the front face */}
                      <button
                        key={`mcta-${item.id}`}
                        ref={(el) => {
                          ctaBtnElsRef.current[idx] = el
                        }}
                        type="button"
                        data-book-cta="true"
                        data-category-id={item.id}
                        data-book-index={idx}
                        data-active={idx === 0 ? 'true' : 'false'}
                        tabIndex={isOpen ? 0 : -1}
                        aria-label={showPlayIcon ? `Watch videos: ${item.label}` : `Open album: ${item.label}`}
                        onClick={(e) => {
                          e.stopPropagation()
                          triggerOpen(item.id, idx)
                        }}
                        style={{
                          position: 'absolute',
                          left: '14px',
                          right: '14px',
                          bottom: '14px',
                          height: '48px',
                          minHeight: '48px',
                          borderRadius: '9999px',
                          transform: 'translateZ(16px)',
                          opacity: idx === 0 ? 1 : 0,
                          visibility: idx === 0 ? 'visible' : 'hidden',
                          pointerEvents: idx === 0 ? 'auto' : 'none',
                        }}
                        className="bookshelf-cta-btn cursor-pointer font-['Poppins'] font-semibold text-xs"
                      >
                        <span className="bookshelf-cta-inner px-4">
                          <span aria-hidden="true" className="bookshelf-cta-shine" />
                          <span className="relative z-10 inline-flex items-center justify-center gap-2">
                            <span className="bookshelf-cta-icon">
                              {showPlayIcon ? <Play size={14} className="fill-current" /> : <ArrowRight size={15} />}
                            </span>
                            <span className="truncate">{item.ctaLabel || ctaLabel}</span>
                          </span>
                        </span>
                      </button>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>

          {/* Thin Gold Floor Line */}
          <div
            aria-hidden="true"
            className="relative w-full max-w-xs mx-auto mt-3 h-px pointer-events-none"
          >
            <div
              className="w-full h-full"
              style={{
                background:
                  'linear-gradient(90deg, transparent 0%, var(--gold) 50%, transparent 100%)',
                opacity: 0.65,
              }}
            />
          </div>
        </div>

        {/* ── Bottom Controls: Prev/Next Arrows, Dots & Counter ── */}
        <div data-bs-control="true" className="relative z-20 shrink-0 flex flex-wrap items-center justify-center gap-2 pt-2">
          <button
            type="button"
            onClick={() => selectBook(activeIndex - 1)}
            disabled={activeIndex === 0}
            aria-label="Previous book"
            style={{
              backgroundColor: 'var(--card)',
              borderColor: 'var(--border)',
              color: 'var(--gold)',
            }}
            className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-full border flex items-center justify-center disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer shrink-0"
          >
            <ChevronLeft size={18} />
          </button>

          <div className="flex items-center gap-0">
            {items.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                onClick={() => selectBook(idx)}
                aria-label={`Select ${item.label}`}
                className="min-w-[30px] min-h-[44px] flex items-center justify-center rounded-full cursor-pointer"
              >
                <span
                  style={{
                    backgroundColor: idx === activeIndex ? 'var(--gold)' : 'var(--border)',
                  }}
                  className={`h-2 rounded-full transition-transform duration-200 ${idx === activeIndex ? 'w-6' : 'w-2'
                    }`}
                />
              </button>
            ))}
          </div>

          <span
            ref={counterRef}
            style={{ color: 'var(--gold)' }}
            className="font-['Poppins'] text-xs font-semibold tracking-widest tabular-nums shrink-0"
          >
            {`${String(activeIndex + 1).padStart(2, '0')} / ${String(count).padStart(2, '0')}`}
          </span>

          <button
            type="button"
            onClick={() => selectBook(activeIndex + 1)}
            disabled={activeIndex === count - 1}
            aria-label="Next book"
            style={{
              backgroundColor: 'var(--card)',
              borderColor: 'var(--border)',
              color: 'var(--gold)',
            }}
            className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-full border flex items-center justify-center disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer shrink-0"
          >
            <ChevronRight size={18} />
          </button>
        </div>
      </div>
    </section>
  )
}

function DesktopBookshelf3D({
  id = 'bookshelf-3d',
  title = 'COLLECTIONS',
  subtitle = 'Scroll or tap a book to explore',
  items = [],
  activeIndex: controlledIndex,
  onActiveChange,
  onOpenAction,
  showPlayIcon = true,
  showFormatBadge = true,
  ctaLabel = 'Watch Videos',
  desktopHeight = 500,
  onBookHover,
}) {
  const sectionRef = useRef(null)
  const shelfStageRef = useRef(null)
  const trackRef = useRef(null)
  const bookElsRef = useRef([])
  const coverElsRef = useRef([])
  const coverBgElsRef = useRef([])
  const coverContentElsRef = useRef([])
  const ctaBtnElsRef = useRef([])
  const playBtnElsRef = useRef([])
  const spineElsRef = useRef([])
  const overlayElsRef = useRef([])
  const settersRef = useRef([])
  const trackSetterRef = useRef(null)
  const stRef = useRef(null)
  const activeFloatRef = useRef(0)
  const lastReportedIdxRef = useRef(0)
  const targetIdxRef = useRef(0)
  const lenisMovingRef = useRef(false)
  const stageAtRestRef = useRef(true)
  const entryTweenRef = useRef(null)
  const touchStateRef = useRef(null)
  const isMovingToBookRef = useRef(false)
  const scrollTweenRef = useRef(null)
  const floatTweenRef = useRef(null)
  const moveCompleteTimerRef = useRef(null)
  const moveIdRef = useRef(0)
  const moveIgnoreCleanupRef = useRef(null)
  const moveIgnoreTimerRef = useRef(null)
  const spinePointerRef = useRef(null)
  const spineTapTsRef = useRef(0)
  const isNavigatingToAlbumRef = useRef(false)
  const lastActionTsRef = useRef(0)
  const hasPlayedEntryRef = useRef(false)
  const pointerDownRef = useRef(null)
  const onActiveChangeRef = useRef(onActiveChange)
  const onOpenActionRef = useRef(onOpenAction)
  const isControlledRef = useRef(controlledIndex !== undefined)
  const activeIndexRef = useRef(0)

  useEffect(() => {
    onActiveChangeRef.current = onActiveChange
    onOpenActionRef.current = onOpenAction
    isControlledRef.current = controlledIndex !== undefined
  })

  const { layoutReady, entryRevealReady } = useStartup()

  const [internalIndex, setInternalIndex] = useState(0)
  const [viewportMode, setViewportMode] = useState(getViewportMode)
  const [isOnScreen, setIsOnScreen] = useState(false)
  const [reducedMotion, setReducedMotion] = useState(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false
  )
  const [isTouch, setIsTouch] = useState(() => isTouchDevice())

  const count = items.length
  const itemsKey = items.map((it) => it.id).join('|')
  const activeIndex = useMemo(() => {
    const raw = controlledIndex !== undefined ? controlledIndex : internalIndex
    if (count === 0) return 0
    return Math.min(Math.max(raw, 0), count - 1)
  }, [controlledIndex, internalIndex, count])

  useEffect(() => {
    activeIndexRef.current = activeIndex
  }, [activeIndex])

  const setActive = useCallback(
    (nextIdx) => {
      const clamped = Math.min(Math.max(nextIdx, 0), Math.max(count - 1, 0))
      if (!isControlledRef.current) {
        setInternalIndex(clamped)
      }
      if (onActiveChangeRef.current) {
        onActiveChangeRef.current(clamped)
      }
    },
    [count]
  )

  const isMobile = viewportMode === 'mobile'
  const isTablet = viewportMode === 'tablet'

  const dims = useMemo(() => {
    if (isMobile) {
      return { spineW: 40, openW: 220, height: 370, gap: 6 }
    }
    if (isTablet) {
      return { spineW: 52, openW: 290, height: Math.min(desktopHeight, 440), gap: 10 }
    }
    return { spineW: 64, openW: 340, height: desktopHeight, gap: 12 }
  }, [isMobile, isTablet, desktopHeight])

  // Apply continuous float pose directly to DOM via gsap.quickSetter (zero React re-renders)
  const applyFloatPose = useCallback(
    (activeFloat) => {
      if (count === 0) return
      activeFloatRef.current = activeFloat

      const widths = new Array(count)
      let totalW = Math.max(0, count - 1) * dims.gap

      for (let i = 0; i < count; i++) {
        const d = i - activeFloat
        const pose = computeBookPose(d, dims)
        widths[i] = pose.width
        totalW += pose.width

        const s = settersRef.current[i]
        if (s) {
          s.width(pose.width)
          s.rotateY(pose.rotateY)
          s.scale(pose.scale)
          s.z(pose.translateZ)
          s.zIndex(pose.zIndex)
          if (s.coverBgOpacity) s.coverBgOpacity(pose.coverOpacity)
          if (s.coverContentOpacity) s.coverContentOpacity(pose.coverOpacity)
          if (s.ctaOpacity) s.ctaOpacity(pose.coverOpacity)
          if (s.ctaZ) s.ctaZ(pose.buttonZ)
          if (s.playOpacity) s.playOpacity(pose.coverOpacity)
          if (s.playZ) s.playZ(pose.buttonZ)
          if (s.spineOpacity) s.spineOpacity(pose.spineOpacity)
          if (s.overlayOpacity) s.overlayOpacity(pose.overlayOpacity)
        }

        // Same visibility & pointer-events calculation in the single onUpdate frame:
        // - Cover face & text visible when coverOpacity > 0 (hidden when 0)
        // - Cover face receives pointer events when abs(d) < 0.5; neighbor spines otherwise
        // - Open book button(s) receive pointer events strictly when abs(d) < 0.35
        const absD = Math.abs(d)
        const isCoverVisible = pose.coverOpacity > 0.001
        const isCenterBook = absD < 0.5
        const isCtaClickable = absD < 0.35

        const coverEl = coverElsRef.current[i]
        if (coverEl) {
          coverEl.style.pointerEvents = isCenterBook ? 'auto' : 'none'
          coverEl.style.visibility = isCoverVisible ? 'visible' : 'hidden'
          coverEl.dataset.openCover = isCenterBook ? 'true' : 'false'
        }
        const ctaBtn = ctaBtnElsRef.current[i]
        if (ctaBtn) {
          ctaBtn.style.pointerEvents = isCtaClickable ? 'auto' : 'none'
          ctaBtn.style.visibility = isCoverVisible ? 'visible' : 'hidden'
          ctaBtn.dataset.active = isCtaClickable ? 'true' : 'false'
        }
        const playBtn = playBtnElsRef.current[i]
        if (playBtn) {
          playBtn.style.pointerEvents = isCtaClickable ? 'auto' : 'none'
          playBtn.style.visibility = isCoverVisible ? 'visible' : 'hidden'
          playBtn.dataset.active = isCtaClickable ? 'true' : 'false'
        }
        const spineEl = spineElsRef.current[i]
        if (spineEl) {
          spineEl.style.pointerEvents = isCenterBook ? 'none' : 'auto'
          spineEl.style.visibility = pose.spineOpacity > 0.001 ? 'visible' : 'hidden'
          spineEl.tabIndex = isCenterBook ? -1 : 0
          spineEl.setAttribute('aria-hidden', isCenterBook ? 'true' : 'false')
        }
        const bookEl = bookElsRef.current[i]
        if (bookEl) {
          bookEl.dataset.isOpen = isCenterBook ? 'true' : 'false'
        }
      }

      // Keep the activeFloat book centered in the viewport
      const i0 = Math.min(Math.max(Math.floor(activeFloat), 0), count - 1)
      const i1 = Math.min(count - 1, i0 + 1)
      const frac = activeFloat - i0

      let prefix0 = 0
      for (let j = 0; j < i0; j++) prefix0 += widths[j] + dims.gap
      const center0 = prefix0 + widths[i0] / 2

      let prefix1 = 0
      for (let j = 0; j < i1; j++) prefix1 += widths[j] + dims.gap
      const center1 = prefix1 + widths[i1] / 2

      const activeCenter = lerp(center0, center1, frac)
      const trackOffsetX = totalW / 2 - activeCenter

      if (trackSetterRef.current) {
        trackSetterRef.current(trackOffsetX)
      }

      const rounded = Math.round(activeFloat)
      if (rounded !== lastReportedIdxRef.current) {
        lastReportedIdxRef.current = rounded
        setActive(rounded)
      }
    },
    [count, dims, setActive]
  )

  // Listen for viewport resize & reduced-motion changes (debounced refresh handled globally)
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const onMqChange = (e) => setReducedMotion(e.matches)
    mq.addEventListener('change', onMqChange)

    const pointerMq = window.matchMedia('(pointer: coarse)')
    const onPointerChange = (e) => setIsTouch(e.matches)
    pointerMq.addEventListener('change', onPointerChange)

    const onResize = () => {
      setViewportMode(getViewportMode())
    }
    window.addEventListener('resize', onResize, { passive: true })

    return () => {
      mq.removeEventListener('change', onMqChange)
      pointerMq.removeEventListener('change', onPointerChange)
      window.removeEventListener('resize', onResize)
    }
  }, [])

  // Build quickSetters & initialize pose immediately on mount so book 01 is bright from first frame
  useEffect(() => {
    if (count === 0 || !sectionRef.current || !shelfStageRef.current) return
    if (reducedMotion) return

    trackSetterRef.current = trackRef.current
      ? gsap.quickSetter(trackRef.current, 'x', 'px')
      : null

    settersRef.current = Array.from({ length: count }, (_, i) => {
      const bookEl = bookElsRef.current[i]
      if (!bookEl) return null
      return {
        width: gsap.quickSetter(bookEl, 'width', 'px'),
        rotateY: gsap.quickSetter(bookEl, 'rotateY', 'deg'),
        scale: gsap.quickSetter(bookEl, 'scale'),
        z: gsap.quickSetter(bookEl, 'z', 'px'),
        zIndex: gsap.quickSetter(bookEl, 'zIndex'),
        coverBgOpacity: coverBgElsRef.current[i]
          ? gsap.quickSetter(coverBgElsRef.current[i], 'opacity')
          : null,
        coverContentOpacity: coverContentElsRef.current[i]
          ? gsap.quickSetter(coverContentElsRef.current[i], 'opacity')
          : null,
        ctaOpacity: ctaBtnElsRef.current[i]
          ? gsap.quickSetter(ctaBtnElsRef.current[i], 'opacity')
          : null,
        ctaZ: ctaBtnElsRef.current[i]
          ? gsap.quickSetter(ctaBtnElsRef.current[i], 'z', 'px')
          : null,
        playOpacity: playBtnElsRef.current[i]
          ? gsap.quickSetter(playBtnElsRef.current[i], 'opacity')
          : null,
        playZ: playBtnElsRef.current[i]
          ? gsap.quickSetter(playBtnElsRef.current[i], 'z', 'px')
          : null,
        spineOpacity: spineElsRef.current[i]
          ? gsap.quickSetter(spineElsRef.current[i], 'opacity')
          : null,
        overlayOpacity: overlayElsRef.current[i]
          ? gsap.quickSetter(overlayElsRef.current[i], 'opacity')
          : null,
      }
    })

    // Ensure shelf stage starts at full brightness and syncs initial open book (supports ?category=...)
    const startIdx = Math.min(Math.max(activeIndexRef.current, 0), Math.max(count - 1, 0))
    gsap.set(shelfStageRef.current, { scale: 1, opacity: 1, y: 0 })
    stageAtRestRef.current = true
    applyFloatPose(startIdx)
    lastReportedIdxRef.current = startIdx
    targetIdxRef.current = startIdx
  }, [count, itemsKey, reducedMotion, dims, applyFloatPose])

  // Play transform-only entry animation ONCE after loading screen is gone
  useEffect(() => {
    if (!entryRevealReady || reducedMotion || hasPlayedEntryRef.current || !shelfStageRef.current) return
    hasPlayedEntryRef.current = true
    entryTweenRef.current = gsap.fromTo(
      shelfStageRef.current,
      { y: 40, scale: 0.95 },
      {
        y: 0,
        scale: 1,
        duration: 0.65,
        ease: 'power3.out',
        clearProps: 'y,scale',
        onComplete: () => {
          entryTweenRef.current = null
        },
      }
    )
    return () => {
      if (entryTweenRef.current) {
        entryTweenRef.current.kill()
        entryTweenRef.current = null
      }
    }
  }, [entryRevealReady, reducedMotion])

  // Create ScrollTrigger ONCE after fonts, critical images, and 2 rAFs (layoutReady)
  useEffect(() => {
    if (!layoutReady || count === 0 || !sectionRef.current || !shelfStageRef.current) return
    if (reducedMotion) return

    if (stRef.current) {
      stRef.current.kill()
      stRef.current = null
    }

    const ctx = gsap.context(() => {
      // Visibility tracker for will-change: transform
      ScrollTrigger.create({
        trigger: sectionRef.current,
        start: 'top bottom',
        end: 'bottom top',
        onEnter: () => setIsOnScreen(true),
        onLeave: () => setIsOnScreen(false),
        onEnterBack: () => setIsOnScreen(true),
        onLeaveBack: () => setIsOnScreen(false),
      })

      // Mobile (<768px): no pinning, swipe & tap only
      if (isMobile || count <= 1) return

      // Desktop & Tablet: pin section, ~100% vh per book + 12% exit fade/scale tail
      const bookPhase = 0.88
      const totalScrollVh = Math.round((count * 100) / bookPhase)

      const stConfig = {
        trigger: sectionRef.current,
        pin: true,
        pinSpacing: true,
        anticipatePin: isTouch ? 0 : 1,
        scrub: isTouch ? true : 1,
        start: 'top top',
        end: () => `+=${Math.round(getStableViewportHeight() * (totalScrollVh / 100))}`,
        invalidateOnRefresh: true,
        onUpdate: (self) => {
          if (getIsNavigating() || isNavigatingToAlbumRef.current) {
            return
          }
          const p = Math.min(Math.max(self.progress, 0), 1)
          // Book turning phase: 0 .. bookPhase (continues updating while isMovingToBook)
          const bookProgress = Math.min(Math.max(p / bookPhase, 0), 1)
          const activeFloat = Math.min(Math.max(bookProgress * (count - 1), 0), count - 1)
          applyFloatPose(activeFloat)

          // Exit phase: after last book (bookPhase .. 1.0), scale to 0.9 & fade out
          if (shelfStageRef.current) {
            if (p <= bookPhase) {
              if (!stageAtRestRef.current) {
                stageAtRestRef.current = true
                gsap.set(shelfStageRef.current, { scale: 1, opacity: 1 })
              }
            } else {
              stageAtRestRef.current = false
              const exitT = Math.min(Math.max((p - bookPhase) / (1 - bookPhase), 0), 1)
              gsap.set(shelfStageRef.current, {
                scale: lerp(1, 0.9, exitT),
                opacity: lerp(1, 0, exitT),
              })
            }
          }
        },
      }

      if (!isTouch) {
        stConfig.snap = {
          snapTo: (value) => {
            if (
              isMovingToBookRef.current ||
              getIsNavigating() ||
              isNavigatingToAlbumRef.current ||
              !getHasUserScrolled()
            ) {
              return value
            }
            if (value > bookPhase) return value
            const step = bookPhase / (count - 1)
            return Math.round(value / step) * step
          },
          duration: { min: 0.18, max: 0.42 },
          delay: 0.05,
          ease: 'power2.out',
        }
      }

      const st = ScrollTrigger.create(stConfig)

      stRef.current = st
    }, sectionRef)

    return () => {
      if (moveCompleteTimerRef.current) {
        window.clearTimeout(moveCompleteTimerRef.current)
        moveCompleteTimerRef.current = null
      }
      if (scrollTweenRef.current) {
        scrollTweenRef.current.kill()
        scrollTweenRef.current = null
      }
      if (floatTweenRef.current) {
        floatTweenRef.current.kill()
        floatTweenRef.current = null
      }
      if (moveIgnoreCleanupRef.current) {
        moveIgnoreCleanupRef.current()
        moveIgnoreCleanupRef.current = null
      }
      if (moveIgnoreTimerRef.current) {
        window.clearTimeout(moveIgnoreTimerRef.current)
        moveIgnoreTimerRef.current = null
      }
      isMovingToBookRef.current = false
      ctx.revert()
      stRef.current = null
    }
  }, [layoutReady, count, isMobile, isTouch, reducedMotion, dims, applyFloatPose])

  const clearMoveInputIgnore = useCallback(() => {
    if (moveIgnoreCleanupRef.current) {
      moveIgnoreCleanupRef.current()
      moveIgnoreCleanupRef.current = null
    }
    if (moveIgnoreTimerRef.current) {
      window.clearTimeout(moveIgnoreTimerRef.current)
      moveIgnoreTimerRef.current = null
    }
  }, [])

  const ignoreMoveInputBriefly = useCallback(
    (ms = 300) => {
      clearMoveInputIgnore()
      const block = (e) => {
        if (e.cancelable) e.preventDefault()
        e.stopPropagation()
      }
      window.addEventListener('wheel', block, { passive: false, capture: true })
      window.addEventListener('touchmove', block, { passive: false, capture: true })
      moveIgnoreCleanupRef.current = () => {
        window.removeEventListener('wheel', block, { capture: true })
        window.removeEventListener('touchmove', block, { capture: true })
      }
      moveIgnoreTimerRef.current = window.setTimeout(() => {
        clearMoveInputIgnore()
      }, ms)
    },
    [clearMoveInputIgnore]
  )

  const killScrollTween = useCallback(() => {
    moveIdRef.current += 1
    if (moveCompleteTimerRef.current) {
      window.clearTimeout(moveCompleteTimerRef.current)
      moveCompleteTimerRef.current = null
    }
    if (scrollTweenRef.current) {
      scrollTweenRef.current.kill()
      scrollTweenRef.current = null
    }
    if (floatTweenRef.current) {
      floatTweenRef.current.kill()
      floatTweenRef.current = null
    }
    if (lenisMovingRef.current) {
      lenisMovingRef.current = false
      if (typeof window !== 'undefined' && window.__omLenis && document.body.style.overflow !== 'hidden') {
        window.__omLenis.scrollTo(window.scrollY, { immediate: true, force: true })
      }
    }
  }, [])

  // One unified function for all spine clicks, taps, dots, arrows, and keyboard controls
  const openBook = useCallback(
    (rawIndex) => {
      if (count === 0) return
      const index = Math.min(Math.max(Number(rawIndex), 0), count - 1)
      if (Number.isNaN(index)) return
      const currentFloat = activeFloatRef.current
      const currentIdx = Math.round(currentFloat)
      if (!isMovingToBookRef.current && currentIdx === index && Math.abs(currentFloat - index) < 0.01) {
        return
      }

      killScrollTween()

      const st = stRef.current
      const isPinned = Boolean(st && count > 1 && !isMobile && !reducedMotion)
      const bookPhase = 0.88
      const targetProgress = count > 1 ? (index / (count - 1)) * bookPhase : 0
      const target = isPinned
        ? Math.max(0, Math.round(st.start + (st.end - st.start) * targetProgress))
        : null
      const duration = Math.min(1.0, 0.35 + 0.1 * Math.abs(index - currentIdx))

      if (reducedMotion) {
        isMovingToBookRef.current = false
        clearMoveInputIgnore()
        lastReportedIdxRef.current = index
        setActive(index)
        return
      }

      const moveId = moveIdRef.current
      const finishMove = (idToFinish) => {
        if (moveIdRef.current !== idToFinish) return
        if (moveCompleteTimerRef.current) {
          window.clearTimeout(moveCompleteTimerRef.current)
          moveCompleteTimerRef.current = null
        }
        scrollTweenRef.current = null
        lenisMovingRef.current = false
        isMovingToBookRef.current = false
        clearMoveInputIgnore()
        if (shelfStageRef.current) {
          stageAtRestRef.current = true
          gsap.set(shelfStageRef.current, { scale: 1, opacity: 1 })
        }
        applyFloatPose(index)
        lastReportedIdxRef.current = index
        targetIdxRef.current = index
        setActive(index)
      }

      targetIdxRef.current = index
      if (isPinned && target !== null) {
        if (Math.abs(window.scrollY - target) < 2) {
          finishMove(moveId)
          return
        }
        isMovingToBookRef.current = true
        ignoreMoveInputBriefly(300)

        const lenis = typeof window !== 'undefined' ? window.__omLenis : null
        if (lenis && typeof lenis.scrollTo === 'function') {
          lenisMovingRef.current = true
          lenis.scrollTo(target, {
            duration,
            easing: (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2),
            force: true,
            onComplete: () => finishMove(moveId),
          })
          moveCompleteTimerRef.current = window.setTimeout(
            () => finishMove(moveId),
            Math.round((duration + 0.08) * 1000)
          )
        } else {
          const proxy = { y: window.scrollY }
          scrollTweenRef.current = gsap.to(proxy, {
            y: target,
            duration,
            ease: 'power2.inOut',
            onUpdate: () => {
              window.scrollTo({ top: proxy.y, behavior: 'instant' })
            },
            onComplete: () => finishMove(moveId),
          })
          moveCompleteTimerRef.current = window.setTimeout(
            () => finishMove(moveId),
            Math.round((duration + 0.08) * 1000)
          )
        }
      } else {
        isMovingToBookRef.current = true
        const proxy = { val: activeFloatRef.current }
        floatTweenRef.current = gsap.to(proxy, {
          val: index,
          duration: 0.5,
          ease: 'power2.inOut',
          onUpdate: () => applyFloatPose(proxy.val),
          onComplete: () => {
            floatTweenRef.current = null
            finishMove(moveId)
          },
        })
      }
    },
    [
      count,
      isMobile,
      reducedMotion,
      killScrollTween,
      clearMoveInputIgnore,
      ignoreMoveInputBriefly,
      applyFloatPose,
      setActive,
    ]
  )

  const handleSelectBook = openBook

  // Trigger open action safely from explicit categoryId & index (never stale closures)
  const triggerOpenFromData = useCallback(
    (categoryId, idx) => {
      if (getIsNavigating() || isNavigatingToAlbumRef.current) return
      const now = Date.now()
      if (now - lastActionTsRef.current < 250) return
      lastActionTsRef.current = now

      killScrollTween()
      clearMoveInputIgnore()
      isMovingToBookRef.current = false

      const resolvedIdx = typeof idx === 'number' && !Number.isNaN(idx) ? idx : activeIndex
      const item = items.find((it) => String(it.id) === String(categoryId)) || items[resolvedIdx]
      if (!item || !onOpenActionRef.current) return

      onOpenActionRef.current(item, resolvedIdx, categoryId || item.id, stRef.current)
    },
    [items, activeIndex, killScrollTween, clearMoveInputIgnore]
  )

  // Listen for "Back to shelf" requests so we return instantly to the exact open book
  useEffect(() => {
    const timers = []
    const rafs = []
    const onReturnToShelf = (e) => {
      const targetId = e?.detail?.shelfId
      if (targetId && targetId !== id) return
      if (getIsNavigating() || isNavigatingToAlbumRef.current) return

      const targetIdx =
        typeof e?.detail?.index === 'number' ? e.detail.index : activeIndex
      const clamped = Math.min(Math.max(targetIdx, 0), Math.max(count - 1, 0))

      killScrollTween()
      clearMoveInputIgnore()
      isMovingToBookRef.current = false
      setIsNavigating(true)
      isNavigatingToAlbumRef.current = true
      killAllScrollMotion()
      ignoreScrollInputFor(400)

      if (shelfStageRef.current) {
        stageAtRestRef.current = true
        gsap.set(shelfStageRef.current, { scale: 1, opacity: 1 })
      }
      applyFloatPose(clamped)
      targetIdxRef.current = clamped
      setActive(clamped)

      const st = stRef.current
      if (st && count > 1 && !isMobile) {
        const bookPhase = 0.88
        const targetProgress = (clamped / (count - 1)) * bookPhase
        const targetY = Math.max(0, Math.round(st.start + (st.end - st.start) * targetProgress))
        scrollToPosition(targetY, { immediate: true })
        // Guard against any delayed ScrollTrigger.refresh() clamping scrollY while unwrapping pin-spacer
        const reassert = () => {
          const liveSt = stRef.current
          if (liveSt) {
            const liveY = Math.max(
              0,
              Math.round(liveSt.start + (liveSt.end - liveSt.start) * targetProgress)
            )
            if (Math.abs(window.scrollY - liveY) > 4) {
              scrollToPosition(liveY, { immediate: true })
            }
          }
          applyFloatPose(clamped)
        }
        rafs.push(window.requestAnimationFrame(reassert))
        timers.push(window.setTimeout(reassert, 60))
        timers.push(window.setTimeout(reassert, 180))
      } else if (sectionRef.current) {
        scrollToElement(sectionRef.current, { offset: -80, immediate: true })
      }

      rafs.push(
        window.requestAnimationFrame(() => {
          rafs.push(
            window.requestAnimationFrame(() => {
              if (window.__omLenis && document.body.style.overflow !== 'hidden') {
                window.__omLenis.start()
              }
              isNavigatingToAlbumRef.current = false
              setIsNavigating(false)
            })
          )
        })
      )
    }
    window.addEventListener('om-bookshelf-return', onReturnToShelf)
    return () => {
      window.removeEventListener('om-bookshelf-return', onReturnToShelf)
      timers.forEach((t) => window.clearTimeout(t))
      rafs.forEach((r) => window.cancelAnimationFrame(r))
    }
  }, [id, count, isMobile, activeIndex, applyFloatPose, setActive, killScrollTween, clearMoveInputIgnore])

  // Single delegated pointer handler: elementsFromPoint -> 6px spine rect -> 24px closest spine center
  const handleShelfPointerDown = useCallback((e) => {
    const startedOnControl = Boolean(
      e.target?.closest?.('[data-book-cta="true"], [data-book-play="true"], [data-bs-control="true"], [data-open-cover="true"]')
    )
    spinePointerRef.current = {
      x: e.clientX,
      y: e.clientY,
      pointerId: e.pointerId,
      ignored: startedOnControl,
    }
  }, [])

  const handleShelfPointerCancel = useCallback(() => {
    spinePointerRef.current = null
  }, [])

  const handleShelfPointerUp = useCallback(
    (e) => {
      const down = spinePointerRef.current
      spinePointerRef.current = null
      if (!down || down.pointerId !== e.pointerId || down.ignored) return
      if (Math.hypot(e.clientX - down.x, e.clientY - down.y) > 12) return

      const { clientX, clientY } = e
      let targetIdx = null
      if (typeof document.elementsFromPoint === 'function') {
        const stack = document.elementsFromPoint(clientX, clientY)
        for (const el of stack) {
          if (el.closest?.('[data-book-cta="true"], [data-book-play="true"], [data-bs-control="true"], [data-open-cover="true"]')) {
            return
          }
          const idxAttr = el.getAttribute?.('data-book-index')
          if (idxAttr !== null && idxAttr !== undefined) {
            const candidate = Number(idxAttr)
            const bookNode = bookElsRef.current[candidate]
            if (!Number.isNaN(candidate) && bookNode?.dataset?.isOpen !== 'true') {
              targetIdx = candidate
              break
            }
          }
        }
      }

      if (targetIdx === null) {
        const hits = []
        for (let i = 0; i < count; i++) {
          const bookEl = bookElsRef.current[i]
          const spineEl = spineElsRef.current[i]
          if (!bookEl || !spineEl || bookEl.dataset?.isOpen === 'true') continue
          const face = spineEl.querySelector('.bs-desktop-spine-face') || spineEl
          const r = face.getBoundingClientRect()
          if (clientX >= r.left - 6 && clientX <= r.right + 6 && clientY >= r.top - 6 && clientY <= r.bottom + 6) {
            hits.push({ idx: i, z: parseFloat(bookEl.style.zIndex || '0') })
          }
        }
        if (hits.length > 0) {
          hits.sort((a, b) => b.z - a.z)
          targetIdx = hits[0].idx
        }
      }

      if (targetIdx === null) {
        let bestDist = 24
        for (let i = 0; i < count; i++) {
          const bookEl = bookElsRef.current[i]
          const spineEl = spineElsRef.current[i]
          if (!bookEl || !spineEl || bookEl.dataset?.isOpen === 'true') continue
          const face = spineEl.querySelector('.bs-desktop-spine-face') || spineEl
          const r = face.getBoundingClientRect()
          if (clientY < r.top - 6 || clientY > r.bottom + 6) continue
          const dist = Math.abs(clientX - (r.left + r.width / 2))
          if (dist <= bestDist) {
            bestDist = dist
            targetIdx = i
          }
        }
      }

      if (targetIdx !== null) {
        spineTapTsRef.current = performance.now()
        openBook(targetIdx)
      }
    },
    [count, openBook]
  )

  const handleKeyDown = (e) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault()
      openBook(targetIdxRef.current + 1)
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault()
      openBook(targetIdxRef.current - 1)
    } else if (e.key === 'Home') {
      e.preventDefault()
      openBook(0)
    } else if (e.key === 'End') {
      e.preventDefault()
      openBook(count - 1)
    }
  }

  // Passive touch listeners: react ONLY to horizontal intent (< 30 deg from horizontal, distance > 12px)
  useEffect(() => {
    const el = sectionRef.current
    if (!el || count === 0 || reducedMotion) return

    const onTouchStart = (e) => {
      if (e.target?.closest?.('button, [data-book-cta="true"], [data-book-play="true"]')) {
        touchStateRef.current = null
        return
      }
      const t = e.touches[0]
      if (!t) return
      touchStateRef.current = { x: t.clientX, y: t.clientY, intent: null }
    }

    const onTouchMove = (e) => {
      const state = touchStateRef.current
      if (!state || state.intent) return
      const t = e.touches[0]
      if (!t) return
      state.intent = classifySwipeIntent(t.clientX - state.x, t.clientY - state.y)
    }

    const onTouchEnd = (e) => {
      const state = touchStateRef.current
      touchStateRef.current = null
      if (!state) return
      const t = e.changedTouches[0]
      if (!t) return
      const dx = t.clientX - state.x
      const dy = t.clientY - state.y
      const finalIntent = state.intent ?? classifySwipeIntent(dx, dy)
      if (finalIntent === 'horizontal' && classifySwipeIntent(dx, dy) === 'horizontal' && Math.abs(dx) > 40) {
        if (dx < 0 && activeIndexRef.current < count - 1) {
          handleSelectBook(activeIndexRef.current + 1)
        } else if (dx > 0 && activeIndexRef.current > 0) {
          handleSelectBook(activeIndexRef.current - 1)
        }
      }
    }

    const onTouchCancel = () => {
      touchStateRef.current = null
    }

    el.addEventListener('touchstart', onTouchStart, { passive: true })
    el.addEventListener('touchmove', onTouchMove, { passive: true })
    el.addEventListener('touchend', onTouchEnd, { passive: true })
    el.addEventListener('touchcancel', onTouchCancel, { passive: true })

    return () => {
      el.removeEventListener('touchstart', onTouchStart)
      el.removeEventListener('touchmove', onTouchMove)
      el.removeEventListener('touchend', onTouchEnd)
      el.removeEventListener('touchcancel', onTouchCancel)
    }
  }, [count, reducedMotion, handleSelectBook])

  if (count === 0) {
    return (
      <section id={id} className="w-full py-12 text-center bg-transparent">
        <p style={{ color: 'var(--champagne)' }} className="font-['Poppins'] text-base">
          No categories available yet.
        </p>
      </section>
    )
  }

  // ── Reduced-motion fallback: simple fade open with real spine buttons ──
  if (reducedMotion) {
    return (
      <section
        id={id}
        ref={sectionRef}
        aria-label={title}
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight') {
            e.preventDefault()
            openBook(activeIndex + 1)
          } else if (e.key === 'ArrowLeft') {
            e.preventDefault()
            openBook(activeIndex - 1)
          } else if (e.key === 'Home') {
            e.preventDefault()
            openBook(0)
          } else if (e.key === 'End') {
            e.preventDefault()
            openBook(count - 1)
          }
        }}
        className="w-full py-12 sm:py-16 bg-transparent focus:outline-none"
      >
        <style>{`
          @keyframes bsReducedFadeIn {
            from { opacity: 0; }
            to { opacity: 1; }
          }
          .bs-reduced-fade {
            animation: bsReducedFadeIn 0.22s ease-out;
          }
          .bs-reduced-spine-btn {
            background: transparent;
            border: 0;
            cursor: pointer;
          }
          .bs-reduced-spine-btn:focus-visible {
            outline: none;
          }
          .bs-reduced-spine-btn:focus-visible .bs-reduced-spine-face {
            outline: 2px solid var(--gold);
            outline-offset: 2px;
          }
          .bs-reduced-tooltip {
            opacity: 0;
            transition: opacity 0.15s ease-out;
            pointer-events: none;
          }
          .bs-reduced-spine-btn:hover .bs-reduced-tooltip,
          .bs-reduced-spine-btn:focus-visible .bs-reduced-tooltip {
            opacity: 1;
          }
        `}</style>
        <div className="text-center mb-10 px-4">
          <div className="inline-flex items-center justify-center gap-4 mb-2">
            <span style={{ backgroundColor: 'var(--gold)' }} className="h-px w-8 sm:w-14" />
            <h2
              style={{ color: 'var(--champagne)' }}
              className="font-['Playfair_Display'] text-lg sm:text-xl md:text-2xl uppercase tracking-[0.22em] font-bold"
            >
              {title}
            </h2>
            <span style={{ backgroundColor: 'var(--gold)' }} className="h-px w-8 sm:w-14" />
          </div>
          <p style={{ color: 'var(--text)', opacity: 0.72 }} className="font-['Poppins'] text-sm">
            {subtitle}
          </p>
        </div>

        <div className="flex flex-wrap justify-center gap-3 px-4">
          {items.map((item, idx) => {
            const isOpen = idx === activeIndex
            const palette = SPINE_PALETTE[idx % SPINE_PALETTE.length]
            const cover = toWebPThumb(item.coverUrl, 720)
            return (
              <div
                key={item.id}
                data-category-id={item.id}
                data-book-index={idx}
                style={{
                  width: isOpen ? 300 : 72,
                  height: 360,
                }}
                className="relative shrink-0"
              >
                {isOpen ? (
                  <div
                    style={{
                      backgroundColor: 'var(--bg)',
                      borderColor: 'var(--gold)',
                    }}
                    className="bs-reduced-fade relative w-full h-full rounded-xl border overflow-hidden"
                  >
                    {cover ? (
                      <img
                        src={cover}
                        alt={item.label}
                        loading="lazy"
                        width={300}
                        height={360}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div style={{ backgroundColor: 'var(--card)' }} className="w-full h-full" />
                    )}
                    <div
                      className="absolute inset-0 pointer-events-none"
                      style={{
                        background:
                          'linear-gradient(to top, var(--bg) 0%, rgba(16,16,16,0.65) 45%, transparent 100%)',
                      }}
                    />
                    <div className="absolute inset-x-0 bottom-0 p-5 flex flex-col gap-2">
                      {showFormatBadge && (
                        <span
                          style={{
                            borderColor: 'var(--gold)',
                            color: 'var(--champagne)',
                            backgroundColor: 'rgba(16,16,16,0.82)',
                          }}
                          className="self-start px-2.5 py-0.5 rounded-full text-[11px] font-semibold border"
                        >
                          {item.badge || (item.isWide ? '16:9 Demo' : '9:16 Reel')}
                        </span>
                      )}
                      <h3 style={{ color: 'var(--champagne)' }} className="font-['Playfair_Display'] text-xl font-bold leading-snug">
                        {item.label}
                      </h3>
                      <p style={{ color: 'var(--text)', opacity: 0.78 }} className="text-xs font-['Poppins']">
                        {item.countText}
                      </p>
                      <button
                        type="button"
                        data-book-cta="true"
                        data-category-id={item.id}
                        data-book-index={idx}
                        data-active="true"
                        aria-label={showPlayIcon ? `Watch videos: ${item.label}` : `Open album: ${item.label}`}
                        onMouseEnter={() => {
                          if (onBookHover) onBookHover(item, idx)
                        }}
                        onClick={(e) => {
                          e.stopPropagation()
                          triggerOpenFromData(item.id, idx)
                        }}
                        className="bookshelf-cta-btn w-full h-[44px] mt-1 cursor-pointer"
                      >
                        <span className="bookshelf-cta-inner font-['Poppins'] font-semibold text-xs px-4">
                          <span className="bookshelf-cta-icon">
                            {showPlayIcon ? <Play size={14} className="fill-current" /> : <ArrowRight size={14} />}
                          </span>
                          <span>{item.ctaLabel || ctaLabel}</span>
                        </span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    data-spine-btn="true"
                    data-category-id={item.id}
                    data-book-index={idx}
                    aria-label={`Open ${item.label}`}
                    onMouseEnter={() => {
                      if (onBookHover) onBookHover(item, idx)
                    }}
                    onClick={() => openBook(idx)}
                    style={{ position: 'absolute', inset: '-6px', padding: '6px', touchAction: 'manipulation' }}
                    className="bs-reduced-spine-btn z-10"
                  >
                    <span
                      aria-hidden="true"
                      style={{
                        backgroundColor: 'var(--card)',
                        borderColor: 'var(--gold)',
                        color: 'var(--champagne)',
                        position: 'absolute',
                        left: '50%',
                        top: '-8px',
                        transform: 'translate(-50%, -100%)',
                      }}
                      className="bs-reduced-tooltip px-2.5 py-1 rounded-md border text-[11px] font-['Poppins'] font-semibold whitespace-nowrap shadow-lg z-50"
                    >
                      {item.label}
                    </span>
                    <span
                      style={{
                        backgroundColor: palette.bg,
                        borderColor: palette.border,
                      }}
                      className="bs-reduced-spine-face w-full h-full rounded-xl border flex flex-col items-center justify-between py-4 px-2"
                    >
                      <span style={{ color: palette.num }} className="font-['Poppins'] text-xs font-bold tabular-nums pointer-events-none">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <span
                        style={{
                          color: palette.text,
                          writingMode: 'vertical-rl',
                          transform: 'rotate(180deg)',
                        }}
                        className="font-['Poppins'] text-xs font-bold tracking-wider uppercase truncate max-h-[250px] pointer-events-none"
                      >
                        {item.label}
                      </span>
                      <span className="h-2 pointer-events-none" />
                    </span>
                  </button>
                )}
              </div>
            )
          })}
        </div>
      </section>
    )
  }

  return (
    <section
      id={id}
      ref={sectionRef}
      tabIndex={0}
      data-inview={isOnScreen ? 'true' : 'false'}
      onKeyDown={handleKeyDown}
      onPointerDown={handleShelfPointerDown}
      onPointerUp={handleShelfPointerUp}
      onPointerCancel={handleShelfPointerCancel}
      aria-label={title}
      style={{ touchAction: 'pan-y pinch-zoom' }}
      className={`touch-pan-y-pinch relative z-10 w-full bg-transparent overflow-x-clip focus:outline-none flex flex-col justify-center ${isMobile ? 'py-10' : 'min-h-svh-screen py-12'
        }`}
    >
      {/* ── Spine button interaction CSS (hover lift + tooltip + gold focus ring) ── */}
      <style>{`
        .bs-desktop-spine-btn {
          background: transparent;
          border: 0;
          cursor: pointer;
        }
        .bs-desktop-spine-btn:focus-visible {
          outline: none;
        }
        .bs-desktop-spine-btn:focus-visible .bs-desktop-spine-face {
          outline: 2px solid var(--gold);
          outline-offset: 2px;
        }
        .bs-hover-lift {
          transition: transform 0.2s ease-out;
        }
        .bs-desktop-tooltip {
          opacity: 0;
          transform: translate(-50%, -100%) translateY(0px);
          transition: opacity 0.2s ease-out, transform 0.2s ease-out;
          pointer-events: none;
        }
        .bs-desktop-spine-btn:focus-visible .bs-desktop-tooltip {
          opacity: 1;
          transform: translate(-50%, -100%) translateY(-8px);
        }
        @media (hover: hover) and (pointer: fine) {
          .bookshelf-book[data-is-open="false"]:hover .bs-hover-lift {
            transform: translateY(-8px);
          }
          .bs-desktop-spine-btn:hover .bs-desktop-tooltip {
            opacity: 1;
            transform: translate(-50%, -100%) translateY(-8px);
          }
        }
      `}</style>

      {/* Soft gold spotlight at top + vignette (no bright panel behind shelf) */}
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(ellipse 55% 38% at 50% 8%, rgba(212, 175, 55, 0.12) 0%, transparent 70%), radial-gradient(ellipse 85% 75% at 50% 50%, transparent 55%, rgba(16, 16, 16, 0.72) 100%)',
        }}
      />

      {/* ── Centered Title (Playfair Display, champagne) with thin gold lines ── */}
      <div className="text-center px-4 mb-8 sm:mb-10 relative z-20">
        <div className="inline-flex items-center justify-center gap-3 sm:gap-5 mb-2">
          <span style={{ backgroundColor: '#D4AF37' }} className="h-px w-10 sm:w-20 opacity-80" />
          <h2
            style={{ color: '#F5E6BE' }}
            className="font-['Playfair_Display'] text-lg sm:text-2xl md:text-[28px] uppercase tracking-[0.22em] font-bold"
          >
            {title}
          </h2>
          <span style={{ backgroundColor: '#D4AF37' }} className="h-px w-10 sm:w-20 opacity-80" />
        </div>
        <p style={{ color: '#FFFFF0', opacity: 0.7 }} className="font-['Poppins'] text-xs sm:text-sm tracking-wide">
          {subtitle}
        </p>
      </div>

      {/* ── 3D Bookshelf Stage (perspective 1400px, pointer-events:none so negative-Z spines remain clickable) ── */}
      <div
        ref={shelfStageRef}
        style={{
          perspective: '1400px',
          willChange: isOnScreen ? 'transform, opacity' : 'auto',
        }}
        className="relative w-full flex flex-col items-center justify-center px-2 pointer-events-none"
      >
        <div
          ref={trackRef}
          style={{
            height: `${dims.height + 24}px`,
            gap: `${dims.gap}px`,
            transformStyle: 'preserve-3d',
            willChange: isOnScreen ? 'transform' : 'auto',
          }}
          className="flex items-center justify-center select-none pointer-events-none"
        >
          {items.map((item, idx) => {
            const isOpen = idx === activeIndex
            const palette = SPINE_PALETTE[idx % SPINE_PALETTE.length]
            const cover = toWebPThumb(item.coverUrl, 720)

            return (
              <div
                key={item.id}
                ref={(el) => {
                  bookElsRef.current[idx] = el
                }}
                data-category-id={item.id}
                data-book-index={idx}
                data-is-open={isOpen ? 'true' : 'false'}
                style={{
                  width: `${dims.spineW}px`,
                  height: `${dims.height}px`,
                  transformStyle: 'preserve-3d',
                  willChange: isOnScreen ? 'transform, width' : 'auto',
                }}
                className="bookshelf-book touch-pan-y-pinch relative shrink-0 group pointer-events-none"
              >
                {/* Hover lift wrapper (lifts closed spine 8px on desktop when child spine button is hovered) */}
                <div
                  style={{ transformStyle: 'preserve-3d' }}
                  className={`relative w-full h-full pointer-events-none ${!isMobile ? 'bs-hover-lift' : ''}`}
                >
                  {/* ── 3D Back Face (-7px) ── */}
                  <div
                    aria-hidden="true"
                    style={{
                      backgroundColor: '#101010',
                      transform: 'translateZ(-7px) rotateY(180deg)',
                      backfaceVisibility: 'hidden',
                      border: `1px solid ${palette.border}`,
                    }}
                    className="absolute inset-0 rounded-xl pointer-events-none"
                  />

                  {/* ── 3D Front Face (+8px): preserve-3d stays unflattened so raised CTA lives inside the face ── */}
                  <div
                    data-book-face="true"
                    style={{
                      transform: 'translateZ(8px)',
                      transformStyle: 'preserve-3d',
                      backfaceVisibility: 'hidden',
                    }}
                    className="absolute inset-0 rounded-xl pointer-events-none"
                  >
                    {/* Inner clipped shell at z=0 carries background, border, crisp side-edge thickness shadow, dimming & photo */}
                    <div
                      style={{
                        transform: 'translateZ(0px)',
                        backfaceVisibility: 'hidden',
                        backgroundColor: isOpen ? '#101010' : palette.bg,
                        borderColor: isOpen ? '#D4AF37' : palette.border,
                        boxShadow: isOpen
                          ? '0 26px 55px rgba(0, 0, 0, 0.78), 0 0 32px rgba(212, 175, 55, 0.32)'
                          : `${idx < activeIndex ? '-5px' : '5px'} 0 0 ${palette.edge}, inset 3px 0 6px rgba(255,255,240,0.08), inset -4px 0 10px rgba(0,0,0,0.45), 0 16px 32px rgba(0,0,0,0.55)`,
                      }}
                      className="absolute inset-0 rounded-xl border overflow-hidden pointer-events-none"
                    >
                      {/* Brightness dimming overlay (opacity driven by quickSetter, below open cover) */}
                      <div
                        ref={(el) => {
                          overlayElsRef.current[idx] = el
                        }}
                        aria-hidden="true"
                        style={{ backgroundColor: '#101010', opacity: 0 }}
                        className="absolute inset-0 pointer-events-none z-20"
                      />

                      {/* Cover photo & bottom gradient (clips cleanly inside rounded corners) */}
                      <div
                        ref={(el) => {
                          coverBgElsRef.current[idx] = el
                        }}
                        aria-hidden="true"
                        style={{ backgroundColor: '#101010', opacity: idx === 0 ? 1 : 0 }}
                        className="absolute inset-0 z-30 pointer-events-none"
                      >
                        {cover ? (
                          <img
                            src={cover}
                            alt={item.label}
                            loading={idx === 0 ? 'eager' : 'lazy'}
                            width={dims.openW}
                            height={dims.height}
                            className="absolute inset-0 w-full h-full object-cover pointer-events-none transition-transform duration-700 group-hover:scale-105"
                            draggable={false}
                          />
                        ) : (
                          <div style={{ backgroundColor: '#242424' }} className="absolute inset-0 pointer-events-none" />
                        )}

                        <div
                          className="absolute inset-0 pointer-events-none"
                          style={{
                            background:
                              'linear-gradient(to top, #101010 0%, rgba(16,16,16,0.82) 32%, rgba(16,16,16,0.16) 64%, transparent 100%)',
                          }}
                        />
                      </div>
                    </div>

                    {/* ── CLOSED BOOK SPINE BUTTON (real <button>, +6px padding, tooltip, gold focus ring) ── */}
                    <button
                      ref={(el) => {
                        spineElsRef.current[idx] = el
                      }}
                      type="button"
                      data-spine-btn="true"
                      data-category-id={item.id}
                      data-book-index={idx}
                      tabIndex={isOpen ? -1 : 0}
                      aria-hidden={isOpen ? 'true' : undefined}
                      aria-label={`Open ${item.label}`}
                      onMouseEnter={() => {
                        if (onBookHover) onBookHover(item, idx)
                      }}
                      onClick={(e) => {
                        e.stopPropagation()
                        if (performance.now() - spineTapTsRef.current < 400) return
                        openBook(idx)
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault()
                          e.stopPropagation()
                          openBook(idx)
                        }
                      }}
                      style={{
                        position: 'absolute',
                        inset: '-6px',
                        padding: '6px',
                        backfaceVisibility: 'hidden',
                        transform: 'translateZ(2px)',
                        opacity: idx === 0 ? 0 : 1,
                        visibility: idx === 0 ? 'hidden' : 'visible',
                        pointerEvents: idx === 0 ? 'none' : 'auto',
                        touchAction: 'manipulation',
                      }}
                      className="bs-desktop-spine-btn z-20"
                    >
                      <span
                        aria-hidden="true"
                        style={{
                          backgroundColor: 'var(--card)',
                          borderColor: 'var(--gold)',
                          color: 'var(--champagne)',
                          position: 'absolute',
                          left: '50%',
                          top: '-2px',
                        }}
                        className="bs-desktop-tooltip px-2.5 py-1 rounded-md border text-[11px] font-['Poppins'] font-semibold whitespace-nowrap shadow-lg z-50"
                      >
                        {item.label}
                      </span>
                      <span
                        style={{
                          backgroundColor: palette.bg,
                        }}
                        className="bs-desktop-spine-face relative w-full h-full rounded-[11px] overflow-hidden flex flex-col items-center justify-between py-5 px-1"
                      >
                        <span
                          aria-hidden="true"
                          style={{
                            background: 'linear-gradient(to right, rgba(255,255,240,0.14), transparent 35%)',
                          }}
                          className="absolute inset-y-0 left-0 w-3 pointer-events-none"
                        />
                        <span
                          style={{ color: palette.num }}
                          className="font-['Poppins'] text-[11px] sm:text-xs font-bold tabular-nums tracking-wider relative z-10 pointer-events-none"
                        >
                          {String(idx + 1).padStart(2, '0')}
                        </span>

                        <span
                          style={{
                            color: palette.text,
                            writingMode: 'vertical-rl',
                            transform: 'rotate(180deg)',
                          }}
                          className={`font-['Poppins'] font-bold tracking-[0.14em] uppercase whitespace-nowrap truncate relative z-10 pointer-events-none ${isMobile ? 'text-[10px] max-h-[240px]' : 'text-xs sm:text-sm max-h-[330px]'
                            }`}
                        >
                          {item.label}
                        </span>

                        <span style={{ backgroundColor: palette.num }} className="w-4 h-px opacity-60 relative z-10 pointer-events-none" />
                      </span>
                    </button>

                    {/* ── OPEN BOOK FRONT COVER LAYER (z=6px, preserve-3d, NO overflow-hidden/opacity<1) ── */}
                    <div
                      ref={(el) => {
                        coverElsRef.current[idx] = el
                      }}
                      style={{
                        transformStyle: 'preserve-3d',
                        transform: 'translateZ(6px)',
                        backfaceVisibility: 'hidden',
                      }}
                      className="absolute inset-0 z-30"
                    >
                      {/* Badge, title & photo count (opacity synced from same activeFloat formula) */}
                      <div
                        ref={(el) => {
                          coverContentElsRef.current[idx] = el
                        }}
                        style={{ opacity: idx === 0 ? 1 : 0 }}
                        className="absolute inset-0 flex flex-col justify-between pointer-events-none"
                      >
                        {/* Top Row: Number & Optional Format Badge */}
                        <div className="flex items-center justify-between p-4">
                          <span
                            style={{
                              borderColor: '#D4AF37',
                              color: '#F5E6BE',
                              backgroundColor: 'rgba(16, 16, 16, 0.85)',
                            }}
                            className="px-2.5 py-1 rounded-full text-[11px] font-['Poppins'] font-bold tabular-nums border"
                          >
                            {String(idx + 1).padStart(2, '0')}
                          </span>

                          {showFormatBadge &&
                            (item.isWide ? (
                              <span
                                style={{
                                  borderColor: '#D4AF37',
                                  color: '#D4AF37',
                                  backgroundColor: 'rgba(16, 16, 16, 0.88)',
                                }}
                                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[10px] font-['Poppins'] font-bold uppercase tracking-widest border"
                              >
                                <Film size={12} />
                                <span>16:9</span>
                              </span>
                            ) : (
                              <span
                                style={{
                                  borderColor: 'rgba(212, 175, 55, 0.35)',
                                  color: '#F5E6BE',
                                  backgroundColor: 'rgba(16, 16, 16, 0.86)',
                                }}
                                className="px-2.5 py-1 rounded-md text-[10px] font-['Poppins'] font-bold uppercase tracking-widest border"
                              >
                                9:16 Reel
                              </span>
                            ))}
                        </div>

                        {/* Bottom Info positioned cleanly above the 48px/44px CTA button */}
                        <div className="px-4 pb-[76px] sm:pb-[80px] flex flex-col gap-1.5 mt-auto">
                          <span
                            style={{
                              borderColor: '#D4AF37',
                              color: '#F5E6BE',
                              backgroundColor: 'rgba(16, 16, 16, 0.78)',
                            }}
                            className="self-start px-2.5 py-0.5 rounded-full border text-[10px] sm:text-[11px] font-['Poppins'] font-semibold uppercase tracking-[0.16em]"
                          >
                            {item.badge || (item.isWide ? 'Demo Film' : 'Collection')}
                          </span>
                          <h3
                            style={{ color: '#F5E6BE' }}
                            className={`font-['Playfair_Display'] font-bold leading-tight ${isMobile ? 'text-lg' : 'text-xl sm:text-2xl'
                              }`}
                          >
                            {item.label}
                          </h3>
                          <p style={{ color: '#FFFFF0', opacity: 0.8 }} className="font-['Poppins'] text-xs sm:text-sm">
                            {item.countText}
                          </p>
                        </div>
                      </div>

                      {/* ── Raised Play Button INSIDE the front face (Video Department only) ── */}
                      {showPlayIcon && (
                        <button
                          key={`play-${item.id}`}
                          ref={(el) => {
                            playBtnElsRef.current[idx] = el
                          }}
                          type="button"
                          data-book-play="true"
                          data-category-id={item.id}
                          data-book-index={idx}
                          data-active={idx === 0 ? 'true' : 'false'}
                          tabIndex={isOpen ? 0 : -1}
                          aria-label={`Play ${item.label}`}
                          onPointerDown={(e) => {
                            e.stopPropagation()
                            pointerDownRef.current = {
                              x: e.clientX,
                              y: e.clientY,
                              pointerId: e.pointerId,
                              categoryId: item.id,
                              idx,
                            }
                          }}
                          onPointerCancel={() => {
                            pointerDownRef.current = null
                          }}
                          onPointerUp={(e) => {
                            e.stopPropagation()
                            const down = pointerDownRef.current
                            pointerDownRef.current = null
                            if (!down || down.pointerId !== e.pointerId || down.categoryId !== item.id) return
                            const dist = Math.hypot(e.clientX - down.x, e.clientY - down.y)
                            const rect = e.currentTarget.getBoundingClientRect()
                            const inside =
                              e.clientX >= rect.left &&
                              e.clientX <= rect.right &&
                              e.clientY >= rect.top &&
                              e.clientY <= rect.bottom
                            if (dist <= 16 || inside) {
                              triggerOpenFromData(down.categoryId, down.idx)
                            }
                          }}
                          onClick={(e) => {
                            e.stopPropagation()
                            triggerOpenFromData(item.id, idx)
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault()
                              e.stopPropagation()
                              triggerOpenFromData(item.id, idx)
                            }
                          }}
                          style={{
                            position: 'absolute',
                            left: '50%',
                            top: '42%',
                            width: isMobile ? '52px' : '64px',
                            height: isMobile ? '52px' : '64px',
                            marginLeft: isMobile ? '-26px' : '-32px',
                            marginTop: isMobile ? '-26px' : '-32px',
                            transform: 'translateZ(18px)',
                            opacity: idx === 0 ? 1 : 0,
                            visibility: idx === 0 ? 'visible' : 'hidden',
                            pointerEvents: idx === 0 ? 'auto' : 'none',
                            borderRadius: '9999px',
                          }}
                          className="bookshelf-play-btn cursor-pointer"
                        >
                          <span className="bookshelf-play-inner">
                            <Play size={isMobile ? 22 : 26} className="fill-current ml-1" />
                          </span>
                        </button>
                      )}

                      {/* ── Raised "Open Album" / "Watch Videos" Button INSIDE the front face ── */}
                      <button
                        key={`cta-${item.id}`}
                        ref={(el) => {
                          ctaBtnElsRef.current[idx] = el
                        }}
                        type="button"
                        data-book-cta="true"
                        data-category-id={item.id}
                        data-book-index={idx}
                        data-active={idx === 0 ? 'true' : 'false'}
                        tabIndex={isOpen ? 0 : -1}
                        aria-label={showPlayIcon ? `Watch videos: ${item.label}` : `Open album: ${item.label}`}
                        onPointerDown={(e) => {
                          e.stopPropagation()
                          pointerDownRef.current = {
                            x: e.clientX,
                            y: e.clientY,
                            pointerId: e.pointerId,
                            categoryId: item.id,
                            idx,
                          }
                        }}
                        onPointerCancel={() => {
                          pointerDownRef.current = null
                        }}
                        onPointerUp={(e) => {
                          e.stopPropagation()
                          const down = pointerDownRef.current
                          pointerDownRef.current = null
                          if (!down || down.pointerId !== e.pointerId || down.categoryId !== item.id) return
                          const dist = Math.hypot(e.clientX - down.x, e.clientY - down.y)
                          const rect = e.currentTarget.getBoundingClientRect()
                          const inside =
                            e.clientX >= rect.left &&
                            e.clientX <= rect.right &&
                            e.clientY >= rect.top &&
                            e.clientY <= rect.bottom
                          if (dist <= 16 || inside) {
                            triggerOpenFromData(down.categoryId, down.idx)
                          }
                        }}
                        onClick={(e) => {
                          e.stopPropagation()
                          triggerOpenFromData(item.id, idx)
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault()
                            e.stopPropagation()
                            triggerOpenFromData(item.id, idx)
                          }
                        }}
                        style={{
                          position: 'absolute',
                          left: '16px',
                          right: '16px',
                          bottom: '16px',
                          height: isMobile ? '44px' : '48px',
                          borderRadius: '9999px',
                          transform: 'translateZ(18px)',
                          opacity: idx === 0 ? 1 : 0,
                          visibility: idx === 0 ? 'visible' : 'hidden',
                          pointerEvents: idx === 0 ? 'auto' : 'none',
                        }}
                        className="bookshelf-cta-btn cursor-pointer font-['Poppins'] font-semibold text-xs sm:text-sm"
                      >
                        <span className="bookshelf-cta-inner px-4">
                          <span aria-hidden="true" className="bookshelf-cta-shine" />
                          <span className="relative z-10 inline-flex items-center justify-center gap-2">
                            <span className="bookshelf-cta-icon">
                              {showPlayIcon ? <Play size={14} className="fill-current" /> : <ArrowRight size={15} />}
                            </span>
                            <span className="truncate">{item.ctaLabel || ctaLabel}</span>
                          </span>
                        </span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )
          })}
        </div>

        {/* ── Thin Gold Floor Line Under the Shelf ── */}
        <div
          aria-hidden="true"
          className="relative w-full max-w-4xl mx-auto mt-5 sm:mt-7 h-px pointer-events-none"
        >
          <div
            className="w-full h-full"
            style={{
              background:
                'linear-gradient(90deg, transparent 0%, rgba(212, 175, 55, 0.65) 50%, transparent 100%)',
            }}
          />
          <div
            className="w-3/4 h-8 mx-auto -mt-3 rounded-full blur-md md:blur-xl opacity-45"
            style={{
              background:
                'radial-gradient(ellipse at center, rgba(212, 175, 55, 0.35) 0%, transparent 72%)',
            }}
          />
        </div>
      </div>

      {/* ── Bottom Controls: Prev/Next Arrows, Dots & Counter ── */}
      <div data-bs-control="true" className="relative z-20 flex flex-wrap items-center justify-center gap-3 sm:gap-5 mt-5 px-4">
        <button
          type="button"
          onClick={() => handleSelectBook(activeIndex - 1)}
          disabled={activeIndex === 0}
          aria-label="Previous book"
          style={{
            backgroundColor: '#242424',
            borderColor: 'rgba(212, 175, 55, 0.3)',
            color: '#D4AF37',
          }}
          className="w-11 h-11 rounded-full border flex items-center justify-center hover:border-[#D4AF37] disabled:opacity-35 disabled:cursor-not-allowed transition-all cursor-pointer shrink-0"
        >
          <ChevronLeft size={18} />
        </button>

        <div className="flex items-center gap-0">
          {items.map((item, idx) => (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelectBook(idx)}
              aria-label={`Select ${item.label}`}
              className="min-w-[32px] sm:min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full cursor-pointer"
            >
              <span
                style={{
                  backgroundColor: idx === activeIndex ? '#D4AF37' : 'rgba(212, 175, 55, 0.3)',
                }}
                className={`h-2 rounded-full transition-all duration-300 ${idx === activeIndex ? 'w-7' : 'w-2'
                  }`}
              />
            </button>
          ))}
        </div>

        <span
          style={{ color: '#D4AF37' }}
          className="font-['Poppins'] text-xs sm:text-sm font-semibold tracking-widest tabular-nums shrink-0"
        >
          {String(activeIndex + 1).padStart(2, '0')} / {String(count).padStart(2, '0')}
        </span>

        <button
          type="button"
          onClick={() => handleSelectBook(activeIndex + 1)}
          disabled={activeIndex === count - 1}
          aria-label="Next book"
          style={{
            backgroundColor: '#242424',
            borderColor: 'rgba(212, 175, 55, 0.3)',
            color: '#D4AF37',
          }}
          className="w-11 h-11 rounded-full border flex items-center justify-center hover:border-[#D4AF37] disabled:opacity-35 disabled:cursor-not-allowed transition-all cursor-pointer shrink-0"
        >
          <ChevronRight size={18} />
        </button>
      </div>
    </section>
  )
}

export default function Bookshelf3D(props) {
  const [viewportMode, setViewportMode] = useState(getViewportMode)
  const [reducedMotion, setReducedMotion] = useState(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false
  )

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const onMqChange = (e) => setReducedMotion(e.matches)
    mq.addEventListener('change', onMqChange)

    const onResize = () => setViewportMode(getViewportMode())
    window.addEventListener('resize', onResize, { passive: true })

    return () => {
      mq.removeEventListener('change', onMqChange)
      window.removeEventListener('resize', onResize)
    }
  }, [])

  const memoItems = useMemo(() => props.items || [], [props.items])

  if (viewportMode === 'mobile') {
    return (
      <MobileBookshelf3D
        id={props.id ?? 'bookshelf-3d'}
        title={props.title ?? 'COLLECTIONS'}
        subtitle={props.subtitle ?? 'Scroll or tap a book to explore'}
        items={memoItems}
        controlledIndex={props.activeIndex}
        onActiveChange={props.onActiveChange}
        onOpenAction={props.onOpenAction}
        showPlayIcon={props.showPlayIcon ?? true}
        showFormatBadge={props.showFormatBadge ?? true}
        ctaLabel={props.ctaLabel ?? 'Watch Videos'}
        onBookHover={props.onBookHover}
        reducedMotion={reducedMotion}
      />
    )
  }

  return <DesktopBookshelf3D {...props} items={memoItems} />
}
