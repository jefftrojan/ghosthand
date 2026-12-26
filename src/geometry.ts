export type Point = { x: number; y: number }
export const unit = [
  { x: 0, y: 0 },
  { x: 1, y: 0 },
  { x: 1, y: 1 },
  { x: 0, y: 1 },
]
export const inside = (p: Point) => p.x >= 0 && p.x <= 1 && p.y >= 0 && p.y <= 1
export function fit(w: number, h: number, vw: number, vh: number) {
  const scale = Math.min(w / vw, h / vh),
    width = vw * scale,
    height = vh * scale
  return { left: (w - width) / 2, top: (h - height) / 2, width, height }
}
// Solve for eight coefficients with h33 = 1 by Gaussian elimination.
export function coefficients(a: Point[], b: Point[]) {
  const rows = a.flatMap(({ x, y }, i) => {
    const { x: u, y: v } = b[i]
    return [
      [x, y, 1, 0, 0, 0, -u * x, -u * y, u],
      [0, 0, 0, x, y, 1, -v * x, -v * y, v],
    ]
  })
  for (let i = 0; i < 8; i++) {
    let k = i
    for (let j = i + 1; j < 8; j++)
      if (Math.abs(rows[j][i]) > Math.abs(rows[k][i])) k = j
    ;[rows[i], rows[k]] = [rows[k], rows[i]]
    const pivot = rows[i][i]
    if (Math.abs(pivot) < 1e-8) throw Error('Degenerate mat')
    rows[i] = rows[i].map((x) => x / pivot)
    for (let j = 0; j < 8; j++)
      if (i !== j) {
        const factor = rows[j][i]
        rows[j] = rows[j].map((x, l) => x - factor * rows[i][l])
      }
  }
  return rows.map((row) => row[8])
}
export function transform(a: Point[], b: Point[]) {
  const [m, n, o, p, q, r, s, t] = coefficients(a, b)
  return ({ x, y }: Point) => ({
    x: (m * x + n * y + o) / (s * x + t * y + 1),
    y: (p * x + q * y + r) / (s * x + t * y + 1),
  })
}
