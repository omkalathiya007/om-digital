// src/components/TiltCard.jsx — 3D tilt-on-hover card wrapper
// Uses shared pointerManager + cached rects (zero per-move layout reads).
import React, { useRef, useEffect } from 'react'
import { motion, useMotionValue, useSpring, useTransform } from 'framer-motion'
import {
  subscribePointerFrame,
  registerRectElement,
  getCachedRect,
} from '../lib/pointerManager'

export default function TiltCard({ children, className = '' }) {
  const ref = useRef(null)
  const hoveredRef = useRef(false)

  // Raw mouse position values
  const rawX = useMotionValue(0)
  const rawY = useMotionValue(0)

  // Smooth spring for butter feel
  const x = useSpring(rawX, { stiffness: 150, damping: 20 })
  const y = useSpring(rawY, { stiffness: 150, damping: 20 })

  // Map [-1,1] to rotation degrees
  const rotateX = useTransform(y, [-1, 1], [8, -8])
  const rotateY = useTransform(x, [-1, 1], [-8, 8])

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const unregRect = registerRectElement(el)
    const unsubFrame = subscribePointerFrame((st, isFast) => {
      if (!hoveredRef.current || isFast || !st.visible) return
      const rect = getCachedRect(el)
      if (!rect || rect.width === 0 || rect.height === 0) return
      const cx = rect.left + rect.width / 2
      const cy = rect.top + rect.height / 2
      rawX.set((st.x - cx) / (rect.width / 2))
      rawY.set((st.y - cy) / (rect.height / 2))
    })

    return () => {
      unregRect()
      unsubFrame()
    }
  }, [rawX, rawY])

  function handleMouseEnter() {
    hoveredRef.current = true
  }

  function handleMouseLeave() {
    hoveredRef.current = false
    rawX.set(0)
    rawY.set(0)
  }

  return (
    <motion.div
      ref={ref}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      style={{ rotateX, rotateY, transformStyle: 'preserve-3d' }}
      className={`cursor-pointer ${className}`}
    >
      {children}
    </motion.div>
  )
}
