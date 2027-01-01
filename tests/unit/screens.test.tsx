// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { calls, fake, state } from './fake'
import { event, tables } from './fixtures'

const nav = vi.hoisted(() => ({ path: '/app', params: { id: 'b1', token: 'tok' }, push: vi.fn(), replace: vi.fn() }))
vi.mock('@/lib/backend', async () => { const { fake } = await import('./fake'); return { backend: () => fake } })
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: nav.push, replace: nav.replace }), usePathname: () => nav.path, useParams: () => nav.params,
}))
vi.mock('next/link', () => ({ default: ({ href, children, ...p }: { href: string; children: ReactNode }) => <a href={href} {...p}>{children}</a> }))

import { Providers } from '@/components/providers'
import { AppShell } from '@/components/session'
import { BandRoom } from '@/components/band'

const shown = (text: string | RegExp) => waitFor(() => expect(screen.getAllByText(text).length).toBeGreaterThan(0))
const inApp = (page: ReactNode, id = 'b1') => { nav.params.id = id; return render(<Providers><AppShell>{page}</AppShell></Providers>) }
const inBand = (page: ReactNode) => inApp(<BandRoom>{page}</BandRoom>)
const press = async (name: string | RegExp, index = 0) => act(async () => { fireEvent.click(screen.getAllByRole('button', { name })[index]!) })
const inPage = async (name: string) => act(async () => { fireEvent.click(within(document.querySelector('main')!).getAllByRole('button', { name })[0]!) })
const fill = (label: string | RegExp, value: string, index = 0) => fireEvent.change(screen.getAllByLabelText(label)[index]!, { target: { value } })
const submit = async (button: string, index = 0) => act(async () => { fireEvent.submit(screen.getAllByRole('button', { name: button })[index]!.closest('form')!) })
const choose = async (label: RegExp, option: string | RegExp) => {
  await act(async () => { fireEvent.click(screen.getAllByRole('combobox', { name: label })[0]!) })
  await press(option)
}
const called = (name: string) => calls.filter((c) => c.name === name)

beforeEach(() => {
  calls.length = 0
  Object.assign(state, { user: { id: 'u1', name: 'Aki' }, tables: tables(), rpc: {}, error: null })
  window.localStorage.setItem('riffdays.locale', 'en')
})
afterEach(() => { cleanup(); window.localStorage.clear() })

describe('public screens', () => {
  it('landing, demo and offline', async () => {
    const { default: Landing } = await import('@/app/page')
    const { Footer } = await import('@/components/footer')
    render(<Providers><Landing /><Footer /></Providers>)
    await shown('One link to your next rehearsal.')
    await press('日本語')
    await shown('次のスタジオまで、リンク1本。')
    cleanup()
    window.localStorage.setItem('riffdays.locale', 'en')
    const { default: Demo } = await import('@/app/demo/page')
    render(<Providers><Demo /></Providers>)
    await press('Can come')
    expect(screen.getAllByText(/You/).length).toBeGreaterThan(0)
    await press('♥ I want it'); await press('Can play'); await press('With practice')
    await shown('Rushing into the chorus')
    cleanup()
    const { Stage } = await import('@/components/stage')
    render(<Providers><Stage items={[{ title: 'A', kind: 'SONG', lyrics: 'la', notes: '' }, { title: 'B', kind: 'SONG', lyrics: 'lo', notes: '' }]} /></Providers>)
    await press('Next →')
    await press('Larger')
    await press('Light/Dark')
    await press('Keep screen on')
    await shown('Not supported on this device')
    cleanup()
    window.localStorage.setItem('riffdays.user', 'u1')
    window.localStorage.setItem('riffdays.set.e1', JSON.stringify({ userId: 'u1', eventId: 'e1', title: 'Saved gig', savedAt: Date.now(), items: [{ title: 'A', kind: 'SONG', lyrics: 'la', notes: '' }] }))
    const { default: Offline } = await import('@/app/offline/page')
    render(<Providers><Offline /></Providers>)
    await shown('Saved gig')
  })

  it('signs in, signs up and asks for a reset', async () => {
    const { default: Auth } = await import('@/app/auth/page')
    render(<Providers><Auth /></Providers>)
    fill('Email', 'a@example.com'); fill(/Password/, 'x'.repeat(10))
    await submit('Sign in')
    expect(nav.replace).toHaveBeenCalledWith('/app')
    await press('Create account')
    fill('Display name', 'Aki'); fill('Email', 'a@example.com'); fill(/Password/, 'x'.repeat(10))
    await submit('Create account')
    expect(called('auth.signUp')).toHaveLength(1)
    await inPage('Sign in')
    await press('Reset password')
    fill('Email', 'a@example.com')
    await submit('Send reset email')
    await shown(/reset email is on its way/)
    await inPage('Sign in')
    state.error = { code: 'INVALID_EMAIL_OR_PASSWORD' }
    fill('Email', 'a@example.com'); fill(/Password/, 'x'.repeat(10))
    await submit('Sign in')
    await shown('Wrong email or password.')
  })

  it('sends signed-out visitors to sign in', async () => {
    state.user = null
    inApp(<p>private</p>)
    await waitFor(() => expect(nav.replace).toHaveBeenCalledWith('/auth?next=%2Fapp'))
    expect(screen.queryByText('private')).toBeNull()
  })
})

