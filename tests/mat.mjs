import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const browser = await chromium.launch({
  channel: 'chrome',
  args: [
    '--use-fake-ui-for-media-stream',
    '--enable-unsafe-swiftshader',
    '--use-fake-device-for-media-stream',
    '--mute-audio',
  ],
})
const url = process.env.URL || 'http://localhost:8080'
const pause = (ms) => new Promise((r) => setTimeout(r, ms))
const click = (p, name) => p.getByRole('button', { name, exact: true }).click()
try {
  const a = await browser.newPage({
      viewport: { width: 390, height: 844 },
      ignoreHTTPSErrors: true,
    }),
    b = await browser.newPage({ ignoreHTTPSErrors: true })
  for (const c of [a, b]) {
    c.setDefaultTimeout(12000)
    c.on('pageerror', console.error)
    c.on('console', (m) => {
      if (m.type() === 'error') console.log(m.text())
    })
    await c.goto(c === a && process.env.PHONE ? process.env.PHONE : url)
  }
  await a.evaluate(async () => {
    const get = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices)
    const img = new Image()
    img.src = '/ghostmat.svg'
    await img.decode()
    const c = document.createElement('canvas')
    c.width = 1280
    c.height = 720
    const ctx = c.getContext('2d')
    window.moveMat = (dx, mask = false) => {
      ctx.fillStyle = '#777'
      ctx.fillRect(0, 0, 1280, 720)
      ctx.drawImage(img, 160 + dx, 20, 960, 680)
      if (mask) ctx.fillRect(160 + dx, 20, 160, 160)
    }
    window.tiltMat = () => {
      const src = document.createElement('canvas')
      src.width = 1188
      src.height = 840
      src.getContext('2d').drawImage(img, 0, 0, 1188, 840)
      ctx.fillStyle = '#777'
      ctx.fillRect(0, 0, 1280, 720)
      const f = 1280 * 0.92,
        angle = (32 * Math.PI) / 180
      function row(v) {
        const y = (v - 420) / 4
        return 360 + (f * y * Math.cos(angle)) / (365 - y * Math.sin(angle))
      }
      for (let i = 0; i < 840; i++) {
        const w = (f * 297) / (365 - ((i - 420) / 4) * Math.sin(angle))
        ctx.drawImage(
          src,
          0,
          i,
          1188,
          1,
          640 - w / 2,
          row(i),
          w,
          row(i + 1) - row(i) + 1,
        )
      }
    }
    window.photoHand = async (src) => {
      const img = new Image()
      img.src = src
      await img.decode()
      ctx.save()
      ctx.globalCompositeOperation = 'multiply'
      ctx.drawImage(img, 360, 0, 360, 382, 508, 267, 414, 439)
      ctx.restore()
    }
    window.cover = () => {
      ctx.fillStyle = '#995533'
      ctx.fillRect(582, 305, 116, 125)
    }
    window.blank = () => {
      ctx.fillStyle = '#ab9178'
      ctx.fillRect(0, 0, 1280, 720)
    }
    window.wall = (dx = 0) => {
      let seed = 107
      const rand = () =>
        ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) >>> 8) /
        16777216
      ctx.save()
      ctx.translate(dx, 0)
      ctx.fillStyle = '#e5dec8'
      ctx.fillRect(-250, 0, 1800, 720)
      for (let i = 0; i < 2000; i++) {
        ctx.fillStyle = ['#878675', '#b49780', '#fffaf1', '#4e554f', '#caba9f'][
          i % 5
        ]
        ctx.beginPath()
        ctx.ellipse(
          rand() * 1800 - 250,
          rand() * 720,
          rand() * 19 + 3,
          rand() * 8 + 2,
          rand() * 3,
          0,
          2 * Math.PI,
        )
        ctx.fill()
      }
      ctx.restore()
    }
    window.moveMat(0)
    navigator.mediaDevices.getUserMedia = async () => {
      const s = await get({ audio: true })
      s.addTrack(c.captureStream(20).getVideoTracks()[0])
      return s
    }
    window.refresh = setInterval(() => ctx.fillRect(0, 0, 1, 1), 50)
  })
  await click(a, 'Start a session')
  await click(a, 'Enable camera & mic')
  const code = await a.locator('.code').innerText()
  await b.goto(url + '/join#' + code.replace(' ', ''))
  await click(b, 'Join session')
  await b.locator('.status').filter({ hasText: 'Live' }).waitFor()
  if (process.env.VIRTUAL) {
    await a.evaluate(() => {
      window.moveMat = () => window.blank()
      window.moveMat()
    })
    await click(b, 'Virtual mat')
    for (const p of [a, b])
      await p.getByText('Virtual · 180 × 140 mm').waitFor()
    await click(b, 'Adjust mat')
    await click(b, 'Angled')
    await pause(400)
    if (process.env.SHOTS)
      await b.screenshot({ path: '../../work/virtual-adjust.png' })
    await click(b, 'Overhead')
    await pause(300)
    const view = await b.locator('canvas').boundingBox()
    const w = Math.min(view.width, (view.height * 16) / 9)
    const x = view.x + view.width / 2 - (((w * 9) / 16) * 0.69 * 90) / 140
    const y = view.y + view.height / 2 - ((w * 9) / 16) * 0.345
    await b.mouse.move(x, y)
    await b.mouse.down()
    await b.mouse.move(x + 28, y + 16, { steps: 5 })
    await b.mouse.up()
    await pause(500)
    for (const page of [a, b])
      assert(
        (await page.evaluate(
          () =>
            JSON.parse(
              sessionStorage.getItem(
                Object.keys(sessionStorage).find((k) =>
                  k.startsWith('ghosthand-plane-'),
                ),
              ),
            ).corners[0].x,
        )) > 0.265,
      )
    await click(b, 'Angled')
    await click(b, 'Done')
    await click(b, 'Forge')
    await click(b, '3D')
    await click(b, 'Rocket')
    await b.locator('.modelCanvas canvas').waitFor()
    await click(b, 'Close Forge')
    await pause(1400)
    if (process.env.SHOTS)
      await b.screenshot({ path: '../../work/virtual-room.png' })
    await click(b, 'Hide grid')
    await pause(600)
    for (const page of [a, b])
      assert.equal(
        await page.evaluate(
          () =>
            JSON.parse(
              sessionStorage.getItem(
                Object.keys(sessionStorage).find((k) =>
                  k.startsWith('ghosthand-plane-'),
                ),
              ),
            ).grid,
        ),
        false,
      )
    if (process.env.PIN) {
      const both = async (text) => {
        for (const page of [a, b])
          await page.getByText(text, { exact: true }).waitFor()
      }
      await click(b, 'Pin to surface')
      await both('Too little detail · unpin and reposition')
      await click(b, 'Unpin')
      await a.evaluate(() => window.wall())
      await pause(800)
      await click(b, 'Pin to surface')
      await both('Surface pinned')
      await click(b, 'Show grid')
      const center = (page) =>
        page.locator('canvas').evaluate((c) => {
          const ctx = c.getContext('2d'),
            rgb = ctx.getImageData(0, 0, c.width, c.height).data
          const video = document.querySelector('video')
          const width = Math.min(
            c.width,
            (c.height * video.videoWidth) / video.videoHeight,
          )
          let left = c.width,
            right = 0
          // Lime corner brackets lie on the plane. The rocket body has parallax.
          for (let i = 3; i < rgb.length; i += 4)
            if (
              rgb[i] > 75 &&
              rgb[i - 2] > 202 &&
              rgb[i - 1] < 150 &&
              rgb[i - 3] > 110
            ) {
              const x = Math.floor(i / 4) % c.width
              left = Math.min(x, left)
              right = Math.max(x, right)
            }
          return right
            ? (((left + right) / 2 - c.width / 2) * 1280) / width
            : null
        })
      await pause(600)
      const start = await Promise.all([center(a), center(b)])
      for (let i = 1; i <= 8; i++) {
        await a.evaluate((dx) => window.wall(dx), i * 14)
        await pause(125)
      }
      await pause(650)
      await both('Surface pinned')
      const after = await Promise.all([center(a), center(b)])
      console.log('112 px background pan', start, after)
      for (let i = 0; i < 2; i++)
        assert(Math.abs(after[i] - start[i] - 112) < 5)
      if (process.env.SHOTS)
        await b.screenshot({ path: '../../work/pinned.png' })
      await a.evaluate(() => window.blank())
      await both('Lost · return to original view')
      await pause(200)
      for (const page of [a, b]) assert.equal(await center(page), null)
      await a.evaluate(() => window.wall())
      await both('Surface pinned')
      await pause(500)
      assert(Math.abs((await center(b)) - start[1]) < 10)
      console.log('Weak texture, loss and recovery passed')
      await click(b, 'Hide grid')
      await both('Surface pinned')
    }
    await b.evaluate(() => {
      const post = Worker.prototype.postMessage
      Worker.prototype.postMessage = function (data, transfer) {
        if (!data.frame || data.corners || !window.handSize)
          return post.call(this, data, transfer)
        const points = Array.from({ length: 21 }, () => ({ x: 0.5, y: 0.5 }))
        points[0].y += window.handSize
        setTimeout(
          () =>
            this.dispatchEvent(
              new MessageEvent('message', { data: { hands: [points] } }),
            ),
          5,
        )
      }
    })
    await click(b, 'Hand control')
    await b.getByText('Show hands above mat').waitFor({ timeout: 24000 })
    await b.evaluate(() => (window.handSize = 0.12))
    await b.getByText(/Grabbed/).waitFor()
    await b.evaluate(() => (window.handSize = 0.146))
    await b.getByText(/Grabbed · [3-8]\d mm up/).waitFor()
    console.log(
      'Virtual grip',
      await b.locator('.placePanel small').innerText(),
    )
    await b.evaluate(() => (window.handSize = 0))
    await b.getByText('Show hands above mat').waitFor()
    await pause(400)
    await click(b, 'Stop hands')
    if (process.env.PIN) {
      for (const p of [a, b])
        await p.getByText('Surface pinned', { exact: true }).waitFor()
      await click(b, 'Unpin')
    }
    await click(b, 'Place 3D')
    await b.getByLabel('Live height').fill('34')
    await b.mouse.click(view.x + view.width * 0.55, view.y + view.height / 2)
    await pause(600)
    await b.reload()
    await click(b, 'Reconnect')
    await b.locator('.status').filter({ hasText: 'Live' }).waitFor()
    await click(b, 'Show grid')
    await click(b, 'Place 3D')
    assert.equal(await b.getByLabel('Live height').inputValue(), '34')
    await click(b, 'Virtual mat')
    await a.getByText('Your camera', { exact: true }).waitFor()
    console.log(
      'Virtual mat on blank feed, corner drag, grid sync, hand tracker, 3D placement, height and reconnect passed',
    )
  } else {
    await click(b, 'GhostMat')
    for (const p of [a, b])
      await p.getByText('Mat locked', { exact: true }).waitFor()
    console.log('Mat detected independently on both ends')
    await click(b, 'Step')
    const box = await b.locator('canvas').boundingBox()
    await b.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
    await pause(1800)
    async function center() {
      return a.locator('canvas').evaluate((c) => {
        const x = c.getContext('2d').getImageData(0, 0, c.width, c.height).data
        let sum = 0,
          n = 0
        for (let i = 3; i < x.length; i += 4)
          if (x[i] > 130) {
            sum += Math.floor(i / 4) % c.width
            n++
          }
        return n ? sum / n / c.width : null
      })
    }
    const origin = await center()
    assert(Math.abs(origin - 0.5) < 0.01)
    await a.evaluate(() => window.moveMat(110))
    await pause(750)
    const moved = await center()
    console.log({ origin, moved, expected: 0.5 + 110 / 1280 })
    assert(Math.abs(moved - 0.5 - 110 / 1280) < 0.01)
    await a.evaluate(() => window.moveMat(110, true))
    await a.getByText('Show all four markers', { exact: true }).waitFor()
    await pause(100)
    assert.equal(await center(), null)
    await a.evaluate(() => window.moveMat(0))
    await a.getByText('Mat locked', { exact: true }).waitFor()
    await pause(150)
    assert(Math.abs((await center()) - 0.5) < 0.01)
    console.log('Movement, tracking loss, reacquisition passed')
    await click(b, 'Clear')
    if (process.env.FORGE) {
      await pause(200)
      await click(b, 'Forge')
      await click(b, 'Show in room')
      await click(b, 'Close Forge')
      await pause(650)
      const left = await center()
      assert(left > 0.3 && left < 0.7)
      await a.evaluate(() => window.moveMat(95))
      await pause(800)
      const right = await center()
      console.log(
        'Projected gear movement in source pixels',
        Math.round((right - left) * 1280),
      )
      assert(Math.abs((right - left) * 1280 - 95) < 6)
      await a.evaluate(() => window.moveMat(95, true))
      await pause(700)
      assert.equal(await center(), null)
      await a.evaluate(() => window.moveMat(0))
      await a.getByText('Mat locked', { exact: true }).waitFor()
      await click(b, 'Forge')
      await click(b, 'On both screens')
      await click(b, 'Close Forge')
    }
    if (process.env.THREE) {
      await click(b, 'Forge')
      await click(b, '3D')
      await click(b, 'Telescope')
      await b.locator('.modelCanvas canvas').waitFor()
      await pause(700)
      await click(b, 'Close Forge')
      await pause(950)
      // The telescope's lowest visible tripod foot touches the mat. The barrel
      // has parallax, so the whole silhouette's centroid should move farther.
      async function foot() {
        return a.locator('canvas').evaluate((c) => {
          const data = c
            .getContext('2d')
            .getImageData(0, 0, c.width, c.height).data
          let sum = 0,
            n = 0,
            last = -1
          for (let y = c.height - 1; y >= 0; y--) {
            if (last >= 0 && y < last - 3) break
            for (let x = 0; x < c.width; x++)
              if (data[(y * c.width + x) * 4 + 3] > 128) {
                if (last === -1) last = y
                sum += x
                n++
              }
          }
          return sum / n / c.width
        })
      }
      const base = await foot()
      const before = await center()
      console.log('3D initial center', before)
      assert(before > 0.38 && before < 0.62)
      if (process.env.SHOTS)
        await a.screenshot({ path: '../../work/physical.png' })
      await a.evaluate(() => window.moveMat(95))
      await pause(1200)
      const moved = await center()
      console.log('3D displacement', (moved - before) * 1280)
      const shift = ((await foot()) - base) * 1280
      console.log('Ground contact movement', shift)
      assert(Math.abs(shift - 95) < 6)
      assert((moved - before) * 1280 > shift)
      await a.evaluate(() => window.tiltMat())
      await pause(1100)
      for (const page of [a, b])
        await page.getByText('Mat locked', { exact: true }).waitFor()
      assert(Math.abs((await foot()) - base) < 0.02)
      console.log('32-degree perspective lock passed')
      if (process.env.SHOTS)
        await b.screenshot({ path: '../../work/angled.png' })
      await a.evaluate(() => window.moveMat(0))
      await pause(900)
      // Feed a real photograph through the detector, then deterministic landmark
      // sequences through the same worker boundary to exercise room replication.
      await b.evaluate(
        async (photo) => {
          if (photo) {
            const img = new Image()
            img.src = photo
            await img.decode()
            const c = document.createElement('canvas')
            c.width = img.width
            c.height = img.height
            const ctx = c.getContext('2d')
            ctx.drawImage(img, 0, 0)
            window.photo = ctx.getImageData(0, 0, c.width, c.height)
          }
          const post = Worker.prototype.postMessage
          Worker.prototype.postMessage = function (data, transfer) {
            if (data.frame && window.usePhoto) {
              if (!this.observed) {
                this.observed = true
                this.addEventListener('message', (e) => {
                  if (e.data.hands) window.found = e.data.hands.length
                })
              }
              return post.call(this, { ...data, frame: window.photo })
            }
            if (data.frame && window.tips) {
              const hands = window.tips.map(([x, y, s = 0.12]) => {
                const points = Array.from({ length: 21 }, () => ({ x, y }))
                points[0] = { x, y: y + s }
                return points
              })
              setTimeout(
                () =>
                  this.dispatchEvent(
                    new MessageEvent('message', { data: { hands } }),
                  ),
                5,
              )
              return
            }
            return post.call(this, data, transfer)
          }
        },
        process.env.HAND_IMAGE
          ? 'data:image/jpeg;base64,' +
              (await import('node:fs'))
                .readFileSync(process.env.HAND_IMAGE)
                .toString('base64')
          : null,
      )
      await click(b, 'Hand control')
      await b
        .getByText('Show hands above mat', { exact: true })
        .waitFor({ timeout: 24000 })
      console.log('Hand detector processed live frames')
      if (process.env.HAND_IMAGE) {
        await b.evaluate(() => (window.usePhoto = true))
        await b.waitForFunction(() => window.found === 2)
        console.log('Both hands detected in photograph')
        await b.evaluate(() => (window.usePhoto = false))
        await pause(500)
      }
      const tips = async (...pts) => {
        await b.evaluate((p) => (window.tips = p), pts)
        await pause(550)
      }
      await tips([0.5, 0.5])
      await b.getByText(/Grabbed/).waitFor()
      // Sample an 8x8 patch inside the finger on the 390 px phone viewport.
      const visibleCenter = async (page) =>
        page.locator('canvas').evaluate((c) => {
          const a = c
            .getContext('2d')
            .getImageData(0, 0, c.width, c.height).data
          let sum = 0
          for (let y = Math.floor(c.height / 2) - 4; y < c.height / 2 + 4; y++)
            for (let x = Math.floor(c.width / 2) - 4; x < c.width / 2 + 4; x++)
              sum += a[4 * (y * c.width + x) + 3]
          return sum
        })
      const uncovered = await Promise.all([visibleCenter(a), visibleCenter(b)])
      if (process.env.HAND_IMAGE) {
        await b.evaluate(() => (window.tips = null))
        await pause(500)
        await a.evaluate(
          (src) => window.photoHand(src),
          'data:image/jpeg;base64,' +
            (await import('node:fs'))
              .readFileSync(process.env.HAND_IMAGE)
              .toString('base64'),
        )
        await pause(1500)
        const finger = await visibleCenter(a)
        console.log(
          'Finger over model on student camera',
          finger,
          await b.locator('.placePanel small').innerText(),
        )
        if (process.env.SHOTS)
          await b.screenshot({ path: '../../work/finger.png' })
        assert(finger < uncovered[0] * 0.35)
        await a.evaluate(() => window.moveMat(0))
        await pause(850)
        await tips([0.5, 0.5])
      }
      await a.evaluate(() => window.cover())
      await pause(850)
      const covered = await Promise.all([visibleCenter(a), visibleCenter(b)])
      console.log(
        'Overlay alpha before and after covering center',
        uncovered,
        covered,
      )
      for (let i = 0; i < 2; i++)
        assert(uncovered[i] > 500 && covered[i] < uncovered[i] * 0.15)
      await a.evaluate(() => window.moveMat(0))
      await tips([0.5, 0.5, 0.145])
      console.log('Height', await b.locator('.placePanel small').innerText())
      await b.getByText(/Grabbed · [3-8]\d mm up/).waitFor()
      await tips()
      await pause(400)
      await click(b, 'Place 3D')
      assert.equal(+(await b.getByLabel('Live height').inputValue()), 0)
      await click(b, 'Hand control')
      await b.getByText('Show hands above mat', { exact: true }).waitFor()
      await tips([0.5, 0.5])
      await tips([0.45, 0.5])
      const grabbed = await center()
      console.log('Student sees hand move', grabbed)
      assert(grabbed < before - 0.025)
      await tips([0.45, 0.5], [0.61, 0.5])
      await b.getByText('Twist or spread').waitFor()
      await tips([0.43, 0.47], [0.63, 0.56])
      await tips()
      await click(b, 'Stop hands')
      await click(b, 'Place 3D')
      const rotation = +(await b.getByLabel('Live rotation').inputValue())
      console.log('Turn after two pinches', rotation)
      assert(Math.abs(rotation) > 5)
      await click(b, 'Done placing')
      await click(b, 'Forge')
      await click(b, 'Telescope')
      await click(b, 'Close Forge')
      await pause(600)
      await click(b, 'Place 3D')
      await b.mouse.click(box.x + box.width * 0.61, box.y + box.height / 2)
      await pause(700)
      const placed = await center()
      console.log('3D manual placement', placed)
      assert(placed - before > 0.055)
      await b.getByLabel('Live rotation').fill('83')
      await b.getByLabel('Live size').fill('32')
      await pause(600)
      await click(b, 'Done placing')
      await b.reload()
      await click(b, 'Reconnect')
      await b.locator('.status').filter({ hasText: 'Live' }).waitFor()
      await click(b, 'Forge')
      await b.locator('.modelCanvas canvas').waitFor()
      assert.equal(await b.getByLabel('Rotation °').inputValue(), '83')
      assert.equal(
        Math.max(
          ...(await Promise.all(
            ['Width (mm)', 'Length (mm)', 'Z size (mm)'].map(async (l) =>
              Number(await b.getByLabel(l, { exact: true }).inputValue()),
            ),
          )),
        ),
        32,
      )
      await click(b, 'Close Forge')
      await a.evaluate(() => window.moveMat(0, true))
      await pause(800)
      assert.equal(await center(), null)
      await click(a, 'End')
      await click(a, 'End session')
      console.log(
        '3D tracking, manual placement, rotation, size, reconnection, hiding passed',
      )
      process.exitCode = 0
    } else {
      await click(b, 'Measure')
      for (const page of [a, b])
        await page.evaluate(() => {
          const orig = CanvasRenderingContext2D.prototype.fillText
          CanvasRenderingContext2D.prototype.fillText = function (
            text,
            ...args
          ) {
            if (text.startsWith('≈')) window.ruler = text
            return orig.call(this, text, ...args)
          }
        })
      const scale = Math.min(box.width / 1280, box.height / 720)
      const cx = box.x + box.width / 2,
        cy = box.y + box.height / 2
      await b.mouse.move(cx, cy)
      await b.mouse.down()
      await b.mouse.move(cx + (scale * 960 * 50) / 297, cy, { steps: 8 })
      await b.mouse.up()
      await pause(600)
      for (const page of [a, b]) {
        const text = await page.evaluate(() => window.ruler)
        console.log('50 mm check', text)
        assert(Math.abs(parseFloat(text.slice(2)) - 50) <= 1)
      }
      await click(b, 'Mat studio')
      await click(b, 'Room planner')
      await click(b, 'Chair')
      await click(b, 'Rotate')
      await click(b, 'Duplicate')
      await click(b, 'Remove object')
      await click(b, 'Share as frozen board')
      for (const page of [a, b])
        await page.getByText('Frozen frame', { exact: true }).waitFor()
      await pause(500)
      assert(
        await a
          .locator('canvas')
          .evaluate(
            (c) =>
              c.getContext('2d').getImageData(c.width / 2, c.height / 2, 1, 1)
                .data[3] === 255,
          ),
      )
      console.log('Studio edit and share passed')
      await click(a, 'End')
      await click(a, 'End session')
    }
  }
} finally {
  await browser.close()
}
