// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { calls, state } from './fake'
import { event, tables } from './fixtures'

const nav = vi.hoisted(() => ({ params: { id: 'b1', token: 'tok' } }))
vi.mock('@/lib/backend', async () => { const { fake } = await import('./fake'); return { backend: () => fake } })
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }), usePathname: () => '/app', useParams: () => nav.params }))
vi.mock('next/link', () => ({ default: ({ href, children, ...p }: { href: string; children: ReactNode }) => <a href={href} {...p}>{children}</a> }))

import { BandRoom } from '@/components/band'
import { Providers } from '@/components/providers'
import { AppShell } from '@/components/session'
import { mapSearch, matches, webSearch } from '@/lib/domain/links'

const slot = { id: 'd1', poll_id: 'p', poll: '', starts_at: event.starts_at, ends_at: event.ends_at, place: '', answers: [{ name: 'Ben', a: 'yes', guest: false }] }
const plan = {
  title: 'February', token: 'answer-token', chosen_slot: 'd1', chosen_candidate: 'c1',
  slots: [slot, { ...slot, id: 'd2' }],
  candidates: [{ id: 'c1', label: 'Kite', url: 'https://example.com/book', votes: 2 }, { id: 'c2', label: 'Loft', url: '', votes: 0 }],
}
const show = { id: 'ev1', country: 'JP', city: 'Chiba', venue: 'Park', title: 'Sample Fest', kind: 'festival', start_date: '2027-09-11', end_date: '2027-09-12', status: 'scheduled', official_url: 'https://example.com/fest', verified_on: '2027-01-01' }
const gather = {
  id: 'g1', title: 'Go together', meeting_place: 'North gate', starts_at: event.starts_at, ends_at: event.ends_at, note: '',
  discovery_events: { venue: 'Park', city: 'Chiba', official_url: 'https://example.com/fest' },
  gather_members: [{ user_id: 'u1', attendance: 'yes', ticket: 'bought', profiles: { display_name: 'Aki' } }],
  spots: [{ id: 's1', kind: 'lunch', label: 'Soba', url: 'https://example.com/soba', created_by: 'u1', spot_votes: [] }],
}

const shown = (text: string | RegExp) => waitFor(() => expect(screen.getAllByText(text).length).toBeGreaterThan(0))
const press = async (name: string | RegExp) => act(async () => { fireEvent.click(screen.getAllByRole('button', { name })[0]!) })
const fill = (label: string | RegExp, value: string) => fireEvent.change(screen.getAllByLabelText(label)[0]!, { target: { value } })
const submit = async (name: string) => act(async () => { fireEvent.submit(screen.getAllByRole('button', { name }).at(-1)!.closest('form')!) })
const args = (name: string) => calls.filter((c) => c.name === name).map((c) => c.args[0])

beforeEach(() => {
  calls.length = 0
  Object.assign(state, {
    user: { id: 'u1', name: 'Aki' }, error: null,
    rpc: { plan_get: plan, band_interests: [{ event_id: 'ev1', title: 'Sample Fest', start_date: '2027-09-11', name: 'Ben', state: 'going' }] },
    tables: {
      ...tables(),
      catalog_studios: [{ id: 'cat1', country: 'JP', city: 'Tokyo', station: 'Ebisu', name: 'Catalog Room', features: '', booking_url: 'https://example.com/b', source_url: 'https://example.com/s', verified_on: '2027-01-01' }],
      countries: [{ code: 'JP', label_ja: '日本', label_en: 'Japan' }],
      discovery_events: [show],
      interests: [{ state: 'interested', interest_shares: [] }],
      gathers: [gather],
    },
  })
  window.localStorage.setItem('riffdays.locale', 'en')
})
afterEach(() => { cleanup(); window.localStorage.clear(); window.sessionStorage.clear(); window.location.hash = '' })

