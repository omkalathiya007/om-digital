// src/pages/Gallery.jsx — Dual department gallery with reusable 3D Bookshelf
import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react'
import { createPortal } from 'react-dom'
import { useSearchParams } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import {
  Camera, Video, Play, X, Eye, Film, ArrowUp, ChevronLeft, ChevronRight, Clock, ZoomIn, ZoomOut
} from 'lucide-react'
import SectionHeading from '../components/SectionHeading'
import Bookshelf3D from '../components/Bookshelf3D'
import Footer from '../components/Footer'
import { buildWhatsAppUrl } from '../lib/links'
import { getBusinessSettings, subscribeBusinessSettings } from '../lib/settingsStore'
import {
  getIsNavigating,
  setIsNavigating,
  killAllScrollMotion,
  ignoreScrollInputFor,
  cleanupScrollInputIgnore,
  classifySwipeIntent,
  scrollToPosition,
  runSingleScrollTriggerRefresh,
} from '../lib/scrollManager'
import {
  getPhotoCategories,
  getStoredPhotos,
  subscribePhotoStore,
  photoBelongsToCategory,
  getPhotoCategoryCover,
  getPhotoCountLabel,
} from '../lib/photoStore'
import {
  getVideoCategories,
  getStoredVideos,
  subscribeVideoStore,
  videoBelongsToCategory,
  getCategoryCover,
  toWebPThumb,
  extractYouTubeId,
  getVideoCountLabel,
} from '../lib/videoStore'

const BATCH_SIZE = 24

