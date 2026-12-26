// src/components/CinematicServices.jsx
// Scroll-driven 4-scene cinematic services showcase using GSAP ScrollTrigger
import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { ArrowRight } from 'lucide-react'
import { SERVICES, PHOTOS } from '../data/sampleData'
import { useStartup } from '../lib/StartupContext'
import {
  initScrollEnvironment,
  getHasUserScrolled,
  getStableViewportHeight,
  isTouchDevice,
  scrollToPosition,
} from '../lib/scrollManager'

gsap.registerPlugin(ScrollTrigger)
initScrollEnvironment()

const FALLBACK_PHOTOS = {
  Wedding: 'https://images.unsplash.com/photo-1519741497674-611481863552?w=1280&fm=webp&q=75',
  'Song Shoot': 'https://images.unsplash.com/photo-1508700115892-45ecd05ae2ad?w=1280&fm=webp&q=75',
  Engagement: 'https://images.unsplash.com/photo-1543599538-a6c4f6cc5c05?w=1280&fm=webp&q=75',
  'Baby Shower': 'https://images.unsplash.com/photo-1503454537195-1dcabb73ffb9?w=1280&fm=webp&q=75',
}

import { toWebPThumb } from '../lib/videoStore'

function toCompressedWebP(url) {
  return toWebPThumb(url, 1280)
}

