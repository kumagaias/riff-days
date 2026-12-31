export type Segment = { chord: string | null; text: string }
const CHORD = /\[([A-G][#b♯♭]?(?:maj|min|dim|aug|sus|add|m|M)?[0-9]{0,2}(?:(?:sus|add|maj|b|#|-|\+)[0-9]{0,2})*(?:\([#b0-9,]{1,6}\))?(?:\/[A-G][#b♯♭]?)?)\]/g

/** ChordPro-like lines. Unrecognised brackets stay as written. */
export function parseLine(line: string): Segment[] {
  const out: Segment[] = []
  let last = 0
  let chord: string | null = null
  for (const m of line.matchAll(CHORD)) {
    const text = line.slice(last, m.index)
    if (text || chord) out.push({ chord, text })
    chord = m[1]!
    last = m.index + m[0].length
  }
  out.push({ chord, text: line.slice(last) })
  return out
}
