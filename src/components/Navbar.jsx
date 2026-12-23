// src/components/Navbar.jsx — Sticky navigation bar
import React, { useState, useEffect } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { Menu, X, Camera } from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'

// Navigation links
const NAV_LINKS = [
  { label: 'Home',    path: '/' },
  { label: 'Gallery', path: '/gallery' },
  { label: 'Cards',   path: '/cards' },
  { label: 'About',   path: '/about' },
]

export default function Navbar() {
  const [menuOpen, setMenuOpen]   = useState(false)
  const [scrolled, setScrolled]   = useState(false)
  const location = useLocation()

  // Add glass background when user scrolls down
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  // Close mobile menu on route change
  useEffect(() => setMenuOpen(false), [location])

  return (
    <header
      className={`fixed top-0 left-0 right-0 w-full z-50 transition-all duration-300 ${
        scrolled ? 'bg-[#0A0A0A]/90 backdrop-blur-md border-b border-[#F5E09D]/15' : 'bg-transparent'
      }`}
    >
      <nav className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex items-center justify-between">

        {/* Logo */}
        <Link to="/" className="flex items-center gap-2.5 group shrink-0">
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
                className={`font-['Poppins'] text-base font-medium tracking-wide transition-colors ${
                  location.pathname === path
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
          href={`https://wa.me/${import.meta.env.VITE_WHATSAPP_NUMBER || '919876543210'}?text=Hi! I want to book OM Digital for my event.`}
          target="_blank"
          rel="noopener noreferrer"
          className="hidden md:inline-flex btn-gold text-sm shrink-0"
        >
          Book Now
        </a>

        {/* Mobile hamburger */}
        <button
          className="md:hidden text-[#F5F1E8] p-2 shrink-0"
          onClick={() => setMenuOpen(!menuOpen)}
          aria-label="Toggle menu"
        >
          {menuOpen ? <X size={26} /> : <Menu size={26} />}
        </button>
      </nav>

      {/* Mobile menu dropdown */}
      <AnimatePresence>
        {menuOpen && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="md:hidden bg-[#0A0A0A]/95 backdrop-blur-md border-t border-[#F5E09D]/15 px-4 pb-6"
          >
            <ul className="flex flex-col gap-4 pt-4">
              {NAV_LINKS.map(({ label, path }) => (
                <li key={path}>
                  <Link
                    to={path}
                    className={`block font-['Poppins'] text-base py-2 border-b border-white/5 ${
                      location.pathname === path ? 'text-[#F5E09D]' : 'text-[#F5F1E8]/80'
                    }`}
                  >
                    {label}
                  </Link>
                </li>
              ))}
              <li>
                <a
                  href={`https://wa.me/${import.meta.env.VITE_WHATSAPP_NUMBER || '919876543210'}?text=Hi! I want to book OM Digital.`}
                  target="_blank"
                  rel="noopener noreferrer"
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
