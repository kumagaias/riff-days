'use client'
import Link from 'next/link'
import { backend } from '@/lib/backend'
import { prioritize, type Priority, type Reason } from '@/lib/domain/priority'
import { must, useLoad } from './data'
import { List, Loaded } from './list'
import { useApp } from './providers'
import { Card } from './ui'

async function ranking(bandId: string): Promise<Priority[]> {
  const db = backend()
  const [songs, shared, tasks, readiness, live] = await Promise.all([
    must<{ id: string; title: string }[]>(db.from('songs').select('id, title').eq('owner_band_id', bandId).neq('status', 'ARCHIVED')),
    must<{ songs: { id: string; title: string } | null }[]>(db.from('song_shares').select('songs(id, title)').eq('band_id', bandId)),
    must<{ song_id: string | null }[]>(db.from('tasks').select('song_id').eq('band_id', bandId).eq('done', false)),
    must<{ song_id: string; level: number }[]>(db.from('song_readiness').select('song_id, level').eq('band_id', bandId)),
    must<{ setlist_items: { song_id: string | null }[] }[]>(db.from('events').select('setlist_items(song_id)')
      .eq('band_id', bandId).eq('type', 'LIVE').eq('status', 'CONFIRMED').gte('ends_at', new Date().toISOString()).order('starts_at').limit(1)),
  ])
  return prioritize({
    songs: [...songs, ...shared.flatMap((s) => (s.songs ? [s.songs] : []))],
    nextLiveSongIds: (live[0]?.setlist_items ?? []).flatMap((i) => (i.song_id ? [i.song_id] : [])),
    openTasks: tasks,
    readiness,
  })
}

export function PracticeNext({ bandId, title }: { bandId: string; title?: string }) {
  const { t, locale } = useApp()
  const state = useLoad(() => ranking(bandId), [bandId])
  const text = (r: Reason) => {
    if (r.kind === 'live') return locale === 'ja' ? '次のライブで演奏' : 'In the next live'
    if (r.kind === 'tasks') return locale === 'ja' ? `未完了の課題 ${r.count}件` : `${r.count} open task(s)`
    if (r.level === null) return locale === 'ja' ? '仕上がり未評価' : 'Readiness not rated'
    return locale === 'ja' ? `仕上がり平均 ${r.level.toFixed(1)}/5` : `Readiness ${r.level.toFixed(1)}/5`
  }
  return (
    <Card title={title ?? t('practice')}>
      <Loaded state={state}>
        {(items) => (
          <List items={items.slice(0, 5)} row={(p) => (
            <><Link href={`/app/songs/${p.id}`}>{p.title}</Link><span className="muted">{p.reasons.map(text).join(' / ')}</span></>
          )} />
        )}
      </Loaded>
    </Card>
  )
}
