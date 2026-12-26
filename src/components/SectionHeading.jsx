// src/components/SectionHeading.jsx — Reusable centered section title with fluid typography
import React from 'react'
import { motion } from 'framer-motion'

export default function SectionHeading({
  title,
  subtitle,
  center = true,
  as = 'h2',
  disableMotion = false,
  wrapperRef = null,
  titleRef = null,
  subtitleRef = null,
  dividerRef = null,
  className = '',
}) {
  const HeadingTag = as === 'h1' ? 'h1' : 'h2'
  const content = (
    <>
      <HeadingTag
        ref={titleRef}
        style={{
          fontSize: 'clamp(2rem, 4vw, 3.5rem)',
          willChange: disableMotion ? 'transform, opacity' : undefined,
        }}
        className="font-['Playfair_Display'] font-bold gold-text mb-4 leading-tight"
      >
        {title}
      </HeadingTag>
      {subtitle && (
        <p
          ref={subtitleRef}
          style={{ willChange: disableMotion ? 'transform, opacity' : undefined }}
          className={`font-['Poppins'] text-base sm:text-lg max-w-2xl ${center ? 'mx-auto' : ''} text-[#A8A29A] leading-relaxed`}
        >
          {subtitle}
        </p>
      )}
      {/* Decorative cream-gold line */}
      <div
        ref={dividerRef}
        style={{ willChange: disableMotion ? 'transform, opacity' : undefined }}
        className={`mt-5 h-px bg-gradient-to-r from-transparent via-[#F5E09D] to-transparent max-w-xs ${center ? 'mx-auto' : ''}`}
      />
    </>
  )

  if (disableMotion) {
    return (
      <div
        ref={wrapperRef}
        className={`w-full mb-10 md:mb-12 ${center ? 'text-center' : ''} ${className}`}
      >
        {content}
      </div>
    )
  }

  return (
    <motion.div
      ref={wrapperRef}
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ duration: 0.6 }}
      className={`w-full mb-12 md:mb-14 ${center ? 'text-center' : ''} ${className}`}
    >
      {content}
    </motion.div>
  )
}
