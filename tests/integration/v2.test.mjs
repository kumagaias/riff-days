// v2 permission tests: account-free plans, claim, shared interests and gatherings (local stack).
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { after, before, test } from 'node:test'
import { createClient } from '@aws-amplifygen3/backend-client-js'

const url = process.env.AMPLIFY_BACKEND_URL
const key = process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY
const emails = []
const anon = createClient(url, key)
const secret = () => randomUUID() + randomUUID()

async function must(query) {
  const { data, error } = await query
  if (error) throw new Error(`${error.code} ${error.message}`)
  return data
}
async function denied(query) {
  const { data, error } = await query
  assert.ok(error || !data || data.length === 0, `expected no access, got ${JSON.stringify(data)}`)
}
async function user(tag) {
  const db = createClient(url, key)
  const email = `v2-${tag}-${randomUUID()}@example.com`
  const { data, error } = await db.auth.signUp.email({ email, password: randomUUID(), name: tag })
  if (error) throw new Error(error.message)
  emails.push(email)
  await must(db.from('profiles').insert({ id: data.user.id, display_name: tag }))
  return { db, id: data.user.id }
}

let a, b, outsider, band, otherBand, eventId
before(async () => {
  a = await user('a'); b = await user('b'); outsider = await user('outsider')
  band = await must(a.db.rpc('create_band', { p_name: 'V2 band' }))
  otherBand = await must(outsider.db.rpc('create_band', { p_name: 'Elsewhere' }))
  await must(b.db.rpc('accept_invite', { p_token: await must(a.db.rpc('create_invite', { p_band: band, p_role: 'member' })) }))
  eventId = (await must(anon.from('discovery_events').select('id').limit(1)))[0].id
})
after(() => {
  if (process.env.RLS_KEEP_USERS) return
  for (const email of emails) execFileSync('aws', ['amplifygen3', 'local', 'backend', 'user', 'delete', '--email', email, '--yes'], { stdio: 'ignore' })
})

test('catalogs are readable without an account and writable by no one', async () => {
  assert.equal((await must(anon.from('countries').select('code'))).length, 6)
  await denied(anon.from('discovery_events').insert({ country: 'JP', city: 'x', title: 'x', kind: 'live', official_url: 'https://example.com/x', verified_on: '2027-01-01' }).select())
  await denied(a.db.from('catalog_studios').delete().neq('name', '').select())
})

test('a plan: the answer link cannot manage it, and the claim happens once', async () => {
  const manage = await must(anon.rpc('plan_create', { p_title: 'Feb', p_starts: ['2027-02-13T10:00:00Z'], p_hours: 2 }))
  const plan = await must(anon.rpc('plan_get', { p_manage: manage }))
  assert.notEqual(plan.token, manage)
  await denied(anon.rpc('plan_get', { p_manage: plan.token }))
  await denied(anon.rpc('plan_decide', { p_manage: plan.token, p_item: plan.slots[0].id }))
  await must(anon.rpc('plan_add', { p_manage: manage, p_label: 'Kite', p_url: 'https://example.com/book' }))
  const catalog = (await must(anon.from('catalog_studios').select('id').limit(1)))[0].id
  await must(anon.rpc('plan_add', { p_manage: manage, p_ref: catalog }))
  await denied(anon.rpc('plan_add', { p_manage: manage, p_label: 'bad', p_url: 'javascript:alert(1)' }))
  const seen = await must(anon.rpc('quick_get', { p_token: plan.token }))
  const [studio, extra] = seen.candidates
  await must(anon.rpc('quick_answer', { p_token: plan.token, p_secret: secret(), p_name: 'Hana', p_dates: { [plan.slots[0].id]: 'yes' }, p_picks: { [studio.id]: true, [randomUUID()]: true } }))
  assert.equal((await must(anon.rpc('quick_get', { p_token: plan.token }))).candidates[0].votes, 1)
  await must(anon.rpc('plan_remove', { p_manage: manage, p_candidate: extra.id }))
  await denied(a.db.rpc('plan_claim', { p_manage: manage, p_band: band }))
  await must(anon.rpc('plan_decide', { p_manage: manage, p_item: plan.slots[0].id }))
  await must(anon.rpc('plan_decide', { p_manage: manage, p_item: studio.id }))
  await denied(anon.rpc('plan_decide', { p_manage: manage, p_item: randomUUID() }))
  await denied(anon.rpc('plan_claim', { p_manage: manage, p_band: band }))
  await denied(outsider.db.rpc('plan_claim', { p_manage: manage, p_band: band }))
  await denied(b.db.rpc('plan_claim', { p_manage: manage, p_band: band }))
  const event = await must(a.db.rpc('plan_claim', { p_manage: manage, p_band: band }))
  assert.equal((await must(a.db.from('events').select('venue_name').eq('id', event)))[0].venue_name, 'Kite')
  await denied(a.db.rpc('plan_claim', { p_manage: manage, p_band: band }))
  await denied(anon.rpc('plan_get', { p_manage: manage }))
  assert.equal((await must(anon.rpc('quick_get', { p_token: plan.token }))).chosen_candidate, studio.id)
})

