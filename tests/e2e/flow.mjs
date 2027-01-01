// End-to-end walk through the main flows in installed Chrome (headless).
// BASE_URL=http://localhost:3000 SHOTS=/tmp/shots node tests/e2e/flow.mjs
import { randomUUID } from 'node:crypto'
import { writeFileSync } from 'node:fs'
import { chromium } from 'playwright-core'

const base = process.env.BASE_URL ?? 'http://localhost:3000'
const shots = process.env.SHOTS
const stamp = Date.now().toString(36)
const users = ['a', 'b'].map((tag) => ({ tag, email: `e2e-${tag}-${stamp}@example.com`, password: randomUUID() }))
const problems = []
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] })

async function session() {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, locale: 'en-US', timezoneId: 'Asia/Tokyo' })
  const page = await context.newPage()
  page.setDefaultTimeout(30000)
  page.on('pageerror', (e) => problems.push(`pageerror ${page.url()} ${e.message}`))
  page.on('console', (m) => { if (m.type() === 'error') problems.push(`console ${new URL(page.url()).pathname} ${m.text().slice(0, 200)}`) })
  return page
}

async function shot(page, name) {
  await page.waitForLoadState('networkidle')
  for (const [width, label] of [[1280, 'wide'], [360, 'narrow']]) {
    await page.setViewportSize({ width, height: 800 })
    const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    if (over > 1) problems.push(`overflow ${name} ${label} ${over}px`)
    const headers = await page.locator('header.header').count()
    if (headers > 1) problems.push(`duplicate header ${name} ${headers}`)
    // Grow the viewport to the page: stitched full-page captures repeat the first screen.
    await page.setViewportSize({ width, height: Math.max(800, await page.evaluate(() => document.documentElement.scrollHeight)) })
    if (shots) await page.screenshot({ path: `${shots}/${name}-${label}.png` })
  }
  await page.setViewportSize({ width: 1280, height: 900 })
}

const card = (page, title) => page.locator('section.card').filter({ has: page.getByRole('heading', { name: title, exact: true }) })

async function signUp(page, user) {
  await page.getByRole('button', { name: 'Create account', exact: true }).click()
  await page.getByLabel('Display name').fill(`Tester ${user.tag.toUpperCase()}`)
  await page.getByLabel('Email').fill(user.email)
  await page.getByLabel(/^Password/).fill(user.password)
  await page.locator('form').getByRole('button', { name: 'Create account' }).click()
}

async function step(name, run) {
  try {
    await run()
    console.log('ok  ', name)
  } catch (error) {
    for (const [n, c] of browser.contexts().entries()) for (const p of c.pages()) {
      console.log('at', p.url(), (await p.locator('body').innerText()).slice(0, 600).replaceAll('\n', ' / '))
      if (shots) await p.screenshot({ path: `${shots}/fail-${n}.png` })
    }
    console.log('FAIL', name, String(error.message).split('\n').slice(0, 4).join(' | '))
    process.exitCode = 1
    throw error
  }
}

