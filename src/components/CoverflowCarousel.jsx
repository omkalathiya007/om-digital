// src/components/CoverflowCarousel.jsx
// Scroll-driven 3D Coverflow Carousel for Featured Masterpieces
// Desktop (>=768px) stays unchanged; Mobile (<768px) runs a dedicated,
// lightweight gsap.quickSetter 3D coverflow with true perspective,
// svh pinning, velocity horizontal swipe, and reduced-motion 3D support.
import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react'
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

// Tunable CSS variable defaults for mobile (<768px)
const MOBILE_CSS_VARS = {
  '--cf-perspective': '900px',
  '--cf-stage-height': '62svh',
  '--cf-card-width': 'min(68vw, 280px)',
  '--cf-card-radius': '22px',
  '--cf-step-x-vw': '46',
  '--cf-depth-z': '120',
  '--cf-rotate-y': '34',
  '--cf-scale-step': '0.12',
}

// 12 deterministic ambient dust particles (zero Math.random during render)
const MOBILE_DUST = Array.from({ length: 12 }, (_, i) => ({
  id: i,
  left: `${8 + ((i * 29) % 84)}%`,
  top: `${10 + ((i * 37) % 78)}%`,
  size: i % 3 === 0 ? 3 : 2,
  duration: `${5.5 + (i % 5) * 1.1}s`,
  delay: `${-(i * 0.7)}s`,
  opacity: 0.28 + (i % 4) * 0.1,
}))

function readCssNumber(el, name, fallback) {
  if (!el || typeof window === 'undefined') return fallback
  const raw = parseFloat(window.getComputedStyle(el).getPropertyValue(name))
  return Number.isFinite(raw) ? raw : fallback
}

function getNearestIndices(activeFloat, count, limit = 3) {
  const ordered = []
  for (let i = 0; i < count; i++) ordered.push(i)
  ordered.sort((a, b) => Math.abs(a - activeFloat) - Math.abs(b - activeFloat))
  return new Set(ordered.slice(0, limit))
}

