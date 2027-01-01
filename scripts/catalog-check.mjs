// Reads the official pages in data/catalog-sources.json and reports what changed since the
// last recorded look: new branch pages of a studio chain, new dates on a festival site.
// It stores only links and date strings, never page text or images. A person checks the
// page before anything is added to the catalog (a new file in migrations/).
//   node scripts/catalog-check.mjs            report
//   node scripts/catalog-check.mjs --update   report and record what is there now
import { appendFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const AGENT = 'catalog-check'
const DATES = /20[2-9]\d\s*(?:年\s*\d{1,2}\s*月\s*\d{1,2}\s*日|[./]\s*\d{1,2}\s*[./]\s*\d{1,2})/g

/** The branch links or dates on a page, without repeats, in a stable order. */
export function extract(html, source) {
  const found = html.match(source.kind === 'studios' ? new RegExp(source.match, 'g') : DATES) ?? []
  return [...new Set(found.map((x) => x.replace(/\s/g, '')))].sort()
}

export function changes(before, now) {
  return { added: now.filter((x) => !before.includes(x)), removed: before.filter((x) => !now.includes(x)) }
}

/** Whether robots.txt closes this path to every crawler. */
export function disallowed(robots, path) {
  let applies = false
  for (const line of robots.split('\n')) {
    const [key, ...rest] = line.split('#')[0].split(':')
    const value = rest.join(':').trim()
    if (/^user-agent$/i.test(key.trim())) applies = value === '*'
    else if (applies && /^disallow$/i.test(key.trim()) && value && path.startsWith(value)) return true
  }
  return false
}

async function get(url) {
  const res = await fetch(url, { headers: { 'user-agent': AGENT }, signal: AbortSignal.timeout(20_000) })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  const bytes = await res.arrayBuffer()
  const head = new TextDecoder('latin1').decode(bytes.slice(0, 3000))
  return new TextDecoder(head.match(/charset=["']?([\w-]+)/i)?.[1] ?? 'utf-8').decode(bytes)
}

async function main(update) {
  const at = (path) => fileURLToPath(new URL(`../${path}`, import.meta.url))
  const sources = JSON.parse(readFileSync(at('data/catalog-sources.json'), 'utf8'))
  const seen = existsSync(at('data/catalog-seen.json')) ? JSON.parse(readFileSync(at('data/catalog-seen.json'), 'utf8')) : {}
  const report = []
  for (const source of sources) {
    try {
      const url = new URL(source.url)
      const robots = await get(new URL('/robots.txt', url)).catch(() => '')
      if (disallowed(robots, url.pathname)) throw new Error('robots.txt disallows it')
      const now = extract(await get(url), source)
      const { added, removed } = changes(seen[source.url] ?? [], now)
      if (added.length || removed.length) report.push(`- ${source.name} <${source.url}>`, ...added.map((x) => `  - new: ${x}`), ...removed.map((x) => `  - gone: ${x}`))
      seen[source.url] = now
    } catch (error) { report.push(`- ${source.name} <${source.url}>: could not read (${error.message})`) }
    await new Promise((next) => setTimeout(next, 1000))
  }
  const text = report.length ? report.join('\n') : 'No changes.'
  console.log(text)
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `## Catalog check\n\n${text}\n`)
  if (update) writeFileSync(at('data/catalog-seen.json'), `${JSON.stringify(seen, null, 2)}\n`)
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main(process.argv.includes('--update'))
