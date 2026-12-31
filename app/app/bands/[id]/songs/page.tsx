'use client'
import { useBand } from '@/components/band'
import { must, useLoad } from '@/components/data'
import { Loaded } from '@/components/list'
import { useApp } from '@/components/providers'
import { NewSong, SongList } from '@/components/songs'
import { Card } from '@/components/ui'
import { backend } from '@/lib/backend'
import type { Song } from '@/lib/types'

export default function BandSongs() {
  const { t } = useApp()
  const { band, role } = useBand()
  const state = useLoad(async () => {
    const [own, shared] = await Promise.all([
      must<Song[]>(backend().from('songs').select('*').eq('owner_band_id', band.id).order('title').limit(50)),
      must<{ songs: Song | null }[]>(backend().from('song_shares').select('songs(*)').eq('band_id', band.id).limit(50)),
    ])
    return [...own, ...shared.flatMap((s) => (s.songs ? [s.songs] : []))]
  }, [band.id])
  return (
    <>
      <Card title={t('songs')}><Loaded state={state}>{(songs) => <SongList songs={songs} />}</Loaded></Card>
      {role !== 'support' && <NewSong owner={{ owner_band_id: band.id }} />}
    </>
  )
}
