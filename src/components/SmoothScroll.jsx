// src/components/SmoothScroll.jsx
// ─────────────────────────────────────────────────────────────────
// Initializes Lenis for silky smooth inertia scrolling (60fps),
// syncs with GSAP ScrollTrigger, and renders a top progress bar.
// Never blocks or hijacks user scrolling or keyboard navigation.
// Respects 'prefers-reduced-motion'.
// ─────────────────────────────────────────────────────────────────
import React, { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import Lenis from 'lenis'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { motion, useScroll, useSpring } from 'framer-motion'
import { initScrollEnvironment, scrollToElement } from '../lib/scrollManager'

gsap.registerPlugin(ScrollTrigger)
initScrollEnvironment()

export function scrollToTarget(target, offset = -80, immediate = true) {
  return scrollToElement(target, { offset, immediate })
}

export default function SmoothScroll({ children }) {
  const location = useLocation()
  const [disableSmoothScroll, setDisableSmoothScroll] = useState(() => {
    if (typeof window === 'undefined') return true
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const isCoarsePointer = window.matchMedia('(pointer: coarse)').matches
    return prefersReducedMotion || isCoarsePointer
  })
  const { scrollYProgress } = useScroll()
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 200,
    damping: 30,
    restDelta: 0.001
  })

  // Listen to reduced-motion and coarse-pointer changes (disable Lenis on touch devices)
  useEffect(() => {
    const motionMq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const pointerMq = window.matchMedia('(pointer: coarse)')
    const update = () => {
      setDisableSmoothScroll(motionMq.matches || pointerMq.matches)
    }
    update()
    motionMq.addEventListener('change', update)
    pointerMq.addEventListener('change', update)
    return () => {
      motionMq.removeEventListener('change', update)
      pointerMq.removeEventListener('change', update)
    }
  }, [])

  // Reset top progress bar to 0 on initial load and every route change
  useEffect(() => {
    scaleX.jump(0)
  }, [location.pathname, scaleX])

  useEffect(() => {
    if (disableSmoothScroll) {
      // Leave native touch scrolling and reduced-motion scrolling completely untouched
      return
    }

    // Initialize Lenis (desktop fine-pointer devices only)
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

    // Connect Lenis scroll events to GSAP ScrollTrigger without forcing scroll back to 0 on MQ toggles
    window.__omLenis = lenis
    lenis.scrollTo(window.scrollY, { immediate: true, force: true })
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
      gsap.ticker.lagSmoothing(500, 33)
      lenis.destroy()
    }
  }, [disableSmoothScroll])

  return (
    <>
      {/* ── Scroll Progress Bar at the top of the viewport ── */}
      <motion.div
        aria-hidden="true"
        className="fixed top-0 left-0 right-0 h-[3px] bg-gradient-to-r from-[#F5E09D] via-[#f9edb6] to-[#F5E09D] origin-left z-[55] shadow-[0_0_10px_rgba(245,224,157,0.8)] pointer-events-none"
        style={{ scaleX }}
      />
      {children}
    </>
  )
}
