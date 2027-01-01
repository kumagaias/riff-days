'use client'
import { useState } from 'react'
import { backend } from '@/lib/backend'
import type { Key } from '@/lib/i18n/dictionary'
import { must } from './data'
import { RecordForm, type Values } from './form'
import { useApp } from './providers'

export type AuthMode = 'signIn' | 'signUp' | 'forgot' | 'reset'

/** Sign in, sign up and password reset: the same form on /auth and in the header's dialog. */
export function AuthForm({ heading: Heading, start = 'signIn', onSignedIn }: { heading: 'h1' | 'h2'; start?: AuthMode; onSignedIn: () => void }) {
  const { t, toast, fail } = useApp()
  const [mode, setMode] = useState<AuthMode>(start)

  const email = { name: 'email', label: t('email'), type: 'email' as const, required: true, autoComplete: 'email' }
  const password = { name: 'password', label: t(mode === 'reset' ? 'newPassword' : 'password'), type: 'password' as const, required: true, autoComplete: mode === 'signIn' ? 'current-password' : 'new-password' }
  const fields = {
    signIn: [email, password],
    signUp: [{ name: 'name', label: t('displayName'), required: true, max: 60, autoComplete: 'nickname' }, email, password],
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
      onSignedIn()
    } catch (error) {
      fail(error)
      return false
    }
  }

  const label: Key = mode === 'forgot' ? 'sendReset' : mode === 'reset' ? 'save' : mode
  return (
    <div className="auth">
      <Heading>{t(mode === 'forgot' || mode === 'reset' ? 'forgot' : mode)}</Heading>
      <RecordForm key={mode} fields={fields} submit={t(label)} onSubmit={submit} />
      <div className="auth-links">
        {mode === 'signIn' && <button type="button" className="textlink" onClick={() => setMode('forgot')}>{t('forgot')}</button>}
        {mode === 'signIn'
          ? <p className="muted">{t('noAccount')} <button type="button" className="textlink" onClick={() => setMode('signUp')}>{t('signUp')}</button></p>
          : <button type="button" className="textlink" onClick={() => setMode('signIn')}>{t('signIn')}</button>}
      </div>
    </div>
  )
}
