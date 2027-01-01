'use client'
import { useRouter } from 'next/navigation'
import { AuthForm } from '@/components/auth-form'
import { Header } from '@/components/brand'

/** Only same-site paths, so a crafted link cannot send a signed-in user elsewhere. */
function nextPath(): string {
  const next = new URLSearchParams(window.location.search).get('next') ?? ''
  return /^\/(app|join|plan|discover)(\/[\w-]*)*$/.test(next) ? next : '/app'
}

export default function AuthPage() {
  const router = useRouter()
  const reset = typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('token')
  return (
    <>
      <Header />
      <main className="auth-page">
        <AuthForm heading="h1" start={reset ? 'reset' : 'signIn'} onSignedIn={() => router.replace(nextPath())} />
      </main>
    </>
  )
}
