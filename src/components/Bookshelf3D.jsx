// src/components/Bookshelf3D.jsx
// Reusable scroll-driven 3D bookshelf component synced to the global Luxury theme tokens.
// Supports GSAP ScrollTrigger pinning on desktop/tablet, swipe & tap on mobile,
// keyboard arrows, dots/counter, and reduced-motion fallback.
import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { Play, Film, ChevronLeft, ChevronRight } from 'lucide-react'
import { toWebPThumb } from '../lib/videoStore'

gsap.registerPlugin(ScrollTrigger)

// Alternating spine palette using ONLY global CSS theme tokens.
// Every text/background pair meets WCAG AA (>= 4.5:1):
// - Charcoal var(--card) + Ivory var(--text)
// - Bronze var(--bronze) + Obsidian var(--bg)
// - Champagne var(--champagne) + Obsidian var(--bg)
// - Obsidian var(--bg) (1px gold border) + Champagne var(--champagne)
// - Gold var(--gold) + Obsidian var(--bg)
const SPINE_PALETTE = [
  { bg: 'var(--card)', text: 'var(--text)', num: 'var(--champagne)', border: 'var(--border)', edge: 'rgba(255, 255, 240, 0.14)' },
  { bg: 'var(--bronze)', text: 'var(--bg)', num: 'var(--bg)', border: 'rgba(16, 16, 16, 0.28)', edge: 'rgba(255, 255, 240, 0.25)' },
  { bg: 'var(--champagne)', text: 'var(--bg)', num: 'var(--bg)', border: 'var(--border)', edge: 'rgba(255, 255, 255, 0.45)' },
  { bg: 'var(--bg)', text: 'var(--champagne)', num: 'var(--text)', border: 'var(--gold)', edge: 'rgba(212, 175, 55, 0.32)' },
  { bg: 'var(--gold)', text: 'var(--bg)', num: 'var(--bg)', border: 'rgba(16, 16, 16, 0.22)', edge: 'rgba(255, 255, 240, 0.38)' },
]

