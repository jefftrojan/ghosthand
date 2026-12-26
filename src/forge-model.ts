export const kinds = [
  'gear',
  'wheel',
  'pulley',
  'spring',
  'bearing',
  'bracket',
  'washer',
  'plate',
  'nut',
  'resistor',
  'led',
  'chip',
  'battery',
  'breadboard',
  'controller',
  'wire',
  'sofa',
  'table',
  'chair',
  'bed',
  'wall',
  'door',
  'window',
  'triangle',
  'circle',
  'rectangle',
  'polygon',
  'axes',
  'angle',
  'vector',
  'custom',
] as const
export type Shape = (typeof kinds)[number]
export type Primitive = {
  kind: 'rect' | 'ellipse' | 'line' | 'polygon'
  coords: number[]
  color: string
}
export const solids = [
  'box',
  'sphere',
  'cone',
  'cylinder',
  'torus',
  'pyramid',
  'wedge',
  'capsule',
] as const
export type Solid = [
  (typeof solids)[number],
  number,
  number,
  number,
  number,
  number,
  number,
  string,
  number,
  number,
  number,
]
export type Part = {
  solids: Solid[]
  depth: number
  tilt: number
  roll: number
  lift: number

  kind: Shape
  name: string
  x: number
  y: number
  w: number
  h: number
  rotate: number
  color: string
  count: number
  bore: number
  parts: Primitive[]
}
export type Design = {
  spatial: boolean
  title: string
  objects: Part[]
  steps: { text: string; focus: number }[]
  step: number
  visible: boolean
  labels: boolean
}
export const colors = [
  '#168b82',
  '#ec6d45',
  '#397cde',
  '#ecab2b',
  '#8961cf',
  '#37435b',
  '#ce4258',
  '#78a641',
]
export const clip = (n: number, a: number, b: number) =>
  Math.max(a, Math.min(n, b))
const num = (n: unknown, def: number, min: number, max: number) =>
  typeof n === 'number' && Number.isFinite(n) ? clip(n, min, max) : def
export const cleanText = (v: unknown, len: number) =>
  typeof v === 'string'
    ? v
        .replace(/[\x00-\x1f<>]/g, ' ')
        .trim()
        .slice(0, len)
    : ''
const color = (v: unknown, i: number) =>
  typeof v === 'string' && /^#[a-f0-9]{6}$/i.test(v)
    ? v
    : colors[i % colors.length]
