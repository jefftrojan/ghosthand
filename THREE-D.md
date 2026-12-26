# Forge 3D

The 3D workspace uses editable geometric models. Shape generation runs once per request. The two browsers then exchange model data and render their own views with Three.js. No 3D file uploads or per-frame AI calls are required.

## Try it in a minute

1. On the laptop open **http://localhost:8090**, choose **Forge → 3D**, then select **Robot arm**, **Rocket**, **House** or **Telescope**. These local examples use no API credits.
2. Select **Move** to drag a model on the 180 × 140 mm workspace. With **Rotate**, drag horizontally to turn or vertically to tilt. With **Resize**, drag up or right to enlarge. **Orbit** changes only your viewing angle. Scroll or pinch to zoom. **Focus**, top view and reset view help locate objects.
3. Use the inspector for exact center coordinates, width, length, Z size, lift and rotations. Length runs along the paper. Z size runs up from the paper. Open **Materials** to recolor groups of solids. Use **Edit individual solid** to reposition, scale, turn or remove one piece. Local dimensions are fitted back into the outer model dimensions. Undo reverses the last edit.
4. Choose **Download GLB** to export the entire scene as one binary glTF file. It uses meters and a Y-up root. The editor grid, labels, selection and controls are excluded. The GLB is for external viewers. GhostHand does not import arbitrary GLBs.

## Generate with AI

On the host laptop, select Mistral. **Model** replaces the board with a single assembly. **Kit** creates independent pieces. **Add object** appends one. **Lesson** creates a sequence. **Edit** sends the current design along with the instruction. Generation can take several seconds, while manipulation happens directly on the device. Use the microphone button for a short command and check the transcription before sending.

Example prompts:

- Model — A brass desk lamp with a heavy round base, two jointed rods, a red cone shade and a white bulb. Make the joints touch.
- Model — A blue observatory telescope tilted 25 degrees, with a gold rim and a 45 mm tripod.
- Kit — Three separately movable gears with 12, 18 and 24 teeth, aligned across the board with a 12 mm gap.
- Lesson — A small house in three pieces. Show where to place the foundation, walls and roof in three steps.

Models use a bounded language of geometric solids. A single custom assembly has up to 32 solids. Some common objects, including gears and telescopes, use parameterized geometry. The AI can misjudge connections, dimensions or proportions. Check the result before using it to teach. Use Kit when parts need independent movement. Switching to 2D retains the 3D data, but custom solids may appear as schematic placeholders.

## Virtual mat on a desk or background

1. Start with the phone steady, preferably landscape, pointed at a flat surface. Start a session on the phone and join on the laptop. Both screens need the current build.
2. Once live, choose **Virtual mat** in the laptop toolbar. Switching mat mode on or off clears existing annotations. The model stays in the room.
3. Choose **Adjust mat**. Use **Overhead** or **Angled**, then drag the four lime handles to fit the surface. Select **Done**. The grid covers the 180 × 140 virtual millimeter design area, with 10-unit spacing. Physical measurements depend on the scale you set. For a closer match, align the edges with an area measuring 18 × 14 cm using a ruler.
4. Open **Forge → 3D → Rocket**. Make sure sharing is active, then close Forge. **Hide grid** leaves the virtual surface and models active. Choose **Hand control** and keep the desk empty until prompted. Pinch at the base and lift.
5. For camera movement choose **Pin to surface** as described below. Without pinning, the mat stays fixed in the video frame.

## Pin to surface

1. Join on both devices. Pick a stationary surface with distinctive detail across the grid. A printed poster you already have, a textured desk, a patterned rug or a mural can work. Avoid moving people, reflections, blank walls and repeated tile patterns. Keep all four corners on one plane.
2. Use **Adjust mat** before pinning. For a wall viewed straight on, start with **Overhead**. For a desk viewed at a slant, start with **Angled**. Match the surface perspective and choose **Done**.
3. Remove hands and keep the phone steady. Choose **Pin to surface** on the laptop and wait for **Surface pinned** on both devices. If either says **Too little detail**, unpin and choose a different area.
4. Move slowly, keeping much of the original surface visible. **Hide grid** preserves the pin. **Hand control** remains available. In wall mode the model projects out from the wall, so height is distance away from that surface. It does not infer gravity or reconstruct the room.
5. If tracking is lost, return to the original framing. Unpin and pin again after a reload, camera flip or orientation change. **Adjust mat** clears the pin.

