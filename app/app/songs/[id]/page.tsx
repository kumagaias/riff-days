'use client'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import { useState } from 'react'
import { Chart } from '@/components/chart'
import { must, useLoad } from '@/components/data'
import { RecordForm, type Values } from '@/components/form'
import { List, Loaded } from '@/components/list'
import { useApp } from '@/components/providers'
import { useSession } from '@/components/session'
import { Button, Card, Select } from '@/components/ui'
import { backend } from '@/lib/backend'
import { safeUrl, youtubeId } from '@/lib/domain/url'
import { formatDateTime } from '@/lib/domain/time'
import { myBands } from '@/lib/queries'
import type { Song, SongLink, SongVersion } from '@/lib/types'

export default function SongPage() {
  const { id } = useParams<{ id: string }>()
  const { t, toast, fail, confirm, locale } = useApp()
  const { profile } = useSession()
  const router = useRouter()
  const [picked, setPicked] = useState('')
  const state = useLoad(async () => {
    const db = backend()
    const [song, versions, links, shares, bands, readiness, played] = await Promise.all([
      must<Song>(db.from('songs').select('*').eq('id', id).single()),
      must<SongVersion[]>(db.from('song_versions').select('*').eq('song_id', id).order('version_no', { ascending: false })),
      must<SongLink[]>(db.from('song_links').select('*').eq('song_id', id)),
      must<{ band_id: string }[]>(db.from('song_shares').select('band_id').eq('song_id', id)),
      myBands(profile.id),
      must<{ band_id: string; level: number }[]>(db.from('song_readiness').select('band_id, level').eq('song_id', id).eq('user_id', profile.id)),
      must<{ events: { id: string; title: string; starts_at: string; type: string } | null }[]>(
        db.from('setlist_items').select('events(id, title, starts_at, type)').eq('song_id', id).limit(20)),
    ])
    return { song, versions, links, shares, bands: bands.filter((b) => b.role !== 'support'), readiness, played }
  }, [id])

  async function run(action: PromiseLike<{ data: unknown; error: unknown }>, done = true) {
    try { await must(action); if (done) toast('saved'); state.reload() } catch (error) { fail(error); return false }
  }

  return (
    <Loaded state={state}>
      {({ song, versions, links, shares, bands, readiness, played }) => {
        const mine = song.owner_user_id === profile.id
        const latest = versions[0]
        const shown = versions.find((v) => v.id === picked) ?? latest
        const myBandIds = song.owner_band_id ? [song.owner_band_id] : shares.map((s) => s.band_id)
        const saveInfo = (v: Values) => run(backend().from('songs').update({ ...v, bpm: v.bpm ? Number(v.bpm) : null, estimated_seconds: Number(v.estimated_seconds || 0) }).eq('id', id))
        const saveVersion = (v: Values) => run(backend().rpc('save_song_version', {
          p_song: id, p_base: latest?.version_no ?? 0, p_lyrics: String(v.lyrics), p_notes: String(v.notes), p_summary: String(v.summary),
        }))
        const addLink = async (v: Values) => {
          const url = safeUrl(String(v.url))
          if (!url) { fail({ code: '23514' }); return false }
          return run(backend().from('song_links').insert({ song_id: id, label: String(v.label), url }))
        }
        return (
          <>
            <h1>{song.title}</h1>
            <Link href={song.owner_band_id ? `/app/bands/${song.owner_band_id}/songs` : '/app/music'}>← {t('songs')}</Link>
            <Card title={t('lyrics')} action={versions.length > 1 && (
              <Select label={t('version')} value={shown?.id ?? ''} onChange={setPicked}
                options={versions.map((v) => ({ value: v.id, label: `v${v.version_no} ${v.summary}` }))} />
            )}>
              {shown ? <><Chart text={shown.lyrics} />{shown.notes && <p className="muted">{shown.notes}</p>}<p className="muted">v{shown.version_no} ・ {formatDateTime(shown.created_at, locale, profile.timezone)}</p></> : <p className="muted">{t('empty')}</p>}
            </Card>
            <Card title={t('saveVersion')}>
              <RecordForm key={latest?.id ?? 'new'} initial={{ lyrics: latest?.lyrics ?? '', notes: latest?.notes ?? '' }} submit={t('saveVersion')} onSubmit={saveVersion} fields={[
                { name: 'lyrics', label: t('lyrics'), type: 'textarea', max: 20000 },
                { name: 'notes', label: t('partNotes'), type: 'textarea', max: 4000 },
                { name: 'summary', label: t('changeSummary'), max: 200 },
              ]} />
            </Card>
            <Card title={t('edit')}>
              <RecordForm key={song.id} initial={Object.fromEntries(Object.entries(song).map(([k, v]) => [k, String(v ?? '')]))} submit={t('save')} onSubmit={saveInfo} fields={[
                { name: 'title', label: t('title'), required: true, max: 120 },
                { name: 'status', label: t('status'), type: 'select', options: (['IDEA', 'WRITING', 'REHEARSING', 'READY', 'ARCHIVED'] as const).map((s) => ({ value: s, label: t(s) })) },
                { name: 'credits', label: t('credits'), max: 300 },
                { name: 'song_key', label: t('key'), max: 20 },
                { name: 'bpm', label: t('bpm'), type: 'number' },
                { name: 'time_signature', label: t('timeSignature'), max: 10 },
                { name: 'genre', label: t('genre'), max: 60 },
                { name: 'estimated_seconds', label: t('seconds'), type: 'number' },
                { name: 'story', label: t('story'), type: 'textarea', max: 2000 },
              ]} />
            </Card>
            {myBandIds.filter((b) => bands.some((x) => x.id === b)).map((bandId) => (
              <Card key={bandId} title={`${t('readiness')} — ${bands.find((b) => b.id === bandId)!.name}`}>
                <div className="row">
                  {[1, 2, 3, 4, 5].map((level) => (
                    <Button key={level} variant="ghost" aria-pressed={readiness.find((r) => r.band_id === bandId)?.level === level}
                      onClick={() => run(backend().from('song_readiness').upsert({ band_id: bandId, song_id: id, user_id: profile.id, level }, { onConflict: 'band_id,song_id,user_id' }))}>{level}</Button>
                  ))}
                </div>
              </Card>
            ))}
            <Card title={t('links')}>
              <List items={links} row={(l) => (
                <>
                  <a href={safeUrl(l.url) ?? '#'} target="_blank" rel="noopener noreferrer">{l.label || l.url}</a>
                  <Button variant="ghost" onClick={() => run(backend().from('song_links').delete().eq('id', l.id))}>{t('remove')}</Button>
                </>
              )} />
              {links.map((l) => youtubeId(l.url)).filter(Boolean).map((video) => (
                <iframe key={video} title={t('watch')} src={`https://www.youtube-nocookie.com/embed/${video}`} style={{ width: '100%', aspectRatio: '16/9', border: 0 }} allow="encrypted-media; fullscreen" />
              ))}
              <RecordForm reset submit={t('add')} onSubmit={addLink} fields={[{ name: 'label', label: t('linkLabel'), max: 80 }, { name: 'url', label: t('url'), type: 'url', required: true, max: 2048 }]} />
            </Card>
            {mine && (
              <Card title={t('shareWith')}>
                <List items={bands} row={(b) => (
                  <>
                    <span>{b.name}</span>
                    {shares.some((s) => s.band_id === b.id)
                      ? <Button variant="danger" onClick={() => run(backend().from('song_shares').delete().eq('song_id', id).eq('band_id', b.id))}>{t('stopSharing')}</Button>
                      : <Button variant="ghost" onClick={() => run(backend().from('song_shares').insert({ song_id: id, band_id: b.id }))}>{t('shareWith')}</Button>}
                  </>
                )} />
              </Card>
            )}
            <Card title={t('history')}>
              <List items={played.flatMap((p) => (p.events ? [p.events] : []))} row={(e) => <><span>{e.title}</span><span className="muted">{formatDateTime(e.starts_at, locale, profile.timezone)}</span></>} />
            </Card>
            <div className="row">
              <Button variant="danger" onClick={async () => {
                if (!(await confirm(t('confirmRemove')))) return
                try { await must(backend().from('songs').delete().eq('id', id)); router.replace('/app/music') } catch { toast('songInUse') }
              }}>{t('remove')}</Button>
            </div>
          </>
        )
      }}
    </Loaded>
  )
}
