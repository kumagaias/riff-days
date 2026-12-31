'use client'
import Link from 'next/link'
import { useState } from 'react'
import { AiDraft } from '@/components/ai'
import { useBand } from '@/components/band'
import { must, useLoad } from '@/components/data'
import { RecordForm, type Values } from '@/components/form'
import { Loaded } from '@/components/list'
import { useApp } from '@/components/providers'
import { PublicSite, type SitePayload } from '@/components/public-site'
import { Button, Card } from '@/components/ui'
import { backend } from '@/lib/backend'
import { safeUrl, youtubeId } from '@/lib/domain/url'

type Site = { slug: string; intro_ja: string; intro_en: string; youtube_url: string | null; sns_url: string | null; show_area: boolean; show_lives: boolean }

export default function Website() {
  const { t, toast, fail, confirm } = useApp()
  const { band, admin, role } = useBand()
  const [preview, setPreview] = useState<SitePayload | null>(null)
  const state = useLoad(async () => {
    const site = await must<Site | null>(backend().from('band_sites').select('*').eq('band_id', band.id).maybeSingle())
    // Unpublished rows are invisible to the public policy, so a hit means published.
    const live = await must<{ slug: string }[]>(backend().from('public_sites').select('slug').eq('band_id', band.id))
    return { site, liveSlug: live[0]?.slug }
  }, [band.id])

  async function save(v: Values) {
    const youtube = String(v.youtube_url).trim()
    const sns = String(v.sns_url).trim()
    if ((youtube && !youtubeId(youtube)) || (sns && !safeUrl(sns))) { fail({ code: '23514' }); return false }
    const row = {
      slug: String(v.slug), intro_ja: String(v.intro_ja), intro_en: String(v.intro_en), youtube_url: youtube || null, sns_url: sns || null,
      show_area: Boolean(v.show_area), show_lives: Boolean(v.show_lives),
    }
    try {
      await must(state.data?.site
        ? backend().from('band_sites').update(row).eq('band_id', band.id)
        : backend().from('band_sites').insert({ band_id: band.id, ...row }))
      toast('saved'); setPreview(null); state.reload()
    } catch (error) { fail(error); return false }
  }
  async function showPreview() {
    try { setPreview(await must<SitePayload>(backend().rpc('preview_site', { p_band: band.id }))) } catch (error) { fail(error) }
  }
  async function publish(on: boolean) {
    if (!(await confirm(t(on ? 'publish' : 'unpublish')))) return
    try { await must(backend().rpc('publish_band', { p_band: band.id, p_published: on })); toast('saved'); state.reload() } catch (error) { fail(error) }
  }

  return (
    <>
      <Loaded state={state}>
        {({ site, liveSlug }) => (
          <>
            <Card title={t('website')} action={<span className={liveSlug ? 'good' : 'muted'}>{t(liveSlug ? 'published' : 'unpublished')}</span>}>
              {liveSlug && <Link href={`/b/${liveSlug}`}>/b/{liveSlug}</Link>}
              {admin && (
                <RecordForm key={site?.slug ?? 'new'} initial={{ show_lives: true, ...site, youtube_url: site?.youtube_url ?? '', sns_url: site?.sns_url ?? '' }} submit={t('save')} onSubmit={save} fields={[
                  { name: 'slug', label: t('slug'), required: true, max: 40 },
                  { name: 'youtube_url', label: t('youtube'), type: 'url' }, { name: 'sns_url', label: t('sns'), type: 'url' },
                  { name: 'intro_ja', label: t('introJa'), type: 'textarea', max: 2000 },
                  { name: 'intro_en', label: t('introEn'), type: 'textarea', max: 2000 },
                  { name: 'show_area', label: t('showArea'), type: 'checkbox' }, { name: 'show_lives', label: t('showLives'), type: 'checkbox' },
                ]} />
              )}
              {admin && site && (
                <div className="row">
                  <Button variant="ghost" onClick={showPreview}>{t('preview')}</Button>
                  <Button onClick={() => publish(true)}>{t('publish')}</Button>
                  {liveSlug && <Button variant="danger" onClick={() => publish(false)}>{t('unpublish')}</Button>}
                </div>
              )}
            </Card>
            {preview && <Card title={t('preview')}><p className="muted">{t('previewNote')}</p><PublicSite site={preview} /></Card>}
          </>
        )}
      </Loaded>
      {role !== 'support' && <AiDraft bandId={band.id} feature="story" />}
    </>
  )
}
