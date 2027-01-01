'use client'
import { createContext, useCallback, useContext, useEffect, useState, useSyncExternalStore, type ReactNode } from 'react'
import { errorKey, translate, type Key, type Locale } from '@/lib/i18n/dictionary'
import { Dialog } from './dialog'
import { Button } from './ui'

type Ctx = {
  locale: Locale
  setLocale: (l: Locale) => void
  t: (key: Key) => string
  toast: (key: Key) => void
  fail: (error: unknown) => void
  confirm: (message: string) => Promise<boolean>
}
const Context = createContext<Ctx | null>(null)

const listeners = new Set<() => void>()
const subscribe = (fn: () => void) => { listeners.add(fn); return () => void listeners.delete(fn) }
const browserLocale = (): Locale => {
  const saved = window.localStorage.getItem('riffdays.locale')
  return saved === 'ja' || saved === 'en' ? saved : navigator.language.startsWith('ja') ? 'ja' : 'en'
}

export function Providers({ children }: { children: ReactNode }) {
  const locale = useSyncExternalStore<Locale>(subscribe, browserLocale, () => 'ja')
  const [message, setMessage] = useState<{ key: Key; id: number; bad: boolean } | null>(null)
  const [ask, setAsk] = useState<{ text: string; done: (ok: boolean) => void } | null>(null)

  const setLocale = useCallback((next: Locale) => {
    window.localStorage.setItem('riffdays.locale', next)
    listeners.forEach((fn) => fn())
  }, [])
  const t = useCallback((key: Key) => translate(locale, key), [locale])
  const toast = useCallback((key: Key) => setMessage({ key, id: Date.now(), bad: false }), [])
  const fail = useCallback((error: unknown) => setMessage({ key: errorKey(error), id: Date.now(), bad: true }), [])
  const confirm = useCallback((text: string) => new Promise<boolean>((done) => setAsk({ text, done })), [])

  useEffect(() => {
    document.documentElement.lang = locale
    // The first pass after hydration still has the server's language; wait for the reader's.
    if (locale === browserLocale()) delete document.documentElement.dataset.pending
  }, [locale])
  useEffect(() => {
    if (!message) return
    const timer = setTimeout(() => setMessage(null), 4000)
    return () => clearTimeout(timer)
  }, [message])
  useEffect(() => {
    if ('serviceWorker' in navigator && process.env.NODE_ENV === 'production') void navigator.serviceWorker.register('/sw.js')
  }, [])

  const answer = (ok: boolean) => { ask?.done(ok); setAsk(null) }
  return (
    <Context.Provider value={{ locale, setLocale, t, toast, fail, confirm }}>
      {children}
      <div className="toasts" role="status" aria-live="polite">
        {message && <p className={message.bad ? 'toast bad' : 'toast'}>{t(message.key)}</p>}
      </div>
      {ask && (
        <Dialog label={ask.text} onClose={() => answer(false)}>
          <p>{ask.text}</p>
          <div className="row end">
            <Button variant="ghost" onClick={() => answer(false)}>{t('cancel')}</Button>
            <Button variant="danger" onClick={() => answer(true)}>{t('confirm')}</Button>
          </div>
        </Dialog>
      )}
    </Context.Provider>
  )
}

export function useApp(): Ctx {
  const ctx = useContext(Context)
  if (!ctx) throw new Error('Providers missing')
  return ctx
}
