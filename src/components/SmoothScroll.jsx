// src/components/SmoothScroll.jsx
// ─────────────────────────────────────────────────────────────────
// Initializes Lenis for silky smooth inertia scrolling (60fps),
// syncs with GSAP ScrollTrigger, and renders a top progress bar.
// Never blocks or hijacks user scrolling or keyboard navigation.
// Respects 'prefers-reduced-motion'.
// ─────────────────────────────────────────────────────────────────
import React, { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import Lenis from 'lenis'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { motion, useScroll, useSpring } from 'framer-motion'
import { initScrollEnvironment } from '../lib/scrollManager'

gsap.registerPlugin(ScrollTrigger)
initScrollEnvironment()

export function scrollToTarget(target, offset = -80, immediate = false) {
  if (typeof window === 'undefined') return false
  const el = typeof target === 'string' ? document.querySelector(target) : target
  if (!el) return false
  if (window.__omLenis) {
    window.__omLenis.scrollTo(el, { offset, immediate })
  } else {
    const top = Math.max(0, el.getBoundingClientRect().top + window.scrollY + offset)
    window.scrollTo({ top, behavior: immediate ? 'instant' : 'smooth' })
  }
  return true
}

export default function SmoothScroll({ children }) {
  const location = useLocation()
  const { scrollYProgress } = useScroll()
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 200,
    damping: 30,
    restDelta: 0.001
  })

  // Reset top progress bar to 0 on initial load and every route change
  useEffect(() => {
    scaleX.jump(0)
  }, [location.pathname, scaleX])

  useEffect(() => {
    // Check user accessibility preference
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (prefersReducedMotion) {
      return // Respect reduced motion: leave native scrolling untouched
    }

    // Initialize Lenis
    const lenis = new Lenis({
      duration: 1.2,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      orientation: 'vertical',
      gestureOrientation: 'vertical',
      smoothWheel: true,
      wheelMultiplier: 1,
      touchMultiplier: 1.2,
      infinite: false,
    })

    // Connect Lenis scroll events to GSAP ScrollTrigger
    window.__omLenis = lenis
    lenis.scrollTo(0, { immediate: true })
    if (document.body.style.overflow === 'hidden') {
      lenis.stop()
    }
    lenis.on('scroll', ScrollTrigger.update)

    // Run Lenis animation frame loop through GSAP's ticker for ultra-smooth lockstep sync
    const updateTicker = (time) => {
      lenis.raf(time * 1000)
    }
    gsap.ticker.add(updateTicker)
    gsap.ticker.lagSmoothing(0)

    return () => {
      if (window.__omLenis === lenis) {
        delete window.__omLenis
      }
      gsap.ticker.remove(updateTicker)
      lenis.destroy()
    }
  }, [])

  return (
    <>
      {/* ── Scroll Progress Bar at the top of the viewport ── */}
      <motion.div
        className="fixed top-0 left-0 right-0 h-[3px] bg-gradient-to-r from-[#F5E09D] via-[#f9edb6] to-[#F5E09D] origin-left z-[100] shadow-[0_0_10px_rgba(245,224,157,0.8)]"
        style={{ scaleX }}
      />
      {children}
    </>
  )
}
