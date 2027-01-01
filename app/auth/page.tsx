'use client'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { Header } from '@/components/brand'
import { must } from '@/components/data'
import { RecordForm, type Values } from '@/components/form'
import { useApp } from '@/components/providers'
import { Button, Card } from '@/components/ui'
import { backend } from '@/lib/backend'
import type { Key } from '@/lib/i18n/dictionary'

type Mode = 'signIn' | 'signUp' | 'forgot' | 'reset'

/** Only same-site paths, so a crafted link cannot send a signed-in user elsewhere. */
function nextPath(): string {
  const next = new URLSearchParams(window.location.search).get('next') ?? ''
  return /^\/(app|join|plan|discover)(\/[\w-]*)*$/.test(next) ? next : '/app'
}

export default function AuthPage() {
  const { t, toast, fail } = useApp()
  const router = useRouter()
  const [mode, setMode] = useState<Mode>(() =>
    typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('token') ? 'reset' : 'signIn')

  const email = { name: 'email', label: t('email'), type: 'email' as const, required: true }
  const password = { name: 'password', label: t(mode === 'reset' ? 'newPassword' : 'password'), type: 'password' as const, required: true }
  const fields = {
    signIn: [email, password],
    signUp: [{ name: 'name', label: t('displayName'), required: true, max: 60 }, email, password],
    forgot: [email],
    reset: [password],
  }[mode]

  async function submit(v: Values) {
    const auth = backend().auth
    const creds = { email: String(v.email), password: String(v.password) }
    try {
      if (mode === 'forgot') {
        await must(auth.requestPasswordReset({ email: creds.email, redirectTo: `${window.location.origin}/auth` }))
        toast('resetSent')
        return
      }
      if (mode === 'reset') {
        const token = new URLSearchParams(window.location.search).get('token') ?? ''
        await must(auth.resetPassword({ token, newPassword: creds.password }))
        toast('saved')
        setMode('signIn')
        return
      }
      if (mode === 'signUp') await must(auth.signUp.email({ ...creds, name: String(v.name) }))
      await must(auth.signIn.email(creds))
      router.replace(nextPath())
    } catch (error) {
      fail(error)
      return false
    }
  }

  const label: Key = mode === 'forgot' ? 'sendReset' : mode === 'reset' ? 'save' : mode
  return (
    <>
      <Header />
      <main>
        <Card title={t(mode === 'forgot' || mode === 'reset' ? 'forgot' : mode)}>
          <RecordForm key={mode} fields={fields} submit={t(label)} onSubmit={submit} />
          <div className="row">
            {mode !== 'signIn' && <Button variant="ghost" onClick={() => setMode('signIn')}>{t('signIn')}</Button>}
            {mode !== 'signUp' && <Button variant="ghost" onClick={() => setMode('signUp')}>{t('signUp')}</Button>}
            {mode === 'signIn' && <Button variant="ghost" onClick={() => setMode('forgot')}>{t('forgot')}</Button>}
          </div>
        </Card>
      </main>
    </>
  )
}
