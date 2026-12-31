'use client'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { backend } from '@/lib/backend'
import type { Song } from '@/lib/types'
import { must } from './data'
import { RecordForm, type Values } from './form'
import { List } from './list'
import { useApp } from './providers'
import { Card } from './ui'

export function SongList({ songs }: { songs: Song[] }) {
  const { t } = useApp()
  return <List items={songs} row={(s) => <><Link href={`/app/songs/${s.id}`}>{s.title}</Link><span className="muted">{t(s.status as 'IDEA')} {s.song_key}</span></>} />
}

export function NewSong({ owner }: { owner: { owner_band_id: string } | { owner_user_id: string } }) {
  const { t, fail } = useApp()
  const router = useRouter()
  async function create(v: Values) {
    try {
      const song = await must<Song>(backend().from('songs').insert({ ...owner, title: String(v.title).trim() }).select().single())
      router.push(`/app/songs/${song.id}`)
    } catch (error) { fail(error); return false }
  }
  return (
    <Card title={t('newSong')}>
      <RecordForm submit={t('create')} onSubmit={create} fields={[
        { name: 'title', label: t('title'), required: true, max: 120 },
        { name: 'rights', label: t('rights'), type: 'checkbox', required: true },
      ]} />
    </Card>
  )
}
