// scripts/summarize-button-audit.mjs — Aggregates Playwright audit JSON files into a comparison table
import fs from 'node:fs'
import path from 'node:path'

const dir = path.resolve(process.cwd(), process.argv[2] || 'test-results')
if (!fs.existsSync(dir)) {
  console.error(`Directory not found: ${dir}`)
  process.exit(1)
}

const files = fs.readdirSync(dir).filter((f) => f.startsWith('audit-') && f.endsWith('.json'))
const rows = new Map()
const errors = { console: [], page: [], network: [] }

for (const file of files) {
  const data = JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8'))
  if (data.consoleErrors?.length) errors.console.push(...data.consoleErrors.map((e) => `[${file}] ${e}`))
  if (data.pageErrors?.length) errors.page.push(...data.pageErrors.map((e) => `[${file}] ${e}`))
  if (data.failedRequests?.length) errors.network.push(...data.failedRequests.map((e) => `[${file}] ${e}`))

  for (const r of data.results || []) {
    const key = `${r.page} | ${r.section} | ${r.label}`
    if (!rows.has(key)) {
      rows.set(key, {
        page: r.page,
        section: r.section,
        label: r.label,
        desktop1920: '-',
        desktop1280: '-',
        mobile: '-',
        webkit: '-',
        kb: '-',
        notes: new Set(),
      })
    }
    const row = rows.get(key)
    const val = r.status === 'PASS' ? 'PASS' : 'FAIL'
    if (r.project === 'chromium-1920') row.desktop1920 = val
    else if (r.project === 'chromium-1280') row.desktop1280 = val
    else if (r.project === 'chromium-mobile') row.mobile = val
    else if (r.project === 'webkit-1280') row.webkit = val
    if (r.kbStatus && r.kbStatus !== 'SKIP') {
      if (row.kb === '-' || r.kbStatus !== 'PASS') row.kb = r.kbStatus
    }
    if (r.notes) row.notes.add(`${r.project}: ${r.notes}`)
  }
}

let passCount = 0
let failCount = 0
console.log('| Page | Section | Control | 1920 | 1280 | Mobile | WebKit | Keyboard | Notes / Cause |')
console.log('| --- | --- | --- | --- | --- | --- | --- | --- | --- |')
for (const row of rows.values()) {
  const anyFail = [row.desktop1920, row.desktop1280, row.mobile, row.webkit].includes('FAIL')
  if (anyFail) failCount += 1
  else passCount += 1
  console.log(
    `| ${row.page} | ${row.section} | ${row.label} | ${row.desktop1920} | ${row.desktop1280} | ${row.mobile} | ${row.webkit} | ${row.kb} | ${[...row.notes].join(' / ').replace(/\|/g, '\\|')} |`
  )
}
console.log(`\nSummary: ${passCount} passed all tested viewports, ${failCount} failed on at least one viewport.`)
console.log(`Console errors: ${errors.console.length}, Page errors: ${errors.page.length}, Failed network: ${errors.network.length}`)
if (errors.console.length) console.log('Console:', [...new Set(errors.console)].slice(0, 15))
if (errors.page.length) console.log('Page:', [...new Set(errors.page)].slice(0, 15))
if (errors.network.length) console.log('Network:', [...new Set(errors.network)].slice(0, 15))
