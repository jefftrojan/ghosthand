import { HandLandmarker } from '@mediapipe/tasks-vision'
import loader from '../node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_internal.js?raw'
import wasm from '../node_modules/@mediapipe/tasks-vision/wasm/vision_wasm_internal.wasm?url&inline'
import task from './hand_landmarker.task?url&inline'

// Keep all model assets in a lazy, same-origin worker. Only one frame is in flight.
async function start() {
  const url = URL.createObjectURL(
    new Blob([loader], { type: 'text/javascript' }),
  )
  const binary = URL.createObjectURL(
    new Blob([await (await fetch(wasm)).arrayBuffer()], {
      type: 'application/wasm',
    }),
  )
  try {
    const tracker = await HandLandmarker.createFromOptions(
      { wasmLoaderPath: url, wasmBinaryPath: binary },
      {
        baseOptions: {
          modelAssetBuffer: new Uint8Array(
            await (await fetch(task)).arrayBuffer(),
          ),
          delegate: 'CPU',
        },
        runningMode: 'VIDEO',
        numHands: 2,
        minHandDetectionConfidence: 0.48,
        minTrackingConfidence: 0.45,
        minHandPresenceConfidence: 0.46,
      },
    )
    self.onmessage = ({ data }) => {
      try {
        self.postMessage({
          hands: tracker.detectForVideo(data.frame, data.time).landmarks,
        })
      } catch {
        self.postMessage({ error: true })
      }
    }
    self.postMessage({ ready: true })
  } finally {
    URL.revokeObjectURL(url)
    URL.revokeObjectURL(binary)
  }
}
start().catch((err) => {
  console.error(err)
  self.postMessage({ error: true })
})
