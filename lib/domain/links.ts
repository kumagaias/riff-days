/** External searches we link to instead of collecting the data ourselves. */
export const mapSearch = (query: string) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query.trim())}`
export const webSearch = (query: string) => `https://www.google.com/search?q=${encodeURIComponent(query.trim())}`

/** Case-insensitive match of every typed word against any of the fields. */
export function matches(fields: string[], query: string): boolean {
  const text = fields.join(' ').toLowerCase()
  return query.toLowerCase().split(/\s+/).every((word) => text.includes(word))
}

/** Whether one of the fields holds the typed phrase as it is, whatever the case. */
export const mentions = (fields: string[], query: string) => {
  const phrase = query.trim().toLowerCase()
  return !phrase || fields.some((field) => field?.toLowerCase().includes(phrase))
}

/** The shared contact form, asked to open in the reader's language. */
export const contactUrl = (locale: string) => `https://kumagaias.com/?lang=${locale === 'ja' ? 'ja' : 'en'}#/contact`
