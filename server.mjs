import { api } from './forge-api.mjs'
import { design, starter, cleanText } from './src/forge-model.ts'
import http from 'node:http'
import https from 'node:https'
import { readFileSync, existsSync, createReadStream } from 'node:fs'
import { randomBytes, randomUUID } from 'node:crypto'
import { resolve, extname } from 'node:path'
import { networkInterfaces } from 'node:os'
import { Server } from 'socket.io'
import agora from 'agora-token'
const env = process.env,
  port = +env.PORT || 8080,
  root = resolve(env.WEB_ROOT || 'dist')
if (env.ICE_SERVERS && !Array.isArray(JSON.parse(env.ICE_SERVERS)))
  throw Error('ICE_SERVERS must be a JSON array')
const managed = !!(env.AGORA_APP_ID && env.AGORA_APP_CERTIFICATE)
const tls = env.TLS_CERT && env.TLS_KEY
const localIP =
  env.LAN_IP ||
  Object.values(networkInterfaces())
    .flat()
    .find(
      (x) =>
        !x.internal &&
        x.family === 'IPv4' &&
        /^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(x.address),
    )?.address
const application = (req, res) => {
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('X-Frame-Options', 'DENY')
  res.setHeader('Referrer-Policy', 'no-referrer')
  res.setHeader('Cache-Control', 'no-store')
  const url = req.url.split('?')[0]
  if (url.startsWith('/api/forge')) return api(req, res, url)
  if (url === '/health') return res.end('ok')
  const file = resolve(
    root,
    '.' + (/^\/(|room|join)$/.test(url) ? '/index.html' : url),
  )
  const mime = {
    '.js': 'text/javascript',
    '.css': 'text/css',
    '.html': 'text/html',
    '.svg': 'image/svg+xml',
    '.pdf': 'application/pdf',
    '.png': 'image/png',
    '.mp4': 'video/mp4',
    '.vtt': 'text/vtt',
  }[extname(file)]
  if (!file.startsWith(root + '/') || !mime || !existsSync(file)) {
    res.writeHead(404)
    return res.end()
  }
  res.setHeader('Content-Type', mime)
  createReadStream(file)
    .on('error', () => res.destroy())
    .pipe(res)
}
const server = tls
  ? https.createServer(
      { key: readFileSync(env.TLS_KEY), cert: readFileSync(env.TLS_CERT) },
      application,
    )
  : http.createServer(application)
const socketOptions = {
  ...(process.env.GHOSTHAND_FUNCTION === '1'
    ? { path: '/api/realtime', addTrailingSlash: false, transports: ['websocket'], serveClient: false }
    : {}),
  maxHttpBufferSize: 1100000,
  pingInterval: 9000,
  pingTimeout: 10000,
  allowRequest: (req, done) => {
    try {
      done(
        null,
        !req.headers.origin ||
          new URL(req.headers.origin).host === req.headers.host ||
          (!!env.FRONTEND_ORIGIN && req.headers.origin === env.FRONTEND_ORIGIN),
      )
    } catch {
      done(null, false)
    }
  },
}
const io = new Server(server, socketOptions)
if (tls && env.DESK_PORT) {
  const desk = http.createServer(application)
  io.attach(desk, socketOptions)
  desk.listen(Number(env.DESK_PORT), '127.0.0.1', () =>
    console.log('Guide http://localhost:' + env.DESK_PORT),
  )
}
const rooms = new Map(),
  limiter = new Map()
const secret = () => randomBytes(24).toString('base64url')
const code = () =>
  Array.from(
    randomBytes(10),
    (n) => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[n % 32],
  ).join('')