export function size(p: Part) {
  const a = (p.rotate * Math.PI) / 180,
    c = Math.abs(Math.cos(a)),
    s = Math.abs(Math.sin(a))
  return [p.w * c + p.h * s, p.h * c + p.w * s]
}
export function clampPart(p: Part) {
  const [x, y] = size(p)
  const factor = Math.min(1, 180 / x, 140 / y)
  return {
    ...p,
    w: p.w * factor,
    h: p.h * factor,
    x: clip(p.x, (x * factor) / 2, 180 - (x * factor) / 2),
    y: clip(p.y, (y * factor) / 2, 140 - (y * factor) / 2),
  }
}
export function part(raw: any, i = 0): Part {
  const kind: Shape = kinds.includes(raw?.kind) ? raw.kind : 'custom'
  const round = [
    'gear',
    'wheel',
    'pulley',
    'circle',
    'bearing',
    'washer',
    'nut',
    'polygon',
  ].includes(kind)
  const w = num(raw?.w, 36, 4, round ? 136 : 180),
    h = round ? w : num(raw?.h, 25, 4, 140)
  const parts: Primitive[] = []
  if (kind === 'custom' && Array.isArray(raw?.parts))
    for (const a of raw.parts.slice(0, 24)) {
      if (
        !['rect', 'ellipse', 'line', 'polygon'].includes(a?.kind) ||
        !Array.isArray(a.coords) ||
        a.coords.length > 32 ||
        a.coords.length % 2 ||
        a.coords.length < (a.kind === 'polygon' ? 6 : 4) ||
        !a.coords.every(Number.isFinite)
      )
        continue
      parts.push({
        kind: a.kind,
        color: color(a.color, i),
        coords: a.coords.map((v: number) => clip(v, 0, 100)),
      })
    }
  const blocks: Solid[] = []
  if (Array.isArray(raw?.solids))
    for (const b of raw.solids.slice(0, 32)) {
      if (
        !Array.isArray(b) ||
        !solids.includes(b[0]) ||
        b.length < 8 ||
        !b.slice(1, 7).every(Number.isFinite)
      )
        continue
      blocks.push([
        b[0],
        ...b.slice(1, 4).map((n) => clip(n, -100, 100)),
        ...b.slice(4, 7).map((n) => clip(n, 0.5, 180)),
        color(b[7], i),
        num(b[8], 0, -360, 360),
        num(b[9], 0, -360, 360),
        num(b[10], 0, -360, 360),
      ] as Solid)
    }
  const gear = kind === 'gear'
  const depth = gear
    ? w * 0.17
    : ['wheel', 'nut', 'bearing', 'spring', 'pulley'].includes(kind)
      ? w * 0.32
      : ['chair', 'sofa', 'bed', 'table', 'battery'].includes(kind)
        ? h * 0.72
        : Math.min(w, h) * 0.25
  return clampPart({
    solids: blocks,
    depth: num(raw?.depth, clip(depth, 1, 75), 0.5, 120),
    tilt: num(raw?.tilt, 0, -360, 360),
    roll: num(raw?.roll, 0, -360, 360),
    lift: num(raw?.lift, 0, 0, 80),
    kind,
    name: cleanText(raw?.name, 34) || kind,
    w,
    h,
    x: num(raw?.x, 90, 0, 180),
    y: num(raw?.y, 70, 0, 140),
    rotate: num(raw?.rotate, 0, -360, 360),
    color: color(raw?.color, i),
    count: Math.round(
      num(
        raw?.count,
        gear ? 24 : kind === 'angle' ? 45 : 6,
        gear ? 6 : 3,
        kind === 'angle' ? 179 : kind === 'polygon' ? 24 : 80,
      ),
    ),
    bore: num(raw?.bore, Math.min(6, w * 0.2), 0, w * 0.65),
    parts,
  })
}
export function design(raw: any): Design {
  const objects: Part[] = Array.isArray(raw?.objects)
    ? raw.objects.slice(0, 24).map((v: any, i: number) => part(v, i))
    : []
  const steps: Design['steps'] = []
  if (Array.isArray(raw?.steps) && objects.length)
    for (const s of raw.steps.slice(0, 10)) {
      const text = cleanText(s?.text, 200)
      if (text)
        steps.push({
          text,
          focus: Math.round(num(s?.focus, 0, 0, objects.length - 1)),
        })
    }
  return {
    spatial: raw?.spatial === true,
    title: cleanText(raw?.title, 70) || 'Untitled workspace',
    objects,
    steps,
    step: Math.round(num(raw?.step, -1, -1, steps.length - 1)),
    visible: raw?.visible !== false,
    labels: raw?.labels !== false,
  }
}
export const ideas = [
  ['Mechanics', 'Two meshing gears with 30 and 15 teeth. Explain their ratio.'],
  ['Electronics', 'An Arduino traffic light with red, amber and green LEDs'],
  ['Architecture', 'A small bedroom with a desk and a reading corner at 1:50'],
  ['Mathematics', 'A right triangle, its angle and a coordinate plane'],
]
export function starter(prompt: string): Design {
  const t = prompt.toLowerCase()
  if (/gear|mechan|transmission|cog/.test(t)) {
    const pair = t.match(/(\d+)\s*(?:and|&|:|,)\s*(\d+)\s*(?:teeth|tooth)/)
    const ns = pair
      ? pair.slice(1).map((n) => clip(+n, 6, 80))
      : Array.from(t.matchAll(/(\d+)\s*[- ]?(?:tooth|teeth)/g), (m) =>
          clip(+m[1], 6, 80),
        )
    const a = ns[0] || 30,
      b = ns[1] || 15,
      m = Math.min(2, 142 / (a + b + 2)),
      sep = (m * (a + b)) / 2
    return design({
      title: 'Gear ratio · ' + a + ' : ' + b,
      objects: [
        {
          kind: 'gear',
          name: 'Driver · ' + a + ' teeth',
          count: a,
          w: (a + 2) * m,
          x: 90 - (b * m) / 2,
          y: 66,
        },
        {
          kind: 'gear',
          name: 'Driven · ' + b + ' teeth',
          count: b,
          w: (b + 2) * m,
          x: 90 - (b * m) / 2 + sep,
          y: 66,
          rotate: b % 2 ? 0 : 180 / b,
        },
      ],
      steps: [
        {
          text: 'Identify the driver and count its ' + a + ' teeth.',
          focus: 0,
        },
        {
          text: 'Trace the point where both gears meet. The second gear turns in the opposite direction.',
          focus: 1,
        },
        {
          text:
            'For one turn of the driver, the driven gear turns ' +
            Number((a / b).toFixed(2)) +
            ' times.',
          focus: 1,
        },
      ],
    })
  }
  if (
    !/circuit|arduino|electr|led|traffic|room|house|floor|architect|furniture|bedroom|math|triang|angle|coordinate|graph|wheel|spring|bearing/.test(
      t,
    )
  ) {
    return design({ title: prompt, objects: [] })
  }
  const list: (string | number)[][] = /circuit|arduino|electr|led|traffic/.test(
    t,
  )
    ? [
        ['controller', 'Controller', 38, 63, 53, 38],
        ['breadboard', 'Breadboard', 114, 83, 88, 38],
        ['led', 'Red', 89, 32, 14, 24, '#db4343'],
        ['led', 'Amber', 114, 32, 14, 24, '#efa82d'],
        ['led', 'Green', 139, 32, 14, 24, '#199856'],
        ['resistor', 'Resistor', 38, 106, 33, 9],
      ]
    : /room|house|floor|architect|furniture|bedroom/.test(t)
      ? [
          ['bed', 'Bed', 40, 44, 32, 40],
          ['table', 'Desk', 127, 35, 34, 16],
          ['chair', 'Chair', 127, 61, 12, 12],
          ['sofa', 'Reading corner', 108, 104, 52, 20],
          ['door', 'Door', 29, 110, 22, 22],
        ]
      : /math|triang|angle|coordinate|graph/.test(t)
        ? [
            ['triangle', 'Right triangle', 44, 42, 50, 40],
            ['angle', '45 degrees', 43, 102, 40, 35],
            ['axes', 'XY plane', 127, 65, 60, 62],
          ]
        : [
            ['wheel', 'Wheel', 42, 55, 50, 50],
            ['spring', 'Spring', 120, 49, 55, 18],
            ['bearing', 'Bearing', 123, 100, 32, 32],
          ]
  return design({
    title: prompt,
    objects: list.map(([kind, name, x, y, w, h, color]) => ({
      kind,
      name,
      x,
      y,
      w,
      h,
      color,
    })),
    steps: list.map(([, name], i) => ({
      focus: i,
      text:
        'Locate the ' +
        String(name).toLowerCase() +
        ' and explain its position relative to the other pieces.',
    })),
  })
}
export function localObject(text: string) {
  const s = text.toLowerCase()
  const kind = kinds.find((k) => s.includes(k)) || 'custom'
  const count = s.match(/(\d+)\s*[- ]?(?:tooth|teeth|sides|spokes|degrees)/)
  const bore = s.match(/(\d+)\s*mm\s*(?:bore|center hole)/)
  const width = s.match(/(\d+)\s*mm\s*(?:diameter|wide)/)
  const hue = Object.entries({
    blue: '#397cde',
    green: '#168b82',
    red: '#ce4258',
    orange: '#ec6d45',
    yellow: '#ecab2b',
  }).find(([name]) => s.includes(name))?.[1]
  return part({
    kind,
    name: text,
    count: count ? +count[1] : undefined,
    w: width ? +width[1] : undefined,
    bore: bore ? +bore[1] : undefined,
    color: hue,
  })
}

