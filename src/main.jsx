// src/main.jsx — React application entry point
import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App'
import './index.css'

if (import.meta.env.DEV) {
  let cancelled = false
  let stop = null
  import('./lib/devButtonAudit').then(({ startDevButtonAudit }) => {
    if (cancelled) return
    stop = startDevButtonAudit()
  })
  if (import.meta.hot) {
    import.meta.hot.dispose(() => {
      cancelled = true
      if (stop) stop()
    })
  }
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    {/* BrowserRouter enables client-side routing */}
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </React.StrictMode>,
)
