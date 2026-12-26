import test from 'node:test'
import assert from 'node:assert/strict'
import { fit, unit, transform, inside } from '../src/geometry.ts'
test('portrait letterbox and landscape pillarbox', () => {
  assert.deepEqual(fit(320, 720, 1280, 720), {
    left: 0,
    top: 270,
    width: 320,
    height: 180,
  })
  assert.deepEqual(fit(1280, 720, 720, 1280), {
    left: 437.5,
    top: 0,
    width: 405,
    height: 720,
  })
  assert(!inside({ x: -0.1, y: 0.5 }))
})
test('round-trip a perspective-distorted grid', () => {
  const pts = [
    { x: 0.15, y: 0.21 },
    { x: 0.91, y: 0.12 },
    { x: 0.85, y: 0.88 },
    { x: 0.25, y: 0.75 },
  ]
  const f = transform(unit, pts),
    g = transform(pts, unit)
  for (let i = 0; i <= 10; i++)
    for (let j = 0; j <= 10; j++) {
      const p = g(f({ x: i / 10, y: j / 10 }))
      assert(Math.hypot(p.x - i / 10, p.y - j / 10) < 1e-8)
    }
})
test('reject degenerate markers', () =>
  assert.throws(() => transform(Array(4).fill(unit[0]), unit)))