function getViewportMode() {
  if (typeof window === 'undefined') return 'desktop'
  if (window.innerWidth < 768) return 'mobile'
  if (window.innerWidth < 1024) return 'tablet'
  return 'desktop'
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
  desktopHeight = 540,
}) {
  const sectionRef = useRef(null)
  const shelfStageRef = useRef(null)
  const stRef = useRef(null)
  const touchStartXRef = useRef(null)
  const isProgrammaticScrollRef = useRef(false)

  const [internalIndex, setInternalIndex] = useState(0)
  const [hoveredIdx, setHoveredIdx] = useState(null)
  const [viewportMode, setViewportMode] = useState(getViewportMode)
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
      return { spineW: 40, openW: 220, height: 390, gap: 6 }
    }
    if (isTablet) {
      return { spineW: 52, openW: 290, height: Math.min(desktopHeight, 440), gap: 10 }
    }
    return { spineW: 64, openW: 340, height: desktopHeight, gap: 12 }
  }, [isMobile, isTablet, desktopHeight])

  const trackOffsetX = useMemo(() => {
    if (count === 0) return 0
    const totalW =
      (count - 1) * dims.spineW + dims.openW + Math.max(0, count - 1) * dims.gap
    const activeCenter =
      activeIndex * (dims.spineW + dims.gap) + dims.openW / 2
    return totalW / 2 - activeCenter
  }, [activeIndex, count, dims])

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const onMqChange = (e) => setReducedMotion(e.matches)
    mq.addEventListener('change', onMqChange)

    const onResize = () => {
      setViewportMode(getViewportMode())
      ScrollTrigger.refresh()
    }
    window.addEventListener('resize', onResize, { passive: true })

    return () => {
      mq.removeEventListener('change', onMqChange)
      window.removeEventListener('resize', onResize)
    }
  }, [])

  useEffect(() => {
    if (count === 0) return
    items.forEach((item) => {
      if (!item.coverUrl) return
      const img = new Image()
      img.onload = () => ScrollTrigger.refresh()
      img.src = toWebPThumb(item.coverUrl, 720)
    })
  }, [items, count])

  // GSAP ScrollTrigger pinning (keeps shelf strictly at opacity 1 whenever visible so it never ghosts)
  useEffect(() => {
    if (count === 0 || !sectionRef.current || !shelfStageRef.current) return
    if (reducedMotion || isMobile) return

    const ctx = gsap.context(() => {
      // Scale-only entry so the shelf is never stuck faded/ghosted while scrolling
      gsap.fromTo(
        shelfStageRef.current,
        { scale: 0.94 },
        {
          scale: 1,
          duration: 0.65,
          ease: 'power3.out',
          clearProps: 'scale',
          scrollTrigger: {
            trigger: sectionRef.current,
            start: 'top 85%',
            once: true,
          },
        }
      )

      if (count <= 1) return

      const st = ScrollTrigger.create({
        trigger: sectionRef.current,
        pin: true,
        anticipatePin: 1,
        scrub: 1,
        start: 'top top',
        end: `+=${count * 100}%`,
        invalidateOnRefresh: true,
        snap: {
          snapTo: 1 / (count - 1),
          duration: { min: 0.18, max: 0.4 },
          delay: 0.06,
          ease: 'power2.out',
        },
        onUpdate: (self) => {
          if (isProgrammaticScrollRef.current) return
          const idx = Math.round(self.progress * (count - 1))
          setActive(idx)
        },
      })

      stRef.current = st
    }, sectionRef)

    return () => {
      ctx.revert()
      stRef.current = null
    }
  }, [count, isMobile, reducedMotion, setActive])

  const handleSelectBook = useCallback(
    (idx) => {
      const clamped = Math.min(Math.max(idx, 0), Math.max(count - 1, 0))
      setActive(clamped)

      const st = stRef.current
      if (st && count > 1) {
        isProgrammaticScrollRef.current = true
        const targetY = st.start + (st.end - st.start) * (clamped / (count - 1))
        window.scrollTo({ top: targetY, behavior: 'smooth' })
        window.setTimeout(() => {
          isProgrammaticScrollRef.current = false
        }, 650)
      }
    },
    [count, setActive]
  )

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
    touchStartXRef.current = e.touches[0].clientX
  }

  const handleTouchEnd = (e) => {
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

  // ── Reduced-motion fallback ──
  if (reducedMotion) {
    return (
      <section id={id} className="w-full py-12 sm:py-16 bg-transparent">
        <div className="text-center mb-10 px-4">
          <div className="inline-flex items-center justify-center gap-4 mb-2">
            <span style={{ backgroundColor: 'var(--gold)' }} className="h-px w-8 sm:w-14" />
            <h2 style={{ color: 'var(--gold)' }} className="font-['Poppins'] text-xs sm:text-sm uppercase tracking-[0.3em] font-semibold">
              {title}
            </h2>
            <span style={{ backgroundColor: 'var(--gold)' }} className="h-px w-8 sm:w-14" />
          </div>
          <p style={{ color: 'var(--text)', opacity: 0.7 }} className="font-['Poppins'] text-sm">{subtitle}</p>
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
                  width: isOpen ? 300 : 88,
                  height: 360,
                  backgroundColor: isOpen ? 'var(--bg)' : palette.bg,
                  borderColor: isOpen ? 'var(--gold)' : palette.border,
                  willChange: 'width',
                }}
                className="relative rounded-xl border overflow-hidden cursor-pointer transition-all duration-300 shrink-0"
              >
                {isOpen ? (
                  <div className="relative w-full h-full">
                    {cover ? (
                      <img
                        src={cover}
                        alt={item.label}
                        loading="lazy"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div style={{ backgroundColor: 'var(--card)' }} className="w-full h-full" />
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
                          style={{ borderColor: 'var(--gold)', color: 'var(--champagne)', backgroundColor: 'rgba(16,16,16,0.82)' }}
                          className="self-start px-2.5 py-0.5 rounded-full text-[11px] font-semibold border"
                        >
                          {item.badge || (item.isWide ? '16:9 Demo' : '9:16 Reel')}
                        </span>
                      )}
                      <h3 style={{ color: 'var(--champagne)' }} className="font-['Playfair_Display'] text-xl font-bold leading-snug">
                        {item.label}
                      </h3>
                      <p style={{ color: 'var(--text)', opacity: 0.78 }} className="text-xs font-['Poppins']">{item.countText}</p>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          if (onOpenAction) onOpenAction(item, idx)
                        }}
                        style={{ background: 'var(--gold-gradient)', color: 'var(--bg)' }}
                        className="text-xs py-2.5 px-4 mt-1 self-start rounded-xl font-semibold inline-flex items-center gap-1.5 shadow-md cursor-pointer"
                      >
                        {showPlayIcon && <Play size={14} className="fill-current" />}
                        <span>{item.ctaLabel || ctaLabel}</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-between py-4 px-2">
                    <span
                      style={{ color: palette.num }}
                      className="font-['Poppins'] text-xs font-bold tabular-nums"
                    >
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
      className={`relative w-full bg-transparent overflow-x-clip focus:outline-none flex flex-col justify-center ${
        isMobile ? 'py-10' : 'min-h-screen py-12'
      }`}
    >
      {/* Faint seamless gold ambient glow behind the shelf (no straight edges) */}
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(ellipse 65% 55% at 50% 52%, rgba(212, 175, 55, 0.07) 0%, transparent 72%)',
        }}
      />

      {/* ── Centered Gold Title & Subtitle ── */}
      <div className="text-center px-4 mb-8 sm:mb-12 relative z-20">
        <div className="inline-flex items-center justify-center gap-3 sm:gap-5 mb-2.5">
          <span style={{ backgroundColor: 'var(--gold)' }} className="h-px w-8 sm:w-16" />
          <h2 style={{ color: 'var(--gold)' }} className="font-['Poppins'] text-xs sm:text-sm md:text-base uppercase tracking-[0.32em] font-semibold">
            {title}
          </h2>
          <span style={{ backgroundColor: 'var(--gold)' }} className="h-px w-8 sm:w-16" />
        </div>
        <p style={{ color: 'var(--text)', opacity: 0.7 }} className="font-['Poppins'] text-xs sm:text-sm tracking-wide">
          {subtitle}
        </p>
      </div>

      {/* ── 3D Bookshelf Stage (always opacity: 1 when visible) ── */}
      <div
        ref={shelfStageRef}
        style={{ perspective: '1400px', opacity: 1 }}
        className="relative w-full flex flex-col items-center justify-center overflow-hidden px-2"
      >
        <div
          style={{
            height: `${dims.height + 16}px`,
            transform: `translate3d(${trackOffsetX}px, 0, 0)`,
            transition: 'transform 0.55s cubic-bezier(0.22, 1, 0.36, 1)',
            willChange: 'transform',
            gap: `${dims.gap}px`,
            transformStyle: 'preserve-3d',
          }}
          className="flex items-center justify-center select-none"
        >
          {items.map((item, idx) => {
            const isOpen = idx === activeIndex
            const isHovered = !isOpen && !isMobile && hoveredIdx === idx
            const dist = idx - activeIndex
            const absDist = Math.abs(dist)
            const palette = SPINE_PALETTE[idx % SPINE_PALETTE.length]
            const cover = toWebPThumb(item.coverUrl, 720)

            // Neighbor 3D tilt: +/- 22..28deg toward center, softer on mobile
            const tiltDeg = isOpen
              ? 0
              : isMobile
              ? dist < 0
                ? 10
                : -10
              : dist < 0
              ? Math.min(28, 20 + absDist * 2.5)
              : -Math.min(28, 20 + absDist * 2.5)

            // Dim neighbors via dark overlay instead of fading book opacity to transparent
            const dimOverlayOpacity = isOpen
              ? 0
              : Math.min(0.45, 0.14 + absDist * 0.08)

            return (
              <div
                key={item.id}
                role="button"
                tabIndex={0}
                aria-label={`${String(idx + 1).padStart(2, '0')} ${item.label}, ${item.countText}`}
                aria-expanded={isOpen}
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                onClick={() => {
                  if (isOpen && onOpenAction) {
                    onOpenAction(item, idx)
                  } else {
                    handleSelectBook(idx)
                  }
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    if (isOpen && onOpenAction) {
                      onOpenAction(item, idx)
                    } else {
                      handleSelectBook(idx)
                    }
                  }
                }}
                style={{
                  width: `${isOpen ? dims.openW : dims.spineW}px`,
                  height: `${dims.height}px`,
                  transform: `translateY(${isHovered ? -8 : 0}px) rotateY(${tiltDeg}deg) translateZ(${isOpen ? 24 : 0}px)`,
                  opacity: 1,
                  backgroundColor: isOpen ? 'var(--bg)' : palette.bg,
                  borderColor: isOpen ? 'var(--gold)' : palette.border,
                  transformStyle: 'preserve-3d',
                  boxShadow: isOpen
                    ? '0 26px 55px rgba(0, 0, 0, 0.72), 0 0 32px var(--glow)'
                    : 'inset 3px 0 6px rgba(255,255,255,0.08), inset -4px 0 10px rgba(0,0,0,0.45), 0 16px 32px rgba(0,0,0,0.52)',
                  transition:
                    'width 0.55s cubic-bezier(0.22, 1, 0.36, 1), transform 0.45s cubic-bezier(0.22, 1, 0.36, 1)',
                  willChange: 'transform, width',
                }}
                className="bookshelf-book relative shrink-0 rounded-xl border overflow-hidden cursor-pointer group"
              >
                {/* Edge highlight on closed spine */}
                {!isOpen && (
                  <div
                    aria-hidden="true"
                    style={{ background: `linear-gradient(to right, ${palette.edge}, transparent 35%)` }}
                    className="absolute inset-y-0 left-0 w-3 pointer-events-none z-10"
                  />
                )}

                {/* Subtle dark dimming overlay on neighbor spines (never transparent ghosting) */}
                {!isOpen && dimOverlayOpacity > 0 && (
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 pointer-events-none z-20"
                    style={{ backgroundColor: `rgba(16, 16, 16, ${dimOverlayOpacity})` }}
                  />
                )}

                {isOpen ? (
                  /* ── OPEN BOOK COVER ── */
                  <div className="relative w-full h-full flex flex-col justify-between">
                    {cover ? (
                      <img
                        src={cover}
                        alt={item.label}
                        loading="lazy"
                        width={dims.openW}
                        height={dims.height}
                        onLoad={() => ScrollTrigger.refresh()}
                        className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                        draggable={false}
                      />
                    ) : (
                      <div style={{ backgroundColor: 'var(--card)' }} className="absolute inset-0" />
                    )}

                    {/* Bottom gradient to obsidian #101010 */}
                    <div
                      className="absolute inset-0 pointer-events-none"
                      style={{
                        background:
                          'linear-gradient(to top, #101010 0%, rgba(16,16,16,0.82) 30%, rgba(16,16,16,0.16) 62%, transparent 100%)',
                      }}
                    />

                    {/* Top Row: Number & Optional Format Badge */}
                    <div className="relative z-10 flex items-center justify-between p-4">
                      <span
                        style={{
                          borderColor: 'var(--gold)',
                          color: 'var(--champagne)',
                          backgroundColor: 'rgba(16, 16, 16, 0.78)',
                        }}
                        className="px-2.5 py-1 rounded-full text-[11px] font-['Poppins'] font-bold tabular-nums border backdrop-blur-sm"
                      >
                        {String(idx + 1).padStart(2, '0')}
                      </span>

                      {showFormatBadge && (
                        item.isWide ? (
                          <span
                            style={{ borderColor: 'var(--gold)', color: 'var(--gold)', backgroundColor: 'rgba(16, 16, 16, 0.85)' }}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[10px] font-['Poppins'] font-bold uppercase tracking-widest border backdrop-blur-sm"
                          >
                            <Film size={12} />
                            <span>16:9</span>
                          </span>
                        ) : (
                          <span
                            style={{ borderColor: 'var(--border)', color: 'var(--champagne)', backgroundColor: 'rgba(16, 16, 16, 0.8)' }}
                            className="px-2.5 py-1 rounded-md text-[10px] font-['Poppins'] font-bold uppercase tracking-widest border backdrop-blur-sm"
                          >
                            9:16 Reel
                          </span>
                        )
                      )}
                    </div>

                    {/* Decorative film strip perforations for 16:9 demo book */}
                    {showFormatBadge && item.isWide && (
                      <div
                        aria-hidden="true"
                        style={{ borderColor: 'var(--border)' }}
                        className="relative z-10 mx-4 h-3 border-y flex items-center justify-between px-1 pointer-events-none opacity-70"
                      >
                        {Array.from({ length: 10 }).map((_, sIdx) => (
                          <span
                            key={sIdx}
                            style={{ backgroundColor: 'var(--gold)' }}
                            className="w-2.5 h-1.5 rounded-[1px] opacity-60"
                          />
                        ))}
                      </div>
                    )}

                    {/* Center Large Circular Gold Play Icon (Videos only) */}
                    {showPlayIcon && (
                      <div className="relative z-10 flex items-center justify-center my-auto">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation()
                            if (onOpenAction) onOpenAction(item, idx)
                          }}
                          aria-label={`Play ${item.label}`}
                          style={{
                            background: 'var(--gold-gradient)',
                            color: 'var(--bg)',
                            boxShadow: '0 0 32px var(--glow)',
                          }}
                          className={`${
                            isMobile ? 'w-14 h-14' : 'w-20 h-20'
                          } rounded-full flex items-center justify-center group-hover:scale-110 transition-transform duration-300 cursor-pointer`}
                        >
                          <Play
                            size={isMobile ? 22 : 30}
                            className="fill-current ml-1"
                          />
                        </button>
                      </div>
                    )}

                    {/* Bottom Info & CTA */}
                    <div className="relative z-10 p-4 sm:p-6 flex flex-col gap-2">
                      <span
                        style={{
                          borderColor: 'var(--gold)',
                          color: 'var(--champagne)',
                          backgroundColor: 'rgba(16, 16, 16, 0.72)',
                        }}
                        className="self-start px-2.5 py-0.5 rounded-full border text-[10px] sm:text-[11px] font-['Poppins'] font-semibold uppercase tracking-[0.18em]"
                      >
                        {item.badge || (item.isWide ? 'Demo Film' : 'Collection')}
                      </span>
                      <h3
                        style={{ color: 'var(--champagne)' }}
                        className={`font-['Playfair_Display'] font-bold leading-tight ${
                          isMobile ? 'text-xl' : 'text-2xl sm:text-[26px]'
                        }`}
                      >
                        {item.label}
                      </h3>
                      <p
                        style={{ color: 'var(--text)', opacity: 0.78 }}
                        className="font-['Poppins'] text-xs sm:text-sm mb-2"
                      >
                        {item.countText}
                      </p>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          if (onOpenAction) onOpenAction(item, idx)
                        }}
                        style={{
                          background: 'var(--gold-gradient)',
                          color: 'var(--bg)',
                          boxShadow: '0 10px 24px rgba(0, 0, 0, 0.45)',
                        }}
                        className="w-full py-2.5 sm:py-3 px-4 rounded-xl font-['Poppins'] font-semibold text-xs sm:text-sm flex items-center justify-center gap-2 hover:brightness-110 transition-all cursor-pointer"
                      >
                        {showPlayIcon && <Play size={15} className="fill-current" />}
                        <span>{item.ctaLabel || ctaLabel}</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  /* ── CLOSED BOOK SPINE ── */
                  <div className="w-full h-full flex flex-col items-center justify-between py-5 px-1 relative z-10">
                    <span
                      style={{ color: palette.num }}
                      className="font-['Poppins'] text-[11px] sm:text-xs font-bold tabular-nums tracking-wider"
                    >
                      {String(idx + 1).padStart(2, '0')}
                    </span>

                    <span
                      style={{
                        color: palette.text,
                        writingMode: 'vertical-rl',
                        transform: 'rotate(180deg)',
                      }}
                      className={`font-['Poppins'] font-bold tracking-[0.14em] uppercase whitespace-nowrap truncate ${
                        isMobile ? 'text-[10px] max-h-[250px]' : 'text-xs sm:text-sm max-h-[340px]'
                      }`}
                    >
                      {item.label}
                    </span>

                    <span
                      style={{ backgroundColor: palette.num }}
                      className="w-4 h-px opacity-60"
                    />
                  </div>
                )}
              </div>
            )
          })}
        </div>

        {/* ── Faint Gold Floor Glow Line Under the Shelf ── */}
        <div
          aria-hidden="true"
          className="relative w-full max-w-4xl mx-auto mt-6 sm:mt-8 h-[2px] pointer-events-none"
        >
          <div
            className="w-full h-full rounded-full"
            style={{
              background:
                'linear-gradient(90deg, transparent 0%, rgba(212, 175, 55, 0.55) 50%, transparent 100%)',
            }}
          />
          <div
            className="w-3/4 h-8 mx-auto -mt-3 rounded-full blur-xl opacity-45"
            style={{
              background:
                'radial-gradient(ellipse at center, var(--glow) 0%, transparent 72%)',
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
            backgroundColor: 'var(--card)',
            borderColor: 'var(--border)',
            color: 'var(--gold)',
          }}
          className="w-9 h-9 rounded-full border flex items-center justify-center hover:border-[var(--gold)] disabled:opacity-35 disabled:cursor-not-allowed transition-all cursor-pointer"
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
                backgroundColor: idx === activeIndex ? 'var(--gold)' : 'rgba(212, 175, 55, 0.3)',
              }}
              className={`h-2 rounded-full transition-all duration-300 cursor-pointer ${
                idx === activeIndex ? 'w-7' : 'w-2'
              }`}
            />
          ))}
        </div>

        <span
          style={{ color: 'var(--gold)' }}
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
            backgroundColor: 'var(--card)',
            borderColor: 'var(--border)',
            color: 'var(--gold)',
          }}
          className="w-9 h-9 rounded-full border flex items-center justify-center hover:border-[var(--gold)] disabled:opacity-35 disabled:cursor-not-allowed transition-all cursor-pointer"
        >
          <ChevronRight size={18} />
        </button>
      </div>
    </section>
  )
}
