import { createClientFromEnv } from '@aws-amplifygen3/backend-client-js'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { cache } from 'react'
import { Header } from '@/components/brand'
import { PublicSite, type SitePayload } from '@/components/public-site'

// Always read the current snapshot, so unpublishing takes effect at once.
export const dynamic = 'force-dynamic'

const load = cache(async (slug: string): Promise<SitePayload | null> => {
  if (!/^[a-z0-9][a-z0-9-]{2,39}$/.test(slug)) return null
  const { data, error } = await createClientFromEnv().from('public_sites').select('payload').eq('slug', slug).maybeSingle()
  if (error) throw new Error('PUBLIC_SITE_UNAVAILABLE')
  return (data?.payload as SitePayload | undefined) ?? null
})

type Props = { params: Promise<{ slug: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const site = await load((await params).slug)
  if (!site) return { title: 'riffdays', robots: { index: false } }
  const description = (site.intro_ja || site.intro_en).slice(0, 160)
  return { title: site.name, description, openGraph: { title: site.name, description, type: 'website' } }
}

export default async function Page({ params }: Props) {
  const site = await load((await params).slug)
  if (!site) notFound()
  return (
    <>
      <Header />
      <main><PublicSite site={site} /></main>
    </>
  )
}
