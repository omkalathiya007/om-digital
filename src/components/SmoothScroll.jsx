// src/components/SmoothScroll.jsx
// ─────────────────────────────────────────────────────────────────
// Initializes Lenis for silky smooth inertia scrolling (60fps),
// syncs with GSAP ScrollTrigger, and renders a top progress bar.
// Never blocks or hijacks user scrolling or keyboard navigation.
// Respects 'prefers-reduced-motion'.
// ─────────────────────────────────────────────────────────────────
import React, { useEffect, useState } from 'react'
import Lenis from 'lenis'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { motion, useScroll, useSpring } from 'framer-motion'

gsap.registerPlugin(ScrollTrigger)

export default function SmoothScroll({ children }) {
  const { scrollYProgress } = useScroll()
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 200,
    damping: 30,
    restDelta: 0.001
  })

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
    lenis.on('scroll', ScrollTrigger.update)

    // Run Lenis animation frame loop through GSAP's ticker for ultra-smooth lockstep sync
    const updateTicker = (time) => {
      lenis.raf(time * 1000)
    }
    gsap.ticker.add(updateTicker)
    gsap.ticker.lagSmoothing(0)

    return () => {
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
