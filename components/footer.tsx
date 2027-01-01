'use client'
import Link from 'next/link'
import { contactUrl } from '@/lib/domain/links'
import { useApp } from './providers'


/** The one footer of the public pages. */
export function Footer() {
  const { t, locale } = useApp()
  return (
    <footer className="footer">
      <nav aria-label={t('footerLinks')}>
        <Link href="/privacy">{t('privacy')}</Link>
        <a href={contactUrl(locale)} target="_blank" rel="noopener noreferrer">{t('contact')}</a>
      </nav>
      <p>© {new Date().getFullYear()} <a href="https://kumagaias.com" rel="noopener">kumagaias.com</a></p>
    </footer>
  )
}
