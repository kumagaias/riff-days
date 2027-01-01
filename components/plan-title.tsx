'use client'
import { useState, type FormEvent } from 'react'
import { useApp } from './providers'
import { Button } from './ui'

/** The plan's title, with a way to change it. */
export function PlanTitle({ title, onRename }: { title: string; onRename: (title: string) => Promise<false | undefined> }) {
  const { t } = useApp()
  const [draft, setDraft] = useState<string | null>(null)
  async function save(event: FormEvent) {
    event.preventDefault()
    if (draft?.trim() && (await onRename(draft.trim())) !== false) setDraft(null)
  }
  if (draft === null) {
    return (
      <div className="title-row">
        <h1>{title}</h1>
        <Button variant="ghost" aria-label={t('editTitle')} onClick={() => setDraft(title)}>✎</Button>
      </div>
    )
  }
  return (
    <form className="linkrow" onSubmit={save}>
      <input className="control" required maxLength={80} autoFocus aria-label={t('pollName')} value={draft} onChange={(e) => setDraft(e.target.value)} />
      <Button type="submit">{t('save')}</Button>
      <Button variant="ghost" onClick={() => setDraft(null)}>{t('cancel')}</Button>
    </form>
  )
}
