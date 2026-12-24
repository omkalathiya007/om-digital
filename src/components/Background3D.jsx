// src/components/Background3D.jsx
// ─────────────────────────────────────────────────────────────────────────────
// Fixed full-screen subtle particle background behind all content.
// • Soft cream-gold Sparkles (#F5E09D), low opacity, small size.
// • Count: 100 on desktop, 30 on mobile.
// • Respects prefers-reduced-motion.
// • WebGL fallback: subtle dark gradient (#0A0A0A to #161616).
// ─────────────────────────────────────────────────────────────────────────────
import { Suspense } from 'react'
import { Canvas } from '@react-three/fiber'
import { Sparkles } from '@react-three/drei'

const ACCENT = '#F5E09D'

function GradientFallback() {
  return (
    <div
      aria-hidden="true"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 0,
        background: 'linear-gradient(180deg, #0A0A0A 0%, #161616 100%)',
        pointerEvents: 'none',
      }}
    />
  )
}

export default function Background3D() {
  const isMobile =
    typeof window !== 'undefined' && window.innerWidth < 768

  const reducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches

  let webglOk = false
  try {
    const c = document.createElement('canvas')
    webglOk = !!(c.getContext('webgl') || c.getContext('experimental-webgl'))
  } catch {
    webglOk = false
  }

  if (!webglOk) return <GradientFallback />

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 w-full h-full z-0 pointer-events-none"
      style={{ background: 'linear-gradient(180deg, #0A0A0A 0%, #161616 100%)' }}
    >
      <Suspense fallback={<GradientFallback />}>
        <Canvas
          style={{ width: '100%', height: '100%', display: 'block', pointerEvents: 'none' }}
          camera={{ position: [0, 0, 6], fov: 45 }}
          dpr={[1, 1.5]}
          gl={{ antialias: true, alpha: true }}
          performance={{ min: 0.5 }}
        >
          <Sparkles
            count={isMobile ? 30 : 100}
            scale={[12, 8, 6]}
            size={2}
            opacity={0.45}
            speed={reducedMotion ? 0 : 0.3}
            color={ACCENT}
          />
        </Canvas>
      </Suspense>
    </div>
  )
}
