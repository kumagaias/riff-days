'use client'
import { useState } from 'react'
import { backend } from '@/lib/backend'
import type { AiFeature } from '@/lib/domain/ai'
import { RecordForm, type Values } from './form'
import { useApp } from './providers'
import { Button, Card } from './ui'

/** Explicit, user-started drafting. The result is only shown, never saved or published. */
export function AiDraft({ bandId, feature }: { bandId: string; feature: AiFeature }) {
  const { t, locale, toast, fail } = useApp()
  const [draft, setDraft] = useState('')

  async function generate(v: Values) {
    try {
      const { data } = await backend().auth.getSession()
      const res = await fetch('/api/ai', {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${data.session?.access_token ?? ''}` },
        body: JSON.stringify({ feature, bandId, language: locale, tone: String(v.tone), facts: String(v.facts) }),
      })
      const body = (await res.json()) as { text?: string; code?: string }
      if (!res.ok || !body.text) throw { code: body.code }
      setDraft(body.text)
    } catch (error) { fail(error) }
  }
  return (
    <Card title={t(feature === 'mc' ? 'aiMc' : 'aiStory')}>
      <p className="muted">{t('aiCost')}</p>
      <RecordForm submit={t('generate')} onSubmit={generate} fields={[
        { name: 'tone', label: t('tone'), max: 80 },
        { name: 'facts', label: t('facts'), type: 'textarea', required: true, max: 2000 },
      ]} />
      {draft && (
        <>
          <label className="field wide"><span>{t('draft')}</span><textarea className="control" rows={8} value={draft} onChange={(e) => setDraft(e.target.value)} /></label>
          <Button variant="ghost" onClick={() => navigator.clipboard.writeText(draft).then(() => toast('copied'), fail)}>{t('copy')}</Button>
        </>
      )}
    </Card>
  )
}
