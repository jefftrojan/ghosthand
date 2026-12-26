import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const browser = await chromium.launch({ channel: 'chrome' })
try {
  for (const [width, height] of [
    [1300, 830],
    [390, 844],
  ]) {
    const p = await browser.newPage({ viewport: { width, height } })
    p.setDefaultTimeout(5000)
    await p.goto(process.env.URL || 'http://localhost:8080')
    const click = (name) => p.getByRole('button', { name, exact: true }).click()
    await click('Mat studio')
    await click('Circuit lab')
    await click('LED')
    await click('Rotate')
    const box = await p.locator('.paper').boundingBox()
    const x = box.x + box.width / 2,
      y = box.y + box.height / 2
    await p.mouse.move(x, y)
    await p.mouse.down()
    await p.mouse.move(x + box.width * 0.1, y + box.height * 0.1, { steps: 8 })
    await p.mouse.up()
    assert.equal(await p.getByLabel('X', { exact: true }).inputValue(), '120')
    if (process.env.SHOTS)
      await p.screenshot({
        path: '../../work/studio' + width + '.png',
        fullPage: true,
      })
    await click('Close studio')
    await p.reload()
    await click('Mat studio')
    await click('Circuit lab')
    assert.equal(await p.locator('.paper g[aria-label="LED"]').count(), 2)
    console.log(width, 'drag, rotate and persistence passed')
    await p.close()
  }
} finally {
  await browser.close()
}
