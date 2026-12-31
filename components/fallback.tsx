'use client'
import Link from 'next/link'
import { Header } from './brand'
import { useApp } from './providers'
import type { Key } from '@/lib/i18n/dictionary'

export function Fallback({ message, retry }: { message: Key; retry?: () => void }) {
  const { t } = useApp()
  return (
    <>
      <Header />
      <main>
        <h1>{t(message)}</h1>
        {retry && <button type="button" className="btn primary" onClick={retry}>{t('reload')}</button>}
        <Link href="/">{t('home')}</Link>
      </main>
    </>
  )
}
