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
import { parseClock } from '@/lib/domain/board'
import { onDays, toIcs } from '@/lib/domain/ics'
import { distanceKm, flag, monthsAfter, sortShows } from '@/lib/domain/shows'
import { clashing, freeTime } from '@/lib/domain/fest'
import { countryOfTimeZone } from '@/lib/domain/shows'
import { firstPaint } from '@/lib/i18n/first-paint'
import { mapSearch, matches, webSearch } from '@/lib/domain/links'

const slot = { id: 'd1', poll_id: 'p', poll: '', starts_at: event.starts_at, ends_at: event.ends_at, place: '', answers: [{ name: 'Ben', a: 'yes', guest: false }] }
const plan = {
  title: 'February', token: 'answer-token', chosen_slot: 'd1', chosen_candidate: 'c1', deadline: null, comments: [],
  slots: [slot, { ...slot, id: 'd2' }],
  candidates: [{ id: 'c1', kind: 'studio', label: 'Kite', url: 'https://example.com/book', votes: 2 }, { id: 'c2', kind: 'studio', label: 'Loft', url: '', votes: 0 }],
}
const show = { id: 'ev1', country: 'JP', city: 'Chiba', venue: 'Park', title: 'Sample Fest', kind: 'festival', start_date: '2027-09-11', end_date: '2027-09-12', status: 'scheduled', official_url: 'https://example.com/fest', verified_on: '2027-01-01', places: [[35.6, 140.2]] }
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
const nearestFirst = async () => {
  await act(async () => { fireEvent.click(screen.getByRole('combobox', { name: /Sort/ })) })
  await act(async () => { fireEvent.click(screen.getByRole('option', { name: 'Nearest to me' }).querySelector('button')!) })
}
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
    fill('Name, place or artist', 'chiba')
    await shown('Only you can see this until you share it.')
    await act(async () => { fireEvent.click(screen.getByRole('combobox', { name: /Country/ })) })
    await press('🇯🇵 Japan')
    await press('Pick dates')
    fill('From', '2027-09-01')
    fill('To', '2027-09-30')
    await press('Next 3 months')
    await press('Any date')
    // No position is available here, so asking for it says so and keeps the date order.
    await nearestFirst()
    await shown(/Could not get your position/)
    const ask = vi.fn((ok: (p: unknown) => void) => ok({ coords: { latitude: 35.68, longitude: 139.76 } }))
    Object.defineProperty(navigator, 'geolocation', { value: { getCurrentPosition: ask }, configurable: true })
    await nearestFirst()
    await shown(/about 41 km/)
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
    await shown(/Want to go 1: Ben/)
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

