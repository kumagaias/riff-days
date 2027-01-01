// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { calls, state } from './fake'
import { event, tables } from './fixtures'

const nav = vi.hoisted(() => ({ path: '/app/bands/b1', params: { id: 'b1', token: 'tok' } }))
vi.mock('@/lib/backend', async () => { const { fake } = await import('./fake'); return { backend: () => fake } })
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }), usePathname: () => nav.path, useParams: () => nav.params }))
vi.mock('next/link', () => ({ default: ({ href, children, ...p }: { href: string; children: ReactNode }) => <a href={href} {...p}>{children}</a> }))

import { BandRoom } from '@/components/band'
import { Providers } from '@/components/providers'
import { AppShell } from '@/components/session'
import { bestDate, clock, guestSecret, rankSongs } from '@/lib/domain/board'

const data = {
  band: 'Night Shift Echo',
  next: { id: 'e1', title: 't', starts_at: event.starts_at, ends_at: event.ends_at, venue: 'Kite', venue_url: 'https://example.com/', reservation: 'BOOKED' },
  slots: [{ id: 'd1', poll_id: 'p1', poll: 'x', starts_at: event.starts_at, ends_at: event.ends_at, place: '', answers: [{ name: 'Ben', a: 'yes', guest: true }] }],
  songs: [{ id: 'c1', title: 'Lantern', artist: 'Commuters', url: 'https://example.com/v', chosen: false, want: 1, ok: 1, practice: 0, no: 0 }],
  me: { name: 'Aki', dates: {}, songs: {} },
}
const shown = (text: string | RegExp) => waitFor(() => expect(screen.getAllByText(text).length).toBeGreaterThan(0))
const press = async (name: string | RegExp) => act(async () => { fireEvent.click(screen.getAllByRole('button', { name })[0]!) })
const fill = (label: string | RegExp, value: string) => fireEvent.change(screen.getAllByLabelText(label)[0]!, { target: { value } })
const submit = async (name: string) => act(async () => { fireEvent.submit(screen.getAllByRole('button', { name })[0]!.closest('form')!) })
const called = (name: string) => calls.filter((c) => c.name === name)

beforeEach(() => {
  calls.length = 0
  Object.assign(state, {
    user: { id: 'u1', name: 'Aki' }, error: null, rpc: { board: { ...data, me: null }, member_board: data, create_board_link: 'tok123' },
    tables: {
      ...tables(),
      board_guests: [{ id: 'g1', name: 'Dup' }],
      band_studios: [{ id: 'st', name: 'Kite', station: 'Shimokita', url: 'https://example.com/book', note: '' }],
      recordings: [{ id: 'r1', title: 'take 1', ready: true, uploaded_by: 'u1', recording_comments: [{ id: 'k', user_id: 'u1', at_seconds: 83, body: 'rushing', profiles: { display_name: 'Ben' } }] }],
    },
  })
  window.localStorage.setItem('riffdays.locale', 'en')
})
afterEach(() => { cleanup(); window.localStorage.clear(); vi.unstubAllGlobals() })