// Explicit numeric constraints in a single-object request take priority over
// the model's suggested values, including numbers in a previous board title.
export function constrainObject(p: Part, request: string) {
  const s = request.toLowerCase()
  const named = localObject(s)
  const kind = /\bgears?\b/.test(s) ? 'gear' : p.kind
  const numeric = s.match(
    /(\d+)\s*[- ]?(?:tooth|teeth|sides|spokes|degrees|coils)/,
  )
  const count = numeric ? +numeric[1] : p.count
  const width =
    s.match(/(\d+(?:\.\d+)?)\s*mm\s*(?:diameter|wide|width)/) ||
    s.match(/(?:width|diameter)\s*(?:of |= )?(\d+(?:\.\d+)?)\s*mm/)
  const bore =
    s.match(/(\d+(?:\.\d+)?)\s*mm\s*(?:bore|cent(?:er|re) hole)/) ||
    s.match(/bore\s*(?:of |= )?(\d+(?:\.\d+)?)\s*mm/)
  const height = s.match(/(\d+(?:\.\d+)?)\s*mm\s*(?:high|tall|height)/)
  const color =
    s.match(/#[a-f0-9]{6}\b/)?.[0] ||
    (/\b(blue|green|red|orange|yellow)\b/.test(s) ? named.color : p.color)
  // Keep unscaled additions small enough for a populated board.
  const scale = width || height ? 1 : Math.min(1, 42 / Math.max(p.w, p.h))
  const corrected = part({
    ...p,
    kind,
    color,
    count,
    depth: p.depth * scale,
    w: width ? +width[1] : p.w * scale,
    h: height ? +height[1] : p.h * scale,
    bore: bore ? +bore[1] : p.bore * scale,
  })
  if (numeric && kind === 'gear')
    corrected.name = corrected.count + '-tooth gear'
  return corrected
}
export function placeNew(o: Part, existing: Part[]) {
  const [w, h] = size(o)
  const regions = existing.map((v) => ({ x: v.x, y: v.y, s: size(v) }))
  const ok = (x: number, y: number) =>
    regions.every(
      (r) =>
        Math.abs(r.x - x) >= (r.s[0] + w) / 2 + 3 ||
        Math.abs(r.y - y) >= (r.s[1] + h) / 2 + 7,
    )
  if (ok(o.x, o.y)) return o
  let best = Infinity,
    v = o
  for (let x = w / 2; x <= 180 - w / 2; x += 2)
    for (let y = h / 2; y <= 134 - h / 2; y += 2) {
      const dist = Math.hypot(x - 90, y - 70)
      if (dist < best && ok(x, y)) {
        best = dist
        v = { ...o, x, y }
      }
    }
  return v
}
