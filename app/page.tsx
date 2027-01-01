'use client'
import Link from 'next/link'
import { Header } from '@/components/brand'
import { useApp } from '@/components/providers'

export default function Landing() {
  const { t } = useApp()
  const steps = [['stepDates', 'stepDatesWhy'], ['stepStudio', 'stepStudioWhy'], ['stepSongs', 'stepSongsWhy'], ['stepRecordings', 'stepRecordingsWhy']] as const
  return (
    <>
      <Header />
      <main className="hero">
        <h1>{t('headline')}</h1>
        <p>{t('lead')}</p>
        <ol className="list set">
          {steps.map(([title, why]) => <li key={title}><span>{t(title)}<span className="muted tally">{t(why)}</span></span></li>)}
        </ol>
        <div className="row">
          <Link className="btn primary" href="/new">{t('pollNoAccount')}</Link>
          <Link className="btn ghost" href="/auth">{t('startOwn')}</Link>
          <Link className="btn ghost" href="/demo">{t('tryDemo')}</Link>
        </div>
        <p className="muted">{t('tagline')}</p>
      </main>
    </>
  )
}
