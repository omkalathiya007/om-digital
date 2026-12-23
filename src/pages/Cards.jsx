// src/pages/Cards.jsx — Invitation & Memorial Cards with 3D Flip & Tilt Scroll-In
import React, { useState } from 'react'
import { motion } from 'framer-motion'
import { MessageSquare, Sparkles, Send, HeartHandshake } from 'lucide-react'
import SectionHeading from '../components/SectionHeading'
import TiltCard from '../components/TiltCard'
import Footer from '../components/Footer'
import { CARDS, BUSINESS } from '../data/sampleData'

const CARD_TABS = [
  { id: 'Animation', label: 'Animation Cards', icon: '✨', desc: 'Modern animated invitations with music & motion graphics.' },
  { id: 'Normal', label: 'Normal Cards', icon: '💌', desc: 'Elegant traditional and printed invitations for all events.' },
  { id: 'Death', label: 'Death / Memorial', icon: '🕊️', desc: 'Respectful, serene, and calm memorial & condolence cards.' },
]

export default function Cards() {
  const [activeTab, setActiveTab] = useState('Animation')

  const filteredCards = CARDS.filter(c => c.type.toLowerCase() === activeTab.toLowerCase())

  const getWhatsAppLink = (card) => {
    const text = encodeURIComponent(
      `Hello OM DIGITAL! I would like to order this card:\n` +
      `• Category: ${card.type} Card\n` +
      `• Design: ${card.title}\n` +
      `• Pricing: ${card.price}\n\n` +
      `Please let me know how we can proceed with customization.`
    )
    return `https://wa.me/${BUSINESS.whatsapp}?text=${text}`
  }

  return (
    <div className="w-full bg-transparent min-h-screen text-[#F5F1E8] pt-28">
      <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 md:py-16">

        <SectionHeading
          title="Invitation & Memorial Cards"
          subtitle="Thoughtfully crafted digital animations, classic printed invitations, and dignified memorial tributes."
        />

        {/* Tabs Bar */}
        <div className="flex flex-wrap justify-center gap-3 mb-8">
          {CARD_TABS.map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2.5 px-6 py-3.5 rounded-2xl text-sm sm:text-base font-semibold transition-all ${activeTab === tab.id
                  ? tab.id === 'Death'
                    ? 'bg-slate-700 text-[#F5F1E8] shadow-lg border border-slate-500'
                    : 'bg-gradient-to-r from-[#F5E09D] to-[#f9edb6] text-[#0A0A0A] shadow-lg shadow-[#F5E09D]/25'
                  : 'bg-[#161616] text-[#A8A29A] border border-white/10 hover:border-[#F5E09D]/40 hover:text-[#F5F1E8]'
                }`}
            >
              <span>{tab.icon}</span>
              <span>{tab.label}</span>
            </button>
          ))}
        </div>

        {/* Current Tab Description */}
        <div className="text-center mb-12">
          <p className="text-base text-[#A8A29A] font-['Poppins'] max-w-2xl mx-auto">
            {CARD_TABS.find(t => t.id === activeTab)?.desc}
          </p>
        </div>

        {/* Respectful Banner for Death Cards */}
        {activeTab === 'Death' && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="max-w-2xl mx-auto mb-10 p-4 rounded-xl bg-[#161616] border border-slate-700/60 text-center text-slate-300 text-sm flex items-center justify-center gap-3"
          >
            <HeartHandshake size={24} className="text-slate-400 shrink-0" />
            <span>
              Crafted with heartfelt dignity and respect to commemorate and honor the eternal memory of departed souls.
            </span>
          </motion.div>
        )}

        {/* Cards Grid with 3D Flip/Tilt Reveal */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8 perspective-[1200px]">
          {filteredCards.map((card, idx) => (
            <motion.div
              key={card.id}
              initial={{ opacity: 0, rotateX: 25, y: 40, scale: 0.95 }}
              whileInView={{ opacity: 1, rotateX: 0, y: 0, scale: 1 }}
              viewport={{ once: true, margin: '-50px' }}
              transition={{ duration: 0.6, delay: (idx % 3) * 0.15 }}
              className="h-full"
            >
              <TiltCard className="w-full h-full">
                <div
                  className={`group glass-card w-full overflow-hidden rounded-2xl border transition-all h-full flex flex-col justify-between ${activeTab === 'Death'
                      ? 'border-slate-700/50 hover:border-slate-400 bg-slate-950/40'
                      : 'border-[#F5E09D]/20 hover:border-[#F5E09D]/60'
                    }`}
                >
                  <div className="relative h-64 overflow-hidden bg-[#0A0A0A]/40">
                    <img
                      src={card.preview}
                      alt={card.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      loading="lazy"
                    />
                    <div className="absolute top-3 right-3">
                      <span className="px-3.5 py-1 rounded-full text-xs font-semibold bg-[#0A0A0A]/80 backdrop-blur-md border border-[#F5E09D]/30 text-[#F5E09D]">
                        {card.price}
                      </span>
                    </div>
                  </div>

                  <div className="p-6 flex flex-col flex-grow justify-between">
                    <div>
                      <h3 className="font-['Playfair_Display'] text-xl font-bold text-[#F5F1E8] mb-2">
                        {card.title}
                      </h3>
                      <p className="text-sm text-[#A8A29A] mb-6 font-['Poppins']">
                        Full customization of names, photos, music, dates, and venue coordinates included.
                      </p>
                    </div>

                    <a
                      href={getWhatsAppLink(card)}
                      target="_blank"
                      rel="noreferrer"
                      className={`w-full py-3.5 px-4 rounded-xl font-semibold text-sm sm:text-base flex items-center justify-center gap-2 transition-all min-h-[48px] ${activeTab === 'Death'
                          ? 'bg-slate-700 hover:bg-slate-600 text-[#F5F1E8]'
                          : 'btn-green'
                        }`}
                    >
                      <MessageSquare size={20} />
                      <span>Order on WhatsApp</span>
                    </a>
                  </div>
                </div>
              </TiltCard>
            </motion.div>
          ))}
        </div>

        {/* Custom Request Banner */}
        <div className="mt-16 glass-card p-8 sm:p-10 rounded-2xl border border-[#F5E09D]/30 text-center max-w-3xl mx-auto">
          <Sparkles className="w-8 h-8 text-[#F5E09D] mx-auto mb-3" />
          <h3 className="font-['Playfair_Display'] text-2xl sm:text-3xl font-bold text-[#F5F1E8] mb-3">
            Need a 100% Bespoke Custom Design?
          </h3>
          <p className="text-[#A8A29A] text-base mb-6 max-w-xl mx-auto font-['Poppins']">
            Have a unique theme, song, or specific physical paper stock in mind? We design custom templates tailored to your exact vision.
          </p>
          <a
            href={`https://wa.me/${BUSINESS.whatsapp}?text=Hi OM DIGITAL, I want a custom-designed card tailored for my special event.`}
            target="_blank"
            rel="noreferrer"
            className="btn-green inline-flex"
          >
            <span>Chat for Custom Card</span>
            <Send size={20} />
          </a>
        </div>
      </div>

      <Footer />
    </div>
  )
}
