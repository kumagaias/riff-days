'use client'
import { safeUrl, youtubeId } from '@/lib/domain/url'
import { formatDateTime } from '@/lib/domain/time'
import { useApp } from './providers'
import { Card } from './ui'

export type SitePayload = {
  name: string; genres: string; area: string; intro_ja: string; intro_en: string
  youtube_url: string | null; sns_url: string | null
  members: { name: string; part: string }[]
  lives: { title: string; starts_at: string; venue: string; venue_url: string | null }[]
}

export function PublicSite({ site }: { site: SitePayload }) {
  const { t, locale } = useApp()
  const intro = (locale === 'ja' ? site.intro_ja : site.intro_en) || site.intro_ja || site.intro_en
  const video = site.youtube_url ? youtubeId(site.youtube_url) : null
  const sns = site.sns_url ? safeUrl(site.sns_url) : null
  return (
    <>
      <h1>{site.name}</h1>
      <p className="muted">{[site.genres, site.area].filter(Boolean).join(' ・ ')}</p>
      {intro && <p style={{ whiteSpace: 'pre-wrap' }}>{intro}</p>}
      {site.lives.length > 0 && (
        <Card title={t('upcoming')}>
          <ul className="list">
            {site.lives.map((live) => (
              <li key={live.starts_at + live.title}>
                <span>{live.title}<br /><span className="muted">{formatDateTime(live.starts_at, locale, 'Asia/Tokyo')} JST</span></span>
                {live.venue_url && safeUrl(live.venue_url)
                  ? <a href={safeUrl(live.venue_url)!} target="_blank" rel="noopener noreferrer">{live.venue || t('venue')}</a>
                  : <span>{live.venue}</span>}
              </li>
            ))}
          </ul>
        </Card>
      )}
      {site.members.length > 0 && (
        <Card title={t('members')}>
          <ul className="list">{site.members.map((m, i) => <li key={i}><span>{m.name}</span><span className="muted">{m.part}</span></li>)}</ul>
        </Card>
      )}
      {video && <iframe title={t('watch')} src={`https://www.youtube-nocookie.com/embed/${video}`} style={{ width: '100%', aspectRatio: '16/9', border: 0 }} allow="encrypted-media; fullscreen" />}
      {sns && <a href={sns} target="_blank" rel="noopener noreferrer">{t('follow')}</a>}
    </>
  )
}
