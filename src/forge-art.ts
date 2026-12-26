import { objects } from './boards'
import type { Part, Design } from './forge-model'
const ink = '#24384f',
  paper = '#f4faf7'
const repeat = (n: number, fn: (i: number) => string) =>
  Array.from({ length: n }, (_, i) => fn(i)).join('')
const dot = (x: number, y: number, r: number, f: string) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}"/>`
const path = (d: string, fill = 'none', stroke = 'none', w = 1) =>
  `<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"/>`
const rect = (x: number, y: number, w: number, h: number, c: string, r = 0) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${c}"/>`
const xml = (s: string) =>
  s.replace(/[&<>"']/g, (v) => '&#' + v.charCodeAt(0) + ';')
const polar = (a: number, r: number) =>
  [50 + Math.cos(a) * r, 50 + Math.sin(a) * r]
    .map((v) => v.toFixed(2))
    .join(',')
const ring = (r: number, f: string) => dot(50, 50, r, f)
const standard = [
  'bracket',
  'washer',
  'plate',
  'nut',
  'resistor',
  'led',
  'chip',
  'battery',
  'sofa',
  'table',
  'chair',
  'bed',
]
function glyph(p: Part) {
  const { kind: k, color: c, count: n } = p
  const base = objects[standard.indexOf(k)]
  if (base) {
    const [_, w, h, body] = base
    const recolor = body
      .replace(/fill="#([a-f0-9]{6})"/i, 'fill="' + c + '"')
      .replaceAll('#eb594a', c)
      .replaceAll('#b8342d', ink)
    return `<g transform="scale(${100 / w} ${100 / h})">${recolor}</g>`
  }
  switch (k) {
    case 'gear': {
      const outline = repeat(
        n,
        (i) =>
          [0.06, 0.18, 0.44, 0.56]
            .map((s, j) =>
              polar(
                ((i + s) * 2 * Math.PI) / n,
                j === 1 || j === 2 ? 49.5 : (49.5 * (n - 2.5)) / (n + 2),
              ),
            )
            .join(' ') + ' ',
      )
      const r = (50 * p.bore) / p.w
      return (
        path('M' + outline + 'Z', c, ink, 0.55) +
        ring(Math.max(20, r + 4), ink) +
        ring(Math.max(18, r + 2), c) +
        (r ? ring(r, paper) : '')
      )
    }
    case 'wheel':
    case 'pulley':
    case 'bearing':
      return (
        ring(50, ink) +
        ring(46, c) +
        ring(39, paper) +
        (k === 'bearing'
          ? repeat(
              10,
              (i) =>
                `<circle cx="50" cy="21" r="8" fill="${ink}" transform="rotate(${i * 36} 50 50)"/>`,
            )
          : repeat(Math.min(40, n), (i) =>
              path(
                'M50 50L' + polar((i * 2 * Math.PI) / Math.min(40, n), 40),
                'none',
                c,
                4,
              ),
            )) +
        ring(18, ink) +
        ring(11, paper)
      )
    case 'polygon':
    case 'triangle':
      return path(
        k === 'triangle'
          ? 'M2 2V98H98Z'
          : 'M' +
              repeat(
                n,
                (i) => polar((i * 2 * Math.PI) / n - Math.PI / 2, 48) + ' ',
              ) +
              'Z',
        c,
        ink,
        1,
      )
    case 'circle':
      return ring(49, c)
    case 'angle': {
      const a = (p.count * Math.PI) / 180
      return (
        path(
          'M98 85H50L' +
            (50 + 47 * Math.cos(a)) +
            ' ' +
            (85 - 77 * Math.sin(a)),
          'none',
          c,
          4,
        ) +
        `<text x="50" y="28" text-anchor="middle" font-size="16" fill="${ink}">${n}°</text>`
      )
    }
    case 'axes':
      return (
        repeat(11, (i) =>
          path(
            'M0 ' + i * 10 + 'H100M' + i * 10 + ' 0V100',
            'none',
            '#9dafbb',
            0.45,
          ),
        ) +
        path(
          'M50 0V100M0 50H100M46 5L50 0L54 5M95 46L100 50L95 54',
          'none',
          c,
          2,
        )
      )
    case 'spring':
      return path(
        'M0 50L' +
          repeat(
            n * 2,
            (i) => ((i + 1) * 100) / (n * 2 + 1) + ' ' + (i % 2 ? 93 : 7) + ' ',
          ) +
          '100 50',
        'none',
        c,
        4,
      )
    case 'vector':
      return path('M0 40H72V10L100 50L72 90V60H0Z', c)
    case 'wire':
      return (
        path('M2 90C20 0 80 100 98 10', 'none', c, 5) +
        dot(5, 87, 5, ink) +
        dot(95, 12, 5, ink)
      )
    case 'controller':
      return (
        rect(0, 0, 100, 100, c, 5) +
        rect(0, 22, 19, 28, '#bdcbd9') +
        rect(30, 43, 55, 29, ink, 2) +
        repeat(
          12,
          (i) =>
            rect(18 + 6.5 * i, 6, 5, 8, ink) +
            rect(18 + 6.5 * i, 86, 5, 8, ink),
        ) +
        dot(85, 29, 5, '#fc6846') +
        dot(26, 30, 3, '#c2ff50')
      )
    case 'breadboard':
      return (
        rect(0, 0, 100, 100, '#dce6ee', 3) +
        rect(1, 5, 98, 2, '#e9644b') +
        rect(1, 93, 98, 2, '#3080c8') +
        repeat(16, (x) =>
          repeat(8, (y) =>
            dot(5 + x * 6, 15 + y * 9 + (y > 3 ? 7 : 0), 1.3, ink),
          ),
        )
      )
    case 'door':
      return (
        path('M2 99V2 A97 97 0 0 1 99 99', 'none', c, 2) +
        rect(0, 0, 4, 100, ink)
      )
    case 'window':
      return (
        rect(0, 0, 100, 100, c) +
        rect(3, 12, 45, 76, paper) +
        rect(52, 12, 45, 76, paper)
      )
    case 'custom':
      if (p.parts.length)
        return p.parts
          .map(({ kind, coords: v, color: f }) => {
            const [x, y, w, h] = v
            if (kind === 'rect')
              return rect(x, y, Math.min(w, 100 - x), Math.min(h, 100 - y), f)
            if (kind === 'ellipse')
              return `<ellipse cx="${x + w / 2}" cy="${y + h / 2}" rx="${w / 2}" ry="${h / 2}" fill="${f}"/>`
            return kind === 'line'
              ? path('M' + v.join(' '), 'none', f, 2)
              : path('M' + v.join(' ') + 'Z', f)
          })
          .join('')
  }
  return rect(0, 0, 100, 100, c, 3)
}
export function drawPart(p: Part, labels: boolean, focus: boolean) {
  return `<g transform="translate(${p.x} ${p.y})"><g transform="rotate(${p.rotate})">
 ${focus ? `<rect x="${-p.w / 2 - 2}" y="${-p.h / 2 - 2}" width="${p.w + 4}" height="${p.h + 4}" fill="none" stroke="#e77232" stroke-width="1" rx="2" stroke-dasharray="3 1"/>` : ''}
 <svg x="${-p.w / 2}" y="${-p.h / 2}" width="${p.w}" height="${p.h}" viewBox="0 0 100 100" preserveAspectRatio="none">${glyph(p)}</svg></g>
 ${labels ? `<text y="${Math.min(137 - p.y, (Math.abs(Math.cos((p.rotate * Math.PI) / 180)) * p.h) / 2 + (Math.abs(Math.sin((p.rotate * Math.PI) / 180)) * p.w) / 2 + 5)}" text-anchor="middle" font-family="Arial,sans-serif" font-size="3.1" font-weight="600" stroke="white" stroke-width="1.15" paint-order="stroke" fill="${ink}">${xml(p.name.slice(0, 24))}</text>` : ''}</g>`
}
export function render(d: Design, grid = false) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1440" height="1120" viewBox="0 0 180 140">${grid ? `<defs><pattern id="grid" width="10" height="10" patternUnits="userSpaceOnUse"><path d="M0 10V0H10" stroke="#bccfd6" fill="none" stroke-width=".21"/><circle cx="5" cy="5" r=".22" fill="#adbfc5"/></pattern></defs><rect width="180" height="140" fill="#f6fafb"/><rect width="180" height="140" fill="url(#grid)"/>` : ''}${d.objects.map((o, i) => drawPart(o, d.labels, i === d.steps[d.step]?.focus)).join('')}</svg>`
}
