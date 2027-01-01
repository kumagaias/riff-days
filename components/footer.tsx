'use client'
import Link from 'next/link'
import { contactUrl } from '@/lib/domain/links'
import { useApp } from './providers'


/** The one footer of the public pages. */
export function Footer() {
  const { t, locale, setLocale } = useApp()
  return (
    <footer className="footer">
      <nav aria-label={t('footerLinks')}>
        <Link href="/privacy">{t('privacy')}</Link>
        <a href={contactUrl(locale)} target="_blank" rel="noopener noreferrer">{t('contact')}</a>
      </nav>
      <div className="langs" role="group" aria-label={t('language')}>
        {(['ja', 'en'] as const).map((l) => <button key={l} type="button" className="textlink" lang={l} aria-pressed={locale === l} onClick={() => setLocale(l)}>{l === 'ja' ? '日本語' : 'English'}</button>)}
      </div>
      <p>© {new Date().getFullYear()} <a href="https://kumagaias.com" rel="noopener">kumagaias.com</a></p>
    </footer>
  )
}
