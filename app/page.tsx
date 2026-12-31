'use client'
import Link from 'next/link'
import { Header } from '@/components/brand'
import { useApp } from '@/components/providers'

export default function Landing() {
  const { t } = useApp()
  return (
    <>
      <Header />
      <main className="hero">
        <h1>{t('tagline')}</h1>
        <p>{t('subcopy')}</p>
        <div className="row">
          <Link className="btn primary" href="/auth">{t('signIn')} / {t('signUp')}</Link>
          <Link className="btn ghost" href="/demo">{t('tryDemo')}</Link>
        </div>
      </main>
    </>
  )
}
