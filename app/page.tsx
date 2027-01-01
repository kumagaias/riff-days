'use client'
import Link from 'next/link'
import { Header } from '@/components/brand'
import { useApp } from '@/components/providers'

export default function Landing() {
  const { t } = useApp()
  return (
    <>
      <Header />
      <main className="landing">
        <section className="stageshot">
          <div>
            <h1>{t('headline')}</h1>
            <p>{t('tagline')}</p>
            <div className="row">
              <Link className="btn primary" href="/new">{t('startPoll')}</Link>
              <Link className="btn ghost" href="/demo">{t('tryDemo')}</Link>
              <Link className="btn ghost" href="/auth">{t('startOwn')}</Link>
            </div>
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/img/hero.webp" alt="" width={1042} height={520} />
        </section>
        <ul className="pillars">
          <li><h2>{t('areaPlay')}</h2><p>{t('playWhy')}</p><Link href="/studios">{t('studioSearch')}</Link></li>
          <li><h2>{t('discover')}</h2><p>{t('discoverWhy')}</p><Link href="/discover">{t('findShows')}</Link></li>
          <li>
            <h2>{t('gather')}</h2><p>{t('gatherWhy')}</p>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/img/festival.webp" alt="" width={492} height={216} />
          </li>
        </ul>
        <footer><Link href="/privacy">{t('privacy')}</Link></footer>
      </main>
    </>
  )
}
