// src/pages/Home.jsx — Homepage with Scroll-Driven 3D Canvas, Scroll Indicator, Staggered Services & Depth Photos
import React, { useState } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ArrowRight, Phone, MessageSquare, Mail, MapPin, CheckCircle, Send, Sparkles } from 'lucide-react'
import SectionHeading from '../components/SectionHeading'
import CoverflowCarousel from '../components/CoverflowCarousel'
import CinematicServices from '../components/CinematicServices'
import Footer from '../components/Footer'
import { BUSINESS, PHOTOS } from '../data/sampleData'

export default function Home() {
  const [formSubmitted, setFormSubmitted] = useState(false)
  const [formData, setFormData] = useState({
    name: '',
    phone: '',
    eventType: 'Wedding',
    eventDate: '',
    message: ''
  })

  const showcasePhotos = PHOTOS.slice(0, 5)

  const handleInputChange = (e) => {
    const { name, value } = e.target
    setFormData(prev => ({ ...prev, [name]: value }))
  }

  const handleFormSubmit = (e) => {
    e.preventDefault()
    const text = encodeURIComponent(
      `Hello OM DIGITAL! New Enquiry:\n` +
      `• Name: ${formData.name}\n` +
      `• Phone: ${formData.phone}\n` +
      `• Event: ${formData.eventType}\n` +
      `• Date: ${formData.eventDate || 'Not specified'}\n` +
      `• Note: ${formData.message || 'None'}`
    )
    window.open(`https://wa.me/${BUSINESS.whatsapp}?text=${text}`, '_blank')
    setFormSubmitted(true)
  }

  return (
    <div className="w-full bg-transparent min-h-screen text-[#F5F1E8] relative">
      {/* Background3D is mounted globally in App.jsx — no extra canvas here */}

      {/* ────────────────── 1. HERO SECTION ────────────────── */}
      <section className="relative w-full min-h-screen flex flex-col items-center justify-center py-24 z-10">
        <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center flex flex-col items-center justify-center">
          {/* Badge */}
          <motion.div
            initial={{ opacity: 0, scale: 0.85, y: -10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.8 }}
            className="inline-flex items-center gap-2.5 px-5 py-2 rounded-full bg-[#161616]/80 border border-[#F5E09D]/40 backdrop-blur-md mb-8"
          >
            <Sparkles size={18} className="text-[#F5E09D]" />
            <span className="text-xs sm:text-sm tracking-widest text-[#F5E09D] uppercase font-semibold">
              Master-Crafted Visual Arts
            </span>
          </motion.div>

          {/* Heading with Fluid Typography */}
          <motion.h1
            initial={{ opacity: 0, y: 30, filter: 'blur(8px)' }}
            animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
            transition={{ duration: 1, delay: 0.2 }}
            style={{ fontSize: 'clamp(3rem, 8vw, 7rem)' }}
            className="font-['Playfair_Display'] font-black tracking-tight mb-6 leading-[1.05]"
          >
            <span className="gold-text">OM DIGITAL</span>
          </motion.h1>

          {/* Tagline */}
          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.5 }}
            className="text-base sm:text-xl lg:text-2xl text-[#F5F1E8]/85 font-light max-w-2xl mx-auto mb-12 font-['Poppins'] leading-relaxed"
          >
            {BUSINESS.tagline}
          </motion.p>

          {/* Action Buttons */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.7 }}
            className="flex flex-col sm:flex-row items-center justify-center gap-4 w-full sm:w-auto"
          >
            <Link to="/gallery" className="btn-gold w-full sm:w-auto">
              <span>View Gallery</span>
              <ArrowRight size={24} />
            </Link>
            <a href="#services" className="btn-ghost w-full sm:w-auto">
              <span>Explore Services</span>
            </a>
          </motion.div>
        </div>
      </section>

      {/* ────────────────── 2. 3D COVERFLOW CAROUSEL ────────────────── */}
      <CoverflowCarousel photos={showcasePhotos} />

      {/* ────────────────── 3. CINEMATIC SERVICES SECTION ────────────────── */}
      <CinematicServices />

      {/* ────────────────── 4. CONTACT & ENQUIRY SECTION ────────────────── */}
      <section id="contact" className="w-full py-16 md:py-24 relative z-10 backdrop-blur-[2px]">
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
                    href={`tel:${BUSINESS.phone}`}
                    className="flex items-center gap-4 p-3.5 rounded-xl bg-[#161616] hover:bg-white/5 border border-white/5 transition-colors group"
                  >
                    <div className="w-12 h-12 rounded-lg bg-[#F5E09D]/10 text-[#F5E09D] flex items-center justify-center shrink-0">
                      <Phone size={24} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs text-[#A8A29A]">Call Us Directly</p>
                      <p className="text-[#F5F1E8] font-semibold group-hover:text-[#F5E09D] transition-colors truncate">
                        {BUSINESS.phone}
                      </p>
                    </div>
                  </a>

                  <a
                    href={`https://wa.me/${BUSINESS.whatsapp}?text=Hi! I want to enquire about OM Digital services.`}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-4 p-3.5 rounded-xl bg-[#161616] hover:bg-white/5 border border-white/5 transition-colors group"
                  >
                    <div className="w-12 h-12 rounded-lg bg-[#219E10]/15 text-[#219E10] flex items-center justify-center shrink-0">
                      <MessageSquare size={24} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs text-[#A8A29A]">WhatsApp Direct Chat</p>
                      <p className="text-[#F5F1E8] font-semibold group-hover:text-[#219E10] transition-colors truncate">
                        +{BUSINESS.whatsapp}
                      </p>
                    </div>
                  </a>

                  <a
                    href={`mailto:${BUSINESS.email}`}
                    className="flex items-center gap-4 p-3.5 rounded-xl bg-[#161616] hover:bg-white/5 border border-white/5 transition-colors group"
                  >
                    <div className="w-12 h-12 rounded-lg bg-[#F5E09D]/10 text-[#F5E09D] flex items-center justify-center shrink-0">
                      <Mail size={24} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs text-[#A8A29A]">Official Email</p>
                      <p className="text-[#F5F1E8] font-semibold group-hover:text-[#F5E09D] transition-colors truncate">
                        {BUSINESS.email}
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
                        {BUSINESS.address}
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Responsive Google Maps Embed — minimum 400px tall */}
              <div className="glass-card overflow-hidden rounded-2xl min-h-[400px] h-[400px] border border-[#F5E09D]/20 relative">
                <iframe
                  title="OM Digital Studio Location"
                  src="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d15082.909675204135!2d72.8258!3d19.0760!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x3be7c6306644edc1%3A0x5da4ed8f8d648c69!2sMumbai%2C%20Maharashtra!5e0!3m2!1sen!2sin!4v1620000000000!5m2!1sen!2sin"
                  width="100%"
                  height="100%"
                  style={{ border: 0, filter: 'invert(90%) hue-rotate(180deg)' }}
                  allowFullScreen=""
                  loading="lazy"
                />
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
                      Your enquiry has been formatted and redirected to our official WhatsApp chat for immediate confirmation.
                    </p>
                    <button
                      onClick={() => setFormSubmitted(false)}
                      className="btn-gold text-sm mt-4"
                    >
                      Send Another Enquiry
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleFormSubmit} className="space-y-5 font-['Poppins']">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                      <div>
                        <label className="block text-xs font-medium text-[#A8A29A] mb-2 uppercase tracking-wider">
                          Your Full Name *
                        </label>
                        <input
                          type="text"
                          name="name"
                          required
                          value={formData.name}
                          onChange={handleInputChange}
                          placeholder="e.g. Ramesh Patel"
                          className="w-full px-4 py-3.5 rounded-xl bg-[#161616] border border-white/10 text-[#F5F1E8] placeholder:text-[#A8A29A]/60 focus:outline-none focus:border-[#F5E09D] transition-colors"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#A8A29A] mb-2 uppercase tracking-wider">
                          Phone / WhatsApp Number *
                        </label>
                        <input
                          type="tel"
                          name="phone"
                          required
                          value={formData.phone}
                          onChange={handleInputChange}
                          placeholder="e.g. +91 98765 43210"
                          className="w-full px-4 py-3.5 rounded-xl bg-[#161616] border border-white/10 text-[#F5F1E8] placeholder:text-[#A8A29A]/60 focus:outline-none focus:border-[#F5E09D] transition-colors"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                      <div>
                        <label className="block text-xs font-medium text-[#A8A29A] mb-2 uppercase tracking-wider">
                          Event Type
                        </label>
                        <select
                          name="eventType"
                          value={formData.eventType}
                          onChange={handleInputChange}
                          className="w-full px-4 py-3.5 rounded-xl bg-[#161616] border border-white/10 text-[#F5F1E8] focus:outline-none focus:border-[#F5E09D] transition-colors"
                        >
                          <option value="Wedding">Wedding Shoot</option>
                          <option value="Song Shoot">Song / Music Video Shoot</option>
                          <option value="Engagement">Engagement / Pre-Wedding</option>
                          <option value="Baby Shower">Baby Shower / Maternity</option>
                          <option value="Invitation Cards">Custom Invitation Cards</option>
                          <option value="Other">Other Event</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#A8A29A] mb-2 uppercase tracking-wider">
                          Event Date (Approx)
                        </label>
                        <input
                          type="date"
                          name="eventDate"
                          value={formData.eventDate}
                          onChange={handleInputChange}
                          className="w-full px-4 py-3.5 rounded-xl bg-[#161616] border border-white/10 text-[#F5F1E8] focus:outline-none focus:border-[#F5E09D] transition-colors"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-[#A8A29A] mb-2 uppercase tracking-wider">
                        Message / Special Requests
                      </label>
                      <textarea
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
                      className="btn-green w-full justify-center py-4 text-base"
                    >
                      <Send size={24} />
                      <span>Submit & Chat on WhatsApp</span>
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
