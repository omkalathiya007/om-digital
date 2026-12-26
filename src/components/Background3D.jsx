// src/components/Background3D.jsx
// ─────────────────────────────────────────────────────────────────────────────
// Fixed full-screen subtle particle background behind all content.
// • Soft cream-gold Sparkles (#F5E09D), low opacity, small size.
// • Count: 100 on desktop, 20 on mobile.
// • Respects prefers-reduced-motion and pauses when tab is hidden.
// • WebGL fallback: subtle dark gradient (#0A0A0A to #161616).
// ─────────────────────────────────────────────────────────────────────────────
import { Suspense, useEffect, useState } from 'react'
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
  const [isMobile, setIsMobile] = useState(
    () => typeof window !== 'undefined' && window.innerWidth < 768
  )
  const [reducedMotion, setReducedMotion] = useState(
    () =>
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
  const [isTabHidden, setIsTabHidden] = useState(
    () => typeof document !== 'undefined' && document.hidden
  )

  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth < 768)
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const onMq = (e) => setReducedMotion(e.matches)
    const onVisibility = () => setIsTabHidden(document.hidden)

    window.addEventListener('resize', onResize, { passive: true })
    mq.addEventListener('change', onMq)
    document.addEventListener('visibilitychange', onVisibility)

    return () => {
      window.removeEventListener('resize', onResize)
      mq.removeEventListener('change', onMq)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [])

  const [webglOk, setWebglOk] = useState(() => {
    if (typeof document === 'undefined') return false
    try {
      const c = document.createElement('canvas')
      const gl = c.getContext('webgl') || c.getContext('experimental-webgl')
      if (!gl) return false
      gl.getExtension?.('WEBGL_lose_context')?.loseContext()
      return true
    } catch {
      return false
    }
  })

  if (!webglOk) return <GradientFallback />

  const paused = isTabHidden || reducedMotion

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 w-full h-full z-0 pointer-events-none"
      style={{ background: 'linear-gradient(180deg, #0A0A0A 0%, #161616 100%)' }}
    >
      <Suspense fallback={<GradientFallback />}>
        <Canvas
          frameloop={paused ? 'demand' : 'always'}
          style={{ width: '100%', height: '100%', display: 'block', pointerEvents: 'none' }}
          camera={{ position: [0, 0, 6], fov: 45 }}
          dpr={isMobile ? 1 : [1, 1.5]}
          gl={{ antialias: !isMobile, alpha: true }}
          performance={{ min: 0.5 }}
          onCreated={({ gl }) => {
            const canvas = gl?.domElement
            if (!canvas) return
            canvas.addEventListener(
              'webglcontextlost',
              (e) => {
                e.preventDefault()
                setWebglOk(false)
              },
              { once: true }
            )
          }}
        >
          <Sparkles
            key={isMobile ? 'sparkles-mobile' : 'sparkles-desktop'}
            count={isMobile ? 20 : 100}
            scale={[12, 8, 6]}
            size={2}
            opacity={0.45}
            speed={paused ? 0 : 0.3}
            color={ACCENT}
          />
        </Canvas>
      </Suspense>
    </div>
  )
}
