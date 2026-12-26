import { anchor } from './anchor'
let track: ReturnType<typeof anchor> | undefined
self.onmessage = ({ data }) => {
  try {
    track ??= anchor(data.frame.width, data.frame.height, data.corners)
    self.postMessage(track(data.frame.data))
  } catch (e) {
    console.error(e)
    self.postMessage({ status: 'error' })
  }
}
