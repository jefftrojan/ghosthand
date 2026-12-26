import test from 'node:test'
import assert from 'node:assert/strict'
import { anchor } from '../src/anchor.ts'
import { centered } from '../src/virtual.ts'
import { unit, transform } from '../src/geometry.ts'
const w = 512,
  h = 288
const first = centered(w / h).corners
let seed = 789
const rand = () =>
  ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) >>> 8) / 16777216
const pixels = Uint8ClampedArray.from({ length: w * h }, () => rand() * 255)
function feed(q) {
  const inverse = transform(q, unit)
  const data = new Uint8ClampedArray(w * h * 4)
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const p = inverse({ x: x / w, y: y / h })
      const a = Math.round(p.x * w),
        b = Math.round(p.y * h)
      let v = 0
      for (let k = -1; k <= 1; k++)
        for (let j = -1; j <= 1; j++) v += pixels[(b + k) * w + a + j] || 0
      data.fill(v / 9, (y * w + x) * 4, (y * w + x) * 4 + 3)
    }
  return data
}
test('natural feature pin follows perspective, hides on loss and reacquires', () => {
  const track = anchor(w, h, first),
    blank = new Uint8ClampedArray(w * h * 4)
  assert.equal(track(blank).status, 'weak')
  assert.equal(track(feed(unit)).status, 'locked')
  for (let i = 1; i <= 8; i++) {
    const q = unit.map(({ x, y }) => ({
      x: x + i * (0.013 + 0.006 * y),
      y: y + i * (0.007 * x - 0.005 * y),
    }))
    const fit = track(feed(q))
    assert.equal(fit.status, 'locked')
    const predict = transform(unit, q)
    fit.corners.forEach((p, j) => {
      const a = predict(first[j])
      assert(Math.hypot(p.x - a.x, p.y - a.y) < 0.01)
    })
  }
  assert.equal(track(blank).status, 'lost')
  for (let i = 0; i < 3; i++) track(blank)
  let result
  for (let i = 0; i < 4; i++) result = track(feed(unit))
  assert.equal(result.status, 'locked')
})
