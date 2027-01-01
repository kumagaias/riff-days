'use client'
import { useRef, useState } from 'react'
import { backend } from '@/lib/backend'
import { clock, parseClock } from '@/lib/domain/board'
import { safeUrl } from '@/lib/domain/url'
import { must, useLoad } from '../data'
import { RecordForm, type Values } from '../form'
import { ExternalLink } from '../plan'
import { Loaded } from '../list'
import { useApp } from '../providers'
import { useSession } from '../session'
import { Button } from '../ui'

export type Comment = { id: string; user_id: string; at_seconds: number; body: string; profiles?: { display_name: string } | null }
type Recording = { id: string; title: string; ready: boolean; uploaded_by: string | null; external_url: string | null; recording_comments: Comment[] }

async function api<T>(path: string, method: string, body?: unknown): Promise<T> {
  const { data } = await backend().auth.getSession()
  const res = await fetch(path, {
    method, headers: { authorization: `Bearer ${data.session?.access_token ?? ''}` }, body: body ? JSON.stringify(body) : undefined,
  })
  const json = (await res.json()) as T & { code?: string }
  if (!res.ok) throw { message: json.code }
  return json
}

/** Members only: upload a take, play it, and pin comments to a moment. */
export function Recordings({ bandId, admin }: { bandId: string; admin: boolean }) {
  const { t, toast, fail, confirm } = useApp()
  const { profile } = useSession()
  const [busy, setBusy] = useState(false)
  const state = useLoad(() => must<Recording[]>(backend().from('recordings')
    .select('id, title, ready, uploaded_by, external_url, recording_comments(id, user_id, at_seconds, body, profiles(display_name))')
    .eq('band_id', bandId).eq('ready', true).order('created_at', { ascending: false }).limit(20)), [bandId])

  async function upload(file: File) {
    setBusy(true)
    let pending = ''
    try {
      const type = file.type || 'audio/mpeg'
      const { id, uploadUrl } = await api<{ id: string; uploadUrl: string }>('/api/recordings', 'POST',
        { bandId, title: file.name.replace(/\.[^.]+$/, '').slice(0, 120) || 'take', type, size: file.size })
      pending = id
      const put = await fetch(uploadUrl, { method: 'PUT', headers: { 'content-type': type }, body: file })
      if (!put.ok) throw { message: 'UPLOAD_MISSING' }
      await api(`/api/recordings/${id}`, 'POST')
      toast('saved'); state.reload()
    } catch (error) {
      // A reservation that never received its file would still count against the band's space.
      if (pending) await api(`/api/recordings/${pending}`, 'DELETE').catch(() => {})
      fail(error)
    } finally { setBusy(false) }
  }
  async function remove(take: Recording) {
    if (!(await confirm(t('confirmRemove')))) return
    try {
      if (take.external_url) await must(backend().from('recordings').delete().eq('id', take.id))
      else await api(`/api/recordings/${take.id}`, 'DELETE')
      state.reload()
    } catch (error) { fail(error) }
  }
  async function link(v: Values) {
    const url = safeUrl(String(v.url))
    if (!url) { fail({ code: '23514' }); return false }
    try { await must(backend().rpc('add_recording_link', { p_band: bandId, p_title: String(v.title), p_url: url })); state.reload() } catch (error) { fail(error); return false }
  }

  return (
    <>
      <label className="btn primary upload">
        {busy ? t('loading') : t('uploadRecording')}
        <input type="file" accept="audio/*" disabled={busy} onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ''; if (file) void upload(file) }} />
      </label>
      <p className="muted">{t('recordingNote')}</p>
      <details>
        <summary>{t('addTakeLink')}</summary>
        <p className="muted">{t('takeLinkNote')}</p>
        <RecordForm reset submit={t('add')} onSubmit={link} fields={[
          { name: 'title', label: t('title'), required: true, max: 120 },
          { name: 'url', label: t('refUrl'), type: 'url', required: true, max: 500 },
        ]} />
      </details>
      <Loaded state={state}>
        {(list) => (
          <>
            {list.map((r) => (
              <Take key={r.id} bandId={bandId} recording={r} me={profile.id} canRemove={admin || r.uploaded_by === profile.id}
                onRemove={() => remove(r)} onChange={state.reload} />
            ))}
            {!list.length && <p className="muted">{t('empty')}</p>}
          </>
        )}
      </Loaded>
    </>
  )
}

