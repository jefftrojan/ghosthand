import { atHeight, liftEstimate, palm, type Eye } from './depth.ts'
import type { Point } from './geometry'
import type { Part } from './forge-model'

export type Tip = Point & { gap: number; size?: number }
const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)
export function fingertip(
  hand: Point[],
  aspect: number,
  inverse: (p: Point) => Point,
  camera?: Eye,
): Tip {
  const length = (a: Point, b: Point) =>
    Math.hypot((a.x - b.x) * aspect, a.y - b.y)
  const [thumb, index] = [hand[4], hand[8]]
  const p = inverse({ x: (thumb.x + index.x) / 2, y: (thumb.y + index.y) / 2 })
  const pos = { x: p.x * 247 - 33.5, y: p.y * 160 - 10 }
  return {
    ...pos,
    size: camera ? palm(hand, aspect, pos, camera) : undefined,
    gap:
      length(thumb, index) /
      Math.max(0.001, length(hand[0], hand[9]), length(hand[5], hand[17])),
  }
}
const angle = (a: Point, b: Point) => Math.atan2(b.y - a.y, b.x - a.x)
const mid = (a: Point, b: Point) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 })
function hit(p: Point, objects: Part[]) {
  let best = Infinity,
    id = -1
  objects.forEach((o, i) => {
    const a = (o.rotate * Math.PI) / 180,
      dx = p.x - o.x,
      dy = p.y - o.y
    const x = dx * Math.cos(a) + dy * Math.sin(a),
      y = dy * Math.cos(a) - dx * Math.sin(a)
    const score = Math.hypot(dx, dy)
    if (
      Math.abs(x) <= o.w / 2 + 10 &&
      Math.abs(y) <= o.h / 2 + 10 &&
      score <= best
    ) {
      best = score
      id = i
    }
  })
  return id
}
type Grip = {
  finger: number
  id: number
  object: Part
  start: Finger
  second?: Point
}
type Finger = Point & {
  size?: number
  key: number
  closed: boolean
  frames: number
}
export function gestures() {
  let key = 0
  let fingers: Finger[] = [],
    grip: Grip | undefined
  function reset() {
    fingers = []
    grip = undefined
  }
  function step(input: Tip[], objects: Part[], camera?: Eye) {
    const tips = input.filter(
      (p) => p.x >= -34 && p.x <= 214 && p.y >= -10 && p.y <= 150,
    )
    // Match by position so detector ordering changes cannot flip the rotation.
    const old = fingers.slice()
    if (
      tips.length === 1 &&
      old.length === 2 &&
      dist(old[1], tips[0]) < dist(old[0], tips[0])
    )
      old.reverse()
    fingers = []
    for (const prev of old) {
      if (!tips.length) break
      const k =
        tips.length === 2 && dist(prev, tips[1]) < dist(prev, tips[0]) ? 1 : 0
      const tip = tips[k]
      if (dist(prev, tip) > 52) continue
      tips.splice(k, 1)
      const alpha = Math.min(0.87, 0.22 + dist(prev, tip) * 0.045)
      const frames = tip.gap < (prev.closed ? 0.46 : 0.29) ? prev.frames + 1 : 0
      fingers.push({
        key: prev.key,
        size:
          tip.size && prev.size ? prev.size * 0.55 + tip.size * 0.45 : tip.size,
        x: prev.x + (tip.x - prev.x) * alpha,
        y: prev.y + (tip.y - prev.y) * alpha,
        frames,
        closed: frames >= 2,
      })
    }
    for (const t of tips)
      fingers.push({
        key: ++key,
        ...t,
        closed: false,
        frames: t.gap < 0.29 ? 1 : 0,
      })
    const closed = fingers.filter((f) => f.closed)
    if (grip && closed[1]?.key === grip.finger) closed.reverse()
    const [a, b] = closed
    let delta: Partial<Part> | undefined
    if (!a) grip = undefined
    else if (!grip) {
      for (const f of closed) {
        const id = hit(f, objects)
        if (id >= 0) {
          grip = { id, finger: f.key, object: objects[id], start: f }
          break
        }
      }
    } else {
      const o = objects[grip.id]
      if (!o) grip = undefined
      else if (!!b !== !!grip.second || grip.finger !== a.key) {
        // Rebase on hand count changes so adding or releasing a hand never jumps.
        grip = {
          finger: a.key,
          id: grip.id,
          object: o,
          start: a,
          second: b && dist(a, b) > 20 ? b : undefined,
        }
      } else {
        const { start, second, object: base } = grip
        let origin: Point = start,
          now = a as Point
        if (b && second) {
          origin = mid(start, second)
          now = mid(a, b)
          const limit = Math.max(base.w, base.h, base.depth)
          const scale = Math.min(
            120 / limit,
            Math.max(10 / limit, dist(a, b) / dist(start, second)),
          )
          const diff = angle(a, b) - angle(start, second)
          const turn =
            (Math.atan2(Math.sin(diff), Math.cos(diff)) * 180) / Math.PI
          delta = {
            rotate: (base.rotate + turn) % 360,
            w: base.w * scale,
            h: base.h * scale,
            depth: base.depth * scale,
            bore: base.bore * scale,
          }
        }
        if (
          camera &&
          camera.height > 120 &&
          Number.isFinite(camera.x + camera.y)
        ) {
          const z = base.lift || 0
          let lift = z
          if (!second && start.size && a.size) {
            const target = liftEstimate(start.size, a.size, z, camera)
            const last = o.lift || 0
            lift =
              Math.abs(target - last) < 0.8
                ? target
                : last + Math.min(16, Math.max(-16, (target - last) * 0.55))
          }
          origin = atHeight(origin, z, camera)
          now = atHeight(now, lift, camera)
          delta = { ...delta, lift }
        }
        delta = {
          ...delta,
          x: base.x + now.x - origin.x,
          y: base.y + now.y - origin.y,
        }
      }
    }
    return { fingers, id: grip?.id ?? -1, delta, dual: !!grip?.second }
  }
  return { step, reset }
}
