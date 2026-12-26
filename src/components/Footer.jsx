// src/components/Footer.jsx — Site footer with clean custom SVGs for social brands
import React, { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { Camera, Phone, Mail, MapPin, Heart } from 'lucide-react'
import { getBusinessSettings, subscribeBusinessSettings } from '../lib/settingsStore'
import { buildTelUrl, buildMailtoUrl } from '../lib/links'

function InstagramIcon({ size = 18 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
      <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
    </svg>
  )
}

function FacebookIcon({ size = 18 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" />
    </svg>
  )
}

function YoutubeIcon({ size = 18 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M2.5 17a24.12 24.12 0 0 1 0-10 2 2 0 0 1 1.4-1.4 49.56 49.56 0 0 1 16.2 0A2 2 0 0 1 21.5 7a24.12 24.12 0 0 1 0 10 2 2 0 0 1-1.4 1.4 49.55 49.55 0 0 1-16.2 0A2 2 0 0 1 2.5 17" />
      <polygon points="10 15 15 12 10 9 10 15" />
    </svg>
  )
}

const CURRENT_YEAR = new Date().getFullYear()

export default function Footer() {
  const [settings, setSettings] = useState(getBusinessSettings)

  useEffect(() => subscribeBusinessSettings(setSettings), [])

  return (
    <footer className="relative z-10 w-full bg-[#0A0A0A] border-t border-[#F5E09D]/15 pt-16 pb-8 font-['Poppins'] text-[#A8A29A]">
      <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-10 mb-12">
          {/* Brand Col */}
          <div className="space-y-4">
            <Link to="/" className="inline-flex items-center gap-2.5 group min-h-[44px]">
              <Camera className="text-[#F5E09D] w-7 h-7 group-hover:scale-110 transition-transform" />
              <span className="font-['Playfair_Display'] text-2xl font-bold gold-text">
                OM DIGITAL
              </span>
            </Link>
            <p className="text-sm sm:text-base text-[#A8A29A] leading-relaxed">
              {settings.tagline}. Making your milestone moments timeless through master-crafted photography and cinematic videography.
            </p>
            <div className="flex gap-4 pt-2">
              {settings.instagram && (
                <a
                  href={settings.instagram}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="OM DIGITAL on Instagram"
                  className="w-11 h-11 rounded-full bg-[#161616] border border-[#F5E09D]/20 flex items-center justify-center text-[#A8A29A] hover:text-[#F5E09D] hover:border-[#F5E09D]/60 transition-colors"
                >
                  <InstagramIcon size={20} />
                </a>
              )}
              {settings.facebook && (
                <a
                  href={settings.facebook}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="OM DIGITAL on Facebook"
                  className="w-11 h-11 rounded-full bg-[#161616] border border-[#F5E09D]/20 flex items-center justify-center text-[#A8A29A] hover:text-[#F5E09D] hover:border-[#F5E09D]/60 transition-colors"
                >
                  <FacebookIcon size={20} />
                </a>
              )}
              {settings.youtube && (
                <a
                  href={settings.youtube}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="OM DIGITAL on YouTube"
                  className="w-11 h-11 rounded-full bg-[#161616] border border-[#F5E09D]/20 flex items-center justify-center text-[#A8A29A] hover:text-[#F5E09D] hover:border-[#F5E09D]/60 transition-colors"
                >
                  <YoutubeIcon size={20} />
                </a>
              )}
            </div>
          </div>

          {/* Quick Links */}
          <div>
            <h4 className="font-['Playfair_Display'] text-xl font-semibold text-[#F5F1E8] mb-4">Quick Links</h4>
            <ul className="space-y-1 sm:space-y-2.5 text-sm sm:text-base">
              <li><Link to="/" className="inline-flex items-center min-h-[44px] sm:min-h-0 hover:text-[#F5E09D] transition-colors">Home</Link></li>
              <li><Link to="/gallery" className="inline-flex items-center min-h-[44px] sm:min-h-0 hover:text-[#F5E09D] transition-colors">Photo & Video Gallery</Link></li>
            </ul>
          </div>

          {/* Services */}
          <div>
            <h4 className="font-['Playfair_Display'] text-xl font-semibold text-[#F5F1E8] mb-4">Services</h4>
            <ul className="space-y-2.5 text-sm sm:text-base">
              <li>Wedding Photography & Films</li>
              <li>Song & Music Video Shoot</li>
              <li>Engagement & Pre-Wedding</li>
              <li>Baby Shower & Maternity</li>
            </ul>
          </div>

          {/* Contact Details */}
          <div>
            <h4 className="font-['Playfair_Display'] text-xl font-semibold text-[#F5F1E8] mb-4">Contact Info</h4>
            <ul className="space-y-2 sm:space-y-3 text-sm sm:text-base">
              <li className="flex items-start gap-3">
                <MapPin className="text-[#F5E09D] shrink-0 mt-1" size={20} />
                <span>{settings.address}</span>
              </li>
              <li className="flex items-center gap-3">
                <Phone className="text-[#F5E09D] shrink-0" size={20} />
                <a href={buildTelUrl(settings.phone) || undefined} className="inline-flex items-center min-h-[44px] sm:min-h-0 hover:text-[#F5E09D] transition-colors min-w-0 break-words">{settings.phone}</a>
              </li>
              <li className="flex items-center gap-3">
                <Mail className="text-[#F5E09D] shrink-0" size={20} />
                <a href={buildMailtoUrl(settings.email) || undefined} className="inline-flex items-center min-h-[44px] sm:min-h-0 hover:text-[#F5E09D] transition-colors min-w-0 break-all">{settings.email}</a>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="pt-8 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-[#A8A29A]">
          <p>© {CURRENT_YEAR} OM DIGITAL. All rights reserved.</p>
          <p className="flex items-center gap-1.5">
            Crafted with <Heart size={15} className="text-[#F5E09D] fill-[#F5E09D]" /> for unforgettable celebrations
          </p>
        </div>
      </div>
    </footer>
  )
}
