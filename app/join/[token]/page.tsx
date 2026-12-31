'use client'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import { AppShell } from '@/components/session'
import { must } from '@/components/data'
import { useApp } from '@/components/providers'
import { Button, Card } from '@/components/ui'
import { backend } from '@/lib/backend'

function Accept() {
  const { token } = useParams<{ token: string }>()
  const { t, fail } = useApp()
  const router = useRouter()
  async function accept() {
    try {
      const band = await must<string>(backend().rpc('accept_invite', { p_token: token }))
      router.replace(`/app/bands/${band}`)
    } catch (error) { fail(error) }
  }
  return (
    <Card title={t('joinTitle')}>
      <Button onClick={accept}>{t('join')}</Button>
      <Link href="/app">{t('cancel')}</Link>
    </Card>
  )
}

/** Signed-out visitors are sent to /auth and returned here afterwards. */
export default function Join() {
  return <AppShell><Accept /></AppShell>
}
