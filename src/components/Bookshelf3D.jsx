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

export default function Bookshelf3D({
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
  const touchStateRef = useRef(null)
  const isProgrammaticScrollRef = useRef(false)
  const isNavigatingToAlbumRef = useRef(false)
  const lastActionTsRef = useRef(0)
  const hasPlayedEntryRef = useRef(false)
  const pointerDownRef = useRef(null)
  const onActiveChangeRef = useRef(onActiveChange)
  const onOpenActionRef = useRef(onOpenAction)
  const activeIndexRef = useRef(0)

  useEffect(() => {
    onActiveChangeRef.current = onActiveChange
    onOpenActionRef.current = onOpenAction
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
      if (controlledIndex === undefined) {
        setInternalIndex(clamped)
      }
      if (onActiveChangeRef.current) {
        onActiveChangeRef.current(clamped)
      }
    },
    [controlledIndex, count]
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

    // Ensure shelf stage starts at full brightness and preserves current float pose on init
    gsap.set(shelfStageRef.current, { scale: 1, opacity: 1, y: 0 })
    applyFloatPose(Math.min(Math.max(activeFloatRef.current, 0), Math.max(count - 1, 0)))
  }, [count, reducedMotion, dims, applyFloatPose])

  // Play transform-only entry animation ONCE after loading screen is gone
  useEffect(() => {
    if (!entryRevealReady || reducedMotion || hasPlayedEntryRef.current || !shelfStageRef.current) return
    hasPlayedEntryRef.current = true
    gsap.fromTo(
      shelfStageRef.current,
      { y: 40, scale: 0.95 },
      { y: 0, scale: 1, duration: 0.65, ease: 'power3.out', clearProps: 'y,scale' }
    )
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
          // Book turning phase: 0 .. bookPhase
          if (!isProgrammaticScrollRef.current) {
            const bookProgress = Math.min(Math.max(p / bookPhase, 0), 1)
            const activeFloat = Math.min(Math.max(bookProgress * (count - 1), 0), count - 1)
            applyFloatPose(activeFloat)
          }

          // Exit phase: after last book (bookPhase .. 1.0), scale to 0.9 & fade out
          if (shelfStageRef.current) {
            if (p <= bookPhase) {
              gsap.set(shelfStageRef.current, { scale: 1, opacity: 1 })
            } else {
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
      ctx.revert()
      stRef.current = null
    }
  }, [layoutReady, count, isMobile, isTouch, reducedMotion, dims, applyFloatPose])

  // Sync mobile/tap/keyboard selection smoothly when not pinned
  const animateFloatTo = useCallback(
    (targetIdx) => {
      const clamped = Math.min(Math.max(targetIdx, 0), Math.max(count - 1, 0))
      const proxy = { val: activeFloatRef.current }
      gsap.to(proxy, {
        val: clamped,
        duration: 0.45,
        ease: 'power2.out',
        onUpdate: () => applyFloatPose(proxy.val),
      })
    },
    [count, applyFloatPose]
  )

  const handleSelectBook = useCallback(
    (idx) => {
      const clamped = Math.min(Math.max(idx, 0), Math.max(count - 1, 0))
      setActive(clamped)

      const st = stRef.current
      if (st && count > 1 && !isMobile) {
        isProgrammaticScrollRef.current = true
        const bookPhase = 0.88
        const targetProgress = (clamped / (count - 1)) * bookPhase
        const targetY = st.start + (st.end - st.start) * targetProgress
        animateFloatTo(clamped)
        scrollToPosition(targetY, { immediate: true })
        window.setTimeout(() => {
          isProgrammaticScrollRef.current = false
        }, 480)
      } else {
        animateFloatTo(clamped)
      }
    },
    [count, isMobile, setActive, animateFloatTo]
  )

  // Trigger open action safely from explicit categoryId & index (never stale closures)
  const triggerOpenFromData = useCallback(
    (categoryId, idx) => {
      if (getIsNavigating() || isNavigatingToAlbumRef.current) return
      const now = Date.now()
      if (now - lastActionTsRef.current < 250) return
      lastActionTsRef.current = now

      const resolvedIdx = typeof idx === 'number' && !Number.isNaN(idx) ? idx : activeIndex
      const item = items.find((it) => String(it.id) === String(categoryId)) || items[resolvedIdx]
      if (!item || !onOpenActionRef.current) return

      onOpenActionRef.current(item, resolvedIdx, categoryId || item.id, stRef.current)
    },
    [items, activeIndex]
  )

  // Listen for "Back to shelf" requests so we return instantly to the exact open book
  useEffect(() => {
    const onReturnToShelf = (e) => {
      const targetId = e?.detail?.shelfId
      if (targetId && targetId !== id) return
      if (getIsNavigating() || isNavigatingToAlbumRef.current) return

      const targetIdx =
        typeof e?.detail?.index === 'number' ? e.detail.index : activeIndex
      const clamped = Math.min(Math.max(targetIdx, 0), Math.max(count - 1, 0))

      setIsNavigating(true)
      isNavigatingToAlbumRef.current = true
      isProgrammaticScrollRef.current = true
      killAllScrollMotion()
      ignoreScrollInputFor(400)

      if (shelfStageRef.current) {
        gsap.set(shelfStageRef.current, { scale: 1, opacity: 1 })
      }
      applyFloatPose(clamped)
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
        window.requestAnimationFrame(reassert)
        window.setTimeout(reassert, 60)
        window.setTimeout(reassert, 180)
      } else if (sectionRef.current) {
        scrollToElement(sectionRef.current, { offset: -80, immediate: true })
      }

      window.requestAnimationFrame(() => {
        window.requestAnimationFrame(() => {
          if (window.__omLenis) {
            window.__omLenis.start()
          }
          isNavigatingToAlbumRef.current = false
          isProgrammaticScrollRef.current = false
          setIsNavigating(false)
        })
      })
    }
    window.addEventListener('om-bookshelf-return', onReturnToShelf)
    return () => window.removeEventListener('om-bookshelf-return', onReturnToShelf)
  }, [id, count, isMobile, activeIndex, applyFloatPose, setActive])

  const handleKeyDown = (e) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault()
      handleSelectBook(activeIndex + 1)
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault()
      handleSelectBook(activeIndex - 1)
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

  // ── Reduced-motion fallback: simple row where clicked book expands ──
  if (reducedMotion) {
    return (
      <section id={id} className="w-full py-12 sm:py-16 bg-transparent">
        <div className="text-center mb-10 px-4">
          <div className="inline-flex items-center justify-center gap-4 mb-2">
            <span style={{ backgroundColor: '#D4AF37' }} className="h-px w-8 sm:w-14" />
            <h2
              style={{ color: '#F5E6BE' }}
              className="font-['Playfair_Display'] text-lg sm:text-xl md:text-2xl uppercase tracking-[0.22em] font-bold"
            >
              {title}
            </h2>
            <span style={{ backgroundColor: '#D4AF37' }} className="h-px w-8 sm:w-14" />
          </div>
          <p style={{ color: '#FFFFF0', opacity: 0.72 }} className="font-['Poppins'] text-sm">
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
                onClick={() => {
                  if (isOpen && onOpenAction) onOpenAction(item, idx)
                  else setActive(idx)
                }}
                style={{
                  width: isOpen ? 300 : 72,
                  height: 360,
                  backgroundColor: isOpen ? '#101010' : palette.bg,
                  borderColor: isOpen ? '#D4AF37' : palette.border,
                }}
                className="relative rounded-xl border overflow-hidden cursor-pointer shrink-0"
              >
                {isOpen ? (
                  <div className="relative w-full h-full">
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
                      <div style={{ backgroundColor: '#242424' }} className="w-full h-full" />
                    )}
                    <div
                      className="absolute inset-0"
                      style={{
                        background:
                          'linear-gradient(to top, #101010 0%, rgba(16,16,16,0.65) 45%, transparent 100%)',
                      }}
                    />
                    <div className="absolute inset-x-0 bottom-0 p-5 flex flex-col gap-2">
                      {showFormatBadge && (
                        <span
                          style={{
                            borderColor: '#D4AF37',
                            color: '#F5E6BE',
                            backgroundColor: 'rgba(16,16,16,0.82)',
                          }}
                          className="self-start px-2.5 py-0.5 rounded-full text-[11px] font-semibold border"
                        >
                          {item.badge || (item.isWide ? '16:9 Demo' : '9:16 Reel')}
                        </span>
                      )}
                      <h3 style={{ color: '#F5E6BE' }} className="font-['Playfair_Display'] text-xl font-bold leading-snug">
                        {item.label}
                      </h3>
                      <p style={{ color: '#FFFFF0', opacity: 0.78 }} className="text-xs font-['Poppins']">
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
                  <div className="w-full h-full flex flex-col items-center justify-between py-4 px-2">
                    <span style={{ color: palette.num }} className="font-['Poppins'] text-xs font-bold tabular-nums">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <span
                      style={{
                        color: palette.text,
                        writingMode: 'vertical-rl',
                        transform: 'rotate(180deg)',
                      }}
                      className="font-['Poppins'] text-xs font-bold tracking-wider uppercase truncate max-h-[250px]"
                    >
                      {item.label}
                    </span>
                    <span className="h-2" />
                  </div>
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
      aria-label={title}
      style={{ touchAction: 'pan-y pinch-zoom' }}
      className={`touch-pan-y-pinch relative z-10 w-full bg-transparent overflow-x-clip focus:outline-none flex flex-col justify-center ${isMobile ? 'py-10' : 'min-h-svh-screen py-12'
        }`}
    >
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

      {/* ── 3D Bookshelf Stage (perspective 1400px, NO overflow:hidden so preserve-3d stays intact) ── */}
      <div
        ref={shelfStageRef}
        style={{
          perspective: '1400px',
          willChange: isOnScreen ? 'transform, opacity' : 'auto',
        }}
        className="relative w-full flex flex-col items-center justify-center px-2"
      >
        <div
          ref={trackRef}
          style={{
            height: `${dims.height + 24}px`,
            gap: `${dims.gap}px`,
            transformStyle: 'preserve-3d',
            willChange: isOnScreen ? 'transform' : 'auto',
          }}
          className="flex items-center justify-center select-none"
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
                role={isOpen ? undefined : 'button'}
                tabIndex={isOpen ? -1 : 0}
                data-category-id={item.id}
                data-book-index={idx}
                aria-label={isOpen ? undefined : `${String(idx + 1).padStart(2, '0')} ${item.label}, ${item.countText}`}
                onMouseEnter={() => {
                  if (onBookHover) onBookHover(item, idx)
                }}
                onClick={(e) => {
                  e.stopPropagation()
                  if (isOpen) {
                    // Open book clicks never trigger select-book or re-snap
                    return
                  }
                  handleSelectBook(idx)
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    e.stopPropagation()
                    if (isOpen) {
                      triggerOpenFromData(item.id, idx)
                    } else {
                      handleSelectBook(idx)
                    }
                  }
                }}
                style={{
                  width: `${dims.spineW}px`,
                  height: `${dims.height}px`,
                  transformStyle: 'preserve-3d',
                  willChange: isOnScreen ? 'transform, width' : 'auto',
                }}
                className="bookshelf-book touch-pan-y-pinch relative shrink-0 cursor-pointer group focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37]"
              >
                {/* Hover lift wrapper (lifts closed spine 8px on desktop) */}
                <div
                  style={{ transformStyle: 'preserve-3d' }}
                  className={`relative w-full h-full ${!isMobile && !isOpen ? 'transition-transform duration-200 ease-out group-hover:-translate-y-2' : ''
                    }`}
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
                    className="absolute inset-0 rounded-xl"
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
                            loading="lazy"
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

                    {/* ── CLOSED BOOK SPINE FACE (z=2px, strictly hidden when absD < 0.35) ── */}
                    <div
                      ref={(el) => {
                        spineElsRef.current[idx] = el
                      }}
                      onClick={(e) => {
                        e.stopPropagation()
                        if (!isOpen) {
                          handleSelectBook(idx)
                        }
                      }}
                      style={{
                        backgroundColor: palette.bg,
                        backfaceVisibility: 'hidden',
                        transform: 'translateZ(2px)',
                        opacity: idx === 0 ? 0 : 1,
                        visibility: idx === 0 ? 'hidden' : 'visible',
                      }}
                      className="absolute inset-0 rounded-[11px] overflow-hidden flex flex-col items-center justify-between py-5 px-1 z-10"
                    >
                      <div
                        aria-hidden="true"
                        style={{
                          background: 'linear-gradient(to right, rgba(255,255,240,0.14), transparent 35%)',
                        }}
                        className="absolute inset-y-0 left-0 w-3 pointer-events-none"
                      />
                      <span
                        style={{ color: palette.num }}
                        className="font-['Poppins'] text-[11px] sm:text-xs font-bold tabular-nums tracking-wider relative z-10"
                      >
                        {String(idx + 1).padStart(2, '0')}
                      </span>

                      <span
                        style={{
                          color: palette.text,
                          writingMode: 'vertical-rl',
                          transform: 'rotate(180deg)',
                        }}
                        className={`font-['Poppins'] font-bold tracking-[0.14em] uppercase whitespace-nowrap truncate relative z-10 ${isMobile ? 'text-[10px] max-h-[240px]' : 'text-xs sm:text-sm max-h-[330px]'
                          }`}
                      >
                        {item.label}
                      </span>

                      <span style={{ backgroundColor: palette.num }} className="w-4 h-px opacity-60 relative z-10" />
                    </div>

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
                            if (!down) return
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
                          if (!down) return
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
      <div className="relative z-20 flex flex-wrap items-center justify-center gap-3 sm:gap-5 mt-5 px-4">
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
