'use client'
import { backend } from '@/lib/backend'
import { members } from '@/lib/queries'
import type { Task } from '@/lib/types'
import { must, useLoad } from './data'
import { RecordForm, type Values } from './form'
import { List, Loaded } from './list'
import { useApp } from './providers'
import { Button, Card } from './ui'

export function Tasks({ bandId, eventId }: { bandId: string; eventId?: string }) {
  const { t, fail, confirm } = useApp()
  const state = useLoad(async () => {
    let query = backend().from('tasks').select('*').eq('band_id', bandId).order('done').order('due_on').limit(50)
    if (eventId) query = query.eq('event_id', eventId)
    const [tasks, people, songs] = await Promise.all([
      must<Task[]>(query), members(bandId),
      must<{ id: string; title: string }[]>(backend().from('songs').select('id, title').eq('owner_band_id', bandId)),
    ])
    return { tasks, people, songs }
  }, [bandId, eventId])
  async function run(action: PromiseLike<{ data: unknown; error: unknown }>) {
    try { await must(action); state.reload() } catch (error) { fail(error); return false }
  }
  const add = (v: Values) => run(backend().from('tasks').insert({
    band_id: bandId, event_id: eventId ?? null, title: String(v.title),
    song_id: v.song || null, assignee_id: v.assignee || null, due_on: v.due || null,
  }))
  return (
    <Card title={t('checklist')}>
      <Loaded state={state}>
        {({ tasks, people, songs }) => (
          <>
            <List items={tasks} row={(task) => (
              <>
                <label className="check">
                  <input type="checkbox" checked={task.done} onChange={(e) => run(backend().from('tasks').update({ done: e.target.checked }).eq('id', task.id))} />
                  <span>{task.title}<br /><span className="muted">
                    {[songs.find((s) => s.id === task.song_id)?.title, people.find((p) => p.user_id === task.assignee_id)?.profiles?.display_name, task.due_on].filter(Boolean).join(' ・ ')}
                  </span></span>
                </label>
                <Button variant="ghost" onClick={async () => { if (await confirm(t('confirmRemove'))) await run(backend().from('tasks').delete().eq('id', task.id)) }}>{t('remove')}</Button>
              </>
            )} />
            <RecordForm reset submit={t('add')} onSubmit={add} fields={[
              { name: 'title', label: t('task'), required: true, max: 200 },
              { name: 'song', label: t('relatedSong'), type: 'select', options: [{ value: '', label: t('none') }, ...songs.map((s) => ({ value: s.id, label: s.title }))] },
              { name: 'assignee', label: t('assignee'), type: 'select', options: [{ value: '', label: t('none') }, ...people.map((p) => ({ value: p.user_id, label: p.profiles?.display_name ?? '' }))] },
              { name: 'due', label: t('due'), type: 'date' },
            ]} />
          </>
        )}
      </Loaded>
    </Card>
  )
}