describe('personal screens', () => {
  it('home, music, more', async () => {
    const { default: Home } = await import('@/app/app/page')
    inApp(<Home />)
    await shown('Spring Gig'); await shown('Practice'); await shown(/In the next live/)
    cleanup()
    const { default: Music } = await import('@/app/app/music/page')
    inApp(<Music />)
    await shown('Old band')
    fill('Title', 'New song'); fireEvent.click(screen.getByRole('checkbox'))
    await submit('Create')
    expect(called('songs.insert')).toHaveLength(1)
    cleanup()
    const { default: More } = await import('@/app/app/more/page')
    inApp(<More />)
    await shown('Settings')
    cleanup()
    const { default: Settings } = await import('@/app/app/settings/page')
    inApp(<Settings />)
    await shown('Sign out')
    await press('Sign out')
    expect(called('auth.signOut')).toHaveLength(1)
  })

  it('calendar shows overlaps and adds or removes personal plans', async () => {
    const { default: Calendar } = await import('@/app/app/calendar/page')
    inApp(<Calendar />)
    await shown('⚠ Overlaps your plans')
    fill('Title', 'Work'); fill('Starts', '2027-02-14T10:00'); fill('Ends', '2027-02-14T11:00')
    await submit('Add')
    expect(called('personal_events.insert')[0]!.args[0]).toMatchObject({ starts_at: '2027-02-14T01:00:00.000Z' })
    await press('Delete'); await press('Confirm')
    expect(called('personal_events.delete')).toHaveLength(1)
  })

  it('studios filter, validate and add', async () => {
    const { default: Studios } = await import('@/app/app/studios/page')
    inApp(<Studios />)
    await shown('Kite')
    fill(/Nearest station \/ Equipment/, 'zzz')
    await submit('Filter')
    await shown('Nothing here yet')
    fill('Title', 'Mine'); fill('Official site', 'javascript:alert(1)')
    await submit('Add')
    expect(called('studios.insert')).toHaveLength(0)
    fill('Official site', 'https://example.com')
    await submit('Add')
    expect(called('studios.insert')).toHaveLength(1)
  })

  it('settings save and delete data', async () => {
    const { default: Settings } = await import('@/app/app/settings/page')
    inApp(<Settings />)
    await shown('Delete my app data')
    await submit('Save')
    expect(called('profiles.update')).toHaveLength(1)
    await press('Delete my app data'); await press('Confirm')
    expect(called('rpc.delete_my_data')).toHaveLength(1)
  })

  it('tools start and stop', async () => {
    const stop = vi.fn()
    vi.stubGlobal('AudioContext', class {
      currentTime = 0; destination = {}; sampleRate = 48000
      createAnalyser() { return { fftSize: 0, getFloatTimeDomainData: () => {} } }
      createMediaStreamSource() { return { connect: () => {} } }
      createOscillator() { return { frequency: {}, connect: (x: unknown) => x, start: () => {}, stop: () => {} } }
      createGain() { return { gain: { setValueAtTime: () => {}, exponentialRampToValueAtTime: () => {} }, connect: () => {} } }
      resume() { return Promise.resolve() } close() { return Promise.resolve() }
    })
    Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia: () => Promise.resolve({ getTracks: () => [{ stop }] }) } })
    const { Tuner, Metronome } = await import('@/components/tools')
    render(<Providers><Tuner /><Metronome /></Providers>)
    await press('Start microphone')
    await press('Stop')
    expect(stop).toHaveBeenCalled()
    await press('+5')
    expect(screen.getByText('105')).toBeTruthy()
    await press('Start')
    await act(() => new Promise((r) => setTimeout(r, 80)))
    await press('Stop')
    Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia: () => Promise.reject(new Error('no')) } })
    await press('Start microphone')
    await shown(/microphone is unavailable/)
    vi.unstubAllGlobals()
  })
})

