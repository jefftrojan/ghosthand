# GhostHand Forge

See [the 3D guide](THREE-D.md) for Model mode, live placement and GLB export.

## Start here

The new local server pairs two addresses. Keep the laptop and phone on the same Wi-Fi network. **Start Forge.command** runs both endpoints on this Mac. The phone address changes when the Mac gets a new Wi-Fi IP. If the server is already running, simply open the links.

1. On the camera device, open the printed **https://LAN-IP:8445** address. The existing self-signed certificate warning can still appear. Use a certificate trusted by the iPhone for dependable capture. If following the separate iPhone HTTPS guide, use the Forge launcher with TLS_CERT and TLS_KEY and use port 8445 for the phone. This launcher also starts the desk on 8090.
2. Start a session. Add a room topic, for example “Two gears with 30 and 15 teeth.” Allow camera and microphone access.
3. On this Mac visit **http://localhost:8090**. Select Join with code and enter the code shown on the phone. For the paid tools use the localhost desk even when you have received an invitation link. The Wi-Fi URL offers local presets only.
4. Open **Forge** from the guide toolbar. The room topic fills the prompt and seeds an editable preset for recognized subjects. For another topic, press Generate to request a new design. Select Lesson to get a walkthrough. In a call, generation shares the design. Use Show in room for the initial preset, or On both screens to hide the overlay. Closing Forge leaves the shared board in place.
5. Place the phone over a blank GhostMat printed at actual size. Tap GhostMat, wait for Mat locked, then move the camera slowly. The editable 180 × 140 mm design is centered on the mat. Without markers the overlay is aligned to the video frame. The phone sees edits while the laptop has the editor open. Back in the camera view the guide can draw and advance steps.
6. Use End to close the session. Unlike a standalone design, the room board is temporary. Download an SVG before leaving if you need a copy.

## Generate and edit

- **Kit** replaces the current layout. Try “Show a breadboard, controller, one red LED and a resistor as a parts kit. Label each part.”
- **Add object** appends a single part. Try “Add a blue gear with 24 teeth, 42 mm diameter and a 6 mm bore.” Without requested dimensions, large additions are reduced to fit. A free position is chosen when available.
- **Lesson** replaces the layout and starts a step sequence. Try “Show why a 30-tooth gear drives a 15-tooth gear twice as fast. Give three short steps.”
- **Edit** sends the existing board with your instruction. Try “Keep all parts and turn the smaller gear orange.” Check the result and use Undo edit if needed.
- The microphone records only after clicking Record command. Tap Stop command or wait 12 seconds. Review the transcription before selecting Generate. It does not continuously transcribe the room. The call microphone is controlled separately and other participants can hear what you say if it is unmuted.
- Drag objects or adjust the numeric inspector. Dimensions are millimeters on the teaching board. The object library includes mechanical, architectural, math, and electronics graphics. Custom illustrations are compositions of bounded geometric primitives. In 2D mode these are editable diagrams. 3D mode uses procedural meshes and AI-specified solids. They do not simulate circuit operation, validate mechanical designs, or provide engineering-grade 3D CAD.
- On the home screen, Forge edits a separate design saved in the current browser's local storage. On the same browser and origin, a guide can import it into a room with Share saved design.

## Credentials and privacy

The local .env contains MISTRAL_API_KEY and ELEVENLABS_API_KEY. The archive excludes .env and TLS material. Rotate keys shared in chat. After rotation replace the two entries and restart the Forge process. Keep the .env readable only by the local user. No other service keys are needed. Never distribute the entire working folder.

Mistral receives generation text, relevant topic and the current board for Edit. ElevenLabs receives a short audio clip for each voice command. Neither provider receives the camera stream through Forge. These API calls may incur charges. Local mode uses built-in presets and limited command parsing. Voice is a separate online action. Generation is limited to 40 provider requests per hour per server process with two concurrent requests. AI is restricted to same-origin HTTP requests from the loopback desk. For a future public deployment, add authenticated authorization and per-account quotas before enabling cloud inference. This build disables those paid calls on LAN and publicly hosted addresses.

## Build and test

On a fresh checkout install Node.js 24 and npm, run npm ci, copy .env.example to .env and populate only the required keys. Run npm run build and npm run forge on macOS/Linux with OpenSSL. Alternatively use the included Mac launcher. If you edit source after running the launcher, rebuild with npm run build -- --outDir forge-dist. The launcher uses forge-dist to isolate this build from existing sessions.

Run npm test for geometry, input constraints and schema validation. With the desk running, use URL=http://localhost:8090 FORGE=1 npm run e2e and npm run test:forge. Set PHONE to the HTTPS LAN address for a paired-origin browser test. The tests use simulated media and Chrome. REAL_AI=1 on the Forge test opts in to a billed generation call.

## Verification boundaries

Tested on this Mac with Chrome using simulated media, live provider calls, and a synthetic mat. The test suite exercises recovery, topic selection, annotation and layout sync, projection, masking and re-acquisition. A physical iPhone, actual printed mat and real-network speech latency still require hands-on verification. Generated dimensions, instructions and label placement should be reviewed before teaching.
