'use client'
import Link from 'next/link'
import { useApp } from './providers'

const SOURCE = 'https://github.com/kumagaias/riff-days'

/** The one footer of the public pages. */
export function Footer() {
  const { t } = useApp()
  return (
    <footer className="footer">
      <nav aria-label={t('footerLinks')}>
        <Link href="/privacy">{t('privacy')}</Link>
        <a href={`${SOURCE}/issues`} target="_blank" rel="noopener noreferrer">{t('contact')}</a>
        <a href={SOURCE} target="_blank" rel="noopener noreferrer">GitHub</a>
      </nav>
      <p>© {new Date().getFullYear()} <a href="https://kumagaias.com" rel="noopener">kumagaias.com</a></p>
    </footer>
  )
}
