'use client'
import Link from 'next/link'
import { must, useLoad } from '@/components/data'
import { RecordForm, type Values } from '@/components/form'
import { List, Loaded } from '@/components/list'
import { useApp } from '@/components/providers'
import { useSession } from '@/components/session'
import { Button, Card } from '@/components/ui'
import { backend } from '@/lib/backend'
import { formatDateTime, overlaps, zonedToUtc } from '@/lib/domain/time'
import { agenda, eventHref } from '@/lib/queries'

export default function CalendarPage() {
  const { t, locale, fail, confirm } = useApp()
  const { profile } = useSession()
  const state = useLoad(() => agenda(new Date().toISOString()), [])

  async function add(v: Values) {
    try {
      await must(backend().from('personal_events').insert({
        label: String(v.label), starts_at: zonedToUtc(String(v.start), profile.timezone), ends_at: zonedToUtc(String(v.end), profile.timezone),
      }))
      state.reload()
    } catch (error) { fail(error); return false }
  }
  async function remove(id: string) {
    if (!(await confirm(t('confirmRemove')))) return
    try { await must(backend().from('personal_events').delete().eq('id', id)); state.reload() } catch (error) { fail(error) }
  }

  return (
    <>
      <h1>{t('calendar')}</h1>
      <Loaded state={state}>
        {({ events, personal }) => {
          const all = [
            ...events.map((e) => ({ ...e, label: `${e.bands?.name ?? ''}: ${e.title}`, href: eventHref(e) })),
            ...personal.map((p) => ({ ...p, label: `${t('personalEvent')}: ${p.label}`, href: null })),
          ].sort((a, b) => a.starts_at.localeCompare(b.starts_at))
          return (
            <Card>
              <List items={all} row={(item) => (
                <>
                  <span>
                    {item.href ? <Link href={item.href}>{item.label}</Link> : item.label}<br />
                    <span className="muted">{formatDateTime(item.starts_at, locale, profile.timezone)} – {formatDateTime(item.ends_at, locale, profile.timezone)}</span>
                    {all.some((o) => o.id !== item.id && overlaps(o, item)) && <><br /><span className="warn">⚠ {t('conflict')}</span></>}
                  </span>
                  {!item.href && <Button variant="danger" onClick={() => remove(item.id)}>{t('remove')}</Button>}
                </>
              )} />
            </Card>
          )
        }}
      </Loaded>
      <Card title={t('addPersonal')}>
        <p className="muted">{t('onlyYou')}</p>
        <RecordForm reset submit={t('add')} onSubmit={add} fields={[
          { name: 'label', label: t('title'), required: true, max: 120 },
          { name: 'start', label: t('start'), type: 'datetime-local', required: true },
          { name: 'end', label: t('end'), type: 'datetime-local', required: true },
        ]} />
      </Card>
    </>
  )
}