function toSlug(value) {
  const slug = String(value || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
  return slug || 'default'
}

export default function Gallery() {
  const [searchParams] = useSearchParams()
  const initialCat = searchParams.get('category')
  const [department, setDepartment] = useState('photo')
  const [settings, setSettings] = useState(getBusinessSettings)

  // Dynamic photo categories & photos (synced with Admin Dashboard via photoStore)
  const [photoCategories, setPhotoCategories] = useState(getPhotoCategories)
  const [allPhotos, setAllPhotos] = useState(getStoredPhotos)
  const [activePhotoCatIdx, setActivePhotoCatIdx] = useState(() => {
    if (!initialCat) return 0
    const cats = getPhotoCategories()
    const found = cats.findIndex((c) => c.name.toLowerCase() === initialCat.toLowerCase())
    return found >= 0 ? found : 0
  })
  const [selectedPhotoCategoryId, setSelectedPhotoCategoryId] = useState(() => {
    if (initialCat) {
      const cats = getPhotoCategories()
      const found = cats.find((c) => c.name.toLowerCase() === initialCat.toLowerCase())
      if (found) return found.id
    }
    return 'all'
  })
  const selectedPhotoCategoryRef = useRef(selectedPhotoCategoryId)
  const [visiblePhotoCount, setVisiblePhotoCount] = useState(BATCH_SIZE)
  const [lightboxPhoto, setLightboxPhoto] = useState(null)
  const [lightboxZoomed, setLightboxZoomed] = useState(false)
  const lightboxTouchStateRef = useRef(null)
  const photoAlbumRef = useRef(null)

  // Dynamic video categories & videos (synced with Admin Dashboard via videoStore)
  const [videoCategories, setVideoCategories] = useState(getVideoCategories)
  const [allVideos, setAllVideos] = useState(getStoredVideos)
  const [activeVideoCatIdx, setActiveVideoCatIdx] = useState(0)
  const [selectedVideoCategoryId, setSelectedVideoCategoryId] = useState('all')
  const selectedVideoCategoryRef = useRef(selectedVideoCategoryId)
  const [visibleVideoCount, setVisibleVideoCount] = useState(BATCH_SIZE)
  const [activeVideo, setActiveVideo] = useState(null)
  const videoGridRef = useRef(null)
  const [toastMessage, setToastMessage] = useState('')
  const toastTimerRef = useRef(null)
  const navTimerRef = useRef(null)
  const navRafsRef = useRef([])
  const photoDialogRef = useRef(null)
  const photoCloseBtnRef = useRef(null)
  const videoDialogRef = useRef(null)
  const videoCloseBtnRef = useRef(null)
  const lastFocusedElRef = useRef(null)
  const modalOpen = Boolean(lightboxPhoto || activeVideo)

  const cancelPendingOpenAlbum = useCallback(() => {
    if (navTimerRef.current) {
      window.clearTimeout(navTimerRef.current)
      navTimerRef.current = null
    }
    if (navRafsRef.current.length > 0) {
      navRafsRef.current.forEach((id) => window.cancelAnimationFrame(id))
      navRafsRef.current = []
    }
  }, [])

  const showGoldToast = useCallback((msg) => {
    setToastMessage(msg)
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current)
    toastTimerRef.current = window.setTimeout(() => setToastMessage(''), 3000)
  }, [])

  useEffect(() => {
    const unsubSettings = subscribeBusinessSettings(setSettings)
    const unsubPhotos = subscribePhotoStore(() => {
      setPhotoCategories(getPhotoCategories())
      setAllPhotos(getStoredPhotos())
    })
    const unsubVideos = subscribeVideoStore(() => {
      setVideoCategories(getVideoCategories())
      setAllVideos(getStoredVideos())
    })
    return () => {
      unsubSettings()
      unsubPhotos()
      unsubVideos()
      cancelPendingOpenAlbum()
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current)
    }
  }, [cancelPendingOpenAlbum])

  // Sync ?category= query parameter changes after initial mount
  useEffect(() => {
    const qCat = searchParams.get('category')
    if (!qCat) return
    const foundIdx = photoCategories.findIndex(
      (c) => c.name.trim().toLowerCase() === qCat.trim().toLowerCase()
    )
    if (foundIdx >= 0) {
      const cat = photoCategories[foundIdx]
      setActivePhotoCatIdx(foundIdx)
      setSelectedPhotoCategoryId(cat.id)
      selectedPhotoCategoryRef.current = cat.id
      setVisiblePhotoCount(BATCH_SIZE)
    }
  }, [searchParams, photoCategories])

  // Lock background scroll & trap focus while a photo or video modal is open (runs only on open/close)
  useEffect(() => {
    if (!modalOpen) return
    lastFocusedElRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null

    const html = document.documentElement
    const body = document.body
    const scrollbarWidth = window.innerWidth - html.clientWidth
    const prevPaddingRight = body.style.paddingRight

    if (scrollbarWidth > 0) {
      body.style.paddingRight = `${scrollbarWidth}px`
    }
    html.style.overflow = 'hidden'
    body.style.overflow = 'hidden'
    if (window.__omLenis) window.__omLenis.stop()

    const focusRaf = window.requestAnimationFrame(() => {
      const closeBtn = photoCloseBtnRef.current || videoCloseBtnRef.current
      closeBtn?.focus()
    })

    const onTabTrap = (e) => {
      if (e.key !== 'Tab') return
      const dialog = photoDialogRef.current || videoDialogRef.current
      if (!dialog) return
      const focusable = Array.from(
        dialog.querySelectorAll('a[href], button:not([disabled]), iframe, video[controls], [tabindex]:not([tabindex="-1"])')
      ).filter((el) => el.offsetParent !== null || el === document.activeElement)
      if (focusable.length === 0) return
      const idx = focusable.indexOf(document.activeElement)
      if (e.shiftKey) {
        if (idx <= 0) {
          e.preventDefault()
          focusable[focusable.length - 1].focus()
        }
      } else if (idx === -1 || idx >= focusable.length - 1) {
        e.preventDefault()
        focusable[0].focus()
      }
    }
    window.addEventListener('keydown', onTabTrap, true)

    return () => {
      window.cancelAnimationFrame(focusRaf)
      window.removeEventListener('keydown', onTabTrap, true)
      html.style.overflow = ''
      body.style.overflow = ''
      body.style.paddingRight = prevPaddingRight
      if (window.__omLenis && document.body.style.overflow !== 'hidden') {
        window.__omLenis.start()
      }
      const prevEl = lastFocusedElRef.current
      lastFocusedElRef.current = null
      if (prevEl && prevEl.isConnected) {
        prevEl.focus()
      }
    }
  }, [modalOpen])

  // Reset both departments to "All" when switching tabs
  const handleSwitchDepartment = useCallback((nextDept) => {
    cancelPendingOpenAlbum()
    cleanupScrollInputIgnore()
    setIsNavigating(false)
    setDepartment(nextDept)
    setSelectedPhotoCategoryId('all')
    selectedPhotoCategoryRef.current = 'all'
    setSelectedVideoCategoryId('all')
    selectedVideoCategoryRef.current = 'all'
    setVisiblePhotoCount(BATCH_SIZE)
    setVisibleVideoCount(BATCH_SIZE)
  }, [cancelPendingOpenAlbum])

  // ────────────────── PHOTO DEPARTMENT DATA ──────────────────
  const safePhotoCatIdx = useMemo(() => {
    if (photoCategories.length === 0) return 0
    return Math.min(Math.max(activePhotoCatIdx, 0), photoCategories.length - 1)
  }, [activePhotoCatIdx, photoCategories.length])

  const photoBookshelfItems = useMemo(() => {
    return photoCategories.map((cat) => {
      const catPhotos = allPhotos.filter((p) => photoBelongsToCategory(p, cat))
      const coverUrl = getPhotoCategoryCover(cat, catPhotos)
      return {
        id: cat.id,
        label: cat.name,
        count: catPhotos.length,
        countText: getPhotoCountLabel(catPhotos.length),
        coverUrl,
        badge: 'Photo Album',
        ctaLabel: 'Open Album',
      }
    })
  }, [photoCategories, allPhotos])

  const isAllPhotos = selectedPhotoCategoryId === 'all'

  const activePhotoCategory = useMemo(() => {
    if (isAllPhotos || photoCategories.length === 0) return null
    return (
      photoCategories.find((c) => String(c.id) === String(selectedPhotoCategoryId)) || null
    )
  }, [isAllPhotos, photoCategories, selectedPhotoCategoryId])

  const selectedPhotoCatIdx = useMemo(() => {
    if (!activePhotoCategory) return -1
    return photoCategories.findIndex((c) => String(c.id) === String(activePhotoCategory.id))
  }, [photoCategories, activePhotoCategory])

  // Reset stale photo category ID if it was deleted in another tab
  useEffect(() => {
    if (!isAllPhotos && !activePhotoCategory) {
      selectedPhotoCategoryRef.current = 'all'
      setSelectedPhotoCategoryId('all')
    }
  }, [isAllPhotos, activePhotoCategory])

  // Preload first 8 thumbnails of a photo category on book open or hover
  const preloadPhotoCategory = useCallback(
    (cat) => {
      if (!cat) return
      const catPhotos = allPhotos.filter((p) => photoBelongsToCategory(p, cat)).slice(0, 8)
      catPhotos.forEach((p) => {
        if (!p.url) return
        const img = new Image()
        img.src = toWebPThumb(p.url, 400)
      })
    },
    [allPhotos]
  )

  useEffect(() => {
    if (department !== 'photo') return
    preloadPhotoCategory(photoCategories[safePhotoCatIdx])
  }, [department, safePhotoCatIdx, photoCategories, preloadPhotoCategory])

  const filteredPhotos = useMemo(() => {
    if (isAllPhotos) return allPhotos
    if (!activePhotoCategory) return allPhotos
    return allPhotos.filter((p) => photoBelongsToCategory(p, activePhotoCategory))
  }, [isAllPhotos, allPhotos, activePhotoCategory])

  const paginatedPhotos = useMemo(() => {
    return filteredPhotos.slice(0, visiblePhotoCount)
  }, [filteredPhotos, visiblePhotoCount])
  const remainingPhotos = Math.max(0, filteredPhotos.length - paginatedPhotos.length)

  // Clicking a chip changes only selectedPhotoCategoryId and the list (no scroll, no shelf move)
  const handleSelectPhotoCategory = useCallback((_idx, categoryId) => {
    if (categoryId) {
      selectedPhotoCategoryRef.current = categoryId
      setSelectedPhotoCategoryId(categoryId)
      setVisiblePhotoCount(BATCH_SIZE)
    }
  }, [])

  // Unified navigation for both Photo ("Open Album") and Video ("Watch Videos")
  const openAlbum = useCallback(
    (categoryId, tab = 'photo') => {
      if (getIsNavigating()) return
      const isPhoto = tab === 'photo'
      const resolvedId =
        categoryId || (isPhoto ? selectedPhotoCategoryRef.current : selectedVideoCategoryRef.current)
      if (!resolvedId) {
        showGoldToast('Album not available')
        return
      }

      cancelPendingOpenAlbum()
      setIsNavigating(true)
      // Safety cap: never leave lock active longer than 300ms
      navTimerRef.current = window.setTimeout(() => {
        navTimerRef.current = null
        cleanupScrollInputIgnore()
        setIsNavigating(false)
      }, 300)

      if (isPhoto) {
        selectedPhotoCategoryRef.current = resolvedId
        setSelectedPhotoCategoryId(resolvedId)
        setVisiblePhotoCount(BATCH_SIZE)
      } else {
        selectedVideoCategoryRef.current = resolvedId
        setSelectedVideoCategoryId(resolvedId)
        setVisibleVideoCount(BATCH_SIZE)
      }

      killAllScrollMotion()
      ignoreScrollInputFor(300)

      const finishOpen = () => {
        if (navTimerRef.current) {
          window.clearTimeout(navTimerRef.current)
          navTimerRef.current = null
        }
        cleanupScrollInputIgnore()
        if (window.__omLenis && document.body.style.overflow !== 'hidden') {
          window.__omLenis.start()
        }
        setIsNavigating(false)
      }

      // Measure AFTER React renders the filtered list and ScrollTrigger refreshes once
      const raf1 = window.requestAnimationFrame(() => {
        const listEl = isPhoto ? photoAlbumRef.current : videoGridRef.current
        if (!listEl) {
          finishOpen()
          showGoldToast('Album not available')
          return
        }

        ScrollTrigger.refresh()
        const navbarHeight =
          document.querySelector('header')?.getBoundingClientRect().height || 80
        const rawTarget = listEl.getBoundingClientRect().top + window.scrollY - navbarHeight - 16
        const maxScroll = ScrollTrigger.maxScroll(window)
        const target = Math.max(0, Math.min(Math.round(rawTarget), maxScroll))

        scrollToPosition(target, { immediate: true })

        // Correction pass BEFORE any entrance transform so rect.top is unbiased
        const raf2 = window.requestAnimationFrame(() => {
          const raf3 = window.requestAnimationFrame(() => {
            const rect = listEl.getBoundingClientRect()
            if (rect.top < navbarHeight || rect.top > navbarHeight + 40) {
              const diff = rect.top - (navbarHeight + 16)
              const corrected = Math.max(
                0,
                Math.min(Math.round(window.scrollY + diff), ScrollTrigger.maxScroll(window))
              )
              scrollToPosition(corrected, { immediate: true })
            }

            if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
              gsap.fromTo(
                listEl,
                { opacity: 0.7, y: 12 },
                { opacity: 1, y: 0, duration: 0.2, ease: 'power2.out', clearProps: 'transform,opacity' }
              )
            }

            finishOpen()
          })
          navRafsRef.current.push(raf3)
        })
        navRafsRef.current.push(raf2)
      })
      navRafsRef.current.push(raf1)
    },
    [showGoldToast, cancelPendingOpenAlbum]
  )

  const scrollToPhotoAlbum = useCallback(
    (categoryId) => openAlbum(categoryId, 'photo'),
    [openAlbum]
  )

  const handlePhotoBookHover = useCallback(
    (_, idx) => preloadPhotoCategory(photoCategories[idx]),
    [preloadPhotoCategory, photoCategories]
  )

  const handlePhotoOpenAction = useCallback(
    (item, _idx, categoryId, shelfTrigger) => {
      const resolvedId = categoryId || item?.id
      scrollToPhotoAlbum(resolvedId, shelfTrigger)
    },
    [scrollToPhotoAlbum]
  )

  const scrollBackToPhotoShelf = useCallback(() => {
    window.dispatchEvent(
      new CustomEvent('om-bookshelf-return', {
        detail: { shelfId: 'photo-bookshelf', index: selectedPhotoCatIdx >= 0 ? selectedPhotoCatIdx : safePhotoCatIdx },
      })
    )
  }, [selectedPhotoCatIdx, safePhotoCatIdx])

  // Close photo lightbox if active photo is removed (e.g. from another tab)
  useEffect(() => {
    if (lightboxPhoto && !filteredPhotos.some((p) => p.id === lightboxPhoto.id)) {
      setLightboxPhoto(null)
      setLightboxZoomed(false)
    }
  }, [lightboxPhoto, filteredPhotos])

  // Lightbox navigation (prev / next / zoom / keyboard / swipe)
  const activePhotoIdx = lightboxPhoto
    ? filteredPhotos.findIndex((p) => p.id === lightboxPhoto.id)
    : -1

  const goPrevPhoto = useCallback(() => {
    if (filteredPhotos.length <= 1 || activePhotoIdx === -1) return
    const prevIdx = (activePhotoIdx - 1 + filteredPhotos.length) % filteredPhotos.length
    setLightboxPhoto(filteredPhotos[prevIdx])
    setLightboxZoomed(false)
  }, [filteredPhotos, activePhotoIdx])

  const goNextPhoto = useCallback(() => {
    if (filteredPhotos.length <= 1 || activePhotoIdx === -1) return
    const nextIdx = (activePhotoIdx + 1) % filteredPhotos.length
    setLightboxPhoto(filteredPhotos[nextIdx])
    setLightboxZoomed(false)
  }, [filteredPhotos, activePhotoIdx])

  useEffect(() => {
    if (!lightboxPhoto) return
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        e.stopPropagation()
        setLightboxPhoto(null)
        setLightboxZoomed(false)
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault()
        e.stopPropagation()
        goPrevPhoto()
      } else if (e.key === 'ArrowRight') {
        e.preventDefault()
        e.stopPropagation()
        goNextPhoto()
      }
    }
    window.addEventListener('keydown', onKeyDown, true)
    return () => window.removeEventListener('keydown', onKeyDown, true)
  }, [lightboxPhoto, goPrevPhoto, goNextPhoto])

  // ────────────────── VIDEO DEPARTMENT DATA ──────────────────
  const safeVideoCatIdx = useMemo(() => {
    if (videoCategories.length === 0) return 0
    return Math.min(Math.max(activeVideoCatIdx, 0), videoCategories.length - 1)
  }, [activeVideoCatIdx, videoCategories.length])

  const bookshelfItems = useMemo(() => {
    return videoCategories.map((cat) => {
      const catVideos = allVideos.filter((v) => videoBelongsToCategory(v, cat))
      const coverUrl = getCategoryCover(cat, catVideos)
      return {
        id: cat.id,
        label: cat.name,
        count: catVideos.length,
        countText: getVideoCountLabel(catVideos.length),
        coverUrl,
        isWide: !cat.isReel,
        badge: cat.isReel ? '9:16 Reel' : '16:9 Demo Video',
        ctaLabel: 'Watch Videos',
      }
    })
  }, [videoCategories, allVideos])

  const isAllVideos = selectedVideoCategoryId === 'all'

  const activeCategory = useMemo(() => {
    if (isAllVideos || videoCategories.length === 0) return null
    return (
      videoCategories.find((c) => String(c.id) === String(selectedVideoCategoryId)) || null
    )
  }, [isAllVideos, videoCategories, selectedVideoCategoryId])

  const selectedVideoCatIdx = useMemo(() => {
    if (!activeCategory) return -1
    return videoCategories.findIndex((c) => String(c.id) === String(activeCategory.id))
  }, [videoCategories, activeCategory])

  // Reset stale video category ID if it was deleted in another tab
  useEffect(() => {
    if (!isAllVideos && !activeCategory) {
      selectedVideoCategoryRef.current = 'all'
      setSelectedVideoCategoryId('all')
    }
  }, [isAllVideos, activeCategory])

  // Preload first 6 thumbnails of a video category on book open or hover
  const preloadVideoCategory = useCallback(
    (cat) => {
      if (!cat) return
      const catVideos = allVideos.filter((v) => videoBelongsToCategory(v, cat)).slice(0, 6)
      catVideos.forEach((v) => {
        if (!v.thumb) return
        const img = new Image()
        img.src = toWebPThumb(v.thumb, 640)
      })
    },
    [allVideos]
  )

  useEffect(() => {
    if (department !== 'video') return
    preloadVideoCategory(videoCategories[safeVideoCatIdx])
  }, [department, safeVideoCatIdx, videoCategories, preloadVideoCategory])

  const filteredVideos = useMemo(() => {
    if (isAllVideos) return allVideos
    if (!activeCategory) return allVideos
    return allVideos.filter((v) => videoBelongsToCategory(v, activeCategory))
  }, [isAllVideos, allVideos, activeCategory])

  const paginatedVideos = useMemo(() => {
    return filteredVideos.slice(0, visibleVideoCount)
  }, [filteredVideos, visibleVideoCount])
  const remainingVideos = Math.max(0, filteredVideos.length - paginatedVideos.length)

  // Resolve whether a video is a 9:16 reel based on its category or item flag
  const isVideoReel = useCallback(
    (vid) => {
      if (activeCategory) return Boolean(activeCategory.isReel)
      const matchedCat = videoCategories.find((c) => videoBelongsToCategory(vid, c))
      return matchedCat ? Boolean(matchedCat.isReel) : Boolean(vid.isReel)
    },
    [activeCategory, videoCategories]
  )

  const demoVideos = useMemo(
    () => paginatedVideos.filter((v) => !isVideoReel(v)),
    [paginatedVideos, isVideoReel]
  )
  const reelVideos = useMemo(
    () => paginatedVideos.filter((v) => isVideoReel(v)),
    [paginatedVideos, isVideoReel]
  )
  const totalDemoCount = useMemo(
    () => filteredVideos.filter((v) => !isVideoReel(v)).length,
    [filteredVideos, isVideoReel]
  )
  const totalReelCount = useMemo(
    () => filteredVideos.filter((v) => isVideoReel(v)).length,
    [filteredVideos, isVideoReel]
  )

  // Clicking a chip changes only selectedVideoCategoryId and the list (no scroll, no shelf move)
  const handleSelectVideoCategory = useCallback((_idx, categoryId) => {
    if (categoryId) {
      selectedVideoCategoryRef.current = categoryId
      setSelectedVideoCategoryId(categoryId)
      setVisibleVideoCount(BATCH_SIZE)
    }
  }, [])

  const scrollToVideoGrid = useCallback(
    (categoryId) => openAlbum(categoryId, 'video'),
    [openAlbum]
  )

  const handleVideoBookHover = useCallback(
    (_, idx) => preloadVideoCategory(videoCategories[idx]),
    [preloadVideoCategory, videoCategories]
  )

  const handleVideoOpenAction = useCallback(
    (item, _idx, categoryId, shelfTrigger) => {
      const resolvedId = categoryId || item?.id
      scrollToVideoGrid(resolvedId, shelfTrigger)
    },
    [scrollToVideoGrid]
  )

  const scrollBackToShelf = useCallback(() => {
    window.dispatchEvent(
      new CustomEvent('om-bookshelf-return', {
        detail: { shelfId: 'video-bookshelf', index: selectedVideoCatIdx >= 0 ? selectedVideoCatIdx : safeVideoCatIdx },
      })
    )
  }, [selectedVideoCatIdx, safeVideoCatIdx])

  // Close video modal if active video is removed (e.g. from another tab)
  useEffect(() => {
    if (activeVideo && !filteredVideos.some((v) => v.id === activeVideo.id)) {
      setActiveVideo(null)
    }
  }, [activeVideo, filteredVideos])

  // Video modal navigation (prev / next within current category)
  const activeVideoIdx = activeVideo
    ? filteredVideos.findIndex((v) => v.id === activeVideo.id)
    : -1

  const goPrevVideo = useCallback(() => {
    if (filteredVideos.length <= 1 || activeVideoIdx === -1) return
    const prevIdx = (activeVideoIdx - 1 + filteredVideos.length) % filteredVideos.length
    setActiveVideo(filteredVideos[prevIdx])
  }, [filteredVideos, activeVideoIdx])

  const goNextVideo = useCallback(() => {
    if (filteredVideos.length <= 1 || activeVideoIdx === -1) return
    const nextIdx = (activeVideoIdx + 1) % filteredVideos.length
    setActiveVideo(filteredVideos[nextIdx])
  }, [filteredVideos, activeVideoIdx])

  useEffect(() => {
    if (!activeVideo) return
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        e.stopPropagation()
        setActiveVideo(null)
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault()
        e.stopPropagation()
        goPrevVideo()
      } else if (e.key === 'ArrowRight') {
        e.preventDefault()
        e.stopPropagation()
        goNextVideo()
      }
    }
    window.addEventListener('keydown', onKeyDown, true)
    return () => window.removeEventListener('keydown', onKeyDown, true)
  }, [activeVideo, goPrevVideo, goNextVideo])

  return (
    <div style={{ color: 'var(--text)' }} className="w-full bg-transparent min-h-svh-screen pt-28">
      <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 md:py-16">
        {/* Header with Title & Department Switcher */}
        <div className="relative z-10 text-center mb-12">
          <SectionHeading
            as="h1"
            title="Portfolio & Productions"
            subtitle="Explore our finest photography collections and high-definition cinematic films & vertical reels."
          />

          <div
            style={{ backgroundColor: '#242424', borderColor: 'rgba(212, 175, 55, 0.25)' }}
            className="inline-flex p-1.5 rounded-full border backdrop-blur-md"
          >
            <button
              type="button"
              onClick={() => handleSwitchDepartment('photo')}
              style={
                department === 'photo'
                  ? {
                    background: 'linear-gradient(135deg, #F5E6BE, #D4AF37, #CD7F32)',
                    color: '#101010',
                    boxShadow: '0 8px 24px rgba(212, 175, 55, 0.35)',
                  }
                  : { color: '#F5E6BE' }
              }
              className="flex items-center gap-2 px-5 sm:px-6 py-3 rounded-full text-sm sm:text-base font-semibold transition-colors cursor-pointer"
            >
              <Camera size={20} />
              <span>Photo Department</span>
            </button>

            <button
              type="button"
              onClick={() => handleSwitchDepartment('video')}
              style={
                department === 'video'
                  ? {
                    background: 'linear-gradient(135deg, #F5E6BE, #D4AF37, #CD7F32)',
                    color: '#101010',
                    boxShadow: '0 8px 24px rgba(212, 175, 55, 0.35)',
                  }
                  : { color: '#F5E6BE' }
              }
              className="flex items-center gap-2 px-5 sm:px-6 py-3 rounded-full text-sm sm:text-base font-semibold transition-colors cursor-pointer"
            >
              <Video size={20} />
              <span>Video Department</span>
            </button>
          </div>
        </div>

        {/* Simple fade on tab switch; mode="wait" ensures old Bookshelf3D triggers revert before new mounts */}
        <AnimatePresence
          mode="wait"
          onExitComplete={() => {
            window.requestAnimationFrame(() => {
              runSingleScrollTriggerRefresh()
            })
          }}
        >
          {department === 'photo' ? (
            <motion.div
              key="photo-department"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.22 }}
              className="bg-transparent space-y-12"
            >
              {/* Reusable 3D Photo Bookshelf */}
              <div className="-mx-4 sm:-mx-6 lg:-mx-8">
                <Bookshelf3D
                  id="photo-bookshelf"
                  title="PHOTO COLLECTIONS"
                  subtitle="Scroll or tap a book to open an album"
                  items={photoBookshelfItems}
                  activeIndex={safePhotoCatIdx}
                  onActiveChange={setActivePhotoCatIdx}
                  onBookHover={handlePhotoBookHover}
                  onOpenAction={handlePhotoOpenAction}
                  showPlayIcon={false}
                  showFormatBadge={false}
                  ctaLabel="Open Album"
                  desktopHeight={480}
                />
              </div>

              {/* Album View Section below the bookshelf */}
              <section
                id="photo-album-section"
                ref={photoAlbumRef}
                className="min-h-svh-minus-header pt-8 pb-8 scroll-mt-28 bg-transparent relative z-10"
              >
                {/* Unique slug-safe anchors pre-rendered for every photo category */}
                {photoCategories.map((cat) => (
                  <span
                    key={`anchor-${cat.id}`}
                    id={`album-${toSlug(cat.id)}`}
                    aria-hidden="true"
                    className="block h-0 w-0 overflow-hidden pointer-events-none"
                  />
                ))}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
                  <div>
                    <span
                      style={{ color: '#D4AF37' }}
                      className="text-xs font-['Poppins'] uppercase tracking-[0.25em] font-semibold"
                    >
                      Photo Album
                    </span>
                    <h3
                      style={{ color: '#F5E6BE' }}
                      className="font-['Playfair_Display'] text-2xl sm:text-3xl font-bold mt-1"
                    >
                      {isAllPhotos ? 'All Photos' : activePhotoCategory ? activePhotoCategory.name : 'Album'}
                    </h3>
                    <p
                      style={{ color: '#FFFFF0', opacity: 0.72 }}
                      className="text-sm font-['Poppins'] mt-0.5"
                    >
                      {getPhotoCountLabel(filteredPhotos.length)}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
                    {!isAllPhotos && (
                      <button
                        type="button"
                        onClick={() => {
                          selectedPhotoCategoryRef.current = 'all'
                          setSelectedPhotoCategoryId('all')
                          setVisiblePhotoCount(BATCH_SIZE)
                        }}
                        style={{
                          borderColor: 'rgba(212, 175, 55, 0.35)',
                          color: '#F5E6BE',
                          backgroundColor: '#242424',
                        }}
                        className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2.5 rounded-full border text-sm font-['Poppins'] font-medium hover:border-[#D4AF37] transition-colors cursor-pointer"
                      >
                        <span>Show all</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={scrollBackToPhotoShelf}
                      style={{
                        borderColor: 'rgba(212, 175, 55, 0.35)',
                        color: '#F5E6BE',
                        backgroundColor: '#242424',
                      }}
                      className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 rounded-full border text-sm font-['Poppins'] font-medium hover:border-[#D4AF37] transition-colors cursor-pointer"
                    >
                      <ArrowUp size={16} />
                      <span>Back to shelf</span>
                    </button>
                  </div>
                </div>

                {/* Category Chips synced with selectedPhotoCategoryId ("All" first) */}
                <div className="flex flex-wrap gap-2 sm:gap-3 mb-10">
                  <button
                    type="button"
                    onClick={() => {
                      selectedPhotoCategoryRef.current = 'all'
                      setSelectedPhotoCategoryId('all')
                      setVisiblePhotoCount(BATCH_SIZE)
                    }}
                    style={
                      isAllPhotos
                        ? {
                          background: 'linear-gradient(135deg, #F5E6BE, #D4AF37, #CD7F32)',
                          color: '#101010',
                          boxShadow: '0 6px 18px rgba(212, 175, 55, 0.3)',
                        }
                        : {
                          backgroundColor: '#242424',
                          color: '#F5E6BE',
                          borderColor: 'rgba(212, 175, 55, 0.25)',
                        }
                    }
                    className={`min-h-[44px] px-4 py-2 rounded-full text-xs sm:text-sm font-['Poppins'] font-medium transition-colors cursor-pointer ${isAllPhotos ? 'font-semibold' : 'border hover:border-[#D4AF37]'
                      }`}
                  >
                    All
                  </button>
                  {photoCategories.map((cat, idx) => {
                    const isSelected = !isAllPhotos && selectedPhotoCatIdx === idx
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => handleSelectPhotoCategory(idx, cat.id)}
                        style={
                          isSelected
                            ? {
                              background: 'linear-gradient(135deg, #F5E6BE, #D4AF37, #CD7F32)',
                              color: '#101010',
                              boxShadow: '0 6px 18px rgba(212, 175, 55, 0.3)',
                            }
                            : {
                              backgroundColor: '#242424',
                              color: '#F5E6BE',
                              borderColor: 'rgba(212, 175, 55, 0.25)',
                            }
                        }
                        className={`min-h-[44px] px-4 py-2 rounded-full text-xs sm:text-sm font-['Poppins'] font-medium transition-colors cursor-pointer ${isSelected ? 'font-semibold' : 'border hover:border-[#D4AF37]'
                          }`}
                      >
                        {cat.name}
                      </button>
                    )
                  })}
                </div>

                {/* Masonry Grid or Empty State */}
                {paginatedPhotos.length === 0 ? (
                  <div
                    style={{ backgroundColor: '#242424', borderColor: 'rgba(212, 175, 55, 0.25)' }}
                    className="rounded-2xl border p-12 text-center space-y-3"
                  >
                    <Camera size={36} style={{ color: '#D4AF37' }} className="mx-auto opacity-80" />
                    <h4
                      style={{ color: '#F5E6BE' }}
                      className="font-['Playfair_Display'] text-xl font-bold"
                    >
                      No photos yet
                    </h4>
                    <p
                      style={{ color: '#FFFFF0', opacity: 0.72 }}
                      className="text-sm font-['Poppins'] max-w-md mx-auto"
                    >
                      New memories are added regularly. Please check back soon or choose another book from the shelf.
                    </p>
                  </div>
                ) : (
                  <div className="masonry">
                    {paginatedPhotos.map((photo) => (
                      <div key={photo.id} className="masonry-item">
                        <div
                          role="button"
                          tabIndex={0}
                          onClick={() => {
                            setLightboxPhoto(photo)
                            setLightboxZoomed(false)
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault()
                              setLightboxPhoto(photo)
                              setLightboxZoomed(false)
                            }
                          }}
                          style={{
                            backgroundColor: '#242424',
                            borderColor: 'rgba(212, 175, 55, 0.22)',
                          }}
                          className="photo-card-glow group relative rounded-2xl overflow-hidden cursor-pointer border hover:border-[#D4AF37] shadow-lg transition-colors"
                        >
                          <img
                            src={toWebPThumb(photo.url, 400)}
                            alt={photo.alt}
                            width={400}
                            height={500}
                            className="w-full aspect-[4/5] object-cover"
                            loading="lazy"
                          />
                          {isAllPhotos && photo.category && (
                            <span
                              style={{
                                borderColor: '#D4AF37',
                                color: '#F5E6BE',
                                backgroundColor: 'rgba(16, 16, 16, 0.82)',
                              }}
                              className="absolute top-2.5 left-2.5 z-10 px-2.5 py-0.5 rounded-full border text-[10px] font-['Poppins'] font-semibold uppercase tracking-wider backdrop-blur-sm pointer-events-none"
                            >
                              {photo.category}
                            </span>
                          )}
                          <div
                            style={{
                              background:
                                'linear-gradient(to top, rgba(16,16,16,0.92), rgba(16,16,16,0.35), transparent)',
                            }}
                            className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-200 flex flex-col justify-end p-4"
                          >
                            <span
                              style={{ color: '#D4AF37' }}
                              className="text-xs font-semibold uppercase tracking-wider mb-1"
                            >
                              {photo.category}
                            </span>
                            <p
                              style={{ color: '#FFFFF0' }}
                              className="text-sm font-medium flex items-center justify-between gap-2"
                            >
                              <span className="truncate">{photo.alt}</span>
                              <Eye size={18} style={{ color: '#D4AF37' }} className="shrink-0" />
                            </p>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {remainingPhotos > 0 && (
                  <div className="flex items-center justify-center mt-10 font-['Poppins']">
                    <button
                      type="button"
                      onClick={() => setVisiblePhotoCount((c) => c + BATCH_SIZE)}
                      style={{
                        backgroundColor: '#242424',
                        color: '#F5E6BE',
                        borderColor: 'rgba(212, 175, 55, 0.35)',
                      }}
                      className="min-h-[44px] px-6 py-2.5 rounded-full border text-sm font-semibold cursor-pointer hover:border-[#D4AF37] transition-colors"
                    >
                      Load more ({remainingPhotos} remaining)
                    </button>
                  </div>
                )}
              </section>
            </motion.div>
          ) : (
            <motion.div
              key="video-department"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.22 }}
              className="bg-transparent space-y-12"
            >
              {/* Reusable 3D Video Bookshelf */}
              <div className="-mx-4 sm:-mx-6 lg:-mx-8">
                <Bookshelf3D
                  id="video-bookshelf"
                  title="VIDEO COLLECTIONS"
                  subtitle="Scroll or tap a book to explore films & reels"
                  items={bookshelfItems}
                  activeIndex={safeVideoCatIdx}
                  onActiveChange={setActiveVideoCatIdx}
                  onBookHover={handleVideoBookHover}
                  onOpenAction={handleVideoOpenAction}
                  showPlayIcon={true}
                  showFormatBadge={true}
                  ctaLabel="Watch Videos"
                  desktopHeight={480}
                />
              </div>

              {/* Video Grid Section below the bookshelf */}
              <section
                id="video-grid-section"
                ref={videoGridRef}
                className="min-h-svh-minus-header pt-8 pb-8 scroll-mt-28 bg-transparent relative z-10"
              >
                {/* Unique slug-safe anchors pre-rendered for every video category */}
                {videoCategories.map((cat) => (
                  <span
                    key={`vanchor-${cat.id}`}
                    id={`videos-${toSlug(cat.id)}`}
                    aria-hidden="true"
                    className="block h-0 w-0 overflow-hidden pointer-events-none"
                  />
                ))}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
                  <div>
                    <span
                      style={{ color: '#D4AF37' }}
                      className="text-xs font-['Poppins'] uppercase tracking-[0.25em] font-semibold"
                    >
                      Now Browsing
                    </span>
                    <h3
                      style={{ color: '#F5E6BE' }}
                      className="font-['Playfair_Display'] text-2xl sm:text-3xl font-bold mt-1"
                    >
                      {isAllVideos ? 'All Videos' : activeCategory ? activeCategory.name : 'Videos'}
                    </h3>
                    <p
                      style={{ color: '#FFFFF0', opacity: 0.72 }}
                      className="text-sm font-['Poppins'] mt-0.5"
                    >
                      {getVideoCountLabel(filteredVideos.length)}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
                    {!isAllVideos && (
                      <button
                        type="button"
                        onClick={() => {
                          selectedVideoCategoryRef.current = 'all'
                          setSelectedVideoCategoryId('all')
                          setVisibleVideoCount(BATCH_SIZE)
                        }}
                        style={{
                          borderColor: 'rgba(212, 175, 55, 0.35)',
                          color: '#F5E6BE',
                          backgroundColor: '#242424',
                        }}
                        className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2.5 rounded-full border text-sm font-['Poppins'] font-medium hover:border-[#D4AF37] transition-colors cursor-pointer"
                      >
                        <span>Show all</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={scrollBackToShelf}
                      style={{
                        borderColor: 'rgba(212, 175, 55, 0.35)',
                        color: '#F5E6BE',
                        backgroundColor: '#242424',
                      }}
                      className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 rounded-full border text-sm font-['Poppins'] font-medium hover:border-[#D4AF37] transition-colors cursor-pointer"
                    >
                      <ArrowUp size={16} />
                      <span>Back to shelf</span>
                    </button>
                  </div>
                </div>

                {/* Category Chips synced with selectedVideoCategoryId ("All" first) */}
                <div className="flex flex-wrap gap-2 sm:gap-3 mb-10">
                  <button
                    type="button"
                    onClick={() => {
                      selectedVideoCategoryRef.current = 'all'
                      setSelectedVideoCategoryId('all')
                      setVisibleVideoCount(BATCH_SIZE)
                    }}
                    style={
                      isAllVideos
                        ? {
                          background: 'linear-gradient(135deg, #F5E6BE, #D4AF37, #CD7F32)',
                          color: '#101010',
                          boxShadow: '0 6px 18px rgba(212, 175, 55, 0.3)',
                        }
                        : {
                          backgroundColor: '#242424',
                          color: '#F5E6BE',
                          borderColor: 'rgba(212, 175, 55, 0.25)',
                        }
                    }
                    className={`min-h-[44px] px-4 py-2 rounded-full text-xs sm:text-sm font-['Poppins'] font-medium transition-colors cursor-pointer ${isAllVideos ? 'font-semibold' : 'border hover:border-[#D4AF37]'
                      }`}
                  >
                    All
                  </button>
                  {videoCategories.map((cat, idx) => {
                    const isSelected = !isAllVideos && selectedVideoCatIdx === idx
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => handleSelectVideoCategory(idx, cat.id)}
                        style={
                          isSelected
                            ? {
                              background: 'linear-gradient(135deg, #F5E6BE, #D4AF37, #CD7F32)',
                              color: '#101010',
                              boxShadow: '0 6px 18px rgba(212, 175, 55, 0.3)',
                            }
                            : {
                              backgroundColor: '#242424',
                              color: '#F5E6BE',
                              borderColor: 'rgba(212, 175, 55, 0.25)',
                            }
                        }
                        className={`min-h-[44px] px-4 py-2 rounded-full text-xs sm:text-sm font-['Poppins'] font-medium transition-colors cursor-pointer ${isSelected ? 'font-semibold' : 'border hover:border-[#D4AF37]'
                          }`}
                      >
                        {cat.name}
                      </button>
                    )
                  })}
                </div>

                {/* Videos Grid (Grouped in All view; single shape when filtered) or Empty State */}
                {paginatedVideos.length === 0 ? (
                  <div
                    style={{ backgroundColor: '#242424', borderColor: 'rgba(212, 175, 55, 0.25)' }}
                    className="rounded-2xl border p-12 text-center space-y-3"
                  >
                    <Film size={36} style={{ color: '#D4AF37' }} className="mx-auto opacity-80" />
                    <h4
                      style={{ color: '#F5E6BE' }}
                      className="font-['Playfair_Display'] text-xl font-bold"
                    >
                      No videos yet
                    </h4>
                    <p
                      style={{ color: '#FFFFF0', opacity: 0.72 }}
                      className="text-sm font-['Poppins'] max-w-md mx-auto"
                    >
                      New productions are added regularly. Check back soon or explore another book on the shelf.
                    </p>
                  </div>
                ) : isAllVideos ? (
                  <div className="space-y-12">
                    {demoVideos.length > 0 && (
                      <div>
                        <div className="flex items-baseline justify-between mb-5">
                          <h4
                            style={{ color: '#F5E6BE' }}
                            className="font-['Playfair_Display'] text-xl sm:text-2xl font-bold"
                          >
                            Demo Videos
                          </h4>
                          <span style={{ color: '#D4AF37' }} className="text-xs sm:text-sm font-['Poppins'] font-medium">
                            {getVideoCountLabel(totalDemoCount)}
                          </span>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8">
                          {demoVideos.map((vid) => {
                            const thumbUrl = toWebPThumb(vid.thumb, 640)
                            return (
                              <div
                                key={vid.id}
                                role="button"
                                tabIndex={0}
                                onClick={() => setActiveVideo({ ...vid, isReel: false })}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter' || e.key === ' ') {
                                    e.preventDefault()
                                    setActiveVideo({ ...vid, isReel: false })
                                  }
                                }}
                                style={{
                                  backgroundColor: '#242424',
                                  borderColor: 'rgba(212, 175, 55, 0.25)',
                                }}
                                className="group relative w-full aspect-video rounded-2xl overflow-hidden cursor-pointer border hover:border-[#D4AF37] transition-colors shadow-xl"
                              >
                                {thumbUrl ? (
                                  <img
                                    src={thumbUrl}
                                    alt={vid.title}
                                    loading="lazy"
                                    width={640}
                                    height={360}
                                    className="w-full h-full object-cover"
                                  />
                                ) : (
                                  <div className="w-full h-full bg-gradient-to-br from-[#242424] to-[#101010]" />
                                )}

                                <div className="absolute inset-0 bg-gradient-to-t from-[#101010]/92 via-[#101010]/25 to-transparent flex flex-col justify-between p-4 sm:p-5">
                                  <div className="flex justify-between items-center gap-2 flex-wrap">
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                      <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#101010]/80 border border-[#D4AF37]/45 text-[#F5E6BE] flex items-center gap-1.5 backdrop-blur-md">
                                        <Film size={12} />
                                        <span>16:9 Demo</span>
                                      </span>
                                      {vid.category && (
                                        <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#101010]/80 border border-[#D4AF37]/45 text-[#F5E6BE] backdrop-blur-md">
                                          {vid.category}
                                        </span>
                                      )}
                                    </div>
                                    {vid.duration && (
                                      <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-[#101010]/80 border border-white/15 text-[#FFFFF0] flex items-center gap-1 tabular-nums">
                                        <Clock size={11} />
                                        <span>{vid.duration}</span>
                                      </span>
                                    )}
                                  </div>

                                  <div className="flex items-center justify-center my-auto">
                                    <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-gradient-to-tr from-[#D4AF37] via-[#F5E6BE] to-[#CD7F32] text-[#101010] flex items-center justify-center shadow-[0_0_24px_rgba(212,175,55,0.45)] group-hover:scale-105 transition-transform">
                                      <Play size={24} className="fill-[#101010] ml-0.5" />
                                    </div>
                                  </div>

                                  <div>
                                    <h4 className="font-['Playfair_Display'] text-lg font-bold text-[#F5E6BE] truncate">
                                      {vid.title}
                                    </h4>
                                    <p className="text-xs text-[#FFFFF0]/70 font-['Poppins']">
                                      Click to watch
                                    </p>
                                  </div>
                                </div>
                              </div>
                            )
                          })}
                        </div>
                      </div>
                    )}

                    {reelVideos.length > 0 && (
                      <div>
                        <div className="flex items-baseline justify-between mb-5">
                          <h4
                            style={{ color: '#F5E6BE' }}
                            className="font-['Playfair_Display'] text-xl sm:text-2xl font-bold"
                          >
                            Reels
                          </h4>
                          <span style={{ color: '#D4AF37' }} className="text-xs sm:text-sm font-['Poppins'] font-medium">
                            {getVideoCountLabel(totalReelCount)}
                          </span>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8">
                          {reelVideos.map((vid) => {
                            const thumbUrl = toWebPThumb(vid.thumb, 640)
                            return (
                              <div
                                key={vid.id}
                                role="button"
                                tabIndex={0}
                                onClick={() => setActiveVideo({ ...vid, isReel: true })}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter' || e.key === ' ') {
                                    e.preventDefault()
                                    setActiveVideo({ ...vid, isReel: true })
                                  }
                                }}
                                style={{
                                  backgroundColor: '#242424',
                                  borderColor: 'rgba(212, 175, 55, 0.25)',
                                }}
                                className="group relative w-full aspect-[9/16] max-w-sm mx-auto rounded-2xl overflow-hidden cursor-pointer border hover:border-[#D4AF37] transition-colors shadow-xl"
                              >
                                {thumbUrl ? (
                                  <img
                                    src={thumbUrl}
                                    alt={vid.title}
                                    loading="lazy"
                                    width={360}
                                    height={640}
                                    className="w-full h-full object-cover"
                                  />
                                ) : (
                                  <div className="w-full h-full bg-gradient-to-br from-[#242424] to-[#101010]" />
                                )}

                                <div className="absolute inset-0 bg-gradient-to-t from-[#101010]/92 via-[#101010]/25 to-transparent flex flex-col justify-between p-4 sm:p-5">
                                  <div className="flex justify-between items-center gap-2 flex-wrap">
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                      <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#101010]/80 border border-[#D4AF37]/45 text-[#F5E6BE] flex items-center gap-1.5 backdrop-blur-md">
                                        <Film size={12} />
                                        <span>9:16 Reel</span>
                                      </span>
                                      {vid.category && (
                                        <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#101010]/80 border border-[#D4AF37]/45 text-[#F5E6BE] backdrop-blur-md">
                                          {vid.category}
                                        </span>
                                      )}
                                    </div>
                                    {vid.duration && (
                                      <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-[#101010]/80 border border-white/15 text-[#FFFFF0] flex items-center gap-1 tabular-nums">
                                        <Clock size={11} />
                                        <span>{vid.duration}</span>
                                      </span>
                                    )}
                                  </div>

                                  <div className="flex items-center justify-center my-auto">
                                    <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-gradient-to-tr from-[#D4AF37] via-[#F5E6BE] to-[#CD7F32] text-[#101010] flex items-center justify-center shadow-[0_0_24px_rgba(212,175,55,0.45)] group-hover:scale-105 transition-transform">
                                      <Play size={24} className="fill-[#101010] ml-0.5" />
                                    </div>
                                  </div>

                                  <div>
                                    <h4 className="font-['Playfair_Display'] text-lg font-bold text-[#F5E6BE] truncate">
                                      {vid.title}
                                    </h4>
                                    <p className="text-xs text-[#FFFFF0]/70 font-['Poppins']">
                                      Click to watch
                                    </p>
                                  </div>
                                </div>
                              </div>
                            )
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8">
                    {paginatedVideos.map((vid) => {
                      const isReel = isVideoReel(vid)
                      const thumbUrl = toWebPThumb(vid.thumb, 640)
                      return (
                        <div
                          key={vid.id}
                          role="button"
                          tabIndex={0}
                          onClick={() => setActiveVideo({ ...vid, isReel })}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault()
                              setActiveVideo({ ...vid, isReel })
                            }
                          }}
                          style={{
                            backgroundColor: '#242424',
                            borderColor: 'rgba(212, 175, 55, 0.25)',
                          }}
                          className={`group relative w-full rounded-2xl overflow-hidden cursor-pointer border hover:border-[#D4AF37] transition-colors shadow-xl ${isReel ? 'aspect-[9/16] max-w-sm mx-auto' : 'aspect-video'
                            }`}
                        >
                          {thumbUrl ? (
                            <img
                              src={thumbUrl}
                              alt={vid.title}
                              loading="lazy"
                              width={isReel ? 360 : 640}
                              height={isReel ? 640 : 360}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <div className="w-full h-full bg-gradient-to-br from-[#242424] to-[#101010]" />
                          )}

                          <div className="absolute inset-0 bg-gradient-to-t from-[#101010]/92 via-[#101010]/25 to-transparent flex flex-col justify-between p-4 sm:p-5">
                            <div className="flex justify-between items-center gap-2">
                              <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#101010]/80 border border-[#D4AF37]/45 text-[#F5E6BE] flex items-center gap-1.5 backdrop-blur-md">
                                <Film size={12} />
                                <span>{isReel ? '9:16 Reel' : '16:9 Demo'}</span>
                              </span>
                              {vid.duration && (
                                <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-[#101010]/80 border border-white/15 text-[#FFFFF0] flex items-center gap-1 tabular-nums">
                                  <Clock size={11} />
                                  <span>{vid.duration}</span>
                                </span>
                              )}
                            </div>

                            <div className="flex items-center justify-center my-auto">
                              <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-gradient-to-tr from-[#D4AF37] via-[#F5E6BE] to-[#CD7F32] text-[#101010] flex items-center justify-center shadow-[0_0_24px_rgba(212,175,55,0.45)] group-hover:scale-105 transition-transform">
                                <Play size={24} className="fill-[#101010] ml-0.5" />
                              </div>
                            </div>

                            <div>
                              <h4 className="font-['Playfair_Display'] text-lg font-bold text-[#F5E6BE] truncate">
                                {vid.title}
                              </h4>
                              <p className="text-xs text-[#FFFFF0]/70 font-['Poppins']">
                                Click to watch
                              </p>
                            </div>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}

                {remainingVideos > 0 && (
                  <div className="flex items-center justify-center mt-10 font-['Poppins']">
                    <button
                      type="button"
                      onClick={() => setVisibleVideoCount((c) => c + BATCH_SIZE)}
                      style={{
                        backgroundColor: '#242424',
                        color: '#F5E6BE',
                        borderColor: 'rgba(212, 175, 55, 0.35)',
                      }}
                      className="min-h-[44px] px-6 py-2.5 rounded-full border text-sm font-semibold cursor-pointer hover:border-[#D4AF37] transition-colors"
                    >
                      Load more ({remainingVideos} remaining)
                    </button>
                  </div>
                )}
              </section>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* ────────────────── PHOTO LIGHTBOX MODAL (portal at z-150) ────────────────── */}
      {typeof document !== 'undefined' && createPortal(
        <AnimatePresence>
          {lightboxPhoto && (
            <motion.div
              ref={photoDialogRef}
              role="dialog"
              aria-modal="true"
              aria-label={lightboxPhoto.alt || 'Photo lightbox'}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1, transition: { duration: 0.16 } }}
              exit={{ opacity: 0, transition: { duration: 0.12 } }}
              style={{ backgroundColor: 'rgba(16, 16, 16, 0.95)' }}
              className="lightbox-overlay p-4 backdrop-blur-sm md:backdrop-blur-md touch-pan-y-pinch"
              onClick={() => {
                setLightboxPhoto(null)
                setLightboxZoomed(false)
              }}
              onTouchStart={(e) => {
                if (lightboxZoomed || e.target?.closest?.('button, a')) {
                  lightboxTouchStateRef.current = null
                  return
                }
                const t = e.touches[0]
                if (t) lightboxTouchStateRef.current = { x: t.clientX, y: t.clientY, intent: null }
              }}
              onTouchMove={(e) => {
                const st = lightboxTouchStateRef.current
                if (!st || st.intent) return
                const t = e.touches[0]
                if (t) st.intent = classifySwipeIntent(t.clientX - st.x, t.clientY - st.y)
              }}
              onTouchEnd={(e) => {
                const st = lightboxTouchStateRef.current
                lightboxTouchStateRef.current = null
                if (!st) return
                const t = e.changedTouches[0]
                if (!t) return
                const dx = t.clientX - st.x
                const dy = t.clientY - st.y
                const finalIntent = st.intent ?? classifySwipeIntent(dx, dy)
                if (finalIntent === 'horizontal' && classifySwipeIntent(dx, dy) === 'horizontal' && Math.abs(dx) > 45) {
                  if (dx < 0) goNextPhoto()
                  else goPrevPhoto()
                }
              }}
              onTouchCancel={() => {
                lightboxTouchStateRef.current = null
              }}
            >
              {/* Top-right controls: Zoom & Close */}
              <div
                className="absolute top-5 right-5 flex items-center gap-2 z-20"
                onClick={(e) => e.stopPropagation()}
              >
                <button
                  type="button"
                  onClick={() => setLightboxZoomed((z) => !z)}
                  style={{
                    backgroundColor: '#242424',
                    borderColor: 'rgba(212, 175, 55, 0.35)',
                    color: '#D4AF37',
                  }}
                  className="min-w-[44px] min-h-[44px] flex items-center justify-center p-2.5 rounded-full border hover:border-[#D4AF37] transition-colors cursor-pointer"
                  aria-label={lightboxZoomed ? 'Zoom out' : 'Zoom in'}
                >
                  {lightboxZoomed ? <ZoomOut size={22} /> : <ZoomIn size={22} />}
                </button>
                <button
                  ref={photoCloseBtnRef}
                  type="button"
                  onClick={() => {
                    setLightboxPhoto(null)
                    setLightboxZoomed(false)
                  }}
                  style={{
                    backgroundColor: '#242424',
                    borderColor: 'rgba(212, 175, 55, 0.35)',
                    color: '#D4AF37',
                  }}
                  className="min-w-[44px] min-h-[44px] flex items-center justify-center p-2.5 rounded-full border hover:border-[#D4AF37] transition-colors cursor-pointer"
                  aria-label="Close lightbox"
                >
                  <X size={22} />
                </button>
              </div>

              {/* Prev / Next Navigation */}
              {filteredPhotos.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      goPrevPhoto()
                    }}
                    aria-label="Previous photo"
                    style={{
                      backgroundColor: '#242424',
                      borderColor: 'rgba(212, 175, 55, 0.35)',
                      color: '#D4AF37',
                    }}
                    className="absolute left-3 sm:left-6 top-1/2 -translate-y-1/2 z-20 w-11 h-11 rounded-full border hover:border-[#D4AF37] flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <ChevronLeft size={22} />
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      goNextPhoto()
                    }}
                    aria-label="Next photo"
                    style={{
                      backgroundColor: '#242424',
                      borderColor: 'rgba(212, 175, 55, 0.35)',
                      color: '#D4AF37',
                    }}
                    className="absolute right-3 sm:right-6 top-1/2 -translate-y-1/2 z-20 w-11 h-11 rounded-full border hover:border-[#D4AF37] flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <ChevronRight size={22} />
                  </button>
                </>
              )}

              <div
                style={{ backgroundColor: '#242424', borderColor: 'rgba(212, 175, 55, 0.3)' }}
                className="max-w-5xl w-full max-h-[88vh] flex flex-col relative rounded-2xl overflow-hidden border shadow-2xl"
                onClick={(e) => e.stopPropagation()}
              >
                <div
                  style={{ backgroundColor: '#101010' }}
                  className={`w-full flex-1 min-h-0 ${lightboxZoomed ? 'overflow-auto block' : 'overflow-hidden flex items-center justify-center'
                    }`}
                >
                  <img
                    src={toWebPThumb(lightboxPhoto.url, 1600)}
                    alt={lightboxPhoto.alt}
                    onClick={() => setLightboxZoomed((z) => !z)}
                    style={
                      lightboxZoomed
                        ? { width: '185%', maxWidth: 'none', maxHeight: 'none', display: 'block', margin: '0 auto' }
                        : { transition: 'width 0.2s ease' }
                    }
                    className={
                      lightboxZoomed
                        ? 'h-auto cursor-zoom-out'
                        : 'w-auto max-w-full max-h-[72vh] object-contain cursor-zoom-in'
                    }
                  />
                </div>
                <div
                  style={{ backgroundColor: '#242424', borderColor: 'rgba(212, 175, 55, 0.25)' }}
                  className="p-4 flex flex-wrap gap-4 justify-between items-center text-sm border-t"
                >
                  <div>
                    <span style={{ color: '#D4AF37' }} className="text-xs font-semibold uppercase">
                      {lightboxPhoto.category}
                    </span>
                    <p style={{ color: '#FFFFF0' }} className="font-medium">
                      {lightboxPhoto.alt}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    {filteredPhotos.length > 1 && activePhotoIdx >= 0 && (
                      <span style={{ color: '#F5E6BE' }} className="text-xs font-semibold tabular-nums">
                        {activePhotoIdx + 1} / {filteredPhotos.length}
                      </span>
                    )}
                    <a
                      href={buildWhatsAppUrl(
                        settings.whatsapp,
                        `Hi OM Digital, I loved this photo from your portfolio: ${lightboxPhoto.alt}`
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{
                        background: 'linear-gradient(135deg, #F5E6BE, #D4AF37, #CD7F32)',
                        color: '#101010',
                      }}
                      className="inline-flex items-center min-h-[44px] px-4 py-2 rounded-full font-semibold text-sm hover:brightness-110 transition-all"
                    >
                      Enquire Shoot
                    </a>
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>,
        document.body
      )}

      {/* ────────────────── VIDEO PLAYER POPUP MODAL (portal at z-150) ────────────────── */}
      {typeof document !== 'undefined' && createPortal(
        <AnimatePresence>
          {activeVideo && (() => {
            const ytId = extractYouTubeId(activeVideo.youtubeId) || extractYouTubeId(activeVideo.videoUrl)
            return (
              <motion.div
                ref={videoDialogRef}
                role="dialog"
                aria-modal="true"
                aria-label={activeVideo.title || 'Video player'}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1, transition: { duration: 0.16 } }}
                exit={{ opacity: 0, transition: { duration: 0.12 } }}
                style={{ backgroundColor: 'rgba(16, 16, 16, 0.95)' }}
                className="lightbox-overlay p-4 backdrop-blur-md"
                onClick={() => setActiveVideo(null)}
              >
                {/* Close button */}
                <button
                  ref={videoCloseBtnRef}
                  type="button"
                  onClick={() => setActiveVideo(null)}
                  style={{
                    backgroundColor: '#242424',
                    borderColor: 'rgba(212, 175, 55, 0.35)',
                    color: '#D4AF37',
                  }}
                  className="absolute top-5 right-5 min-w-[44px] min-h-[44px] flex items-center justify-center p-2.5 rounded-full border hover:border-[#D4AF37] transition-colors z-20 cursor-pointer"
                  aria-label="Close video player"
                >
                  <X size={22} />
                </button>

                {/* Prev / Next Video */}
                {filteredVideos.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        goPrevVideo()
                      }}
                      aria-label="Previous video"
                      style={{
                        backgroundColor: '#242424',
                        borderColor: 'rgba(212, 175, 55, 0.35)',
                        color: '#D4AF37',
                      }}
                      className="absolute left-3 sm:left-6 top-1/2 -translate-y-1/2 z-20 w-11 h-11 rounded-full border hover:border-[#D4AF37] flex items-center justify-center transition-colors cursor-pointer"
                    >
                      <ChevronLeft size={22} />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        goNextVideo()
                      }}
                      aria-label="Next video"
                      style={{
                        backgroundColor: '#242424',
                        borderColor: 'rgba(212, 175, 55, 0.35)',
                        color: '#D4AF37',
                      }}
                      className="absolute right-3 sm:right-6 top-1/2 -translate-y-1/2 z-20 w-11 h-11 rounded-full border hover:border-[#D4AF37] flex items-center justify-center transition-colors cursor-pointer"
                    >
                      <ChevronRight size={22} />
                    </button>
                  </>
                )}

                <div
                  className="flex flex-col items-center gap-3 w-full max-w-4xl"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div
                    className={`relative bg-[#101010] rounded-2xl overflow-hidden border border-[#D4AF37]/50 shadow-2xl ${activeVideo.isReel
                      ? 'h-[80vh] max-h-[80vh] w-auto max-w-[min(380px,90vw)] aspect-[9/16]'
                      : 'w-full max-w-4xl max-h-[78vh] aspect-video'
                      }`}
                  >
                    {ytId ? (
                      <iframe
                        key={ytId}
                        title={activeVideo.title}
                        src={`https://www.youtube-nocookie.com/embed/${ytId}?rel=0&autoplay=1`}
                        className="w-full h-full border-0"
                        referrerPolicy="strict-origin-when-cross-origin"
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                        allowFullScreen
                      />
                    ) : activeVideo.videoUrl ? (
                      <video
                        key={activeVideo.videoUrl}
                        src={activeVideo.videoUrl}
                        poster={toWebPThumb(activeVideo.thumb, 720)}
                        controls
                        autoPlay
                        playsInline
                        preload="metadata"
                        className="w-full h-full object-contain bg-[#101010]"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-[#FFFFF0]/70 text-sm font-['Poppins'] p-6 text-center">
                        No public video source available for this item.
                      </div>
                    )}
                  </div>

                  <div className="text-center px-4">
                    <h4 className="font-['Playfair_Display'] text-lg sm:text-xl font-bold text-[#F5E6BE]">
                      {activeVideo.title}
                    </h4>
                    {activeVideo.duration && (
                      <p className="text-xs text-[#FFFFF0]/70 font-['Poppins'] mt-0.5">
                        Duration: {activeVideo.duration}
                      </p>
                    )}
                  </div>
                </div>
              </motion.div>
            )
          })()}
        </AnimatePresence>,
        document.body
      )}

      {/* Gold safety toast if an album target is missing */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          style={{
            background: 'linear-gradient(135deg, #F5E6BE, #D4AF37, #CD7F32)',
            color: '#101010',
            boxShadow: '0 10px 30px rgba(212, 175, 55, 0.35)',
          }}
          className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[190] px-5 py-2.5 rounded-full font-['Poppins'] text-sm font-semibold pointer-events-none"
        >
          {toastMessage}
        </div>
      )}

      <Footer />
    </div>
  )
}
