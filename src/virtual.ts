import { inside, unit, transform, type Point } from './geometry.ts'
export type Surface = { corners: Point[]; grid: boolean; pin?: string }
export const workspace = unit.map(({ x, y }) => ({
  x: (33.5 + 180 * x) / 247,
  y: (10 + 140 * y) / 160,
}))
export function centered(aspect: number, tilted = false): Surface {
  const s = Math.min((0.59 * aspect) / 180, 0.69 / 140)
  const slope = tilted ? 0.00125 : 0
  return {
    grid: true,
    corners: unit.map((p) => {
      const d = 1 - (p.y - 0.5) * 140 * slope
      return {
        x: 0.5 + ((p.x - 0.5) * 180 * s) / aspect / d,
        y: 0.5 + ((p.y - 0.5) * 140 * s * (tilted ? 0.87 : 1)) / d,
      }
    }),
  }
}
export function validCorners(q: Point[]) {
  if (q.length !== 4 || !q.every((p) => p && inside(p))) return false
  const turns = q.map((a, i) => {
    const b = q[(i + 1) % 4],
      c = q[(i + 2) % 4]
    return (b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x)
  })
  return (
    Math.min(...turns) > 0.035 && Math.max(...turns) < Math.min(...turns) * 1.95
  )
}
export function mapping(q: Point[]) {
  return { project: transform(workspace, q), inverse: transform(q, workspace) }
}
export function drawGrid(
  c: CanvasRenderingContext2D,
  map: (p: Point) => Point,
  editing: boolean,
) {
  const at = (x: number, y: number) =>
    map({ x: (33.5 + x) / 247, y: (10 + y) / 160 })
  const corners = workspace.map(map)
  const width = Math.hypot(
    corners[0].x - corners[1].x,
    corners[0].y - corners[1].y,
  )
  c.save()
  c.beginPath()
  for (const p of corners) c.lineTo(p.x, p.y)
  c.closePath()
  c.fillStyle = 'rgba(8,39,48,.23)'
  c.fill()
  c.lineWidth = 1.6
  c.strokeStyle = '#9ffff3'
  c.shadowColor = '#032329'
  c.shadowBlur = 3
  c.stroke()
  c.shadowBlur = 0
  const line = (a: Point, b: Point) => {
    c.moveTo(a.x, a.y)
    c.lineTo(b.x, b.y)
  }
  for (const major of [false, true]) {
    c.beginPath()
    for (let x = 10; x < 180; x += 10)
      if ((x % 50 === 0) === major) line(at(x, 0), at(x, 140))
    for (let y = 10; y < 140; y += 10)
      if ((y % 50 === 0) === major) line(at(0, y), at(180, y))
    c.strokeStyle = major ? '#c2fff599' : '#c2fff550'
    c.lineWidth = major ? 1.2 : 0.8
    c.stroke()
  }
  c.strokeStyle = '#bdff4b'
  c.lineWidth = 3
  c.beginPath()
  for (let i = 0; i < 4; i++) {
    const a = corners[i]
    for (const b of [corners[(i + 1) % 4], corners[(i + 3) % 4]])
      line(a, { x: a.x + 0.055 * (b.x - a.x), y: a.y + 0.055 * (b.y - a.y) })
  }
  c.stroke()
  if (width > 245) {
    c.font = '600 11px ui-monospace,monospace'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillStyle = '#e5fffa'
    c.shadowColor = '#001b20'
    c.shadowBlur = 3
    for (let x = 20; x < 180; x += 20) {
      const p = at(x, -4)
      c.fillText(String(x), p.x, p.y)
    }
    for (let y = 20; y < 140; y += 20) {
      const p = at(-6, y)
      c.fillText(String(y), p.x, p.y)
    }
  }
  if (editing)
    for (const p of corners) {
      c.beginPath()
      c.arc(p.x, p.y, 10, 0, 2 * Math.PI)
      c.fillStyle = '#bdff4b'
      c.fill()
      c.strokeStyle = '#172424'
      c.lineWidth = 2
      c.stroke()
    }
  c.restore()
}
