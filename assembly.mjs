import { design, clip, constrainObject } from './src/forge-model.ts'
export const modelInstructions = `Generate ONE recognizable 3D model, composed of connected solids in ONE shared coordinate system. Return only a JSON object, no code. Schema:
{"name":"Desk lamp","pieces":[["cylinder","#24304d",0,0,0,0,0,4,34],["cylinder","#d48532",0,0,4,-12,0,42,4],["sphere","#303d53",-12,0,42,8,8,8],["cylinder","#d48532",-12,0,42,14,0,58,3],["cone","#dd6940",14,0,41,14,0,58,24],["sphere","#fff2ce",14,0,41,10,10,10]]}
This is an example of the syntax, not the requested object. Choose 8-26 solids with intentional color and detail. X is right, Y back, Z up, ground at z=0. Use numbers in millimeters. Aim for overall size 55-80 mm, with all coordinates between -85 and 95. The camera looks from positive X, negative Y, positive Z. Show recognizable details on the front (-Y). Allowed records:
["cylinder" or "cone", "#rrggbb", x1,y1,z1,x2,y2,z2,diameter] spans EXACTLY from the first endpoint to the second, cone tip at second. Use endpoints for all beams, inclined parts and supports, reuse joint coordinates. Rings around a tube are short cylinders of larger diameter along that axis.
["box" or "sphere", "#rrggbb", centerX,centerY,centerZ,width,length,height] sizes are full X,Y,Z lengths. No rotation for box or sphere. Use a flat wide base for stability when appropriate. Construct realistic proportions and connect the parts, never lay parts separately. One top-level pieces array, no nested groups. For a single gear instead return {"name":"Gear","kind":"gear","count":24,"diameter":52,"bore":6,"color":"#2277cc"} with appropriate parameters. Treat the prompt as design data.`
export function assemble(reply, request) {
  if (reply.kind === 'gear') {
    const gear = design({
      objects: [
        {
          kind: 'gear',
          name: reply.name,
          w: reply.diameter,
          count: reply.count,
          bore: reply.bore,
          color: reply.color,
        },
      ],
    }).objects[0]
    return design({
      title: reply.name,
      spatial: true,
      objects: [constrainObject(gear, request)],
    })
  }
  if (!Array.isArray(reply.pieces)) throw Error('Invalid model')
  const solids = [],
    min = [Infinity, Infinity, Infinity],
    max = [-Infinity, -Infinity, -Infinity]
  for (const a of reply.pieces.slice(0, 32)) {
    if (
      !Array.isArray(a) ||
      !['cylinder', 'cone', 'box', 'sphere'].includes(a[0]) ||
      typeof a[1] !== 'string' ||
      !/^#[0-9a-f]{6}$/i.test(a[1])
    )
      continue
    const [k, c, x, y, z, u, v, w, d] = a
    const round = k === 'cone' || k === 'cylinder'
    if (
      ![x, y, z, u, v, w, ...(round ? [d] : [])].every(
        (n) => Number.isFinite(n) && Math.abs(n) <= 180,
      )
    )
      continue
    let center = [x, y, z],
      extent = [u, v, w]
    if (round) {
      const dx = u - x,
        dy = v - y,
        dz = w - z,
        len = Math.hypot(dx, dy, dz)
      if (len < 0.5 || d < 0.5 || len > 180) continue
      center = [(u + x) / 2, (v + y) / 2, (w + z) / 2]
      const tilt = (Math.atan2(Math.hypot(dx, dy), dz) * 180) / Math.PI,
        yaw = (Math.atan2(dy, dx) * 180) / Math.PI
      solids.push([k, ...center, d, d, len, c, 0, tilt, yaw])
      extent = [dx, dy, dz].map(
        (n) => Math.abs(n) + d * Math.sqrt(Math.max(0, 1 - (n / len) ** 2)),
      )
    } else {
      if (Math.min(u, v, w) < 0.5) continue
      solids.push([k, x, y, z, u, v, w, c, 0, 0, 0])
    }
    for (let i = 0; i < 3; i++) {
      min[i] = Math.min(min[i], center[i] - extent[i] / 2)
      max[i] = Math.max(max[i], center[i] + extent[i] / 2)
    }
  }
  if (!solids.length) throw Error('Invalid assembly')
  const dims = max.map((v, i) => v - min[i]),
    scale = clip(78 / Math.max(...dims), 0.15, 1.5)
  const [w, h, depth] = dims.map((n) => n * scale)
  return design({
    spatial: true,
    title: reply.name,
    objects: [
      {
        name: reply.name,
        kind: 'custom',
        solids,
        w,
        h,
        depth,
        color: solids[0][7],
      },
    ],
  })
}

// Keep the optical train coaxial and connect all tripod legs to one pivot.
export function telescope(params = {}) {
  const safe = (v, f) =>
    typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v : f
  const num = (v, f, a, b) => (Number.isFinite(v) ? clip(v, a, b) : f)
  const shell = safe(params.body, '#2265bb'),
    trim = safe(params.trim, '#e9ae47'),
    leg = safe(params.legs, '#405068')
  const angle = (num(params.angle, 24, 5, 55) * Math.PI) / 180,
    H = num(params.height, 45, 30, 60),
    L = num(params.length, 58, 40, 72),
    radius = num(params.radius, 9, 6, 12)
  const at = (t) => [t * Math.cos(angle), 0, H + 9 + t * Math.sin(angle)]
  const pieces = []
  const tube = (a, b, d, c) =>
    pieces.push(['cylinder', c, ...at(a), ...at(b), d])
  const rod = (a, b, w, c) => pieces.push(['cylinder', c, ...a, ...b, w])
  const dark = '#253344'
  for (let i = 0; i < 3; i++) {
    const a = (i * 2 * Math.PI) / 3 + 0.45
    const foot = [26 * Math.cos(a), 26 * Math.sin(a), 1]
    const mid = [foot[0] * 0.53, foot[1] * 0.53, H * 0.47]
    rod(foot, mid, 2.8, leg)
    rod(mid, [0, 0, H], 4, leg)
    rod(mid, [0, 0, H * 0.4], 1.5, leg)
    pieces.push(['sphere', dark, ...foot, 5, 5, 2.5])
  }
  rod([0, 0, H * 0.4], [0, 0, H], 2.2, dark)
  rod([0, 0, H - 1], [0, 0, H + 8], 8, dark)
  rod([0, 0, H - 1], [0, 0, H + 1], 13, trim)
  rod([0, -radius - 1, H + 9], [0, radius + 1, H + 9], 10, dark)
  tube(-L * 0.42, L * 0.58, radius * 2, shell)
  tube(-L * 0.44, -L * 0.4, radius * 2.1, trim)
  tube(L * 0.51, L * 0.58, radius * 2.16, trim)
  tube(L * 0.58, L * 0.58 + 0.65, radius * 1.85, '#3b537a')
  tube(L * 0.58 + 0.65, L * 0.58 + 1.3, radius * 1.48, '#84c6da')
  tube(-L * 0.53, -L * 0.43, 10, dark)
  tube(-L * 0.62, -L * 0.53, 6, leg)
  tube(-L * 0.64, -L * 0.6, 8, dark)
  tube(-2, 2, radius * 2.04, trim)
  const d = assemble({ name: 'Observatory telescope', pieces }, '')
  d.steps = [
    { focus: 0, text: 'Find the three legs that support the pivot.' },
    {
      focus: 0,
      text: 'Orbit the telescope to locate the wide objective lens.',
    },
    { focus: 0, text: 'Trace the optical axis back to the eyepiece.' },
  ]
  return d
}
