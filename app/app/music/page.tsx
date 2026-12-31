'use client'
import Link from 'next/link'
import { must, useLoad } from '@/components/data'
import { List, Loaded } from '@/components/list'
import { useApp } from '@/components/providers'
import { useSession } from '@/components/session'
import { NewSong, SongList } from '@/components/songs'
import { Card } from '@/components/ui'
import { backend } from '@/lib/backend'
import { formatDateTime } from '@/lib/domain/time'
import type { Song } from '@/lib/types'

export default function Music() {
  const { t, locale } = useApp()
  const { profile } = useSession()
  const state = useLoad(async () => {
    const [songs, history] = await Promise.all([
      must<Song[]>(backend().from('songs').select('*').eq('owner_user_id', profile.id).order('title').limit(50)),
      must<{ id: number; occurred_at: string; band_label: string; own_role: string }[]>(backend().from('activity_history').select('*').order('occurred_at', { ascending: false }).limit(20)),
    ])
    return { songs, history }
  }, [profile.id])
  return (
    <>
      <h1>{t('music')}</h1>
      <div className="row">
        <Link className="btn ghost" href="/app/tools/tuner">{t('tuner')}</Link>
        <Link className="btn ghost" href="/app/tools/metronome">{t('metronome')}</Link>
      </div>
      <Loaded state={state}>
        {({ songs, history }) => (
          <>
            <Card title={t('personalSongs')}><SongList songs={songs} /></Card>
            <NewSong owner={{ owner_user_id: profile.id }} />
            {history.length > 0 && (
              <Card title={t('history')}>
                <List items={history} row={(h) => <><span>{h.band_label}</span><span className="muted">{formatDateTime(h.occurred_at, locale, profile.timezone)} {h.own_role}</span></>} />
              </Card>
            )}
          </>
        )}
      </Loaded>
    </>
  )
}