test('interests stay private until shared, only with that band, and unsharing removes them', async () => {
  await must(b.db.from('interests').insert({ event_id: eventId, state: 'going' }))
  await denied(a.db.from('interests').select())
  assert.deepEqual(await must(a.db.rpc('band_interests', { p_band: band })), [])
  await denied(b.db.from('interest_shares').insert({ event_id: eventId, band_id: otherBand }).select())
  await must(b.db.from('interest_shares').insert({ event_id: eventId, band_id: band }))
  assert.equal((await must(a.db.rpc('band_interests', { p_band: band })))[0].name, 'b')
  await denied(outsider.db.rpc('band_interests', { p_band: band }))
  await must(b.db.from('interest_shares').delete().eq('band_id', band))
  assert.deepEqual(await must(a.db.rpc('band_interests', { p_band: band })), [])
})

test('gatherings and After Hours are for that band only, never for guests', async () => {
  const gather = await must(a.db.from('gathers').insert({ band_id: band, event_id: eventId, title: 'Go together' }).select().single())
  await must(b.db.from('gather_members').upsert({ gather_id: gather.id, user_id: b.id, attendance: 'yes' }, { onConflict: 'gather_id,user_id' }))
  await must(b.db.from('gather_members').upsert({ gather_id: gather.id, user_id: b.id, attendance: 'no' }, { onConflict: 'gather_id,user_id' }))
  await denied(a.db.from('gather_members').insert({ gather_id: gather.id, user_id: b.id }).select())
  const spot = await must(a.db.from('spots').insert({ gather_id: gather.id, kind: 'lunch', label: 'Soba' }).select().single())
  await must(b.db.from('spot_votes').insert({ spot_id: spot.id }))
  for (const client of [anon, outsider.db]) {
    for (const table of ['gathers', 'gather_members', 'spots', 'spot_votes']) await denied(client.from(table).select())
    await denied(client.from('spots').insert({ gather_id: gather.id, kind: 'pub', label: 'x' }).select())
  }
  await denied(outsider.db.from('spot_votes').insert({ spot_id: spot.id }).select())
})

test('a plan can close, take a comment, hold a festival option and be deleted', async () => {
  const manage = await must(anon.rpc('plan_create', { p_title: 'Close', p_starts: ['2027-02-13T10:00:00Z'], p_hours: 2 }))
  const { token } = await must(anon.rpc('plan_get', { p_manage: manage }))
  await must(anon.rpc('plan_add', { p_manage: manage, p_ref: eventId, p_kind: 'event' }))
  const me = secret()
  await must(anon.rpc('quick_answer', { p_token: token, p_secret: me, p_name: 'Hana', p_comment: 'Late by ten minutes' }))
  await must(anon.rpc('quick_answer', { p_token: token, p_secret: me, p_name: 'Hana' }))
  const seen = await must(anon.rpc('quick_get', { p_token: token }))
  assert.equal(seen.comments[0].comment, 'Late by ten minutes')
  assert.equal(seen.candidates[0].kind, 'event')
  await denied(anon.rpc('plan_deadline', { p_manage: token, p_deadline: '2020-01-01T00:00:00Z' }))
  await must(anon.rpc('plan_deadline', { p_manage: manage, p_deadline: '2020-01-01T00:00:00Z' }))
  await denied(anon.rpc('quick_answer', { p_token: token, p_secret: secret(), p_name: 'Late' }))
  await denied(anon.rpc('plan_delete', { p_manage: token }))
  await must(anon.rpc('plan_delete', { p_manage: manage }))
  await denied(anon.rpc('quick_get', { p_token: token }))
})

