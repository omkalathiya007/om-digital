// src/main.jsx — React application entry point
import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App'
import './index.css'

if (import.meta.env.DEV) {
  import('./lib/devButtonAudit').then(({ startDevButtonAudit }) => {
    const stop = startDevButtonAudit()
    if (import.meta.hot) {
      import.meta.hot.dispose(stop)
    }
  })
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    {/* BrowserRouter enables client-side routing */}
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </React.StrictMode>,
)