describe('band screens', () => {
  it('overview, songs and tasks', async () => {
    const { default: Overview } = await import('@/app/app/bands/[id]/about/page')
    inBand(<Overview />)
    await shown('Count in')
    await submit('Save')
    expect(called('bands.update')).toHaveLength(1)
    await act(async () => { fireEvent.click(screen.getByRole('checkbox', { name: /Count in/ })) })
    fill('Task', 'Pack cables')
    await submit('Add')
    expect(called('tasks.insert')).toHaveLength(1)
    cleanup()
    const { default: Songs } = await import('@/app/app/bands/[id]/songs/page')
    inBand(<Songs />)
    await shown('Add a song')
  })

  it('bands list creates a band', async () => {
    const { default: Bands } = await import('@/app/app/bands/page')
    inApp(<Bands />)
    await shown('Night Shift Echo')
    fill('Band name', 'Second')
    await submit('Create')
    expect(nav.push).toHaveBeenCalledWith('/app/bands/new-id')
  })

  it('members: invite, roles, offers and removal', async () => {
    state.rpc.create_invite = 'abc'
    const { default: Members } = await import('@/app/app/bands/[id]/members/page')
    inBand(<Members />)
    await shown('Ben')
    await submit('Create')
    expect((screen.getByLabelText(/Invite link/) as HTMLInputElement).value).toContain('/join/abc')
    await press('Revoke')
    await press('Offer ownership')
    await choose(/Role/, 'Admin')
    await submit('Save')
    await press('Remove'); await press('Confirm')
    await press('Dissolve band'); await press('Confirm')
    await press('Accept ownership')
    for (const name of ['revoke_invite', 'offer_ownership', 'set_member_role', 'remove_member', 'dissolve_band', 'accept_ownership']) {
      expect(called(`rpc.${name}`), name).toHaveLength(1)
    }
  })

  it('join accepts an invitation', async () => {
    const { default: Join } = await import('@/app/join/[token]/page')
    render(<Providers><Join /></Providers>)
    await shown('Band invitation')
    await press('Join band')
    expect(nav.replace).toHaveBeenCalledWith('/app/bands/new-id')
  })

  it('lives and rehearsals lists create events and polls', async () => {
    const { default: Lives } = await import('@/app/app/bands/[id]/lives/page')
    inBand(<Lives />)
    await shown('Spring Gig')
    fill('Title', 'Gig'); fill('Starts', '2027-03-01T19:00'); fill('Ends', '2027-03-01T21:00')
    await submit('Create')
    expect(called('events.insert')).toHaveLength(1)
    cleanup()
    const { default: Rehearsals } = await import('@/app/app/bands/[id]/rehearsals/page')
    inBand(<Rehearsals />)
    await shown('New poll')
    fill('Title', 'March')
    await submit('New poll')
    expect(called('polls.insert')).toHaveLength(1)
  })

  it('website saves, previews and publishes', async () => {
    state.rpc.preview_site = { name: 'Night Shift Echo', genres: '', area: '', intro_ja: '', intro_en: 'hello there', youtube_url: 'https://youtu.be/dQw4w9WgXcQ', sns_url: 'https://example.com', members: [{ name: 'Aki', part: 'Gt' }], lives: [{ title: 'Gig', starts_at: event.starts_at, venue: 'Hall', venue_url: null }] }
    const { default: Website } = await import('@/app/app/bands/[id]/website/page')
    inBand(<Website />)
    await shown('/b/night-shift')
    await submit('Save')
    await press('Preview what becomes public')
    await shown('hello there')
    await press('Publish'); await press('Confirm')
    await press('Unpublish'); await press('Confirm')
    expect(called('rpc.publish_band')).toHaveLength(2)
  })
})

