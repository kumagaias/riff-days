'use client'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { must, useLoad } from '@/components/data'
import { Loaded } from '@/components/list'
import { useApp } from '@/components/providers'
import { useSession } from '@/components/session'
import { Stage } from '@/components/stage'
import { Button } from '@/components/ui'
import { backend } from '@/lib/backend'
import { saveSet, type SavedSet } from '@/lib/domain/offline'

type Row = { kind: string; label: string; script: string; songs: { title: string } | null; song_versions: { lyrics: string; notes: string } | null }

export default function Perform() {
  const { id } = useParams<{ id: string }>()
  const { t, toast } = useApp()
  const { profile } = useSession()
  const state = useLoad(async () => {
    const db = backend()
    const [event, rows] = await Promise.all([
      must<{ title: string }>(db.from('events').select('title').eq('id', id).single()),
      must<Row[]>(db.from('setlist_items').select('kind, label, script, songs(title), song_versions(lyrics, notes)').eq('event_id', id).order('position')),
    ])
    const items = rows.map((r) => ({
      kind: r.kind, title: r.songs?.title ?? (r.label || r.kind),
      lyrics: r.song_versions?.lyrics ?? r.script, notes: r.song_versions?.notes ?? '',
    }))
    return { title: event.title, items }
  }, [id])

  function save(set: Omit<SavedSet, 'userId' | 'eventId' | 'savedAt'>) {
    saveSet(window.localStorage, { ...set, userId: profile.id, eventId: id })
    toast('savedOffline')
  }
  return (
    <Loaded state={state}>
      {(data) => (
        <>
          <Link className="noprint" href={`/app/lives/${id}`}>← {data.title}</Link>
          <Stage items={data.items} extra={<Button variant="ghost" onClick={() => save(data)}>{t('saveOffline')}</Button>} />
          <p className="muted noprint">{t('sharedDevice')}</p>
        </>
      )}
    </Loaded>
  )
}
