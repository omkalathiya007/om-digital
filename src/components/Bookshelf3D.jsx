// src/components/Bookshelf3D.jsx
// Reusable scroll-driven 3D Bookshelf component for both Photo & Video departments.
// Driven by a single float (activeFloat) via GSAP ScrollTrigger + gsap.quickSetter
// with true 3D book faces (front cover, spine, and 14px solid side edge).
import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { Play, Film, ChevronLeft, ChevronRight } from 'lucide-react'
import { toWebPThumb } from '../lib/videoStore'
import { scrollToTarget } from './SmoothScroll'
import { useStartup } from '../lib/StartupContext'
import {
  getHasUserScrolled,
  getIsNavigating,
  setIsNavigating,
  killAllScrollMotion,
  ignoreScrollInputFor,
} from '../lib/scrollManager'

gsap.registerPlugin(ScrollTrigger)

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

  // Crossfade spine and front cover cleanly without CSS transitions
  const coverOpacity = Math.min(Math.max((openness - 0.2) / 0.55, 0), 1)
  const spineOpacity = Math.min(Math.max(1 - openness / 0.55, 0), 1)

  return {
    openness,
    width,
    rotateY,
    scale,
    overlayOpacity,
    translateZ,
    coverOpacity,
    spineOpacity,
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
  const spineElsRef = useRef([])
  const overlayElsRef = useRef([])
  const settersRef = useRef([])
  const trackSetterRef = useRef(null)
  const stRef = useRef(null)
  const activeFloatRef = useRef(0)
  const lastReportedIdxRef = useRef(0)
  const touchStartXRef = useRef(null)
  const isProgrammaticScrollRef = useRef(false)
  const isNavigatingToAlbumRef = useRef(false)
  const lastActionTsRef = useRef(0)
  const hasPlayedEntryRef = useRef(false)
  const isPointerOverCtaRef = useRef(false)
  const pointerDownRef = useRef(null)
  const settleTimerRef = useRef(null)
  const lastSettledRef = useRef(true)

  const { layoutReady, entryRevealReady } = useStartup()

  const [internalIndex, setInternalIndex] = useState(0)
  const [isCtaActive, setIsCtaActive] = useState(true)
  const [viewportMode, setViewportMode] = useState(getViewportMode)
  const [isOnScreen, setIsOnScreen] = useState(false)
  const [reducedMotion, setReducedMotion] = useState(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false
  )

  const count = items.length
  const activeIndex = useMemo(() => {
    const raw = controlledIndex !== undefined ? controlledIndex : internalIndex
    if (count === 0) return 0
    return Math.min(Math.max(raw, 0), count - 1)
  }, [controlledIndex, internalIndex, count])

  const setActive = useCallback(
    (nextIdx) => {
      const clamped = Math.min(Math.max(nextIdx, 0), Math.max(count - 1, 0))
      if (controlledIndex === undefined) {
        setInternalIndex(clamped)
      }
      if (onActiveChange) {
        onActiveChange(clamped)
      }
    },
    [controlledIndex, count, onActiveChange]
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
          if (s.coverOpacity) s.coverOpacity(pose.coverOpacity)
          if (s.spineOpacity) s.spineOpacity(pose.spineOpacity)
          if (s.overlayOpacity) s.overlayOpacity(pose.overlayOpacity)
        }

        // Toggle pointer-events so only the open book (abs(d) < 0.5) has active cover;
        // neighbor books only accept clicks on their visible spine face.
        const absD = Math.abs(d)
        const isCenterBook = absD < 0.5
        const coverEl = coverElsRef.current[i]
        if (coverEl) {
          coverEl.style.pointerEvents = isCenterBook ? 'auto' : 'none'
        }
        const spineEl = spineElsRef.current[i]
        if (spineEl) {
          spineEl.style.pointerEvents = isCenterBook ? 'none' : 'auto'
        }
      }

      // Settle detection: |d| < 0.02 activates the flat CTA button within 80ms
      const nearestD = Math.abs(activeFloat - Math.round(activeFloat))
      if (nearestD < 0.02) {
        if (!lastSettledRef.current && !settleTimerRef.current) {
          settleTimerRef.current = window.setTimeout(() => {
            settleTimerRef.current = null
            lastSettledRef.current = true
            setIsCtaActive(true)
          }, 80)
        }
      } else {
        if (settleTimerRef.current) {
          window.clearTimeout(settleTimerRef.current)
          settleTimerRef.current = null
        }
        if (lastSettledRef.current && !isPointerOverCtaRef.current) {
          lastSettledRef.current = false
          setIsCtaActive(false)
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

    const onResize = () => {
      setViewportMode(getViewportMode())
    }
    window.addEventListener('resize', onResize, { passive: true })

    return () => {
      mq.removeEventListener('change', onMqChange)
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
        coverOpacity: coverElsRef.current[i]
          ? gsap.quickSetter(coverElsRef.current[i], 'opacity')
          : null,
        spineOpacity: spineElsRef.current[i]
          ? gsap.quickSetter(spineElsRef.current[i], 'opacity')
          : null,
        overlayOpacity: overlayElsRef.current[i]
          ? gsap.quickSetter(overlayElsRef.current[i], 'opacity')
          : null,
      }
    })

    // Ensure shelf stage starts at full brightness and book 0 is open
    gsap.set(shelfStageRef.current, { scale: 1, opacity: 1, y: 0 })
    applyFloatPose(0)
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

      const st = ScrollTrigger.create({
        trigger: sectionRef.current,
        pin: true,
        anticipatePin: 1,
        scrub: 1,
        start: 'top top',
        end: `+=${totalScrollVh}%`,
        invalidateOnRefresh: true,
        snap: {
          snapTo: (value) => {
            if (
              getIsNavigating() ||
              isNavigatingToAlbumRef.current ||
              isPointerOverCtaRef.current ||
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
        },
        onUpdate: (self) => {
          if (getIsNavigating() || isNavigatingToAlbumRef.current || isPointerOverCtaRef.current) {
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
      })

      stRef.current = st
    }, sectionRef)

    return () => {
      ctx.revert()
      stRef.current = null
    }
  }, [layoutReady, count, isMobile, reducedMotion, dims, applyFloatPose])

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
        if (window.__omLenis) {
          window.__omLenis.scrollTo(targetY)
        } else {
          window.scrollTo({ top: targetY, behavior: 'smooth' })
        }
        window.setTimeout(() => {
          isProgrammaticScrollRef.current = false
        }, 700)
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
      if (!item || !onOpenAction) return

      onOpenAction(item, resolvedIdx, categoryId || item.id, stRef.current)
    },
    [items, activeIndex, onOpenAction]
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
        if (window.__omLenis) {
          window.__omLenis.scrollTo(targetY, { immediate: true, force: true })
        }
        window.scrollTo({ top: targetY, behavior: 'instant' })
      } else if (sectionRef.current) {
        scrollToTarget(sectionRef.current, -80, true)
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

  const handleTouchStart = (e) => {
    if (e.target?.closest?.('button, [data-flat-cta="true"]')) return
    touchStartXRef.current = e.touches[0].clientX
  }

  const handleTouchEnd = (e) => {
    if (e.target?.closest?.('button, [data-flat-cta="true"]')) {
      touchStartXRef.current = null
      return
    }
    if (touchStartXRef.current === null) return
    const delta = e.changedTouches[0].clientX - touchStartXRef.current
    touchStartXRef.current = null
    if (Math.abs(delta) > 40) {
      if (delta < 0 && activeIndex < count - 1) {
        handleSelectBook(activeIndex + 1)
      } else if (delta > 0 && activeIndex > 0) {
        handleSelectBook(activeIndex - 1)
      }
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
                        data-category-id={item.id}
                        data-book-index={idx}
                        onMouseEnter={() => {
                          if (onBookHover) onBookHover(item, idx)
                        }}
                        onClick={(e) => {
                          e.stopPropagation()
                          triggerOpenFromElement(e.currentTarget)
                        }}
                        style={{ background: 'linear-gradient(135deg, #F5E6BE, #D4AF37, #CD7F32)', color: '#101010' }}
                        className="min-h-[44px] text-xs py-2.5 px-4 mt-1 self-start rounded-xl font-semibold inline-flex items-center gap-1.5 shadow-md cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37]"
                      >
                        {showPlayIcon && <Play size={14} className="fill-current" />}
                        <span>{item.ctaLabel || ctaLabel}</span>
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
      onKeyDown={handleKeyDown}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      aria-label={title}
      className={`relative w-full bg-transparent overflow-x-clip focus:outline-none flex flex-col justify-center ${isMobile ? 'py-10' : 'min-h-screen py-12'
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

      {/* ── 3D Bookshelf Stage (perspective 1400px) ── */}
      <div
        ref={shelfStageRef}
        style={{
          perspective: '1400px',
          willChange: isOnScreen ? 'transform, opacity' : 'auto',
        }}
        className="relative w-full flex flex-col items-center justify-center overflow-hidden px-2"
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
                role="button"
                tabIndex={0}
                data-category-id={item.id}
                data-book-index={idx}
                aria-label={`${String(idx + 1).padStart(2, '0')} ${item.label}, ${item.countText}`}
                aria-expanded={isOpen}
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
                className="bookshelf-book relative shrink-0 cursor-pointer group focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37]"
              >
                {/* Hover lift wrapper (lifts closed spine 8px on desktop) */}
                <div
                  style={{ transformStyle: 'preserve-3d' }}
                  className={`relative w-full h-full ${!isMobile && !isOpen ? 'transition-transform duration-200 ease-out group-hover:-translate-y-2' : ''
                    }`}
                >
                  {/* ── 3D Right Side Edge (14px thickness) ── */}
                  <div
                    aria-hidden="true"
                    style={{
                      width: '14px',
                      height: '100%',
                      right: '-7px',
                      background: `linear-gradient(to right, ${palette.edge}, #0c0c0c)`,
                      transform: 'rotateY(90deg)',
                      backfaceVisibility: 'hidden',
                      borderTop: '1px solid rgba(212, 175, 55, 0.2)',
                      borderBottom: '1px solid rgba(212, 175, 55, 0.2)',
                    }}
                    className="absolute top-0 pointer-events-none"
                  />

                  {/* ── 3D Left Side Edge (14px thickness) ── */}
                  <div
                    aria-hidden="true"
                    style={{
                      width: '14px',
                      height: '100%',
                      left: '-7px',
                      background: `linear-gradient(to left, ${palette.edge}, #0c0c0c)`,
                      transform: 'rotateY(-90deg)',
                      backfaceVisibility: 'hidden',
                      borderTop: '1px solid rgba(212, 175, 55, 0.2)',
                      borderBottom: '1px solid rgba(212, 175, 55, 0.2)',
                    }}
                    className="absolute top-0 pointer-events-none"
                  />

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

                  {/* ── 3D Front Face (+7px) containing Cover + Spine + Brightness Overlay ── */}
                  <div
                    style={{
                      transform: 'translateZ(7px)',
                      backfaceVisibility: 'hidden',
                      backgroundColor: isOpen ? '#101010' : palette.bg,
                      borderColor: isOpen ? '#D4AF37' : palette.border,
                      boxShadow: isOpen
                        ? '0 26px 55px rgba(0, 0, 0, 0.78), 0 0 32px rgba(212, 175, 55, 0.32)'
                        : 'inset 3px 0 6px rgba(255,255,240,0.08), inset -4px 0 10px rgba(0,0,0,0.45), 0 16px 32px rgba(0,0,0,0.55)',
                    }}
                    className="absolute inset-0 rounded-xl border overflow-hidden"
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

                    {/* ── CLOSED BOOK SPINE FACE ── */}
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
                      style={{ backgroundColor: palette.bg, backfaceVisibility: 'hidden' }}
                      className="absolute inset-0 flex flex-col items-center justify-between py-5 px-1 z-10"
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

                    {/* ── OPEN BOOK FRONT COVER FACE ── */}
                    <div
                      ref={(el) => {
                        coverElsRef.current[idx] = el
                      }}
                      style={{ backgroundColor: '#101010', backfaceVisibility: 'hidden' }}
                      className="absolute inset-0 flex flex-col justify-between z-30"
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

                      {/* Bottom gradient to obsidian #101010 */}
                      <div
                        className="absolute inset-0 pointer-events-none"
                        style={{
                          background:
                            'linear-gradient(to top, #101010 0%, rgba(16,16,16,0.82) 32%, rgba(16,16,16,0.16) 64%, transparent 100%)',
                        }}
                      />

                      {/* Top Row: Number & Optional Format Badge */}
                      <div className="relative z-10 flex items-center justify-between p-4">
                        <span
                          style={{
                            borderColor: '#D4AF37',
                            color: '#F5E6BE',
                            backgroundColor: 'rgba(16, 16, 16, 0.8)',
                          }}
                          className="px-2.5 py-1 rounded-full text-[11px] font-['Poppins'] font-bold tabular-nums border backdrop-blur-sm"
                        >
                          {String(idx + 1).padStart(2, '0')}
                        </span>

                        {showFormatBadge &&
                          (item.isWide ? (
                            <span
                              style={{
                                borderColor: '#D4AF37',
                                color: '#D4AF37',
                                backgroundColor: 'rgba(16, 16, 16, 0.85)',
                              }}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[10px] font-['Poppins'] font-bold uppercase tracking-widest border backdrop-blur-sm"
                            >
                              <Film size={12} />
                              <span>16:9</span>
                            </span>
                          ) : (
                            <span
                              style={{
                                borderColor: 'rgba(212, 175, 55, 0.35)',
                                color: '#F5E6BE',
                                backgroundColor: 'rgba(16, 16, 16, 0.82)',
                              }}
                              className="px-2.5 py-1 rounded-md text-[10px] font-['Poppins'] font-bold uppercase tracking-widest border backdrop-blur-sm"
                            >
                              9:16 Reel
                            </span>
                          ))}
                      </div>

                      {/* Center spacer for flat Play Icon (Video Department only) */}
                      {showPlayIcon && <div className="my-auto h-16 pointer-events-none" aria-hidden="true" />}

                      {/* Bottom Info & CTA spacer (interactive button sits in flat non-rotated overlay) */}
                      <div className="relative z-40 p-4 sm:p-5 flex flex-col gap-1.5 mt-auto pointer-events-none">
                        <span
                          style={{
                            borderColor: '#D4AF37',
                            color: '#F5E6BE',
                            backgroundColor: 'rgba(16, 16, 16, 0.78)',
                          }}
                          className="self-start px-2.5 py-0.5 rounded-full border text-[10px] sm:text-[11px] font-['Poppins'] font-semibold uppercase tracking-[0.16em] pointer-events-none"
                        >
                          {item.badge || (item.isWide ? 'Demo Film' : 'Collection')}
                        </span>
                        <h3
                          style={{ color: '#F5E6BE' }}
                          className={`font-['Playfair_Display'] font-bold leading-tight pointer-events-none ${isMobile ? 'text-lg' : 'text-xl sm:text-2xl'
                            }`}
                        >
                          {item.label}
                        </h3>
                        <p style={{ color: '#FFFFF0', opacity: 0.8 }} className="font-['Poppins'] text-xs sm:text-sm mb-1.5 pointer-events-none">
                          {item.countText}
                        </p>
                        <div className="w-full min-h-[48px] pointer-events-none" aria-hidden="true" />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )
          })}
        </div>

        {/* ── Flat, Non-Rotated Interactive Overlay over the Centered Open Book ── */}
        {items[activeIndex] && (
          <div
            key="shelf-open-cta-overlay"
            style={{
              width: `${dims.openW}px`,
              height: `${dims.height}px`,
              left: '50%',
              top: `${(dims.height + 24) / 2}px`,
              transform: 'translate(-50%, -50%)',
              pointerEvents: 'none',
              zIndex: 60,
            }}
            className="absolute flex flex-col justify-between p-4 sm:p-5"
          >
            <div className="h-6 pointer-events-none" aria-hidden="true" />

            {showPlayIcon && (
              <div className="flex items-center justify-center my-auto pointer-events-none">
                <button
                  key="shelf-open-play"
                  type="button"
                  data-flat-cta="true"
                  data-category-id={items[activeIndex].id}
                  data-book-index={activeIndex}
                  aria-label={`Play ${items[activeIndex].label}`}
                  onPointerEnter={() => {
                    isPointerOverCtaRef.current = true
                    if (onBookHover) onBookHover(items[activeIndex], activeIndex)
                    if (Math.abs(activeFloatRef.current - activeIndex) < 0.2) {
                      applyFloatPose(activeIndex)
                      lastSettledRef.current = true
                      setIsCtaActive(true)
                    }
                  }}
                  onPointerLeave={() => {
                    isPointerOverCtaRef.current = false
                  }}
                  onPointerDown={(e) => {
                    e.stopPropagation()
                    pointerDownRef.current = {
                      x: e.clientX,
                      y: e.clientY,
                      categoryId: e.currentTarget.dataset.categoryId,
                      idx: Number(e.currentTarget.dataset.bookIndex),
                    }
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
                  onClick={(e) => e.stopPropagation()}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      e.stopPropagation()
                      triggerOpenFromData(items[activeIndex].id, activeIndex)
                    }
                  }}
                  style={{
                    background: 'linear-gradient(135deg, #F5E6BE, #D4AF37, #CD7F32)',
                    color: '#101010',
                    boxShadow: '0 0 30px rgba(212, 175, 55, 0.45)',
                    pointerEvents: isCtaActive ? 'auto' : 'none',
                    opacity: isCtaActive ? 1 : 0.75,
                  }}
                  className={`${
                    isMobile ? 'w-14 h-14' : 'w-16 h-16'
                  } rounded-full flex items-center justify-center hover:scale-105 active:scale-95 transition-transform duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37]`}
                >
                  <Play size={isMobile ? 22 : 26} className="fill-current ml-1" />
                </button>
              </div>
            )}

            <div className="mt-auto pointer-events-none">
              <button
                key="shelf-open-cta"
                type="button"
                data-flat-cta="true"
                data-category-id={items[activeIndex].id}
                data-book-index={activeIndex}
                onPointerEnter={() => {
                  isPointerOverCtaRef.current = true
                  if (onBookHover) onBookHover(items[activeIndex], activeIndex)
                  if (Math.abs(activeFloatRef.current - activeIndex) < 0.2) {
                    applyFloatPose(activeIndex)
                    lastSettledRef.current = true
                    setIsCtaActive(true)
                  }
                }}
                onPointerLeave={() => {
                  isPointerOverCtaRef.current = false
                }}
                onPointerDown={(e) => {
                  e.stopPropagation()
                  pointerDownRef.current = {
                    x: e.clientX,
                    y: e.clientY,
                    categoryId: e.currentTarget.dataset.categoryId,
                    idx: Number(e.currentTarget.dataset.bookIndex),
                  }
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
                onClick={(e) => e.stopPropagation()}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    e.stopPropagation()
                    triggerOpenFromData(items[activeIndex].id, activeIndex)
                  }
                }}
                style={{
                  background: 'linear-gradient(135deg, #F5E6BE, #D4AF37, #CD7F32)',
                  color: '#101010',
                  boxShadow: '0 10px 24px rgba(0, 0, 0, 0.45)',
                  pointerEvents: isCtaActive ? 'auto' : 'none',
                  opacity: isCtaActive ? 1 : 0.78,
                }}
                className="w-full min-h-[48px] py-3 px-4 rounded-xl font-['Poppins'] font-semibold text-xs sm:text-sm flex items-center justify-center gap-2 hover:brightness-110 active:scale-[0.98] active:brightness-95 transition-all duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37]"
              >
                {showPlayIcon && <Play size={14} className="fill-current" />}
                <span>{items[activeIndex].ctaLabel || ctaLabel}</span>
              </button>
            </div>
          </div>
        )}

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
            className="w-3/4 h-8 mx-auto -mt-3 rounded-full blur-xl opacity-45"
            style={{
              background:
                'radial-gradient(ellipse at center, rgba(212, 175, 55, 0.35) 0%, transparent 72%)',
            }}
          />
        </div>
      </div>

      {/* ── Bottom Controls: Prev/Next Arrows, Dots & Counter ── */}
      <div className="relative z-20 flex items-center justify-center gap-4 sm:gap-6 mt-5 px-4">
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
          className="w-9 h-9 rounded-full border flex items-center justify-center hover:border-[#D4AF37] disabled:opacity-35 disabled:cursor-not-allowed transition-all cursor-pointer"
        >
          <ChevronLeft size={18} />
        </button>

        <div className="flex items-center gap-2">
          {items.map((item, idx) => (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelectBook(idx)}
              aria-label={`Select ${item.label}`}
              style={{
                backgroundColor: idx === activeIndex ? '#D4AF37' : 'rgba(212, 175, 55, 0.3)',
              }}
              className={`h-2 rounded-full transition-all duration-300 cursor-pointer ${idx === activeIndex ? 'w-7' : 'w-2'
                }`}
            />
          ))}
        </div>

        <span
          style={{ color: '#D4AF37' }}
          className="font-['Poppins'] text-xs sm:text-sm font-semibold tracking-widest tabular-nums"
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
          className="w-9 h-9 rounded-full border flex items-center justify-center hover:border-[#D4AF37] disabled:opacity-35 disabled:cursor-not-allowed transition-all cursor-pointer"
        >
          <ChevronRight size={18} />
        </button>
      </div>
    </section>
  )
}