function MobileCoverflow({
  photos,
  disableScrollPin,
  onActivePhotoChange,
  onImageLoad,
  onStageNode,
  sceneRefs = null,
  reducedMotion,
  viewportWidth,
}) {
  const count = photos.length
  const photosKey = photos.map((p) => p.id).join('|')
  const sectionRef = useRef(null)
  const pinRef = useRef(null)
  const tiltRef = useRef(null)
  const stageRef = useRef(null)
  const counterRef = useRef(null)
  const cardRefs = useRef([])
  const metaRefs = useRef([])
  const glowRefs = useRef([])
  const settersRef = useRef([])
  const stRef = useRef(null)
  const activeFloatRef = useRef(0)
  const lastIdxRef = useRef(0)
  const targetIdxRef = useRef(0)
  const settleTimerRef = useRef(null)
  const floatTweenRef = useRef(null)
  const draggingRef = useRef(false)
  const syncingScrollRef = useRef(false)
  const lastSwipeTsRef = useRef(0)
  const touchStateRef = useRef(null)
  const cfgRef = useRef({ stepXVw: 46, depthZ: 120, rotateY: 34, scaleStep: 0.12 })
  const vwRef = useRef(viewportWidth)
  const photosRef = useRef(photos)
  const onActivePhotoChangeRef = useRef(onActivePhotoChange)
  const { layoutReady } = useStartup()

  const [activeIndex, setActiveIndex] = useState(0)
  const [isOnScreen, setIsOnScreen] = useState(true)

  useEffect(() => {
    vwRef.current = viewportWidth
  }, [viewportWidth])

  useEffect(() => {
    photosRef.current = photos
    onActivePhotoChangeRef.current = onActivePhotoChange
  })

  // Single update function: every card's visuals derive purely from d = i - activeFloat
  const applyPose = useCallback(
    (rawFloat) => {
      if (count === 0) return
      const clamped = Math.max(0, Math.min(count - 1, rawFloat))
      activeFloatRef.current = clamped

      const { stepXVw, depthZ, rotateY, scaleStep } = cfgRef.current
      const stepXPx = (vwRef.current * stepXVw) / 100
      const nearestSet = getNearestIndices(clamped, count, 3)

      for (let i = 0; i < count; i++) {
        const d = i - clamped
        const absD = Math.abs(d)
        const tx = d * stepXPx
        // Small +0.1px offset avoids iOS Safari z-fighting/flicker
        const tz = -absD * depthZ + 0.1
        const ry = Math.max(-44, Math.min(44, d * -rotateY))
        const sc = 1 - Math.min(absD, 2) * scaleStep

        // Exact opacity curve: 1 center, 0.85 first neighbors, 0.5 second neighbors, 0 beyond
        let opacity = 0
        if (absD <= 1) {
          opacity = 1 - absD * 0.15
        } else if (absD <= 2) {
          opacity = 0.85 - (absD - 1) * 0.35
        }

        const isVisible = nearestSet.has(i) && opacity > 0.001
        const zIndex = 100 - Math.round(absD * 10)
        // Badge & title visible strictly on the center card (opacity driven by d)
        const metaOpacity = Math.max(0, 1 - absD * 2.5)
        // Ambient photo glow cross-fade driven purely by opacity
        const glowOpacity = Math.max(0, 1 - absD) * 0.34

        const s = settersRef.current[i]
        if (s) {
          s.x(tx)
          s.z(tz)
          s.rotateY(ry)
          s.scale(sc)
          s.opacity(isVisible ? opacity : 0)
          s.zIndex(zIndex)
          if (s.metaOpacity) s.metaOpacity(metaOpacity)
          if (s.glowOpacity) s.glowOpacity(glowOpacity)
        }

        const glowEl = glowRefs.current[i]
        if (glowEl) {
          glowEl.style.visibility = glowOpacity > 0.001 ? 'visible' : 'hidden'
        }

        const cardEl = cardRefs.current[i]
        if (cardEl) {
          cardEl.style.visibility = isVisible ? 'visible' : 'hidden'
          cardEl.style.pointerEvents = isVisible ? 'auto' : 'none'
        }
      }

      const rounded = Math.round(clamped)
      if (rounded !== lastIdxRef.current) {
        lastIdxRef.current = rounded
        if (counterRef.current) {
          counterRef.current.textContent = `${String(rounded + 1).padStart(2, '0')} / ${String(count).padStart(2, '0')}`
        }
        setActiveIndex(rounded)
        if (photosRef.current[rounded]) {
          onActivePhotoChangeRef.current?.(photosRef.current[rounded])
        }
      }
    },
    [count]
  )

  const killFloatTween = useCallback(() => {
    if (floatTweenRef.current) {
      floatTweenRef.current.kill()
      floatTweenRef.current = null
    }
  }, [])

  const clearSettleTimer = useCallback(() => {
    if (settleTimerRef.current) {
      window.clearTimeout(settleTimerRef.current)
      settleTimerRef.current = null
    }
  }, [])

  // Tween activeFloat on the visuals and sync ScrollTrigger position once settled
  const tweenFloatTo = useCallback(
    (targetFloat, duration = 0.28, syncScroll = false) => {
      killFloatTween()
      const clampedTarget = Math.max(0, Math.min(count - 1, targetFloat))
      targetIdxRef.current = Math.round(clampedTarget)
      const syncScrollToTarget = () => {
        if (!syncScroll || !stRef.current || count <= 1) return
        const st = stRef.current
        const targetY = Math.round(st.start + (st.end - st.start) * (clampedTarget / (count - 1)))
        if (Math.abs(window.scrollY - targetY) > 2) {
          syncingScrollRef.current = true
          window.scrollTo({ top: targetY, behavior: 'instant' })
          window.requestAnimationFrame(() => {
            syncingScrollRef.current = false
          })
        }
      }
      if (reducedMotion) {
        applyPose(clampedTarget)
        syncScrollToTarget()
        return
      }
      const proxy = { val: activeFloatRef.current }
      floatTweenRef.current = gsap.to(proxy, {
        val: clampedTarget,
        duration,
        ease: 'power2.out',
        onUpdate: () => applyPose(proxy.val),
        onComplete: () => {
          floatTweenRef.current = null
          applyPose(clampedTarget)
          syncScrollToTarget()
        },
      })
    },
    [count, reducedMotion, applyPose, killFloatTween]
  )

  const goToIndex = useCallback(
    (idx) => {
      clearSettleTimer()
      const clamped = Math.max(0, Math.min(count - 1, idx))
      targetIdxRef.current = clamped
      tweenFloatTo(clamped, reducedMotion ? 0 : 0.34, true)
    },
    [count, reducedMotion, clearSettleTimer, tweenFloatTo]
  )

  // Read CSS variables & initialize gsap.quickSetters once
  useEffect(() => {
    const sectionEl = sectionRef.current
    if (!sectionEl || count === 0) return

    const syncVars = () => {
      cfgRef.current = {
        stepXVw: readCssNumber(sectionEl, '--cf-step-x-vw', 46),
        depthZ: readCssNumber(sectionEl, '--cf-depth-z', 120),
        rotateY: readCssNumber(sectionEl, '--cf-rotate-y', 34),
        scaleStep: readCssNumber(sectionEl, '--cf-scale-step', 0.12),
      }
    }

    syncVars()
    settersRef.current = Array.from({ length: count }, (_, i) => {
      const cardEl = cardRefs.current[i]
      if (!cardEl) return null
      return {
        x: gsap.quickSetter(cardEl, 'x', 'px'),
        z: gsap.quickSetter(cardEl, 'z', 'px'),
        rotateY: gsap.quickSetter(cardEl, 'rotateY', 'deg'),
        scale: gsap.quickSetter(cardEl, 'scale'),
        opacity: gsap.quickSetter(cardEl, 'opacity'),
        zIndex: gsap.quickSetter(cardEl, 'zIndex'),
        metaOpacity: metaRefs.current[i]
          ? gsap.quickSetter(metaRefs.current[i], 'opacity')
          : null,
        glowOpacity: glowRefs.current[i]
          ? gsap.quickSetter(glowRefs.current[i], 'opacity')
          : null,
      }
    })

    // Ensure card 0 is centered & sharp on initial frame (no blank frame)
    const clampedInit = Math.max(0, Math.min(count - 1, activeFloatRef.current))
    activeFloatRef.current = clampedInit
    lastIdxRef.current = Math.round(clampedInit)
    targetIdxRef.current = lastIdxRef.current
    if (counterRef.current) {
      counterRef.current.textContent = `${String(lastIdxRef.current + 1).padStart(2, '0')} / ${String(count).padStart(2, '0')}`
    }
    applyPose(clampedInit)
    if (photosRef.current[Math.round(clampedInit)]) {
      onActivePhotoChangeRef.current?.(photosRef.current[Math.round(clampedInit)])
    }

    let lastW = window.innerWidth
    const onResize = () => {
      if (window.innerWidth === lastW) return
      lastW = window.innerWidth
      vwRef.current = lastW
      syncVars()
      applyPose(activeFloatRef.current)
    }
    window.addEventListener('resize', onResize, { passive: true })
    return () => {
      window.removeEventListener('resize', onResize)
      killFloatTween()
      clearSettleTimer()
    }
  }, [count, photosKey, applyPose, killFloatTween, clearSettleTimer])

  // Track visibility to toggle will-change: transform and pause dust particles off screen
  useEffect(() => {
    const el = sectionRef.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    const io = new IntersectionObserver(
      (entries) => {
        setIsOnScreen(Boolean(entries[0]?.isIntersecting))
      },
      { rootMargin: '120px 0px' }
    )
    io.observe(el)
    return () => io.disconnect()
  }, [])

  // ONE ScrollTrigger on mobile: pin=true, pinSpacing=true, scrub=true, snap=OFF
  // Short distance: count * 60svh (300svh for 5 cards) measured from stored svh height.
  // Settles visuals to nearest integer after 150ms scroll pause (never moves scroll).
  useEffect(() => {
    if (!layoutReady || disableScrollPin || reducedMotion || count <= 1 || !sectionRef.current || !pinRef.current) {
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
        pinSpacing: true,
        start: 'top top',
        end: () => `+=${Math.round(getStableViewportHeight() * count * 0.6)}`,
        scrub: true,
        anticipatePin: 0,
        onUpdate: (self) => {
          if (draggingRef.current || syncingScrollRef.current) return
          killFloatTween()
          const targetFloat = Math.min(Math.max(self.progress, 0), 1) * (count - 1)
          targetIdxRef.current = Math.round(targetFloat)
          applyPose(targetFloat)

          clearSettleTimer()
          settleTimerRef.current = window.setTimeout(() => {
            settleTimerRef.current = null
            if (!draggingRef.current && !syncingScrollRef.current) {
              tweenFloatTo(Math.round(activeFloatRef.current), 0.25)
            }
          }, 150)
        },
        onRefresh: (self) => {
          if (self.progress <= 0.001 && lastIdxRef.current === 0) {
            applyPose(0)
          }
        },
      })
    }, sectionRef)

    return () => {
      clearSettleTimer()
      killFloatTween()
      ctx.revert()
      stRef.current = null
    }
  }, [layoutReady, disableScrollPin, reducedMotion, count, applyPose, killFloatTween, clearSettleTimer, tweenFloatTo])

  // Light scroll-linked 3D tilt on whole stage while entering & leaving (transform only)
  // Off under prefers-reduced-motion. Uses passive scroll listener so only 1 ScrollTrigger exists.
  useEffect(() => {
    const tiltEl = tiltRef.current
    const sectionEl = sectionRef.current
    if (!tiltEl || !sectionEl) return

    gsap.set(tiltEl, { transformPerspective: 900, transformOrigin: 'center center' })
    const setRotateX = gsap.quickSetter(tiltEl, 'rotateX', 'deg')
    const setScale = gsap.quickSetter(tiltEl, 'scale')

    if (reducedMotion || !isOnScreen) {
      if (reducedMotion) {
        setRotateX(0)
        setScale(1)
      }
      return
    }

    let rafId = 0
    const computeTilt = () => {
      rafId = 0
      const svh = getStableViewportHeight()
      const rect = sectionEl.getBoundingClientRect()
      const pinRect = pinRef.current ? pinRef.current.getBoundingClientRect() : rect

      let rotateX = 0
      let scale = 1
      if (rect.top > 0) {
        // Entering: top moves from svh -> 0 => rotateX 8deg -> 0deg, scale 0.94 -> 1
        const t = Math.min(1, Math.max(0, rect.top / svh))
        rotateX = t * 8
        scale = 1 - t * 0.06
      } else if (pinRect.top < 0) {
        // Leaving: pinned panel scrolls out upward => subtle exit tilt
        const t = Math.min(1, Math.max(0, -pinRect.top / svh))
        rotateX = t * 8
        scale = 1 - t * 0.06
      }
      setRotateX(rotateX)
      setScale(scale)
    }

    const onScroll = () => {
      if (!rafId) rafId = window.requestAnimationFrame(computeTilt)
    }

    computeTilt()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      window.removeEventListener('scroll', onScroll)
      if (rafId) window.cancelAnimationFrame(rafId)
    }
  }, [reducedMotion, isOnScreen])

  // Horizontal swipe with touch-action: pan-y pinch-zoom and passive listeners
  // Reacts ONLY to horizontal intent (< 30 deg from horizontal, distance > 12px)
  useEffect(() => {
    const el = stageRef.current
    if (!el || count <= 1) return

    const onTouchStart = (e) => {
      const t = e.touches[0]
      if (!t) return
      clearSettleTimer()
      touchStateRef.current = {
        x: t.clientX,
        y: t.clientY,
        startTime: performance.now(),
        startFloat: activeFloatRef.current,
        intent: null,
      }
    }

    const onTouchMove = (e) => {
      const state = touchStateRef.current
      if (!state) return
      const t = e.touches[0]
      if (!t) return
      const dx = t.clientX - state.x
      const dy = t.clientY - state.y

      if (!state.intent) {
        state.intent = classifySwipeIntent(dx, dy)
        if (state.intent === 'horizontal') {
          draggingRef.current = true
          killFloatTween()
        }
      }

      if (state.intent === 'horizontal') {
        const stepXPx = Math.max(120, (vwRef.current * cfgRef.current.stepXVw) / 100)
        const liveFloat = state.startFloat - dx / stepXPx
        applyPose(liveFloat)
      }
    }

    const onTouchEnd = (e) => {
      const state = touchStateRef.current
      touchStateRef.current = null
      draggingRef.current = false
      if (!state || state.intent !== 'horizontal') return
      lastSwipeTsRef.current = performance.now()

      const t = e.changedTouches[0]
      if (!t) {
        tweenFloatTo(Math.round(activeFloatRef.current), 0.25)
        return
      }
      const dx = t.clientX - state.x
      const dt = Math.max(16, performance.now() - state.startTime)
      const velocity = dx / dt // px/ms
      const baseIdx = Math.round(state.startFloat)
      let targetIdx = baseIdx

      if (dx < -40 || velocity < -0.35) {
        targetIdx = Math.min(count - 1, baseIdx + 1)
      } else if (dx > 40 || velocity > 0.35) {
        targetIdx = Math.max(0, baseIdx - 1)
      } else {
        targetIdx = Math.round(activeFloatRef.current)
      }
      tweenFloatTo(targetIdx, 0.28, true)
    }

    const onTouchCancel = () => {
      const wasDragging = draggingRef.current
      touchStateRef.current = null
      draggingRef.current = false
      if (wasDragging) tweenFloatTo(Math.round(activeFloatRef.current), 0.22)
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
  }, [count, applyPose, killFloatTween, clearSettleTimer, tweenFloatTo])

  // Bluetooth keyboard arrow support
  useEffect(() => {
    const onKeyDown = (e) => {
      if (!sectionRef.current) return
      const tag = e.target?.tagName?.toLowerCase()
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || e.target?.isContentEditable) return
      if (document.querySelector('.lightbox-overlay')) return
      const rect = sectionRef.current.getBoundingClientRect()
      const stableVh = getStableViewportHeight()
      if (!(rect.top < stableVh * 0.6 && rect.bottom > stableVh * 0.4)) return
      if (e.key === 'ArrowRight') {
        e.preventDefault()
        goToIndex(targetIdxRef.current + 1)
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault()
        goToIndex(targetIdxRef.current - 1)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [goToIndex])

  // Fallback hit-test for taps on 3D side cards translated to negative Z (which can hit stage plane at z=0)
  const handleStageClick = useCallback(
    (e) => {
      if (performance.now() - lastSwipeTsRef.current < 250) return
      const centerIdx = lastIdxRef.current
      const { clientX, clientY } = e
      const hitCandidates = []
      for (let i = 0; i < count; i++) {
        const el = cardRefs.current[i]
        if (!el || el.style.visibility === 'hidden') continue
        const r = el.getBoundingClientRect()
        if (clientX >= r.left && clientX <= r.right && clientY >= r.top && clientY <= r.bottom) {
          const z = parseFloat(el.style.zIndex || '0')
          hitCandidates.push({ idx: i, z })
        }
      }
      if (hitCandidates.length === 0) return
      hitCandidates.sort((a, b) => b.z - a.z)
      const top = hitCandidates[0]
      if (top.idx !== centerIdx) {
        goToIndex(top.idx)
      }
    },
    [count, goToIndex]
  )

  const setStageRef = useCallback(
    (node) => {
      stageRef.current = node
      if (typeof onStageNode === 'function') onStageNode(node)
    },
    [onStageNode]
  )

  return (
    <section
      ref={sectionRef}
      aria-label="Featured Masterpieces Coverflow"
      data-mobile-coverflow="true"
      style={MOBILE_CSS_VARS}
      className="w-full relative z-10 isolate overflow-x-clip"
    >
      {/* Scoped keyframes & svh fallback strictly for mobile coverflow */}
      <style>{`
        @keyframes cfDustDrift {
          0%, 100% { transform: translate3d(0, 0, 0); opacity: 0.25; }
          50% { transform: translate3d(6px, -16px, 0); opacity: 0.72; }
        }
        .cf-mobile-stage {
          height: min(62vh, calc(100vh - 300px));
        }
        @supports (height: 100svh) {
          .cf-mobile-stage {
            height: min(var(--cf-stage-height, 62svh), calc(100svh - 300px));
          }
        }
      `}</style>

      <div
        ref={pinRef}
        className="h-svh-screen w-full relative flex flex-col justify-between pt-[76px] pb-3 px-3 overflow-x-clip"
      >
        {/* ── Light Mobile Background: ambient photo glow + 12 dust particles (pointer-events: none, z-0) ── */}
        <div
          aria-hidden="true"
          data-cf-bg="ambient"
          className="absolute inset-0 z-0 pointer-events-none overflow-hidden"
        >
          {photos.map((photo, idx) => (
            <div
              key={`glow-${photo.id}`}
              ref={(el) => {
                glowRefs.current[idx] = el
              }}
              style={{
                opacity: idx === 0 ? 0.34 : 0,
                backgroundImage: `radial-gradient(ellipse 68% 48% at 50% 52%, var(--glow) 0%, transparent 72%)`,
                willChange: isOnScreen ? 'opacity' : 'auto',
              }}
              className="absolute inset-0"
            >
              <img
                src={toWebPThumb(photo.url, 400)}
                alt=""
                width={400}
                height={533}
                loading="lazy"
                decoding="async"
                className="w-full h-full object-cover scale-110"
                style={{ opacity: 0.28, filter: 'blur(24px)' }}
                draggable={false}
              />
            </div>
          ))}
          <div
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(180deg, var(--bg) 0%, rgba(16,16,16,0.45) 25%, rgba(16,16,16,0.45) 75%, var(--bg) 100%)',
            }}
          />

          {/* 12 dust particles (paused when off screen or reduced-motion) */}
          <div data-cf-dust="true" className="absolute inset-0">
            {MOBILE_DUST.map((p) => (
              <span
                key={p.id}
                style={{
                  position: 'absolute',
                  left: p.left,
                  top: p.top,
                  width: `${p.size}px`,
                  height: `${p.size}px`,
                  borderRadius: '9999px',
                  backgroundColor: 'var(--champagne)',
                  opacity: p.opacity,
                  animation: reducedMotion
                    ? 'none'
                    : `cfDustDrift ${p.duration} ease-in-out ${p.delay} infinite`,
                  animationPlayState: isOnScreen && !reducedMotion ? 'running' : 'paused',
                }}
              />
            ))}
          </div>
        </div>

        {/* ── Foreground Heading (always above background and safely below fixed 64px header) ── */}
        <div className="relative z-10 w-full max-w-7xl mx-auto px-2 shrink-0 [&>div]:!mb-1 [&_h2]:!text-[clamp(1.65rem,7.2vw,2.1rem)] [&_h2]:!mb-1.5 [&_p]:!text-sm [&_p]:!leading-snug [&>div>div:last-child]:!mt-2.5">
          <SectionHeading
            title="Featured Masterpieces"
            subtitle="Explore our cinematic captures. Scroll or select any frame to step into the story."
            disableMotion={true}
            titleRef={sceneRefs?.titleRef}
            subtitleRef={sceneRefs?.subtitleRef}
            dividerRef={sceneRefs?.dividerRef}
          />
        </div>

        {/* ── Stage Tilt Wrapper (light enter/leave rotateX 8->0, scale 0.94->1, transform only) ── */}
        <div
          ref={tiltRef}
          className="relative z-10 w-full flex-1 min-h-0 flex items-center justify-center"
          style={{
            transformStyle: 'preserve-3d',
            willChange: isOnScreen ? 'transform' : 'auto',
          }}
        >
          {/* ── 3D Perspective Stage (NO overflow:hidden, NO filter, NO opacity<1 between stage & cards) ── */}
          <div
            ref={setStageRef}
            onClick={handleStageClick}
            className="cf-mobile-stage touch-pan-y-pinch relative w-full flex items-center justify-center select-none"
            style={{
              perspective: 'var(--cf-perspective)',
              transformStyle: 'preserve-3d',
              touchAction: 'pan-y pinch-zoom',
            }}
          >
            {photos.map((photo, idx) => {
              const isCenter = activeIndex === idx
              return (
                <div
                  key={photo.id}
                  ref={(el) => {
                    cardRefs.current[idx] = el
                  }}
                  role="button"
                  tabIndex={isCenter ? 0 : -1}
                  aria-label={`${photo.alt} (${photo.category})`}
                  aria-current={isCenter ? 'true' : undefined}
                  onClick={(e) => {
                    e.stopPropagation()
                    if (performance.now() - lastSwipeTsRef.current < 250) return
                    if (!isCenter) goToIndex(idx)
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      goToIndex(idx)
                    }
                  }}
                  className="touch-pan-y-pinch absolute aspect-[3/4] cursor-pointer"
                  style={{
                    width: 'var(--cf-card-width)',
                    backfaceVisibility: 'hidden',
                    WebkitBackfaceVisibility: 'hidden',
                    willChange: isOnScreen ? 'transform, opacity' : 'auto',
                    visibility: idx <= 2 ? 'visible' : 'hidden',
                  }}
                >
                  {/* Inner photo wrapper holds border-radius & overflow:hidden so 3D on the card is never flattened */}
                  <div
                    className="relative w-full h-full overflow-hidden"
                    style={{
                      borderRadius: 'var(--cf-card-radius)',
                      backgroundColor: 'var(--bg)',
                      border: isCenter
                        ? '1px solid var(--gold)'
                        : '1px solid var(--border)',
                      boxShadow: isCenter
                        ? '0 22px 44px -18px rgba(0,0,0,0.72), 0 0 26px var(--glow)'
                        : '0 18px 34px -18px rgba(0,0,0,0.68)',
                    }}
                  >
                    <img
                      src={toWebPThumb(photo.url, 700)}
                      alt={photo.alt}
                      width={700}
                      height={933}
                      loading={idx === 0 ? 'eager' : 'lazy'}
                      decoding="async"
                      onLoad={() => onImageLoad?.()}
                      className="w-full h-full object-cover"
                      draggable={false}
                    />

                    {/* Subtle bottom scrim for readable center title */}
                    <div
                      aria-hidden="true"
                      className="absolute inset-x-0 bottom-0 h-[44%] pointer-events-none"
                      style={{
                        background:
                          'linear-gradient(to top, rgba(16,16,16,0.82) 0%, transparent 100%)',
                      }}
                    />

                    {/* Badge & title — visible ONLY on center card (opacity driven by d) */}
                    <div
                      ref={(el) => {
                        metaRefs.current[idx] = el
                      }}
                      className="absolute inset-x-0 bottom-0 flex items-end p-4 pointer-events-none"
                      style={{
                        opacity: idx === 0 ? 1 : 0,
                        willChange: isOnScreen ? 'opacity' : 'auto',
                      }}
                    >
                      <div className="text-left">
                        <span
                          className="inline-block px-3 py-1 rounded-full text-[11px] font-semibold uppercase tracking-wider mb-1.5"
                          style={{
                            backgroundColor: 'var(--gold)',
                            color: 'var(--bg)',
                          }}
                        >
                          {photo.category}
                        </span>
                        <h3
                          className="font-['Playfair_Display'] text-lg font-bold leading-snug"
                          style={{
                            color: 'var(--text)',
                            textShadow: '0 2px 10px rgba(0,0,0,0.75)',
                          }}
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
        </div>

        {/* ── Controls: arrows, counter, dots & Gallery CTA (always above background) ── */}
        <div
          ref={sceneRefs?.controlsRef}
          className="relative z-20 mt-1 shrink-0 flex flex-col items-center gap-0.5"
        >
          <div className="flex items-center gap-5">
            <button
              type="button"
              onClick={() => goToIndex(activeIndex - 1)}
              disabled={activeIndex === 0}
              aria-label="Previous masterpiece"
              style={{
                backgroundColor: 'var(--card)',
                borderColor: 'var(--border)',
                color: 'var(--champagne)',
              }}
              className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-full border flex items-center justify-center disabled:opacity-30 disabled:pointer-events-none transition-opacity cursor-pointer"
            >
              <ChevronLeft size={20} />
            </button>

            <span
              ref={counterRef}
              style={{ color: 'var(--champagne)' }}
              className="font-['Poppins'] text-sm font-semibold tracking-widest tabular-nums"
            >
              {`01 / ${String(count).padStart(2, '0')}`}
            </span>

            <button
              type="button"
              onClick={() => goToIndex(activeIndex + 1)}
              disabled={activeIndex === count - 1}
              aria-label="Next masterpiece"
              style={{
                backgroundColor: 'var(--card)',
                borderColor: 'var(--border)',
                color: 'var(--champagne)',
              }}
              className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-full border flex items-center justify-center disabled:opacity-30 disabled:pointer-events-none transition-opacity cursor-pointer"
            >
              <ChevronRight size={20} />
            </button>
          </div>

          <div className="flex items-center gap-0.5">
            {photos.map((photo, idx) => (
              <button
                key={photo.id}
                type="button"
                onClick={() => goToIndex(idx)}
                aria-label={`Show ${photo.alt}`}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full cursor-pointer"
              >
                <span
                  style={{
                    backgroundColor: activeIndex === idx ? 'var(--gold)' : 'var(--border)',
                  }}
                  className={`h-2 rounded-full transition-transform duration-200 ${activeIndex === idx ? 'w-7' : 'w-2'
                    }`}
                />
              </button>
            ))}
          </div>
        </div>

        <div ref={sceneRefs?.ctaRef} className="relative z-20 text-center shrink-0">
          <Link
            to="/gallery"
            style={{ color: 'var(--champagne)' }}
            className="inline-flex items-center gap-2 min-h-[44px] px-3 text-sm font-medium hover:underline"
          >
            <span>View all 50+ works in full gallery</span>
            <ArrowRight size={20} />
          </Link>
        </div>
      </div>
    </section>
  )
}

function DesktopCoverflow({
  photos,
  disableScrollPin = false,
  onActivePhotoChange,
  onImageLoad,
  onStageNode,
  sceneRefs = null,
  viewportWidth,
  reducedMotion,
  isTouch,
}) {
  const count = photos.length
  const sectionRef = useRef(null)
  const pinRef = useRef(null)
  const stRef = useRef(null)

  const { layoutReady } = useStartup()

  // Continuous float index (0 .. count-1) for smooth scrub interpolation
  const [activeFloat, setActiveFloat] = useState(0)

  // Center card mouse tilt via DOM ref (zero React re-renders)
  const centerTiltRef = useRef(null)
  const centerHoverRef = useRef(false)

  // Touch swipe tracking (strict horizontal intent, passive listeners)
  const stageElRef = useRef(null)
  const touchStateRef = useRef(null)
  const activeIndexRef = useRef(0)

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

  // Scroll-driven pinning on tablet & desktop (unchanged)
  useEffect(() => {
    if (!layoutReady || disableScrollPin || reducedMotion || count <= 1 || !sectionRef.current || !pinRef.current) {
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
  }, [layoutReady, disableScrollPin, isTouch, reducedMotion, count])

  // Navigate to a specific card (syncs cleanly via unified scrollManager helper)
  const goToIndex = useCallback(
    (idx) => {
      const clamped = Math.max(0, Math.min(count - 1, idx))
      setActiveFloat(clamped)
      if (!disableScrollPin && !reducedMotion && count > 1 && stRef.current) {
        const st = stRef.current
        const targetScroll = st.start + (st.end - st.start) * (clamped / (count - 1))
        scrollToPosition(targetScroll, { immediate: true, lockMs: 120 })
      }
    },
    [count, disableScrollPin, reducedMotion]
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

  // Passive touch listeners for touch tablets >= 768px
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
      if (typeof onStageNode === 'function') onStageNode(node)
    },
    [onStageNode]
  )

  // Desktop center-card mouse tilt via shared pointerManager + cached rect
  useEffect(() => {
    if (reducedMotion) return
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
      centerHoverRef.current = false
      el.style.transform = ''
    }
  }, [reducedMotion, activeIndex])

  const handleCenterMouseEnter = () => {
    if (reducedMotion) return
    centerHoverRef.current = true
  }

  const handleCenterMouseLeave = () => {
    centerHoverRef.current = false
    if (centerTiltRef.current) {
      centerTiltRef.current.style.transform = 'perspective(1000px) rotateX(0deg) rotateY(0deg)'
    }
  }

  // Card spacing per breakpoint so neighbors show ~45% of their photo beside the center card
  const xStep = isTablet ? 255 : 300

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
          : reducedMotion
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

              // Visibility limits by breakpoint: Desktop = 5, Tablet = 3
              const maxVisible = isTablet ? 1.5 : 2.5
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

              // Keep photos sharp: 0 blur on center & first neighbors, 1px only on far cards
              const filterValue = reducedMotion
                ? 'none'
                : isCenter
                  ? 'brightness(1)'
                  : isFar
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
                      !disableScrollPin && !reducedMotion
                        ? 'none'
                        : 'transform 0.45s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.45s cubic-bezier(0.22, 1, 0.36, 1)',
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
                      loading={idx === 0 ? 'eager' : 'lazy'}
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

export default function CoverflowCarousel(props) {
  const [viewportWidth, setViewportWidth] = useState(
    typeof window !== 'undefined' ? window.innerWidth : 1280
  )
  const [reducedMotion, setReducedMotion] = useState(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false
  )
  const [isTouch, setIsTouch] = useState(() => isTouchDevice())

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const onMqChange = (e) => setReducedMotion(e.matches)
    mq.addEventListener('change', onMqChange)

    const pointerMq = window.matchMedia('(pointer: coarse)')
    const onPointerChange = (e) => setIsTouch(e.matches)
    pointerMq.addEventListener('change', onPointerChange)

    const onResize = () => setViewportWidth(window.innerWidth)
    window.addEventListener('resize', onResize, { passive: true })

    return () => {
      mq.removeEventListener('change', onMqChange)
      pointerMq.removeEventListener('change', onPointerChange)
      window.removeEventListener('resize', onResize)
    }
  }, [])

  const isMobile = viewportWidth < 768
  const memoPhotos = useMemo(() => props.photos || [], [props.photos])

  if (isMobile) {
    return (
      <MobileCoverflow
        {...props}
        photos={memoPhotos}
        viewportWidth={viewportWidth}
        reducedMotion={reducedMotion}
      />
    )
  }

  return (
    <DesktopCoverflow
      {...props}
      photos={memoPhotos}
      viewportWidth={viewportWidth}
      reducedMotion={reducedMotion}
      isTouch={isTouch}
    />
  )
}
