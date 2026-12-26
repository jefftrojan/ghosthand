# How a lesson moves between screens

```mermaid
flowchart LR
  P["Student phone<br/>Camera and microphone"] <-->|"WebRTC by default"| L["Tutor laptop<br/>MediaPipe and Forge"]
  P <-->|"Room code, state, signaling"| S["Node.js and Socket.IO<br/>In-memory room"]
  L <-->|"Marks, poses, signaling"| S
  P --> A["Student view<br/>Plane tracker and Three.js"]
  L --> B["Tutor view<br/>Plane tracker and Three.js"]
  S -. "Optional RTC tokens" .-> C["Agora media mode"]
  L -. "Local desk only" .-> F["Forge API<br/>Mistral and ElevenLabs"]
```

## Pointing at a fin

The laptop maps the pointer from the displayed video rectangle to the shared mat. The server checks role and operation epoch before accepting a completed arrow. Each browser projects the mark through its own view transform. Pointer previews can drop without losing the final mark. Freeze stores one still frame in memory while the live call continues.

## Picking up a model

The laptop runs hand detection in a worker. A pinch selects a model at its base. Changes in apparent palm size estimate lift. A second pinch locks height and changes angle and scale. Each device renders the shared geometry and uses a foreground mask for finger overlap. Sharp shadows and fast motion can confuse the mask.

## Failure and recovery

The two browsers track a flat reference using image features. Lost tracking hides the overlay. Returning to the same view allows reacquisition. The room server keeps recovery credentials and revisions in memory. A disconnected client can resume while the room survives. Restarts erase the room. Scaling beyond one process requires shared room storage and cross-instance event delivery.
