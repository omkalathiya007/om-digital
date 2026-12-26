// src/components/CoverflowCarousel.jsx
// Scroll-driven 3D Coverflow Carousel for Featured Masterpieces
import React, { useState, useEffect, useRef, useCallback } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import SectionHeading from './SectionHeading'
import { toWebPThumb } from '../lib/videoStore'
import {
  subscribePointerFrame,
  registerRectElement,
  getCachedRect,
} from '../lib/pointerManager'
import { useStartup } from '../lib/StartupContext'
import {
  initScrollEnvironment,
  getHasUserScrolled,
  getStableViewportHeight,
  isTouchDevice,
  classifySwipeIntent,
  scrollToPosition,
} from '../lib/scrollManager'

gsap.registerPlugin(ScrollTrigger)
initScrollEnvironment()

export default function CoverflowCarousel({
  photos,
  disableScrollPin = false,
  onActivePhotoChange,
  onImageLoad,
  sceneRefs = null,
}) {
  const count = photos.length
  const sectionRef = useRef(null)
  const pinRef = useRef(null)
  const stRef = useRef(null)

  const { layoutReady } = useStartup()

  // Continuous float index (0 .. count-1) for smooth scrub interpolation
  const [activeFloat, setActiveFloat] = useState(0)
  const [viewportWidth, setViewportWidth] = useState(
    typeof window !== 'undefined' ? window.innerWidth : 1280
  )
  const [reducedMotion, setReducedMotion] = useState(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false
  )
  const [isTouch, setIsTouch] = useState(() => isTouchDevice())

  // Center card mouse tilt via DOM ref (zero React re-renders)
  const centerTiltRef = useRef(null)
  const centerHoverRef = useRef(false)

  // Touch swipe tracking (strict horizontal intent, passive listeners)
  const stageElRef = useRef(null)
  const touchStateRef = useRef(null)
  const activeIndexRef = useRef(0)

  const isMobile = viewportWidth < 768
  const isTablet = viewportWidth >= 768 && viewportWidth < 1024
  const activeIndex = Math.round(activeFloat)

  useEffect(() => {
    activeIndexRef.current = activeIndex
  }, [activeIndex])

  useEffect(() => {
    if (photos[activeIndex]) {
      onActivePhotoChange?.(photos[activeIndex])
    }
  }, [activeIndex, photos, onActivePhotoChange])

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const onMqChange = (e) => setReducedMotion(e.matches)
    mq.addEventListener('change', onMqChange)

    const pointerMq = window.matchMedia('(pointer: coarse)')
    const onPointerChange = (e) => setIsTouch(e.matches)
    pointerMq.addEventListener('change', onPointerChange)

    const onResize = () => {
      setViewportWidth(window.innerWidth)
    }
    window.addEventListener('resize', onResize, { passive: true })

    return () => {
      mq.removeEventListener('change', onMqChange)
      pointerMq.removeEventListener('change', onPointerChange)
      window.removeEventListener('resize', onResize)
    }
  }, [])

  // Scroll-driven pinning on tablet & desktop (disabled on mobile, reduced motion, or when controlled by parent scene)
  useEffect(() => {
    if (!layoutReady || disableScrollPin || isMobile || reducedMotion || !sectionRef.current || !pinRef.current) {
      if (stRef.current) {
        stRef.current.kill()
        stRef.current = null
      }
      return
    }

    const ctx = gsap.context(() => {
      const config = {
        trigger: sectionRef.current,
        pin: pinRef.current,
        pinSpacing: true,
        start: 'top top',
        end: () => `+=${Math.round(getStableViewportHeight() * 3.2)}`,
        scrub: isTouch ? true : 0.7,
        anticipatePin: isTouch ? 0 : 1,
        onUpdate: (self) => {
          setActiveFloat(Math.min(Math.max(self.progress, 0), 1) * (count - 1))
        },
      }
      if (!isTouch) {
        config.snap = {
          snapTo: (value) => {
            if (!getHasUserScrolled()) return value
            const step = 1 / (count - 1)
            return Math.round(value / step) * step
          },
          duration: { min: 0.2, max: 0.45 },
          delay: 0.08,
          ease: 'power2.out',
        }
      }
      stRef.current = ScrollTrigger.create(config)
    }, sectionRef)

    return () => {
      ctx.revert()
      stRef.current = null
    }
  }, [layoutReady, disableScrollPin, isMobile, isTouch, reducedMotion, count])

  // Navigate to a specific card (syncs cleanly via unified scrollManager helper)
  const goToIndex = useCallback(
    (idx) => {
      const clamped = Math.max(0, Math.min(count - 1, idx))
      setActiveFloat(clamped)
      if (!disableScrollPin && !isMobile && !reducedMotion && stRef.current) {
        const st = stRef.current
        const targetScroll = st.start + (st.end - st.start) * (clamped / (count - 1))
        scrollToPosition(targetScroll, { immediate: true, lockMs: 120 })
      }
    },
    [count, disableScrollPin, isMobile, reducedMotion]
  )

  // Left / Right keyboard arrow support when section is in view
  useEffect(() => {
    const onKeyDown = (e) => {
      if (!sectionRef.current) return
      const tag = e.target?.tagName?.toLowerCase()
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || e.target?.isContentEditable) return
      if (document.querySelector('.lightbox-overlay')) return
      const rect = sectionRef.current.getBoundingClientRect()
      const stableVh = getStableViewportHeight()
      const inView = rect.top < stableVh * 0.6 && rect.bottom > stableVh * 0.4
      if (!inView) return

      if (e.key === 'ArrowRight') {
        e.preventDefault()
        goToIndex(activeIndex + 1)
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault()
        goToIndex(activeIndex - 1)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [activeIndex, goToIndex])

  // Passive touch listeners: react ONLY to horizontal intent (< 30 deg from horizontal, distance > 12px)
  useEffect(() => {
    const el = stageElRef.current
    if (!el) return

    const onTouchStart = (e) => {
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
        goToIndex(dx < 0 ? activeIndexRef.current + 1 : activeIndexRef.current - 1)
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
  }, [goToIndex])

  const setStageRef = useCallback(
    (node) => {
      stageElRef.current = node
      const extRef = sceneRefs?.cardsStageRef
      if (!extRef) return
      if (typeof extRef === 'function') extRef(node)
      else extRef.current = node
    },
    [sceneRefs]
  )

  // Desktop center-card mouse tilt via shared pointerManager + cached rect
  useEffect(() => {
    if (isMobile || reducedMotion) return
    const el = centerTiltRef.current
    if (!el) return
    const unregRect = registerRectElement(el)
    const unsubFrame = subscribePointerFrame((st, isFast) => {
      if (!centerHoverRef.current || isFast || !st.visible || !centerTiltRef.current) return
      const rect = getCachedRect(centerTiltRef.current)
      if (!rect || rect.width === 0 || rect.height === 0) return
      const x = (st.x - rect.left) / rect.width - 0.5
      const y = (st.y - rect.top) / rect.height - 0.5
      centerTiltRef.current.style.transform = `perspective(1000px) rotateX(${(-y * 8).toFixed(2)}deg) rotateY(${(x * 8).toFixed(2)}deg)`
    })
    return () => {
      unregRect()
      unsubFrame()
    }
  }, [isMobile, reducedMotion, activeIndex])

  const handleCenterMouseEnter = () => {
    if (isMobile || reducedMotion) return
    centerHoverRef.current = true
  }

  const handleCenterMouseLeave = () => {
    centerHoverRef.current = false
    if (centerTiltRef.current) {
      centerTiltRef.current.style.transform = 'perspective(1000px) rotateX(0deg) rotateY(0deg)'
    }
  }

  // Card spacing per breakpoint so neighbors show ~45% of their photo beside the center card
  const xStep = isMobile ? 185 : isTablet ? 255 : 300

  return (
    <section
      ref={sectionRef}
      aria-label="Featured Masterpieces Coverflow"
      className="w-full relative z-10"
    >
      <div
        ref={pinRef}
        className={`w-full flex flex-col justify-center overflow-x-clip ${disableScrollPin
          ? 'py-6 md:py-10'
          : isMobile || reducedMotion
            ? 'py-16'
            : 'min-h-svh-screen py-12 md:py-16'
          }`}
      >
        <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <SectionHeading
            title="Featured Masterpieces"
            subtitle="Explore our cinematic captures. Scroll or select any frame to step into the story."
            disableMotion={Boolean(sceneRefs)}
            titleRef={sceneRefs?.titleRef}
            subtitleRef={sceneRefs?.subtitleRef}
            dividerRef={sceneRefs?.dividerRef}
          />

          {/* ── 3D Coverflow Stage (per-card perspective keeps hit-testing flat & accurate) ── */}
          <div
            ref={setStageRef}
            className="touch-pan-y-pinch relative w-full h-[340px] sm:h-[400px] lg:h-[440px] flex items-center justify-center select-none"
            style={{
              touchAction: 'pan-y pinch-zoom',
              willChange: sceneRefs ? 'transform, opacity' : undefined,
            }}
          >
            {/* Clean faint gold floor line gradient under the carousel (no muddy halo) */}
            <div
              ref={sceneRefs?.glowRef}
              aria-hidden="true"
              className="absolute left-1/2 bottom-0 -translate-x-1/2 w-[78%] max-w-3xl h-[2px] pointer-events-none rounded-full"
              style={{
                background:
                  'linear-gradient(90deg, transparent 0%, rgba(212,175,55,0.45) 50%, transparent 100%)',
              }}
            />

            {photos.map((photo, idx) => {
              const offset = idx - activeFloat
              const absOffset = Math.abs(offset)

              // Visibility limits by breakpoint: Desktop = 5, Tablet = 3, Mobile = 1 + peeks
              const maxVisible = isMobile ? 1.3 : isTablet ? 1.5 : 2.5
              const isHidden = absOffset > maxVisible
              const isCenter = Math.round(activeFloat) === idx
              const isFar = absOffset >= 1.5

              // Scale: 1 at center -> 0.88 at 1 -> 0.76 at 2
              const scale =
                absOffset <= 1
                  ? 1 - absOffset * 0.12
                  : Math.max(0.76, 0.88 - (absOffset - 1) * 0.12)

              // Opacity: 1 center, 0.85 first neighbors, 0.6 far cards
              const opacity = isHidden
                ? 0
                : absOffset <= 1
                  ? 1 - absOffset * 0.15
                  : Math.max(0.6, 0.85 - (absOffset - 1) * 0.25)

              // Keep photos sharp: 0 blur on center & first neighbors, skip blur on mobile
              const filterValue = reducedMotion
                ? 'none'
                : isCenter
                  ? 'brightness(1)'
                  : isFar && !isMobile
                    ? 'brightness(0.8) blur(1px)'
                    : 'brightness(0.8)'

              // Consistent 3D angles: ~28deg on first neighbors, ~40deg on far cards
              const absRotate =
                absOffset <= 1
                  ? absOffset * 28
                  : Math.min(40, 28 + (absOffset - 1) * 12)
              const rotateY = reducedMotion ? 0 : (offset > 0 ? -absRotate : absRotate)
              const translateX = offset * xStep
              // Strict stacking: center always on top, then first neighbors, then far cards
              const zIndex = Math.round(50 - absOffset * 15)

              return (
                <div
                  key={photo.id}
                  onClick={() => !isCenter && goToIndex(idx)}
                  onMouseEnter={isCenter ? handleCenterMouseEnter : undefined}
                  onMouseLeave={isCenter ? handleCenterMouseLeave : undefined}
                  role="button"
                  tabIndex={isHidden ? -1 : 0}
                  aria-label={`${photo.alt} (${photo.category})`}
                  aria-current={isCenter ? 'true' : undefined}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      goToIndex(idx)
                    }
                  }}
                  className={`touch-pan-y-pinch absolute w-[230px] sm:w-[275px] lg:w-[310px] aspect-[3/4] rounded-[24px] overflow-hidden bg-[#101010] will-change-transform ${isCenter ? 'cursor-default' : 'cursor-pointer'
                    }`}
                  style={{
                    zIndex,
                    opacity,
                    pointerEvents: isHidden ? 'none' : 'auto',
                    transform: reducedMotion
                      ? `translateX(${translateX}px) scale(${scale})`
                      : `translateX(${translateX}px) perspective(1400px) scale(${scale}) rotateY(${rotateY}deg)`,
                    transition:
                      'transform 0.6s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.6s cubic-bezier(0.22, 1, 0.36, 1)',
                    border: isCenter
                      ? '1px solid #D4AF37'
                      : '1px solid rgba(212, 175, 55, 0.22)',
                    boxShadow: isCenter
                      ? '0 20px 40px -20px rgba(0,0,0,0.6), 0 0 30px rgba(212,175,55,0.25)'
                      : '0 20px 40px -20px rgba(0,0,0,0.6)',
                    backfaceVisibility: 'hidden',
                    WebkitBackfaceVisibility: 'hidden',
                  }}
                >
                  <div
                    ref={isCenter ? centerTiltRef : undefined}
                    style={{ transition: 'transform 0.18s ease-out', transformStyle: 'preserve-3d' }}
                    className="w-full h-full relative"
                  >
                    <img
                      src={toWebPThumb(photo.url, 960)}
                      alt={photo.alt}
                      width={960}
                      height={1280}
                      loading="lazy"
                      decoding="async"
                      onLoad={() => {
                        onImageLoad?.()
                      }}
                      style={{
                        filter: filterValue,
                        imageRendering: 'auto',
                      }}
                      className="w-full h-full object-cover rounded-[24px]"
                      draggable={false}
                    />

                    {/* Light bottom-only gradient (no dark overlay over the photo) */}
                    <div
                      className="absolute inset-x-0 bottom-0 h-[42%] pointer-events-none"
                      style={{
                        background:
                          'linear-gradient(to top, rgba(16,16,16,0.75) 0%, transparent 100%)',
                      }}
                    />

                    {/* Badge & title — visible ONLY on center card to keep text sharp */}
                    <div
                      className="absolute inset-x-0 bottom-0 flex items-end p-5 sm:p-6 pointer-events-none"
                      style={{
                        opacity: isCenter ? 1 : 0,
                        transition: 'opacity 0.35s ease',
                      }}
                    >
                      <div className="text-left">
                        <span
                          className="inline-block px-3 py-1 rounded-full text-[11px] font-semibold bg-[#D4AF37] text-[#101010] uppercase tracking-wider mb-2"
                          style={{ textShadow: 'none' }}
                        >
                          {photo.category}
                        </span>
                        <h3
                          className="font-['Playfair_Display'] text-xl sm:text-2xl font-bold text-[#FFFFF0] leading-snug"
                          style={{ textShadow: '0 2px 10px rgba(0,0,0,0.7)' }}
                        >
                          {photo.alt}
                        </h3>
                      </div>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>

          {/* ── Counter, Arrows & Dots ── */}
          <div ref={sceneRefs?.controlsRef} className="relative z-20 mt-6 flex flex-col items-center gap-2" style={{ willChange: sceneRefs ? 'transform, opacity' : undefined }}>
            <div className="flex items-center gap-5">
              <button
                type="button"
                onClick={() => goToIndex(activeIndex - 1)}
                disabled={activeIndex === 0}
                aria-label="Previous masterpiece"
                className="w-11 h-11 rounded-full bg-[#161616] border border-[#F5E09D]/30 text-[#F5E09D] flex items-center justify-center hover:bg-[#F5E09D] hover:text-[#0A0A0A] disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer"
              >
                <ChevronLeft size={20} />
              </button>

              <span className="font-['Poppins'] text-sm font-semibold tracking-widest text-[#F5E09D] tabular-nums">
                {String(activeIndex + 1).padStart(2, '0')} / {String(count).padStart(2, '0')}
              </span>

              <button
                type="button"
                onClick={() => goToIndex(activeIndex + 1)}
                disabled={activeIndex === count - 1}
                aria-label="Next masterpiece"
                className="w-11 h-11 rounded-full bg-[#161616] border border-[#F5E09D]/30 text-[#F5E09D] flex items-center justify-center hover:bg-[#F5E09D] hover:text-[#0A0A0A] disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer"
              >
                <ChevronRight size={20} />
              </button>
            </div>

            {/* Dots (sleek visual bar inside >=44px tap area) */}
            <div className="flex items-center gap-0.5">
              {photos.map((photo, idx) => (
                <button
                  key={photo.id}
                  type="button"
                  onClick={() => goToIndex(idx)}
                  aria-label={`Show ${photo.alt}`}
                  className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full cursor-pointer group"
                >
                  <span
                    className={`h-2 rounded-full transition-all duration-300 ${activeIndex === idx
                      ? 'w-7 bg-[#F5E09D]'
                      : 'w-2 bg-[#A8A29A]/40 group-hover:bg-[#F5E09D]/60'
                      }`}
                  />
                </button>
              ))}
            </div>
          </div>

          {/* ── Gallery CTA ── */}
          <div ref={sceneRefs?.ctaRef} className="relative z-20 text-center mt-2" style={{ willChange: sceneRefs ? 'transform, opacity' : undefined }}>
            <Link
              to="/gallery"
              className="inline-flex items-center gap-2 min-h-[44px] px-3 text-base text-[#F5E09D] font-medium hover:underline"
            >
              <span>View all 50+ works in full gallery</span>
              <ArrowRight size={24} />
            </Link>
          </div>
        </div>
      </div>
    </section>
  )
}
