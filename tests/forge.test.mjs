import test from 'node:test'
import assert from 'node:assert/strict'
import { design, starter, part, localObject } from '../src/forge-model.ts'
test('clamps untrusted design geometry and discards unsupported vector primitives', () => {
  const d = design({
    objects: [
      {
        kind: 'custom',
        x: -555,
        w: 9999,
        parts: [{ kind: 'script', coords: [0, 1, 2, 3] }],
        color: 'url(other)',
      },
    ],
    steps: [{ text: 'hello', focus: 777 }],
  })
  assert.equal(d.objects[0].w, 180)
  assert.equal(d.objects[0].x, 90)
  assert.equal(d.objects[0].parts.length, 0)
  assert.match(d.objects[0].color, /^#[a-f0-9]{6}$/i)
  assert.equal(d.steps[0].focus, 0)
  assert.equal(part({ kind: 'gear', count: 100000 }).count, 80)
})
test('gear geometry and local object parameters', () => {
  const d = starter('30-tooth gear and 15-tooth gear')
  assert.deepEqual(
    d.objects.map((o) => o.count),
    [30, 15],
  )
  assert.equal(d.objects[1].x - d.objects[0].x, 45)
  const o = localObject('24-tooth gear with a 6 mm bore')
  assert.equal(o.count, 24)
  assert.equal(o.bore, 6)
})
test('paired tooth syntax and topic-specific fallback', () => {
  assert.deepEqual(
    starter('two gears with 30 and 15 teeth').objects.map((p) => p.count),
    [30, 15],
  )
  assert.equal(starter('abstract icon for photosynthesis').objects.length, 0)
})
import { constrainObject, placeNew } from '../src/forge-model.ts'
test('spoken constraints override stale board metadata and fit a free slot', () => {
  const d = starter('gear ratio')
  const p = placeNew(
    constrainObject(
      d.objects[0],
      'Add a blue gear with 24 teeth, a 6 mm bore and 34 mm diameter',
    ),
    d.objects,
  )
  assert.equal(p.count, 24)
  assert.equal(p.w, 34)
  assert.equal(p.bore, 6)
  assert.equal(p.color, '#397cde')
  assert(
    d.objects.every((q) => Math.hypot(p.x - q.x, p.y - q.y) >= (p.w + q.w) / 2),
  )
})
test('unscaled large additions do not cover the demonstration', () => {
  const d = starter('gear ratio')
  const p = placeNew(
    constrainObject(
      part({ kind: 'gear', w: 120, x: 90, y: 70 }),
      'Add a blue gear with 24 teeth.',
    ),
    d.objects,
  )
  assert.equal(p.w, 42)
  assert.equal(p.count, 24)
  assert(
    d.objects.every((q) => Math.hypot(p.x - q.x, p.y - q.y) >= (p.w + q.w) / 2),
  )
})
