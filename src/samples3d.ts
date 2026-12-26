import telescopePreset from './telescope.json'
import { design, type Solid } from './forge-model'
const cream = '#f1eee0',
  red = '#eb542f',
  navy = '#192e4b',
  metal = '#8599ab',
  blue = '#40b9ec',
  gold = '#ffb338',
  green = '#178e86'
const rocket: Solid[] = [
  ['cylinder', 0, 0, 39, 26, 26, 48, cream, 0, 0, 0],
  ['cone', 0, 0, 75, 26, 26, 24, red, 0, 0, 0],
  ['cylinder', 0, 0, 62, 27, 27, 3, navy, 0, 0, 0],
  ['cylinder', 0, 0, 21, 27, 27, 5, red, 0, 0, 0],
  ['cylinder', 0, 0, 13, 23, 23, 6, metal, 0, 0, 0],
  ['cylinder', 0, 0, 9, 18, 18, 6, navy, 0, 0, 0],
  ['torus', 0, 0, 6, 20, 20, 3, gold, 0, 0, 0],
  ['cylinder', 0, -12, 46, 14, 14, 3, navy, 90, 0, 0],
  ['sphere', 0, -13.8, 46, 10, 4, 10, blue, 0, 0, 0],
  ['sphere', -2, -15.5, 48, 2, 1, 2, cream, 0, 0, 0],
  ['box', 0, -13, 32, 5, 1, 7, red, 0, 0, 0],
  ...[0, 90, 180, 270].map((a): Solid => [
    'wedge',
    18 * Math.cos((a * Math.PI) / 180),
    18 * Math.sin((a * Math.PI) / 180),
    16,
    16,
    4,
    32,
    red,
    0,
    0,
    a,
  ]),
]
const robot: Solid[] = [
  ['cylinder', 0, 0, 4, 48, 48, 8, navy, 0, 0, 0],
  ['cylinder', 0, 0, 10, 37, 37, 5, metal, 0, 0, 0],
  ['box', 0, 0, 18, 25, 22, 12, gold, 0, 0, 0],
  ['box', -8, 0, 39, 12, 13, 40, gold, 0, -24, 0],
  ['cylinder', 0, 0, 21, 18, 18, 24, navy, 90, 0, 0],
  ['cylinder', 0, 0, 21, 11, 11, 26, metal, 90, 0, 0],
  ['box', 8, 0, 62, 52, 12, 12, gold, 0, -11, 0],
  ['cylinder', -16, 0, 57, 20, 20, 18, navy, 90, 0, 0],
  ['cylinder', -16, 0, 57, 11, 11, 20, metal, 90, 0, 0],
  ['cylinder', 32, 0, 66, 15, 15, 16, navy, 90, 0, 0],
  ['box', 34, 0, 56, 10, 9, 14, metal, 0, 0, 0],
  ['box', 34, 0, 49, 20, 10, 5, navy, 0, 0, 0],
  ['box', 25, 0, 42, 4, 8, 12, gold, 0, 0, 0],
  ['box', 43, 0, 42, 4, 8, 12, gold, 0, 0, 0],
]
const house: Solid[] = [
  ['box', 0, 0, 17, 60, 46, 34, cream, 0, 0, 0],
  ['box', 0, 0, 2, 64, 50, 4, navy, 0, 0, 0],
  ['box', -17, 0, 43, 40, 55, 4, red, 0, -28, 0],
  ['box', 17, 0, 43, 40, 55, 4, red, 0, 28, 0],
  ['wedge', -15, 0, 41, 30, 46, 16, cream, 0, 0, 180],
  ['wedge', 15, 0, 41, 30, 46, 16, cream, 0, 0, 0],
  ['box', -17, 8, 48, 9, 9, 22, navy, 0, 0, 0],
  ['box', 0, -23, 13, 12, 2, 24, green, 0, 0, 0],
  ['box', -18, -23, 19, 13, 2, 14, blue, 0, 0, 0],
  ['box', 18, -23, 19, 13, 2, 14, blue, 0, 0, 0],
  ['box', 30, 0, 19, 2, 16, 14, blue, 0, 0, 0],
  ['sphere', 4, -25, 12, 2, 2, 2, gold, 0, 0, 0],
]
export const sampleNames = ['Rocket', 'Robot arm', 'House', 'Telescope']
export function sample3(i = 0) {
  if (i === 3) return design(telescopePreset)
  const dims = [
    [53, 53, 91],
    [73, 48, 74],
    [80, 65, 68],
  ][i]
  const tasks = [
    [
      'Find the nozzle at the base.',
      'Rotate the rocket to count the stabilizing fins.',
      'Inspect the nose cone from above.',
    ],
    [
      'Locate the rotating base.',
      'Follow the links from shoulder to elbow.',
      'Turn the arm to inspect the two jaws.',
    ],
    [
      'Identify the foundation.',
      'Find the two roof slopes.',
      'Look at the chimney from above.',
    ],
  ]
  return design({
    spatial: true,
    title: sampleNames[i],
    objects: [
      {
        kind: 'custom',
        name: sampleNames[i],
        x: 90,
        y: 70,
        w: dims[0],
        h: dims[1],
        depth: dims[2],
        color: i === 1 ? gold : red,
        solids: [rocket, robot, house][i],
      },
    ],
    steps: tasks[i].map((text) => ({ text, focus: 0 })),
  })
}