test('account-free creation is limited per source address', async () => {
  const from = createClient(url, key, { global: { headers: { 'x-forwarded-for': `10.0.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}` } } })
  const create = () => from.rpc('plan_create', { p_title: 'Limit', p_starts: ['2027-02-13T10:00:00Z'], p_hours: 2 })
  for (let i = 0; i < 10; i++) await must(create())
  const { error } = await create()
  assert.match(error.message, /GUEST_LIMIT/)
})

test('bookmarks, notes and linked takes stay inside their owner and band', async () => {
  await must(a.db.from('bookmarks').insert({ title: 'Local show', url: 'https://example.com/show' }))
  await denied(b.db.from('bookmarks').select())
  await denied(a.db.from('bookmarks').insert({ title: 'x', url: 'javascript:alert(1)' }).select())
  await must(b.db.from('interests').upsert({ user_id: b.id, event_id: eventId, state: 'attending' }, { onConflict: 'user_id,event_id' }))

  const song = await must(a.db.from('song_candidates').insert({ band_id: band, title: 'Road', proposed_by: a.id }).select().single())
  await must(b.db.from('song_candidates').update({ assignee_id: b.id, note: 'Bridge slowly' }).eq('id', song.id))
  await denied(outsider.db.from('song_candidates').update({ note: 'x' }).eq('id', song.id).select())

  await denied(outsider.db.rpc('add_recording_link', { p_band: band, p_title: 'x', p_url: 'https://example.com/a' }))
  await denied(anon.rpc('add_recording_link', { p_band: band, p_title: 'x', p_url: 'https://example.com/a' }))
  const take = await must(a.db.rpc('add_recording_link', { p_band: band, p_title: 'Take', p_url: 'https://example.com/a' }))
  await must(b.db.from('recording_comments').insert({ recording_id: take, user_id: b.id, at_seconds: 83, body: 'rushing' }))
  await denied(outsider.db.from('recordings').select().eq('id', take))
  await denied(outsider.db.from('recordings').delete().eq('id', take).select())
})

test('a festival day plan belongs to its band', async () => {
  const fest = await must(anon.from('discovery_events').select('id, start_date').eq('title', 'ARABAKI ROCK FEST.27').single())
  const act = { band_id: band, event_id: fest.id, day: fest.start_date, starts: '13:00', ends: '14:00', artist: 'Sample Act' }
  const added = await must(a.db.from('fest_acts').insert(act).select().single())
  await denied(a.db.from('fest_acts').insert({ ...act, artist: 'Wrong day', day: '2030-01-01' }).select())
  await denied(a.db.from('fest_acts').insert({ ...act, artist: 'Backwards', starts: '15:00', ends: '14:00' }).select())
  await must(b.db.from('fest_wants').insert({ act_id: added.id }))
  await denied(a.db.from('fest_wants').insert({ act_id: added.id, user_id: b.id }).select())
  await denied(a.db.from('fest_wants').delete().eq('act_id', added.id).select())
  await denied(outsider.db.from('fest_acts').select())
  await denied(outsider.db.from('fest_wants').select())
  await denied(outsider.db.from('fest_acts').insert({ ...act, artist: 'Intruder' }).select())
  await denied(outsider.db.from('fest_wants').insert({ act_id: added.id }).select())
  await denied(b.db.from('fest_acts').delete().eq('id', added.id).select())
  await denied(anon.from('fest_acts').select())
  await must(a.db.from('fest_acts').delete().eq('id', added.id).select())
})

test('only the organizer renames a plan', async () => {
  const manage = await must(anon.rpc('plan_create', { p_title: 'Old', p_starts: ['2027-03-01T10:00:00Z'], p_hours: 6 }))
  const { token } = await must(anon.rpc('plan_get', { p_manage: manage }))
  await must(anon.rpc('plan_rename', { p_manage: manage, p_title: '  New  ' }))
  assert.equal((await must(anon.rpc('quick_get', { p_token: token }))).title, 'New')
  await assert.rejects(must(anon.rpc('plan_rename', { p_manage: token, p_title: 'Stolen' })))
  await assert.rejects(must(anon.rpc('plan_rename', { p_manage: manage, p_title: '  ' })))
})
