'use client'
import Link from 'next/link'
import { useApp } from '@/components/providers'
import { Card } from '@/components/ui'

export default function More() {
  const { t } = useApp()
  const links = [['/app/music', 'personalSongs'], ['/app/studios', 'studios'], ['/app/tools/tuner', 'tuner'], ['/app/tools/metronome', 'metronome'], ['/app/settings', 'settings']] as const
  return (
    <>
      <h1>{t('more')}</h1>
      <Card><ul className="list">{links.map(([href, key]) => <li key={href}><Link href={href}>{t(key)}</Link></li>)}</ul></Card>
    </>
  )
}