describe('records', () => {
  it('song page saves versions, links, readiness and sharing', async () => {
    const { default: Song } = await import('@/app/app/songs/[id]/page')
    inApp(<Song />, 's1')
    await shown('Spring Gig')
    await submit('Save new version')
    expect(called('rpc.save_song_version')[0]!.args[0]).toMatchObject({ p_base: 2 })
    await submit('Save')
    fill('URL (https)', 'ftp://nope')
    await submit('Add')
    expect(called('song_links.insert')).toHaveLength(0)
    await press('4')
    await press('Stop sharing')
    await choose(/Version/, /v1 one/)
    await shown('first')
    await press('Delete', 1); await press('Confirm')
    expect(called('songs.delete')).toHaveLength(1)
  })

  it('live page shows timing, edits the setlist and saves details', async () => {
    const { default: Live } = await import('@/app/app/lives/[id]/page')
    inApp(<Live />, 'e1')
    await shown(/Over 7:20/)
    await press('Move down')
    expect(called('rpc.reorder_setlist')[0]!.args[0]).toMatchObject({ p_ids: ['x2', 'x1'] })
    await press('Delete'); await press('Confirm')
    await submit('Add')
    await choose(/^Type/, 'MC')
    await submit('Add', 0)
    await submit('Save')
    expect(called('events.update')).toHaveLength(1)
    await act(async () => { fireEvent.click(screen.getByRole('checkbox', { name: 'Cy' })) })
    expect(called('event_attendees.insert')).toHaveLength(1)
    await press('Delete this event'); await press('Confirm')
    expect(called('events.delete')).toHaveLength(1)
  })

  it('stage view saves an offline copy', async () => {
    const { default: Perform } = await import('@/app/app/lives/[id]/perform/page')
    inApp(<Perform />, 'e1')
    await shown(/1\. Last Train Chorus/)
    await press('Save on this device for offline')
    expect(window.localStorage.getItem('riffdays.set.e1')).toContain('[G]hello')
  })

  it('poll votes and confirms', async () => {
    const { default: Poll } = await import('@/app/app/polls/[id]/page')
    inApp(<Poll />, 'pl1')
    await shown('⚠ Overlaps your plans')
    await press('Yes')
    fill('Starts', '2027-02-20T10:00'); fill('Ends', '2027-02-20T11:00')
    await submit('Add')
    await press('Pick this date')
    expect(called('rpc.confirm_poll')).toHaveLength(1)
    expect(within(document.body).getByText('Practice')).toBeTruthy()
  })

  it('AI draft shows the result or the reason it failed', async () => {
    const fetcher = vi.fn().mockResolvedValueOnce(Response.json({ text: 'Thanks for coming' }))
      .mockResolvedValueOnce(Response.json({ code: 'AI_QUOTA' }, { status: 429 }))
    vi.stubGlobal('fetch', fetcher)
    const { AiDraft } = await import('@/components/ai')
    render(<Providers><AiDraft bandId="b1" feature="mc" /></Providers>)
    fill(/Facts to use/, 'first gig')
    await submit('Generate draft')
    await shown('Draft (never published automatically)')
    await submit('Generate draft')
    await shown('The AI limit has been reached.')
    vi.unstubAllGlobals()
    void fake
  })
})

it('fallback pages are localized and can retry', async () => {
  const { default: NotFound } = await import('@/app/not-found')
  const { default: ErrorPage } = await import('@/app/error')
  const reset = vi.fn()
  render(<Providers><NotFound /><ErrorPage reset={reset} /></Providers>)
  await shown('Not found')
  await press('Try again')
  expect(reset).toHaveBeenCalled()
})
