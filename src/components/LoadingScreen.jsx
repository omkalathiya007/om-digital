// src/components/LoadingScreen.jsx
// Fixed full-screen Luxury loading overlay for first session visit (600ms min, 3s max, 4s JS failsafe)
// and short 0.2s fade on subsequent route transitions.
import React from 'react'
import { Camera } from 'lucide-react'

export default function LoadingScreen({
  visible,
  fading,
  progress = 0,
  isRouteTransition = false,
}) {
  if (!visible) return null

  const pct = Math.min(100, Math.max(0, Math.round(progress)))

  if (isRouteTransition) {
    return (
      <div
        aria-hidden="true"
        style={{
          backgroundColor: '#101010',
          opacity: fading ? 0 : 0.85,
          transition: 'opacity 0.2s ease-out',
        }}
        className="fixed inset-0 z-[200] pointer-events-none"
      />
    )
  }

  return (
    <div
      role="status"
      aria-label="Loading OM DIGITAL"
      style={{
        backgroundColor: '#101010',
        opacity: fading ? 0 : 1,
        transition: 'opacity 0.5s ease-out',
        pointerEvents: fading ? 'none' : 'auto',
      }}
      className="fixed inset-0 z-[200] flex flex-col items-center justify-center px-6 select-none"
    >
      {/* Brand mark in champagne */}
      <div className="flex items-center gap-3 mb-8">
        <Camera className="w-8 h-8 sm:w-10 sm:h-10 text-[#F5E6BE]" strokeWidth={1.75} />
        <span className="font-['Playfair_Display'] text-2xl sm:text-4xl font-bold tracking-[0.18em] text-[#F5E6BE]">
          OM DIGITAL
        </span>
      </div>

      {/* Thin gold progress track */}
      <div
        className="w-64 sm:w-80 h-[2px] rounded-full overflow-hidden mb-4"
        style={{ backgroundColor: 'rgba(212, 175, 55, 0.2)' }}
      >
        <div
          style={{
            width: `${pct}%`,
            background: 'linear-gradient(90deg, #F5E6BE, #D4AF37, #CD7F32)',
            transition: 'width 0.18s ease-out',
          }}
          className="h-full rounded-full"
        />
      </div>

      {/* Percent counter */}
      <span
        style={{ color: '#F5E6BE', fontVariantNumeric: 'tabular-nums' }}
        className="font-['Poppins'] text-xs sm:text-sm font-medium tracking-[0.25em]"
      >
        {pct}%
      </span>
    </div>
  )
}
