// src/pages/Home.jsx — Homepage with Scroll-Driven 3D Canvas, Scroll Indicator, Staggered Services & Depth Photos
import React, { useState, useEffect, useRef, useMemo } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ArrowRight, Phone, MessageSquare, Mail, MapPin, CheckCircle, Send, Sparkles, AlertCircle, ExternalLink } from 'lucide-react'
import SectionHeading from '../components/SectionHeading'
import CoverflowCarousel from '../components/CoverflowCarousel'
import CinematicServices from '../components/CinematicServices'
import Footer from '../components/Footer'
import { PHOTOS } from '../data/sampleData'
import { buildWhatsAppUrl, buildTelUrl, buildMailtoUrl, sanitizeWhatsAppNumber } from '../lib/links'
import { getBusinessSettings, subscribeBusinessSettings } from '../lib/settingsStore'
import { isTouchDevice } from '../lib/scrollManager'

export default function Home() {
  const [settings, setSettings] = useState(getBusinessSettings)
  const [formSubmitted, setFormSubmitted] = useState(false)
  const [formSubmitting, setFormSubmitting] = useState(false)
  const [formError, setFormError] = useState('')
  const [lastWaUrl, setLastWaUrl] = useState('')
  const [popupBlocked, setPopupBlocked] = useState(false)
  const [isTouch, setIsTouch] = useState(() => isTouchDevice())
  const [mapInteractive, setMapInteractive] = useState(false)
  const submitResetTimerRef = useRef(null)
  const mapTimerRef = useRef(null)
  const mapIframeRef = useRef(null)
  const overlayTouchStartRef = useRef(null)
  const [formData, setFormData] = useState({
    name: '',
    phone: '',
    eventType: 'Wedding',
    eventDate: '',
    message: ''
  })

  useEffect(() => subscribeBusinessSettings(setSettings), [])

  useEffect(() => {
    const pointerMq = window.matchMedia('(pointer: coarse)')
    const onPointerChange = (e) => setIsTouch(e.matches)
    pointerMq.addEventListener('change', onPointerChange)
    return () => pointerMq.removeEventListener('change', onPointerChange)
  }, [])

  const resetMapInactivityTimer = () => {
    if (mapTimerRef.current) window.clearTimeout(mapTimerRef.current)
    mapTimerRef.current = window.setTimeout(() => {
      mapTimerRef.current = null
      setMapInteractive(false)
    }, 5000)
  }

  const unlockMap = () => {
    setMapInteractive(true)
    resetMapInactivityTimer()
  }

  useEffect(() => {
    if (!isTouch || !mapInteractive) {
      if (mapTimerRef.current) {
        window.clearTimeout(mapTimerRef.current)
        mapTimerRef.current = null
      }
      return
    }
    const onWindowBlur = () => {
      // Keep the map unlocked while the user is actively interacting inside the iframe
      if (document.activeElement === mapIframeRef.current && mapTimerRef.current) {
        window.clearTimeout(mapTimerRef.current)
        mapTimerRef.current = null
      }
    }
    window.addEventListener('blur', onWindowBlur)
    return () => {
      window.removeEventListener('blur', onWindowBlur)
    }
  }, [isTouch, mapInteractive])

  useEffect(() => {
    return () => {
      if (submitResetTimerRef.current) window.clearTimeout(submitResetTimerRef.current)
      if (mapTimerRef.current) window.clearTimeout(mapTimerRef.current)
    }
  }, [])

  const mapQuery = encodeURIComponent(settings.address || 'Mumbai, Maharashtra')
  const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${mapQuery}`
  const mapEmbedUrl = `https://maps.google.com/maps?q=${mapQuery}&t=&z=13&ie=UTF8&iwloc=&output=embed`

  const showcasePhotos = useMemo(() => PHOTOS.slice(0, 5), [])

  const handleInputChange = (e) => {
    const { name, value } = e.target
    if (formError) setFormError('')
    setFormData(prev => ({ ...prev, [name]: value }))
  }

  const handleFormSubmit = (e) => {
    e.preventDefault()
    if (formSubmitting) return

    const trimmedName = formData.name.trim()
    const phoneDigits = formData.phone.replace(/\D+/g, '')
    if (!trimmedName) {
      setFormError('Please enter your full name.')
      return
    }
    if (phoneDigits.length < 7) {
      setFormError('Please enter a valid phone or WhatsApp number.')
      return
    }

    setFormError('')
    setFormSubmitting(true)
    setPopupBlocked(false)

    const message =
      `Hello OM DIGITAL! New Enquiry:\n` +
      `• Name: ${trimmedName}\n` +
      `• Phone: ${formData.phone.trim()}\n` +
      `• Event: ${formData.eventType}\n` +
      `• Date: ${formData.eventDate || 'Not specified'}\n` +
      `• Note: ${formData.message.trim() || 'None'}`
    const waUrl = buildWhatsAppUrl(settings.whatsapp, message)
    setLastWaUrl(waUrl)

    try {
      const win = window.open(waUrl, '_blank')
      if (win) {
        win.opener = null
      } else {
        setPopupBlocked(true)
      }
      setFormSubmitted(true)
    } catch {
      setPopupBlocked(true)
      setFormSubmitted(true)
    } finally {
      if (submitResetTimerRef.current) window.clearTimeout(submitResetTimerRef.current)
      submitResetTimerRef.current = window.setTimeout(() => {
        setFormSubmitting(false)
      }, 600)
    }
  }

  return (
    <div className="w-full bg-transparent min-h-svh-screen text-[#F5F1E8] relative">
      {/* Background3D is mounted globally in App.jsx — no extra canvas here */}

      {/* ────────────────── 1. HERO SECTION ────────────────── */}
      <section className="relative w-full min-h-svh-screen flex flex-col items-center justify-center py-24 z-10">
        <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center flex flex-col items-center justify-center">
          {/* Badge */}
          <div className="inline-flex items-center gap-2.5 px-5 py-2 rounded-full bg-[#161616]/80 border border-[#F5E09D]/40 backdrop-blur-md mb-8">
            <Sparkles size={18} className="text-[#F5E09D]" />
            <span className="text-xs sm:text-sm tracking-widest text-[#F5E09D] uppercase font-semibold">
              Master-Crafted Visual Arts
            </span>
          </div>

          {/* Heading with Fluid Typography */}
          <h1
            style={{ fontSize: 'clamp(3rem, 8vw, 7rem)' }}
            className="font-['Playfair_Display'] font-black tracking-tight mb-6 leading-[1.05]"
          >
            <span className="gold-text">OM DIGITAL</span>
          </h1>

          {/* Tagline */}
          <p className="text-base sm:text-xl lg:text-2xl text-[#F5F1E8]/85 font-light max-w-2xl mx-auto mb-12 font-['Poppins'] leading-relaxed">
            {settings.tagline}
          </p>

          {/* Action Buttons */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 w-full sm:w-auto">
            <Link to="/gallery" className="btn-gold w-full sm:w-auto">
              <span>View Gallery</span>
              <ArrowRight size={24} />
            </Link>
            <a href="#services" className="btn-ghost w-full sm:w-auto">
              <span>Explore Services</span>
            </a>
          </div>
        </div>
      </section>

      {/* ────────────────── 2. 3D COVERFLOW CAROUSEL ────────────────── */}
      <CoverflowCarousel photos={showcasePhotos} />

      {/* ────────────────── 3. CINEMATIC SERVICES SECTION ────────────────── */}
      <CinematicServices />

      {/* ────────────────── 4. CONTACT & ENQUIRY SECTION ────────────────── */}
      <section
        id="contact"
        className="w-full py-16 md:py-24 relative z-20 bg-[var(--bg)] md:bg-transparent md:backdrop-blur-[2px] overflow-x-clip"
      >
        <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <SectionHeading
            title="Connect With OM DIGITAL"
            subtitle="Plan your shoot or book your date. We are always glad to assist you with customized packages."
          />

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
            {/* Left: Contact Info & Maps */}
            <motion.div
              initial={{ opacity: 0, x: -30 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.6 }}
              className="lg:col-span-5 flex flex-col gap-6"
            >
              <div className="glass-card p-6 sm:p-8 space-y-5 border border-[#F5E09D]/20">
                <h3 className="font-['Playfair_Display'] text-2xl font-bold text-[#F5F1E8]">
                  Studio Headquarters
                </h3>

                <div className="space-y-4 text-base font-['Poppins']">
                  <a
                    href={buildTelUrl(settings.phone)}
                    className="flex items-center gap-4 p-3.5 rounded-xl bg-[#161616] hover:bg-white/5 border border-white/5 transition-colors group min-h-[44px]"
                  >
                    <div className="w-12 h-12 rounded-lg bg-[#F5E09D]/10 text-[#F5E09D] flex items-center justify-center shrink-0">
                      <Phone size={24} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs text-[#A8A29A]">Call Us Directly</p>
                      <p className="text-[#F5F1E8] font-semibold group-hover:text-[#F5E09D] transition-colors truncate">
                        {settings.phone}
                      </p>
                    </div>
                  </a>

                  <a
                    href={buildWhatsAppUrl(settings.whatsapp, 'Hi! I want to enquire about OM Digital services.')}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-4 p-3.5 rounded-xl bg-[#161616] hover:bg-white/5 border border-white/5 transition-colors group min-h-[44px]"
                  >
                    <div className="w-12 h-12 rounded-lg bg-[#219E10]/15 text-[#219E10] flex items-center justify-center shrink-0">
                      <MessageSquare size={24} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs text-[#A8A29A]">WhatsApp Direct Chat</p>
                      <p className="text-[#F5F1E8] font-semibold group-hover:text-[#219E10] transition-colors truncate">
                        +{sanitizeWhatsAppNumber(settings.whatsapp)}
                      </p>
                    </div>
                  </a>

                  <a
                    href={buildMailtoUrl(settings.email)}
                    className="flex items-center gap-4 p-3.5 rounded-xl bg-[#161616] hover:bg-white/5 border border-white/5 transition-colors group min-h-[44px]"
                  >
                    <div className="w-12 h-12 rounded-lg bg-[#F5E09D]/10 text-[#F5E09D] flex items-center justify-center shrink-0">
                      <Mail size={24} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs text-[#A8A29A]">Official Email</p>
                      <p className="text-[#F5F1E8] font-semibold group-hover:text-[#F5E09D] transition-colors truncate">
                        {settings.email}
                      </p>
                    </div>
                  </a>

                  <div className="flex items-start gap-4 p-3.5 rounded-xl bg-[#161616] border border-white/5">
                    <div className="w-12 h-12 rounded-lg bg-[#F5E09D]/10 text-[#F5E09D] flex items-center justify-center shrink-0 mt-0.5">
                      <MapPin size={24} />
                    </div>
                    <div>
                      <p className="text-xs text-[#A8A29A]">Location</p>
                      <p className="text-[#F5F1E8] font-medium leading-relaxed">
                        {settings.address}
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Responsive Google Maps Embed — minimum 400px tall */}
              <div
                className="glass-card overflow-hidden rounded-2xl min-h-[400px] h-[400px] border border-[#F5E09D]/20 relative"
                onTouchStartCapture={() => {
                  if (isTouch && mapInteractive) resetMapInactivityTimer()
                }}
                onTouchMoveCapture={() => {
                  if (isTouch && mapInteractive) resetMapInactivityTimer()
                }}
                onPointerDownCapture={() => {
                  if (isTouch && mapInteractive) resetMapInactivityTimer()
                }}
              >
                <iframe
                  ref={mapIframeRef}
                  title="OM Digital Studio Location"
                  src={mapEmbedUrl}
                  width="100%"
                  height="100%"
                  style={{ border: 0, filter: 'invert(90%) hue-rotate(180deg)' }}
                  allowFullScreen
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                />

                {/* Touch-device scroll guard overlay: vertical swipes scroll page; tap unlocks for 5s */}
                {isTouch && !mapInteractive && (
                  <button
                    type="button"
                    aria-label="Tap to use the map"
                    onTouchStart={(e) => {
                      const t = e.touches[0]
                      overlayTouchStartRef.current = { x: t.clientX, y: t.clientY, moved: false }
                    }}
                    onTouchMove={(e) => {
                      const start = overlayTouchStartRef.current
                      if (!start) return
                      const t = e.touches[0]
                      if (Math.hypot(t.clientX - start.x, t.clientY - start.y) > 10) {
                        start.moved = true
                      }
                    }}
                    onTouchCancel={() => {
                      overlayTouchStartRef.current = null
                    }}
                    onClick={() => {
                      const moved = overlayTouchStartRef.current?.moved
                      overlayTouchStartRef.current = null
                      if (!moved) {
                        unlockMap()
                      }
                    }}
                    style={{
                      touchAction: 'pan-y',
                      pointerEvents: 'auto',
                      backgroundColor: 'transparent',
                    }}
                    className="absolute inset-0 z-10 flex items-center justify-center cursor-pointer"
                  >
                    <span
                      style={{
                        backgroundColor: 'rgba(16, 16, 16, 0.86)',
                        borderColor: 'var(--border)',
                        color: 'var(--champagne)',
                      }}
                      className="px-4 py-2.5 min-h-[44px] inline-flex items-center rounded-full border font-['Poppins'] text-xs font-semibold tracking-wide shadow-lg pointer-events-none"
                    >
                      Tap to use the map
                    </span>
                  </button>
                )}

                {/* Direct "Open in Maps" link & Lock Map toggle on touch devices */}
                {isTouch && (
                  <div className="absolute bottom-3 left-3 right-3 z-20 flex items-center justify-between gap-2 pointer-events-none">
                    <a
                      href={mapsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{
                        backgroundColor: 'rgba(16, 16, 16, 0.9)',
                        borderColor: 'var(--border)',
                        color: 'var(--champagne)',
                      }}
                      className="pointer-events-auto inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-full border font-['Poppins'] text-xs font-semibold shadow-lg"
                    >
                      <span>Open in Maps</span>
                      <ExternalLink size={14} />
                    </a>
                    {mapInteractive && (
                      <button
                        type="button"
                        onClick={() => {
                          if (mapTimerRef.current) {
                            window.clearTimeout(mapTimerRef.current)
                            mapTimerRef.current = null
                          }
                          setMapInteractive(false)
                        }}
                        style={{
                          backgroundColor: 'rgba(16, 16, 16, 0.9)',
                          borderColor: 'var(--gold)',
                          color: 'var(--champagne)',
                        }}
                        className="pointer-events-auto inline-flex items-center min-h-[44px] px-3.5 py-2 rounded-full border font-['Poppins'] text-xs font-semibold shadow-lg cursor-pointer"
                      >
                        Done
                      </button>
                    )}
                  </div>
                )}
              </div>
            </motion.div>

            {/* Right: Booking Form */}
            <motion.div
              initial={{ opacity: 0, x: 30 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.6 }}
              className="lg:col-span-7 flex"
            >
              <div className="glass-card w-full p-6 sm:p-10 border border-[#F5E09D]/20 flex flex-col justify-center">
                <h3 className="font-['Playfair_Display'] text-2xl sm:text-3xl font-bold text-[#F5F1E8] mb-2">
                  Send Event Enquiry
                </h3>
                <p className="text-[#A8A29A] text-base font-['Poppins'] mb-8">
                  Fill in your details below and we will get back to you with our availability and custom packages within hours.
                </p>

                {formSubmitted ? (
                  <div className="p-8 rounded-2xl bg-[#219E10] text-[#0A0A0A] text-center space-y-4">
                    <CheckCircle className="w-16 h-16 text-[#0A0A0A] mx-auto animate-bounce" />
                    <h4 className="font-['Playfair_Display'] text-2xl font-bold text-[#0A0A0A]">Thank You!</h4>
                    <p className="text-[#0A0A0A]/90 font-medium text-base">
                      {popupBlocked
                        ? 'Your browser blocked the automatic popup. Tap below to open WhatsApp directly with your enquiry.'
                        : 'Your enquiry has been formatted and redirected to our official WhatsApp chat for immediate confirmation.'}
                    </p>
                    <div className="flex flex-wrap items-center justify-center gap-3 mt-4">
                      {popupBlocked && lastWaUrl && (
                        <a
                          href={lastWaUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn-gold text-sm"
                        >
                          Open WhatsApp Chat
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setFormSubmitted(false)
                          setPopupBlocked(false)
                        }}
                        className="btn-gold text-sm"
                      >
                        Send Another Enquiry
                      </button>
                    </div>
                  </div>
                ) : (
                  <form onSubmit={handleFormSubmit} noValidate className="space-y-5 font-['Poppins']">
                    {formError && (
                      <div role="alert" className="p-3.5 rounded-xl bg-red-950/60 border border-red-500/40 text-red-200 text-sm flex items-center gap-2.5">
                        <AlertCircle size={18} className="text-red-400 shrink-0" />
                        <span>{formError}</span>
                      </div>
                    )}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                      <div>
                        <label htmlFor="enquiry-name" className="block text-xs font-medium text-[#A8A29A] mb-2 uppercase tracking-wider">
                          Your Full Name *
                        </label>
                        <input
                          id="enquiry-name"
                          type="text"
                          name="name"
                          required
                          autoComplete="name"
                          value={formData.name}
                          onChange={handleInputChange}
                          placeholder="e.g. Ramesh Patel"
                          className="w-full min-h-[48px] px-4 py-3.5 rounded-xl bg-[#161616] border border-white/10 text-[#F5F1E8] placeholder:text-[#A8A29A]/60 focus:outline-none focus:border-[#F5E09D] transition-colors"
                        />
                      </div>
                      <div>
                        <label htmlFor="enquiry-phone" className="block text-xs font-medium text-[#A8A29A] mb-2 uppercase tracking-wider">
                          Phone / WhatsApp Number *
                        </label>
                        <input
                          id="enquiry-phone"
                          type="tel"
                          name="phone"
                          required
                          autoComplete="tel"
                          value={formData.phone}
                          onChange={handleInputChange}
                          placeholder="e.g. +91 98765 43210"
                          className="w-full min-h-[48px] px-4 py-3.5 rounded-xl bg-[#161616] border border-white/10 text-[#F5F1E8] placeholder:text-[#A8A29A]/60 focus:outline-none focus:border-[#F5E09D] transition-colors"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                      <div>
                        <label htmlFor="enquiry-event-type" className="block text-xs font-medium text-[#A8A29A] mb-2 uppercase tracking-wider">
                          Event Type
                        </label>
                        <select
                          id="enquiry-event-type"
                          name="eventType"
                          value={formData.eventType}
                          onChange={handleInputChange}
                          className="w-full min-h-[48px] px-4 py-3.5 rounded-xl bg-[#161616] border border-white/10 text-[#F5F1E8] focus:outline-none focus:border-[#F5E09D] transition-colors"
                        >
                          <option value="Wedding">Wedding Shoot</option>
                          <option value="Song Shoot">Song / Music Video Shoot</option>
                          <option value="Engagement">Engagement / Pre-Wedding</option>
                          <option value="Baby Shower">Baby Shower / Maternity</option>
                          <option value="Other">Other Event</option>
                        </select>
                      </div>
                      <div>
                        <label htmlFor="enquiry-event-date" className="block text-xs font-medium text-[#A8A29A] mb-2 uppercase tracking-wider">
                          Event Date (Approx)
                        </label>
                        <input
                          id="enquiry-event-date"
                          type="date"
                          name="eventDate"
                          value={formData.eventDate}
                          onChange={handleInputChange}
                          className="w-full min-h-[48px] px-4 py-3.5 rounded-xl bg-[#161616] border border-white/10 text-[#F5F1E8] focus:outline-none focus:border-[#F5E09D] transition-colors"
                        />
                      </div>
                    </div>

                    <div>
                      <label htmlFor="enquiry-message" className="block text-xs font-medium text-[#A8A29A] mb-2 uppercase tracking-wider">
                        Message / Special Requests
                      </label>
                      <textarea
                        id="enquiry-message"
                        name="message"
                        rows={5}
                        value={formData.message}
                        onChange={handleInputChange}
                        placeholder="Tell us about the location, venue, required hours, or specific desires..."
                        className="w-full px-4 py-3.5 rounded-xl bg-[#161616] border border-white/10 text-[#F5F1E8] placeholder:text-[#A8A29A]/60 focus:outline-none focus:border-[#F5E09D] transition-colors resize-none"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={formSubmitting}
                      className="btn-green w-full justify-center py-4 text-base disabled:opacity-60 disabled:cursor-not-allowed"
                    >
                      <Send size={24} />
                      <span>{formSubmitting ? 'Opening WhatsApp...' : 'Submit & Chat on WhatsApp'}</span>
                    </button>
                  </form>
                )}
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <Footer />
    </div>
  )
}