const other = (s) => (s === 'student' ? 'guide' : 'student')
function credentials(r, role) {
  const uid = role === 'student' ? 1 : 2
  if (managed)
    return {
      appId: env.AGORA_APP_ID,
      channel: r.channel,
      uid,
      token: agora.RtcTokenBuilder.buildTokenWithUid(
        env.AGORA_APP_ID,
        env.AGORA_APP_CERTIFICATE,
        r.channel,
        uid,
        agora.RtcRole.PUBLISHER,
        1800,
        1800,
      ),
    }
  return {
    iceServers: env.ICE_SERVERS
      ? JSON.parse(env.ICE_SERVERS)
      : [{ urls: 'stun:stun.l.google.com:19302' }],
  }
}
function close(r) {
  clearTimeout(r.release)
  rooms.delete(r.id)
  for (const s of Object.values(r.peers))
    if (s) {
      s.emit('ended')
      s.leave(r.id)
    }
}
const snapshot = (r) => ({
  epoch: r.epoch,
  rev: r.rev,
  items: r.items,
  frame: r.frame,
  mat: r.mat,
  forge: r.forge,
})
function publish(r, reset = false) {
  if (reset) {
    r.epoch++
    r.items = []
  }
  r.rev++
  if (reset) io.to(r.id).emit('snapshot', snapshot(r))
  else io.to(r.id).emit('items', { items: r.items, rev: r.rev, epoch: r.epoch })
}
const point = (p) =>
  p &&
  Number.isFinite(p.x) &&
  Number.isFinite(p.y) &&
  p.x >= 0 &&
  p.y >= 0 &&
  p.x <= 1 &&
  p.y <= 1
