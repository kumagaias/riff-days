// A date poll without accounts (local stack).
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { test } from 'node:test'
import { createClient } from '@aws-amplifygen3/backend-client-js'

const anon = createClient(process.env.AMPLIFY_BACKEND_URL, process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY)
const secret = () => randomUUID() + randomUUID()
const ok = async (query) => { const { data, error } = await query; assert.ifError(error && new Error(error.message)); return data }
const fails = async (query) => assert.ok((await query).error)

test('anyone makes a poll, answers it through the link, and reads nothing else', async () => {
  const create = (p_starts, p_hours = 2) => anon.rpc('plan_create', { p_title: 'Studio', p_starts, p_hours })
  await fails(create([]))
  await fails(create(Array(21).fill('2027-03-01T10:00:00Z')))
  const manage = await ok(create(['2027-03-08T10:00:00Z', '2027-03-01T10:00:00Z']))
  const { token } = await ok(anon.rpc('plan_get', { p_manage: manage }))
  const mine = secret()
  const first = await ok(anon.rpc('quick_get', { p_token: token, p_secret: mine }))
  assert.equal(first.me, null)
  assert.ok(first.slots[0].starts_at < first.slots[1].starts_at)
  const [a, b] = first.slots.map((s) => s.id)
  const answer = (p_dates, p_secret = mine) => anon.rpc('quick_answer', { p_token: token, p_secret, p_name: 'Hana', p_dates })
  await ok(answer({ [a]: 'yes', [randomUUID()]: 'yes' }))
  await ok(answer({ [b]: 'no' }))
  await ok(answer({ [a]: 'banana' }))
  const after = await ok(anon.rpc('quick_get', { p_token: token, p_secret: mine }))
  assert.deepEqual(after.me.dates, { [a]: 'yes', [b]: 'no' })
  assert.deepEqual(after.slots[0].answers, [{ name: 'Hana', a: 'yes', guest: false, note: '' }])
  await ok(anon.rpc('quick_answer', { p_token: token, p_secret: mine, p_name: 'Hana', p_notes: { [a]: `  ${'n'.repeat(80)}`, [randomUUID()]: 'x' } }))
  const noted = await ok(anon.rpc('quick_get', { p_token: token, p_secret: mine }))
  assert.deepEqual(noted.me.notes, { [a]: 'n'.repeat(60) })
  assert.equal(noted.slots[0].answers[0].note, 'n'.repeat(60))
  const other = await ok(anon.rpc('quick_get', { p_token: token, p_secret: secret() }))
  assert.equal(other.me, null)
  await fails(answer({}, 'short'))
  await fails(anon.rpc('quick_get', { p_token: 'wrong' }))
  for (const table of ['quick_polls', 'quick_slots', 'quick_people', 'quick_candidates']) {
    const { data, error } = await anon.from(table).select()
    assert.ok(error || data.length === 0)
  }
})
