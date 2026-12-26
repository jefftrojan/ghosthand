import type { Point } from './geometry'
import type { Design } from './forge-model'
import { render } from './forge-art'

// Use two affine triangles per cell to approximate the projective transform.
// Each client's four marker centers represent a 247 × 160 mm rectangle.
export function layer(redraw: () => void) {
  let gpu: ReturnType<typeof import('./solids').trackedRenderer> | undefined
  let loading = false,
    closed = false,
    failed = false
  let image: HTMLCanvasElement | undefined,
    version = 0,
    last: Design | undefined
  function update(d?: Design) {
    if (last === d) return
    last = d
    const id = ++version
    if (!d?.visible || !d.objects.length) {
      image = undefined
      redraw()
      return
    }
    if (d.spatial && !failed) {
      image = undefined
      if (!gpu && !loading) {
        loading = true
        import('./solids')
          .then((module) => {
            if (!closed) {
              gpu = module.trackedRenderer()
              redraw()
            }
          })
          .catch(() => {
            failed = true
            const fallback = last
            last = undefined
            update(fallback)
          })
          .finally(() => {
            loading = false
          })
      }
      redraw()
      return
    }
    const svg = new Image()
    svg.onload = () => {
      if (version !== id) return
      const c = document.createElement('canvas')
      c.width = 1080
      c.height = 840
      c.getContext('2d')!.drawImage(svg, 0, 0, c.width, c.height)
      image = c
      redraw()
    }
    svg.src =
      'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(render(d))
  }
  function draw(
    c: CanvasRenderingContext2D,
    b: { width: number; height: number; left: number; top: number },
    project?: (p: Point) => Point,
  ) {
    if (
      last?.spatial &&
      last.visible &&
      last.objects.length &&
      gpu &&
      !failed
    ) {
      gpu.draw(last, c, b, project)
      return
    }
    if (!image) return
    const img = image
    c.save()
    c.globalAlpha = 0.94
    if (!project) {
      const k = Math.min(b.width / 180, b.height / 140) * 0.82
      c.drawImage(
        img,
        b.left + (b.width - 180 * k) / 2,
        b.top + (b.height - 140 * k) / 2,
        180 * k,
        140 * k,
      )
    } else {
      const nx = 6,
        ny = 5,
        w = img.width / nx,
        h = img.height / ny
      const grid = Array.from({ length: ny + 1 }, (_, j) =>
        Array.from({ length: nx + 1 }, (_, i) => {
          const p = project({
            x: (33.5 + (180 * i) / nx) / 247,
            y: (10 + (140 * j) / ny) / 160,
          })
          return { x: b.left + p.x * b.width, y: b.top + p.y * b.height }
        }),
      )
      function tri(
        p: Point,
        q: Point,
        r: Point,
        u: number,
        v: number,
        sign: number,
      ) {
        c.save()
        c.beginPath()
        c.moveTo(p.x, p.y)
        c.lineTo(q.x, q.y)
        c.lineTo(r.x, r.y)
        c.closePath()
        c.clip()
        c.transform(
          ((q.x - p.x) / w) * sign,
          ((q.y - p.y) / w) * sign,
          ((r.x - p.x) / h) * sign,
          ((r.y - p.y) / h) * sign,
          p.x,
          p.y,
        )
        c.drawImage(img, -u, -v)
        c.restore()
      }
      for (let j = 0; j < ny; j++)
        for (let i = 0; i < nx; i++) {
          const q = grid[j][i + 1],
            r = grid[j + 1][i]
          tri(grid[j][i], q, r, i * w, j * h, 1)
          tri(grid[j + 1][i + 1], r, q, (i + 1) * w, (j + 1) * h, -1)
        }
    }
    c.restore()
  }
  return {
    update,
    draw,
    stop() {
      closed = true
      gpu?.stop()
    },
  }
}
