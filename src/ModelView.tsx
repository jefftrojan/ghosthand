import { useRef, useEffect, useState } from 'react'
import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import {
  Move,
  Rotate3D,
  Scaling,
  Orbit,
  Scan,
  RotateCcw,
  Plus,
  Minus,
} from 'lucide-react'
import { Assembly, lighting, dispose } from './solids'
import { clip, part, type Design, type Part } from './forge-model'
import './model.css'
type Props = {
  d: Design
  index: number
  pick: (n: number) => void
  change: (n: number, o: Part) => void
  finish: () => void
  locked: boolean
}
export default function ModelView(props: Props) {
  const [mode, choose] = useState('move'),
    [error, fail] = useState(false)
  const container = useRef<HTMLDivElement>(null),
    latest = useRef({ ...props, mode }),
    commands = useRef<(key: string) => void>(() => {})
  latest.current = { ...props, mode }
  useEffect(() => {
    const el = container.current!
    let gl: T.WebGLRenderer
    try {
      gl = new T.WebGLRenderer({ antialias: true, alpha: true })
    } catch {
      fail(true)
      return
    }
    gl.setPixelRatio(Math.min(devicePixelRatio, 2))
    gl.shadowMap.enabled = true
    gl.shadowMap.type = T.PCFSoftShadowMap
    const canvas = gl.domElement
    canvas.setAttribute('aria-label', '3D workspace')
    el.appendChild(canvas)
    const scene = new T.Scene(),
      camera = new T.PerspectiveCamera(35, 1, 1, 1800)
    camera.up.set(0, 0, 1)
    const controls = new OrbitControls(camera, canvas)
    controls.enablePan = false
    controls.minDistance = 54
    controls.maxDistance = 620
    controls.maxPolarAngle = Math.PI * 0.485
    controls.target.set(0, 0, 10)
    const key = lighting(scene)
    key.castShadow = true
    key.shadow.mapSize.set(1024, 1024)
    Object.assign(key.shadow.camera, {
      left: -144,
      right: 144,
      top: 144,
      bottom: -144,
      near: 2,
      far: 500,
    })
    key.shadow.normalBias = 0.12
    key.shadow.bias = -0.0002
    const floor = new T.Mesh(
      new T.BoxGeometry(180, 140, 2),
      new T.MeshStandardMaterial({ color: 0xd5dfe3, roughness: 0.88 }),
    )
    floor.position.z = -1.02
    floor.receiveShadow = true
    scene.add(floor)
    const points: T.Vector3[] = []
    for (let i = -9; i <= 9; i++)
      points.push(new T.Vector3(10 * i, -70, 0), new T.Vector3(10 * i, 70, 0))
    for (let i = -7; i <= 7; i++)
      points.push(new T.Vector3(-90, 10 * i, 0), new T.Vector3(90, 10 * i, 0))
    const grid = new T.LineSegments(
      new T.BufferGeometry().setFromPoints(points),
      new T.LineBasicMaterial({
        color: 0x8da9b7,
        transparent: true,
        opacity: 0.48,
      }),
    )
    scene.add(grid)
    const model = new Assembly()
    scene.add(model.group)
    const outline = new T.Box3Helper(new T.Box3(), 0x1462ed)
    scene.add(outline)
    const ray = new T.Raycaster(),
      plane = new T.Plane(new T.Vector3(0, 0, 1), 0)
    function cast(e: PointerEvent) {
      const r = canvas.getBoundingClientRect()
      ray.setFromCamera(
        new T.Vector2(
          ((e.clientX - r.left) / r.width) * 2 - 1,
          1 - ((e.clientY - r.top) / r.height) * 2,
        ),
        camera,
      )
      return ray.ray.intersectPlane(plane, new T.Vector3())
    }
    let frame = 0
    const labels = document.createElement('div')
    labels.className = 'partLabels'
    el.appendChild(labels)
    function render() {
      frame = 0
      gl.render(scene, camera)
      const { d } = latest.current
      labels.replaceChildren()
      if (!d.labels) return
      for (const [i, g] of model.group.children.entries()) {
        const p = new T.Vector3().setFromMatrixPosition(g.matrixWorld)
        p.z += d.objects[i].depth / 2 + 7
        p.project(camera)
        const label = document.createElement('span')
        label.textContent = d.objects[i].name
        label.style.left = (p.x + 1) * 50 + '%'
        label.style.top = clip((1 - p.y) * 50, 9, 97) + '%'
        labels.appendChild(label)
      }
    }
    function draw() {
      if (!frame) frame = requestAnimationFrame(render)
    }
    function resize() {
      const w = el.clientWidth,
        h = el.clientHeight
      if (!w || !h) return
      gl.setSize(w, h)
      camera.aspect = w / h
      camera.updateProjectionMatrix()
      draw()
    }
    const observer = new ResizeObserver(resize)
    observer.observe(el)
    resize()
    controls.addEventListener('change', draw)
    commands.current = (key) => {
      const { d, index } = latest.current
      if (key === 'update') {
        model.update(d)
        const target = model.group.children[index]
        outline.visible = !!target
        if (target) outline.box.setFromObject(target, true).expandByScalar(0.7)
      } else if (key === 'home' || key === 'top') {
        controls.target.set(0, 0, 10)
        camera.position.set(
          ...((key === 'top' ? [0, -0.01, 272] : [112, -225, 216]) as [
            number,
            number,
            number,
          ]),
        )
        controls.update()
      } else if (key === 'focus') {
        const g = model.group.children[index]
        if (g) {
          const b = new T.Box3().setFromObject(g, true),
            center = b.getCenter(new T.Vector3()),
            v = camera.position.clone().sub(controls.target).normalize()
          camera.position
            .copy(center)
            .addScaledVector(
              v,
              Math.max(60, b.getSize(new T.Vector3()).length() * 1.65),
            )
          controls.target.copy(center)
          controls.update()
        }
      } else {
        camera.position
          .sub(controls.target)
          .multiplyScalar(key === 'in' ? 0.83 : 1.2)
          .add(controls.target)
        controls.update()
      }
      draw()
    }
    commands.current('home')
    commands.current('update')
    let drag:
      | {
          id: number
          i: number
          start: T.Vector3
          px: number
          py: number
          o: Part
          mode: string
        }
      | undefined
    function down(e: PointerEvent) {
      if (drag || latest.current.locked || e.button !== 0) return
      const point = cast(e)
      if (!point || latest.current.mode === 'orbit') return
      const hit = ray.intersectObjects(model.group.children, true)[0]
      if (!hit) return
      let g = hit.object
      while (g.parent && g.parent !== model.group) g = g.parent
      const i = g.userData.index
      if (i === undefined) return
      latest.current.pick(i)
      controls.enabled = false
      canvas.setPointerCapture(e.pointerId)
      drag = {
        i,
        id: e.pointerId,
        start: point,
        px: e.clientX,
        py: e.clientY,
        o: latest.current.d.objects[i],
        mode: latest.current.mode,
      }
      e.stopImmediatePropagation()
    }
    function move(e: PointerEvent) {
      if (!drag || drag.id !== e.pointerId) return
      const { i, o, start, px, py, mode } = drag
      const dx = e.clientX - px,
        dy = e.clientY - py
      let delta: Partial<Part>
      if (mode === 'rotate')
        delta = {
          rotate: (o.rotate + dx * 0.65) % 360,
          tilt: (o.tilt + dy * 0.55) % 360,
        }
      else if (mode === 'scale') {
        const k = clip(
          Math.exp((dx - dy) / 185),
          Math.max(4 / o.w, 4 / o.h),
          Math.min(136 / o.w, 136 / o.h, 120 / o.depth),
        )
        delta = { w: o.w * k, h: o.h * k, depth: o.depth * k, bore: o.bore * k }
      } else {
        const p = cast(e)
        if (!p) return
        delta = { x: o.x + p.x - start.x, y: o.y - p.y + start.y }
      }
      latest.current.change(i, part({ ...o, ...delta }))
    }
    function up(e: PointerEvent) {
      if (!drag || e.pointerId !== drag.id) return
      drag = undefined
      controls.enabled = true
      latest.current.finish()
    }
    canvas.addEventListener('pointerdown', down, true)
    canvas.addEventListener('pointermove', move)
    canvas.addEventListener('pointerup', up)
    canvas.addEventListener('pointercancel', up)
    canvas.addEventListener('lostpointercapture', up)
    return () => {
      observer.disconnect()
      controls.dispose()
      cancelAnimationFrame(frame)
      dispose(scene)
      key.shadow.dispose()
      gl.dispose()
      gl.forceContextLoss()
      canvas.remove()
      labels.remove()
      commands.current = () => {}
    }
  }, [])
  useEffect(() => commands.current('update'), [props.d, props.index])
  return (
    <div className="modelView">
      <div className="modelTools">
        {(
          [
            ['move', 'Move', Move],
            ['rotate', 'Rotate', Rotate3D],
            ['scale', 'Resize', Scaling],
            ['orbit', 'Orbit', Orbit],
          ] as const
        ).map(([k, label, Icon]) => (
          <button key={k} aria-pressed={mode === k} onClick={() => choose(k)}>
            <Icon />
            {label}
          </button>
        ))}
        <button
          title="Top view"
          aria-label="Top view"
          onClick={() => commands.current('top')}
        >
          <Scan />
        </button>
        <button
          aria-label="Reset view"
          title="Reset view"
          onClick={() => commands.current('home')}
        >
          <RotateCcw />
        </button>
      </div>
      <div ref={container} className="modelCanvas">
        {error && (
          <p>
            WebGL 2 is unavailable. Switch to 2D or enable hardware
            acceleration.
          </p>
        )}
        <div className="viewActions">
          <button
            title="Zoom in"
            aria-label="Zoom in"
            onClick={() => commands.current('in')}
          >
            <Plus />
          </button>
          <button
            title="Zoom out"
            aria-label="Zoom out"
            onClick={() => commands.current('out')}
          >
            <Minus />
          </button>
          <button onClick={() => commands.current('focus')}>Focus</button>
        </div>
      </div>
      <small>
        {mode === 'move'
          ? 'Drag a model to place it.'
          : mode === 'rotate'
            ? 'Drag horizontally to turn, vertically to tilt.'
            : mode === 'scale'
              ? 'Drag up or right to enlarge.'
              : 'Drag to look around. Pinch or scroll to zoom.'}{' '}
        {mode !== 'orbit' && 'Drag the background to orbit.'}
      </small>
    </div>
  )
}