Each device uses a dedicated worker with jsfeat to compare the live video against its own reference. Optical flow, robust perspective fitting and descriptor matching estimate where the original flat surface appears. The hand mask also maps back to the background reference. Reference images stay in memory and are discarded when the pin is released. Rapid movement, camera blur, strongly changing light or large changes of viewpoint can break tracking. The two devices can briefly disagree. There is no persistent room map.

To run the paired synthetic camera test set PIN=1 and VIRTUAL=1, with URL pointing to the desk and PHONE pointing to the phone origin, then run `node tests/mat.mjs`.

The guide sends normalized corner positions and grid visibility through the room preview channel. They are cached for reconnects in the current browser tab. Run the no-print test with `URL=http://localhost:8090 VIRTUAL=1 node tests/mat.mjs` while the local build is running.

## Place on paper

1. Print the first page of GhostMats.pdf at A4 landscape, 100%. Check the 50 mm reference. Keep all four markers visible in diffuse lighting.
2. Start the Forge launcher. Open the printed HTTPS address on the phone, then **Start a session**. A trusted local certificate is needed for reliable camera use. Join with the code from **http://localhost:8090** on the laptop.
3. Turn on **GhostMat**. Once both devices show **Mat locked**, open Forge from the guide toolbar. Choose **3D** and generate a model, load a sample, or use **Share saved design**. Make sure **On both screens** is active. Close the editor.
4. Click **Place 3D**. For a kit, select the object. Click or drag on the paper in the camera view. Adjust **Turn**, **Size** and **Height**. Choose **Done placing** to draw annotations again. Open Forge to adjust height or orbit around the object.
5. If the mat disappears, uncover the markers and steady the camera. The overlay hides when tracking is lost. Outside GhostMat mode models use a screen-relative view. Snapshots save a combined PNG, and a frozen frame does not keep tracking the physical mat.

Use a modern WebGL 2 browser with hardware acceleration. The four marker centers define the floor plane. Object height uses an estimated focal length. It can drift at steep angles and with wide-angle cameras. This is a visual learning aid. Hand masking works in live Hand control mode. Other physical objects have no tracked depth. Virtual placements do not modify the paper.

## Hand control

Mount the phone in landscape about 25–35° from straight overhead. For a printed mat, keep all four markers in view. Keep the phone and paper still and use even lighting. Keep the laptop guide tab visible. After sharing a 3D model, close Forge and select **Hand control** on the laptop. Allow a few seconds for the local detector to load. The laptop analyzes the existing camera feed using MediaPipe in a dedicated worker. The room carries the design and approximate rectangular hand regions. Full hand landmarks stay on the laptop. Each screen compares the video in those regions to its own clear reference frame to show real fingers in front of the model.

- Keep hands out of frame until **Show hands above mat** appears.

- Move your thumb and index finger over a white base dot. The cyan ring follows their midpoint.
- Pinch near the mat and wait for **Grabbed**. Slide to move, or raise your hand slowly with a steady wrist. Watch the height readout and the shadow on the mat. Lower your hand to put the model down.
- The second pinch locks the current height. Hold the first pinch. Pinch with the other hand a few centimeters away, keeping both hands in view. Spread or close the distance to scale, or turn the line between the hands to rotate around the vertical axis.
- Open both hands to let the object fall back onto the paper. **Stop hands** unloads the detector. **Place 3D** returns to manual controls.

Height is estimated from changes in apparent palm size relative to the start of each pinch. The range is 0–80 mm. Tilting the wrist or zooming can change the estimate. Use **Place 3D → Height** to set a precise virtual height manually. Hand masking treats foreground fingers as closer than the model. It cannot distinguish fingers wrapping behind an object. Strong shadows, camera motion or similar hand and paper colors can leave visible edges. For a fresh reference, stop hand control, clear the mat and enable it again. If tracking pauses, uncover all markers. Use a recent desktop Chrome guide with WebAssembly SIMD support.

The bundled [MediaPipe Hand Landmarker model](https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task) is used with the MediaPipe Tasks Vision package. Test with the supplied scripts or set HAND_IMAGE to the local path of MediaPipe’s right_hands.jpg test fixture for the optional detection check.

## Verification

Run `npm test`, then `npm run test:3d` with Chrome and the desk running. For both origins set PHONE to the printed HTTPS origin. No paid calls are made by default. Tests use simulated cameras, including a moving and tilted marker sheet. The editor test checks 3D manipulation and the binary GLB container. Use the physical devices to evaluate latency, battery, tracking and permissions. See FORGE.md for local server setup, credential rotation and privacy.
