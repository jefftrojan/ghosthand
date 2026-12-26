import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import type { Design, Part, Solid } from './forge-model'
import type { Point } from './geometry'
import { cameraAxes } from './depth'
const rad = Math.PI / 180,
  steel = '#8093a8',
  ink = '#233047',
  ivory = '#fff9e6'
export function dispose(node: T.Object3D) {
  node.traverse((child) => {
    if (
      child instanceof T.Mesh ||
      child instanceof T.Line ||
      child instanceof T.Sprite
    ) {
      child.geometry?.dispose()
      for (const m of Array.isArray(child.material)
        ? child.material
        : [child.material]) {
        m.map?.dispose()
        m.dispose()
      }
    }
  })
}
function solidGeometry(k: Solid[0]) {
  if (k === 'box') return new RoundedBoxGeometry(1, 1, 1, 1, 0.055)
  if (k === 'sphere') return new T.SphereGeometry(0.5, 24, 16)
  if (k === 'cylinder')
    return new T.CylinderGeometry(0.5, 0.5, 1, 36).rotateX(Math.PI / 2)
  if (k === 'cone' || k === 'pyramid')
    return new T.ConeGeometry(0.5, 1, k === 'cone' ? 40 : 4).rotateX(
      Math.PI / 2,
    )
  if (k === 'torus')
    return new T.TorusGeometry(0.385, 0.115, 12, 36).scale(1, 1, 1 / 0.23)
  if (k === 'capsule')
    return new T.CapsuleGeometry(0.5, 1, 6, 24)
      .scale(1, 0.5, 1)
      .rotateX(Math.PI / 2)
  const shape = new T.Shape()
  shape.moveTo(-0.5, -0.5)
  shape.lineTo(0.5, -0.5)
  shape.lineTo(-0.5, 0.5)
  shape.closePath()
  return new T.ExtrudeGeometry(shape, { depth: 1, bevelEnabled: false })
    .center()
    .rotateX(Math.PI / 2)
}
function disk(o: Part) {
  const gear = o.kind === 'gear',
    nut = o.kind === 'nut',
    count = gear
      ? o.count
      : nut
        ? 6
        : o.kind === 'polygon'
          ? o.count
          : o.kind === 'triangle'
            ? 3
            : 64
  const shape = new T.Shape()
  for (let i = 0; i < count; i++) {
    const profile = gear
      ? [
          [0, (0.5 * (o.count - 2.4)) / (o.count + 2)],
          [0.14, 0.5],
          [0.45, 0.5],
          [0.59, (0.5 * (o.count - 2.4)) / (o.count + 2)],
        ]
      : [[0, 0.5]]
    for (const [phase, r] of profile) {
      const a = ((i + phase) * 2 * Math.PI) / count
      if (!i && !phase) shape.moveTo(r * Math.cos(a), r * Math.sin(a))
      else shape.lineTo(r * Math.cos(a), r * Math.sin(a))
    }
  }
  shape.closePath()
  if (
    o.bore &&
    ['nut', 'washer', 'gear', 'wheel', 'bearing', 'pulley'].includes(o.kind)
  ) {
    const hole = new T.Path()
    hole.absarc(0, 0, Math.min(0.28, o.bore / (2 * o.w)), 0, Math.PI * 2, true)
    shape.holes.push(hole)
  }
  return new T.ExtrudeGeometry(shape, {
    depth: 1,
    curveSegments: 20,
    bevelEnabled: true,
    bevelSize: 0.003,
    bevelThickness: 0.035,
    bevelSegments: 2,
  }).center()
}
function components(o: Part) {
  const node = new T.Group()
  function add(
    g: T.BufferGeometry,
    color: string,
    x = 0,
    y = 0,
    z = 0,
    w = 1,
    h = 1,
    d = 1,
    rx = 0,
    ry = 0,
    rz = 0,
  ) {
    const mesh = new T.Mesh(
      g,
      new T.MeshStandardMaterial({
        color,
        metalness: color === steel ? 0.52 : 0.14,
        roughness: 0.47,
      }),
    )
    mesh.position.set(x, y, z)
    mesh.scale.set(w, h, d)
    mesh.rotation.set(rx * rad, ry * rad, rz * rad, 'ZYX')
    mesh.castShadow = mesh.receiveShadow = true
    node.add(mesh)
  }
  const box = (
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    c: string,
  ) => add(solidGeometry('box'), c, x, y, z, w, h, d)
  const k = o.kind,
    c = o.color
  if (o.solids.length) {
    for (const [kind, x, y, z, w, h, t, color, rx, ry, rz] of o.solids)
      add(solidGeometry(kind), color, x, y, z, w, h, t, rx, ry, rz)
  } else if (
    [
      'gear',
      'circle',
      'wheel',
      'bearing',
      'nut',
      'pulley',
      'washer',
      'triangle',
      'polygon',
    ].includes(k)
  ) {
    add(disk(o), c)
    if (k === 'gear' || k === 'wheel' || k === 'bearing') {
      const outer = Math.min(0.75, Math.max(0.36, o.bore / o.w + 0.15))
      const inner = Math.min(0.91, o.bore / o.w / outer)
      const shape = new T.Shape()
      shape.absarc(0, 0, 0.5, 0, Math.PI * 2, false)
      if (inner) {
        const hole = new T.Path()
        hole.absarc(0, 0, inner / 2, 0, Math.PI * 2, true)
        shape.holes.push(hole)
      }
      add(
        new T.ExtrudeGeometry(shape, {
          depth: 1.22,
          bevelEnabled: false,
        }).center(),
        steel,
        0,
        0,
        0,
        outer,
        outer,
      )
    }
  } else if (k === 'spring') {
    const pts = Array.from(
      { length: o.count * 16 + 1 },
      (_, i) =>
        new T.Vector3(
          i / (o.count * 16),
          0.19 * Math.cos((i * Math.PI) / 8),
          0.19 * Math.sin((i * Math.PI) / 8),
        ),
    )
    add(
      new T.TubeGeometry(
        new T.CatmullRomCurve3(pts),
        pts.length,
        0.022,
        8,
        false,
      ),
      c,
    )
  } else if (k === 'chair' || k === 'table' || k === 'sofa' || k === 'bed') {
    const seat = k === 'table' ? 42 : 19
    box(0, 0, seat, 60, 45, k === 'sofa' ? 14 : 6, c)
    for (const x of [-26, 26])
      for (const y of [-18, 18]) box(x, y, seat / 2, 4, 4, seat, ink)
    if (k !== 'table') box(0, 20, seat + 10, 60, 6, 26, c)
    if (k === 'sofa' || k === 'bed')
      for (const x of [-14, 14])
        box(
          x,
          k === 'bed' ? 11 : -2,
          seat + 8,
          26,
          k === 'bed' ? 11 : 32,
          5,
          ivory,
        )
  } else if (['chip', 'controller', 'breadboard'].includes(k)) {
    box(0, 0, 1, 65, 42, 3, c)
    for (const y of [-17, 17])
      for (let i = 0; i < 12; i++) box(i * 5 - 27.5, y, 4, 3, 6, 3, ink)
    if (k !== 'breadboard') {
      box(6, 0, 4, 26, 14, 5, ink)
      box(-26, 2, 5, 13, 17, 9, steel)
      add(solidGeometry('cylinder'), '#ec573d', 25, 7, 4, 7, 7, 4)
    }
  } else if (k === 'led') {
    add(solidGeometry('sphere'), c, 0, 0, 9, 12, 12, 12)
    add(solidGeometry('cylinder'), c, 0, 0, 5, 12, 12, 9)
    for (const x of [-3, 3]) box(x, 0, -9, 1, 1, 20, steel)
  } else if (k === 'resistor' || k === 'battery') {
    add(solidGeometry('cylinder'), c, 0, 0, 0, 11, 11, 24, 0, 90)
    add(solidGeometry('cylinder'), steel, 0, 0, 0, 1, 1, 40, 0, 90)
    for (const x of [-7, -3, 3, 7])
      add(solidGeometry('cylinder'), ink, x, 0, 0, 11.4, 11.4, 1.6, 0, 90)
  } else if (k === 'custom' && o.parts.length) {
    o.parts.forEach(({ kind, color, coords: [x, y, w, h] }, i) =>
      add(
        solidGeometry(kind === 'ellipse' ? 'sphere' : 'box'),
        color,
        x + w / 2,
        -y - h / 2,
        i,
        Math.max(w, 0.1),
        Math.max(h, 0.1),
        4,
      ),
    )
  } else box(0, 0, 0, 1, 1, 1, c)
  const bounds = new T.Box3().setFromObject(node, true)
  node.position.sub(bounds.getCenter(new T.Vector3()))
  const scaled = new T.Group()
  scaled.add(node)
  scaled.userData.dim = bounds.getSize(new T.Vector3())
  return scaled
}
export class Assembly {
  group = new T.Group()
  keys: string[] = []
  update(d: Design) {
    while (this.group.children.length > d.objects.length) {
      const g = this.group.children.at(-1)!
      dispose(g)
      g.removeFromParent()
      this.keys.pop()
    }
    d.objects.forEach((o, i) => {
      const key = JSON.stringify([
        o.kind,
        o.color,
        o.solids,
        o.parts,
        o.count,
        o.bore / o.w,
      ])
      let holder = this.group.children[i] as T.Group
      if (!holder) {
        holder = new T.Group()
        holder.userData.index = i
        this.group.add(holder)
      }
      if (this.keys[i] !== key) {
        dispose(holder)
        holder.clear()
        holder.add(components(o))
        this.keys[i] = key
      }
      holder.name = o.name
      const model = holder.children[0],
        s = model.userData.dim as T.Vector3
      model.scale.set(o.w / s.x, o.h / s.y, o.depth / s.z)
      holder.rotation.set(o.tilt * rad, o.roll * rad, -o.rotate * rad, 'ZYX')
      holder.position.set(o.x - 90, 70 - o.y, 0)
      holder.updateWorldMatrix(true, true)
      const box = new T.Box3().setFromObject(holder, true)
      holder.position.z = o.lift - box.min.z
      holder.updateWorldMatrix(true, true)
    })
  }
  dispose() {
    dispose(this.group)
    this.group.clear()
    this.keys = []
  }
}
export function lighting(scene: T.Scene) {
  scene.add(new T.HemisphereLight(0xffffff, 0xabb8dc, 1.7))
  const key = new T.DirectionalLight(0xfff4de, 2.35)
  key.position.set(-65, -95, 170)
  scene.add(key)
  const back = new T.DirectionalLight(0xddefff, 1.45)
  back.position.set(50, 80, 80)
  scene.add(back)
  return key
}
export async function exportGLB(d: Design) {
  const { GLTFExporter } =
    await import('three/addons/exporters/GLTFExporter.js')
  const model = new Assembly()
  model.update(d)
  model.group.scale.setScalar(0.001)
  model.group.rotation.x = -Math.PI / 2
  try {
    const bytes = (await new GLTFExporter().parseAsync(model.group, {
      binary: true,
    })) as ArrayBuffer
    const url = URL.createObjectURL(
      new Blob([bytes], { type: 'model/gltf-binary' }),
    )
    const a = document.createElement('a')
    a.download = 'GhostHand.glb'
    a.href = url
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 6000)
  } finally {
    model.dispose()
  }
}
// Recover the two ground axes exactly from the observed markers. Infer the
// third axis with a centered pinhole-camera approximation (no phone intrinsics).
export function cameraMatrix(
  w: number,
  h: number,
  project: (p: Point) => Point,
) {
  const { a, b, u, c, d, v, g, j, f, z } = cameraAxes(w, h, project)
  // clip.w is perspective depth relative to the mat center
  return new T.Matrix4().set(
    (2 * a) / w,
    (2 * b) / w,
    (2 * z.x * f) / w,
    (2 * u) / w,
    (2 * c) / h,
    (2 * d) / h,
    (2 * z.y * f) / h,
    (2 * v) / h,
    g,
    j,
    z.z,
    0.5,
    g,
    j,
    z.z,
    1,
  )
}
export function trackedRenderer() {
  const gl = new T.WebGLRenderer({
    alpha: true,
    antialias: true,
    preserveDrawingBuffer: true,
  })
  const scene = new T.Scene(),
    camera = new T.Camera(),
    assembly = new Assembly()
  lighting(scene)
  scene.add(assembly.group)
  const focus = new T.Box3Helper(new T.Box3(), 0xffb129)
  scene.add(focus)
  let previous: Design | undefined
  function draw(
    d: Design,
    c: CanvasRenderingContext2D,
    b: { left: number; top: number; width: number; height: number },
    project?: (p: Point) => Point,
  ) {
    if (d !== previous) {
      assembly.update(d)
      previous = d
      const target = assembly.group.children[d.steps[d.step]?.focus]
      focus.visible = !!target
      if (target) focus.box.setFromObject(target, true)
    }
    const scale = Math.min(1.6, 1200 / Math.max(b.width, b.height))
    const W = Math.round(b.width * scale),
      H = Math.round(b.height * scale)
    if (!W || !H) return
    if (gl.domElement.width !== W || gl.domElement.height !== H)
      gl.setSize(W, H, false)
    if (project)
      camera.projectionMatrix.copy(cameraMatrix(b.width, b.height, project))
    else {
      const s = Math.min(b.width / 180, b.height / 145) * 0.76
      camera.projectionMatrix.set(
        (2 * s) / b.width,
        0,
        0,
        0,
        0,
        (1.65 * s) / b.height,
        (1.12 * s) / b.height,
        -0.12,
        0,
        0.002,
        -0.003,
        0,
        0,
        0,
        0,
        1,
      )
    }
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
    gl.render(scene, camera)
    c.drawImage(gl.domElement, b.left, b.top, b.width, b.height)
  }
  return {
    draw,
    stop() {
      assembly.dispose()
      focus.dispose()
      gl.dispose()
      gl.forceContextLoss()
    },
  }
}
