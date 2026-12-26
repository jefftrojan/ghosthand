import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const url = process.env.URL || 'http://localhost:8080'
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: [
    '--use-fake-ui-for-media-stream',
    '--use-fake-device-for-media-stream',
    '--mute-audio',
  ],
})
const errors = []
const page = async (width, height) => {
  const p = await browser.newPage({
    viewport: { width, height },
    ignoreHTTPSErrors: true,
  })
  p.on('pageerror', (e) => {
    console.error('browser error', e)
    errors.push(e)
  })
  p.on('console', (m) => {
    if (m.type() === 'error') console.error(m.text().slice(0, 220))
  })
  p.setDefaultTimeout(9000)
  await p.goto(url)
  return p
}
const click = (p, name) => p.getByRole('button', { name, exact: true }).click()
const pause = (ms) => new Promise((r) => setTimeout(r, ms))
const snap = (p, label) =>
  process.env.SHOTS
    ? p.screenshot({ path: '../../work/' + label + '.png', fullPage: true })
    : null
const ready = (p) => p.locator('.status').filter({ hasText: 'Live' }).waitFor()
try {
  const a = await page(390, 844),
    b = await page(1366, 830)
  await pause(500)
  await snap(a, 'mobile')
  await snap(b, 'desktop')
  await click(a, 'Start a session')
  await click(a, 'Enable camera & mic')
  const code = await a.locator('.code').innerText()
  await click(b, 'Join with code')
  await b.locator('input').fill(code)
  await click(b, 'Join session')
  await Promise.all([ready(a), ready(b)])
  console.log('Live on both devices')
  await b.waitForFunction(() => document.querySelector('video').videoWidth > 0)
  await pause(500)
  await snap(b, 'session')
  for (const p of [a, b])
    assert(
      await p
        .locator('audio')
        .evaluate(
          (el) => el.srcObject?.getAudioTracks()[0]?.readyState === 'live',
        ),
    )
  const ink = (p) =>
    p.locator('canvas').evaluate(
      (c) =>
        c
          .getContext('2d')
          .getImageData(c.width / 2 - 30, c.height / 2 - 20, 60, 40)
          .data.filter((v, i) => i % 4 === 3 && v > 30).length,
    )
  await click(b, 'Pen')
  const box = await b.locator('canvas').boundingBox(),
    x = box.x + box.width / 2,
    y = box.y + box.height / 2
  await b.mouse.move(x - 60, y)
  await b.mouse.down()
  await b.mouse.move(x + 60, y, { steps: 20 })
  await b.mouse.up()
  await pause(1750)
  assert((await ink(a)) > 0)
  console.log('Pen rendered remotely')
  await b.reload()
  await click(b, 'Reconnect')
  await ready(b)
  await ready(a)
  await pause(500)
  assert((await ink(b)) > 0)
  await click(b, 'Undo')
  await pause(300)
  assert.equal(await ink(a), 0)
  console.log('Recovery + undo passed')
  await click(b, 'Freeze')
  for (const p of [a, b])
    await p.getByText('Frozen frame', { exact: true }).waitFor()
  await pause(350)
  assert((await ink(a)) > 2000)
  assert((await ink(b)) > 2000)
  await click(b, 'Step')
  await b.mouse.click(x, y)
  await pause(300)
  await b.context().setOffline(true)
  await b.getByText('Syncing…', { exact: false }).waitFor()
  await b.context().setOffline(false)
  await ready(b)
  await ready(a)
  await b.getByText('Frozen frame', { exact: true }).waitFor()
  await pause(450)
  assert((await ink(b)) > 2000)
  await b.getByRole('button', { name: 'Undo', exact: true }).waitFor()
  assert(await b.getByRole('button', { name: 'Undo', exact: true }).isEnabled())
  console.log(
    'Recovered frozen frame and annotations after simulated network loss',
  )
  const download = b.waitForEvent('download')
  await click(b, 'Save')
  assert.equal((await download).suggestedFilename(), 'ghosthand.png')
  await click(a, 'Clear')
  await click(a, 'Resume')
  await click(a, 'Mute')
  await click(a, 'Unmute')
  console.log('Freeze, step, clear, resume, audio controls passed')
  await click(b, 'GhostMat')
  await b.getByText('Show all four markers', { exact: true }).waitFor()
  await pause(700)
  await click(b, 'GhostMat')
  await click(a, 'End')
  await click(a, 'End session')
  await b.getByText('Start a session').waitFor()
  assert.equal(errors.length, 0)
  console.log('Room cleanup passed')
} finally {
  await browser.close()
}
