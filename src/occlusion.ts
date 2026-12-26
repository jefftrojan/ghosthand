import type { Point } from './geometry'
import type { Part } from './forge-model'
type Bounds = { left: number; top: number; width: number; height: number }
const clamp = (v: number) => Math.min(1, Math.max(0, v))
// Only bounded regions go to the other screen. Each device finds the actual
// silhouette from its own unmarked video so gaps between fingers stay visible.
export function regions(hands: Point[][]) {
  return hands.slice(0, 2).flatMap((hand) => {
    const xs = hand.map((p) => p.x),
      ys = hand.map((p) => p.y)
    return [
      { x: clamp(Math.min(...xs) - 0.075), y: clamp(Math.min(...ys) - 0.1) },
      { x: clamp(Math.max(...xs) + 0.075), y: clamp(Math.max(...ys) + 0.1) },
    ]
  })
}
export function opacity(
  r: number,
  g: number,
  b: number,
  R: number,
  G: number,
  B: number,
) {
  // Reject mild neutral changes from the hand's shadow and automatic exposure.
  const dr = r - R,
    dg = g - G,
    db = b - B
  const chroma = Math.max(dr, dg, db) - Math.min(dr, dg, db)
  const contrast = Math.abs((dr + dg * 2 + db) / 4)
  return (
    clamp(Math.max((chroma - 12) / 19, (contrast - 48) / 30)) *
    clamp((contrast + chroma - 22) / 20)
  )
}
export function foreground(video: HTMLVideoElement) {
  const sample = document.createElement('canvas'),
    mask = document.createElement('canvas')
  const ctx = sample.getContext('2d', { willReadFrequently: true })!,
    out = mask.getContext('2d')!
  type MapPoint = (p: Point) => Point
  let plateMap: MapPoint | undefined
  let plate: Uint8ClampedArray | undefined, alpha: ImageData | undefined
  let boxes: Point[] = [],
    seen = -Infinity,
    empty = 0,
    last = -1,
    active = false
  function reset() {
    plate = undefined
    boxes = []
    empty = 0
    active = false
    seen = -Infinity
  }
  function observe(points: Point[]) {
    const now = performance.now()
    if (now - seen > 900) reset()
    seen = now
    boxes = points
    if (points.length) empty = 0
    else empty++
  }
  function draw(
    c: CanvasRenderingContext2D,
    b: Bounds,
    snapshot: boolean,
    project?: MapPoint,
    inverse?: MapPoint,
  ) {
    if (performance.now() - seen > 400 || !video.videoWidth) return
    const scale = Math.min(
      1,
      560 / Math.max(video.videoWidth, video.videoHeight),
    )
    const w = Math.round(video.videoWidth * scale),
      h = Math.round(video.videoHeight * scale)
    if (!w || !h) return
    if (sample.width !== w || sample.height !== h || !alpha) {
      sample.width = mask.width = w
      sample.height = mask.height = h
      alpha = out.createImageData(w, h)
      plate = undefined
      active = false
    }
    if (!boxes.length) {
      active = false
      if (empty >= 3 && (!plate || empty % 12 === 3)) {
        ctx.drawImage(video, 0, 0, w, h)
        plateMap = project
        plate = ctx.getImageData(0, 0, w, h).data
      }
      return
    }
    if (!plate) return
    if (last !== video.currentTime || !active) {
      last = video.currentTime
      active = true
      ctx.drawImage(video, 0, 0, w, h)
      const rgb = ctx.getImageData(0, 0, w, h).data
      const a = alpha.data
      a.fill(0)
      for (let n = 0; n + 1 < boxes.length; n += 2) {
        const p = boxes[n],
          q = boxes[n + 1]
        const x0 = Math.floor(w * p.x),
          x1 = Math.ceil(w * q.x),
          y0 = Math.floor(h * p.y),
          y1 = Math.ceil(h * q.y)
        for (let y = y0; y < y1; y++)
          for (let x = x0; x < x1; x++) {
            const i = (y * w + x) * 4
            let j = i
            if (inverse && plateMap) {
              const q = plateMap(inverse({ x: x / w, y: y / h }))
              const u = Math.round(q.x * w),
                v = Math.round(q.y * h)
              if (u < 0 || u >= w || v < 0 || v >= h) continue
              j = (v * w + u) * 4
            }
            const edge = clamp(Math.min(x - x0, x1 - x, y - y0, y1 - y) / 8)
            a[i + 3] = Math.max(
              a[i + 3],
              255 *
                edge *
                opacity(
                  rgb[i],
                  rgb[i + 1],
                  rgb[i + 2],
                  plate[j],
                  plate[j + 1],
                  plate[j + 2],
                ),
            )
          }
      }
      out.putImageData(alpha, 0, 0)
    }
    c.save()
    if (snapshot) {
      out.save()
      out.globalCompositeOperation = 'source-in'
      out.drawImage(video, 0, 0, w, h)
      out.restore()
    } else c.globalCompositeOperation = 'destination-out'
    c.drawImage(mask, b.left, b.top, b.width, b.height)
    c.restore()
  }
  return { observe, draw, reset }
}

// Project the shadow onto the paper even when the model is raised.
export function shadow(
  c: CanvasRenderingContext2D,
  o: Part,
  map: (p: Point) => Point,
) {
  const z = o.lift
  const point = (x: number, y: number) =>
    map({
      x: (o.x + 33.5 + z * 0.31 + x) / 247,
      y: (o.y + 10 - z * 0.22 + y) / 160,
    })
  const p = point(0, 0),
    a = (o.rotate * Math.PI) / 180
  const x = point(Math.cos(a), Math.sin(a)),
    y = point(-Math.sin(a), Math.cos(a))
  const rx = o.w * 0.65 + z * 0.24,
    ry = o.h * 0.65 + z * 0.24
  c.save()
  c.transform(
    (x.x - p.x) * rx,
    (x.y - p.y) * rx,
    (y.x - p.x) * ry,
    (y.y - p.y) * ry,
    p.x,
    p.y,
  )
  const grad = c.createRadialGradient(0, 0, 0, 0, 0, 1)
  grad.addColorStop(0, 'rgba(22,24,38,' + 0.46 / (1 + z * 0.014) + ')')
  grad.addColorStop(0.5, 'rgba(22,24,38,' + 0.31 / (1 + z * 0.03) + ')')
  grad.addColorStop(1, 'rgba(22,24,38,0)')
  c.fillStyle = grad
  c.fillRect(-1, -1, 2, 2)
  c.restore()
}
