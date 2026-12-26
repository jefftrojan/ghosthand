# A rocket lesson in two minutes

**Solo, no camera.** Open Forge on the home page. Choose 3D, then Rocket. Orbit to see the fins, try Resize and export the GLB. The [walkthrough](../public/demo.mp4) shows the two-device lesson with simulated inputs. [Read the pitch](../public/GhostHand-Pitch.pdf).

**Two devices.** Use a phone in landscape above a well-lit, textured desk and a laptop. Use headphones when both are in the same room.

1. Start a session on the phone. Allow camera and mic. Join with the code on the laptop and allow the mic. Keep the code private.
2. On the laptop choose Virtual mat, Adjust mat and Angled. Fit the corners, choose Done and Pin to surface. Wait for both screens to show Surface pinned.
3. Open Forge, choose 3D and Rocket, check On both screens and close the editor. Hide the grid. Move the phone slowly while keeping the desk in view. If the model disappears, return to the original framing.
4. Hold the phone still. Choose Hand control on the laptop. Keep the desk clear until prompted. Pinch near a white base dot, wait for Grabbed, then lift slowly. Pinch with the other hand to turn or resize. If detection struggles, choose Place 3D and adjust the height by hand.
5. Stop hands. Draw an arrow at one fin. Ask the learner why it sits behind the centre of mass. Have them identify the corresponding fin after turning the model. The arrow marks a location on the mat and does not attach itself to a moving mesh.

The prototype estimates height and tracks a plane. It needs visible texture and does not map an entire room. A device switch or camera flip may require pinning again. On Vercel, a new function instance can lose room state. See the [hosting limits and single-server option](DEPLOY.md).
