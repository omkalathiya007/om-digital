// src/components/Navbar.jsx — Sticky navigation bar
import React, { useState, useEffect, useRef, useCallback } from 'react'
import { createPortal } from 'react-dom'
import { Link, useLocation } from 'react-router-dom'
import { Camera } from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import { buildWhatsAppUrl } from '../lib/links'
import { getBusinessSettings, subscribeBusinessSettings } from '../lib/settingsStore'

// Navigation links
const NAV_LINKS = [
  { label: 'Home', path: '/' },
  { label: 'Gallery', path: '/gallery' },
]

export default function Navbar() {
  const [scrolled, setScrolled] = useState(false)
  const [settings, setSettings] = useState(getBusinessSettings)
  const location = useLocation()
  const routeKey = `${location.pathname}${location.search}${location.hash}`
  const [openRouteKey, setOpenRouteKey] = useState(null)
  const menuOpen = openRouteKey === routeKey

  const headerRef = useRef(null)
  const toggleBtnRef = useRef(null)
  const panelRef = useRef(null)
  const backdropRef = useRef(null)
  const restoreFocusRef = useRef(false)
  const savedScrollYRef = useRef(0)
  const openedAtRouteRef = useRef(null)
  const routeKeyRef = useRef(routeKey)

  useEffect(() => {
    routeKeyRef.current = routeKey
    if (openedAtRouteRef.current !== null && openedAtRouteRef.current !== routeKey) {
      openedAtRouteRef.current = null
      setOpenRouteKey(null)
    }
  }, [routeKey])

  const closeMenu = useCallback((restoreFocus = false) => {
    restoreFocusRef.current = restoreFocus
    openedAtRouteRef.current = null
    setOpenRouteKey(null)
  }, [])

  // Sync live WhatsApp number from settings store
  useEffect(() => subscribeBusinessSettings(setSettings), [])

  // Add glass background when user scrolls down
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  // Close mobile menu if viewport switches to desktop (>= 768px)
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 768px)')
    const onChange = (e) => {
      if (e.matches) {
        restoreFocusRef.current = false
        setOpenRouteKey(null)
      }
    }
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  // Lock page scroll without layout jump, trap focus, and handle Escape while menu is open
  useEffect(() => {
    if (!menuOpen) return

    const html = document.documentElement
    const body = document.body
    const header = headerRef.current
    const toggleBtn = toggleBtnRef.current

    const activeRouteAtLock = routeKey
    openedAtRouteRef.current = activeRouteAtLock
    savedScrollYRef.current = window.scrollY
    const prevBodyOverflow = body.style.overflow
    const prevHtmlOverflow = html.style.overflow
    const prevBodyPaddingRight = body.style.paddingRight
    const prevHeaderPaddingRight = header ? header.style.paddingRight : ''

    const scrollbarWidth = window.innerWidth - html.clientWidth
    if (scrollbarWidth > 0) {
      const comp = `${scrollbarWidth}px`
      body.style.paddingRight = comp
      if (header) header.style.paddingRight = comp
    }

    if (window.__omLenis) {
      window.__omLenis.stop()
    }
    html.style.overflow = 'hidden'
    body.style.overflow = 'hidden'

    // Move focus to the first link inside the open menu
    const focusRaf = window.requestAnimationFrame(() => {
      const firstFocusable = panelRef.current?.querySelector('a[href], button:not([disabled])')
      firstFocusable?.focus()
    })

    const getTrapElements = () => {
      const list = []
      if (toggleBtnRef.current) list.push(toggleBtnRef.current)
      if (panelRef.current) {
        const inner = panelRef.current.querySelectorAll(
          'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])'
        )
        inner.forEach((el) => list.push(el))
      }
      return list
    }

    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        closeMenu(true)
        return
      }
      if (e.key !== 'Tab') return
      const focusable = getTrapElements()
      if (focusable.length === 0) return
      e.preventDefault()
      const idx = focusable.indexOf(document.activeElement)
      if (idx === -1) {
        focusable[0].focus()
        return
      }
      const nextIdx = (idx + (e.shiftKey ? -1 : 1) + focusable.length) % focusable.length
      focusable[nextIdx].focus()
    }

    // Prevent background touch scrolling through the backdrop on iOS Safari
    const backdropEl = backdropRef.current
    const onBackdropTouchMove = (e) => {
      const panel = panelRef.current
      if (panel && panel.contains(e.target) && panel.scrollHeight > panel.clientHeight) {
        return
      }
      e.preventDefault()
    }

    window.addEventListener('keydown', onKeyDown)
    if (backdropEl) {
      backdropEl.addEventListener('touchmove', onBackdropTouchMove, { passive: false })
    }

    return () => {
      window.cancelAnimationFrame(focusRaf)
      window.removeEventListener('keydown', onKeyDown)
      if (backdropEl) {
        backdropEl.removeEventListener('touchmove', onBackdropTouchMove)
      }

      html.style.overflow = prevHtmlOverflow
      body.style.overflow = prevBodyOverflow
      body.style.paddingRight = prevBodyPaddingRight
      if (header) header.style.paddingRight = prevHeaderPaddingRight

      // Restore exact scroll position only when closing on the same route (never yank a newly navigated page)
      if (routeKeyRef.current === activeRouteAtLock && Math.abs(window.scrollY - savedScrollYRef.current) > 1) {
        window.scrollTo({ top: savedScrollYRef.current, behavior: 'instant' })
      }
      if (window.__omLenis && document.body.style.overflow !== 'hidden') {
        window.__omLenis.start()
      }

      if (restoreFocusRef.current) {
        restoreFocusRef.current = false
        toggleBtn?.focus()
      }
    }
  }, [menuOpen, closeMenu, routeKey])

  // Single Book Now URL shared by desktop & mobile buttons
  const bookUrl = buildWhatsAppUrl(
    settings.whatsapp,
    'Hi! I want to book OM Digital for my event.'
  )

  return (
    <header
      ref={headerRef}
      style={{
        paddingTop: 'env(safe-area-inset-top)',
        backgroundColor: menuOpen
          ? 'var(--bg)'
          : scrolled
            ? 'rgba(16, 16, 16, 0.9)'
            : 'transparent',
        borderBottomColor: menuOpen || scrolled ? 'var(--border)' : 'transparent',
      }}
      className={`fixed top-0 left-0 right-0 w-full z-50 border-b transition-[background-color,border-color] duration-300 ${scrolled && !menuOpen ? 'backdrop-blur-sm md:backdrop-blur-md' : ''
        }`}
    >
      <nav className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 md:h-auto md:py-4 flex items-center justify-between gap-2">

        {/* Logo */}
        <Link
          to="/"
          onClick={() => closeMenu(false)}
          className="flex items-center gap-2 sm:gap-2.5 group shrink-0 min-h-[44px] whitespace-nowrap"
        >
          <Camera className="text-[#F5E09D] w-6 h-6 md:w-7 md:h-7 shrink-0 group-hover:scale-110 transition-transform" />
          <span className="font-['Playfair_Display'] text-[clamp(1rem,4.5vw,1.25rem)] md:text-2xl font-bold gold-text tracking-wide whitespace-nowrap">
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

        {/* Desktop Book Now button (wrapped in hidden md:block so unlayered .btn-gold never shows on mobile) */}
        <div className="hidden md:block shrink-0">
          <a
            href={bookUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-gold text-sm shrink-0"
          >
            Book Now
          </a>
        </div>

        {/* Mobile hamburger -> X button (44x44 minimum touch target) */}
        <button
          ref={toggleBtnRef}
          type="button"
          className="md:hidden relative min-w-[44px] min-h-[44px] w-11 h-11 flex items-center justify-center rounded-lg shrink-0 cursor-pointer"
          style={{ color: 'var(--champagne)' }}
          onClick={() => {
            if (menuOpen) closeMenu(true)
            else setOpenRouteKey(routeKey)
          }}
          aria-label={menuOpen ? 'Close menu' : 'Open menu'}
          aria-expanded={menuOpen}
          aria-controls="mobile-nav-menu"
        >
          <span aria-hidden="true" className="relative w-6 h-5 flex flex-col justify-between">
            <span
              className="block h-[2px] w-full rounded-full origin-center transition-[transform,opacity] duration-[250ms] ease-out"
              style={{
                backgroundColor: 'currentColor',
                transform: menuOpen ? 'translateY(9px) rotate(45deg)' : 'translateY(0) rotate(0deg)',
              }}
            />
            <span
              className="block h-[2px] w-full rounded-full transition-opacity duration-[250ms] ease-out"
              style={{
                backgroundColor: 'currentColor',
                opacity: menuOpen ? 0 : 1,
              }}
            />
            <span
              className="block h-[2px] w-full rounded-full origin-center transition-[transform,opacity] duration-[250ms] ease-out"
              style={{
                backgroundColor: 'currentColor',
                transform: menuOpen ? 'translateY(-9px) rotate(-45deg)' : 'translateY(0) rotate(0deg)',
              }}
            />
          </span>
        </button>
      </nav>

      {/* Mobile menu portal at z-70 (above header 50, progress bar 55, WhatsApp 60, pinned scenes & mobile cursor glow) */}
      {typeof document !== 'undefined' && createPortal(
        <AnimatePresence>
          {menuOpen && (
            <motion.div
              ref={backdropRef}
              key="mobile-menu-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1, transition: { duration: 0.25, ease: 'easeOut' } }}
              exit={{ opacity: 0, transition: { duration: 0.25, ease: 'easeIn' } }}
              onClick={(e) => {
                if (e.target === e.currentTarget) closeMenu(true)
              }}
              style={{
                top: 'calc(64px + env(safe-area-inset-top))',
                backgroundColor: 'rgba(16, 16, 16, 0.72)',
              }}
              className="md:hidden fixed left-0 right-0 bottom-0 z-[70] flex flex-col items-stretch"
            >
              <motion.div
                ref={panelRef}
                id="mobile-nav-menu"
                role="dialog"
                aria-modal="true"
                aria-label="Mobile navigation"
                initial={{ opacity: 0, y: -16 }}
                animate={{
                  opacity: 1,
                  y: 0,
                  transition: { duration: 0.25, ease: [0.22, 1, 0.36, 1] },
                }}
                exit={{
                  opacity: 0,
                  y: -12,
                  transition: { duration: 0.25, ease: [0.4, 0, 1, 1] },
                }}
                style={{
                  backgroundColor: 'var(--bg)',
                  borderBottomColor: 'var(--border)',
                  paddingBottom: 'calc(1.75rem + env(safe-area-inset-bottom))',
                  willChange: 'transform, opacity',
                }}
                className="mobile-menu-panel w-full border-b px-5 pt-4 overflow-y-auto shadow-2xl"
                onClick={(e) => e.stopPropagation()}
              >
                <ul className="flex flex-col">
                  {NAV_LINKS.map(({ label, path }) => {
                    const isActive = location.pathname === path
                    return (
                      <li key={path}>
                        <Link
                          to={path}
                          onClick={() => closeMenu(false)}
                          style={{
                            color: isActive ? 'var(--champagne)' : 'var(--text)',
                            borderBottomColor: 'var(--border)',
                          }}
                          className="flex items-center min-h-[52px] font-['Poppins'] text-lg font-medium tracking-wide py-3 border-b transition-opacity hover:opacity-80"
                        >
                          {label}
                        </Link>
                      </li>
                    )
                  })}
                </ul>

                <div className="mt-8">
                  <a
                    href={bookUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => closeMenu(true)}
                    style={{
                      background: 'var(--gold-gradient)',
                      color: 'var(--bg)',
                      boxShadow: '0 8px 24px var(--glow)',
                    }}
                    className="w-full h-[52px] min-h-[52px] flex items-center justify-center rounded-full font-['Poppins'] text-base font-semibold tracking-wide transition-transform active:scale-[0.98]"
                  >
                    Book Now
                  </a>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>,
        document.body
      )}
    </header>
  )
}
