// Permission tests for the guest board, song votes and recordings (local stack).
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { after, before, test } from 'node:test'
import { createClient } from '@aws-amplifygen3/backend-client-js'

const url = process.env.AMPLIFY_BACKEND_URL
const key = process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY
const emails = []

async function user(tag) {
  const client = createClient(url, key)
  const email = `board-${tag}-${randomUUID()}@example.com`
  const { data, error } = await client.auth.signUp.email({ email, password: randomUUID(), name: tag })
  if (error) throw new Error(error.message)
  emails.push(email)
  await must(client.from('profiles').insert({ id: data.user.id, display_name: tag }))
  return { db: client, id: data.user.id }
}
async function must(query) {
  const { data, error } = await query
  if (error) throw new Error(`${error.code} ${error.message}`)
  return data
}
async function denied(query) {
  const { data, error } = await query
  assert.ok(error || !data || data.length === 0, `expected no access, got ${JSON.stringify(data)}`)
}

const anon = createClient(url, key)
const secret = () => randomUUID() + randomUUID()
let owner, outsider, band, slot, song, token

before(async () => {
  owner = await user('owner'); outsider = await user('outsider')
  band = await must(owner.db.rpc('create_band', { p_name: 'Board band' }))
  const poll = await must(owner.db.from('polls').insert({ band_id: band, title: 'next' }).select().single())
  slot = (await must(owner.db.from('poll_slots').insert({ poll_id: poll.id, starts_at: '2027-03-01T10:00:00Z', ends_at: '2027-03-01T12:00:00Z' }).select().single())).id
  song = (await must(owner.db.from('song_candidates').insert({ band_id: band, title: 'A song', artist: 'Someone' }).select().single())).id
  token = await must(owner.db.rpc('create_board_link', { p_band: band }))
})
after(() => {
  if (process.env.RLS_KEEP_USERS) return
  for (const email of emails) execFileSync('aws', ['amplifygen3', 'local', 'backend', 'user', 'delete', '--email', email, '--yes'], { stdio: 'ignore' })
})

test('a link holder answers dates and songs without an account, and only that', async () => {
  const mine = secret()
  await must(anon.rpc('guest_answer', { p_token: token, p_secret: mine, p_name: 'Guest', p_dates: { [slot]: 'yes' }, p_songs: { [song]: { want: true, part: 'ok' } } }))
  await must(anon.rpc('guest_answer', { p_token: token, p_secret: mine, p_name: 'Guest', p_dates: { [slot]: 'maybe' } }))
  const board = await must(anon.rpc('board', { p_token: token, p_secret: mine }))
  assert.deepEqual(board.slots[0].answers, [{ name: 'Guest', a: 'maybe', guest: true }])
  assert.equal(board.songs[0].want, 1)
  assert.equal(board.me.dates[slot], 'maybe')
  assert.equal((await must(anon.rpc('board', { p_token: token, p_secret: secret() }))).me, null)
  assert.ok(!JSON.stringify(board).includes(owner.id))
  for (const table of ['bands', 'polls', 'board_guests', 'guest_votes', 'song_candidates', 'recordings', 'band_links', 'events']) {
    await denied(anon.from(table).select())
  }
  await denied(anon.rpc('create_board_link', { p_band: band }))
})

test('members read the same board, and a picked date shows up with its studio', async () => {
  const data = await must(owner.db.rpc('member_board', { p_band: band }))
  assert.equal(data.slots.length, 1)
  await denied(outsider.db.rpc('member_board', { p_band: band }))
  await denied(anon.rpc('member_board', { p_band: band }))
  await must(owner.db.from('events').insert({ band_id: band, type: 'LIVE', title: 'gig', starts_at: '2027-01-20T10:00:00Z', ends_at: '2027-01-20T12:00:00Z', venue_name: 'Hall' }))
  assert.equal((await must(anon.rpc('board', { p_token: token }))).next, null, 'a live is not the next session')
  const id = await must(owner.db.rpc('confirm_poll', { p_poll: data.slots[0].poll_id, p_slot: slot }))
  await must(owner.db.from('events').update({ venue_name: 'Kite', venue_url: 'https://example.com', reservation_status: 'BOOKED' }).eq('id', id))
  const next = (await must(anon.rpc('board', { p_token: token }))).next
  assert.deepEqual([next.venue, next.reservation], ['Kite', 'BOOKED'])
})

test('wrong, replaced or revoked links give nothing', async () => {
  await denied(anon.rpc('board', { p_token: 'nope' }))
  await denied(anon.rpc('guest_answer', { p_token: 'nope', p_secret: secret(), p_name: 'x' }))
  const old = token
  token = await must(owner.db.rpc('create_board_link', { p_band: band }))
  await denied(anon.rpc('board', { p_token: old }))
  await must(owner.db.rpc('revoke_board_link', { p_band: band }))
  await denied(anon.rpc('board', { p_token: token }))
})

