'use client'
import Link from 'next/link'
import { Catalog } from '@/components/catalog'
import { useApp } from '@/components/providers'
import { PublicFrame, useSignedIn } from '@/components/public-frame'

export default function StudioSearch() {
  const { t } = useApp()
  const signed = useSignedIn()
  return (
    <PublicFrame>
        <h1>{t('studioSearch')}</h1>
        <p className="muted">{t('studioSearchNote')}</p>
        <Catalog />
        {signed && <p><Link href="/app/studios">{t('myStudios')}</Link></p>}
        <p><Link href="/new">{t('pollNoAccount')}</Link></p>
    </PublicFrame>
  )
}
