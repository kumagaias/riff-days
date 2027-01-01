'use client'
import Link from 'next/link'
import { List, Loaded } from '@/components/list'
import { useLoad } from '@/components/data'
import { OpenPlans } from '@/components/open-plans'
import { PracticeNext } from '@/components/practice'
import { useApp } from '@/components/providers'
import { useSession } from '@/components/session'
import { Card } from '@/components/ui'
import { formatDateTime } from '@/lib/domain/time'
import { agenda, eventHref, myBands, openPolls } from '@/lib/queries'

export default function Home() {
  const { t, locale } = useApp()
  const { profile } = useSession()
  const state = useLoad(async () => {
    const [bands, plans, polls] = await Promise.all([myBands(profile.id), agenda(new Date().toISOString()), openPolls()])
    const unanswered = polls.filter((p) => p.poll_slots.some((s) => !s.poll_votes.some((v) => v.user_id === profile.id)))
    return { bands, plans, unanswered }
  }, [profile.id])
  return (
    <>
      <h1>{profile.display_name}</h1>
      <OpenPlans />
      <Loaded state={state}>
        {({ bands, plans, unanswered }) => (
          <>
            <Card title={t('nextUp')}>
              <List items={plans.events.slice(0, 5)} row={(e) => (
                <><Link href={eventHref(e)}>{e.title}</Link><span className="muted">{e.bands?.name} ・ {formatDateTime(e.starts_at, locale, profile.timezone)}</span></>
              )} />
            </Card>
            <Card title={t('unanswered')}>
              <List items={unanswered} row={(p) => (
                <><Link href={`/app/polls/${p.id}`}>{p.title}</Link><span className="muted">{bands.find((b) => b.id === p.band_id)?.name}</span></>
              )} />
            </Card>
            {bands.filter((b) => b.role !== 'support').slice(0, 3).map((b) => (
              <PracticeNext key={b.id} bandId={b.id} title={`${t('practice')}: ${b.name}`} />
            ))}
            <Card title={t('bands')}>
              <List items={bands} row={(b) => <><Link href={`/app/bands/${b.id}`}>{b.name}</Link><span className="muted">{t(b.role)}</span></>} />
              <Link className="btn ghost" href="/app/bands">{t('newBand')}</Link>
            </Card>
          </>
        )}
      </Loaded>
    </>
  )
}
