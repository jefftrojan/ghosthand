# GhostHand

A student shows a workbench on their phone. A tutor joins from a laptop, puts a 3D rocket on the desk and points at a fin. The student can turn the rocket by hand while both people watch.

[Open GhostHand](https://ghosthand-ivory.vercel.app/) · [Watch the demo](https://ghosthand-ivory.vercel.app/demo.html) · [Pitch deck](public/GhostHand-Pitch.pdf) · [Judge walkthrough](docs/JUDGES.md) · [Architecture](docs/ARCHITECTURE.md) · [Vercel deployment](docs/DEPLOY.md) · [Credits](docs/CREDITS.md)

![Laptop and phone displaying the same arrow on a rocket in a simulated camera feed](docs/shared-arrow.jpg)

## Run locally with Node 24

```sh
npm ci
npm run build
npm start
```

Open http://localhost:8080 and try Forge without credentials. The walkthrough at /demo.html uses simulated gestures and camera input. The public app includes ready-made 3D models. Paid AI and speech integrations run only on the local desk. For a phone, use a trusted HTTPS origin.

**[Forge 3D quick start](THREE-D.md)** · Generate models, position them on a virtual mat or printed GhostMat, and export GLB files.

For the AI-enabled two-device workflow, see [Forge setup, controls and verification](FORGE.md). The Forge launcher uses laptop port 8090 and Wi-Fi port 8445.

GhostHand lets one person show a physical task through their camera while a guide talks, points and draws over the same view. No account or API key is required for native WebRTC.

## Try it on this Mac

Open [GhostHand](http://localhost:8080). If the server has stopped, double-click **Start GhostHand.command**, choose **1**, and leave the Terminal window running. Control-C stops the server. Run the clean install above first.

- Try the pen, arrow and circle on the circuit board without granting any permissions.
- For a call, select **Start a session** and enable the camera and microphone. Copy the invite. Open it in a different browser window or profile and select **Join session**. The guide needs microphone permission only.
- Use headphones or mute one microphone when both devices are in the same room. A localhost invite works on this computer only.

## Phone and laptop on the same Wi-Fi

1. Connect both devices to the same trusted network. Avoid guest networks with client isolation. On the Mac, launch **Start GhostHand.command** and choose **2**. This starts a separate server bound to the selected private network address, normally on port 8443. The localhost room does not transfer to it.
2. Open the **printed HTTPS address on both devices**. If the wrong adapter was selected, set LAN_IP in .env to the Mac's Wi-Fi IPv4 address. The Mac needs to allow inbound connections for this app.
3. Both browsers need a trusted HTTPS connection for dependable camera and microphone access. For local development the launcher generates a 14-day self-signed leaf certificate in .local-tls, specific to the address. It does not install or trust it. Many phones reject this certificate. For those devices, supply a certificate trusted by both browsers that covers the LAN IP, with TLS_CERT and TLS_KEY in .env. Restart the Wi-Fi server. Never share the private key. An HTTPS deployment with a trusted hostname also works.
4. On the phone tap **Start a session**. On the laptop tap **Join with code** and enter the ten characters. Or use the invitation link. The code grants access to the camera and audio. Keep it private.
5. Set the phone on a stand. On the laptop drag the pen over an object. For a moving phone, use **Freeze** before drawing. **Save** exports a local PNG with the committed annotations. **End** closes the room for both people.

For Android with an existing authorized USB debugging setup, an alternative is to run `adb reverse tcp:8080 tcp:8080` on the Mac and use http://localhost:8080 in Chrome on both devices. Remove the port mapping afterward with `adb reverse --remove tcp:8080`. This option was not tested here.

## Tools and tracking

| Action | Control |
|---|---|
| Point or pulse | V, then move or tap |
| Pen, arrow, circle, numbered step | P, A, C, N |
| Undo last mark | Command-Z or Ctrl-Z |
| Freeze or resume | F |
| Mute or unmute | M |
| Exit focus and return to pointer | Escape |
| Inspect connection, resolution and room revision | Activity icon |

In ordinary live mode drawings stay in screen coordinates. Camera switches, orientation changes and mode transitions clear incompatible marks. Save a copy first. A freeze sends one JPEG to the room and displays it on both devices. **The underlying camera and microphone continue streaming while the image is frozen.** Either participant can save a snapshot.

For physical anchoring, print [GhostMat](public/ghostmat.svg) on A4 landscape with the entire page visible. Put flat objects inside the dotted rectangle. Select **GhostMat** and wait for **Mat locked** on both screens. Use diffuse light, avoid glare, and keep all four markers in view. Move the camera slowly. A covered marker hides the overlay until the mat is reacquired. Annotations follow the plane of the paper. A part moved separately from the paper will not carry its mark with it. If tracking is unstable, switch off GhostMat and freeze a frame.

## Clean install and deployment

Use Node.js 24 with npm and a current browser. The source archive excludes node_modules, dist, certificates and secrets.

```sh
npm ci
npm run build
npm start
```

Use `npm run lan` for the Wi-Fi server. OpenSSL must be available to generate a local development certificate. Rebuild after editing the client. The Node server serves the compiled Vite application, /health, and Socket.IO on the same port.

The [Dockerfile](Dockerfile) builds a single-process container. Example for local testing with Docker installed:

```sh
docker build -t ghosthand .
docker run --rm -p 127.0.0.1:8080:8080 ghosthand
```

The optional [Fly.io template](fly.toml) selects Singapore, HTTPS, one shared CPU and 512 MB of memory. For a future deployment, create a unique app in your chosen organization, set its name with the Fly CLI app flag, and deploy with a single machine. For example, after reviewing charges and choosing to publish:

```sh
fly apps create YOUR_UNIQUE_NAME
fly deploy --app YOUR_UNIQUE_NAME --ha=false
```

Use a proxy that supports WebSocket upgrades and preserves the Host header. Avoid multiple replicas until session state is externalized. A restart or machine stop discards all rooms.

## Media options

- **Native WebRTC** is the default. Video and audio flow between browsers. The client uses Google's public STUN endpoint for ICE discovery. Set ICE_SERVERS to an empty JSON array in .env for LAN-only discovery without that service. Direct connectivity may fail through restrictive firewalls or NAT. Use an appropriate TURN service or Agora before relying on cross-network calls.
- **TURN** can be configured with ICE_SERVERS as a JSON array of RTCIceServer objects. Clients receive the configured entries, so use expiring credentials. No relay subscription is included.
- **Agora** activates when both AGORA_APP_ID and AGORA_APP_CERTIFICATE are supplied on the server. Copy .env.example to .env for local use. Use a secret manager for hosting. Choose a token-enabled project. The Node process signs channel- and UID-specific tokens and the browser loads the Agora SDK on demand. Diagnostics shows the chosen transport. Agora credentials were unavailable for live verification. Run the two-device checklist again after configuring the service.

## How the implementation fits together

- **src/main.tsx** handles room entry, the practice surface, role-specific controls, keyboard shortcuts, and recovery. React state holds UI and session data. High-frequency input stays outside the React render loop.
- **src/media.ts** handles local capture, playback, native offer/answer and ICE signaling, or Agora publishing and token renewal. The camera owner initiates native negotiation.
- **src/overlay.ts** projects normalized points onto the contained video rectangle. Cursor and draft events are volatile. Completed marks use acknowledged operations and unique IDs. A frozen image remains separate from vector marks.
- **src/tracker.ts** runs ArUco detection in a worker on each device. **src/geometry.ts** solves the forward and inverse projective transforms for the visible frame. **mat.mjs** and **board.mjs** regenerate the included SVGs.
- **server.mjs** uses the Node HTTP(S) server and Socket.IO. It checks roles, room capacity, point ranges and operation epochs. It distributes authoritative state, including one in-memory JPEG up to 1 MB. The server keeps the most recent 60 marks, reserves a disconnected guide's seat for 90 seconds, rotates the invitation on release, and sweeps empty rooms after two minutes. Rooms expire after about an hour. Recovery credentials live in session storage. No database or server-side video recorder is used.

## Verification

Run `npm test` for geometry checks. With the server on localhost:8080, run `npm run e2e` with Google Chrome installed. Use a disposable local test server. The tests use simulated media, isolated browser contexts, and a generated moving target. No real camera or microphone is needed.

The local checks passed for coordinate conversion, peer media tracks, remote drawing, guide refresh, undo, frozen state recovery after a simulated outage, PNG export, mute controls, moving mat alignment, obscured marker recovery, duplicate operations, role validation, invalid invites, third participant rejection, and room deletion. HTTPS was checked on loopback with a temporary certificate.

Still to verify on real hardware:

- [ ] iPhone Safari and Android Chrome with a laptop, including rear-camera selection, rotation, camera flip, backgrounding and audio quality.
- [ ] Place marks at the center and corners of a printed grid. Check alignment on both displays.
- [ ] Hold a 20-minute session. Check heat, dropped frames, latency and reconnection after changing networks. Use a publicly reachable trusted origin for different networks.
- [ ] Check a printed mat under actual demo lighting. Record the best working camera distance.
- [ ] Test a TURN or Agora connection under restrictive network conditions before a remote presentation.

## Credits

React, TypeScript, Vite, Socket.IO, Lucide, qrcode.react, js-aruco2 and its ARUCO_MIP_36h12 dictionary, Agora Web SDK and agora-token, Playwright, browser WebRTC and Canvas APIs. Dependency versions are pinned by package-lock.json. The board artwork and mat layout are generated by the scripts in this project.

## Mat studio

Open **Mat studio** on the homepage or in the guide's header. Choose Design grid, Circuit lab or Room planner. Add pieces from the library. Drag to the nearest millimeter, edit center coordinates, rotate, duplicate or remove a selected part. Each template saves locally in the current browser. Reset sample and Blank board replace that template's current layout. Save SVG keeps a separate copy. Print at A4 landscape, 100% scale and check the 50 mm reference. The [print pack](public/GhostMats.pdf) includes a blank sheet and three samples.

In a live session the guide can use **Share as frozen board**. This sends a static rendering, clears annotations and keeps the underlying camera and voice active. Use Resume before sharing another layout. For physical measurement switch on GhostMat, wait for Mat locked, then use the guide's **Measure** tool. Drag across an object lying flat on the paper. Estimates use the physical spacing between marker centers (247 × 160 mm), including on the 1:50 plan. The ruler measures the printed page, while Mat studio shows furniture sizes at room scale. The circuit board represents component placement only. Physical accuracy depends on print scale, camera angle and marker detection. Do not rely on these estimates for precision work.