describe('next session', () => {
  it('ranks dates and songs, and formats positions', () => {
    expect(bestDate([])).toBeNull()
    expect(bestDate([{ ...data.slots[0]!, id: 'a', answers: [{ name: 'x', a: 'no', guest: false }] }, { ...data.slots[0]!, id: 'b', answers: [{ name: 'x', a: 'maybe', guest: false }] }] as never)).toBe('b')
    const song = data.songs[0]!
    expect(rankSongs([{ ...song, id: 'hard', no: 3 }, song, { ...song, id: 'picked', chosen: true, want: 0 }]).map((s) => s.id)).toEqual(['picked', 'c1', 'hard'])
    expect(clock(83.9)).toBe('1:23')
    const first = guestSecret(window.localStorage)
    expect(first.length).toBeGreaterThanOrEqual(32)
    expect(guestSecret(window.localStorage)).toBe(first)
  })

  it('a visitor without an account makes a date poll and answers it', async () => {
    state.rpc = { ...state.rpc, plan_create: 'q1', quick_get: { title: 'February', slots: data.slots, candidates: [], comments: [], deadline: null, chosen_slot: null, chosen_candidate: null, me: null } }
    const { default: NewPoll } = await import('@/app/new/page')
    render(<Providers><NewPoll /></Providers>)
    await shown('New date poll')
    await act(async () => { fireEvent.click(screen.getByRole('combobox', { name: /Times/ })) })
    await press('Exact times')
    fill('Title', 'February')
    while (!screen.queryByRole('button', { name: 'February 13, 2027' })) await press('Next month')
    await press('February 13, 2027')
    await press('February 20, 2027')
    await press('Sat, Feb 13 Add another time')
    fill('Start time', '18:00')
    await act(async () => { fireEvent.change(screen.getAllByLabelText('Sat, Feb 13 Start time')[1]!, { target: { value: '21:00' } }) })
    await press('Sat, Feb 20 Delete')
    await press('February 20, 2027')
    await press('Previous month')
    await press('Next month')
    await submit('Create the link')
    expect(called('rpc.plan_create')[0]!.args[0]).toMatchObject({ p_title: 'February', p_hours: 2,
      p_starts: ['2027-02-13T18:00', '2027-02-13T21:00', '2027-02-20T18:00'].map((d) => new Date(d).toISOString()) })
    cleanup()
    const { default: Poll } = await import('@/app/p/[token]/page')
    render(<Providers><Poll /></Providers>)
    await shown('February')
    expect(screen.queryByRole('button', { name: 'Copy link' })).toBeNull()
    await press('Can come')
    await submit('Send answers')
    fill('Your name', 'Hana')
    const note = screen.getAllByLabelText(/Note for this date/)
    await act(async () => { fireEvent.change(note[0]!, { target: { value: 'after 8' } }) })
    await submit('Send answers')
    expect(called('rpc.quick_answer')[0]!.args[0]).toMatchObject({ p_name: 'Hana', p_dates: { d1: 'yes' }, p_notes: { d1: 'after 8' } })
    cleanup()
    const { default: Again } = await import('@/app/new/page')
    render(<Providers><Again /></Providers>)
    fill('Title', 'Rough')
    while (!screen.queryByRole('button', { name: 'February 13, 2027' })) await press('Next month')
    await press('February 13, 2027')
    await press('February 20, 2027')
    await press('Sat, Feb 13 Afternoon')
    await press('Sat, Feb 20 Evening')
    await press('Sat, Feb 20 Evening')
    await submit('Create the link')
    expect(called('rpc.plan_create')[1]!.args[0]).toMatchObject({ p_hours: 6,
      p_starts: ['2027-02-13T18:00', '2027-02-20T12:00', '2027-02-20T18:00'].map((d) => new Date(d).toISOString()) })
    cleanup()
    state.error = { message: 'LINK_INVALID' }
    render(<Providers><Poll /></Providers>)
    await shown('This link no longer works.')
  })

  it('a guest is asked for a name, then answers dates and songs', async () => {
    const { default: Guest } = await import('@/app/s/[token]/page')
    render(<Providers><Guest /></Providers>)
    await shown('Night Shift Echo')
    await press('Can come')
    expect(called('rpc.guest_answer')).toHaveLength(0)
    fill('Your name', 'Cy')
    await press('Can come'); await press('Can play')
    expect(called('rpc.guest_answer')[0]!.args[0]).toMatchObject({ p_token: 'tok', p_name: 'Cy', p_dates: { d1: 'yes' } })
    expect(called('rpc.guest_answer')).toHaveLength(2)
    await shown('Recordings are for band members.')
    await press('♥ I want it')
    expect(called('rpc.guest_answer')[2]!.args[0]).toMatchObject({ p_songs: { c1: { want: true } } })
  })

  it('a failed load offers a retry, and only a dead link says so', async () => {
    const { default: Guest } = await import('@/app/s/[token]/page')
    state.error = { message: 'network' }
    render(<Providers><Guest /></Providers>)
    await shown('Try again')
    state.error = null
    await press('Try again')
    await shown('Night Shift Echo')
    cleanup()
    state.error = { message: 'LINK_INVALID' }
    render(<Providers><Guest /></Providers>)
    await shown('This link no longer works.')
  })

  it('members answer, confirm a date, book a studio, pick songs, share and comment', async () => {
    const fetcher = vi.fn(async (path: string, init?: RequestInit) => {
      if (path === 'https://put') return new Response('')
      if (init?.method === 'GET') return Response.json({ url: 'https://get' })
      return Response.json({ id: 'r2', uploadUrl: 'https://put' })
    })
    vi.stubGlobal('fetch', fetcher)
    const { default: Page } = await import('@/app/app/bands/[id]/page')
    render(<Providers><AppShell><BandRoom><Page /></BandRoom></AppShell></Providers>)
    await shown('Lantern'); await shown('take 1')
    await press('Can come'); await press('Pick this date'); await press('♥ I want it'); await press('Choose')
    await press('Booked here')
    while (!screen.queryByRole('button', { name: 'March 1, 2027' })) await press('Next month')
    await press('March 1, 2027')
    await press('March 8, 2027')
    await submit('Add the chosen days')
    fill('Song title', 'New one'); await submit('Propose')
    await press('Create answer link'); await press('Confirm')
    expect((screen.getByLabelText(/Link to paste/) as HTMLInputElement).value).toContain('/s/tok123')
    await press('Stop the link'); await press('Confirm')
    await press('1:23')
    await waitFor(() => expect(document.querySelector('audio')).not.toBeNull())
    Object.defineProperty(document.querySelector('audio')!, 'currentTime', { configurable: true, writable: true, value: 0 })
    fireEvent.loadedMetadata(document.querySelector('audio')!)
    expect(document.querySelector('audio')!.currentTime).toBe(83)
    const player = document.querySelector('audio')!
    let position = 83
    Object.defineProperty(player, 'currentTime', { configurable: true, get: () => position, set: (v: number) => { position = v } })
    await act(async () => { fireEvent.timeUpdate(player) })
    fill('Comment at this moment', 'nice')
    position = 95
    await act(async () => { fireEvent.timeUpdate(player) })
    expect(player.parentElement!.querySelector('form b')!.textContent).toBe('1:23')
    await act(async () => { fireEvent.submit(screen.getByLabelText('Comment at this moment').closest('form')!) })
    await press('1:23')
    await act(async () => { const list = screen.getByText('Guests who answered').closest('details')!; list.open = true; fireEvent(list, new Event('toggle')) })
    await act(async () => { fireEvent.click(screen.getByText('Dup').closest('li')!.querySelector('button')!) })
    await press('Confirm')
    expect(called('board_guests.delete').length).toBeGreaterThan(0)
    await act(async () => { fireEvent.change(document.querySelector('input[type=file]')!, { target: { files: [new File(['abc'], 'take.mp3', { type: 'audio/mpeg' })] } }) })
    await waitFor(() => expect(fetcher).toHaveBeenCalledWith('https://put', expect.anything()))
    for (const name of ['poll_votes.upsert', 'rpc.confirm_poll', 'candidate_votes.upsert', 'song_candidates.update', 'events.update', 'poll_slots.insert', 'song_candidates.insert', 'rpc.create_board_link', 'rpc.revoke_board_link', 'recording_comments.insert']) {
      expect(called(name).length, name).toBeGreaterThan(0)
    }
  })
})
