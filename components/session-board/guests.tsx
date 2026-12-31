'use client'
import { backend } from '@/lib/backend'
import { must, useLoad } from '../data'
import { List, Loaded } from '../list'
import { useApp } from '../providers'
import { Button } from '../ui'

/** Admins remove duplicate or unwanted guest answers; at most 30 guests per band. */
export function Guests({ bandId, onChange }: { bandId: string; onChange: () => void }) {
  const { t, fail, confirm } = useApp()
  const state = useLoad(() => must<{ id: string; name: string }[]>(backend().from('board_guests').select('id, name').eq('band_id', bandId).order('created_at')), [bandId])

  async function remove(id: string) {
    if (!(await confirm(t('confirmRemove')))) return
    try {
      await must(backend().from('board_guests').delete().eq('id', id))
      state.reload()
      onChange()
    } catch (error) { fail(error) }
  }

  return (
    <details className="field wide" onToggle={(e) => { if (e.currentTarget.open) state.reload() }}>
      <summary>{t('guestList')}</summary>
      <Loaded state={state}>
        {(guests) => <List items={guests} row={(g) => <><span>{g.name}</span><Button variant="ghost" onClick={() => remove(g.id)}>{t('remove')}</Button></>} />}
      </Loaded>
    </details>
  )
}
