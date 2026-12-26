import { drawGrid, mapping, validCorners, type Surface } from './virtual'
import { foreground, shadow } from './occlusion'
import { handControls, type HandSettings } from './hands'
import { layer } from './projection'
import type { Design } from './forge-model'
import { transform, fit, inside, unit, type Point } from './geometry'
export type Tool =
  'pointer' | 'pen' | 'arrow' | 'ring' | 'step' | 'measure' | 'place3d'
type Mark = {
  id: string
  points: Point[]
  color: string
  tool: Tool
  number?: number
}
export type State = {
  forge?: Design
  epoch: number
  rev: number
  items: Mark[]
  frame?: ArrayBuffer
  mat: boolean
}
type Motion = Point & {
  color: string
  preview?: Mark
  tap: boolean
  epoch: number
}
const now = () => performance.now()
export function overlay(
  video: HTMLVideoElement,
  canvas: HTMLCanvasElement,
  settings: HandSettings & {
    setPinStatus?: (status: string) => void
    surface?: Surface
    editing?: boolean
    changeSurface?: (s: Surface) => void
    place?: (x: number, y: number) => void
    tool: Tool
    color: string
    guide: boolean
    active: boolean
  },
  send: (m: Motion) => void,
  commit: (a: Mark) => void,
  lock: (b: boolean) => void,
) {
  const mask = foreground(video)
  const ctx = canvas.getContext('2d')!
  let state: State = { items: [], epoch: 0, rev: 0, mat: false },
    frame: HTMLImageElement | undefined,
    ready = false
  let draft: Mark | undefined,
    remote: Mark | undefined,
    hot: Motion | undefined,
    last = 0,
    seen = 0,
    tap = 0,
    raf = 0,
    dirty = true
  const art = layer(() => {
    dirty = true
  })
  let trail: (Point & { time: number })[] = []
  let worker: Worker | undefined,
    busy = false,
    scanned = 0,
    tracked = 0
  let projection: ReturnType<typeof transform> | undefined,
    inverse: typeof projection
  const tiny = document.createElement('canvas'),
    tc = tiny.getContext('2d', { willReadFrequently: true })!
  let smooth: Point[] | undefined
  let activeSurface: Surface | undefined,
    editing = false,
    drag = -1
  let pinFailed = false
  let lastFrame = -1,
    pinAspect = 0,
    pinTime = 0,
    misses = 0
  function pinLost(status: string) {
    projection = inverse = undefined
    draft = undefined
    smooth = undefined
    dirty = true
    settings.setPinStatus?.(status)
    lock(false)
  }
  function trackSurface(surface: Surface) {
    if (
      pinFailed ||
      video.readyState < 2 ||
      !video.videoWidth ||
      !settings.active
    )
      return
    const aspect = video.videoWidth / video.videoHeight
    if (worker && Math.abs(aspect - pinAspect) > 0.06) {
      pinFailed = true
      pinLost('Camera rotated · unpin and align')
      return
    }
    if (!worker) {
      pinAspect = aspect
      const scale = Math.min(
        1,
        512 / Math.max(video.videoWidth, video.videoHeight),
      )
      tiny.width = Math.round(video.videoWidth * scale)
      tiny.height = Math.round(video.videoHeight * scale)
      const job = (worker = new Worker(
        new URL('./anchor-worker.ts', import.meta.url),
        { type: 'module' },
      ))
      job.onerror = () => {
        if (job === worker) {
          busy = false
          pinFailed = true
          pinLost('Tracker unavailable · unpin')
        }
      }
      job.onmessage = ({ data }) => {
        if (job !== worker || pinFailed) return
        busy = false
        const points: Point[] | undefined = data.corners
        if (!points) {
          pinFailed = data.status === 'weak' || data.status === 'error'
          if (data.status === 'weak')
            pinLost('Too little detail · unpin and reposition')
          else if (data.status === 'error') pinLost('Tracking error · unpin')
          else if (++misses >= 2) pinLost('Lost · return to original view')
          return
        }
        misses = 0
        pinTime = now()
        const old = smooth
        smooth = points.map((p, i) => {
          if (!old) return p
          const a = old[i],
            dx = p.x - a.x,
            dy = p.y - a.y
          const k = Math.min(1, 0.22 + 95 * Math.hypot(dx, dy))
          return { x: a.x + k * dx, y: a.y + k * dy }
        })
        const m = mapping(smooth)
        projection = m.project
        inverse = m.inverse
        settings.setPinStatus?.('Surface pinned')
        lock(true)
        dirty = true
      }
    }
    if (projection && now() - pinTime > 450)
      pinLost('Lost · return to original view')
    if (busy || lastFrame === video.currentTime || now() - scanned < 33) return
    lastFrame = video.currentTime
    scanned = now()
    tc.drawImage(video, 0, 0, tiny.width, tiny.height)
    const pixels = tc.getImageData(0, 0, tiny.width, tiny.height)
    busy = true
    worker.postMessage({ frame: pixels, corners: surface.corners }, [
      pixels.data.buffer,
    ])
  }
  function syncPlane() {
    const next = state.mat ? settings.surface : undefined
    if (editing !== !!settings.editing) {
      editing = !!settings.editing
      drag = -1
      dirty = true
    }
    if (next === activeSurface) return
    if (next?.pin && next.pin === activeSurface?.pin) {
      activeSurface = next
      dirty = true
      return
    }
    activeSurface = next
    mask.reset()
    pinFailed = false
    lastFrame = -1
    misses = 0
    pinTime = 0
    dirty = true
    worker?.terminate()
    worker = undefined
    busy = false
    smooth = undefined
    projection = inverse = undefined
    if (next?.pin) {
      pinLost('Finding surface…')
      return
    }
    if (next) {
      const m = mapping(next.corners)
      projection = m.project
      inverse = m.inverse
    }
    lock(!!next)
  }
  function track() {
    if (!worker) {
      worker = new Worker(new URL('./tracker.ts', import.meta.url), {
        type: 'module',
      })
      worker.onmessage = ({ data }) => {
        busy = false
        if (!data) return
        const old = smooth
        smooth = data.map((p: Point, i: number) => {
          if (!old || now() - tracked > 230) return p
          const dx = p.x - old[i].x,
            dy = p.y - old[i].y
          const alpha = Math.min(1, 0.3 + Math.hypot(dx, dy) * 40)
          return { x: old[i].x + alpha * dx, y: old[i].y + alpha * dy }
        })
        if (!smooth) return
        projection = transform(unit, smooth)
        inverse = transform(smooth, unit)
        tracked = now()
        lock(true)
        dirty = true
      }
      worker.onerror = () => {
        lock(false)
      }
    }
    if (now() - tracked > 230 && projection) {
      projection = inverse = undefined
      draft = undefined
      dirty = true
      lock(false)
    }
    if (!busy && now() - scanned > 85 && video.readyState >= 2) {
      busy = true
      scanned = now()
      const ratio = 640 / Math.max(video.videoWidth, video.videoHeight)
      tiny.width = Math.round(video.videoWidth * ratio)
      tiny.height = Math.round(video.videoHeight * ratio)
      tc.drawImage(video, 0, 0, tiny.width, tiny.height)
      const data = tc.getImageData(0, 0, tiny.width, tiny.height)
      worker.postMessage(data, [data.data.buffer])
    }
  }
  function reset(next: State) {
    const changed = state.epoch !== next.epoch
    art.update(next.forge)
    state = next
    dirty = true
    remote = undefined
    if (changed) {
      activeSurface = undefined
      drag = -1
      mask.reset()
      draft = hot = undefined
      trail = []
      frame = undefined
      ready = false
      worker?.terminate()
      worker = undefined
      busy = false
      projection = inverse = undefined
      lock(false)
    }
    if (next.frame && !frame) {
      const img = (frame = new Image())
      const url = URL.createObjectURL(
        new Blob([next.frame], { type: 'image/jpeg' }),
      )
      img.onload = () => {
        URL.revokeObjectURL(url)
        if (img === frame) {
          ready = true
          dirty = true
        }
      }
      img.onerror = () => URL.revokeObjectURL(url)
      img.src = url
    }
  }
  function bounds() {
    return fit(
      canvas.clientWidth,
      canvas.clientHeight,
      frame?.naturalWidth || video.videoWidth || 1,
      frame?.naturalHeight || video.videoHeight || 1,
    )
  }
  function motion(d: Motion) {
    if (d.epoch !== state.epoch) return
    if (d.preview?.id === 'hand-region') {
      if (
        !settings.guide &&
        state.mat &&
        !frame &&
        d.preview.points.length <= 5
      ) {
        mask.observe(d.preview.points.slice(1))
        dirty = true
      }
      return
    }
    hot = d
    seen = now()
    if (d.tap) tap = seen
    trail.push({ ...d, time: seen })
    remote = d.preview
    dirty = true
  }
  function input(e: PointerEvent) {
    if (
      !settings.guide ||
      !settings.active ||
      (!ready && state.frame) ||
      (!state.frame && video.readyState < 2) ||
      (state.mat && !inverse)
    )
      return
    const rect = canvas.getBoundingClientRect(),
      b = bounds()
    const pos = {
      x: (e.clientX - rect.left - b.left) / b.width,
      y: (e.clientY - rect.top - b.top) / b.height,
    }
    if (activeSurface && editing) {
      if (e.type === 'pointerdown') {
        drag = activeSurface.corners.findIndex(
          (p) =>
            Math.hypot((pos.x - p.x) * b.width, (pos.y - p.y) * b.height) < 28,
        )
        if (drag >= 0) canvas.setPointerCapture(e.pointerId)
      } else if (drag >= 0 && canvas.hasPointerCapture(e.pointerId)) {
        const corners = activeSurface.corners.map((p, i) =>
          i === drag ? pos : p,
        )
        if (validCorners(corners))
          settings.changeSurface?.({ corners, grid: true })
      }
      return
    }
    if (!inside(pos)) return
    const p = inverse ? inverse(pos) : pos
    if (!inside(p)) return
    const down = e.type === 'pointerdown'
    if (settings.tool === 'place3d') {
      if (!state.mat || !inverse) return
      if (down) canvas.setPointerCapture(e.pointerId)
      if (down || canvas.hasPointerCapture(e.pointerId))
        settings.place?.(p.x * 247 - 33.5, p.y * 160 - 10)
      return
    }
    if (down) {
      canvas.setPointerCapture(e.pointerId)
      if (settings.tool !== 'pointer')
        draft = {
          // Dimension arrows retain the original room protocol for live sessions.
          id:
            (settings.tool === 'measure' ? 'dimension:' : '') +
            crypto.randomUUID(),
          tool: settings.tool === 'measure' ? 'arrow' : settings.tool,
          points: [p],
          color: settings.color,
        }
    } else if (draft) {
      if (draft.tool === 'pen') {
        if (draft.points.length < 1500) draft.points.push(p)
      } else if (draft.tool !== 'step') draft.points[1] = p
    }
    const d = {
      ...p,
      epoch: state.epoch,
      tap: down,
      color: settings.color,
      preview: draft,
    }
    motion(d)
    if (down || now() - last > 32) {
      send(d)
      last = now()
    }
  }
  canvas.onpointerdown = canvas.onpointermove = input
  canvas.onpointerup = (e) => {
    drag = -1
    if (draft) {
      input(e)
      commit(draft)
      remote = draft
      draft = undefined
    }
  }
  canvas.onpointercancel = () => {
    draft = remote = undefined
    dirty = true
  }
  function paint(
    c: CanvasRenderingContext2D,
    b: ReturnType<typeof bounds>,
    exporting = false,
  ) {
    function map(p: Point) {
      const a = projection ? projection(p) : p
      return { x: b.left + a.x * b.width, y: b.top + a.y * b.height }
    }
    const size = Math.max(2.6, Math.min(b.width, b.height) * 0.0075)
    c.save()
    c.beginPath()
    c.rect(b.left, b.top, b.width, b.height)
    c.clip()
    if (activeSurface && (activeSurface.grid || editing))
      drawGrid(c, map, editing && !exporting)
    if (projection && state.forge?.visible && state.forge.spatial) {
      for (const o of state.forge.objects) shadow(c, o, map)
    }
    art.draw(c, b, projection)
    if (projection && !frame && state.forge?.visible && state.forge.spatial)
      mask.draw(
        c,
        b,
        exporting,
        activeSurface?.pin ? projection : undefined,
        activeSurface?.pin ? inverse : undefined,
      )
    c.lineCap = 'round'
    c.lineJoin = 'round'
    c.shadowColor = '#0009'
    c.shadowBlur = 3
    for (const a of [...state.items, exporting ? null : draft || remote]) {
      if (!a) continue
      const pts = a.points.map(map),
        p = pts[0],
        q = pts.at(-1)!
      c.strokeStyle = c.fillStyle = a.color
      c.lineWidth = size
      c.beginPath()
      if (
        state.mat &&
        a.tool === 'arrow' &&
        a.id.startsWith('dimension:') &&
        a.points.length > 1
      ) {
        const [u, v] = a.points
        // Marker centers sit 247 mm apart horizontally and 160 mm vertically.
        const label =
          '≈ ' +
          Math.round(Math.hypot(247 * (u.x - v.x), 160 * (u.y - v.y))) +
          (activeSurface ? ' virtual mm' : ' mm')
        c.save()
        c.moveTo(p.x, p.y)
        c.lineTo(q.x, q.y)
        const angle = Math.atan2(q.y - p.y, q.x - p.x)
        for (const point of [p, q]) {
          const dx = 9 * Math.sin(angle),
            dy = 9 * Math.cos(angle)
          c.moveTo(point.x - dx, point.y + dy)
          c.lineTo(point.x + dx, point.y - dy)
        }
        c.stroke()
        c.font = 'bold 14px Arial'
        const w = c.measureText(label).width + 16,
          x = Math.max(
            b.left + w / 2,
            Math.min(b.left + b.width - w / 2, (p.x + q.x) / 2),
          ),
          y = Math.max(b.top + 14, (p.y + q.y) / 2 - 20)
        c.shadowBlur = 0
        c.fillStyle = '#15232c'
        c.fillRect(x - w / 2, y - 12, w, 24)
        c.fillStyle = 'white'
        c.textAlign = 'center'
        c.textBaseline = 'middle'
        c.fillText(label, x, y)
        c.restore()
        continue
      }
      if (a.tool === 'step') {
        c.arc(p.x, p.y, 15, 0, 7)
        c.fill()
        c.fillStyle = '#12181c'
        c.font = 'bold 16px Arial'
        c.textAlign = 'center'
        c.textBaseline = 'middle'
        c.fillText(
          String(
            a.number || state.items.filter((i) => i.tool === 'step').length + 1,
          ),
          p.x,
          p.y,
        )
        continue
      }
      if (a.tool === 'ring' && projection && a.points.length > 1) {
        const [u, v] = a.points
        for (let i = 0; i <= 48; i++) {
          const t = (i * Math.PI) / 24
          const z = map({
            x: (u.x + v.x + (v.x - u.x) * Math.cos(t)) / 2,
            y: (u.y + v.y + (v.y - u.y) * Math.sin(t)) / 2,
          })
          c.lineTo(z.x, z.y)
        }
      } else if (a.tool === 'ring')
        c.ellipse(
          (p.x + q.x) / 2,
          (p.y + q.y) / 2,
          Math.max(5, Math.abs(q.x - p.x) / 2),
          Math.max(5, Math.abs(q.y - p.y) / 2),
          0,
          0,
          7,
        )
      else {
        c.moveTo(p.x, p.y)
        for (const v of pts) c.lineTo(v.x, v.y)
        if (a.tool === 'arrow') {
          const angle = Math.atan2(q.y - p.y, q.x - p.x)
          for (const sign of [-1, 1]) {
            c.moveTo(q.x, q.y)
            c.lineTo(
              q.x - size * 5 * Math.cos(angle + sign * 0.52),
              q.y - size * 5 * Math.sin(angle + sign * 0.52),
            )
          }
        }
      }
      c.stroke()
    }
    if (!exporting && hot && now() - seen < 1500) {
      trail = trail.filter((v) => now() - v.time < 330)
      c.fillStyle = hot.color
      c.shadowColor = hot.color
      c.shadowBlur = 9
      for (const v of trail) {
        const p = map(v)
        c.globalAlpha = 0.55 * (1 - (now() - v.time) / 330)
        c.beginPath()
        c.arc(p.x, p.y, 5, 0, 7)
        c.fill()
      }
      const h = map(hot)
      c.globalAlpha = 1
      c.strokeStyle = 'white'
      c.lineWidth = 2
      c.beginPath()
      c.arc(h.x, h.y, 7, 0, 7)
      c.fill()
      c.stroke()
      if (tap && now() - tap < 400) {
        c.beginPath()
        c.arc(h.x, h.y, 10 + (now() - tap) / 10, 0, 7)
        c.strokeStyle = hot.color
        c.stroke()
      }
    }
    c.restore()
  }
  const hands = handControls(
    video,
    settings,
    (boxes) => {
      mask.observe(boxes)
      send({
        x: 0,
        y: 0,
        epoch: state.epoch,
        color: '#ffffff',
        tap: false,
        preview: {
          id: 'hand-region',
          tool: 'pen',
          color: '#ffffff',
          points: [{ x: 0, y: 0 }, ...boxes],
        },
      })
    },
    () => {
      dirty = true
    },
  )
  function loop() {
    raf = requestAnimationFrame(loop)
    syncPlane()
    if (activeSurface?.pin) trackSurface(activeSurface)
    else if (state.mat && !activeSurface) track()
    hands.tick(
      settings.active &&
        state.mat &&
        !frame &&
        state.forge?.visible &&
        state.forge.spatial
        ? state.forge
        : undefined,
      inverse,
      projection,
    )
    if (hot && now() - seen > 1500) {
      hot = remote = undefined
      dirty = true
    }
    if (!hot && !dirty) return
    dirty = false
    const scale = Math.min(2, devicePixelRatio)
    const w = Math.round(canvas.clientWidth * scale),
      h = Math.round(canvas.clientHeight * scale)
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w
      canvas.height = h
    }
    ctx.setTransform(scale, 0, 0, scale, 0, 0)
    ctx.clearRect(0, 0, w, h)
    const b = bounds()
    if (frame && ready) {
      ctx.fillStyle = '#0c0e12'
      ctx.fillRect(0, 0, w, h)
      ctx.drawImage(frame, b.left, b.top, b.width, b.height)
    }
    if ((!frame || ready) && (!state.mat || projection)) paint(ctx, b)
    if (projection) hands.draw(ctx, b, projection)
  }
  const resize = () => {
    dirty = true
  }
  const ro = new ResizeObserver(resize)
  ro.observe(canvas)
  video.addEventListener('resize', resize)
  loop()
  function capture(marks: boolean) {
    if ((frame && !ready) || (!frame && video.readyState < 2))
      throw Error('Waiting for video')
    const c = document.createElement('canvas')
    const w = frame?.naturalWidth || video.videoWidth,
      h = frame?.naturalHeight || video.videoHeight
    const scale = Math.min(1, 1280 / Math.max(w, h))
    c.width = w * scale
    c.height = h * scale
    const pen = c.getContext('2d')!
    pen.drawImage(frame || video, 0, 0, c.width, c.height)
    if (marks && (!state.mat || projection))
      paint(pen, { left: 0, top: 0, width: c.width, height: c.height }, true)
    return c
  }
  return {
    reset,
    motion,
    capture,
    stop() {
      hands.stop()
      art.stop()
      cancelAnimationFrame(raf)
      worker?.terminate()
      ro.disconnect()
      video.removeEventListener('resize', resize)
    },
  }
}
