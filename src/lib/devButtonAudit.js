// src/lib/devButtonAudit.js — Development-only checker for covered or unclickable buttons/links.
// Imported dynamically only when import.meta.env.DEV is true, so Vite strips it from production builds.

function describeElement(el) {
  if (!el) return 'null'
  const tag = el.tagName ? el.tagName.toLowerCase() : 'node'
  const id = el.id ? `#${el.id}` : ''
  const cls =
    el.className && typeof el.className === 'string'
      ? '.' + el.className.trim().split(/\s+/).slice(0, 3).join('.')
      : ''
  const label = (el.getAttribute?.('aria-label') || el.textContent || '').trim().slice(0, 40)
  return `${tag}${id}${cls}${label ? ` ("${label}")` : ''}`
}

export function startDevButtonAudit() {
  if (typeof window === 'undefined' || !import.meta.env.DEV) return () => {}

  const warned = new Set()

  const scan = () => {
    if (document.hidden) return
    const loader = document.querySelector('[role="status"][aria-label="Loading OM DIGITAL"]')
    if (loader && getComputedStyle(loader).pointerEvents !== 'none') return
    if (document.querySelector('.lightbox-overlay')) return

    const controls = document.querySelectorAll('button, a[href], [role="button"]')
    const vw = window.innerWidth
    const vh = window.innerHeight

    controls.forEach((el) => {
      if (el.disabled || el.getAttribute('aria-disabled') === 'true') return
      const style = getComputedStyle(el)
      if (style.display === 'none' || style.visibility === 'hidden' || parseFloat(style.opacity || '1') <= 0.01) {
        return
      }
      const rect = el.getBoundingClientRect()
      if (rect.width < 2 || rect.height < 2) return
      const cx = rect.left + rect.width / 2
      const cy = rect.top + rect.height / 2
      if (cx < 0 || cy < 0 || cx > vw || cy > vh) return

      // Flag elements with pointer-events: none that look interactive
      if (style.pointerEvents === 'none') {
        const key = `pe:${describeElement(el)}`
        if (!warned.has(key)) {
          warned.add(key)
          console.warn(`[devButtonAudit] Interactive element has pointer-events: none -> ${describeElement(el)}`, el)
        }
        return
      }

      const topEl = document.elementFromPoint(cx, cy)
      if (topEl && topEl !== el && !el.contains(topEl)) {
        const key = `cov:${describeElement(el)}->${describeElement(topEl)}`
        if (!warned.has(key)) {
          warned.add(key)
          console.warn(
            `[devButtonAudit] Control ${describeElement(el)} is covered by ${describeElement(topEl)}`,
            { control: el, coveringElement: topEl }
          )
        }
      }
    })
  }

  const timerId = window.setInterval(scan, 2000)
  return () => {
    window.clearInterval(timerId)
    warned.clear()
  }
}
