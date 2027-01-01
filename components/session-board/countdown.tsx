'use client'
import Link from 'next/link'
import { backend } from '@/lib/backend'
import { must, useLoad } from '../data'
import { useApp } from '../providers'

type Live = { id: string; title: string; starts_at: string; setlist_items: { song_id: string | null }[] }

/** How far the next show is, and how ready the band is for it. */
export function LiveCountdown({ bandId }: { bandId: string }) {
  const { t } = useApp()
  const state = useLoad(async () => {
    const db = backend()
    const [lives, ratings, tasks] = await Promise.all([
      must<Live[]>(db.from('events').select('id, title, starts_at, setlist_items(song_id)')
        .eq('band_id', bandId).eq('type', 'LIVE').eq('status', 'CONFIRMED').gte('ends_at', new Date().toISOString()).order('starts_at').limit(1)),
      must<{ song_id: string; level: number }[]>(db.from('song_readiness').select('song_id, level').eq('band_id', bandId)),
      must<{ id: string }[]>(db.from('tasks').select('id').eq('band_id', bandId).eq('done', false)),
    ])
    const live = lives[0]
    if (!live) return null
    const songs = [...new Set(live.setlist_items.flatMap((i) => (i.song_id ? [i.song_id] : [])))]
    // Ready means the members' average rating is four or better out of five.
    const ready = songs.filter((id) => {
      const levels = ratings.filter((r) => r.song_id === id).map((r) => r.level)
      return levels.length > 0 && levels.reduce((a, b) => a + b, 0) / levels.length >= 4
    })
    return { live, days: Math.max(0, Math.ceil((Date.parse(live.starts_at) - Date.now()) / 86_400_000)), ready: ready.length, songs: songs.length, tasks: tasks.length }
  }, [bandId])
  const next = state.data
  if (!next) return null
  return (
    <p className="notice">
      {t('toLive')} <strong>{next.days}{t('days')}</strong> ・ <Link href={`/app/lives/${next.live.id}`}>{next.live.title}</Link><br />
      <span className="muted">{t('readySongs')} {next.ready}/{next.songs} ・ {t('openTasks')} {next.tasks}</span>
    </p>
  )
}
