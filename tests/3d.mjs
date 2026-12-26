import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
const browser = await chromium.launch({
  channel: 'chrome',
  args: [
    '--enable-unsafe-swiftshader',
    '--use-fake-device-for-media-stream',
    '--use-fake-ui-for-media-stream',
    '--mute-audio',
    '--no-proxy-server',
  ],
})
const pause = (n) => new Promise((r) => setTimeout(r, n))
const url = process.env.URL || 'http://localhost:8090'
const errors = []
const click = (p, name) => p.getByRole('button', { name, exact: true }).click()
async function snap(p, n) {
  if (process.env.SHOTS)
    await p.screenshot({ path: '../../work/' + n + '.png' })
}
async function exportCheck(p, name) {
  const download = p.waitForEvent('download')
  await click(p, 'Download GLB')
  const f = await download
  if (process.env.EXAMPLES) await f.saveAs('../' + name + '.glb')
  const raw = await readFile(await f.path())
  assert.equal(raw.toString('ascii', 0, 4), 'glTF')
  assert.equal(raw.readUInt32LE(8), raw.length)
  const json = JSON.parse(raw.toString('utf8', 20, 20 + raw.readUInt32LE(12)))
  console.log(name, json.meshes.length, 'meshes')
  assert(json.meshes.length >= 2)
}
try {
  const b = await browser.newPage({ viewport: { width: 1390, height: 900 } })
  b.on('pageerror', (e) => {
    console.log('error', e.message)
    errors.push(e)
  })
  b.on('console', (m) => {
    if (m.type() === 'error') console.log(m.text().slice(0, 130))
  })
  await b.goto(url)
  await click(b, 'Forge')
  await click(b, '3D')
  await click(b, 'Rocket')
  const canvas = b.locator('.modelCanvas canvas')
  await canvas.waitFor({ timeout: 12000 })
  await pause(1200)
  await snap(b, 'rocket')
  await exportCheck(b, 'Rocket')
  const details = b.getByText('Edit individual solid', { exact: true })
  await details.click()
  const z = b.getByLabel('Local Z', { exact: true })
  await z.fill('33')
  await z.press('Enter')
  assert.equal(await z.inputValue(), '33')
  await click(b, 'Undo edit')
  assert.equal(await z.inputValue(), '39')
  await details.click()
  const r = await canvas.boundingBox()
  async function drag(dx, dy) {
    await b.mouse.move(r.x + r.width * 0.49, r.y + r.height * 0.49)
    await b.mouse.down()
    await b.mouse.move(r.x + r.width * 0.49 + dx, r.y + r.height * 0.49 + dy, {
      steps: 6,
    })
    await b.mouse.up()
    await pause(280)
  }
  await click(b, 'Rotate')
  await drag(53, 22)
  console.log('rotation', await b.getByLabel('Rotation °').inputValue())
  assert(+(await b.getByLabel('Rotation °').inputValue()) > 20)
  await click(b, 'Undo edit')
  await click(b, 'Resize')
  await drag(-36, 0)
  assert(+(await b.getByLabel('Width (mm)').inputValue()) < 50)
  await click(b, 'Undo edit')
  await click(b, 'Move')
  await drag(50, 15)
  assert(+(await b.getByLabel('X (mm)').inputValue()) > 92)
  await click(b, 'Robot arm')
  await pause(400)
  await snap(b, 'arm')
  await exportCheck(b, 'Robot-arm')
  await click(b, 'House')
  await click(b, 'Top view')
  await pause(440)
  await b.setViewportSize({ width: 390, height: 844 })
  await click(b, 'Reset view')
  await pause(550)
  await snap(b, 'modelphone')
  await b.setViewportSize({ width: 1390, height: 900 })
  await click(b, 'Telescope')
  await pause(600)
  await snap(b, 'scope')
  await exportCheck(b, 'Observatory')
  if (process.env.REAL_AI) {
    await b.getByLabel('Generator').selectOption('ai')
    await b
      .getByLabel('Design prompt')
      .fill(
        'Build one detailed 3D observatory telescope on a tripod with a long cobalt blue cylindrical tube angled upward at 25 degrees, a gold lens rim, smaller dark eyepiece, tripod legs and a pivot mount. Use custom solids and make each part touch its neighbor.',
      )
    await click(b, 'Generate')
    await b
      .getByText(/Generated with Mistral/)
      .waitFor({ timeout: 43000 })
      .catch(async (e) => {
        console.log(await b.getByRole('status').innerText())
        throw e
      })
    await pause(500)
    await snap(b, 'aimodel')
    await exportCheck(b, 'Observatory')
  }
  assert.equal(errors.length, 0)
} finally {
  await browser.close()
}
