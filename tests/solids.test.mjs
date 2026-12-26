import test from 'node:test'
import assert from 'node:assert/strict'
import { assemble, telescope } from '../assembly.mjs'
import { design } from '../src/forge-model.ts'
test('assembly keeps one local coordinate system and orients a tilted cylindrical rod', () => {
  const d = assemble(
    {
      name: 'Support',
      pieces: [
        ['box', '#eeeeee', 0, 0, 2, 40, 30, 4],
        ['cylinder', '#aa3388', 0, 0, 4, 0, 30, 44, 3],
      ],
    },
    'support',
  )
  assert(d.spatial)
  assert.equal(d.objects.length, 1)
  const rod = d.objects[0].solids[1]
  assert.equal(rod[6], 50)
  assert.equal(rod[10], 90)
  assert(Math.abs(rod[9] - 36.869897) < 0.001)
})
test('limits and validation survive a room round trip', () => {
  const d = telescope({ angle: 20, body: '#0055ff' })
  assert.deepEqual(design(JSON.parse(JSON.stringify(d))), d)
  const p = d.objects[0]
  assert(p.solids.some((s) => s[7] === '#0055ff'))
  p.solids.push(['script', 'anything'])
  p.lift = 998
  assert.equal(design(d).objects[0].solids.length, 25)
  assert.equal(design(d).objects[0].lift, 80)
  assert.throws(() => assemble({ pieces: [['script', 'unsafe']] }))
})
