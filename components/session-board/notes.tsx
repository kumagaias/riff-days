'use client'
import { backend } from '@/lib/backend'
import { members } from '@/lib/queries'
import { must, useLoad } from '../data'
import { RecordForm, type Values } from '../form'
import { useApp } from '../providers'

/** Who leads a candidate song, and what to practise on it. */
export function CandidateNotes({ candidateId, bandId }: { candidateId: string; bandId: string }) {
  const { t, fail, toast } = useApp()
  const state = useLoad(async () => {
    const [row, people] = await Promise.all([
      must<{ assignee_id: string | null; note: string } | null>(backend().from('song_candidates').select('assignee_id, note').eq('id', candidateId).maybeSingle()),
      members(bandId),
    ])
    return row ? { ...row, people } : null
  }, [candidateId])
  const data = state.data
  if (!data) return null
  const lead = data.people.find((p) => p.user_id === data.assignee_id)?.profiles?.display_name
  async function save(v: Values) {
    try {
      await must(backend().from('song_candidates').update({ assignee_id: v.assignee || null, note: String(v.note) }).eq('id', candidateId))
      toast('saved'); state.reload()
    } catch (error) { fail(error); return false }
  }
  return (
    <details className="notes">
      <summary>{t('notesTitle')}{(lead || data.note) && <span className="muted">&nbsp;{[lead, data.note].filter(Boolean).join(' ・ ')}</span>}</summary>
      <RecordForm submit={t('save')} onSubmit={save} initial={{ assignee: data.assignee_id ?? '', note: data.note }} fields={[
        { name: 'assignee', label: t('leadPerson'), type: 'select', options: [{ value: '', label: t('none') }, ...data.people.map((p) => ({ value: p.user_id, label: p.profiles?.display_name ?? '' }))] },
        { name: 'note', label: t('practiceNote'), max: 300 },
      ]} />
    </details>
  )
}
