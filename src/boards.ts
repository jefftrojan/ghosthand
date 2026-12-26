export const templates = ['Design grid', 'Circuit lab', 'Room planner']
export type Item = { kind: number; x: number; y: number; turn: number }
const many = (n: number, f: (i: number) => string) =>
  Array.from({ length: n }, (_, i) => f(i)).join('')
const rect = (
  x: number,
  y: number,
  w: number,
  h: number,
  fill: string,
  r = 1,
) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}"/>`
const line = (d: string, color = '#25465a', width = 0.38) =>
  `<path d="${d}" stroke="${color}" stroke-width="${width}" fill="none"/>`
const text = (
  x: number,
  y: number,
  s: string,
  size = 3,
  anchor = 'middle',
  color = '#1a3a4b',
) =>
  `<text x="${x}" y="${y}" font-size="${size}" fill="${color}" text-anchor="${anchor}" font-family="Arial,sans-serif" font-weight="600">${s}</text>`
const circle = (x: number, y: number, r: number, fill: string) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`
export const objects: [string, number, number, string][] = [
  [
    'Bracket',
    50,
    35,
    '<path d="M0 0H14V21H50V35H0Z" fill="#339caa"/>' +
      circle(7, 7, 3, 'white') +
      circle(43, 28, 3, 'white'),
  ],
  [
    'Washer',
    24,
    24,
    circle(12, 12, 12, '#50768e') + circle(12, 12, 5, 'white'),
  ],
  [
    'Plate',
    60,
    30,
    rect(0, 0, 60, 30, '#fac674', 3) +
      [5, 55]
        .map((x) => [5, 25].map((y) => circle(x, y, 2, 'white')).join(''))
        .join('') +
      rect(16, 11, 28, 8, 'white', 4),
  ],
  [
    'Hex nut',
    22,
    20,
    '<path d="M0 10L5 0H17L22 10L17 20H5Z" fill="#8a77c6"/>' +
      circle(11, 10, 5, 'white'),
  ],
  [
    'Resistor',
    40,
    10,
    line('M0 5H40', '#425664', 1) +
      rect(8, 0, 24, 10, '#edc27e', 3) +
      ['#a54227', '#313344', '#e26246', '#b79621']
        .map((c, i) => rect(12 + i * 5, 0, 2, 10, c, 0))
        .join(''),
  ],
  [
    'LED',
    14,
    25,
    line('M4 14V25M10 14V23', '#4b6171', 1) +
      circle(7, 7, 6, '#eb594a') +
      rect(1, 7, 12, 8, '#eb594a', 0) +
      rect(0, 13, 14, 2, '#b8342d') +
      circle(5, 5, 1.5, '#ffb2a4'),
  ],
  [
    'Chip',
    32,
    22,
    many(8, (i) => rect(1 + i * 4, 0, 2, 22, '#96a6b3', 0)) +
      rect(0, 4, 32, 14, '#24344b') +
      circle(3, 7, 1, 'white') +
      text(16, 12, 'IC 01', 3, 'middle', 'white'),
  ],
  [
    'Battery',
    32,
    16,
    rect(30, 5, 2, 6, '#788c9e') +
      rect(0, 0, 31, 16, '#284459', 2) +
      rect(20, 0, 11, 16, '#f6b76a') +
      text(25, 10, '+', 6) +
      text(6, 10, '−', 6, 'middle', 'white'),
  ],
  [
    'Sofa',
    42,
    18,
    rect(0, 0, 42, 18, '#347d80', 2) +
      many(3, (i) => rect(4 + 11.5 * i, 5, 11, 12, '#96d6ce')),
  ],
  [
    'Table',
    30,
    16,
    rect(0, 0, 30, 16, '#c4854c', 3) + rect(1, 1, 28, 14, '#f7d8ac', 2),
  ],
  [
    'Chair',
    10,
    10,
    rect(0, 0, 10, 10, '#62778c', 2) + rect(1, 3, 8, 6, '#c5d9e6', 1),
  ],
  [
    'Bed',
    32,
    40,
    rect(0, 0, 32, 40, '#8475b2', 1) +
      rect(1, 1, 30, 38, '#ded5f2') +
      rect(3, 3, 12, 7, 'white') +
      rect(17, 3, 12, 7, 'white') +
      rect(1, 13, 30, 4, '#b6a8d9'),
  ],
]
export function samples(index: number): Item[] {
  const sets = [
    [
      [0, 44, 42],
      [2, 121, 40],
      [1, 43, 98],
      [3, 89, 98],
      [1, 133, 98],
    ],
    [
      [7, 27, 71],
      [4, 92, 30],
      [5, 150, 70],
      [6, 91, 109],
    ],
    [
      [8, 42, 29],
      [9, 42, 61],
      [10, 24, 81],
      [10, 58, 81],
      [11, 144, 35],
      [9, 129, 109],
      [10, 129, 91],
    ],
  ]
  return sets[index].map(([kind, x, y]) => ({ kind, x, y, turn: 0 }))
}
export function dimensions(i: Item) {
  const [, w, h] = objects[i.kind]
  return i.turn % 180 ? [h, w] : [w, h]
}
export function unitLabel(mm: number, template: number) {
  return template === 2
    ? Number((mm / 20).toFixed(2)) + ' m'
    : Number(mm.toFixed(1)) + ' mm'
}
export function artwork(i: Item) {
  const [name, w, h, body] = objects[i.kind]
  return `<g aria-label="${name}" transform="translate(${i.x} ${i.y}) rotate(${i.turn}) translate(${-w / 2} ${-h / 2})">${body}</g>`
}
export function board(
  index: number,
  items: Item[],
  tags: string,
  notes = true,
) {
  const grid =
    many(37, (i) =>
      line('M' + i * 5 + ' 0v140', i % 2 ? '#e1e9ea' : '#c8d7dc', 0.18),
    ) +
    many(29, (i) =>
      line('M0 ' + i * 5 + 'h180', i % 2 ? '#e1e9ea' : '#c8d7dc', 0.18),
    )
  const rulers =
    many(
      181,
      (i) =>
        line(
          'M' + i + ' 0v-' + (i % 10 ? (i % 5 ? 1 : 2) : 3),
          '#526d7b',
          0.17,
        ) + (i % 10 ? '' : text(i, -4.5, String(i), 2.4)),
    ) +
    many(
      141,
      (i) =>
        line(
          'M0 ' + i + 'h-' + (i % 10 ? (i % 5 ? 1 : 2) : 3),
          '#526d7b',
          0.17,
        ) + (i % 10 ? '' : text(-4.5, i + 0.8, String(i), 2.4, 'end')),
    )
  const bg =
    index === 2
      ? line(
          'M0 0H180V140H146M126 140H0V0M102 0V55M102 74V140',
          '#284459',
          1.35,
        ) +
        line(
          'M126 140v-20a20 20 0 0 1 20 20M102 55h19a19 19 0 0 1 -19 19',
          '#557582',
          0.35,
        )
      : index === 1
        ? line('M10 10H170M10 130H170', '#d76458', 0.55) +
          line('M10 15H170M10 125H170', '#4481bf', 0.55) +
          text(5, 11, '+') +
          text(5, 16, '−') +
          text(5, 131, '+') +
          text(5, 126, '−')
        : ''
  const labels =
    notes && index === 0
      ? items
          .map((i) => {
            const [w, h] = dimensions(i)
            return text(i.x, i.y + h / 2 + 4, w + ' × ' + h, 2.7)
          })
          .join('')
      : ''
  return `<svg xmlns="http://www.w3.org/2000/svg" width="297mm" height="210mm" viewBox="0 0 297 210">${rect(0, 0, 297, 210, 'white', 0)}${tags}
 ${text(58.5, 14, 'GHOSTHAND    /    0' + (index + 1), 2.9, 'start', '#167475')}${text(58.5, 22, templates[index], 6, 'start')}
 ${text(238.5, 14, 'A4    /    297 × 210 mm', 3, 'end')}${text(238.5, 21, ['5 mm grid   ·   1:1', 'Component layout   ·   illustrative', '1:50   ·   10 mm = 0.5 m'][index], 3.3, 'end')}
 <g transform="translate(58.5 35)">${grid}${rulers}${line('M0 0H180V140H0Z', '#486375', 0.35)}${bg}${items.map(artwork).join('')}${labels}</g>
 ${text(58.5, 184, '180 × 140 mm workspace   /   rulers in mm', 3, 'start')}${text(58.5, 193, 'Print at 100%. Keep all four markers visible.', 3, 'start', '#526d7b')}
 ${text(213.5, 186, '50 mm print check', 3)}${line('M188.5 190v5m0 -2.5h50m0 -2.5v5')}
 </svg>`
}
