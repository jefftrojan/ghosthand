import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const laptop = process.env.URL || 'http://localhost:8090',
  phone = process.env.PHONE || laptop
const browser = await chromium.launch({
  channel: 'chrome',
  args: [
    '--use-fake-ui-for-media-stream',
    '--use-fake-device-for-media-stream',
    '--mute-audio',
    '--no-proxy-server',
  ],
})
const pause = (n) => new Promise((r) => setTimeout(r, n))
const errors = []
const click = (p, name) => p.getByRole('button', { name, exact: true }).click()
const snap = async (p, n) => {
  if (process.env.SHOTS)
    await p.screenshot({ path: '../../work/' + n + '.png' })
}
try {
  const a = await browser.newPage({
    viewport: { width: 390, height: 844 },
    ignoreHTTPSErrors: true,
  })
  const b = await browser.newPage({ viewport: { width: 1366, height: 875 } })
  for (const p of [a, b]) {
    p.setDefaultTimeout(12000)
    p.on('pageerror', (e) => {
      errors.push(e)
      console.error(e.message.slice(0, 120))
    })
    await p.goto(p === a ? phone : laptop)
  }
  await snap(a, 'newphone')
  await snap(b, 'newhome')
  await click(a, 'Forge')
  await snap(a, 'mobileForge')
  await click(a, 'Close Forge')
  await click(b, 'Forge')
  await pause(300)
  await snap(b, 'forge')
  const editor = b.getByLabel('Design prompt')
  if (process.env.REAL_AI) {
    await b.getByLabel('Generator').selectOption('ai')
    await click(b, 'Lesson')
    await editor.fill(
      'Robot arm with 2 articulated segments, a gripper and a base. Use custom shapes. Give 3 steps.',
    )
    await click(b, 'Generate')
    await b
      .getByText(/Generated with Mistral/)
      .waitFor({ timeout: 41000 })
      .catch(async (e) => {
        console.log(await b.getByRole('status').innerText())
        throw e
      })
    await snap(b, 'realAI')
    console.log('Real model generated board via UI')
  }
  await click(b, 'Close Forge')
  await click(a, 'Start a session')
  await a
    .locator('.topicField')
    .fill('A pair of gears with 30 teeth and 15 teeth')
  await click(a, 'Enable camera & mic')
  const code = await a.locator('.code').innerText()
  await click(b, 'Join with code')
  await b.locator('input').fill(code)
  await click(b, 'Join session')
  for (const p of [a, b])
    await p.locator('.status').filter({ hasText: 'Live' }).waitFor()
  await click(b, 'Forge')
  assert.match(await editor.inputValue(), /30 teeth/)
  await click(b, 'Show in room')
  await click(b, 'Next step')
  await a.locator('.lessonStrip').waitFor()
  await pause(600)
  const count = () =>
    a.locator('canvas').evaluate(
      (c) =>
        c
          .getContext('2d')
          .getImageData(0, 0, c.width, c.height)
          .data.filter((v, i) => i % 4 === 3 && v > 100).length,
    )
  assert((await count()) > 1000)
  await snap(a, 'studentForge')
  await b.getByLabel('Generator').selectOption('local')
  await click(b, 'Add object')
  await editor.fill('Blue gear with 24 teeth and a 6 mm bore')
  await click(b, 'Load preset')
  assert.equal(await b.getByLabel('Teeth').inputValue(), '24')
  await click(b, 'Color #ce4258')
  const box = await b.locator('.fboard').boundingBox()
  const src = await b.locator('.fbox').boundingBox()
  await b.mouse.move(src.x + src.width / 2, src.y + src.height / 2)
  await b.mouse.down()
  await b.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.8, {
    steps: 14,
  })
  await b.mouse.up()
  await pause(300)
  assert(+(await b.getByLabel('Y (mm)').inputValue()) > 100)
  await click(b, 'Close Forge')
  await click(b, 'Advance step')
  await a.getByText('2 / 3').waitFor()
  await b.reload()
  await click(b, 'Reconnect')
  await b.locator('.status').filter({ hasText: 'Live' }).waitFor()
  await click(b, 'Forge')
  assert.equal(await b.locator('.ftray button').count(), 3)
  await click(b, 'On both screens')
  await pause(500)
  assert.equal(await count(), 0)
  console.log(
    'Room context, overlay, edit, drag, steps, reconnect and hiding passed',
  )
  await click(b, 'Close Forge')
  await click(a, 'End')
  await click(a, 'End session')
  assert.equal(errors.length, 0)
} finally {
  await browser.close()
}
