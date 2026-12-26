import { coefficients, unit, type Point } from './geometry.ts'

// Same approximate pinhole camera for rendering and unprojecting a pinch.
export function cameraAxes(w: number, h: number, project: (p: Point) => Point) {
  const corners = [
    { x: -123.5, y: 80 },
    { x: 123.5, y: 80 },
    { x: 123.5, y: -80 },
    { x: -123.5, y: -80 },
  ]
  const [a, b, u, c, d, v, g, j] = coefficients(
    corners,
    unit.map((p) => {
      const q = project(p)
      return { x: (q.x - 0.5) * w, y: (0.5 - q.y) * h }
    }),
  )
  const f = Math.max(w, h) * 0.92
  const X = (d * g) / f - (c * j) / f,
    Y = (a * j) / f - (b * g) / f,
    Z = (b * c - a * d) / (f * f)
  const length = Math.sqrt(
    Math.hypot(a / f, c / f, g) * Math.hypot(b / f, d / f, j),
  )
  const k = length / Math.hypot(X, Y, Z)
  const z = { x: X * k, y: Y * k, z: Z * k }
  return { a, b, u, c, d, v, g, j, z, f }
}
export function eye(w: number, h: number, project: (p: Point) => Point) {
  const { a, b, u, c, d, v, g, j, z, f } = cameraAxes(w, h, project)
  const det = a * d - b * c
  const x = (b * v - d * u) / det,
    y = (c * u - a * v) / det
  const dx = ((b * z.y - d * z.x) * f) / det,
    dy = ((c * z.x - a * z.y) * f) / det
  const height = -(1 + g * x + j * y) / (z.z + g * dx + j * dy)
  return { x: 90 + x + height * dx, y: 70 - y - height * dy, height, g, j }
}
export type Eye = ReturnType<typeof eye>
export function atHeight(p: Point, z: number, e: Eye) {
  const t = z / e.height
  return { x: p.x + (e.x - p.x) * t, y: p.y + (e.y - p.y) * t }
}
// Palm bones are less affected by finger flexion than fingertip spans.
// Normalize apparent size for travel along the tilted mat.
export function palm(
  hand: (Point & { z?: number })[],
  aspect: number,
  p: Point,
  e: Eye,
) {
  const lengths = [
    [0, 5],
    [0, 9],
    [0, 13],
    [0, 17],
    [5, 17],
  ]
    .map(([i, j]) => {
      const a = hand[i],
        b = hand[j]
      return Math.hypot(
        (a.x - b.x) * aspect,
        a.y - b.y,
        ((a.z || 0) - (b.z || 0)) * aspect,
      )
    })
    .sort((a, b) => a - b)
  return lengths[2] * (1 + e.g * (p.x - 90) + e.j * (70 - p.y))
}
export function liftEstimate(
  initial: number,
  size: number,
  base: number,
  e: Eye,
) {
  const change = (1 - initial / size) * (e.height - base)
  if (
    !Number.isFinite(change) ||
    initial < 0.025 ||
    size < 0.025 ||
    e.height < 120 ||
    e.height > 1600
  )
    return base
  const noise = Math.min(12, e.height * 0.024)
  return Math.max(
    0,
    Math.min(
      80,
      base + Math.sign(change) * Math.max(0, Math.abs(change) - noise),
    ),
  )
}
