import { test } from 'node:test'
import assert from 'node:assert/strict'
import { centered, validCorners, mapping, workspace } from '../src/virtual.ts'
import { eye } from '../src/depth.ts'
test('virtual presets retain dimensions and invert on phone and desktop', () => {
  for (const aspect of [9 / 16, 16 / 9, 4 / 3])
    for (const tilted of [true, false]) {
      const { corners } = centered(aspect, tilted)
      assert(validCorners(corners))
      const { project, inverse } = mapping(corners)
      for (const [i, p] of corners.entries()) {
        const q = inverse(p)
        assert(Math.hypot(q.x - workspace[i].x, q.y - workspace[i].y) < 1e-7)
      }
      const camera = eye(720 * aspect, 720, project)
      assert(camera.height > 120 && camera.height < 1600)
    }
})
test('reject crossed, collapsed and off-camera corners', () => {
  const [a, b, c, d] = centered(16 / 9).corners
  assert(!validCorners([a, c, b, d]))
  assert(!validCorners([a, b, b, d]))
  assert(!validCorners([{ x: -1, y: 0 }, b, c, d]))
})
