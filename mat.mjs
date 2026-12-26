import aruco from 'js-aruco2'
import { writeFileSync } from 'node:fs'
import { board, samples } from './src/boards.ts'
const dict = new aruco.AR.Dictionary('ARUCO_MIP_36h12')
const tags = [
  [5, 5],
  [252, 5],
  [252, 165],
  [5, 165],
]
  .map(([x, y], i) =>
    dict
      .generateSVG(i + 1)
      .replace('<svg ', `<svg x="${x}" y="${y}" width="40" height="40" `),
  )
  .join('')
writeFileSync('src/tags.json', JSON.stringify(tags))
for (const [i, name] of ['ghostmat', 'circuit', 'floorplan', 'parts'].entries())
  writeFileSync(
    'public/' + name + '.svg',
    board(i % 3, i ? samples(i % 3) : [], tags),
  )
