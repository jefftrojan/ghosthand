// @ts-expect-error jsfeat ships without TypeScript declarations
import cv from 'jsfeat'
import { unit, transform, type Point } from './geometry.ts'

type Match = { a: Point; b: Point }
type Matrix = ArrayLike<number>
const project = (m: Matrix, p: Point) => {
  const k = m[6] * p.x + m[7] * p.y + m[8]
  return {
    x: (m[0] * p.x + m[1] * p.y + m[2]) / k,
    y: (m[3] * p.x + m[4] * p.y + m[5]) / k,
  }
}
const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)
const pop = (n: number) => {
  n -= (n >>> 1) & 0x55555555
  n = (n & 0x33333333) + ((n >>> 2) & 0x33333333)
  return (((n + (n >>> 4)) & 0x0f0f0f0f) * 0x01010101) >>> 24
}
function describe(gray: any, points: Point[]) {
  const desc = new cv.matrix_t(32, points.length, cv.U8C1_t)
  cv.orb.describe(gray, points, points.length, desc)
  return new Uint32Array(desc.data.buffer, 0, points.length * 8)
}
export function anchor(w: number, h: number, initial: Point[]) {
  const base = initial.map((p) => ({ x: p.x * w, y: p.y * h }))
  const plane = transform(base, unit)
  const matrix = () => new cv.matrix_t(3, 3, cv.F32C1_t)
  const image = () => new cv.matrix_t(w, h, cv.U8C1_t)
  const pyramid = () => {
    const p = new cv.pyramid_t(4)
    p.allocate(w, h, cv.U8C1_t)
    return p
  }
  const reference = pyramid(),
    warped = pyramid(),
    gray = image(),
    blur = image()
  const pool = Array.from(
    { length: (w * h) >> 1 },
    () => new cv.keypoint_t(0, 0, 0, 0, 0),
  )
  const H = matrix(),
    candidate = matrix(),
    kernel = new cv.motion_model.homography2d()
  cv.matmath.identity_3x3(H, 1)
  let pts: Point[] = [],
    xy: Float32Array,
    desc: Uint32Array,
    miss = 0
  function features(first: boolean) {
    cv.imgproc.gaussian_blur(gray, blur, 3, 0)
    cv.yape06.laplacian_threshold = 17
    cv.yape06.min_eigen_value_threshold = 16
    const count = cv.yape06.detect(blur, pool, 18)
    const occupied = new Set<number>(),
      out: Point[] = []
    const width = first ? 12 : 9
    for (const p of pool.slice(0, count).sort((a, b) => b.score - a.score)) {
      if (first) {
        const q = plane(p)
        if (q.x < 0 || q.x > 1 || q.y < 0 || q.y > 1) continue
      }
      const k = Math.floor(p.x / width) + Math.floor(p.y / width) * w
      if (occupied.has(k)) continue
      occupied.add(k)
      out.push({ ...p, angle: 0 })
      if (out.length >= (first ? 180 : 620)) break
    }
    return out
  }
  // Reject fits supported only by one small moving object or a single edge.
  function spread(points: Point[]) {
    const cells = new Set<number>()
    for (const p of points) {
      const q = plane(p)
      cells.add(Math.floor(q.x * 4) + 4 * Math.floor(q.y * 4))
    }
    return cells.size >= 5
  }
  function fit(matches: Match[]) {
    if (matches.length < 10) return
    const a = matches.map((p) => p.a),
      b = matches.map((p) => p.b)
    const mask = new cv.matrix_t(matches.length, 1, cv.U8C1_t)
    const params = new cv.ransac_params_t(4, 2.6, 0.5, 0.995)
    if (
      !cv.motion_estimator.ransac(
        params,
        kernel,
        a,
        b,
        a.length,
        candidate,
        mask,
        180,
      )
    )
      return
    const inliers = matches.filter((_, i) => mask.data[i])
    if (
      inliers.length < Math.max(10, matches.length * 0.48) ||
      !spread(inliers.map((m) => m.a))
    )
      return
    if (
      !kernel.run(
        inliers.map((m) => m.a),
        inliers.map((m) => m.b),
        candidate,
        inliers.length,
      )
    )
      return
    const q = base
      .map((p) => project(candidate.data, p))
      .map((p) => ({ x: p.x / w, y: p.y / h }))
    if (!sane(q)) return
    H.data.set(candidate.data.subarray(0, 9))
    return q
  }
  // Rectify to the original view and match against the original reference on
  // every frame. Never integrate incremental displacements into a drifting map.
  function flow() {
    cv.imgproc.warp_perspective(gray, warped.data[0], H)
    warped.build(warped.data[0])
    const n = pts.length,
      dst = new Float32Array(n * 2),
      ok = new Uint8Array(n)
    cv.optical_flow_lk.track(
      reference,
      warped,
      xy,
      dst,
      n,
      13,
      15,
      ok,
      0.02,
      0.0005,
    )
    const matches: Match[] = []
    for (let i = 0; i < n; i++) {
      if (!ok[i]) continue
      const a = pts[i],
        x = dst[i * 2],
        y = dst[i * 2 + 1]
      if (x < 6 || x >= w - 6 || y < 6 || y >= h - 6) continue
      let aa = 0,
        bb = 0,
        ab = 0,
        u = 0,
        v = 0
      for (let j = -4; j <= 4; j += 2)
        for (let k = -4; k <= 4; k += 2) {
          const A = reference.data[0].data[(a.y + j) * w + a.x + k],
            B = warped.data[0].data[(Math.round(y) + j) * w + Math.round(x) + k]
          u += A
          v += B
          aa += A * A
          bb += B * B
          ab += A * B
        }
      const norm = (aa - (u * u) / 25) * (bb - (v * v) / 25)
      if (norm < 10000 || ab - (u * v) / 25 < 0.72 * Math.sqrt(norm)) continue
      const b = project(H.data, { x, y })
      if (b.x >= 0 && b.x < w && b.y >= 0 && b.y < h) matches.push({ a, b })
    }
    return fit(matches)
  }
  function recover() {
    const target = features(false)
    if (target.length < 10) return
    const next = describe(blur, target),
      matches: Match[] = []
    for (let i = 0; i < pts.length; i++) {
      let best = 257,
        second = 257,
        k = -1
      for (let j = 0; j < target.length; j++) {
        let d = 0
        for (let r = 0; r < 8 && d < second; r++)
          d += pop(desc[i * 8 + r] ^ next[j * 8 + r])
        if (d < best) {
          second = best
          best = d
          k = j
        } else if (d < second) second = d
      }
      if (best < 69 && best < second * 0.8)
        matches.push({ a: pts[i], b: target[k] })
    }
    return fit(matches)
  }
  return (rgba: Uint8ClampedArray) => {
    cv.imgproc.grayscale(rgba, w, h, gray)
    if (!pts.length) {
      pts = features(true)
      if (pts.length < 22 || !spread(pts)) {
        pts = []
        return { status: 'weak' }
      }
      desc = describe(blur, pts)
      xy = Float32Array.from(pts.flatMap((p) => [p.x, p.y]))
      reference.build(gray, false)
      return { status: 'locked', corners: initial }
    }
    let corners = flow()
    if (!corners && miss % 3 === 0) corners = recover()
    if (!corners) {
      miss++
      return { status: 'lost' }
    }
    miss = 0
    return { status: 'locked', corners }
  }
}
export function sane(q: Point[]) {
  if (
    q.length !== 4 ||
    !q.every((p) => p.x >= -0.75 && p.x <= 1.75 && p.y >= -0.75 && p.y <= 1.75)
  )
    return false
  const cross = q.map((p, i) => {
    const b = q[(i + 1) % 4],
      c = q[(i + 2) % 4]
    return (b.x - p.x) * (c.y - b.y) - (b.y - p.y) * (c.x - b.x)
  })
  return (
    Math.min(...cross) > 0.018 &&
    Math.max(...cross) < Math.min(...cross) * 2.6 &&
    dist(q[0], q[2]) > 0.15
  )
}
