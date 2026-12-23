// src/pages/About.jsx — About Om Digital with Scroll-Drawn Timeline & Reviews
import React, { useState } from 'react'
import { motion } from 'framer-motion'
import { Star, ShieldCheck, Award, ChevronLeft, ChevronRight } from 'lucide-react'
import SectionHeading from '../components/SectionHeading'
import TiltCard from '../components/TiltCard'
import Footer from '../components/Footer'
import { HOW_I_WORK, RULES, REVIEWS } from '../data/sampleData'

export default function About() {
  const [currentReviewIdx, setCurrentReviewIdx] = useState(0)

  const nextReview = () => {
    setCurrentReviewIdx((prev) => (prev + 1) % REVIEWS.length)
  }

  const prevReview = () => {
    setCurrentReviewIdx((prev) => (prev - 1 + REVIEWS.length) % REVIEWS.length)
  }

  return (
    <div className="w-full bg-transparent min-h-screen text-[#F5F1E8] pt-28 font-['Poppins']">
      <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 md:py-16">

        {/* ────────────────── 1. OWNER & BRAND STORY ────────────────── */}
        <section className="mb-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            {/* Owner Photo */}
            <motion.div
              initial={{ opacity: 0, x: -40 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.8 }}
              className="lg:col-span-5"
            >
              <TiltCard>
                <div className="relative rounded-3xl overflow-hidden border-2 border-[#F5E09D]/30 shadow-2xl bg-[#161616] p-2">
                  <div className="rounded-2xl overflow-hidden aspect-[4/5] relative">
                    <img
                      src="https://images.unsplash.com/photo-1556157382-97eda2d62296?w=800"
                      alt="Om Digital Founder & Lead Photographer"
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#0A0A0A]/85 via-transparent to-transparent flex items-end p-6">
                      <div>
                        <p className="text-xs font-semibold text-[#F5E09D] tracking-widest uppercase">Founder & Creative Director</p>
                        <h3 className="font-['Playfair_Display'] text-2xl font-bold text-[#F5F1E8]">OM DIGITAL Studio</h3>
                      </div>
                    </div>
                  </div>
                </div>
              </TiltCard>
            </motion.div>

            {/* Story Description */}
            <motion.div
              initial={{ opacity: 0, x: 40 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.8 }}
              className="lg:col-span-7 space-y-6"
            >
              <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#161616] border border-[#F5E09D]/30 text-xs font-semibold text-[#F5E09D] uppercase">
                <Award size={16} />
                <span>Our Heritage & Passion</span>
              </div>

              <h1
                style={{ fontSize: 'clamp(2.25rem, 4.5vw, 3.75rem)' }}
                className="font-['Playfair_Display'] font-black text-[#F5F1E8] leading-tight"
              >
                Preserving Human Emotion in <span className="gold-text">Cinematic Glory</span>
              </h1>

              <p className="text-[#A8A29A] text-base sm:text-lg leading-relaxed">
                Welcome to <strong className="text-[#F5F1E8]">OM DIGITAL</strong>. With years of experience behind high-end lenses and lighting rigs, we specialize in telling stories that words cannot express. Whether it is the tearful joy of a bride, the high-energy beats of a music video shoot, or the serenity of an invitation card, we pour passion into every frame.
              </p>

              <p className="text-[#A8A29A] text-base sm:text-lg leading-relaxed">
                Our philosophy is simple: we do not just take pictures; we capture how that unforgettable day <em>felt</em>. Using the latest cinema-grade 4K equipment, color grading suites, and drone cinematography, our goal is to deliver memories that your family will treasure across generations.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-white/10 text-center">
                <div className="p-5 rounded-xl bg-[#161616] border border-white/5">
                  <p className="font-['Playfair_Display'] text-3xl font-bold gold-text">500+</p>
                  <p className="text-sm text-[#A8A29A] mt-1">Events Captured</p>
                </div>
                <div className="p-5 rounded-xl bg-[#161616] border border-white/5">
                  <p className="font-['Playfair_Display'] text-3xl font-bold gold-text">100%</p>
                  <p className="text-sm text-[#A8A29A] mt-1">Satisfied Clients</p>
                </div>
                <div className="p-5 rounded-xl bg-[#161616] border border-white/5">
                  <p className="font-['Playfair_Display'] text-3xl font-bold gold-text">4K HDR</p>
                  <p className="text-sm text-[#A8A29A] mt-1">Cinema Equipment</p>
                </div>
              </div>
            </motion.div>
          </div>
        </section>

        {/* ────────────────── 2. HOW I WORK (SCROLL-DRAWN TIMELINE) ────────────────── */}
        <section className="mb-24">
          <SectionHeading
            title="How I Work"
            subtitle="A clear, transparent 5-step journey from initial hello to final delivery."
          />

          <div className="relative">
            {/* Animated drawing timeline bar on desktop */}
            <div className="hidden lg:block absolute top-1/2 left-4 right-4 h-1 bg-white/10 -translate-y-6 rounded-full overflow-hidden">
              <motion.div
                initial={{ scaleX: 0 }}
                whileInView={{ scaleX: 1 }}
                viewport={{ once: true }}
                transition={{ duration: 1.5, ease: 'easeInOut' }}
                className="h-full bg-gradient-to-r from-[#F5E09D] via-[#f9edb6] to-[#F5E09D] origin-left"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-6 relative z-10">
              {HOW_I_WORK.map((item, idx) => (
                <motion.div
                  key={item.step}
                  initial={{ opacity: 0, y: 35 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.6, delay: idx * 0.2 }}
                >
                  <div className="glass-card p-6 rounded-2xl border border-[#F5E09D]/20 h-full flex flex-col justify-between hover:border-[#F5E09D]/60 transition-all text-center group">
                    <div>
                      <div className="w-12 h-12 rounded-full bg-gradient-to-tr from-[#F5E09D] to-[#f9edb6] text-[#0A0A0A] font-bold text-lg flex items-center justify-center mx-auto mb-4 shadow-lg shadow-[#F5E09D]/25 group-hover:scale-110 transition-transform">
                        {item.step}
                      </div>
                      <h4 className="font-['Playfair_Display'] text-xl font-bold text-[#F5F1E8] mb-2">
                        {item.title}
                      </h4>
                      <p className="text-sm text-[#A8A29A] leading-relaxed">
                        {item.desc}
                      </p>
                    </div>
                  </div>
                </motion.div>
              ))}
            </div>
          </div>
        </section>

        {/* ────────────────── 3. RULES & REGULATIONS ────────────────── */}
        <section id="rules" className="mb-24">
          <SectionHeading
            title="My Rules & Regulations"
            subtitle="Clear policies ensure flawless execution and mutual trust for every project."
          />

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8">
            {RULES.map((rule, idx) => (
              <motion.div
                key={rule.title}
                initial={{ opacity: 0, y: 25 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.5, delay: idx * 0.1 }}
                className="glass-card p-6 sm:p-8 rounded-2xl border border-white/10 hover:border-[#F5E09D]/40 transition-colors"
              >
                <div className="flex items-start gap-4">
                  <div className="w-10 h-10 rounded-lg bg-[#F5E09D]/10 text-[#F5E09D] flex items-center justify-center shrink-0 mt-0.5">
                    <ShieldCheck size={24} />
                  </div>
                  <div>
                    <h4 className="font-['Playfair_Display'] text-lg font-bold text-[#F5F1E8] mb-1.5">
                      {rule.title}
                    </h4>
                    <p className="text-sm text-[#A8A29A] leading-relaxed">
                      {rule.desc}
                    </p>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        </section>

        {/* ────────────────── 4. CLIENT REVIEWS SLIDER ────────────────── */}
        <section className="mb-12">
          <SectionHeading
            title="Client Testimonials"
            subtitle="Words of appreciation from families and creators who trusted OM DIGITAL."
          />

          <motion.div
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.7 }}
            className="max-w-3xl mx-auto"
          >
            <TiltCard>
              <div className="glass-card p-8 sm:p-12 rounded-3xl border border-[#F5E09D]/30 text-center relative shadow-2xl">
                <div className="flex justify-center gap-1.5 mb-6">
                  {[...Array(REVIEWS[currentReviewIdx].stars)].map((_, i) => (
                    <Star key={i} size={24} className="text-[#F5E09D] fill-[#F5E09D]" />
                  ))}
                </div>

                <p className="font-['Playfair_Display'] text-xl sm:text-2xl text-[#F5F1E8] italic leading-relaxed mb-8">
                  "{REVIEWS[currentReviewIdx].text}"
                </p>

                <div>
                  <h4 className="font-bold text-[#F5F1E8] text-lg">
                    {REVIEWS[currentReviewIdx].name}
                  </h4>
                  <p className="text-xs text-[#F5E09D] uppercase tracking-wider font-semibold mt-0.5">
                    {REVIEWS[currentReviewIdx].event} Client
                  </p>
                </div>

                <div className="flex justify-center items-center gap-4 mt-8 pt-6 border-t border-white/10">
                  <button
                    onClick={prevReview}
                    className="w-12 h-12 rounded-full bg-[#161616] border border-white/10 flex items-center justify-center hover:bg-[#F5E09D] hover:text-[#0A0A0A] transition-all"
                    aria-label="Previous Review"
                  >
                    <ChevronLeft size={24} />
                  </button>

                  <div className="flex gap-1.5">
                    {REVIEWS.map((_, i) => (
                      <button
                        key={i}
                        onClick={() => setCurrentReviewIdx(i)}
                        className={`h-2.5 rounded-full transition-all ${
                          currentReviewIdx === i ? 'bg-[#F5E09D] w-7' : 'bg-white/20 w-2.5'
                        }`}
                        aria-label={`Go to review ${i + 1}`}
                      />
                    ))}
                  </div>

                  <button
                    onClick={nextReview}
                    className="w-12 h-12 rounded-full bg-[#161616] border border-white/10 flex items-center justify-center hover:bg-[#F5E09D] hover:text-[#0A0A0A] transition-all"
                    aria-label="Next Review"
                  >
                    <ChevronRight size={24} />
                  </button>
                </div>
              </div>
            </TiltCard>
          </motion.div>
        </section>

      </div>

      <Footer />
    </div>
  )
}
