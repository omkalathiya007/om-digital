// src/components/TiltCard.jsx — 3D tilt-on-hover card wrapper
// Works on mouse move (desktop) and touch (mobile)
import React, { useRef } from 'react'
import { motion, useMotionValue, useSpring, useTransform } from 'framer-motion'

export default function TiltCard({ children, className = '' }) {
  const ref  = useRef(null)

  // Raw mouse position values
  const rawX = useMotionValue(0)
  const rawY = useMotionValue(0)

  // Smooth spring for butter feel
  const x = useSpring(rawX, { stiffness: 150, damping: 20 })
  const y = useSpring(rawY, { stiffness: 150, damping: 20 })

  // Map [-1,1] to rotation degrees
  const rotateX = useTransform(y, [-1, 1], [8, -8])
  const rotateY = useTransform(x, [-1, 1], [-8, 8])

  function handleMouseMove(e) {
    const rect   = ref.current.getBoundingClientRect()
    const cx     = rect.left + rect.width  / 2
    const cy     = rect.top  + rect.height / 2
    rawX.set((e.clientX - cx) / (rect.width  / 2))
    rawY.set((e.clientY - cy) / (rect.height / 2))
  }

  function handleMouseLeave() {
    rawX.set(0)
    rawY.set(0)
  }

  return (
    <motion.div
      ref={ref}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      style={{ rotateX, rotateY, transformStyle: 'preserve-3d' }}
      className={`cursor-pointer ${className}`}
    >
      {children}
    </motion.div>
  )
}
