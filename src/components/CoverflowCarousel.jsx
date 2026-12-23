// src/components/CoverflowCarousel.jsx
// Scroll-driven 3D Coverflow Carousel for Featured Masterpieces
import React, { useState, useEffect, useRef, useCallback } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import SectionHeading from './SectionHeading'

gsap.registerPlugin(ScrollTrigger)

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

  // Continuous float index (0 .. count-1) for smooth scrub interpolation
  const [activeFloat, setActiveFloat] = useState(0)
  const [viewportWidth, setViewportWidth] = useState(
    typeof window !== 'undefined' ? window.innerWidth : 1280
  )
  const [reducedMotion, setReducedMotion] = useState(false)

  // Center card mouse tilt state (desktop)
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 })

  // Touch swipe tracking (mobile)
  const touchStartX = useRef(null)

  const isMobile = viewportWidth < 768
  const isTablet = viewportWidth >= 768 && viewportWidth < 1024
  const activeIndex = Math.round(activeFloat)

  useEffect(() => {
    if (photos[activeIndex]) {
      onActivePhotoChange?.(photos[activeIndex])
    }
  }, [activeIndex, photos, onActivePhotoChange])

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    setReducedMotion(mq.matches)
    const onMqChange = (e) => setReducedMotion(e.matches)
    mq.addEventListener('change', onMqChange)

    const onResize = () => {
      setViewportWidth(window.innerWidth)
      ScrollTrigger.refresh()
    }
    window.addEventListener('resize', onResize, { passive: true })

    return () => {
      mq.removeEventListener('change', onMqChange)
      window.removeEventListener('resize', onResize)
    }
  }, [])

  // Scroll-driven pinning on tablet & desktop (disabled on mobile, reduced motion, or when controlled by parent scene)
  useEffect(() => {
    if (disableScrollPin || isMobile || reducedMotion || !sectionRef.current || !pinRef.current) {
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
        start: 'top top',
        end: '+=320%',
        scrub: 0.7,
        anticipatePin: 1,
        snap: {
          snapTo: (value) => {
            const step = 1 / (count - 1)
            return Math.round(value / step) * step
          },
          duration: { min: 0.2, max: 0.45 },
          delay: 0.08,
          ease: 'power2.out',
        },
        onUpdate: (self) => {
          setActiveFloat(self.progress * (count - 1))
        },
      })
    }, sectionRef)

    return () => {
      ctx.revert()
      stRef.current = null
    }
  }, [disableScrollPin, isMobile, reducedMotion, count])

  // Navigate to a specific card (syncs with ScrollTrigger when pinned)
  const goToIndex = useCallback(
    (idx) => {
      const clamped = Math.max(0, Math.min(count - 1, idx))
      if (!disableScrollPin && !isMobile && !reducedMotion && stRef.current) {
        const st = stRef.current
        const targetScroll = st.start + (st.end - st.start) * (clamped / (count - 1))
        window.scrollTo({ top: targetScroll, behavior: 'smooth' })
      } else {
        setActiveFloat(clamped)
      }
    },
    [count, disableScrollPin, isMobile, reducedMotion]
  )

  // Left / Right keyboard arrow support when section is in view
  useEffect(() => {
    const onKeyDown = (e) => {
      if (!sectionRef.current) return
      const rect = sectionRef.current.getBoundingClientRect()
      const inView = rect.top < window.innerHeight * 0.6 && rect.bottom > window.innerHeight * 0.4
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

  // Touch swipe handlers for mobile
  const handleTouchStart = (e) => {
    touchStartX.current = e.touches[0].clientX
  }

  const handleTouchEnd = (e) => {
    if (touchStartX.current === null) return
    const diff = touchStartX.current - e.changedTouches[0].clientX
    if (Math.abs(diff) > 40) {
      goToIndex(diff > 0 ? activeIndex + 1 : activeIndex - 1)
    }
    touchStartX.current = null
  }

  // Desktop center-card mouse tilt
  const handleCenterMouseMove = (e) => {
    if (isMobile || reducedMotion) return
    const rect = e.currentTarget.getBoundingClientRect()
    const x = (e.clientX - rect.left) / rect.width - 0.5
    const y = (e.clientY - rect.top) / rect.height - 0.5
    setTilt({ rx: -y * 8, ry: x * 8 })
  }

  const handleCenterMouseLeave = () => {
    setTilt({ rx: 0, ry: 0 })
  }

  // Card spacing per breakpoint
  const xStep = isMobile ? 165 : isTablet ? 210 : 250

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
            : 'min-h-screen py-12 md:py-16'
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

          {/* ── 3D Coverflow Stage ── */}
          <div
            ref={sceneRefs?.cardsStageRef}
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
            className="relative w-full h-[340px] sm:h-[400px] lg:h-[440px] flex items-center justify-center select-none"
            style={{
              perspective: reducedMotion ? 'none' : '1200px',
              transformStyle: 'preserve-3d',
              willChange: sceneRefs ? 'transform, opacity' : undefined,
            }}
          >
            {/* Soft Gold Radial Glow behind the center card */}
            <div
              ref={sceneRefs?.glowRef}
              aria-hidden="true"
              className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[300px] sm:w-[380px] h-[380px] sm:h-[440px] rounded-full pointer-events-none"
              style={{
                background:
                  'radial-gradient(circle, rgba(245,224,157,0.22) 0%, rgba(245,224,157,0.06) 45%, transparent 72%)',
                willChange: sceneRefs ? 'opacity' : undefined,
              }}
            />

            {photos.map((photo, idx) => {
              const offset = idx - activeFloat
              const absOffset = Math.abs(offset)

              // Visibility limits by breakpoint: Desktop = 5, Tablet = 3, Mobile = 1 + peeks
              const maxVisible = isMobile ? 1.3 : isTablet ? 1.5 : 2.5
              const isHidden = absOffset > maxVisible
              const isCenter = Math.round(activeFloat) === idx

              // Scale: 1 at center -> 0.8 at 1 -> 0.65 at 2
              const scale =
                absOffset <= 1
                  ? 1 - absOffset * 0.2
                  : Math.max(0.65, 0.8 - (absOffset - 1) * 0.15)

              // Opacity: 1 at center -> 0.68 at 1 -> 0.5 at 2
              const opacity = isHidden
                ? 0
                : absOffset <= 1
                  ? 1 - absOffset * 0.32
                  : Math.max(0.5, 0.68 - (absOffset - 1) * 0.18)

              // Blur: 0 at center -> 1.5px at 1 -> 3px at 2 (disabled for reduced motion)
              const blurPx = reducedMotion ? 0 : Math.min(3, absOffset * 1.5)

              // 3D rotation & depth (disabled for reduced motion)
              const rotateY = reducedMotion ? 0 : Math.max(-28, Math.min(28, -offset * 25))
              const translateZ = reducedMotion ? 0 : -absOffset * 120
              const translateX = offset * xStep
              const zIndex = Math.round(30 - absOffset * 10)

              return (
                <div
                  key={photo.id}
                  onClick={() => !isCenter && goToIndex(idx)}
                  onMouseMove={isCenter ? handleCenterMouseMove : undefined}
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
                  className={`absolute w-[230px] sm:w-[275px] lg:w-[310px] aspect-[3/4] rounded-[24px] overflow-hidden bg-[#161616] will-change-transform ${isCenter ? 'cursor-default' : 'cursor-pointer'
                    }`}
                  style={{
                    zIndex,
                    opacity,
                    pointerEvents: isHidden ? 'none' : 'auto',
                    filter: blurPx > 0.05 ? `blur(${blurPx.toFixed(2)}px)` : 'none',
                    transform: `translate3d(${translateX}px, 0, ${translateZ}px) scale(${scale}) rotateY(${rotateY}deg) ${isCenter && !reducedMotion
                      ? `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`
                      : ''
                      }`,
                    transition:
                      isMobile || reducedMotion
                        ? 'transform 0.45s cubic-bezier(0.22,1,0.36,1), opacity 0.4s ease, filter 0.4s ease'
                        : 'box-shadow 0.3s ease, border-color 0.3s ease',
                    border: isCenter
                      ? '1.5px solid rgba(245, 224, 157, 0.8)'
                      : '1px solid rgba(245, 224, 157, 0.25)',
                    boxShadow: isCenter
                      ? '0 25px 60px rgba(0, 0, 0, 0.75), 0 0 40px rgba(245, 224, 157, 0.16)'
                      : '0 15px 35px rgba(0, 0, 0, 0.6)',
                  }}
                >
                  <img
                    src={photo.url}
                    alt={photo.alt}
                    width={600}
                    height={800}
                    loading="lazy"
                    onLoad={() => {
                      onImageLoad?.()
                      if (!disableScrollPin && !isMobile && !reducedMotion) {
                        ScrollTrigger.refresh()
                      }
                    }}
                    className="w-full h-full object-cover"
                    draggable={false}
                  />

                  {/* Bottom dark gradient + badge + title */}
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0A0A0A] via-[#0A0A0A]/35 to-transparent flex items-end p-5 sm:p-6">
                    <div className="text-left">
                      <span className="inline-block px-3 py-1 rounded-full text-[11px] font-semibold bg-[#F5E09D] text-[#0A0A0A] uppercase tracking-wider mb-2">
                        {photo.category}
                      </span>
                      <h3 className="font-['Playfair_Display'] text-xl sm:text-2xl font-bold text-[#F5F1E8] leading-snug">
                        {photo.alt}
                      </h3>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>

          {/* ── Counter, Arrows & Dots ── */}
          <div ref={sceneRefs?.controlsRef} className="mt-6 flex flex-col items-center gap-3" style={{ willChange: sceneRefs ? 'transform, opacity' : undefined }}>
            <div className="flex items-center gap-5">
              <button
                type="button"
                onClick={() => goToIndex(activeIndex - 1)}
                disabled={activeIndex === 0}
                aria-label="Previous masterpiece"
                className="w-10 h-10 rounded-full bg-[#161616] border border-[#F5E09D]/30 text-[#F5E09D] flex items-center justify-center hover:bg-[#F5E09D] hover:text-[#0A0A0A] disabled:opacity-30 disabled:pointer-events-none transition-colors"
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
                className="w-10 h-10 rounded-full bg-[#161616] border border-[#F5E09D]/30 text-[#F5E09D] flex items-center justify-center hover:bg-[#F5E09D] hover:text-[#0A0A0A] disabled:opacity-30 disabled:pointer-events-none transition-colors"
              >
                <ChevronRight size={20} />
              </button>
            </div>

            {/* Dots */}
            <div className="flex items-center gap-2">
              {photos.map((photo, idx) => (
                <button
                  key={photo.id}
                  type="button"
                  onClick={() => goToIndex(idx)}
                  aria-label={`Show ${photo.alt}`}
                  className={`h-2 rounded-full transition-all duration-300 ${activeIndex === idx
                    ? 'w-7 bg-[#F5E09D]'
                    : 'w-2 bg-[#A8A29A]/40 hover:bg-[#F5E09D]/60'
                    }`}
                />
              ))}
            </div>
          </div>

          {/* ── Gallery CTA ── */}
          <div ref={sceneRefs?.ctaRef} className="text-center mt-6" style={{ willChange: sceneRefs ? 'transform, opacity' : undefined }}>
            <Link
              to="/gallery"
              className="inline-flex items-center gap-2 text-base text-[#F5E09D] font-medium hover:underline"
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
