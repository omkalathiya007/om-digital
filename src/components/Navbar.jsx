// src/components/Navbar.jsx — Sticky navigation bar
import React, { useState, useEffect } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Menu, X, Camera } from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import { buildWhatsAppUrl } from '../lib/links'
import { getBusinessSettings, subscribeBusinessSettings } from '../lib/settingsStore'

// Navigation links
const NAV_LINKS = [
  { label: 'Home', path: '/' },
  { label: 'Gallery', path: '/gallery' },
]

export default function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const [settings, setSettings] = useState(getBusinessSettings)
  const location = useLocation()

  // Sync live WhatsApp number from settings store
  useEffect(() => subscribeBusinessSettings(setSettings), [])

  // Add glass background when user scrolls down
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  // Close mobile menu on Escape
  useEffect(() => {
    if (!menuOpen) return
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setMenuOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [menuOpen])

  const desktopBookUrl = buildWhatsAppUrl(
    settings.whatsapp,
    'Hi! I want to book OM Digital for my event.'
  )
  const mobileBookUrl = buildWhatsAppUrl(
    settings.whatsapp,
    'Hi! I want to book OM Digital.'
  )

  return (
    <header
      className={`fixed top-0 left-0 right-0 w-full z-50 transition-all duration-300 ${scrolled ? 'bg-[#0A0A0A]/90 backdrop-blur-md border-b border-[#F5E09D]/15' : 'bg-transparent'
        }`}
    >
      <nav className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex items-center justify-between">

        {/* Logo */}
        <Link
          to="/"
          onClick={() => setMenuOpen(false)}
          className="flex items-center gap-2.5 group shrink-0 min-h-[44px]"
        >
          <Camera className="text-[#F5E09D] w-7 h-7 group-hover:scale-110 transition-transform" />
          <span className="font-['Playfair_Display'] text-xl sm:text-2xl font-bold gold-text tracking-wide">
            OM DIGITAL
          </span>
        </Link>

        {/* Desktop links */}
        <ul className="hidden md:flex items-center gap-8 lg:gap-10">
          {NAV_LINKS.map(({ label, path }) => (
            <li key={path}>
              <Link
                to={path}
                className={`font-['Poppins'] text-base font-medium tracking-wide transition-colors ${location.pathname === path
                    ? 'text-[#F5E09D]'
                    : 'text-[#F5F1E8]/80 hover:text-[#F5E09D]'
                  }`}
              >
                {label}
              </Link>
            </li>
          ))}
        </ul>

        {/* Book Now button */}
        <a
          href={desktopBookUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="hidden md:inline-flex btn-gold text-sm shrink-0"
        >
          Book Now
        </a>

        {/* Mobile hamburger */}
        <button
          type="button"
          className="md:hidden text-[#F5F1E8] min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg shrink-0 cursor-pointer"
          onClick={() => setMenuOpen((prev) => !prev)}
          aria-label="Toggle menu"
          aria-expanded={menuOpen}
          aria-controls="mobile-nav-menu"
        >
          {menuOpen ? <X size={26} /> : <Menu size={26} />}
        </button>
      </nav>

      {/* Mobile menu dropdown */}
      <AnimatePresence>
        {menuOpen && (
          <motion.div
            id="mobile-nav-menu"
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0, transition: { duration: 0.16 } }}
            exit={{ opacity: 0, y: -10, transition: { duration: 0.12 } }}
            className="md:hidden bg-[#0A0A0A]/95 backdrop-blur-md border-t border-[#F5E09D]/15 px-4 pb-6"
          >
            <ul className="flex flex-col gap-2 pt-4">
              {NAV_LINKS.map(({ label, path }) => (
                <li key={path}>
                  <Link
                    to={path}
                    onClick={() => setMenuOpen(false)}
                    className={`flex items-center min-h-[44px] font-['Poppins'] text-base py-2 border-b border-white/5 ${location.pathname === path ? 'text-[#F5E09D]' : 'text-[#F5F1E8]/80'
                      }`}
                  >
                    {label}
                  </Link>
                </li>
              ))}
              <li>
                <a
                  href={mobileBookUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => setMenuOpen(false)}
                  className="btn-gold w-full justify-center mt-2"
                >
                  Book Now
                </a>
              </li>
            </ul>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  )
}
