// src/components/CinematicServices.jsx
// Scroll-driven 5-scene cinematic services showcase using GSAP ScrollTrigger
import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { ArrowRight } from 'lucide-react'
import { SERVICES, PHOTOS, CARDS } from '../data/sampleData'

gsap.registerPlugin(ScrollTrigger)

const FALLBACK_PHOTOS = {
  Wedding: 'https://images.unsplash.com/photo-1519741497674-611481863552?w=1280&fm=webp&q=75',
  'Song Shoot': 'https://images.unsplash.com/photo-1508700115892-45ecd05ae2ad?w=1280&fm=webp&q=75',
  Engagement: 'https://images.unsplash.com/photo-1543599538-a6c4f6cc5c05?w=1280&fm=webp&q=75',
  'Baby Shower': 'https://images.unsplash.com/photo-1503454537195-1dcabb73ffb9?w=1280&fm=webp&q=75',
  'Invitation Cards': 'https://images.unsplash.com/photo-1513201099705-a9746072f579?w=1280&fm=webp&q=75',
}

function toCompressedWebP(url) {
  if (!url) return ''
  if (url.includes('images.unsplash.com')) {
    const clean = url.replace(/([?&])(w|fm|q)=[^&]*/g, '').replace(/[?&]$/, '')
    const sep = clean.includes('?') ? '&' : '?'
    return `${clean}${sep}w=1280&fm=webp&q=75`
  }
  return url
}

