'use client'
import Link from 'next/link'
import { Header } from '@/components/brand'
import { Catalog } from '@/components/catalog'
import { useApp } from '@/components/providers'

export default function StudioSearch() {
  const { t } = useApp()
  return (
    <>
      <Header />
      <main>
        <h1>{t('studioSearch')}</h1>
        <p className="muted">{t('studioSearchNote')}</p>
        <Catalog />
        <p><Link href="/new">{t('pollNoAccount')}</Link></p>
      </main>
    </>
  )
}
