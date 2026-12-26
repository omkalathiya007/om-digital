// src/App.jsx — Root component: Background3D canvas + Lenis smooth scroll + Routes
import React, { Suspense, lazy } from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'
import { MotionConfig } from 'framer-motion'
import Navbar from './components/Navbar'
import WhatsAppButton from './components/WhatsAppButton'
import LoadingSpinner from './components/LoadingSpinner'
import SmoothScroll from './components/SmoothScroll'
import Background3D from './components/Background3D'
import MouseSpotlight from './components/MouseSpotlight'
import { StartupProvider } from './lib/StartupContext'

// Lazy-load pages so only the current page JS is downloaded
const Home = lazy(() => import('./pages/Home'))
const Gallery = lazy(() => import('./pages/Gallery'))

// Admin pages
const AdminLogin = lazy(() => import('./admin/AdminLogin'))
const AdminDashboard = lazy(() => import('./admin/AdminDashboard'))

import { useAuth } from './admin/useAuth'

function ProtectedRoute({ children }) {
  const { user, isAdmin, loading } = useAuth()
  if (loading) return <LoadingSpinner />
  if (!user || !isAdmin) return <Navigate to="/admin" replace />
  return children
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <StartupProvider>
      <SmoothScroll>
        <MouseSpotlight />
      {/*
        Fixed 3D background visible on every public page.
        Hidden on /admin routes via inline conditional below.
      */}
      <Routes>
        {/* Don't show 3D on admin pages (keep them clean / fast) */}
        <Route path="/admin/*" element={null} />
        <Route path="*" element={<Background3D />} />
      </Routes>

      {/* Sticky Navbar (hidden on admin) */}
      <Routes>
        <Route path="/admin/*" element={null} />
        <Route path="*" element={<Navbar />} />
      </Routes>

      {/* Page content */}
      <Suspense fallback={<LoadingSpinner />}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/gallery" element={<Gallery />} />
          <Route path="/cards" element={<Navigate to="/" replace />} />
          <Route path="/cards/*" element={<Navigate to="/" replace />} />
          <Route path="/about" element={<Navigate to="/" replace />} />
          <Route path="/about/*" element={<Navigate to="/" replace />} />

          <Route path="/admin" element={<AdminLogin />} />
          <Route path="/admin/dashboard" element={
            <ProtectedRoute><AdminDashboard /></ProtectedRoute>
          } />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>

      {/* Floating WhatsApp button (hidden on admin) */}
      <Routes>
        <Route path="/admin/*" element={null} />
        <Route path="*" element={<WhatsAppButton />} />
      </Routes>
      </SmoothScroll>
      </StartupProvider>
    </MotionConfig>
  )
}