export default function CinematicServices() {
  const sectionRef = useRef(null)
  const stRef = useRef(null)
  const bgRefs = useRef([])
  const slideRefs = useRef([])
  const titleRefs = useRef([])
  const metaRefs = useRef([])

  const [activeIndex, setActiveIndex] = useState(0)
  const [scrollProgress, setScrollProgress] = useState(0)
  const [reducedMotion, setReducedMotion] = useState(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false
  )
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 768 : false
  )

  const scenes = useMemo(() => {
    return SERVICES.map((srv) => {
      const matchedPhoto =
        PHOTOS.find((p) => p.category.toLowerCase() === srv.title.toLowerCase())?.url ||
        (srv.title === 'Invitation Cards' ? CARDS[0]?.preview : null) ||
        FALLBACK_PHOTOS[srv.title]
      const linkTo =
        srv.title === 'Invitation Cards'
          ? '/cards'
          : `/gallery?category=${encodeURIComponent(srv.title)}`
      return {
        ...srv,
        bgUrl: toCompressedWebP(matchedPhoto),
        linkTo,
      }
    })
  }, [])

  // Preload background images & listen for reduced-motion / resize
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const onMqChange = (e) => setReducedMotion(e.matches)
    mq.addEventListener('change', onMqChange)

    const onResize = () => {
      setIsMobile(window.innerWidth < 768)
      ScrollTrigger.refresh()
    }
    window.addEventListener('resize', onResize, { passive: true })

    scenes.forEach((sc) => {
      const img = new Image()
      img.onload = () => ScrollTrigger.refresh()
      img.src = sc.bgUrl
    })

    return () => {
      mq.removeEventListener('change', onMqChange)
      window.removeEventListener('resize', onResize)
    }
  }, [scenes])

  // Single GSAP Timeline with ScrollTrigger pinning
  useEffect(() => {
    if (reducedMotion || !sectionRef.current) {
      return
    }

    const count = scenes.length
    const ctx = gsap.context(() => {
      const maxExitBlur = isMobile ? 'blur(6px)' : 'blur(12px)'
      const maxBgBlur = isMobile ? 'blur(6px)' : 'blur(20px)'
      const maxEnterBlur = isMobile ? 'blur(6px)' : 'blur(14px)'
      const exitScale = isMobile ? 1.8 : 2.5
      const enterScale = isMobile ? 1.7 : 2.2
      const shiftX = isMobile ? 25 : 45

      // Initialize all 5 scenes
      scenes.forEach((_, idx) => {
        const isFirst = idx === 0
        gsap.set(bgRefs.current[idx], {
          opacity: isFirst ? 1 : 0,
          scale: isFirst ? 1 : 1.08,
          filter: isFirst ? 'blur(0px)' : maxEnterBlur,
          force3D: true,
        })
        gsap.set(slideRefs.current[idx], {
          pointerEvents: isFirst ? 'auto' : 'none',
        })
        gsap.set(titleRefs.current[idx], {
          xPercent: isFirst ? 0 : shiftX,
          scale: isFirst ? 1 : enterScale,
          filter: isFirst ? 'blur(0px)' : maxEnterBlur,
          opacity: isFirst ? 1 : 0,
          force3D: true,
        })
        gsap.set(metaRefs.current[idx], {
          y: isFirst ? 0 : 28,
          opacity: isFirst ? 1 : 0,
          force3D: true,
        })
      })

      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: sectionRef.current,
          pin: true,
          anticipatePin: 1,
          scrub: 1,
          start: 'top top',
          end: isMobile ? '+=300%' : '+=500%',
          invalidateOnRefresh: true,
          snap: {
            snapTo: 1 / (count - 1),
            duration: { min: 0.2, max: 0.45 },
            delay: 0.08,
            ease: 'power2.out',
          },
          onUpdate: (self) => {
            setScrollProgress(self.progress)
            setActiveIndex(Math.round(self.progress * (count - 1)))
          },
        },
      })

      stRef.current = tl.scrollTrigger

      // Build 4 sequential transitions (each 1 unit long: t = i .. i+1)
      for (let i = 0; i < count - 1; i++) {
        // 1. Outgoing giant title scales up, moves left, blurs, fades out
        tl.to(
          titleRefs.current[i],
          {
            scale: exitScale,
            xPercent: -shiftX,
            filter: maxExitBlur,
            opacity: 0,
            duration: 0.55,
            ease: 'power2.in',
            force3D: true,
          },
          i
        )

        // 2. Outgoing bg blurs, scales to 1.1, cross-fades out; incoming bg settles sharp
        tl.to(
          bgRefs.current[i],
          {
            filter: maxBgBlur,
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
            filter: 'blur(0px)',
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

        // Switch pointer-events cleanly at midpoint
        tl.set(slideRefs.current[i], { pointerEvents: 'none' }, i + 0.45)
        tl.set(slideRefs.current[i + 1], { pointerEvents: 'auto' }, i + 0.45)

        // 4. Incoming title enters from right, settles to scale 1, sharp
        tl.to(
          titleRefs.current[i + 1],
          {
            xPercent: 0,
            scale: 1,
            filter: 'blur(0px)',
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
      ctx.revert()
      stRef.current = null
    }
  }, [reducedMotion, isMobile, scenes])

  const scrollToScene = useCallback(
    (idx) => {
      const st = stRef.current
      if (!st) return
      const target = st.start + (st.end - st.start) * (idx / (scenes.length - 1))
      window.scrollTo({ top: target, behavior: 'smooth' })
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
      className="relative w-full h-screen overflow-hidden z-10"
    >
      {/* ── Full-Screen Background Photo Layers ── */}
      <div className="absolute inset-0 z-0 pointer-events-none">
        {scenes.map((srv, idx) => (
          <div
            key={srv.id}
            ref={(el) => {
              bgRefs.current[idx] = el
            }}
            style={{ willChange: 'transform, opacity, filter', transform: 'translateZ(0)' }}
            className="absolute inset-0 overflow-hidden"
          >
            <img
              src={srv.bgUrl}
              alt=""
              onLoad={() => ScrollTrigger.refresh()}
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
          {/* 5 Overlaid Service Scenes */}
          <div className="relative w-full md:w-[74%] min-h-[260px] sm:min-h-[340px] flex items-center">
            {scenes.map((srv, idx) => (
              <div
                key={srv.id}
                ref={(el) => {
                  slideRefs.current[idx] = el
                }}
                className="absolute inset-x-0 flex flex-col justify-center"
              >
                <div
                  ref={(el) => {
                    titleRefs.current[idx] = el
                  }}
                  style={{
                    willChange: 'transform, opacity, filter',
                    transform: 'translateZ(0)',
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
                    className="w-11 h-11 sm:w-14 sm:h-14 rounded-2xl bg-[#F5E09D]/15 border border-[#F5E09D]/45 flex items-center justify-center text-xl sm:text-2xl shrink-0 backdrop-blur-sm"
                  >
                    {srv.icon}
                  </span>
                </div>

                <div
                  ref={(el) => {
                    metaRefs.current[idx] = el
                  }}
                  style={{
                    willChange: 'transform, opacity',
                    transform: 'translateZ(0)',
                  }}
                >
                  <p className="font-['Poppins'] text-sm sm:text-lg text-[#A8A29A] max-w-[480px] leading-relaxed mb-6 sm:mb-8">
                    {srv.desc}
                  </p>
                  <Link to={srv.linkTo} className="btn-gold">
                    <span>Explore {srv.title}</span>
                    <ArrowRight size={20} />
                  </Link>
                </div>
              </div>
            ))}
          </div>

          {/* Right Side Vertical Index (Desktop & Tablet) */}
          <nav
            aria-label="Services scene index"
            className="hidden md:flex flex-col items-end gap-4 ml-auto pl-6 z-20"
          >
            {scenes.map((srv, idx) => {
              const isActive = activeIndex === idx
              return (
                <button
                  key={srv.id}
                  type="button"
                  onClick={() => scrollToScene(idx)}
                  className={`flex items-center gap-3 text-right transition-all duration-300 cursor-pointer font-['Poppins'] ${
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
          {/* Mobile Dots */}
          <div className="flex md:hidden items-center justify-center gap-2.5">
            {scenes.map((srv, idx) => (
              <button
                key={srv.id}
                type="button"
                onClick={() => scrollToScene(idx)}
                aria-label={`Go to ${srv.title}`}
                className={`h-2 rounded-full transition-all duration-300 ${
                  activeIndex === idx
                    ? 'w-7 bg-[#F5E09D]'
                    : 'w-2 bg-[#A8A29A]/40'
                }`}
              />
            ))}
          </div>

          <div className="flex items-center justify-between gap-4">
            <div className="flex-1 h-[2px] bg-white/10 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-[#F5E09D] to-[#f9edb6] transition-[width] duration-150"
                style={{ width: `${Math.max(4, scrollProgress * 100)}%` }}
              />
            </div>
            <span className="font-['Poppins'] text-xs sm:text-sm font-semibold tracking-widest text-[#F5E09D] tabular-nums shrink-0">
              {String(activeIndex + 1).padStart(2, '0')} / {String(scenes.length).padStart(2, '0')}
            </span>
          </div>
        </div>
      </div>
    </section>
  )
}
