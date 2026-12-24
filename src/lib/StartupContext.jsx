// src/lib/StartupContext.jsx
// Coordinates startup & route-change readiness:
// 1. Manual scroll restoration + scroll to top + lock scroll
// 2. Wait for document.fonts.ready + critical images (3s max) + 2 rAFs
// 3. Signal layoutReady -> components create ScrollTriggers once -> single ScrollTrigger.refresh()
// 4. Fade out LoadingScreen -> trigger entryRevealReady -> lenis.start() -> optional hash scroll
import React, { createContext, useContext, useState, useEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'
import {
  initScrollEnvironment,
  resetHasUserScrolled,
  resetScrollTriggerRefreshCount,
  runSingleScrollTriggerRefresh,
  setupUserScrollListeners,
  setupDebouncedResizeListeners,
} from './scrollManager'
import { PHOTOS, SERVICES } from '../data/sampleData'
import {
  getPhotoCategories,
  getStoredPhotos,
  getPhotoCategoryCover,
} from './photoStore'
import {
  getVideoCategories,
  getStoredVideos,
  getCategoryCover,
  toWebPThumb,
} from './videoStore'
import LoadingScreen from '../components/LoadingScreen'

const StartupContext = createContext({
  layoutReady: false,
  entryRevealReady: false,
  isLoadingVisible: true,
})

export function useStartup() {
  return useContext(StartupContext)
}

function getCriticalImageUrls(pathname) {
  const urls = new Set()
  if (pathname === '/' || pathname === '') {
    PHOTOS.slice(0, 5).forEach((p) => {
      if (p.url) urls.add(toWebPThumb(p.url, 960))
    })
    SERVICES.forEach((srv) => {
      const matched = PHOTOS.find(
        (p) => p.category.toLowerCase() === srv.title.toLowerCase()
      )?.url
      if (matched) urls.add(toWebPThumb(matched, 1280))
    })
  } else if (pathname.startsWith('/gallery')) {
    const pCats = getPhotoCategories()
    const pAll = getStoredPhotos()
    pCats.forEach((cat) => {
      const catPhotos = pAll.filter(
        (p) =>
          String(p.category || '').toLowerCase() === String(cat.name || '').toLowerCase() ||
          String(p.categoryId || '') === String(cat.id)
      )
      const cover = getPhotoCategoryCover(cat, catPhotos)
      if (cover) urls.add(toWebPThumb(cover, 720))
    })
    const vCats = getVideoCategories()
    const vAll = getStoredVideos()
    vCats.forEach((cat) => {
      const catVideos = vAll.filter(
        (v) =>
          String(v.category || '').toLowerCase() === String(cat.name || '').toLowerCase() ||
          String(v.categoryId || '') === String(cat.id)
      )
      const cover = getCategoryCover(cat, catVideos)
      if (cover) urls.add(toWebPThumb(cover, 720))
    })
  }
  return Array.from(urls)
}

function decodeImageUrl(url) {
  return new Promise((resolve) => {
    const img = new Image()
    img.src = url
    if (typeof img.decode === 'function') {
      img.decode().then(resolve).catch(resolve)
    } else {
      img.onload = resolve
      img.onerror = resolve
    }
  })
}

export function StartupProvider({ children }) {
  const location = useLocation()
  const isFirstVisitRef = useRef(
    typeof window !== 'undefined' && !window.sessionStorage.getItem('om_visited')
  )
  const isFirstRouteMountRef = useRef(true)

  const [layoutReady, setLayoutReady] = useState(false)
  const [entryRevealReady, setEntryRevealReady] = useState(false)
  const [loaderState, setLoaderState] = useState(() => ({
    visible: !location.pathname.startsWith('/admin'),
    fading: false,
    progress: 0,
    isRouteTransition: !isFirstVisitRef.current,
  }))

  // Global one-time setup: scroll environment, user input listeners, debounced resize listeners
  useEffect(() => {
    initScrollEnvironment()
    const bootEl = document.getElementById('om-boot-failsafe')
    if (bootEl) bootEl.remove()

    const cleanupUser = setupUserScrollListeners()
    const cleanupResize = setupDebouncedResizeListeners()
    return () => {
      cleanupUser()
      cleanupResize()
    }
  }, [])

  // Route-level startup sequence
  useEffect(() => {
    const isAdmin = location.pathname.startsWith('/admin')
    if (isAdmin) {
      document.body.style.overflow = ''
      setLayoutReady(true)
      setEntryRevealReady(true)
      setLoaderState({ visible: false, fading: false, progress: 100, isRouteTransition: false })
      return
    }

    let cancelled = false
    const startTime = performance.now()
    const isFirstSessionLoad = isFirstVisitRef.current && isFirstRouteMountRef.current
    isFirstRouteMountRef.current = false

    const minDisplayMs = isFirstSessionLoad ? 600 : 0
    const fadeDurationMs = isFirstSessionLoad ? 500 : 200

    // Step 2: Known state — scroll to 0, reset user-scroll flag, lock scrolling
    resetHasUserScrolled()
    resetScrollTriggerRefreshCount()
    window.scrollTo(0, 0)
    if (window.__omLenis) {
      window.__omLenis.scrollTo(0, { immediate: true })
      window.__omLenis.stop()
    }
    document.body.style.overflow = 'hidden'

    setLayoutReady(false)
    setEntryRevealReady(false)
    setLoaderState({
      visible: true,
      fading: false,
      progress: isFirstSessionLoad ? 10 : 100,
      isRouteTransition: !isFirstSessionLoad,
    })

    const criticalUrls = getCriticalImageUrls(location.pathname)
    const totalTasks = 1 + criticalUrls.length // 1 for fonts + N images
    let completedTasks = 0

    const bumpProgress = () => {
      if (cancelled) return
      completedTasks += 1
      const pct = Math.min(95, Math.round((completedTasks / totalTasks) * 90) + 10)
      setLoaderState((prev) => ({ ...prev, progress: Math.max(prev.progress, pct) }))
    }

    const fontsPromise = (document.fonts ? document.fonts.ready : Promise.resolve())
      .catch(() => {})
      .then(bumpProgress)

    const imagePromises = criticalUrls.map((url) =>
      decodeImageUrl(url).then(bumpProgress)
    )

    const assetsPromise = Promise.all([fontsPromise, ...imagePromises])
    const maxWaitPromise = new Promise((resolve) => window.setTimeout(resolve, 3000))

    // 4-second absolute failsafe so site can never stay stuck
    const hardFailsafeTimer = window.setTimeout(() => {
      if (cancelled) return
      document.body.style.overflow = ''
      if (window.__omLenis) window.__omLenis.start()
      setLayoutReady(true)
      setEntryRevealReady(true)
      setLoaderState({ visible: false, fading: false, progress: 100, isRouteTransition: !isFirstSessionLoad })
      if (isFirstSessionLoad) {
        try {
          window.sessionStorage.setItem('om_visited', '1')
          isFirstVisitRef.current = false
        } catch {
          // ignore storage errors
        }
      }
    }, 4000)

    Promise.race([assetsPromise, maxWaitPromise]).then(() => {
      if (cancelled) return
      setLoaderState((prev) => ({ ...prev, progress: 100 }))

      // Wait two animation frames before creating ScrollTriggers
      window.requestAnimationFrame(() => {
        if (cancelled) return
        window.requestAnimationFrame(() => {
          if (cancelled) return
          // Signal components to create their ScrollTriggers once
          setLayoutReady(true)

          // After React commits the ScrollTriggers, run ScrollTrigger.refresh() ONCE
          window.requestAnimationFrame(() => {
            if (cancelled) return
            runSingleScrollTriggerRefresh()

            const elapsed = performance.now() - startTime
            const waitMin = Math.max(0, minDisplayMs - elapsed)

            window.setTimeout(() => {
              if (cancelled) return
              setLoaderState((prev) => ({ ...prev, fading: true }))

              window.setTimeout(() => {
                if (cancelled) return
                window.clearTimeout(hardFailsafeTimer)
                setLoaderState((prev) => ({ ...prev, visible: false }))
                if (isFirstSessionLoad) {
                  try {
                    window.sessionStorage.setItem('om_visited', '1')
                    isFirstVisitRef.current = false
                  } catch {
                    // ignore storage errors
                  }
                }

                // Step 3.4: Unlock scrolling & play entry reveal once after loading screen is gone
                document.body.style.overflow = ''
                if (window.__omLenis) {
                  window.__omLenis.start()
                }
                setEntryRevealReady(true)

                // Handle URL hash scroll only after everything is ready
                if (location.hash) {
                  const targetEl = document.querySelector(location.hash)
                  if (targetEl) {
                    window.requestAnimationFrame(() => {
                      if (window.__omLenis) {
                        window.__omLenis.scrollTo(targetEl, { offset: -80 })
                      } else {
                        targetEl.scrollIntoView({ behavior: 'smooth' })
                      }
                    })
                  }
                }
              }, fadeDurationMs)
            }, waitMin)
          })
        })
      })
    })

    return () => {
      cancelled = true
      window.clearTimeout(hardFailsafeTimer)
      document.body.style.overflow = ''
    }
  }, [location.pathname, location.hash])

  return (
    <StartupContext.Provider
      value={{
        layoutReady,
        entryRevealReady,
        isLoadingVisible: loaderState.visible,
      }}
    >
      <LoadingScreen
        visible={loaderState.visible}
        fading={loaderState.fading}
        progress={loaderState.progress}
        isRouteTransition={loaderState.isRouteTransition}
      />
      {children}
    </StartupContext.Provider>
  )
}