describe('v2', () => {
  it('builds external searches and matches every typed word', () => {
    expect(mapSearch(' Chiba lunch ')).toBe('https://www.google.com/maps/search/?api=1&query=Chiba%20lunch')
    expect(webSearch('a&b')).toBe('https://www.google.com/search?q=a%26b')
    expect(matches(['Catalog Room', 'Ebisu'], 'room ebisu')).toBe(true)
    expect(matches(['Catalog Room'], 'room shibuya')).toBe(false)
  })

  it('the organizer decides, adds studios and saves the plan to a band', async () => {
    window.location.hash = '#manage-token'
    const { default: Plan } = await import('@/app/plan/page')
    render(<Providers><Plan /></Providers>)
    await shown('February')
    await press('Undo')
    await press('Decide this date')
    await press('Delete')
    expect(args('rpc.plan_decide')[0]).toMatchObject({ p_manage: 'manage-token', p_item: 'd1', p_on: false })
    expect(args('rpc.plan_remove')[0]).toMatchObject({ p_candidate: 'c1' })
    await shown('Catalog Room')
    await press('Add')
    expect(args('rpc.plan_add')[0]).toMatchObject({ p_ref: 'cat1' })
    fill('Studio name', 'My room')
    await submit('Add')
    expect(args('rpc.plan_add')[1]).toMatchObject({ p_label: 'My room' })
    await shown('Save this to your band')
    await waitFor(() => expect(screen.getAllByRole('button', { name: 'Save this to your band' }).length).toBeGreaterThan(0))
    await press('Save this to your band')
    expect(args('rpc.plan_claim')[0]).toMatchObject({ p_manage: 'manage-token' })
    await shown('Saved to your band')
  })

  it('without the organizer address there is nothing to manage', async () => {
    const { default: Plan } = await import('@/app/plan/page')
    render(<Providers><Plan /></Providers>)
    await shown('Open this page with your organizer address.')
  })

  it('finds shows, keeps interest private and shares it only on request', async () => {
    const { default: Discover } = await import('@/app/discover/page')
    render(<Providers><Discover /></Providers>)
    await shown('Sample Fest')
    fill('Name, place or artist', 'Chiba%,')
    await shown('Only you can see this until you share it.')
    await press('Want to go')
    expect(args('interests.update')[0]).toMatchObject({ state: 'going' })
    await press(/Share with/)
    expect(args('interest_shares.insert')[0]).toMatchObject({ event_id: 'ev1', band_id: 'b1' })
    cleanup()
    state.user = null
    render(<Providers><Discover /></Providers>)
    await shown(/Sign in to save events/)
    expect(screen.queryByRole('button', { name: 'Want to go' })).toBeNull()
    const { default: Studios } = await import('@/app/studios/page')
    cleanup()
    render(<Providers><Studios /></Providers>)
    await shown('Catalog Room')
  })

  it('a band sees shared events, plans a get-together and picks a place to eat', async () => {
    const { default: BandGather } = await import('@/app/app/bands/[id]/gather/page')
    render(<Providers><AppShell><BandRoom><BandGather /></BandRoom></AppShell></Providers>)
    await shown('Ben (Want to go)')
    await press('Plan a get-together')
    expect(args('gathers.insert')[0]).toMatchObject({ event_id: 'ev1', band_id: 'b1' })
    fill('Title', 'Beers')
    await submit('Create')
    expect(args('gathers.insert')[1]).toMatchObject({ title: 'Beers' })
    cleanup()
    nav.params = { id: 'g1', token: 'tok' }
    const { default: Gather } = await import('@/app/app/gather/[id]/page')
    render(<Providers><AppShell><Gather /></AppShell></Providers>)
    await shown('Soba')
    await press('Maybe')
    await press('Vote')
    await press('Add to my calendar')
    expect(args('gather_members.upsert')[0]).toMatchObject({ attendance: 'maybe', ticket: 'bought' })
    expect(args('spot_votes.insert')[0]).toMatchObject({ spot_id: 's1' })
    expect(args('personal_events.insert')[0]).toMatchObject({ label: 'Go together' })
    fill('Place name', 'Udon')
    await submit('Add')
    expect(args('spots.insert')[0]).toMatchObject({ label: 'Udon', kind: 'lunch' })
    nav.params = { id: 'b1', token: 'tok' }
  })
})
