// Negative permission tests against a running backend. Run with `make test-rls`.
import { createClientFromEnv } from '@aws-amplifygen3/backend-client-js'
import assert from 'node:assert/strict'
import { test, before, after } from 'node:test'
import { execFileSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'

const emails = []
async function user(tag) {
  const db = createClientFromEnv()
  const email = `rls-${tag}-${randomUUID()}@example.com`
  const password = randomUUID()
  emails.push(email)
  for (const r of [await db.auth.signUp.email({ email, password, name: tag }), await db.auth.signIn.email({ email, password })]) {
    if (r.error) throw new Error(r.error.message)
  }
  const { data } = await db.auth.getSession()
  const id = data.session.user.id
  must(await db.from('profiles').insert({ display_name: tag }))
  return { db, id }
}
const must = (r) => { if (r.error) throw new Error(`${r.error.code} ${r.error.message}`); return r.data }
const denied = (r) => assert.ok(r.error || !r.data || r.data.length === 0, `expected denial, got ${JSON.stringify(r.data)}`)

let a, b, c, bandX, bandY, personal, version, live
before(async () => {
  ;[a, b, c] = [await user('a'), await user('b'), await user('c')]
  bandX = must(await a.db.rpc('create_band', { p_name: 'X' }))
  bandY = must(await b.db.rpc('create_band', { p_name: 'Y' }))
  personal = must(await a.db.from('songs').insert({ owner_user_id: a.id, title: 'mine' }).select().single())
  version = must(await a.db.rpc('save_song_version', { p_song: personal.id, p_base: 0, p_lyrics: 'secret lyric', p_notes: '', p_summary: '' }))
})
after(() => {
  if (process.env.RLS_KEEP_USERS) return
  for (const email of emails) {
    execFileSync('aws', ['amplifygen3', 'local', 'backend', 'user', 'delete', '--email', email, '--yes'], { stdio: 'ignore' })
  }
})

test('outsiders cannot read a band, its members or private songs', async () => {
  denied(await c.db.from('bands').select().eq('id', bandX))
  denied(await c.db.from('band_members').select().eq('band_id', bandX))
  denied(await c.db.from('songs').select().eq('id', personal.id))
  denied(await c.db.from('song_versions').select().eq('song_id', personal.id))
  denied(await c.db.from('profiles').select().eq('id', a.id))
  const anon = createClientFromEnv()
  for (const table of ['profiles', 'bands', 'songs', 'events']) denied(await anon.from(table).select())
})

test('membership and roles cannot be written directly', async () => {
  denied(await c.db.from('band_members').insert({ band_id: bandX, user_id: c.id, role: 'owner' }).select())
  denied(await c.db.rpc('create_invite', { p_band: bandX, p_role: 'member' }))
  denied(await a.db.rpc('remove_member', { p_band: bandX, p_user: a.id }))
  denied(await c.db.from('songs').insert({ owner_band_id: bandX, title: 'intrude' }).select())
  denied(await c.db.from('events').insert({ band_id: bandX, type: 'LIVE', title: 'x', starts_at: '2027-02-01T10:00:00Z', ends_at: '2027-02-01T11:00:00Z' }).select())
})

test('invite: join, cannot escalate, revoke and use limit', async () => {
  const token = must(await a.db.rpc('create_invite', { p_band: bandX, p_role: 'member', p_max_uses: 1 }))
  assert.equal(must(await c.db.rpc('accept_invite', { p_token: token })), bandX)
  denied(await b.db.rpc('accept_invite', { p_token: token }))
  denied(await c.db.from('band_members').update({ role: 'owner' }).eq('user_id', c.id).select())
  denied(await c.db.rpc('set_member_role', { p_band: bandX, p_user: c.id, p_role: 'admin' }))
  const revoked = must(await a.db.rpc('create_invite', { p_band: bandX, p_role: 'member' }))
  const invite = must(await a.db.from('band_invites').select('id').is('revoked_at', null).eq('used_count', 0))
  must(await a.db.rpc('revoke_invite', { p_invite: invite[0].id }))
  denied(await b.db.rpc('accept_invite', { p_token: revoked }))
  denied(await c.db.from('bands').select().eq('id', bandY))
})

test('song sharing is visible only while shared, versions are immutable', async () => {
  denied(await c.db.from('songs').select().eq('id', personal.id))
  must(await a.db.from('song_shares').insert({ song_id: personal.id, band_id: bandX }))
  assert.equal(must(await c.db.from('song_versions').select().eq('song_id', personal.id)).length, 1)
  denied(await c.db.from('songs').update({ title: 'hijack' }).eq('id', personal.id).select())
  denied(await c.db.rpc('save_song_version', { p_song: personal.id, p_base: 1, p_lyrics: 'x', p_notes: '', p_summary: '' }))
  denied(await a.db.from('song_versions').update({ lyrics: 'x' }).eq('id', version).select())
  denied(await a.db.rpc('save_song_version', { p_song: personal.id, p_base: 0, p_lyrics: 'x', p_notes: '', p_summary: '' }))
  must(await a.db.from('song_shares').delete().eq('song_id', personal.id))
  denied(await c.db.from('songs').select().eq('id', personal.id))
})

test('poll confirms once; setlist only holds the band songs', async () => {
  const poll = must(await a.db.from('polls').insert({ band_id: bandX, title: 'practice' }).select().single())
  const slot = must(await a.db.from('poll_slots').insert({ poll_id: poll.id, starts_at: '2027-02-01T10:00:00Z', ends_at: '2027-02-01T12:00:00Z' }).select().single())
  must(await c.db.from('poll_votes').insert({ slot_id: slot.id, availability: 'yes' }))
  denied(await b.db.from('poll_votes').insert({ slot_id: slot.id, availability: 'no' }).select())
  denied(await c.db.rpc('confirm_poll', { p_poll: poll.id, p_slot: slot.id }))
  const [first, second] = await Promise.all([1, 2].map(() => a.db.rpc('confirm_poll', { p_poll: poll.id, p_slot: slot.id })))
  assert.equal([first, second].filter((r) => !r.error).length, 1)
  live = must(await a.db.from('events').insert({ band_id: bandX, type: 'LIVE', title: 'live', starts_at: '2027-03-01T10:00:00Z', ends_at: '2027-03-01T12:00:00Z' }).select().single())
  denied(await a.db.from('setlist_items').insert({ event_id: live.id, position: 1, kind: 'SONG', song_id: personal.id }).select())
  const items = must(await a.db.from('setlist_items').insert([{ event_id: live.id, position: 1, kind: 'MC' }, { event_id: live.id, position: 2, kind: 'BREAK' }]).select())
  must(await a.db.rpc('reorder_setlist', { p_event: live.id, p_ids: [items[1].id, items[0].id] }))
  denied(await a.db.rpc('reorder_setlist', { p_event: live.id, p_ids: [items[0].id] }))
  denied(await b.db.from('setlist_items').select().eq('event_id', live.id))
})

test('leaving a band ends access to a personal song, even after a completed live', async () => {
  const song = must(await c.db.from('songs').insert({ owner_user_id: c.id, title: 'theirs' }).select().single())
  must(await c.db.from('song_shares').insert({ song_id: song.id, band_id: bandX }))
  const done = must(await a.db.from('events').insert({ band_id: bandX, type: 'LIVE', title: 'done', status: 'COMPLETED', starts_at: '2026-01-01T10:00:00Z', ends_at: '2026-01-01T11:00:00Z' }).select().single())
  must(await a.db.from('setlist_items').insert({ event_id: done.id, position: 1, kind: 'SONG', song_id: song.id }))
  must(await c.db.rpc('remove_member', { p_band: bandX, p_user: c.id }))
  denied(await a.db.from('songs').select().eq('id', song.id))
  denied(await c.db.from('bands').select().eq('id', bandX))
  assert.equal(must(await a.db.from('setlist_items').select('label').eq('event_id', done.id))[0].label, 'theirs')
})

test('support members see only the events they attend', async () => {
  const token = must(await a.db.rpc('create_invite', { p_band: bandX, p_role: 'support' }))
  must(await c.db.rpc('accept_invite', { p_token: token }))
  denied(await c.db.from('events').select())
  denied(await c.db.from('tasks').select())
  must(await a.db.from('event_attendees').insert({ event_id: live.id, user_id: c.id }))
  assert.deepEqual(must(await c.db.from('events').select('id')).map((e) => e.id), [live.id])
  denied(await c.db.from('events').update({ title: 'x' }).eq('id', live.id).select())
})

test('deleting app data works even when a song was played, and owners must hand over first', async () => {
  const d = await user('d')
  const token = must(await a.db.rpc('create_invite', { p_band: bandX, p_role: 'member' }))
  must(await d.db.rpc('accept_invite', { p_token: token }))
  const song = must(await d.db.from('songs').insert({ owner_user_id: d.id, title: 'gone' }).select().single())
  must(await d.db.from('song_shares').insert({ song_id: song.id, band_id: bandX }))
  must(await a.db.from('setlist_items').insert({ event_id: live.id, position: 9, kind: 'SONG', song_id: song.id }))
  denied(await a.db.rpc('delete_my_data'))
  must(await d.db.rpc('delete_my_data'))
  const item = must(await a.db.from('setlist_items').select('kind, label, song_id').eq('event_id', live.id).eq('position', 9))[0]
  assert.deepEqual(item, { kind: 'OTHER', label: 'gone', song_id: null })
})

test('the owner can dissolve a band whose own song is in a setlist', async () => {
  const id = must(await a.db.rpc('create_band', { p_name: 'short lived' }))
  const song = must(await a.db.from('songs').insert({ owner_band_id: id, title: 'ours' }).select().single())
  const gig = must(await a.db.from('events').insert({ band_id: id, type: 'LIVE', title: 'g', starts_at: '2027-05-01T10:00:00Z', ends_at: '2027-05-01T11:00:00Z' }).select().single())
  must(await a.db.from('setlist_items').insert({ event_id: gig.id, position: 1, kind: 'SONG', song_id: song.id }))
  must(await a.db.rpc('dissolve_band', { p_band: id }))
  denied(await a.db.from('bands').select().eq('id', id))
})

test('public site exposes only the allowlisted snapshot and can be stopped', async () => {
  const slug = `x-${Date.now()}`
  must(await a.db.from('band_sites').insert({ band_id: bandX, slug, intro_en: 'hello' }))
  denied(await c.db.rpc('publish_band', { p_band: bandX, p_published: true }))
  must(await a.db.rpc('publish_band', { p_band: bandX, p_published: true }))
  const anon = createClientFromEnv()
  const page = must(await anon.from('public_sites').select('payload').eq('slug', slug))
  assert.equal(page.length, 1)
  assert.doesNotMatch(JSON.stringify(page), /secret lyric|@example\.com|reservation/)
  assert.deepEqual(page[0].payload.members, [])
  denied(await anon.from('band_sites').select())
  must(await a.db.rpc('publish_band', { p_band: bandX, p_published: false }))
  denied(await anon.from('public_sites').select('payload').eq('slug', slug))
})

test('AI quota is enforced atomically and drafts stay in the band', async () => {
  const calls = await Promise.all(Array.from({ length: 8 }, (_, n) =>
    a.db.rpc('ai_reserve', { p_band: bandX, p_feature: 'mc', p_hash: `h${n}` })))
  assert.equal(calls.filter((r) => !r.error).length, 5)
  denied(await b.db.rpc('ai_reserve', { p_band: bandX, p_feature: 'mc', p_hash: 'z' }))
  denied(await b.db.from('ai_drafts').select().eq('band_id', bandX))
})