function Take({ bandId, recording, me, canRemove, onRemove, onChange }: { bandId: string; recording: Recording; me: string; canRemove: boolean; onRemove: () => void; onChange: () => void }) {
  const { t, fail, toast } = useApp()
  const audio = useRef<HTMLAudioElement>(null)
  const [url, setUrl] = useState('')
  const [at, setAt] = useState(0)
  const [body, setBody] = useState('')
  const [typed, setTyped] = useState('')
  const jump = useRef(0)

  async function open() {
    try { setUrl((await api<{ url: string }>(`/api/recordings/${recording.id}`, 'GET')).url) } catch (error) { fail(error) }
  }
  // A timestamp tapped before playback starts the take from there.
  function seek(seconds: number) {
    if (audio.current) audio.current.currentTime = seconds
    else { jump.current = seconds; void open() }
  }
  async function addTask(c: Comment) {
    try {
      await must(backend().from('tasks').insert({ band_id: bandId, title: `${recording.title} ${clock(c.at_seconds)} ${c.body}`.slice(0, 200) }))
      toast('taskAdded')
    } catch (error) { fail(error) }
  }
  async function comment(e: React.FormEvent) {
    e.preventDefault()
    const seconds = recording.external_url ? parseClock(typed) : at
    if (seconds === null) { toast('badTime'); return }
    try {
      await must(backend().from('recording_comments').insert({ recording_id: recording.id, user_id: me, at_seconds: seconds, body: body.trim() }))
      setBody(''); setTyped(''); onChange()
    } catch (error) { fail(error) }
  }
  return (
    <article className="take">
      <div className="row between">
        <h3>{recording.title}</h3>
        {canRemove && <Button variant="ghost" onClick={onRemove}>{t('remove')}</Button>}
      </div>
      {recording.external_url
        // Played elsewhere, so the moment is typed in rather than read from a player.
        ? <ExternalLink className="btn ghost" href={recording.external_url}>{t('openTake')}</ExternalLink>
        : url
        // The moment is fixed once typing starts: the take keeps playing meanwhile.
        ? <audio ref={audio} controls autoPlay src={url}
          onLoadedMetadata={(e) => { if (jump.current) e.currentTarget.currentTime = jump.current; jump.current = 0 }}
          onTimeUpdate={(e) => { if (!body) setAt(Math.floor(e.currentTarget.currentTime)) }} />
        : <Button variant="ghost" onClick={open}>▶ {t('play')}</Button>}
      <CommentList comments={recording.recording_comments} onSeek={recording.external_url ? undefined : seek} onTask={addTask} />
      {(url || recording.external_url) && (
        <form className="row say" onSubmit={comment}>
          {recording.external_url
            ? <input className="control time-in" required value={typed} onChange={(e) => setTyped(e.target.value)} aria-label={t('atTime')} placeholder="1:23" />
            : <b>{clock(at)}</b>}
          <input className="control" required maxLength={500} value={body} onChange={(e) => setBody(e.target.value)} aria-label={t('commentHere')} placeholder={t('commentHere')} />
          <Button type="submit">{t('add')}</Button>
        </form>
      )}
    </article>
  )
}

export function CommentList({ comments, onSeek, onTask }: { comments: Comment[]; onSeek?: (seconds: number) => void; onTask?: (c: Comment) => void }) {
  const { t } = useApp()
  return (
    <ul className="list">
      {[...comments].sort((a, b) => a.at_seconds - b.at_seconds).map((c) => (
        <li key={c.id}>
          <button type="button" className="time" onClick={() => onSeek?.(c.at_seconds)}>{clock(c.at_seconds)}</button>
          <span>{c.body} <span className="muted">{c.profiles?.display_name}</span></span>
          {onTask && <Button variant="ghost" onClick={() => onTask(c)}>{t('makeTask')}</Button>}
        </li>
      ))}
    </ul>
  )
}
