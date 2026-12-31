/** Only absolute https URLs are stored or linked. */
export function safeUrl(input: string): string | null {
  const value = input.trim()
  if (!value || value.length > 2048) return null
  try {
    const url = new URL(value)
    return url.protocol === 'https:' && !url.username && !url.password ? url.toString() : null
  } catch {
    return null
  }
}

export function youtubeId(input: string): string | null {
  const safe = safeUrl(input)
  if (!safe) return null
  const url = new URL(safe)
  const id = url.hostname === 'youtu.be' ? url.pathname.slice(1)
    : url.hostname === 'www.youtube.com' || url.hostname === 'youtube.com' ? url.searchParams.get('v') : null
  return id && /^[\w-]{11}$/.test(id) ? id : null
}
