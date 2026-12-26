import { test } from 'node:test'
import assert from 'node:assert/strict'
import { gestures, fingertip } from '../src/gestures.ts'
const objects = [{ x: 80, y: 70, w: 22, h: 18, depth: 24, bore: 2, rotate: 0 }]
const tip = (x, y = 70, gap = 0.1) => ({ x, y, gap })
test('pinch is relative to palm size and maps to mat millimeters', () => {
  const h = Array.from({ length: 21 }, () => ({ x: 0.5, y: 0.5 }))
  h[0].y = 0.7
  h[4].x = 0.49
  h[8].x = 0.51
  const t = fingertip(h, 2, (x) => x)
  assert.equal(t.x, 90)
  assert.equal(t.y, 70)
  assert(Math.abs(t.gap - 0.2) < 0.001)
})
test('debounce, drag with open hand present, release and reset', () => {
  const g = gestures(),
    step = (...ts) => g.step(ts, objects)
  assert.equal(step(tip(81)).id, -1)
  assert.equal(step(tip(81)).id, 0)
  assert(step(tip(97, 70, 0.34)).delta.x > 90)
  assert.equal(step(tip(97, 70, 0.6)).id, -1)
  g.reset()
  const f = tip(10, 70, 0.7)
  step(f, tip(78))
  step(f, tip(78))
  assert(step(f, tip(90)).delta.x > 85)
  assert.equal(step().id, -1)
  assert.equal(step(tip(10)).id, -1)
  assert.equal(step(tip(10)).id, -1)
})
test('two hands turn and resize without jumps on hand order or release', () => {
  const g = gestures(),
    step = (...ts) => g.step(ts, objects)
  for (let i = 0; i < 4; i++) step(tip(80), tip(120))
  let r
  for (let i = 0; i < 12; i++) r = step(tip(135, 95), tip(75, 45))
  assert(r.dual)
  assert(Math.abs(r.delta.rotate - 39.81) < 1)
  assert(Math.abs(r.delta.w - 43) < 0.5)
  assert.equal(step(tip(135, 95)).delta, undefined)
  assert.equal(step().id, -1)
})
import { eye, atHeight, liftEstimate } from '../src/depth.ts'
test('lifting uses relative scale, keeps the pinch on its camera ray and stops at 80 mm', () => {
  const e = eye(1000, 600, (p) => ({
    x: 0.5 + ((p.x - 0.5) * 247 * 2) / 1000,
    y: 0.5 + ((p.y - 0.5) * 160 * 2) / 600,
  }))
  assert(Math.abs(e.height - 460) < 0.001)
  assert.equal(liftEstimate(0.2, 0.203, 0, e), 0)
  assert.equal(liftEstimate(0.2, 0.3, 0, e), 80)
  const g = gestures()
  const o = { ...objects[0], lift: 0 }
  function frame(size, x) {
    const r = g.step([{ ...tip(x), size }], [{ ...o }], e)
    Object.assign(o, r.delta)
  }
  frame(0.2, 80)
  frame(0.2, 80)
  for (let i = 0; i < 18; i++) frame(0.23, 70)
  assert(o.lift > 44 && o.lift < 52)
  assert(Math.abs(o.x - atHeight({ x: 70, y: 70 }, o.lift, e).x) < 0.2)
  for (let i = 0; i < 20; i++) frame(0.2, 80)
  assert.equal(o.lift, 0)
})
import { regions, opacity } from '../src/occlusion.ts'
test('hand regions are bounded and neutral shadows do not hide the model', () => {
  assert.equal(opacity(158, 150, 154, 200, 192, 196), 0)
  assert.equal(opacity(154, 98, 77, 236, 235, 228), 1)
  assert.deepEqual(
    regions([
      [
        { x: 0, y: 1 },
        { x: 1, y: 0 },
      ],
    ]),
    [
      { x: 0, y: 0 },
      { x: 1, y: 1 },
    ],
  )
})
