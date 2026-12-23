// scripts/check-colors.mjs — Fails if old mint/teal hex codes, teal/emerald/green classes, or bg-white appear in src/.
import fs from 'node:fs'
import path from 'node:path'

const SRC_DIR = path.resolve(process.cwd(), 'src')
const FORBIDDEN_PATTERNS = [
  { name: 'Mint/Teal hex code', regex: /#(E8FFF5|B5F5DB|6DE7C1|2EC7A4|14A085|0D6E5D|063B33|03221D)\b/i },
  { name: 'Tailwind teal/emerald/green class', regex: /\b(?:bg|text|border|ring|from|via|to|shadow)-(?:teal|emerald|green)(?:-\d{2,3})?(?:\/\d{1,3})?\b/ },
  { name: 'Solid bg-white class', regex: /\bbg-white(?![\w/])/ },
]

function walk(dir, files = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      walk(full, files)
    } else if (/\.(js|jsx|ts|tsx|css)$/.test(entry.name)) {
      files.push(full)
    }
  }
  return files
}

const files = walk(SRC_DIR)
const violations = []

for (const file of files) {
  const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/)
  lines.forEach((line, idx) => {
    for (const { name, regex } of FORBIDDEN_PATTERNS) {
      if (regex.test(line)) {
        violations.push(`${path.relative(process.cwd(), file)}:${idx + 1} [${name}] ${line.trim()}`)
      }
    }
  })
}

if (violations.length > 0) {
  console.error('Color check failed! Forbidden colors found:\n')
  console.error(violations.join('\n'))
  process.exit(1)
}

console.log(`Color check passed across ${files.length} files in src/.`)