export default function CinematicServices() {
  const sectionRef = useRef(null)
  const stRef = useRef(null)
  const bgRefs = useRef([])
  const slideRefs = useRef([])
  const titleRefs = useRef([])
  const metaRefs = useRef([])
  const progressWrapRef = useRef(null)
  const progressTrackRef = useRef(null)
  const progressFillRef = useRef(null)
  const progressDotRef = useRef(null)
  const counterRef = useRef(null)
  const lastSceneRef = useRef(1)
  const { layoutReady } = useStartup()

  const [activeIndex, setActiveIndex] = useState(0)
  const [reducedMotion, setReducedMotion] = useState(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false
  )
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 768 : false
  )
  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true
  )
  const [isTouch, setIsTouch] = useState(() => isTouchDevice())
  const [isOnScreen, setIsOnScreen] = useState(false)

  const scenes = useMemo(() => {
    return SERVICES.map((srv) => {
      const matchedPhoto =
        PHOTOS.find((p) => p.category.toLowerCase() === srv.title.toLowerCase())?.url ||
        FALLBACK_PHOTOS[srv.title]
      const linkTo = `/gallery?category=${encodeURIComponent(srv.title)}`
      return {
        ...srv,
        bgUrl: toCompressedWebP(matchedPhoto),
        linkTo,
      }
    })
  }, [])

  // Listen for reduced-motion / pointer / width resize (debounced refresh handled globally)
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const onMqChange = (e) => setReducedMotion(e.matches)
    mq.addEventListener('change', onMqChange)

    const pointerMq = window.matchMedia('(pointer: coarse)')
    const onPointerChange = (e) => setIsTouch(e.matches)
    pointerMq.addEventListener('change', onPointerChange)

    const onResize = () => {
      setIsMobile(window.innerWidth < 768)
      setIsDesktop(window.innerWidth >= 1024)
    }
    window.addEventListener('resize', onResize, { passive: true })

    return () => {
      mq.removeEventListener('change', onMqChange)
      pointerMq.removeEventListener('change', onPointerChange)
      window.removeEventListener('resize', onResize)
    }
  }, [])

  // Single GSAP Timeline with ScrollTrigger pinning (created once layoutReady is true)
  useEffect(() => {
    lastSceneRef.current = 1
    if (!layoutReady || reducedMotion || !sectionRef.current) {
      return
    }

    let lineTween = null
    const count = scenes.length
    const ctx = gsap.context(() => {
      const setFillScaleX = progressFillRef.current
        ? gsap.quickSetter(progressFillRef.current, 'scaleX')
        : null
      const setDotX = progressDotRef.current
        ? gsap.quickSetter(progressDotRef.current, 'x', 'px')
        : null

      let trackWidth = progressTrackRef.current
        ? progressTrackRef.current.getBoundingClientRect().width
        : 0

      const syncProgressUI = (rawProgress, force = false) => {
        const p = Math.max(0, Math.min(1, rawProgress))
        if (setFillScaleX) setFillScaleX(p)
        if (setDotX) setDotX(p * trackWidth)

        const scene = count > 1 ? Math.min(count, Math.round(p * (count - 1)) + 1) : 1
        if (force || scene !== lastSceneRef.current) {
          lastSceneRef.current = scene
          if (counterRef.current) {
            counterRef.current.textContent = `${String(scene).padStart(2, '0')} / ${String(count).padStart(2, '0')}`
          }
          setActiveIndex(scene - 1)
        }
      }

      const setLineVisible = (visible) => {
        if (!progressWrapRef.current) return
        if (lineTween) lineTween.kill()
        lineTween = gsap.to(progressWrapRef.current, {
          opacity: visible ? 1 : 0,
          duration: 0.2,
          ease: 'power2.out',
          overwrite: 'auto',
        })
      }

      if (progressFillRef.current) {
        gsap.set(progressFillRef.current, { scaleX: 0, transformOrigin: 'left center' })
      }
      if (progressDotRef.current) {
        gsap.set(progressDotRef.current, { x: 0 })
      }
      if (progressWrapRef.current) {
        gsap.set(progressWrapRef.current, { opacity: 0 })
      }

      // Restrict animated blur strictly to desktop (>=1024px) for smooth tablet/mobile GPU performance
      const useBlur = isDesktop
      const maxExitBlur = 'blur(12px)'
      const maxBgBlur = 'blur(20px)'
      const maxEnterBlur = 'blur(14px)'
      const exitScale = isMobile ? 1.5 : 2.5
      const enterScale = isMobile ? 1.4 : 2.2
      const shiftX = isMobile ? 25 : 45

      // Initialize all 4 scenes
      scenes.forEach((_, idx) => {
        const isFirst = idx === 0
        gsap.set(bgRefs.current[idx], {
          opacity: isFirst ? 1 : 0,
          scale: isFirst ? 1 : 1.08,
          ...(useBlur ? { filter: isFirst ? 'blur(0px)' : maxEnterBlur } : { filter: 'none' }),
          force3D: true,
        })
        gsap.set(slideRefs.current[idx], {
          pointerEvents: isFirst ? 'auto' : 'none',
        })
        gsap.set(titleRefs.current[idx], {
          xPercent: isFirst ? 0 : shiftX,
          scale: isFirst ? 1 : enterScale,
          ...(useBlur ? { filter: isFirst ? 'blur(0px)' : maxEnterBlur } : { filter: 'none' }),
          opacity: isFirst ? 1 : 0,
          force3D: true,
        })
        gsap.set(metaRefs.current[idx], {
          y: isFirst ? 0 : 28,
          opacity: isFirst ? 1 : 0,
          force3D: true,
        })
      })

      const pinMultiple = isMobile ? 2.4 : 4.0

      const scrollTriggerConfig = {
        trigger: sectionRef.current,
        pin: true,
        pinSpacing: true,
        anticipatePin: isTouch ? 0 : 1,
        scrub: isTouch ? true : 1,
        start: 'top top',
        end: () => `+=${Math.round(getStableViewportHeight() * pinMultiple)}`,
        invalidateOnRefresh: true,
        onUpdate: (self) => {
          syncProgressUI(self.progress)
        },
        onEnter: () => {
          setIsOnScreen(true)
          setLineVisible(true)
        },
        onEnterBack: () => {
          setIsOnScreen(true)
          setLineVisible(true)
        },
        onLeave: () => {
          setIsOnScreen(false)
          setLineVisible(false)
        },
        onLeaveBack: () => {
          setIsOnScreen(false)
          setLineVisible(false)
        },
        onRefresh: (self) => {
          trackWidth = progressTrackRef.current
            ? progressTrackRef.current.getBoundingClientRect().width
            : 0
          syncProgressUI(self.progress, true)
          setIsOnScreen(self.isActive)
          setLineVisible(self.isActive)
        },
      }

      // Turn off ScrollTrigger snap on touch devices so it never fights momentum scroll
      if (!isTouch && count > 1) {
        scrollTriggerConfig.snap = {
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

      const tl = gsap.timeline({
        scrollTrigger: scrollTriggerConfig,
      })

      stRef.current = tl.scrollTrigger

      // Build 3 sequential transitions (each 1 unit long: t = i .. i+1)
      for (let i = 0; i < count - 1; i++) {
        // 1. Outgoing giant title scales up, moves left, fades out (blur on desktop only)
        tl.to(
          titleRefs.current[i],
          {
            scale: exitScale,
            xPercent: -shiftX,
            ...(useBlur ? { filter: maxExitBlur } : {}),
            opacity: 0,
            duration: 0.55,
            ease: 'power2.in',
            force3D: true,
          },
          i
        )

        // 2. Outgoing bg scales to 1.1, cross-fades out (blur on desktop only); incoming bg settles sharp
        tl.to(
          bgRefs.current[i],
          {
            ...(useBlur ? { filter: maxBgBlur } : {}),
            scale: 1.1,
            opacity: 0,
            duration: 0.7,
            ease: 'power1.inOut',
            force3D: true,
          },
          i
        )
        tl.to(
          bgRefs.current[i + 1],
          {
            opacity: 1,
            scale: 1,
            ...(useBlur ? { filter: 'blur(0px)' } : {}),
            duration: 0.75,
            ease: 'power2.out',
            force3D: true,
          },
          i + 0.25
        )

        // 3. Outgoing description & Explore link fade down and out
        tl.to(
          metaRefs.current[i],
          {
            y: 24,
            opacity: 0,
            duration: 0.4,
            ease: 'power2.in',
            force3D: true,
          },
          i
        )

        // Switch pointer-events cleanly at exact midpoint (matches Math.round threshold)
        tl.set(slideRefs.current[i], { pointerEvents: 'none' }, i + 0.5)
        tl.set(slideRefs.current[i + 1], { pointerEvents: 'auto' }, i + 0.5)

        // 4. Incoming title enters from right, settles to scale 1
        tl.to(
          titleRefs.current[i + 1],
          {
            xPercent: 0,
            scale: 1,
            ...(useBlur ? { filter: 'blur(0px)' } : {}),
            opacity: 1,
            duration: 0.6,
            ease: 'power3.out',
            force3D: true,
          },
          i + 0.35
        )

        // 5. Incoming description & link fade up into place
        tl.to(
          metaRefs.current[i + 1],
          {
            y: 0,
            opacity: 1,
            duration: 0.45,
            ease: 'power2.out',
            force3D: true,
          },
          i + 0.55
        )
      }
    }, sectionRef)

    return () => {
      if (lineTween) lineTween.kill()
      ctx.revert()
      stRef.current = null
    }
  }, [layoutReady, reducedMotion, isMobile, isDesktop, isTouch, scenes])

  const scrollToScene = useCallback(
    (idx) => {
      const clamped = Math.max(0, Math.min(scenes.length - 1, idx))
      setActiveIndex(clamped)
      lastSceneRef.current = clamped + 1
      if (counterRef.current) {
        counterRef.current.textContent = `${String(clamped + 1).padStart(2, '0')} / ${String(scenes.length).padStart(2, '0')}`
      }
      const st = stRef.current
      if (!st || scenes.length <= 1) return
      const target = st.start + (st.end - st.start) * (clamped / (scenes.length - 1))
      scrollToPosition(target, { immediate: true, lockMs: 120 })
    },
    [scenes.length]
  )

  // Reduced-motion fallback: normal stacked list of cards with simple fade-in
  if (reducedMotion) {
    return (
      <section id="services" className="w-full py-16 md:py-24 relative z-10">
        <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="mb-12">
            <div className="flex items-center gap-3 mb-3">
              <span className="h-px w-10 bg-[#F5E09D]" />
              <span className="text-xs tracking-[0.25em] text-[#F5E09D] uppercase font-semibold font-['Poppins']">
                OUR SIGNATURE SERVICES
              </span>
            </div>
            <h2 className="font-['Playfair_Display'] text-3xl sm:text-5xl font-bold gold-text">
              Crafted for Every Milestone
            </h2>
          </div>

          <div className="space-y-6">
            {scenes.map((srv) => (
              <motion.div
                key={srv.id}
                initial={{ opacity: 0 }}
                whileInView={{ opacity: 1 }}
                viewport={{ once: true }}
                transition={{ duration: 0.4 }}
                className="glass-card p-6 sm:p-8 border border-[#F5E09D]/20 flex flex-col sm:flex-row sm:items-center justify-between gap-6"
              >
                <div className="max-w-xl">
                  <div className="flex items-center gap-3 mb-3">
                    <span className="w-11 h-11 rounded-xl bg-[#F5E09D]/15 border border-[#F5E09D]/40 flex items-center justify-center text-xl">
                      {srv.icon}
                    </span>
                    <h3 className="font-['Playfair_Display'] text-2xl sm:text-3xl font-bold text-[#F5E09D]">
                      {srv.title}
                    </h3>
                  </div>
                  <p className="text-[#A8A29A] text-base font-['Poppins'] leading-relaxed">
                    {srv.desc}
                  </p>
                </div>
                <Link to={srv.linkTo} className="btn-gold shrink-0">
                  <span>Explore {srv.title}</span>
                  <ArrowRight size={20} />
                </Link>
              </motion.div>
            ))}
          </div>
        </div>
      </section>
    )
  }

  return (
    <section
      id="services"
      ref={sectionRef}
      aria-label="Our Signature Services"
      className="relative w-full h-svh-screen overflow-hidden isolate z-10"
    >
      {/* ── Full-Screen Background Photo Layers ── */}
      <div className="absolute inset-0 z-0 pointer-events-none">
        {scenes.map((srv, idx) => (
          <div
            key={srv.id}
            ref={(el) => {
              bgRefs.current[idx] = el
            }}
            style={{
              willChange: isOnScreen ? (isMobile ? 'transform, opacity' : 'transform, opacity, filter') : 'auto',
              transform: 'translateZ(0)',
            }}
            className="absolute inset-0 overflow-hidden"
          >
            <img
              src={srv.bgUrl}
              alt=""
              width={1280}
              height={720}
              className="w-full h-full object-cover"
              draggable={false}
            />
            {/* Darkening overlay + edge vignette to #0A0A0A */}
            <div
              className="absolute inset-0"
              style={{
                background:
                  'linear-gradient(to bottom, #0A0A0A 0%, rgba(10,10,10,0.7) 25%, rgba(10,10,10,0.7) 75%, #0A0A0A 100%)',
              }}
            />
            <div
              className="absolute inset-0"
              style={{
                background:
                  'linear-gradient(to right, rgba(10,10,10,0.88) 0%, rgba(10,10,10,0.45) 55%, rgba(10,10,10,0.85) 100%)',
              }}
            />
          </div>
        ))}
      </div>

      {/* ── Foreground Content Container ── */}
      <div className="relative z-10 w-full h-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col justify-between py-10 sm:py-14">
        {/* Top-Left Label */}
        <div className="flex items-center gap-3 pt-6 sm:pt-8">
          <span className="h-px w-10 sm:w-14 bg-[#F5E09D]" />
          <span className="text-[11px] sm:text-xs tracking-[0.28em] text-[#F5E09D] uppercase font-semibold font-['Poppins']">
            OUR SIGNATURE SERVICES
          </span>
        </div>

        {/* Center-Left Giant Headlines + Right Vertical Index */}
        <div className="relative flex-1 flex items-center">
          {/* 4 Overlaid Service Scenes */}
          <div className="relative w-full md:w-[74%] min-h-[260px] sm:min-h-[340px] flex items-center">
            {scenes.map((srv, idx) => {
              const isActive = activeIndex === idx
              return (
              <div
                key={srv.id}
                ref={(el) => {
                  slideRefs.current[idx] = el
                }}
                aria-hidden={!isActive}
                style={{
                  zIndex: isActive ? 10 : 1,
                }}
                className="absolute inset-x-0 flex flex-col justify-center"
              >
                <div
                  ref={(el) => {
                    titleRefs.current[idx] = el
                  }}
                  style={{
                    willChange: isOnScreen ? (isMobile ? 'transform, opacity' : 'transform, opacity, filter') : 'auto',
                    transform: 'translateZ(0)',
                    opacity: idx === 0 ? 1 : 0,
                  }}
                  className="flex items-center gap-3 sm:gap-5 flex-wrap mb-4 sm:mb-6"
                >
                  <h2
                    style={{
                      fontSize: isMobile
                        ? 'clamp(2.5rem, 12vw, 5rem)'
                        : 'clamp(4rem, 9.5vw, 11rem)',
                    }}
                    className="font-['Playfair_Display'] font-black text-[#F5E09D] leading-[0.98] tracking-tight break-words"
                  >
                    {srv.title}
                  </h2>
                  <span
                    aria-hidden="true"
                    className="w-11 h-11 sm:w-14 sm:h-14 rounded-2xl bg-[#F5E09D]/15 border border-[#F5E09D]/45 flex items-center justify-center text-xl sm:text-2xl shrink-0 md:backdrop-blur-sm"
                  >
                    {srv.icon}
                  </span>
                </div>

                <div
                  ref={(el) => {
                    metaRefs.current[idx] = el
                  }}
                  style={{
                    willChange: isOnScreen ? 'transform, opacity' : 'auto',
                    transform: 'translateZ(0)',
                    opacity: idx === 0 ? 1 : 0,
                  }}
                >
                  <p className="font-['Poppins'] text-sm sm:text-lg text-[#A8A29A] max-w-[480px] leading-relaxed mb-6 sm:mb-8">
                    {srv.desc}
                  </p>
                  <Link to={srv.linkTo} tabIndex={isActive ? 0 : -1} className="btn-gold">
                    <span>Explore {srv.title}</span>
                    <ArrowRight size={20} />
                  </Link>
                </div>
              </div>
              )
            })}
          </div>

          {/* Right Side Vertical Index (Desktop & Tablet) */}
          <nav
            aria-label="Services scene index"
            className="hidden md:flex flex-col items-end gap-2 ml-auto pl-6 z-20"
          >
            {scenes.map((srv, idx) => {
              const isActive = activeIndex === idx
              return (
                <button
                  key={srv.id}
                  type="button"
                  onClick={() => scrollToScene(idx)}
                  className={`min-h-[44px] flex items-center gap-3 text-right transition-all duration-300 cursor-pointer font-['Poppins'] ${
                    isActive
                      ? 'text-[#F5E09D] scale-105 font-semibold text-base lg:text-lg'
                      : 'text-[#A8A29A]/70 hover:text-[#F5F1E8] text-sm'
                  }`}
                >
                  <span className="tabular-nums opacity-80">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <span>{srv.title}</span>
                  <span
                    className={`h-px transition-all duration-300 ${
                      isActive ? 'w-7 bg-[#F5E09D]' : 'w-3 bg-[#A8A29A]/40'
                    }`}
                  />
                </button>
              )
            })}
          </nav>
        </div>

        {/* Bottom Progress Bar, Mobile Dots & Counter */}
        <div className="w-full flex flex-col gap-3">
          {/* Mobile Dots (>=44px tap area around sleek 8px bar) */}
          <div className="flex md:hidden items-center justify-center gap-0.5">
            {scenes.map((srv, idx) => (
              <button
                key={srv.id}
                type="button"
                onClick={() => scrollToScene(idx)}
                aria-label={`Go to ${srv.title}`}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full cursor-pointer"
              >
                <span
                  className={`h-2 rounded-full transition-all duration-300 ${
                    activeIndex === idx
                      ? 'w-7 bg-[#F5E09D]'
                      : 'w-2 bg-[#A8A29A]/40'
                  }`}
                />
              </button>
            ))}
          </div>

          <div className="flex items-center justify-between gap-4">
            <div
              ref={progressWrapRef}
              className="relative flex-1 flex items-center"
              style={{ opacity: 0, willChange: 'opacity' }}
            >
              {/* Track: 2px high, rgba(212,175,55,0.2) */}
              <div
                ref={progressTrackRef}
                className="relative w-full h-[2px] rounded-full"
                style={{ backgroundColor: 'rgba(212, 175, 55, 0.2)' }}
              >
                {/* Fill: transform scaleX only, zero CSS transition */}
                <div
                  ref={progressFillRef}
                  className="absolute inset-0 w-full h-full rounded-full"
                  style={{
                    background: 'linear-gradient(90deg, #F5E6BE, #D4AF37, #CD7F32)',
                    transformOrigin: 'left center',
                    transform: 'scaleX(0)',
                    willChange: 'transform',
                  }}
                />

                {/* Tick marks at each scene position (0% .. 100%) */}
                {scenes.map((srv, idx) => {
                  const pct = scenes.length > 1 ? (idx / (scenes.length - 1)) * 100 : 0
                  return (
                    <span
                      key={srv.id}
                      aria-hidden="true"
                      className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-[3px] h-[7px] rounded-full pointer-events-none"
                      style={{
                        left: `${pct}%`,
                        backgroundColor: 'rgba(212, 175, 55, 0.55)',
                      }}
                    />
                  )
                })}

                {/* Leading-edge glowing dot driven by translateX only */}
                <span
                  ref={progressDotRef}
                  aria-hidden="true"
                  className="absolute top-1/2 left-0 -mt-[4px] -ml-[4px] w-2 h-2 rounded-full pointer-events-none"
                  style={{
                    backgroundColor: '#F5E6BE',
                    boxShadow: '0 0 10px 2px rgba(212, 175, 55, 0.85)',
                    transform: 'translateX(0px)',
                    willChange: 'transform',
                  }}
                />
              </div>
            </div>

            <span
              ref={counterRef}
              className="font-['Poppins'] text-xs sm:text-sm font-semibold tracking-widest text-[#D4AF37] shrink-0"
              style={{ fontVariantNumeric: 'tabular-nums' }}
            >
              {`01 / ${String(scenes.length).padStart(2, '0')}`}
            </span>
          </div>
        </div>
      </div>
    </section>
  )
}
