'use client'
import Link from 'next/link'
import { backend } from '@/lib/backend'
import { mmss, move, totalSeconds } from '@/lib/domain/setlist'
import { members } from '@/lib/queries'
import type { BandEvent, SetlistItem, Song } from '@/lib/types'
import { must, useLoad } from './data'
import { RecordForm, type Values } from './form'
import { List, Loaded } from './list'
import { useApp } from './providers'
import { Button, Card } from './ui'

const KINDS = ['SONG', 'MC', 'SE', 'CHANGEOVER', 'BREAK', 'OTHER'] as const

export async function bandSongs(bandId: string): Promise<Song[]> {
  const [own, shared] = await Promise.all([
    must<Song[]>(backend().from('songs').select('*').eq('owner_band_id', bandId).order('title')),
    must<{ songs: Song | null }[]>(backend().from('song_shares').select('songs(*)').eq('band_id', bandId)),
  ])
  return [...own, ...shared.flatMap((s) => (s.songs ? [s.songs] : []))]
}

export function Setlist({ event, admin }: { event: BandEvent; admin: boolean }) {
  const { t, fail, confirm } = useApp()
  const state = useLoad(async () => {
    const [items, songs, people] = await Promise.all([
      must<SetlistItem[]>(backend().from('setlist_items').select('*').eq('event_id', event.id).order('position')),
      bandSongs(event.band_id),
      members(event.band_id).catch(() => []),
    ])
    return { items, songs, people }
  }, [event.id])

  /** Completed lives are changed only after an explicit confirmation. */
  async function run(action: () => PromiseLike<{ data: unknown; error: unknown }>) {
    if (event.status === 'COMPLETED' && !(await confirm(t('completedWarn')))) return false
    try { await must(action()); state.reload() } catch (error) { fail(error); state.reload(); return false }
  }

  return (
    <Card title={t('setlist')} action={<Link className="btn ghost" href={`/app/lives/${event.id}/perform`}>{t('perform')}</Link>}>
      <Loaded state={state}>
        {({ items, songs, people }) => {
          const total = totalSeconds(items, event.count_changeover)
          const left = event.slot_seconds - total
          const name = (i: SetlistItem) => i.kind === 'SONG' ? songs.find((s) => s.id === i.song_id)?.title ?? i.label : i.label || t(i.kind as 'MC')
          async function add(v: Values) {
            const song = songs.find((s) => s.id === v.song)
            const script = String(v.script) || (v.kind === 'MC' && v.template ? t(v.template as 'mcOpenText') : '')
            const isSong = v.kind === 'SONG'
            if (isSong && !song) { fail({ code: '23514' }); return false }
            let version: string | null = null
            if (isSong) {
              try {
                const latest = await must<{ id: string }[]>(backend().from('song_versions').select('id').eq('song_id', song!.id).order('version_no', { ascending: false }).limit(1))
                version = latest[0]?.id ?? null
              } catch (error) { fail(error); return false }
            }
            return run(() => backend().from('setlist_items').insert({
              event_id: event.id, position: (items.at(-1)?.position ?? 0) + 1, kind: String(v.kind),
              song_id: isSong ? song!.id : null, song_version_id: version,
              duration_seconds: Number(v.seconds) || (isSong ? song!.estimated_seconds : 60),
              label: String(v.label), script, speaker_id: v.speaker || null,
            }))
          }
          return (
            <>
              <p className={left < 0 ? 'warn' : 'good'} role="status">
                {t('total')} {mmss(total)} / {mmss(event.slot_seconds)} ・ {left < 0 ? `⚠ ${t('over')} ${mmss(-left)}` : `${t('remaining')} ${mmss(left)}`}
              </p>
              <List items={items} row={(item) => {
                const index = items.indexOf(item)
                const reorder = (delta: number) => run(() => backend().rpc('reorder_setlist', { p_event: event.id, p_ids: move(items, index, delta).map((i) => i.id) }))
                return (
                  <>
                    <span>{index + 1}. {name(item)} <span className="muted">{t(item.kind as 'MC')} {mmss(item.duration_seconds)}</span>
                      {item.script && <><br /><span className="muted">{people.find((p) => p.user_id === item.speaker_id)?.profiles?.display_name} {item.script}</span></>}
                    </span>
                    {admin && (
                      <span className="row">
                        <Button variant="ghost" aria-label={t('up')} disabled={index === 0} onClick={() => reorder(-1)}>↑</Button>
                        <Button variant="ghost" aria-label={t('down')} disabled={index === items.length - 1} onClick={() => reorder(1)}>↓</Button>
                        <Button variant="ghost" onClick={async () => { if (await confirm(t('confirmRemove'))) await run(() => backend().from('setlist_items').delete().eq('id', item.id)) }}>{t('remove')}</Button>
                      </span>
                    )}
                  </>
                )
              }} />
              {admin && <AddItem songs={songs} people={people.map((p) => ({ value: p.user_id, label: p.profiles?.display_name ?? '' }))} onAdd={add} />}
            </>
          )
        }}
      </Loaded>
    </Card>
  )
}

function AddItem({ songs, people, onAdd }: { songs: Song[]; people: { value: string; label: string }[]; onAdd: (v: Values) => Promise<boolean | void> }) {
  const { t } = useApp()
  return (
    <RecordForm reset submit={t('add')} onSubmit={onAdd} fields={[
      { name: 'kind', label: t('type'), type: 'select', options: KINDS.map((k) => ({ value: k, label: t(k) })) },
      { name: 'song', label: t('SONG'), type: 'select', options: [{ value: '', label: t('none') }, ...songs.map((s) => ({ value: s.id, label: s.title }))] },
      { name: 'seconds', label: t('duration'), type: 'number' },
      { name: 'label', label: t('title'), max: 120 },
      { name: 'speaker', label: t('speaker'), type: 'select', options: [{ value: '', label: t('none') }, ...people] },
      { name: 'template', label: t('mcTemplate'), type: 'select', options: [{ value: '', label: t('mcNone') }, ...(['mcOpen', 'mcSong', 'mcClose'] as const).map((k) => ({ value: `${k}Text`, label: t(k) }))] },
      { name: 'script', label: t('script'), type: 'textarea', max: 4000 },
    ]} />
  )
}
