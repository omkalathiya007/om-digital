// src/pages/Gallery.jsx — Dual department gallery with Staggered Scroll Animations
import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react'
import { useSearchParams } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Camera, Video, Play, X, Eye, Film, ArrowUp, ChevronLeft, ChevronRight, Clock
  Camera, Video, Play, X, Eye, Film, ArrowUp, ChevronLeft, ChevronRight, Clock, ZoomIn, ZoomOut
} from 'lucide-react'
import SectionHeading from '../components/SectionHeading'
import TiltCard from '../components/TiltCard'
import Bookshelf3D from '../components/Bookshelf3D'
import Footer from '../components/Footer'
import { PHOTOS } from '../data/sampleData'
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

const PHOTO_CATEGORIES = ['All', 'Wedding', 'Song Shoot', 'Engagement', 'Couple', 'Baby Shower']
const VIDEOS_PAGE_SIZE = 60
const PHOTOS_PAGE_SIZE = 200

export default function Gallery() {
  const [searchParams] = useSearchParams()
  const initialCat = searchParams.get('category')
  const matchedCat = PHOTO_CATEGORIES.find(
    (c) => c.toLowerCase() === (initialCat || '').toLowerCase()
  )
  const [department, setDepartment] = useState('photo')
  const [photoCat, setPhotoCat] = useState(matchedCat || 'All')

  // Dynamic photo categories & photos (synced with Admin Dashboard via photoStore)
  const [photoCategories, setPhotoCategories] = useState(getPhotoCategories)
  const [allPhotos, setAllPhotos] = useState(getStoredPhotos)
  const [activePhotoCatIdx, setActivePhotoCatIdx] = useState(() => {
    if (!initialCat) return 0
    const cats = getPhotoCategories()
    const found = cats.findIndex((c) => c.name.toLowerCase() === initialCat.toLowerCase())
    return found >= 0 ? found : 0
  })
  const [photoPage, setPhotoPage] = useState(1)
  const [lightboxZoomed, setLightboxZoomed] = useState(false)
  const lightboxTouchStartXRef = useRef(null)
  const photoAlbumRef = useRef(null)

  // Dynamic video categories & videos (synced with Admin Dashboard via videoStore)
  const [videoCategories, setVideoCategories] = useState(getVideoCategories)
  const [allVideos, setAllVideos] = useState(getStoredVideos)
  const [activeVideoCatIdx, setActiveVideoCatIdx] = useState(0)
  const [videoPage, setVideoPage] = useState(1)

  const [lightboxPhoto, setLightboxPhoto] = useState(null)
  const [activeVideo, setActiveVideo] = useState(null)
  const videoGridRef = useRef(null)

  useEffect(() => {
    return subscribePhotoStore(() => {
      setPhotoCategories(getPhotoCategories())
      setAllPhotos(getStoredPhotos())
    })
  }, [])

  useEffect(() => {
    return subscribeVideoStore(() => {
      setVideoCategories(getVideoCategories())
      setAllVideos(getStoredVideos())
    })
  }, [])

  // Keep activePhotoCatIdx valid when categories are removed in Admin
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

  const activePhotoCategory = photoCategories[safePhotoCatIdx] || null

  const filteredPhotos = useMemo(() => {
    if (!activePhotoCategory) return []
    return allPhotos.filter((p) => photoBelongsToCategory(p, activePhotoCategory))
  }, [allPhotos, activePhotoCategory])

  const totalPhotoPages = Math.max(1, Math.ceil(filteredPhotos.length / PHOTOS_PAGE_SIZE))
  const safePhotoPage = Math.min(photoPage, totalPhotoPages)
  const paginatedPhotos = useMemo(() => {
    const start = (safePhotoPage - 1) * PHOTOS_PAGE_SIZE
    return filteredPhotos.slice(start, start + PHOTOS_PAGE_SIZE)
  }, [filteredPhotos, safePhotoPage])

  const handleSelectPhotoCategory = useCallback((idx) => {
    setActivePhotoCatIdx(idx)
    setPhotoPage(1)
  }, [])

  const scrollToPhotoAlbum = useCallback(() => {
    if (photoAlbumRef.current) {
      photoAlbumRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }, [])

  const scrollBackToPhotoShelf = useCallback(() => {
    const shelf = document.getElementById('photo-bookshelf')
    if (shelf) {
      shelf.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }, [])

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
        setLightboxPhoto(null)
        setLightboxZoomed(false)
      } else if (e.key === 'ArrowLeft') {
        goPrevPhoto()
      } else if (e.key === 'ArrowRight') {
        goNextPhoto()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [lightboxPhoto, goPrevPhoto, goNextPhoto])

  // Keep activeVideoCatIdx valid when categories are removed in Admin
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

  const activeCategory = videoCategories[safeVideoCatIdx] || null

  const filteredPhotos = photoCat === 'All'
    ? PHOTOS
    : PHOTOS.filter(p => p.category.toLowerCase() === photoCat.toLowerCase())

  const filteredVideos = useMemo(() => {
    if (!activeCategory) return []
    return allVideos.filter((v) => videoBelongsToCategory(v, activeCategory))
  }, [allVideos, activeCategory])

  const totalVideoPages = Math.max(1, Math.ceil(filteredVideos.length / VIDEOS_PAGE_SIZE))
  const safeVideoPage = Math.min(videoPage, totalVideoPages)
  const paginatedVideos = useMemo(() => {
    const start = (safeVideoPage - 1) * VIDEOS_PAGE_SIZE
    return filteredVideos.slice(start, start + VIDEOS_PAGE_SIZE)
  }, [filteredVideos, safeVideoPage])

  const handleSelectVideoCategory = useCallback((idx) => {
    setActiveVideoCatIdx(idx)
    setVideoPage(1)
  }, [])

  const scrollToVideoGrid = useCallback(() => {
    if (videoGridRef.current) {
      videoGridRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }, [])

  const scrollBackToShelf = useCallback(() => {
    const shelf = document.getElementById('video-bookshelf')
    if (shelf) {
      shelf.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }, [])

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

  // Close modal on Escape & support Arrow keys when video modal is open
  useEffect(() => {
    if (!activeVideo) return
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        setActiveVideo(null)
      } else if (e.key === 'ArrowLeft') {
        goPrevVideo()
      } else if (e.key === 'ArrowRight') {
        goNextVideo()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [activeVideo, goPrevVideo, goNextVideo])

  return (
    <div style={{ color: 'var(--text)' }} className="w-full bg-transparent min-h-screen pt-28">
      <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 md:py-16">

        {/* Header with Title */}
        <div className="text-center mb-12">
          <SectionHeading
            title="Portfolio & Productions"
            subtitle="Explore our finest photography collections and high-definition cinematic films & vertical reels."
          />

          {/* Department Switcher Pill */}
          <div
            style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
            className="inline-flex p-1.5 rounded-full border backdrop-blur-md"
          >
            <button
              onClick={() => setDepartment('photo')}
              style={
                department === 'photo'
                  ? { background: 'var(--gold-gradient)', color: 'var(--bg)', boxShadow: '0 8px 24px var(--glow)' }
                  : { color: 'var(--champagne)' }
              }
              className="flex items-center gap-2 px-6 py-3 rounded-full text-sm sm:text-base font-semibold transition-all cursor-pointer"
            >
              <Camera size={20} />
              <span>Photo Department</span>
            </button>

            <button
              onClick={() => setDepartment('video')}
              style={
                department === 'video'
                  ? { background: 'var(--gold-gradient)', color: 'var(--bg)', boxShadow: '0 8px 24px var(--glow)' }
                  : { color: 'var(--champagne)' }
              }
              className="flex items-center gap-2 px-6 py-3 rounded-full text-sm sm:text-base font-semibold transition-all cursor-pointer"
            >
              <Video size={20} />
              <span>Video Department</span>
            </button>
          </div>
        </div>

        {/* ────────────────── PHOTO DEPARTMENT ────────────────── */}
        {department === 'photo' && (
          <div className="bg-transparent space-y-12">
            {/* Scroll-driven 3D Photo Bookshelf (global Luxury theme, transparent bg) */}
            <div className="-mx-4 sm:-mx-6 lg:-mx-8">
              <Bookshelf3D
                id="photo-bookshelf"
                title="PHOTO COLLECTIONS"
                subtitle="Scroll or tap a book to open an album"
                items={photoBookshelfItems}
                activeIndex={safePhotoCatIdx}
                onActiveChange={handleSelectPhotoCategory}
                onOpenAction={(_, idx) => {
                  handleSelectPhotoCategory(idx)
                  scrollToPhotoAlbum()
                }}
                showPlayIcon={false}
                showFormatBadge={false}
                ctaLabel="Open Album"
                desktopHeight={460}
              />
            </div>

            {/* Album View Section below the bookshelf */}
            <section
              id="photo-album-section"
              ref={photoAlbumRef}
              className="pt-8 pb-8 scroll-mt-28 bg-transparent"
            >
              {/* Heading with category name, photo count, and Back to shelf button */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
                <div>
                  <span style={{ color: 'var(--gold)' }} className="text-xs font-['Poppins'] uppercase tracking-[0.25em] font-semibold">
                    Photo Album
                  </span>
                  <h3 style={{ color: 'var(--champagne)' }} className="font-['Playfair_Display'] text-2xl sm:text-3xl font-bold mt-1">
                    {activePhotoCategory ? activePhotoCategory.name : 'Album'}
                  </h3>
                  <p style={{ color: 'var(--text)', opacity: 0.7 }} className="text-sm font-['Poppins'] mt-0.5">
                    {getPhotoCountLabel(filteredPhotos.length)}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={scrollBackToPhotoShelf}
                  style={{ borderColor: 'var(--border)', color: 'var(--champagne)', backgroundColor: 'transparent' }}
                  className="inline-flex items-center gap-2 self-start sm:self-auto px-5 py-2.5 rounded-full border text-sm font-['Poppins'] font-medium hover:bg-[rgba(212,175,55,0.15)] hover:border-[var(--gold)] transition-all cursor-pointer"
                >
                  {/* Scroll-driven 3D Photo Bookshelf (reusing Bookshelf3D with teal variant) */}
                  <div className="-mx-4 sm:-mx-6 lg:-mx-8">
                    <Bookshelf3D
                      id="photo-bookshelf"
                      variant="teal"
                      title="PHOTO COLLECTIONS"
                      subtitle="Scroll or tap a book to open an album"
                      items={photoBookshelfItems}
                      activeIndex={safePhotoCatIdx}
                      onActiveChange={handleSelectPhotoCategory}
                      onOpenAction={(_, idx) => {
                        handleSelectPhotoCategory(idx)
                        scrollToPhotoAlbum()
                      }}
                      showPlayIcon={false}
                      showFormatBadge={false}
                      ctaLabel="Open Album"
                      desktopHeight={460}
                    />
                  </div>

                  {/* Category Chips synced with open book */}
                  <div className="flex flex-wrap gap-2 sm:gap-3 mb-10">
                    {photoCategories.map((cat, idx) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => handleSelectPhotoCategory(idx)}
                    style={
                      safePhotoCatIdx === idx
                        ? { background: 'var(--gold-gradient)', color: 'var(--bg)', boxShadow: '0 6px 18px var(--glow)' }
                        : { backgroundColor: 'var(--card)', color: 'var(--champagne)', borderColor: 'var(--border)' }
                    }
                    className={`px-4 py-2 rounded-full text-xs sm:text-sm font-['Poppins'] font-medium transition-all cursor-pointer ${
                      safePhotoCatIdx === idx ? 'font-semibold' : 'border hover:border-[var(--gold)]'
                    }`}
                  >
                    {/* Heading with category name, photo count, and Back to shelf button */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
                      <div>
                        <span className="text-xs font-['Poppins'] uppercase tracking-[0.25em] text-[#0D6E5D] font-semibold">
                          Photo Album
                        </span>
                        <h3 className="font-['Playfair_Display'] text-2xl sm:text-3xl font-bold text-[#0D6E5D] mt-1">
                          {activePhotoCategory ? activePhotoCategory.name : 'Album'}
                        </h3>
                        <p className="text-sm text-[#063B33]/80 font-['Poppins'] mt-0.5">
                          {getPhotoCountLabel(filteredPhotos.length)}
                        </p>
                      </div>

              {/* Masonry Grid or Empty State */}
              {paginatedPhotos.length === 0 ? (
                <div
                  style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
                  className="rounded-2xl border p-12 text-center space-y-3"
                >
                  <Camera size={36} style={{ color: 'var(--gold)' }} className="mx-auto opacity-80" />
                  <h4 style={{ color: 'var(--champagne)' }} className="font-['Playfair_Display'] text-xl font-bold">
                    No photos in this album yet
                  </h4>
                  <p style={{ color: 'var(--text)', opacity: 0.7 }} className="text-sm font-['Poppins'] max-w-md mx-auto">
                    New memories are added regularly. Please check back soon or choose another book from the shelf.
                  </p>
                </div>

            {/* Masonry Image Grid with Staggered Scroll-In Reveal */ }
                < div className = "masonry" >
                {
                  filteredPhotos.map((photo, idx) => (
                    <motion.div
                      key={photo.id}
                      className="masonry-item"
                      initial={{ opacity: 0, y: 40 }}
                      whileInView={{ opacity: 1, y: 0 }}
                      viewport={{ once: true, margin: '-40px' }}
                      transition={{ duration: 0.5, delay: (idx % 4) * 0.1 }}
                    >
                      <TiltCard>
                        <div
                          onClick={() => {
                            setLightboxPhoto(photo)
                            setLightboxZoomed(false)
                          }}
                          style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
                          className="group relative rounded-2xl overflow-hidden cursor-pointer border hover:border-[var(--gold)] shadow-lg transition-all"
                        >
                          <img
                            src={toWebPThumb(photo.url, 400)}
                            alt={photo.alt}
                            className="w-full h-auto object-cover group-hover:scale-105 transition-transform duration-500"
                            loading="lazy"
                          />
                          {/* Hover Overlay */}
                          <div
                            style={{ background: 'linear-gradient(to top, rgba(16,16,16,0.92), rgba(16,16,16,0.35), transparent)' }}
                            className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex flex-col justify-end p-4"
                          >
                            <span style={{ color: 'var(--gold)' }} className="text-xs font-semibold uppercase tracking-wider mb-1">
                              {photo.category}
                            </span>
                            <p style={{ color: 'var(--text)' }} className="text-sm font-medium flex items-center justify-between gap-2">
                              <span className="truncate">{photo.alt}</span>
                              <Eye size={18} style={{ color: 'var(--gold)' }} className="shrink-0" />
                            </p>
                          </div>
                        ) : (
                          <div className="masonry">
                            {paginatedPhotos.map((photo, idx) => (
                              <motion.div
                                key={photo.id}
                                className="masonry-item"
                                initial={{ opacity: 0, y: 32 }}
                                whileInView={{ opacity: 1, y: 0 }}
                                viewport={{ once: true, margin: '-40px' }}
                                transition={{ duration: 0.45, delay: (idx % 4) * 0.08 }}
                              >
                                <img
                                  src={photo.url}
                                  alt={photo.alt}
                                  className="w-full h-auto object-cover group-hover:scale-105 transition-transform duration-500"
                                  loading="lazy"
                                />
                                {/* Hover Overlay */}
                                <div className="absolute inset-0 bg-[#0A0A0A]/70 opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex flex-col justify-end p-4">
                                  <span className="text-xs font-semibold uppercase tracking-wider text-[#F5E09D] mb-1">
                                    {photo.category}
                                  </span>
                                  <p className="text-sm font-medium text-[#F5F1E8] flex items-center justify-between">
                                    <span>{photo.alt}</span>
                                    <Eye size={18} className="text-[#F5E09D]" />
                                  </p>
                                </div>
                              </div>
                  </TiltCard>
                </motion.div>
                  ))
                }
            </div>
            <TiltCard>
              <div
                onClick={() => {
                  setLightboxPhoto(photo)
                  setLightboxZoomed(false)
                }}
                className="group relative rounded-2xl overflow-hidden cursor-pointer border border-[#0D6E5D]/20 hover:border-[#0D6E5D] shadow-md hover:shadow-xl transition-all bg-[#063B33]"
              >
                <img
                  src={toWebPThumb(photo.url, 400)}
                  alt={photo.alt}
                  className="w-full h-auto object-cover group-hover:scale-105 transition-transform duration-500"
                  loading="lazy"
                />
                {/* Hover Overlay */}
                <div className="absolute inset-0 bg-[#063B33]/72 opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex flex-col justify-end p-4">
                  <span className="text-xs font-semibold uppercase tracking-wider text-[#6DE7C1] mb-1">
                    {photo.category}
                  </span>
                  <p className="text-sm font-medium text-white flex items-center justify-between gap-2">
                    <span className="truncate">{photo.alt}</span>
                    <Eye size={18} className="text-[#6DE7C1] shrink-0" />
                  </p>
                </div>
              </div>
            </TiltCard>
          </motion.div>
        ))}
      </div>
              )}

              {/* Pagination (shown when album has more than 200 photos) */}
              {totalPhotoPages > 1 && (
                <div className="flex items-center justify-center gap-3 mt-10 font-['Poppins']">
                  <button
                    type="button"
                    onClick={() => setPhotoPage((p) => Math.max(1, p - 1))}
                    disabled={safePhotoPage === 1}
                    style={{ backgroundColor: 'var(--card)', color: 'var(--champagne)', borderColor: 'var(--border)' }}
                    className="px-4 py-2 rounded-full border text-sm font-medium disabled:opacity-40 cursor-pointer hover:border-[var(--gold)]"
                  >
                    Previous
                  </button>
                  <span style={{ color: 'var(--gold)' }} className="text-sm font-semibold tabular-nums">
                    Page {safePhotoPage} / {totalPhotoPages}
                  </span>
                  <button
                    type="button"
                    onClick={() => setPhotoPage((p) => Math.min(totalPhotoPages, p + 1))}
                    disabled={safePhotoPage === totalPhotoPages}
                    style={{ backgroundColor: 'var(--card)', color: 'var(--champagne)', borderColor: 'var(--border)' }}
                    className="px-4 py-2 rounded-full border text-sm font-medium disabled:opacity-40 cursor-pointer hover:border-[var(--gold)]"
                  >
                    Next
                  </button>
                </div>
              )}
            </section>
          </div>

          <button
            type="button"
            onClick={scrollBackToShelf}
            className="inline-flex items-center gap-2 self-start sm:self-auto px-4 py-2.5 rounded-full bg-[#161616] border border-[#D4AF37]/35 text-[#F5E6BE] text-sm font-['Poppins'] font-medium hover:border-[#D4AF37] hover:text-[#D4AF37] transition-all cursor-pointer"
          >
            <ArrowUp size={16} />
            <span>Back to shelf</span>
          </button>
        </div>

                  {/* Category Chips (kept in sync with the open book) */}
                  <div className="flex flex-wrap gap-2 sm:gap-3 mb-10">
                    {videoCategories.map((cat, idx) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => handleSelectVideoCategory(idx)}
                        className={`px-4 py-2 rounded-full text-xs sm:text-sm font-['Poppins'] font-medium transition-all cursor-pointer ${safeVideoCatIdx === idx
                          ? 'bg-[#D4AF37] text-[#101010] font-semibold shadow-md shadow-[#D4AF37]/20'
                          : 'bg-[#161616] text-[#A8A29A] border border-white/10 hover:border-[#D4AF37]/45 hover:text-[#F5E6BE]'
                          }`}
                      >
                        {/* Header row with active category title & Back to shelf button */}
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
                          <div>
                            <span style={{ color: 'var(--gold)' }} className="text-xs font-['Poppins'] uppercase tracking-[0.25em] font-semibold">
                              Now Browsing
                            </span>
                            <h3 style={{ color: 'var(--champagne)' }} className="font-['Playfair_Display'] text-2xl sm:text-3xl font-bold mt-1">
                              {activeCategory ? activeCategory.name : 'Videos'}
                            </h3>
                            <p style={{ color: 'var(--text)', opacity: 0.7 }} className="text-sm font-['Poppins'] mt-0.5">
                              {getVideoCountLabel(filteredVideos.length)}
                            </p>
                          </div>

                          <button
                            type="button"
                            onClick={scrollBackToShelf}
                            style={{ borderColor: 'var(--border)', color: 'var(--champagne)', backgroundColor: 'transparent' }}
                            className="inline-flex items-center gap-2 self-start sm:self-auto px-4 py-2.5 rounded-full border text-sm font-['Poppins'] font-medium hover:bg-[rgba(212,175,55,0.15)] hover:border-[var(--gold)] transition-all cursor-pointer"
                          >
                            <TiltCard className="w-full">
                              <div
                                role="button"
                                tabIndex={0}
                                onClick={() => setActiveVideo({ ...vid, isReel })}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter' || e.key === ' ') {
                                    e.preventDefault()
                                    setActiveVideo({ ...vid, isReel })
                                  }
                                }}
                                className={`group relative w-full rounded-2xl overflow-hidden cursor-pointer border border-[#D4AF37]/25 hover:border-[#D4AF37] transition-all bg-[#161616] shadow-xl ${isReel ? 'aspect-[9/16] max-w-sm mx-auto' : 'aspect-video'
                                  }`}
                              >
                                {thumbUrl ? (
                                  <img
                                    src={thumbUrl}
                                    alt={vid.title}
                                    loading="lazy"
                                    width={isReel ? 360 : 640}
                                    height={isReel ? 640 : 360}
                                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                                  />
                                ) : (
                                  <div className="w-full h-full bg-gradient-to-br from-[#242424] to-[#101010]" />
                                )}

                                {/* Category Chips (kept in sync with the open book) */}
                                <div className="flex flex-wrap gap-2 sm:gap-3 mb-10">
                                  {videoCategories.map((cat, idx) => (
                                    <button
                                      key={cat.id}
                                      type="button"
                                      onClick={() => handleSelectVideoCategory(idx)}
                                      style={
                                        safeVideoCatIdx === idx
                                          ? { background: 'var(--gold-gradient)', color: 'var(--bg)', boxShadow: '0 6px 18px var(--glow)' }
                                          : { backgroundColor: 'var(--card)', color: 'var(--champagne)', borderColor: 'var(--border)' }
                                      }
                                      className={`px-4 py-2 rounded-full text-xs sm:text-sm font-['Poppins'] font-medium transition-all cursor-pointer ${safeVideoCatIdx === idx ? 'font-semibold' : 'border hover:border-[var(--gold)]'
                                        }`}
                                    >
                                      {cat.name}
                                    </button>
                                  ))}
                                </div>

                                {/* Videos Grid or Empty State */}
                                {paginatedVideos.length === 0 ? (
                                  <div
                                    style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
                                    className="rounded-2xl border p-12 text-center space-y-3"
                                  >
                                    <Film size={36} style={{ color: 'var(--gold)' }} className="mx-auto opacity-80" />
                                    <h4 style={{ color: 'var(--champagne)' }} className="font-['Playfair_Display'] text-xl font-bold">
                                      No videos in this category yet
                                    </h4>
                                    <p style={{ color: 'var(--text)', opacity: 0.7 }} className="text-sm font-['Poppins'] max-w-md mx-auto">
                                      New productions are added regularly. Check back soon or explore another book on the shelf.
                                    </p>
                                  </div>
                                ) : (
                                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8">
                                    {paginatedVideos.map((vid, idx) => {
                                      const isReel = activeCategory ? activeCategory.isReel : Boolean(vid.isReel)
                                      const thumbUrl = toWebPThumb(vid.thumb, 640)
                                      return (
                                        <motion.div
                                          key={vid.id}
                                          className="w-full"
                                          initial={{ opacity: 0, y: 28 }}
                                          whileInView={{ opacity: 1, y: 0 }}
                                          viewport={{ once: true, margin: '-40px' }}
                                          transition={{ duration: 0.45, delay: (idx % 3) * 0.08 }}
                                        >
                                          <TiltCard className="w-full">
                                            <div
                                              role="button"
                                              tabIndex={0}
                                              onClick={() => setActiveVideo({ ...vid, isReel })}
                                              onKeyDown={(e) => {
                                                if (e.key === 'Enter' || e.key === ' ') {
                                                  e.preventDefault()
                                                  setActiveVideo({ ...vid, isReel })
                                                }
                                              }}
                                              className={`group relative w-full rounded-2xl overflow-hidden cursor-pointer border border-[#D4AF37]/25 hover:border-[#D4AF37] transition-all bg-[#161616] shadow-xl ${isReel ? 'aspect-[9/16] max-w-sm mx-auto' : 'aspect-video'
                                                }`}
                                            >
                                              {thumbUrl ? (
                                                <img
                                                  src={thumbUrl}
                                                  alt={vid.title}
                                                  loading="lazy"
                                                  width={isReel ? 360 : 640}
                                                  height={isReel ? 640 : 360}
                                                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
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
                                                  <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-gradient-to-tr from-[#D4AF37] via-[#F5E09D] to-[#D4AF37] text-[#101010] flex items-center justify-center shadow-[0_0_24px_rgba(212,175,55,0.45)] group-hover:scale-110 transition-transform">
                                                    <Play size={24} className="fill-[#101010] ml-0.5" />
                                                  </div>
                                                </div>

                                                <div>
                                                  <h4 className="font-['Playfair_Display'] text-lg font-bold text-[#F5E6BE] truncate">
                                                    {vid.title}
                                                  </h4>
                                                  <p className="text-xs text-[#A8A29A] font-['Poppins']">
                                                    Click to watch
                                                  </p>
                                                </div>
                                              </div>
                                            </div>
                                          </div>

                                          <div>
                                            <h4 className="font-['Playfair_Display'] text-lg font-bold text-[#F5E6BE] truncate">
                                              {vid.title}
                                            </h4>
                                            <p className="text-xs text-[#A8A29A] font-['Poppins']">
                                              Click to watch
                                            </p>
                                          </div>
                                        </div>
                    </div>
                  </TiltCard>
                          </motion.div>
                          )
            })}
                        </div>
        )}

                        {/* Pagination (shown when category has more than 60 videos) */}
                        {totalVideoPages > 1 && (
                          <div className="flex items-center justify-center gap-3 mt-10 font-['Poppins']">
                            <button
                              type="button"
                              onClick={() => setVideoPage((p) => Math.max(1, p - 1))}
                              disabled={safeVideoPage === 1}
                              className="px-4 py-2 rounded-full bg-[#161616] border border-white/15 text-sm text-[#F5E6BE] disabled:opacity-40 cursor-pointer"
                            >
                              Previous
                            </button>
                            <span className="text-sm text-[#D4AF37] font-semibold tabular-nums">
                              Page {safeVideoPage} / {totalVideoPages}
                            </span>
                            <button
                              type="button"
                              onClick={() => setVideoPage((p) => Math.min(totalVideoPages, p + 1))}
                              disabled={safeVideoPage === totalVideoPages}
                              className="px-4 py-2 rounded-full bg-[#161616] border border-white/15 text-sm text-[#F5E6BE] disabled:opacity-40 cursor-pointer"
                            >
                              Next
                            </button>
                          </div>
                        )}
                      </section>
    </div>
                  )
}
              </div >

              {/* ────────────────── LIGHTBOX OVERLAY ────────────────── */}
              < AnimatePresence >
                {lightboxPhoto && (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="lightbox-overlay p-4"
                    onClick={() => setLightboxPhoto(null)}
                    className="lightbox-overlay p-4 bg-[#03221D]/92 backdrop-blur-md"
                    onClick={() => {
                      setLightboxPhoto(null)
                      setLightboxZoomed(false)
                    }}
                    onTouchStart={(e) => {
                      lightboxTouchStartXRef.current = e.touches[0].clientX
                    }}
                    onTouchEnd={(e) => {
                      if (lightboxTouchStartXRef.current === null) return
                      const delta = e.changedTouches[0].clientX - lightboxTouchStartXRef.current
                      lightboxTouchStartXRef.current = null
                      if (Math.abs(delta) > 45) {
                        if (delta < 0) goNextPhoto()
                        else goPrevPhoto()
                      }
                    }}
                  >
                    <button
                      onClick={() => setLightboxPhoto(null)}
                      className="absolute top-6 right-6 text-[#F5F1E8] hover:text-[#F5E09D] p-2.5 rounded-full bg-[#161616] border border-white/10 transition-all z-10"
                      aria-label="Close lightbox"
                    >
                      <X size={24} />
                    </button>
                    {/* Top-right controls: Zoom & Close */}
                    <div className="absolute top-5 right-5 flex items-center gap-2 z-20" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        onClick={() => setLightboxZoomed((z) => !z)}
                        className="text-white hover:text-[#6DE7C1] p-2.5 rounded-full bg-[#063B33] border border-[#2EC7A4]/40 transition-all cursor-pointer"
                        aria-label={lightboxZoomed ? 'Zoom out' : 'Zoom in'}
                      >
                        {lightboxZoomed ? <ZoomOut size={22} /> : <ZoomIn size={22} />}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setLightboxPhoto(null)
                          setLightboxZoomed(false)
                        }}
                        className="text-white hover:text-[#6DE7C1] p-2.5 rounded-full bg-[#063B33] border border-[#2EC7A4]/40 transition-all cursor-pointer"
                        aria-label="Close lightbox"
                      >
                        <X size={22} />
                      </button>
                    </div>

                    {/* ────────────────── LIGHTBOX OVERLAY ────────────────── */}
                    <AnimatePresence>
                      {lightboxPhoto && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            style={{ backgroundColor: 'rgba(10, 10, 10, 0.95)' }}
            className="lightbox-overlay p-4 backdrop-blur-md"
            onClick={() => {
              setLightboxPhoto(null)
              setLightboxZoomed(false)
            }}
            aria-label="Previous photo"
            className="absolute left-3 sm:left-6 top-1/2 -translate-y-1/2 z-20 w-11 h-11 rounded-full bg-[#063B33]/90 border border-[#2EC7A4]/40 text-white hover:bg-[#0D6E5D] flex items-center justify-center transition-all cursor-pointer"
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
            className="absolute right-3 sm:right-6 top-1/2 -translate-y-1/2 z-20 w-11 h-11 rounded-full bg-[#063B33]/90 border border-[#2EC7A4]/40 text-white hover:bg-[#0D6E5D] flex items-center justify-center transition-all cursor-pointer"
          >
            {/* Top-right controls: Zoom & Close */}
            <div className="absolute top-5 right-5 flex items-center gap-2 z-20" onClick={(e) => e.stopPropagation()}>
              <button
                type="button"
                onClick={() => setLightboxZoomed((z) => !z)}
                style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)', color: 'var(--gold)' }}
                className="p-2.5 rounded-full border hover:border-[var(--gold)] transition-all cursor-pointer"
                aria-label={lightboxZoomed ? 'Zoom out' : 'Zoom in'}
              >
                {lightboxZoomed ? <ZoomOut size={22} /> : <ZoomIn size={22} />}
              </button>
              <button
                type="button"
                onClick={() => {
                  setLightboxPhoto(null)
                  setLightboxZoomed(false)
                }}
                style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)', color: 'var(--gold)' }}
                className="p-2.5 rounded-full border hover:border-[var(--gold)] transition-all cursor-pointer"
                aria-label="Close lightbox"
              >
                <X size={22} />
              </button>
            </div>
          </div>
        </div>
                  </motion.div>
                )}
              </AnimatePresence >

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
                    style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)', color: 'var(--gold)' }}
                    className="absolute left-3 sm:left-6 top-1/2 -translate-y-1/2 z-20 w-11 h-11 rounded-full border hover:border-[var(--gold)] flex items-center justify-center transition-all cursor-pointer"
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
                    style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)', color: 'var(--gold)' }}
                    className="absolute right-3 sm:right-6 top-1/2 -translate-y-1/2 z-20 w-11 h-11 rounded-full border hover:border-[var(--gold)] flex items-center justify-center transition-all cursor-pointer"
                  >
                    <ChevronRight size={22} />
                  </button>
                </>
              )}

              <div
                style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
                className="max-w-5xl w-full max-h-[88vh] relative rounded-2xl overflow-hidden border shadow-2xl"
                onClick={e => e.stopPropagation()}
              >
                <div
                  style={{ backgroundColor: 'var(--bg)' }}
                  className={`w-full max-h-[74vh] flex items-center justify-center ${lightboxZoomed ? 'overflow-auto' : 'overflow-hidden'}`}
                >
                  <img
                    src={toWebPThumb(lightboxPhoto.url, 1600)}
                    alt={lightboxPhoto.alt}
                    onClick={() => setLightboxZoomed((z) => !z)}
                    style={{
                      transform: lightboxZoomed ? 'scale(1.85)' : 'scale(1)',
                      transformOrigin: 'center center',
                      transition: 'transform 0.3s ease',
                    }}
                    className={`w-auto max-w-full max-h-[74vh] object-contain ${lightboxZoomed ? 'cursor-zoom-out' : 'cursor-zoom-in'}`}
                  />
                </div>
                <div
                  style={{ backgroundColor: 'var(--card)', borderColor: 'var(--border)' }}
                  className="p-4 flex flex-wrap gap-4 justify-between items-center text-sm border-t"
                >
                  <div>
                    <span style={{ color: 'var(--gold)' }} className="text-xs font-semibold uppercase">{lightboxPhoto.category}</span>
                    <p style={{ color: 'var(--text)' }} className="font-medium">{lightboxPhoto.alt}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    {filteredPhotos.length > 1 && activePhotoIdx >= 0 && (
                      <span style={{ color: 'var(--champagne)' }} className="text-xs font-semibold tabular-nums">
                        {activePhotoIdx + 1} / {filteredPhotos.length}
                      </span>
                    )}
                    <a
                      href={`https://wa.me/${import.meta.env.VITE_WHATSAPP_NUMBER || '919876543210'}?text=Hi OM Digital, I loved this photo from your portfolio: ${lightboxPhoto.alt}`}
                      target="_blank"
                      rel="noreferrer"
                      style={{ background: 'var(--gold-gradient)', color: 'var(--bg)' }}
                      className="px-4 py-2 rounded-full font-semibold text-sm hover:brightness-110 transition-all"
                    >
                      Enquire Shoot
                    </a>
                  </div>
                </div>
              </div>
            </motion.div>
        )}

            <div
              className="flex flex-col items-center gap-3 w-full max-w-4xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div
                className={`relative bg-[#101010] rounded-2xl overflow-hidden border border-[#D4AF37]/50 shadow-2xl w-full ${activeVideo.isReel ? 'max-w-[340px] sm:max-w-[380px] aspect-[9/16] max-h-[80vh]' : 'max-w-4xl aspect-video'
                  }`}
              >
                {ytId ? (
                  <iframe
                    key={ytId}
                    title={activeVideo.title}
                    src={`https://www.youtube-nocookie.com/embed/${ytId}?rel=0&autoplay=0`}
                    className="w-full h-full border-0"
                    allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                  />
                ) : activeVideo.videoUrl ? (
                  <video
                    key={activeVideo.videoUrl}
                    src={activeVideo.videoUrl}
                    poster={toWebPThumb(activeVideo.thumb, 720)}
                    controls
                    playsInline
                    preload="metadata"
                    className="w-full h-full object-contain bg-[#101010]"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-[#A8A29A] text-sm font-['Poppins'] p-6 text-center">
                    No public video source available for this item.
                  </div>
                )}
              </div>

              <div className="text-center px-4">
                <h4 className="font-['Playfair_Display'] text-lg sm:text-xl font-bold text-[#F5E6BE]">
                  {activeVideo.title}
                </h4>
                {activeVideo.duration && (
                  <p className="text-xs text-[#A8A29A] font-['Poppins'] mt-0.5">
                    Duration: {activeVideo.duration}
                  </p>
                )}
              </div>
            </div>
          </motion.div>
        )
        })()}
      </AnimatePresence >

      <Footer />
    </div >
  )
}
