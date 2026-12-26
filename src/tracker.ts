// @ts-expect-error js-aruco2 ships without declarations
import aruco from 'js-aruco2'
const { AR } = aruco
import { unit, transform, type Point } from './geometry'
const detector = new AR.Detector({ dictionaryName: 'ARUCO_MIP_36h12' })
self.onmessage = ({ data }) => {
  try {
    const tags = detector.detect(data)
    const points = [1, 2, 3, 4].map((id) => {
      const corners: Point[] = tags.find((t: any) => t.id === id).corners
      const center = transform(unit, corners)({ x: 0.5, y: 0.5 })
      return { x: center.x / data.width, y: center.y / data.height }
    })
    for (let i = 0; i < 4; i++) {
      const a = points[i],
        b = points[(i + 1) % 4],
        c = points[(i + 2) % 4]
      if ((b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x) < 0.03)
        throw Error()
    }
    self.postMessage(points)
  } catch {
    self.postMessage(null)
  }
}
