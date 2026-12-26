# Deploy GhostHand on Vercel

[Import jefftrojan/ghosthand](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fjefftrojan%2Fghosthand) or select **Add New Project** and import the existing GitHub repo. Use the root directory, Vite, Node 24 and Fluid compute. Keep the repository build settings in vercel.json. Leave environment variables blank for the first deploy. Open the production URL in a signed-out window before sharing it.

## What runs where

Vercel serves the Vite client, pitch PDF and demo. The browser uses WebSocket transport at `/api/realtime/socket.io`. The Node Function exports the HTTP server with Socket.IO attached. The app uses WebRTC by default. Forge samples work without keys. Public builds disable paid generation and speech. Keep the local .env and certificates off Vercel and GitHub.

**Use short sessions for this MVP.** The function has a 300-second duration limit. A socket can close at that boundary. Room state exists only in the process that created it. Two clients on different instances or a cold restart can lose the room even when both have a good network connection. A regional deployment alone cannot guarantee affinity. The automatic reconnect feature needs the original room to survive. See [Vercel WebSockets](https://vercel.com/docs/functions/websockets).

## Check the public build

1. Visit /demo.html and /GhostHand-Pitch.pdf. In the app, open Forge, choose 3D and orbit Rocket.
2. On a phone start a session. On a laptop join with the code. Confirm camera, speech and a shared arrow. Check the Activity panel. Use headphones to avoid echo.
3. Fit a Virtual mat to a textured desk. Pin, share the rocket and slowly pan. Return to the original view if tracking drops. End the session and confirm the old invitation fails.
4. If the code fails on a different network or after reprovisioning, check socket upgrades and instance placement. If the room joins but video fails, check camera permissions and ICE connectivity. Configure temporary TURN credentials via ICE_SERVERS, or set both AGORA_APP_ID and AGORA_APP_CERTIFICATE in server settings and redeploy. Verify Agora mode in Activity. Treat public token issuance as billable and add access controls before enabling paid providers.

## Reliable room hosting for longer sessions

Keep the frontend on Vercel. Run the included Dockerfile as **one always-on process** on a host supporting HTTPS and WebSockets. Set FRONTEND_ORIGIN on that host to the exact Vercel production origin, with no trailing slash. Preserve the Host header through the proxy. Check /health on that host. Set VITE_REALTIME_URL on Vercel to the HTTPS origin of that host with no path and redeploy. This overrides the Vercel function path and uses /socket.io on the dedicated host. Only public addresses belong in VITE_ variables.

To scale further, move room state and role locks to a shared store and use an adapter to distribute events. The current process loses rooms on restart.