test('a guest cannot write into another band', async () => {
  const otherBand = await must(outsider.db.rpc('create_band', { p_name: 'Other' }))
  const theirs = await must(outsider.db.rpc('create_board_link', { p_band: otherBand }))
  await must(anon.rpc('guest_answer', { p_token: theirs, p_secret: secret(), p_name: 'x', p_dates: { [slot]: 'no' }, p_songs: { [song]: { want: true } } }))
  const votes = await must(owner.db.from('candidate_votes').select('guest_id').eq('candidate_id', song))
  assert.equal(votes.length, 1)
  assert.equal((await must(owner.db.from('guest_votes').select('availability').eq('slot_id', slot))).length, 1)
})

test('outsiders see no candidates, studios, recordings or comments, and cannot vote as others', async () => {
  await must(owner.db.from('band_studios').insert({ band_id: band, name: 'Studio', url: 'https://example.com' }))
  const [rec] = await must(owner.db.rpc('reserve_recording', { p_band: band, p_title: 'take 1', p_type: 'audio/mpeg', p_size: 1000 }))
  await must(owner.db.from('recording_comments').insert({ recording_id: rec.id, at_seconds: 83, body: 'rushing' }))
  for (const table of ['song_candidates', 'candidate_votes', 'band_studios', 'recordings', 'recording_comments', 'board_guests']) {
    await denied(outsider.db.from(table).select().limit(5))
  }
  await denied(outsider.db.from('recording_comments').insert({ recording_id: rec.id, at_seconds: 1, body: 'x' }).select())
  await denied(outsider.db.from('candidate_votes').insert({ candidate_id: song, user_id: outsider.id }).select())
  await denied(owner.db.from('candidate_votes').insert({ candidate_id: song, user_id: outsider.id }).select())
  await denied(outsider.db.from('recordings').delete().eq('id', rec.id).select())
  await denied(outsider.db.rpc('reserve_recording', { p_band: band, p_title: 't', p_type: 'audio/mpeg', p_size: 1 }))
})

test('a member can change their own song vote by upsert, and only their own', async () => {
  const vote = (want, user_id = owner.id) => owner.db.from('candidate_votes')
    .upsert({ candidate_id: song, user_id, want, part: 'ok' }, { onConflict: 'candidate_id,user_id' })
  await must(vote(false))
  await must(vote(true))
  assert.deepEqual(await must(owner.db.from('candidate_votes').select('want').eq('user_id', owner.id)), [{ want: true }])
  await denied(vote(true, outsider.id).select())
})

test('review fixes: wanting is not playing, past dates leave, only admins replace the link', async () => {
  const fresh = await must(owner.db.rpc('create_board_link', { p_band: band }))
  const secret = 'h'.repeat(64)
  await must(owner.db.from('song_candidates').insert({ band_id: band, title: 'Second', proposed_by: owner.id }))
  const other = (await must(anon.rpc('board', { p_token: fresh }))).songs.find((s) => s.title === 'Second')
  const vote = (v) => must(anon.rpc('guest_answer', { p_token: fresh, p_secret: secret, p_name: 'Hana', p_songs: { [other.id]: v } }))
  const mine = async () => (await must(anon.rpc('board', { p_token: fresh, p_secret: secret }))).me.songs[other.id]
  await vote({ want: true })
  assert.deepEqual(await mine(), { want: true, part: null })
  await vote({ part: 'ok' })
  assert.deepEqual(await mine(), { want: true, part: 'ok' })
  const poll = await must(owner.db.from('polls').insert({ band_id: band, title: 'old' }).select().single())
  await must(owner.db.from('poll_slots').insert({ poll_id: poll.id, starts_at: '2020-01-01T10:00:00Z', ends_at: '2020-01-01T12:00:00Z', place: '' }))
  assert.ok((await must(anon.rpc('board', { p_token: fresh }))).slots.every((s) => s.starts_at > '2021'))
  await denied(outsider.db.rpc('create_board_link', { p_band: band }))
})

test('deleting a recording does not hand back the daily upload allowance', async () => {
  const reserve = () => owner.db.rpc('reserve_recording', { p_band: band, p_title: 'big', p_type: 'audio/x-wav', p_size: 52428800 })
  let refused = 0
  for (let i = 0; i < 12 && !refused; i++) {
    const { data, error } = await reserve()
    if (error) refused = i
    else await must(owner.db.from('recordings').delete().eq('id', data[0].id))
  }
  assert.ok(refused > 0 && refused <= 10)
})

test('recording limits and types are enforced, and keys cannot be chosen', async () => {
  const reserve = (p_type, p_size) => owner.db.rpc('reserve_recording', { p_band: band, p_title: 't', p_type, p_size })
  await denied(reserve('text/html', 10))
  await denied(reserve('audio/mpeg', 60 * 1024 * 1024))
  await denied(owner.db.from('recordings').insert({ band_id: band, title: 't', object_key: 'x', content_type: 'audio/mpeg', size_bytes: 1 }).select())
  await denied(owner.db.from('recordings').update({ object_key: 'other' }).eq('band_id', band).select())
})