describe('v2 follow-up', () => {
  it('closes the country list on an outside press and on Escape', async () => {
    const { default: Privacy } = await import('@/app/privacy/page')
    render(<Providers><Privacy /></Providers>)
    expect(screen.queryByLabelText('Menu')).toBeNull()
    for (const dismiss of [() => fireEvent.pointerDown(document.body), () => fireEvent.keyDown(document.body, { key: 'Escape' })]) {
      await act(async () => { fireEvent.click(screen.getByRole('combobox', { name: /Country/ })) })
      expect(screen.getByRole('listbox')).toBeTruthy()
      await act(async () => { dismiss() })
      expect(screen.queryByRole('listbox')).toBeNull()
    }
  })

  it('guesses the country from the clock and opens the sign-in dialog from the header', async () => {
    expect(['Asia/Tokyo', 'Europe/London', 'America/Toronto', 'America/Chicago', 'Australia/Perth', 'Asia/Seoul'].map(countryOfTimeZone)).toEqual(['JP', 'GB', 'CA', 'US', 'AU', ''])
    state.user = null
    const { default: Privacy } = await import('@/app/privacy/page')
    render(<Providers><Privacy /></Providers>)
    await shown('Sign in')
    expect(screen.queryByRole('link', { name: 'My bands' })).toBeNull()
    await press('Sign in')
    expect(screen.getByRole('dialog', { name: 'Sign in' })).toBeTruthy()
    const backdrop = () => screen.getByRole('dialog').parentElement!
    fill('Email', 'a@example.com')
    fireEvent.mouseDown(backdrop())
    expect(screen.getByRole('dialog')).toBeTruthy()
    fill('Email', '')
    await act(async () => { fireEvent.mouseDown(backdrop()) })
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('hides the prerendered Japanese until the reader\'s language is on screen', async () => {
    window.localStorage.setItem('riffdays.locale', 'en')
    new Function(firstPaint)()
    expect(document.documentElement.hasAttribute('data-pending')).toBe(true)
    render(<Providers><p>page</p></Providers>)
    expect(document.documentElement.hasAttribute('data-pending')).toBe(false)
  })

  it('does not offer a time that has already gone by today', async () => {
    const { default: NewPoll } = await import('@/app/new/page')
    render(<Providers><NewPoll /></Providers>)
    const today = new Intl.DateTimeFormat('en', { year: 'numeric', month: 'long', day: 'numeric' }).format(new Date())
    await press('Exact times')
    fill('Title', 'Tonight')
    await press(today)
    await act(async () => { fireEvent.change(screen.getByLabelText('Start time'), { target: { value: '00:00' } }) })
    await shown('Past')
    expect((screen.getByRole('button', { name: 'Create the link' }) as HTMLButtonElement).disabled).toBe(true)
  })

  it('finds clashes and shared free time, and lets a member pick acts', async () => {
    const act = (id: string, starts: string, ends: string, who: string[] = []) => ({ id, day: '2027-09-11', starts, ends, artist: `Act ${id}`, stage: 'Green', created_by: 'u1', fest_wants: who.map((user_id) => ({ user_id })) })
    const acts = [act('A', '12:00:00', '13:00:00', ['u1']), act('B', '12:30:00', '13:30:00', ['u1']), act('C', '15:00:00', '16:00:00'), act('D', '16:00:00', '17:00:00', ['u1'])]
    expect([...clashing(acts.slice(0, 2))].sort()).toEqual(['A', 'B'])
    expect(clashing([acts[2]!, acts[3]!]).size).toBe(0)
    expect(freeTime(acts, [acts[0]!, acts[1]!, acts[3]!])).toEqual([{ starts: '13:30:00', ends: '16:00:00' }])
    expect(freeTime(acts, [])).toEqual([{ starts: '12:00:00', ends: '17:00:00' }])
    expect(freeTime([], [])).toEqual([])

    nav.params = { id: 'b1', token: 'tok', event: 'ev1' } as typeof nav.params
    Object.assign(state.tables, { discovery_events: [show], fest_acts: acts })
    const { default: FestDay } = await import('@/app/app/bands/[id]/fest/[event]/page')
    render(<Providers><AppShell><BandRoom><FestDay /></BandRoom></AppShell></Providers>)
    await shown('13:30–16:00')
    await shown(/12:00 Act A ⇔ 12:30 Act B/)
    await press('Act C Want to see')
    expect(args('fest_wants.insert')[0]).toMatchObject({ act_id: 'C' })
    await press('Act A Want to see')
    expect(args('fest_wants.delete')).toHaveLength(1)
    await press('Act D Delete')
    await press('Confirm')
    expect(args('fest_acts.delete')).toHaveLength(1)
    fill('Act', 'New act')
    fill('From', '18:00')
    fill('To', '19:00')
    await submit('Add')
    expect(args('fest_acts.insert')[0]).toMatchObject({ artist: 'New act', day: '2027-09-11', starts: '18:00', ends: '19:00' })
  })

  it('orders shows and measures distances', () => {
    const list = [
      { title: 'B', country: 'US', start_date: '2027-03-01', places: [[34, -118]] as [number, number][] },
      { title: 'A', country: 'JP', start_date: '2027-05-01', places: [[35.6, 139.7], [34.8, 135.5]] as [number, number][] },
      { title: 'C', country: 'GB', start_date: null },
    ]
    const names = (sort: 'soon' | 'name' | 'country' | 'near', here: [number, number] | null = null) => sortShows(list, sort, here).map((s) => s.title).join('')
    expect([names('soon'), names('name'), names('country'), names('near', [34.7, 135.5]), names('near')]).toEqual(['BAC', 'ABC', 'CAB', 'ABC', 'BAC'])
    expect(Math.round(distanceKm([35.68, 139.77], [34.70, 135.50]) / 10) * 10).toBe(400)
    expect([flag('JP'), flag('x'), monthsAfter('2027-11-30', 3)]).toEqual(['🇯🇵', '', '2028-02-29'])
  })

  it('reads typed positions and writes a calendar file', () => {
    expect([parseClock('1:23'), parseClock('95'), parseClock('1:75'), parseClock('soon'), parseClock('999:00')]).toEqual([83, 95, null, null, null])
    const day = { id: 'f', label: 'Fest, day; 1', start_date: '2027-02-13', end_date: '2027-02-14' }
    const timed = { id: 'r', label: 'Rehearsal', starts_at: '2027-02-13T10:00:00Z', ends_at: '2027-02-13T12:00:00Z' }
    const file = toIcs([day, timed, { ...day, id: 'g', end_date: null }], new Date('2027-01-01T00:00:00Z'))
    expect(file).toContain('DTSTART;VALUE=DATE:20270213\r\nDTEND;VALUE=DATE:20270215')
    expect(file).toContain('DTSTART:20270213T100000Z')
    expect(file).toContain('SUMMARY:Fest\\, day\\; 1')
    expect(onDays(timed, day, 'Asia/Tokyo')).toBe(true)
    expect(onDays({ starts_at: '2027-02-12T13:00:00Z', ends_at: '2027-02-12T15:00:00Z' }, day, 'Asia/Tokyo')).toBe(false)
  })

  it('the organizer sets a deadline and deletes the plan', async () => {
    window.location.hash = '#manage-token'
    const { default: Plan } = await import('@/app/plan/page')
    render(<Providers><Plan /></Providers>)
    await shown(/Answers close/)
    fill('Or pick a time', '2027-02-01T12:00')
    await submit('Set the deadline')
    expect(args('rpc.plan_deadline')[0]).toMatchObject({ p_manage: 'manage-token' })
    const before = Date.now()
    await press('In 1 week')
    const chosen = Date.parse((args('rpc.plan_deadline')[1] as { p_deadline: string }).p_deadline)
    expect(Math.round((chosen - before) / 86_400_000)).toBe(7)
    await press('Delete this plan')
    await press('Confirm')
    await shown('Plan deleted')
  })

  it('the organizer picks a studio on its own page once the place is known', async () => {
    window.location.hash = '#manage-token'
    const { default: Choose } = await import('@/app/plan/studios/page')
    render(<Providers><Choose /></Providers>)
    await shown(/Share your location/)
    expect(screen.queryByText('Catalog Room')).toBeNull()
    fill('Area, station or name', 'ebisu')
    await shown('Catalog Room')
    await press('Add')
    expect(args('rpc.plan_add')[0]).toMatchObject({ p_manage: 'manage-token', p_ref: 'cat1' })
    fill('Studio name', 'My room')
    await act(async () => { fireEvent.submit(screen.getByLabelText('Studio name').closest('form')!) })
    expect(args('rpc.plan_add')[1]).toMatchObject({ p_label: 'My room' })
  })

  it('suggests a title and lets the organizer rename the plan', async () => {
    const { suggestTitle } = await import('@/lib/domain/poll-title')
    const feb = new Date('2027-02-10T00:00:00Z')
    expect(suggestTitle('ja', 'Echo', feb)).toBe('Echo 2月のリハ')
    expect(suggestTitle('en', undefined, feb, 0)).toBe('February jam session')
    window.location.hash = '#manage-token'
    const { default: Plan } = await import('@/app/plan/page')
    render(<Providers><Plan /></Providers>)
    await shown('February')
    await press('Rename')
    fill('Title', 'Spring practice')
    await submit('Save')
    expect(args('rpc.plan_rename')[0]).toMatchObject({ p_manage: 'manage-token', p_title: 'Spring practice' })
  })

  it('lists the plans still collecting answers on the calendar', async () => {
    window.localStorage.setItem('riffdays.plans', JSON.stringify(['manage-token']))
    state.rpc = { ...state.rpc, plan_get: { ...plan, chosen_slot: null, deadline: null } }
    const { default: Calendar } = await import('@/app/app/calendar/page')
    render(<Providers><AppShell><Calendar /></AppShell></Providers>)
    await shown('Collecting answers')
    expect((screen.getAllByRole('link', { name: 'February' }).pop() as HTMLAnchorElement).getAttribute('href')).toBe('/plan#manage-token')
  })

  it('a station name also finds the studios around that station, closest first', async () => {
    const { stationPoint, nearStation } = await import('@/lib/domain/shows')
    const listed = [{ station: '恵比寿駅', places: [[35.647, 139.71] as [number, number]] }, { station: '渋谷駅', places: [[35.658, 139.702] as [number, number]] }, { station: '心斎橋駅', places: [[34.675, 135.501] as [number, number]] }]
    const ebisu = stationPoint('恵比寿', listed)
    expect(listed.filter((s) => nearStation(ebisu, s)).map((s) => s.station)).toEqual(['恵比寿駅', '渋谷駅'])
    expect(stationPoint('', listed)).toBeNull()
    expect(nearStation(stationPoint('新宿', listed), listed[0]!)).toBe(false)
  })

  it('lists a lineup on the festival card and narrows the list to a chosen artist', async () => {
    const base = { country: 'JP', city: 'Chiba', venue: '', kind: 'festival', genres: '', start_date: '2027-05-01', end_date: '2027-05-02', status: 'scheduled', verified_on: '2027-01-02' }
    Object.assign(state.tables, { discovery_events: [
      { ...base, id: 'a', title: 'Punctuation Fest', artists: 'go!go!vanillas\nw.o.d.', official_url: 'https://example.com/a', lineup_url: 'https://example.com/a/lineup' },
      { ...base, id: 'b', title: 'Quiet Fest', artists: '', official_url: 'https://example.com/b' },
    ] })
    const { default: Discover } = await import('@/app/discover/page')
    render(<Providers><Discover /></Providers>)
    await shown('Quiet Fest')
    await press('go!go!vanillas')
    await shown('Punctuation Fest')
    expect(screen.queryByText('Quiet Fest')).toBeNull()
    expect((screen.getByRole('searchbox') as HTMLInputElement).value).toBe('go!go!vanillas')
  })

  it('filters festivals by area and shows them on a map', async () => {
    const pins: string[] = []
    const chain = { addTo: () => chain, bindPopup: (node: HTMLElement) => { pins.push(node.textContent ?? ''); return chain } }
    vi.doMock('leaflet', () => ({ default: { map: () => ({ setView() { return this }, fitBounds() {}, remove() {} }), tileLayer: () => chain, circleMarker: () => chain } }))
    const base = { country: 'JP', city: '', venue: '', kind: 'festival', artists: '', genres: '', status: 'scheduled', verified_on: '2027-01-02', start_date: '2027-05-01', end_date: '2027-05-02', places: [[35, 139]] }
    Object.assign(state.tables, { discovery_events: [
      { ...base, id: 'a', title: 'East Fest', areas: ['kanto'], official_url: 'https://example.com/a' },
      { ...base, id: 'b', title: 'West Fest', areas: ['kansai'], official_url: 'https://example.com/b' },
    ] })
    const { default: Discover } = await import('@/app/discover/page')
    render(<Providers><Discover /></Providers>)
    await shown('East Fest')
    await act(async () => { fireEvent.click(screen.getByRole('combobox', { name: /Area/ })) })
    await press('Kansai')
    await shown('West Fest')
    expect(screen.queryByText('East Fest')).toBeNull()
    await press('Map')
    await waitFor(() => expect(pins).toEqual(['West Fest2027-05-01 – 2027-05-02']))
    vi.doUnmock('leaflet')
  })

  it('an answerer sees the deadline and leaves a comment', async () => {
    state.rpc = { ...state.rpc, quick_get: { ...plan, deadline: '2020-01-01T00:00:00Z', comments: [{ name: 'Ben', comment: 'See you' }], me: { name: 'Hana', comment: '', dates: {}, picks: {}, songs: {} } } }
    const { default: Answer } = await import('@/app/p/[token]/page')
    render(<Providers><Answer /></Providers>)
    await shown('See you')
    await shown(/Answers are closed/)
    fill('Comment (optional)', 'Late')
    await submit('Update answers')
    expect(args('rpc.quick_answer')[0]).toMatchObject({ p_comment: 'Late' })
  })

  it('band extras: countdown, notes, linked takes, shared links, privacy and the sample', async () => {
    Object.assign(state.tables, {
      song_readiness: [{ song_id: 's1', level: 5 }],
      events: [{ ...event, type: 'LIVE', status: 'CONFIRMED', title: 'Spring Gig', setlist_items: [{ song_id: 's1' }] }],
      song_candidates: [{ assignee_id: 'u1', note: 'Slow bridge' }],
      recordings: [{ id: 'r9', title: 'Phone take', ready: true, uploaded_by: 'u1', external_url: 'https://example.com/take', recording_comments: [] }],
      bookmarks: [{ id: 'm1', title: 'Local show', url: 'https://example.com/local' }],
    })
    const { LiveCountdown } = await import('@/components/session-board/countdown')
    const { CandidateNotes } = await import('@/components/session-board/notes')
    const { Recordings } = await import('@/components/session-board/recordings')
    const { Bookmarks, ShareShow } = await import('@/components/shows')
    render(<Providers><AppShell><LiveCountdown bandId="b1" /><CandidateNotes candidateId="c1" bandId="b1" /><Recordings bandId="b1" admin /><Bookmarks /><ShareShow show={show as never} /></AppShell></Providers>)
    await shown('Spring Gig')
    await shown(/Songs ready 1\/1/)
    await shown(/Slow bridge/)
    await submit('Save')
    expect(args('song_candidates.update')[0]).toMatchObject({ note: 'Slow bridge' })
    fill('Time (1:23)', '1:23')
    fill('Comment at this moment', 'rushing')
    const say = screen.getByLabelText('Comment at this moment').closest('form')!
    await act(async () => { fireEvent.submit(say) })
    expect(args('recording_comments.insert')[0]).toMatchObject({ at_seconds: 83 })
    fill('Title', 'Another take')
    fill(/Reference URL/, 'https://example.com/other')
    await act(async () => { fireEvent.submit(screen.getByLabelText(/Reference URL/).closest('form')!) })
    expect(args('rpc.add_recording_link')[0]).toMatchObject({ p_title: 'Another take' })
    fill('Name', 'Another show')
    fill(/Page URL/, 'https://example.com/another')
    await act(async () => { fireEvent.submit(screen.getByLabelText(/Page URL/).closest('form')!) })
    expect(args('bookmarks.insert')[0]).toMatchObject({ title: 'Another show' })
    await press('Share the official page')
    cleanup()
    const { default: Demo } = await import('@/app/demo/page')
    const { default: Privacy } = await import('@/app/privacy/page')
    render(<Providers><Demo /><Privacy /></Providers>)
    await press('Going')
    await shown('Meet at the north gate, 11:00')
    await press('Vote')
    await shown('Terms and privacy')
  })
})
