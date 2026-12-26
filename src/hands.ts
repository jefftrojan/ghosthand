import { eye } from './depth'
import { regions } from './occlusion'
import { gestures, fingertip } from './gestures'
import type { Point } from './geometry'
import type { Design, Part } from './forge-model'
export type HandSettings = {
  hands?: boolean
  statusHand?: (text: string) => void
  adjust?: (id: number, delta: Partial<Part>) => void
}
type MapPoint = (p: Point) => Point
export function handControls(
  video: HTMLVideoElement,
  settings: HandSettings,
  observe: (boxes: Point[]) => void,
  redraw: () => void,
) {
  const control = gestures(),
    canvas = document.createElement('canvas'),
    ctx = canvas.getContext('2d', { willReadFrequently: true })!
  let worker: Worker | undefined,
    failed = false,
    ready = false,
    busy = false,
    time = 0,
    lastFrame = -1,
    version = 0,
    report = ''
  let pose: ReturnType<typeof control.step> | undefined
  let current: Design | undefined
  let clear = 0,
    held = -1,
    missing = 0
  let drop: { id: number; time: number; height: number } | undefined
  function land() {
    if (held >= 0 && current?.objects[held]?.lift)
      settings.adjust?.(held, { lift: 0 })
    if (drop) settings.adjust?.(drop.id, { lift: 0 })
    held = -1
    drop = undefined
    missing = 0
  }
  function status(text: string) {
    if (text !== report) {
      report = text
      settings.statusHand?.(text)
    }
  }
  function release() {
    land()
    control.reset()
    if (pose) {
      pose = undefined
      redraw()
    }
    version++
  }
  function stop() {
    clear = 0
    worker?.terminate()
    worker = undefined
    failed = ready = busy = false
    report = ''
    release()
  }
  function fail() {
    stop()
    failed = true
    status('Tracking unavailable. Retry or use Place 3D.')
  }
  function tick(d?: Design, inverse?: MapPoint, project?: MapPoint) {
    current = d
    if (!settings.hands) {
      if (worker || failed) stop()
      return
    }
    if (failed) return
    if (!worker) {
      status('Loading hand tracker…')
      worker = new Worker(new URL('./hand-worker.ts', import.meta.url))
      worker.onerror = fail
      worker.onmessage = ({ data }) => {
        if (data.ready) ready = true
        else fail()
      }
    }
    if (!ready) return
    if (!inverse || !project || !d || document.hidden || video.readyState < 2) {
      release()
      clear = 0
      status('Paused · restore surface tracking')
      return
    }
    if (drop) {
      const elapsed = (performance.now() - drop.time) / 1000
      const height = Math.max(0, drop.height - 4905 * elapsed * elapsed)
      settings.adjust?.(drop.id, { lift: height })
      if (height === 0) drop = undefined
    }
    if (busy && performance.now() - time > 4000) {
      fail()
      return
    }
    if (pose && performance.now() - time > 350) {
      release()
      status('Waiting for video')
    }
    if (
      busy ||
      video.currentTime === lastFrame ||
      performance.now() - time < 42
    )
      return
    const ratio = Math.min(
      1,
      720 / Math.max(video.videoWidth, video.videoHeight),
    )
    const w = Math.round(video.videoWidth * ratio),
      h = Math.round(video.videoHeight * ratio)
    if (!w || !h) return
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w
      canvas.height = h
    }
    ctx.drawImage(video, 0, 0, w, h)
    const frame = ctx.getImageData(0, 0, w, h)
    time = performance.now()
    lastFrame = video.currentTime
    busy = true
    const id = version
    const camera = eye(w, h, project)
    worker.onmessage = ({ data }) => {
      busy = false
      if (data.error) return fail()
      if (id !== version || !settings.hands || !current || document.hidden)
        return
      observe(regions(data.hands))
      if (clear < 5) {
        clear = data.hands.length ? 0 : clear + 1
        if (clear < 5) {
          status('Clear mat for hand masking…')
          redraw()
          return
        }
      }
      if (!data.hands.length && held >= 0 && ++missing < 3) return
      if (data.hands.length) missing = 0
      pose = control.step(
        data.hands.map((hand: Point[]) =>
          fingertip(hand, w / h, inverse, camera),
        ),
        current.objects,
        camera,
      )
      if (held >= 0 && pose.id !== held) {
        const height = current.objects[held]?.lift
        if (height) drop = { id: held, time: performance.now(), height }
      }
      held = pose.id
      if (held === drop?.id) drop = undefined
      if (pose.delta && pose.id >= 0) settings.adjust?.(pose.id, pose.delta)
      status(
        pose.dual
          ? 'Twist or spread'
          : pose.id >= 0
            ? 'Grabbed · ' +
              Math.round(pose.delta?.lift ?? current.objects[pose.id].lift) +
              ' mm up'
            : pose.fingers.length
              ? 'Pinch over the base'
              : 'Show hands above mat',
      )
      redraw()
    }
    worker.postMessage({ frame, time }, [frame.data.buffer])
  }
  function draw(
    c: CanvasRenderingContext2D,
    b: { left: number; top: number; width: number; height: number },
    project: MapPoint,
  ) {
    if (!pose || !current) return
    const point = (p: Point) => {
      const q = project({ x: (p.x + 33.5) / 247, y: (p.y + 10) / 160 })
      return { x: b.left + q.x * b.width, y: b.top + q.y * b.height }
    }
    c.save()
    c.shadowColor = '#000'
    c.shadowBlur = 4
    c.lineWidth = 2
    const closed = pose.fingers.filter((f) => f.closed)
    if (closed.length === 2 && pose.dual) {
      const [a, z] = closed.map(point)
      c.strokeStyle = '#c5ff51'
      c.beginPath()
      c.moveTo(a.x, a.y)
      c.lineTo(z.x, z.y)
      c.stroke()
    }
    for (const [i, o] of current.objects.entries()) {
      if (
        i === pose.id ||
        pose?.fingers.some((f) => Math.hypot(f.x - o.x, f.y - o.y) < 18)
      )
        continue
      const p = point(o)
      c.strokeStyle = i === pose.id ? '#c5ff51' : '#fff'
      c.beginPath()
      c.arc(p.x, p.y, 6, 0, 2 * Math.PI)
      c.stroke()
    }
    for (const f of pose.fingers) {
      if (f.closed && pose.id >= 0 && !pose.dual) continue
      const p = point(f)
      c.strokeStyle = c.fillStyle = f.closed ? '#c5ff51' : '#5ee8ff'
      c.beginPath()
      c.arc(p.x, p.y, f.closed ? 10 : 15, 0, 2 * Math.PI)
      c.stroke()
      c.beginPath()
      c.arc(p.x, p.y, 3, 0, 2 * Math.PI)
      c.fill()
    }
    c.restore()
  }
  return { tick, stop, draw }
}
