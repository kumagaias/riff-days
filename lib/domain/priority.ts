export type PriorityInput = {
  songs: { id: string; title: string }[]
  nextLiveSongIds: string[]
  openTasks: { song_id: string | null }[]
  readiness: { song_id: string; level: number }[]
}
export type Reason = { kind: 'live' } | { kind: 'tasks'; count: number } | { kind: 'readiness'; level: number | null }
export type Priority = { id: string; title: string; score: number; reasons: Reason[] }

/** Deterministic ranking with visible reasons; no AI involved. */
export function prioritize({ songs, nextLiveSongIds, openTasks, readiness }: PriorityInput): Priority[] {
  return songs
    .map((song) => {
      const reasons: Reason[] = []
      let score = 0
      if (nextLiveSongIds.includes(song.id)) {
        score += 100
        reasons.push({ kind: 'live' })
      }
      const count = openTasks.filter((t) => t.song_id === song.id).length
      if (count) {
        score += count * 10
        reasons.push({ kind: 'tasks', count })
      }
      const levels = readiness.filter((r) => r.song_id === song.id).map((r) => r.level)
      const level = levels.length ? levels.reduce((a, b) => a + b, 0) / levels.length : null
      if (level === null ? score > 0 : level < 4) {
        score += (5 - (level ?? 2)) * 5
        reasons.push({ kind: 'readiness', level })
      }
      return { id: song.id, title: song.title, score, reasons }
    })
    .filter((p) => p.score > 0)
    .sort((a, b) => b.score - a.score || a.title.localeCompare(b.title))
}
