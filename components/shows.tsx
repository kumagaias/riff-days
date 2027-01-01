'use client'
import { backend } from '@/lib/backend'
import { safeUrl } from '@/lib/domain/url'
import { must, useLoad } from './data'
import { RecordForm, type Values } from './form'
import { List, Loaded } from './list'
import { ExternalLink } from './plan'
import { useApp } from './providers'
import { Button, Card } from './ui'

export type Show = { id: string; country: string; city: string; venue: string; title: string; kind: string; artists: string; genres: string; start_date: string | null; end_date: string | null; status: 'scheduled' | 'postponed' | 'cancelled' | 'unknown'; official_url: string; lineup_url?: string | null; areas?: string[]; verified_on: string; places?: [number, number][] }

/** Hand the official page to a chat app, or copy it where sharing is not offered. */
export function ShareShow({ show }: { show: Show }) {
  const { t, toast } = useApp()
  // Cancelling the share sheet rejects; there is nothing to report then.
  const share = async () => {
    try {
      if (navigator.share) await navigator.share({ title: show.title, url: show.official_url })
      else if (navigator.clipboard) { await navigator.clipboard.writeText(show.official_url); toast('copied') }
    } catch { /* closed by the reader */ }
  }
  return <Button variant="ghost" aria-label={t('shareEvent')} onClick={() => void share()}>{t('share')}</Button>
}

/** Events the catalog does not have, kept as the reader's own links. */
export function Bookmarks() {
  const { t, fail } = useApp()
  const state = useLoad(() => must<{ id: string; title: string; url: string }[]>(backend().from('bookmarks').select('*').order('created_at').limit(50)), [])
  async function run(action: () => Promise<unknown>) {
    try { await action(); state.reload() } catch (error) { fail(error); return false }
  }
  async function add(v: Values) {
    const url = safeUrl(String(v.url))
    if (!url) { fail({ code: '23514' }); return false }
    return run(() => must(backend().from('bookmarks').insert({ title: String(v.title).trim(), url })))
  }
  return (
    <Card title={t('myLinks')}>
      <Loaded state={state}>
        {(rows) => <List items={rows} row={(b) => (
          <>
            <ExternalLink href={b.url}>{b.title}</ExternalLink>
            <Button variant="ghost" onClick={() => run(() => must(backend().from('bookmarks').delete().eq('id', b.id)))}>{t('remove')}</Button>
          </>
        )} />}
      </Loaded>
      <RecordForm reset submit={t('add')} onSubmit={add} fields={[
        { name: 'title', label: t('linkName'), required: true, max: 160 },
        { name: 'url', label: t('linkUrl'), type: 'url', required: true, max: 500 },
      ]} />
    </Card>
  )
}