const a = await session()
let bandUrl, liveUrl, invite
const slug = `e2e-${stamp}`
try {
  await step('landing and sign up', async () => {
    await a.goto(base)
    await shot(a, '01-landing')
    await a.goto(`${base}/auth`)
    await shot(a, '02-auth')
    await signUp(a, users[0])
    await a.waitForURL(`${base}/app`)
  })
  await step('create a band', async () => {
    await a.goto(`${base}/app/bands`)
    await a.getByLabel('Band name').fill('Night Shift Echo')
    await a.getByRole('button', { name: 'Create', exact: true }).click()
    await a.waitForURL(/\/app\/bands\/[0-9a-f-]{36}$/)
    bandUrl = a.url()
    await a.getByRole('heading', { name: 'Night Shift Echo' }).waitFor()
    await shot(a, '03-band')
  })
  await step('add a song with a version', async () => {
    await a.goto(`${bandUrl}/songs`)
    await a.getByLabel('Title').fill('Last Train Chorus')
    await a.getByRole('checkbox').check()
    await a.getByRole('button', { name: 'Create', exact: true }).click()
    await a.waitForURL(/\/app\/songs\//)
    await card(a, 'Save new version').getByLabel(/Lyrics/).fill('[G]Desk lamp off, the [D]office sleeps')
    await card(a, 'Save new version').getByRole('button', { name: 'Save new version' }).click()
    await a.getByText('v1 ・').waitFor()
    await card(a, 'Lyrics and chords (write chords like [G])').locator('b', { hasText: 'G' }).first().waitFor()
    await shot(a, '04-song')
  })
  await step('create a live and a setlist', async () => {
    await a.goto(`${bandUrl}/lives`)
    await a.getByLabel('Title').fill('Spring Gig')
    await a.getByLabel('Starts').fill('2027-03-13T19:00')
    await a.getByLabel('Ends').fill('2027-03-13T21:00')
    await a.getByLabel('Venue', { exact: true }).fill('Demo Hall')
    await a.getByRole('button', { name: 'Create', exact: true }).click()
    await a.waitForURL(/\/app\/lives\//)
    liveUrl = a.url()
    const setlist = card(a, 'Setlist')
    await setlist.getByRole('combobox', { name: /^Song/ }).click()
    await a.getByRole('option', { name: 'Last Train Chorus' }).click()
    await setlist.getByRole('button', { name: 'Add', exact: true }).click()
    await a.getByText('Total 4:00 / 30:00').waitFor()
    await setlist.getByRole('combobox', { name: /^Type/ }).click()
    await a.getByRole('option', { name: 'MC', exact: true }).click()
    await setlist.getByLabel('Seconds').fill('75')
    await setlist.getByRole('button', { name: 'Add', exact: true }).click()
    await a.getByText('Total 5:15 / 30:00').waitFor()
    await setlist.getByRole('button', { name: 'Move up' }).nth(1).click()
    await setlist.getByText('1. MC').waitFor()
    await a.reload()
    await a.getByText('1. MC').waitFor()
    await shot(a, '05-live')
  })
  await step('stage view and offline copy', async () => {
    await a.goto(`${liveUrl}/perform`)
    await a.getByRole('button', { name: 'Next →' }).click()
    await a.getByRole('heading', { name: '2. Last Train Chorus' }).waitFor().catch(async (e) => {
      console.log(await a.locator('main').innerText())
      throw e
    })
    await a.getByRole('button', { name: 'Save on this device for offline' }).click()
    await shot(a, '06-stage')
    await a.goto(`${base}/offline`)
    await a.getByRole('heading', { name: 'Spring Gig' }).waitFor()
  })
  await step('poll, vote and confirm with overlap warning', async () => {
    await a.goto(`${base}/app/calendar`)
    await a.getByLabel('Title').fill('Family dinner')
    await a.getByLabel('Starts').fill('2027-02-13T20:00')
    await a.getByLabel('Ends').fill('2027-02-13T22:00')
    await a.getByRole('button', { name: 'Add', exact: true }).click()
    await a.getByText('Personal plan: Family dinner').waitFor()
    await a.goto(bandUrl)
    await a.getByLabel('Starts').fill('2027-02-13T19:00')
    await a.getByLabel('Ends').fill('2027-02-13T21:00')
    await a.getByRole('button', { name: 'Add option' }).click()
    await a.getByRole('button', { name: 'Can come' }).click()
    await a.getByLabel('Song title').fill('Paper Lantern Road')
    await a.getByLabel('Artist').fill('The Imaginary Commuters')
    await a.getByRole('button', { name: 'Propose' }).click()
    await a.getByRole('button', { name: 'Can play' }).click()
  })
  await step('a guest answers through the link without an account', async () => {
    await a.getByRole('button', { name: 'Create answer link' }).click()
    await a.getByRole('button', { name: 'Confirm' }).click()
    const link = await a.getByLabel(/Link to paste/).inputValue()
    const guest = await session()
    await guest.goto(link)
    await guest.getByLabel('Your name').fill('Guest G')
    await guest.getByRole('button', { name: 'Maybe' }).click()
    await guest.getByText('△').nth(1).waitFor()
    await guest.getByRole('button', { name: '♥ I want it' }).click()
    await guest.getByText(/Want 1/).waitFor()
    await guest.reload()
    await guest.getByText('Guest G').waitFor()
    const html = await guest.content()
    if (/Family dinner|Desk lamp|e2e-a-/.test(html)) problems.push('PRIVACY guest board leaks private data')
    await shot(guest, '07-guest')
    await a.reload()
    await a.locator('.who').getByText('Guest G').waitFor()
    await shot(a, '08-next-session')
    await guest.context().close()
  })
  await step('confirm the date and book a studio', async () => {
    await a.getByRole('button', { name: 'Pick this date' }).click()
    await a.getByText('Studio not set').first().waitFor()
    await a.getByText('Add a studio').click()
    await a.getByLabel('Studio', { exact: true }).fill('Demo Studio Kite')
    await a.getByRole('button', { name: 'Add', exact: true }).click()
    await a.getByRole('button', { name: 'Booked here' }).click()
    await a.getByText('Booked (recorded by you)').waitFor()
    await shot(a, '09-booked')
    await a.goto(`${base}/app/calendar`)
    await a.getByText('Overlaps your plans').first().waitFor()
    await shot(a, '10-calendar')
  })
  await step('invite a second member', async () => {
    await a.goto(`${bandUrl}/members`)
    await card(a, 'Invite').getByRole('button', { name: 'Create' }).click()
    invite = await a.getByLabel('Invite link (valid 7 days)').inputValue()
    await shot(a, '10-members')
    const b = await session()
    await b.goto(invite)
    await b.waitForURL(/\/auth\?next=/)
    await signUp(b, users[1])
    await b.getByRole('button', { name: 'Join band' }).click()
    await b.waitForURL(/\/app\/bands\//)
    await b.getByRole('heading', { name: 'Night Shift Echo' }).waitFor()
    await b.goto(`${base}/app/calendar`)
    await b.getByText('Night Shift Echo: Next session').waitFor()
    if (await b.getByText('Family dinner').count()) problems.push('PRIVACY personal plan visible to another member')
    await b.context().close()
  })
  await step('publish, view signed out, unpublish', async () => {
    await a.goto(`${bandUrl}/website`)
    await a.getByLabel(/Public address/).fill(slug)
    await a.getByLabel('Introduction (English)').fill('Weeknight band from Tokyo.')
    await a.getByRole('button', { name: 'Save', exact: true }).click()
    await a.getByRole('button', { name: 'Publish', exact: true }).click()
    await a.getByRole('button', { name: 'Confirm' }).click()
    await a.getByRole('link', { name: `/b/${slug}` }).waitFor()
    const anon = await session()
    await anon.goto(`${base}/b/${slug}`)
    await anon.getByRole('heading', { name: 'Night Shift Echo' }).waitFor()
    await anon.getByText('Spring Gig').waitFor()
    const html = await anon.content()
    if (/Desk lamp|Family dinner|e2e-a-/.test(html)) problems.push('PRIVACY public page leaks internal data')
    await shot(anon, '11-public')
    await shot(a, '12-website')
    await a.getByRole('button', { name: 'Unpublish' }).click()
    await a.getByRole('button', { name: 'Confirm' }).click()
    await a.getByText('Not published').waitFor()
    const gone = await anon.request.get(`${base}/b/${slug}`)
    if (gone.status() !== 404) problems.push(`unpublished page answered ${gone.status()}`)
    await anon.context().close()
  })
  await step('remaining screens', async () => {
    for (const [name, path] of [['13-home', '/app'], ['14-music', '/app/music'], ['14-about', `${new URL(bandUrl).pathname}/about`], ['15-studios', '/app/studios'], ['16-settings', '/app/settings'], ['17-more', '/app/more'], ['18-bands', '/app/bands']]) {
      await a.goto(base + path)
      await a.locator('main h1').waitFor()
      await shot(a, name)
    }
    await a.goto(`${base}/app/tools/tuner`)
    await a.context().grantPermissions(['microphone'])
    await a.getByRole('button', { name: 'Start microphone' }).click()
    await a.getByRole('button', { name: 'Stop' }).click()
    await shot(a, '19-tuner')
    await a.goto(`${base}/app/tools/metronome`)
    await a.getByRole('button', { name: 'Start', exact: true }).click()
    await a.getByRole('button', { name: 'Stop' }).click()
    await shot(a, '20-metronome')
    await a.goto(`${base}/demo`)
    await a.getByRole('button', { name: 'Can come' }).first().click()
    await shot(a, '21-demo')
  })
  await step('a visitor without an account makes a date poll and another answers it', async () => {
    const maker = await session()
    await maker.goto(`${base}/new`)
    await maker.getByLabel('Title').fill('E2E quick poll')
    await maker.getByLabel('Option 1').fill('2027-02-13T19:00')
    await maker.getByRole('button', { name: 'Add an option' }).click()
    await maker.getByLabel('Option 2').fill('2027-02-20T19:00')
    await shot(maker, '22-new-poll')
    await maker.getByRole('button', { name: 'Create the link' }).click()
    await maker.waitForURL(/\/p\/[0-9a-f]{64}$/)
    const friend = await session()
    await friend.goto(maker.url())
    await friend.getByLabel('Your name').fill('Friend F')
    await friend.getByRole('button', { name: 'Can come' }).first().click()
    await friend.locator('.who').getByText('Friend F').waitFor()
    await maker.reload()
    await maker.locator('.who').getByText('Friend F').waitFor()
    await shot(maker, '23-quick-poll')
    await maker.context().close()
    await friend.context().close()
  })
  await step('sign out erases offline copies', async () => {
    await a.goto(`${base}/app`)
    await a.getByRole('button', { name: 'Sign out' }).click()
    await a.waitForURL(`${base}/`)
    const left = await a.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('riffdays.set.') || k === 'riffdays.user'))
    if (left.length) problems.push(`offline data left after sign out: ${left}`)
  })
} finally {
  await browser.close()
  if (process.env.USERS_FILE) writeFileSync(process.env.USERS_FILE, users.map((u) => u.email).join('\n'))
  console.log(problems.length ? `PROBLEMS\n${[...new Set(problems)].join('\n')}` : 'no console errors, overflow or privacy problems')
  if (problems.length) process.exitCode = 1
}
