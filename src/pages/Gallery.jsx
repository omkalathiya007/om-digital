// src/pages/Gallery.jsx — Dual department gallery with Staggered Scroll Animations
import React, { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { Camera, Video, Play, X, Eye, Film } from 'lucide-react'
import SectionHeading from '../components/SectionHeading'
import TiltCard from '../components/TiltCard'
import Footer from '../components/Footer'
import { PHOTOS, VIDEOS } from '../data/sampleData'

const PHOTO_CATEGORIES = ['All', 'Wedding', 'Song Shoot', 'Engagement', 'Couple', 'Baby Shower']
const VIDEO_CATEGORIES = ['All', 'Wedding Demo', 'Wedding Reel', 'Song Reel', 'Engagement Reel', 'Baby Shower Reel', 'Full Event Reel']

export default function Gallery() {
  const [searchParams] = useSearchParams()
  const initialCat = searchParams.get('category')
  const matchedCat = PHOTO_CATEGORIES.find(
    (c) => c.toLowerCase() === (initialCat || '').toLowerCase()
  )
  const [department, setDepartment] = useState('photo')
  const [photoCat, setPhotoCat] = useState(matchedCat || 'All')
  const [videoCat, setVideoCat] = useState('All')

  const [lightboxPhoto, setLightboxPhoto] = useState(null)
  const [activeVideo, setActiveVideo] = useState(null)

  const filteredPhotos = photoCat === 'All'
    ? PHOTOS
    : PHOTOS.filter(p => p.category.toLowerCase() === photoCat.toLowerCase())

  const filteredVideos = videoCat === 'All'
    ? VIDEOS
    : VIDEOS.filter(v => v.category.toLowerCase() === videoCat.toLowerCase())

  return (
    <div className="w-full bg-transparent min-h-screen text-[#F5F1E8] pt-28">
      <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 md:py-16">

        {/* Header with Title */}
        <div className="text-center mb-12">
          <SectionHeading
            title="Portfolio & Productions"
            subtitle="Explore our finest photography collections and high-definition cinematic films & vertical reels."
          />

          {/* Department Switcher Pill */}
          <div className="inline-flex p-1.5 rounded-full bg-[#161616] border border-[#F5E09D]/30 backdrop-blur-md">
            <button
              onClick={() => setDepartment('photo')}
              className={`flex items-center gap-2 px-6 py-3 rounded-full text-sm sm:text-base font-semibold transition-all ${department === 'photo'
                  ? 'bg-gradient-to-r from-[#F5E09D] to-[#f9edb6] text-[#0A0A0A] shadow-lg shadow-[#F5E09D]/25'
                  : 'text-[#A8A29A] hover:text-[#F5F1E8]'
                }`}
            >
              <Camera size={20} />
              <span>Photo Department</span>
            </button>

            <button
              onClick={() => setDepartment('video')}
              className={`flex items-center gap-2 px-6 py-3 rounded-full text-sm sm:text-base font-semibold transition-all ${department === 'video'
                  ? 'bg-gradient-to-r from-[#F5E09D] to-[#f9edb6] text-[#0A0A0A] shadow-lg shadow-[#F5E09D]/25'
                  : 'text-[#A8A29A] hover:text-[#F5F1E8]'
                }`}
            >
              <Video size={20} />
              <span>Video Department</span>
            </button>
          </div>
        </div>

        {/* ────────────────── PHOTO DEPARTMENT ────────────────── */}
        {department === 'photo' && (
          <div>
            {/* Category Filter Pills */}
            <div className="flex flex-wrap justify-center gap-2 sm:gap-3 mb-12">
              {PHOTO_CATEGORIES.map(cat => (
                <button
                  key={cat}
                  onClick={() => setPhotoCat(cat)}
                  className={`px-5 py-2.5 rounded-full text-sm font-medium transition-all ${photoCat === cat
                      ? 'bg-[#F5E09D] text-[#0A0A0A] font-semibold'
                      : 'bg-[#161616] text-[#A8A29A] border border-white/10 hover:border-[#F5E09D]/40 hover:text-[#F5F1E8]'
                    }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            {/* Masonry Image Grid with Staggered Scroll-In Reveal */}
            <div className="masonry">
              {filteredPhotos.map((photo, idx) => (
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
                      onClick={() => setLightboxPhoto(photo)}
                      className="group relative rounded-2xl overflow-hidden cursor-pointer border border-white/10 hover:border-[#F5E09D]/60 transition-all bg-[#161616]"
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
              ))}
            </div>
          </div>
        )}

        {/* ────────────────── VIDEO DEPARTMENT ────────────────── */}
        {department === 'video' && (
          <div>
            {/* Category Filter Pills */}
            <div className="flex flex-wrap justify-center gap-2 sm:gap-3 mb-12">
              {VIDEO_CATEGORIES.map(cat => (
                <button
                  key={cat}
                  onClick={() => setVideoCat(cat)}
                  className={`px-5 py-2.5 rounded-full text-sm font-medium transition-all ${videoCat === cat
                      ? 'bg-[#F5E09D] text-[#0A0A0A] font-semibold'
                      : 'bg-[#161616] text-[#A8A29A] border border-white/10 hover:border-[#F5E09D]/40 hover:text-[#F5F1E8]'
                    }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            {/* Video Cards Grid with Staggered Scroll-In */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8">
              {filteredVideos.map((vid, idx) => (
                <motion.div
                  key={vid.id}
                  className="w-full"
                  initial={{ opacity: 0, y: 35 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, margin: '-40px' }}
                  transition={{ duration: 0.5, delay: (idx % 3) * 0.12 }}
                >
                  <TiltCard className="w-full">
                    <div
                      onClick={() => setActiveVideo(vid)}
                      className={`group relative w-full rounded-2xl overflow-hidden cursor-pointer border border-[#F5E09D]/20 hover:border-[#F5E09D] transition-all bg-[#161616] shadow-xl ${vid.isReel ? 'aspect-[9/16] max-w-sm mx-auto' : 'aspect-video'
                        }`}
                    >
                      <img
                        src={vid.thumb}
                        alt={vid.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                        loading="lazy"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#0A0A0A]/90 via-[#0A0A0A]/30 to-transparent flex flex-col justify-between p-5">
                        <div className="flex justify-between items-center">
                          <span className="px-3 py-1 rounded-full text-xs font-semibold bg-[#0A0A0A]/75 border border-[#F5E09D]/50 text-[#F5E09D] flex items-center gap-1.5 backdrop-blur-md">
                            <Film size={14} />
                            <span>{vid.category}</span>
                          </span>
                          {vid.isReel && (
                            <span className="px-2.5 py-0.5 rounded text-xs bg-[#F5E09D] font-bold uppercase tracking-wider text-[#0A0A0A]">
                              9:16 Reel
                            </span>
                          )}
                        </div>

                        <div>
                          <div className="w-16 h-16 rounded-full bg-[#F5E09D] text-[#0A0A0A] flex items-center justify-center mx-auto my-auto shadow-lg shadow-[#F5E09D]/40 group-hover:scale-110 group-hover:bg-[#f9edb6] transition-all">
                            <Play size={26} className="fill-[#0A0A0A] ml-1" />
                          </div>

                          <h4 className="font-['Playfair_Display'] text-lg font-bold text-[#F5F1E8] mt-4 truncate">
                            {vid.title}
                          </h4>
                          <p className="text-xs text-[#A8A29A]">Click to watch production</p>
                        </div>
                      </div>
                    </div>
                  </TiltCard>
                </motion.div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* ────────────────── LIGHTBOX OVERLAY ────────────────── */}
      <AnimatePresence>
        {lightboxPhoto && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="lightbox-overlay p-4"
            onClick={() => setLightboxPhoto(null)}
          >
            <button
              onClick={() => setLightboxPhoto(null)}
              className="absolute top-6 right-6 text-[#F5F1E8] hover:text-[#F5E09D] p-2.5 rounded-full bg-[#161616] border border-white/10 transition-all z-10"
              aria-label="Close lightbox"
            >
              <X size={24} />
            </button>
            <div
              className="max-w-5xl w-full max-h-[85vh] relative rounded-2xl overflow-hidden border border-[#F5E09D]/40 shadow-2xl"
              onClick={e => e.stopPropagation()}
            >
              <img
                src={lightboxPhoto.url}
                alt={lightboxPhoto.alt}
                className="w-full h-auto max-h-[75vh] object-contain bg-[#0A0A0A]"
              />
              <div className="bg-[#161616] p-4 flex flex-wrap gap-4 justify-between items-center text-sm">
                <div>
                  <span className="text-xs font-semibold text-[#F5E09D] uppercase">{lightboxPhoto.category}</span>
                  <p className="text-[#F5F1E8] font-medium">{lightboxPhoto.alt}</p>
                </div>
                <a
                  href={`https://wa.me/${import.meta.env.VITE_WHATSAPP_NUMBER || '919876543210'}?text=Hi OM Digital, I loved this photo from your portfolio: ${lightboxPhoto.alt}`}
                  target="_blank"
                  rel="noreferrer"
                  className="btn-green text-sm"
                >
                  Enquire Shoot
                </a>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ────────────────── VIDEO PLAYER MODAL ────────────────── */}
      <AnimatePresence>
        {activeVideo && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="lightbox-overlay p-4"
            onClick={() => setActiveVideo(null)}
          >
            <button
              onClick={() => setActiveVideo(null)}
              className="absolute top-6 right-6 text-[#F5F1E8] hover:text-[#F5E09D] p-2.5 rounded-full bg-[#161616] border border-white/10 transition-all z-10"
              aria-label="Close video"
            >
              <X size={24} />
            </button>

            <div
              className={`relative bg-[#0A0A0A] rounded-2xl overflow-hidden border border-[#F5E09D]/50 shadow-2xl w-full ${activeVideo.isReel ? 'max-w-sm aspect-[9/16]' : 'max-w-4xl aspect-video'
                }`}
              onClick={e => e.stopPropagation()}
            >
              {activeVideo.youtubeId ? (
                <iframe
                  title={activeVideo.title}
                  src={`https://www.youtube.com/embed/${activeVideo.youtubeId}?autoplay=1&rel=0`}
                  className="w-full h-full border-0"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              ) : (
                <video
                  src={activeVideo.videoUrl}
                  controls
                  autoPlay
                  className="w-full h-full object-cover"
                />
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <Footer />
    </div>
  )
}
