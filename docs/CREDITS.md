# Tools and acknowledgments

- Browser UI and graphics use React, React DOM, Lucide React, qrcode.react, Three.js, Canvas and WebGL. The 3D samples use GhostHand geometry. The board and marker generation scripts are in the project root.
- Live rooms use Node.js, Socket.IO server and client, browser WebRTC and Google public STUN by default. Optional managed media uses Agora Web SDK and agora-token.
- Computer vision uses [Google MediaPipe Tasks Vision and Hand Landmarker](https://ai.google.dev/edge/mediapipe/solutions/vision/hand_landmarker/web_js) including the bundled hand_landmarker.task, js-aruco2 with ARUCO_MIP_36h12 markers and jsfeat. See [jsfeat license](../public/jsfeat-LICENSE.txt).
- Optional localhost Forge integrations use Mistral for structured designs and ElevenLabs for speech. The public walkthrough uses a preset rocket.
- Development used OpenAI Codex, TypeScript, Vite, Playwright, Chrome, npm, OpenSSL and Node test tools. The lockfile records package versions and dependency metadata. Docker and Fly.io templates and Vercel configuration support hosting.
- The demo combines GhostHand screen captures, scripted browser interactions, simulated camera and gesture inputs, an OpenAI-generated desk image, Three.js model renders, Canvas graphics, FFmpeg, original music generated with OpenAI Sound and synthetic narration by ElevenLabs (Charlie). The pitch uses GhostHand captures and renders with OpenAI assistance. The demo illustrates a workflow and does not document a physical classroom trial.
- Third-party software and models retain their respective licenses. [Dependency inventory](../package-lock.json).