function clean(d) {
  if (
    !d ||
    typeof d.id !== 'string' ||
    d.id.length > 64 ||
    typeof d.color !== 'string' ||
    !['pen', 'arrow', 'ring', 'step'].includes(d.tool) ||
    !/^#[a-f0-9]{6}$/i.test(d.color) ||
    !Array.isArray(d.points) ||
    !d.points.length ||
    d.points.length > 1500 ||
    !d.points.every(point)
  )
    return
  return {
    id: d.id,
    tool: d.tool,
    color: d.color,
    points: d.points.map(({ x, y }) => ({ x, y })),
  }
}
io.on('connection', (s) => {
  let r,
    role,
    events = 0,
    windowStart = Date.now()
  const active = () => r && rooms.get(r.id) === r && r.peers[role] === s
  s.use(([event], next) => {
    if (Date.now() - windowStart > 1000) {
      windowStart = Date.now()
      events = 0
    }
    if (++events > 170) return s.disconnect(true)
    if (event === 'enter' || active()) next()
  })
  s.on('enter', (data, ack) => {
    if (!data || typeof ack !== 'function' || active()) return
    const ip = s.handshake.headers['fly-client-ip'] || s.handshake.address
    const n = limiter.get(ip) || 0
    limiter.set(ip, n + 1)
    if (n > 100)
      return ack({ error: 'Too many attempts. Try again in one minute.' })
    if (data.create === true) {
      if (rooms.size >= 100) return ack({ error: 'Server is full' })
      r = {
        topic: cleanText(data.topic, 120),
        forge: cleanText(data.topic, 120)
          ? { ...starter(cleanText(data.topic, 120)), visible: false }
          : undefined,
        id: randomUUID(),
        invite: code(),
        channel: randomUUID(),
        student: secret(),
        guide: null,
        peers: {},
        items: [],
        rev: 0,
        epoch: 1,
        mat: false,
        frame: null,
        seen: new Set(),
        born: Date.now(),
      }
      role = 'student'
      rooms.set(r.id, r)
    } else if (data.invite) {
      r = [...rooms.values()].find((x) => x.invite === data.invite)
      if (!r || r.peers.guide || r.guide)
        return ack({
          error:
            'Code unavailable. Check the code or wait for the guide to leave.',
        })
      role = 'guide'
      r.guide = secret()
    } else {
      r = rooms.get(data.id)
      if (!r || !data.key || ![r.student, r.guide].includes(data.key))
        return ack({ error: 'Session expired. Start a new room.' })
      role = r.student === data.key ? 'student' : 'guide'
    }
    const old = r.peers[role]
    r.peers[role] = s
    if (old) {
      old.emit('ended')
      old.leave(r.id)
    }
    s.join(r.id)
    r.empty = null
    ack({
      id: r.id,
      key: r[role],
      role,
      topic: r.topic,
      invite: role === 'student' ? r.invite : undefined,
      base: tls && localIP ? 'https://' + localIP + ':' + port : undefined,
      rtc: credentials(r, role),
      state: snapshot(r),
      peer: !!r.peers[other(role)],
    })
    s.to(r.id).emit('peer', true)
  })
  s.on('renew', (ack) => {
    if (typeof ack === 'function') ack(credentials(r, role))
  })
  s.on('signal', (data) => {
    if (
      !managed &&
      data &&
      typeof data === 'object' &&
      (typeof data.id === 'string' || data.ready === true)
    )
      s.to(r.id).emit('signal', data)
  })
  s.on('motion', (d) => {
    if (role !== 'guide' || d?.epoch !== r.epoch || !point(d)) return
    const preview = d.preview && clean(d.preview)
    s.to(r.id).volatile.emit('motion', {
      x: d.x,
      y: d.y,
      epoch: d.epoch,
      preview,
      color: String(d.color).slice(0, 7),
      tap: !!d.tap,
    })
  })
  s.on('forge', (data, ack) => {
    if (typeof ack !== 'function') return
    if (
      role !== 'guide' ||
      !Array.isArray(data?.objects) ||
      data.objects.length > 24 ||
      JSON.stringify(data).length > 110000
    )
      return ack(false)
    r.forge = design(data)
    s.to(r.id).emit('forge', r.forge)
    ack(true)
  })
  s.on('op', (d, ack) => {
    if (
      !d ||
      typeof ack !== 'function' ||
      typeof d.id !== 'string' ||
      d.id.length > 64
    )
      return
    if (r.seen.has(d.id)) return ack(true)
    if (r.epoch !== d.epoch) return ack(false)
    let reset = false
    if (d.kind === 'clear') r.items = []
    else if (d.kind === 'undo' && role === 'guide') r.items.pop()
    else if (d.kind === 'add' && role === 'guide') {
      const a = clean(d)
      if (!a) return ack(false)
      if (a.tool === 'step')
        a.number = r.items.filter((x) => x.tool === 'step').length + 1
      r.items.push(a)
      if (r.items.length > 60) r.items.shift()
    } else if (
      d.kind === 'freeze' &&
      !r.frame &&
      Buffer.isBuffer(d.frame) &&
      d.frame.length <= 1000000 &&
      d.frame[0] === 255 &&
      d.frame[1] === 216
    ) {
      r.frame = d.frame
      r.mat = false
      reset = true
    } else if (d.kind === 'resume' && r.frame) {
      r.frame = null
      reset = true
    } else if (d.kind === 'mat' && !r.frame) {
      r.mat = !r.mat
      reset = true
    } else if (d.kind === 'rotate' && role === 'student' && !r.frame) {
      reset = true
    } else return ack(false)
    r.seen.add(d.id)
    if (r.seen.size > 500) r.seen.delete(r.seen.values().next().value)
    publish(r, reset)
    ack(true)
  })
  s.on('end', () => close(r))
  s.on('disconnect', () => {
    if (!active()) return
    delete r.peers[role]
    if (role === 'guide') {
      const room = r,
        key = r.guide
      clearTimeout(room.release)
      room.release = setTimeout(() => {
        if (!room.peers.guide && room.guide === key && rooms.has(room.id)) {
          room.guide = null
          room.invite = code()
          room.peers.student?.emit('invite', room.invite)
        }
      }, 90000)
      room.release.unref()
    }
    if (!Object.keys(r.peers).length) r.empty = Date.now()
    s.to(r.id).emit('peer', false)
  })
})
setInterval(() => {
  limiter.clear()
  for (const r of rooms.values())
    if (
      Date.now() - r.born > 3600000 ||
      (r.empty && Date.now() - r.empty > 120000)
    )
      close(r)
}, 60000).unref()
export default server
if (process.env.GHOSTHAND_FUNCTION !== '1' && process.argv[1] && ['server.mjs', 'lan.mjs'].includes(process.argv[1].split(/[\\/]/).pop()) && !env.VERCEL)
  server.listen(port, env.HOST || '127.0.0.1', () =>
  console.log(
    'GhostHand',
    tls ? 'https://' + localIP + ':' + port : 'http://localhost:' + port,
    managed ? 'Agora' : 'WebRTC',
  ),
)
