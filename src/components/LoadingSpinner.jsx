// src/components/LoadingSpinner.jsx
// Shown while lazy-loaded pages are being fetched
import React from 'react'

export default function LoadingSpinner() {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Loading content"
      className="fixed inset-0 flex items-center justify-center bg-[#0A0A0A] z-[190]"
    >
      <div className="text-center">
        {/* Spinning gold ring */}
        <div className="w-16 h-16 border-4 border-[#D4AF37]/30 border-t-[#D4AF37] rounded-full animate-spin mx-auto mb-4" />
        <p className="text-[#D4AF37] font-['Poppins'] text-sm tracking-widest uppercase">Loading…</p>
      </div>
    </div>
  )
}
