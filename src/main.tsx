import { centered, validCorners, type Surface } from './virtual'
import { Grid3X3 } from 'lucide-react'
import Forge from './Forge'
import { type Design, type Part, part } from './forge-model'
import { Sparkles, ChevronLeft, ChevronRight } from 'lucide-react'
import React, { useState, useRef, useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import { io } from 'socket.io-client'
import { QRCodeSVG } from 'qrcode.react'
import {
  ArrowRight,
  ArrowUpRight,
  Video,
  Hash,
  HelpCircle,
  X,
  Mic,
  MicOff,
  MousePointer2,
  Pencil,
  Circle,
  Undo2,
  Trash2,
  CircleDot,
  PhoneOff,
  Scan,
  SwitchCamera,
  Download,
  Copy,
  Check,
  Users,
  Pause,
  Play,
  RotateCcw,
  LockKeyhole,
  Volume2,
  Activity,
  Camera,
  Hand,
  Wifi,
  Maximize2,
  Minimize2,
} from 'lucide-react'
import { acquire, Call } from './media'
import { overlay, type State, type Tool } from './overlay'
import './style.css'
import Studio from './Studio'
import { Layers, Ruler } from 'lucide-react'
const relay = import.meta.env.VITE_REALTIME_URL
const socket = io(relay || location.origin, {
  addTrailingSlash: Boolean(relay || !import.meta.env.VITE_SOCKET_PATH),
  path: relay ? '/socket.io' : import.meta.env.VITE_SOCKET_PATH || '/socket.io',
  autoConnect: false,
  transports: ['websocket'],
})
const tools = [
  ['pointer', 'Pointer', MousePointer2],
  ['pen', 'Pen', Pencil],
  ['arrow', 'Arrow', ArrowUpRight],
  ['ring', 'Circle', Circle],
  ['step', 'Step', CircleDot],
] as const
const colors = ['#bdff4b', '#58ccff', '#ff726b', '#ffcd4b', '#ffffff']
const logo = (
  <div className="logo">
    <img src="/mark.svg" alt="" />
    GhostHand
  </div>
)
function Button({
  icon: Icon,
  label,
  active,
  onClick,
  disabled,
  cls = '',
  show = false,
}: any) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      disabled={disabled}
      className={'icon ' + cls + (active ? ' selected' : '')}
      onClick={onClick}
    >
      <Icon size={20} />
      {show && <span>{label}</span>}
    </button>
  )
}
function Modal({ close, children }: any) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    ref.current?.showModal()
  }, [])
  return (
    <dialog
      ref={ref}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <div className="modal">
        <Button icon={X} label="Close" cls="close" onClick={close} />
        {children}
      </div>
    </dialog>
  )
}
function Practice() {
  const canvas = useRef<HTMLCanvasElement>(null),
    video = useRef<HTMLVideoElement>(null)
  const [tool, set] = useState<Tool>('pen'),
    [touched, touch] = useState(false)
  const settings = useRef({ guide: true, active: true, color: colors[0], tool })
  settings.current.tool = tool
  const clear = useRef(() => {})
  useEffect(() => {
    const v = video.current!
    const state: State = { items: [], epoch: 1, rev: 0, mat: false }
    const engine = overlay(
      v,
      canvas.current!,
      settings.current,
      () => {},
      (m) => {
        state.items.push(m)
        if (state.items.length > 60) state.items.shift()
        engine.reset(state)
      },
      () => {},
    )
    const img = new Image()
    img.onload = () => {
      const c = document.createElement('canvas')
      c.width = 1520
      c.height = 1200
      c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height)
      c.toBlob(
        async (b) => {
          if (b) {
            state.frame = await b.arrayBuffer()
            engine.reset(state)
          }
        },
        'image/jpeg',
        0.97,
      )
    }
    img.src = '/board.svg'
    clear.current = () => {
      state.items = []
      engine.reset({ ...state, epoch: ++state.epoch })
      touch(false)
    }
    return () => engine.stop()
  }, [])
  return (
    <div className="demo">
      <video hidden ref={video} />
      <canvas
        aria-label="Practice drawing board"
        ref={canvas}
        onPointerDown={() => touch(true)}
      />
      <div className="demoTop">
        <span>
          <i />
          Interactive demo
        </span>
        <span>Try drawing here</span>
      </div>
      {!touched && (
        <svg className="example" viewBox="0 0 760 600" fill="none">
          <g
            stroke="#bdff4b"
            strokeWidth="5"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path
              transform="translate(-21 0)"
              d="M541 166 C568 140 624 151 618 194 S544 244 527 204 Q513 169 557 154 Q581 148 591 154"
            />
            <path d="M435 81 Q504 75 529 139 L506 124 M529 139 L533 110" />
          </g>
          <g transform="translate(323 63) rotate(-5)">
            <text
              y="25"
              fontSize="34"
              fontWeight="600"
              fill="#bdff4b"
              fontFamily="Chalkboard SE, Comic Sans MS, cursive"
            >
              Reset
            </text>
          </g>
          <g transform="translate(589 216)">
            <path
              d="M0 0l13 45 8-17 20-7Z"
              fill="#bdff4b"
              stroke="#151919"
              strokeWidth="3"
            />
            <rect x="22" y="33" width="98" height="39" rx="13" fill="#bdff4b" />
            <text
              x="71"
              y="59"
              textAnchor="middle"
              fill="#151919"
              fontWeight="700"
              fontSize="21"
            >
              Guide
            </text>
          </g>
        </svg>
      )}
      <div className="demoTools bar">
        {tools.slice(0, 4).map(([id, title, icon]) => (
          <Button
            key={id}
            icon={icon}
            active={id === tool}
            label={title}
            onClick={() => set(id)}
          />
        ))}
        <em />
        <Button
          icon={RotateCcw}
          label="Reset demo"
          onClick={() => clear.current()}
        />
      </div>
    </div>
  )
}
const saved = () => JSON.parse(sessionStorage.getItem('room') || 'null')
const hash = location.hash.slice(1)
const recover = location.pathname === '/room' && saved()
function App() {
  const [topic, setTopic] = useState('')
  const [room, setRoom] = useState<any>(),
    [modal, set] = useState(hash ? 'join' : recover ? 'recover' : ''),
    [code, codeSet] = useState(hash),
    [err, error] = useState(''),
    [busy, wait] = useState(false)
  function change(name: string) {
    if (!busy) {
      error('')
      set(name)
    }
  }
  async function begin() {
    if (busy) return
    error('')
    wait(true)
    const student =
      modal === 'start' || (modal === 'recover' && saved()?.role === 'student')
    let stream: MediaStream | undefined
    try {
      stream = await acquire(student)
      if (!socket.connected) socket.connect()
      const ticket =
        modal === 'recover'
          ? saved()
          : student
            ? { create: true, topic }
            : { invite: code.replace(/[- ]/g, '').toUpperCase() }
      const data = await socket.timeout(9000).emitWithAck('enter', ticket)
      if (data.error) throw Error(data.error)
      sessionStorage.setItem(
        'room',
        JSON.stringify({ id: data.id, key: data.key, role: data.role }),
      )
      history.replaceState(null, '', '/room')
      setRoom({ ...data, stream })
    } catch (e: any) {
      stream?.getTracks().forEach((t) => t.stop())
      socket.disconnect()
      error(
        e.name === 'NotAllowedError'
          ? 'Permission denied. Allow ' +
              (student ? 'camera and microphone' : 'microphone') +
              ' access in your browser settings, then retry.'
          : e.name === 'NotFoundError'
            ? 'No compatible device found. Check your microphone and camera.'
            : e.message.includes('timeout')
              ? 'Room server unavailable. Check the connection and retry.'
              : e.message,
      )
    } finally {
      wait(false)
    }
  }
  if (room) return <Workspace room={room} />
  return (
    <div className="home">
      <header>
        {logo}
        <div className="right">
          <button className="forgeLink" onClick={() => change('forge')}>
            <Sparkles />
            Forge
          </button>
          <button
            aria-label="Mat studio"
            className="studioLink"
            onClick={() => change('studio')}
          >
            <Layers size={18} />
            Mat studio
          </button>
          <button
            className="help"
            aria-label="How it works"
            onClick={() => change('help')}
          >
            <HelpCircle size={17} />
            How it works
          </button>
        </div>
      </header>
      <main>
        <section className="intro">
          <div className="eyebrow">
            <i />
            Live visual guidance
          </div>
          <h1>
            Hands-on help,
            <br />
            <span>from anywhere.</span>
          </h1>
          <p>
            Share your camera and let someone point, draw, and guide you through
            the task in real time.
          </p>
          <div className="actions">
            <button className="primary" onClick={() => change('start')}>
              <Video />
              Start a session
              <ArrowRight />
            </button>
            <button className="secondary" onClick={() => change('join')}>
              <Hash />
              Join with code
              <ArrowRight />
            </button>
          </div>
          <div className="note">
            <LockKeyhole size={14} />
            No account needed · No video recording
          </div>
        </section>
        <Practice />
      </main>
      <footer>
        <span>GhostHand</span>
        <a href="/GhostMats.pdf" target="_blank">
          <Scan size={16} />
          Print mat pack
          <ArrowUpRight size={15} />
        </a>
      </footer>
      {modal === 'forge' ? (
        <Forge close={() => change('')} />
      ) : modal === 'studio' ? (
        <Studio close={() => change('')} />
      ) : (
        modal && (
          <Modal close={() => change('')}>
            {modal === 'help' ? (
              <>
                <h2>How it works</h2>
                <h3>1. Share your view</h3>
                <p>
                  On the device facing the task, start a session and allow
                  camera and microphone access.
                </p>
                <h3>2. Invite your guide</h3>
                <p>
                  Send the private link or code to one person. Your guide needs
                  a microphone only.
                </p>
                <h3>3. Point and draw</h3>
                <p>
                  The guide can mark your view. Keep the camera steady or freeze
                  a frame to point precisely. Changing modes clears the
                  drawings.
                </p>
                <a href="/GhostMats.pdf" target="_blank">
                  Print GhostMat for optional tracking ↗
                </a>
              </>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  begin()
                }}
              >
                <div className="modalIcon">
                  {modal === 'start' ? <Camera /> : <Hand />}
                </div>
                <h2>
                  {modal === 'start'
                    ? 'Share your camera'
                    : modal === 'join'
                      ? 'Join as guide'
                      : 'Rejoin session'}
                </h2>
                <p>
                  {modal === 'join'
                    ? 'Enter the private code from the camera owner. Allow microphone access to talk to them.'
                    : modal === 'start'
                      ? 'Your camera and microphone will be shared with the guide you invite. You can mute or end the session anytime.'
                      : 'Reconnect your devices and restore the current workspace.'}
                </p>
                {modal === 'start' && (
                  <label>
                    Room topic <small>(optional)</small>
                    <input
                      className="topicField"
                      maxLength={120}
                      value={topic}
                      onChange={(e) => setTopic(e.target.value)}
                      placeholder="e.g. How bicycle gears work"
                    />
                  </label>
                )}
                {modal === 'join' && (
                  <input
                    autoFocus
                    aria-label="Session code"
                    required
                    minLength={10}
                    maxLength={11}
                    placeholder="Session code"
                    value={code}
                    onChange={(e) => codeSet(e.target.value.toUpperCase())}
                  />
                )}
                {err && <p role="alert">{err}</p>}
                <button className="primary" disabled={busy}>
                  {busy
                    ? 'Connecting…'
                    : modal === 'start'
                      ? 'Enable camera & mic'
                      : modal === 'join'
                        ? 'Join session'
                        : 'Reconnect'}
                  <ArrowRight />
                </button>
              </form>
            )}
          </Modal>
        )
      )}
    </div>
  )
}
function Workspace({ room: r }: any) {
  const guide = r.role === 'guide',
    video = useRef<HTMLVideoElement>(null),
    canvas = useRef<HTMLCanvasElement>(null),
    audio = useRef<HTMLAudioElement>(null)
  const [state, setState] = useState<State>(r.state),
    [status, statusSet] = useState('Waiting'),
    [peer, peerSet] = useState(r.peer),
    [online, sync] = useState(true)
  const [invite, show] = useState(!guide && !r.peer),
    [muted, mute] = useState(false),
    [blocked, block] = useState(false),
    [locked, lock] = useState(false),
    [copied, copy] = useState(false)
  const [message, tell] = useState(''),
    [end, confirm] = useState(false),
    [stats, diagnose] = useState(false),
    [full, maximize] = useState(false)
  const [tool, select] = useState<Tool>('pointer'),
    [color, pick] = useState(colors[0]),
    [palette, paletteSet] = useState(false)
  const [hands, setHands] = useState(false)
  const [handStatus, statusHand] = useState('')
  const [pinStatus, setPinStatus] = useState('Finding surface…')
  const planeKey = 'ghosthand-plane-' + r.id
  const [surface, changeSurface] = useState<Surface | undefined>(() => {
    if (!r.state.mat) return
    try {
      const data = JSON.parse(sessionStorage.getItem(planeKey) || 'null')
      if (data?.epoch === r.state.epoch && validCorners(data.corners))
        return data
    } catch {}
  })
  const [editing, editPlane] = useState(false)
  function preset(tilt = false) {
    const v = video.current!
    return centered(v.videoWidth / v.videoHeight || 16 / 9, tilt)
  }
  // Reuse the transient room preview channel, including with the running LAN server.
  // Replay the four normalized corners for late arrivals and reconnects.
  useEffect(() => {
    if (!state.mat) return
    if (surface)
      sessionStorage.setItem(
        planeKey,
        JSON.stringify({ ...surface, pin: undefined, epoch: state.epoch }),
      )
    else sessionStorage.removeItem(planeKey)
    if (!guide) return
    const announce = () =>
      socket.volatile.emit('motion', {
        epoch: state.epoch,
        x: 0,
        y: 0,
        tap: !!surface?.grid,
        color: '#ffffff',
        preview: {
          id: surface?.pin ? 'plane-pin:' + surface.pin : 'virtual-plane',
          tool: 'ring',
          color: '#ffffff',
          points: surface?.corners || [{ x: 0, y: 0 }],
        },
      })
    announce()
    const id = setInterval(announce, 1000)
    return () => clearInterval(id)
  }, [surface, state.mat, state.epoch])
  useEffect(() => {
    if (!state.mat) {
      editPlane(false)
      changeSurface(undefined)
      sessionStorage.removeItem(planeKey)
    }
  }, [state.mat])
  const [slot, slotSet] = useState(0)
  const [forge, openForge] = useState(false)
  const [studio, openStudio] = useState(false)
  const [seconds, tick] = useState(0)
  const settings = useRef({ guide, tool, color, active: false }),
    call = useRef<Call | null>(null),
    engine = useRef<ReturnType<typeof overlay> | null>(null),
    current = useRef<State>(r.state)
  const frozen = !!state.frame,
    ready = online && (frozen || status === 'Live')
  function placePart(delta: Partial<Part>, selected = slot) {
    const d = current.current.forge
    if (!guide || !ready || !d?.spatial || !d.objects.length) return
    const id = Math.min(selected, d.objects.length - 1)
    updateForge({
      ...d,
      objects: d.objects.map((o, i) =>
        i === id ? part({ ...o, ...delta }) : o,
      ),
    })
  }
  Object.assign(settings.current, {
    tool,
    color,
    active: ready,
    surface,
    changeSurface,
    setPinStatus,
    editing,
    hands:
      guide &&
      hands &&
      !forge &&
      !studio &&
      !frozen &&
      state.mat &&
      !!state.forge?.spatial &&
      !!state.forge.visible,
    statusHand,
    adjust: (id: number, delta: Partial<Part>) => {
      slotSet(id)
      placePart(delta, id)
    },
    place: (x: number, y: number) => placePart({ x, y }),
  })
  const pending = useRef<Design | null>(null),
    flushTimer = useRef(0)
  function updateForge(d: Design) {
    current.current = { ...current.current, forge: d }
    setState(current.current)
    engine.current?.reset(current.current)
    pending.current = d
    if (!flushTimer.current)
      flushTimer.current = window.setTimeout(flushForge, 65)
  }
  function flushForge() {
    clearTimeout(flushTimer.current)
    flushTimer.current = 0
    const next = pending.current
    if (!next || !socket.connected) return
    pending.current = null
    socket.timeout(3500).emit('forge', next, (error: any, ok: boolean) => {
      if (error || !ok) tell('Board sync interrupted. Check your connection.')
    })
  }
  const [token, updateToken] = useState<string>(r.invite)
  const link = (r.base || location.origin) + '/join#' + token
  function leave() {
    call.current?.close()
    socket.disconnect()
    sessionStorage.removeItem('room')
    location.replace('/')
  }
  async function op(kind: string, extra: any = {}) {
    if (!socket.connected) return tell('Waiting for connection')
    const data = {
      kind,
      epoch: current.current.epoch,
      id: crypto.randomUUID(),
      ...extra,
    }
    for (let i = 0; i < 2; i++)
      try {
        const ok = await socket.timeout(3000).emitWithAck('op', data)
        if (!ok) tell('Workspace changed. Please try again.')
        return
      } catch {}
    tell('Could not sync. Reconnecting…')
    socket.disconnect().connect()
  }
  useEffect(() => {
    const c = (call.current = new Call(
      r.stream,
      video.current!,
      audio.current!,
      socket,
      !guide,
      r.rtc,
      statusSet,
      block,
    ))
    const o = (engine.current = overlay(
      video.current!,
      canvas.current!,
      settings.current,
      (d) => socket.volatile.emit('motion', d),
      (a) => op('add', a),
      lock,
    ))
    function apply(s: State) {
      current.current = s
      setState(s)
      o.reset(s)
    }
    apply(r.state)
    socket.on('invite', (token) => {
      updateToken(token)
      copy(false)
      tell('New guide invitation ready')
    })
    socket.on('snapshot', (s) => {
      if (guide && s.epoch !== current.current.epoch)
        changeSurface((prev) =>
          prev?.pin ? { ...prev, pin: undefined } : prev,
        )
      apply(s)
    })
    socket.on('forge', (forge) => apply({ ...current.current, forge }))
    socket.on('items', (s) => {
      if (current.current.epoch === s.epoch) apply({ ...current.current, ...s })
    })
    socket.on('motion', (d) => {
      const pin = d.preview?.id?.startsWith('plane-pin:')
        ? d.preview.id.slice(10)
        : undefined
      if (!pin && d.preview?.id !== 'virtual-plane') return o.motion(d)
      if (guide || d.epoch !== current.current.epoch || !current.current.mat)
        return
      const corners = d.preview.points
      if (corners.length === 1) changeSurface(undefined)
      else if (validCorners(corners))
        changeSurface((prev) =>
          prev &&
          prev.pin === pin &&
          prev.grid === d.tap &&
          prev.corners.every(
            (p, i) => p.x === corners[i].x && p.y === corners[i].y,
          )
            ? prev
            : { corners, grid: d.tap, pin },
        )
    })
    function presence(p: boolean) {
      peerSet(p)
      if (p) {
        show(false)
        copy(false)
      } else if (!guide)
        tell('Guide disconnected. Their seat is reserved for 90 seconds.')
      c.peer(p)
    }
    socket.on('peer', presence)
    // Browser network changes can strand a socket until the heartbeat times out.
    const offline = () => {
      sync(false)
      socket.disconnect()
    }
    const onlineAgain = () => {
      if (!socket.connected) socket.connect()
    }
    window.addEventListener('offline', offline)
    window.addEventListener('online', onlineAgain)
    socket.on('disconnect', () => sync(false))
    socket.on('connect', () =>
      socket.emit('enter', saved(), (d: any) => {
        if (d.error) return leave()
        if (!guide) updateToken(d.invite)
        sync(true)
        apply(
          pending.current ? { ...d.state, forge: pending.current } : d.state,
        )
        flushForge()
        presence(d.peer)
      }),
    )
    socket.on('ended', leave)
    c.start(r.peer).catch(() =>
      tell('Media connection failed. Reload to retry.'),
    )
    const timer = setInterval(() => tick((x) => x + 1), 1000)
    let wake: WakeLockSentinel | undefined
    async function stay() {
      if (!document.hidden)
        try {
          wake = await navigator.wakeLock.request('screen')
        } catch {}
    }
    stay()
    document.addEventListener('visibilitychange', stay)
    function unload() {
      c.close()
      socket.disconnect()
    }
    window.addEventListener('pagehide', unload)
    window.addEventListener('pageshow', (event) => {
      if (event.persisted) location.reload()
    })
    return () => {
      clearInterval(timer)
      wake?.release()
      o.stop()
      c.close()
      window.removeEventListener('offline', offline)
      window.removeEventListener('online', onlineAgain)
      clearTimeout(flushTimer.current)
      socket.removeAllListeners()
      document.removeEventListener('visibilitychange', stay)
      window.removeEventListener('pagehide', unload)
    }
  }, [])
  useEffect(() => {
    if (message) {
      const t = setTimeout(() => tell(''), 4000)
      return () => clearTimeout(t)
    }
  }, [message])
  function toggle() {
    r.stream.getAudioTracks()[0].enabled = muted
    mute(!muted)
  }
  async function freeze() {
    if (frozen) return op('resume')
    try {
      const before = state.epoch,
        c = engine.current!.capture(false)
      c.toBlob(
        async (b) => {
          if (!b || b.size > 1000000) return tell('Frame too large. Try again.')
          op('freeze', { epoch: before, frame: await b.arrayBuffer() })
        },
        'image/jpeg',
        0.82,
      )
    } catch {
      tell('Waiting for video')
    }
  }
  function save() {
    try {
      const a = document.createElement('a')
      a.href = engine.current!.capture(true).toDataURL()
      a.download = 'ghosthand.png'
      a.click()
    } catch {
      tell('Waiting for video')
    }
  }
  useEffect(() => {
    const keys = (e: KeyboardEvent) => {
      if (invite || end || studio || forge || e.repeat) return
      const k = e.key.toLowerCase()
      if ((e.metaKey || e.ctrlKey) && k === 'z' && guide) {
        e.preventDefault()
        op('undo')
        return
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return
      if (k === 'm') toggle()
      if (k === 'f' && ready) freeze()
      if (k === 'escape') {
        maximize(false)
        paletteSet(false)
        select('pointer')
      }
      const id = 'vpacn'.indexOf(k)
      if (guide && id >= 0) select(tools[id][0])
    }
    window.addEventListener('keydown', keys)
    return () => window.removeEventListener('keydown', keys)
  })
  useEffect(() => {
    if (!state.mat && tool === 'measure') select('pointer')
  }, [state.mat, tool])
  const liveDesign = state.forge
  const target =
    liveDesign?.objects[Math.min(slot, liveDesign.objects.length - 1)]
  const placeable =
    guide && state.mat && liveDesign?.spatial && liveDesign.visible && target
  useEffect(() => {
    if (!placeable) setHands(false)
    if (!placeable && tool === 'place3d') select('pointer')
  }, [!!placeable, tool])
  const lesson = liveDesign?.steps[liveDesign.step]
  const text = !online
    ? 'Syncing…'
    : !peer
      ? 'Waiting for ' + (guide ? 'camera' : 'guide')
      : status
  return (
    <div className={'room ' + (full ? 'full' : '')}>
      <header>
        {logo}
        <div className="status">
          <i className={online && status === 'Live' ? '' : 'amber'} />
          {text}
          <span>
            {String(Math.floor(seconds / 60)).padStart(2, '0')}:
            {String(seconds % 60).padStart(2, '0')}
          </span>
        </div>
        <div className="right">
          {guide && (
            <button
              aria-label="Forge"
              className="forgeLink"
              onClick={() => openForge(true)}
            >
              <Sparkles />
              <span>Forge</span>
            </button>
          )}
          {guide && (
            <Button
              icon={Layers}
              label="Mat studio"
              onClick={() => openStudio(true)}
            />
          )}
          <Button
            icon={Activity}
            label="Diagnostics"
            onClick={() => diagnose(!stats)}
          />
          {!guide && (
            <Button
              icon={Users}
              label="Invite"
              show
              onClick={() => show(true)}
            />
          )}
        </div>
      </header>
      {forge && (
        <Forge
          initial={liveDesign}
          mat={state.mat}
          topic={r.topic}
          publish={updateForge}
          close={() => {
            flushForge()
            openForge(false)
          }}
        />
      )}
      {studio && (
        <Studio
          close={() => openStudio(false)}
          share={
            online && !frozen
              ? async (frame) => {
                  await op('freeze', { frame })
                }
              : undefined
          }
        />
      )}
      <div className="stage">
        <video
          muted
          ref={video}
          playsInline
          autoPlay
          onResize={() => {
            const v = video.current!
            if (!v.videoWidth) return
            const dir = v.videoWidth > v.videoHeight ? 'wide' : 'tall'
            if (
              !guide &&
              v.dataset.dir &&
              dir !== v.dataset.dir &&
              !current.current.frame
            )
              op('rotate')
            v.dataset.dir = dir
          }}
        />
        <audio ref={audio} autoPlay />
        <canvas
          ref={canvas}
          className={guide ? 'guide' : ''}
          aria-label="Shared annotations"
        />
        {guide && surface && state.mat && (
          <div className="planeButtons">
            {editing ? (
              <>
                <button onClick={() => changeSurface(preset())}>
                  Overhead
                </button>
                <button onClick={() => changeSurface(preset(true))}>
                  Angled
                </button>
                <button
                  className="finishPlane"
                  onClick={() => {
                    tell('')
                    editPlane(false)
                  }}
                >
                  Done
                </button>
              </>
            ) : (
              <>
                <button
                  onClick={() => {
                    setHands(false)
                    select('pointer')
                    changeSurface({ grid: true, corners: surface.corners })
                    editPlane(true)
                    tell('Drag the corners to fit a desk, wall or poster.')
                  }}
                >
                  Adjust mat
                </button>
                <button
                  className={surface.pin ? 'finishPlane' : ''}
                  disabled={!ready}
                  onClick={() => {
                    setHands(false)
                    if (surface.pin) {
                      changeSurface({ ...surface, pin: undefined })
                      tell(
                        'Surface released. Align the mat again before pinning.',
                      )
                    } else {
                      setPinStatus('Finding surface…')
                      changeSurface({ ...surface, pin: crypto.randomUUID() })
                      tell('Hold still until both screens say Surface pinned.')
                    }
                  }}
                >
                  {surface.pin ? 'Unpin' : 'Pin to surface'}
                </button>
                <button
                  onClick={() =>
                    changeSurface({ ...surface, grid: !surface.grid })
                  }
                >
                  {surface.grid ? 'Hide grid' : 'Show grid'}
                </button>
              </>
            )}
          </div>
        )}
        {!editing && placeable && target && liveDesign && (
          <div className="placePanel">
            <button
              className={tool === 'place3d' ? 'placing' : ''}
              disabled={!locked || !ready}
              onClick={() => {
                setHands(false)
                select(tool === 'place3d' ? 'pointer' : 'place3d')
              }}
            >
              {tool === 'place3d' ? 'Done placing' : 'Place 3D'}
            </button>
            {!frozen && (
              <button
                aria-pressed={hands}
                className={hands ? 'placing' : ''}
                disabled={!hands && (!ready || !locked)}
                onClick={() => {
                  select('pointer')
                  statusHand('Loading hand tracker…')
                  setHands(!hands)
                }}
              >
                {hands ? 'Stop hands' : 'Hand control'}
              </button>
            )}
            {hands && !frozen && (
              <>
                <small role="status">{handStatus}</small>
                <span>
                  Pinch low, then raise your hand to lift. Two pinches turn or
                  resize. Open to drop.
                </span>
              </>
            )}
            {tool === 'place3d' && (
              <>
                <select
                  aria-label="Model to place"
                  value={Math.min(slot, liveDesign.objects.length - 1)}
                  onChange={(e) => slotSet(+e.target.value)}
                >
                  {liveDesign.objects.map((o, i) => (
                    <option key={i} value={i}>
                      {o.name}
                    </option>
                  ))}
                </select>
                <label>
                  Turn
                  <input
                    aria-label="Live rotation"
                    type="range"
                    min="-360"
                    max="360"
                    value={target.rotate}
                    onChange={(e) => placePart({ rotate: +e.target.value })}
                  />
                </label>
                <label>
                  Size
                  <input
                    aria-label="Live size"
                    type="range"
                    min="8"
                    max="120"
                    value={Math.max(target.w, target.h, target.depth)}
                    onChange={(e) => {
                      const scale =
                        +e.target.value /
                        Math.max(target.w, target.h, target.depth)
                      placePart({
                        w: target.w * scale,
                        h: target.h * scale,
                        depth: target.depth * scale,
                        bore: target.bore * scale,
                      })
                    }}
                  />
                </label>
                <label>
                  Height · {Math.round(target.lift)} mm
                  <input
                    aria-label="Live height"
                    type="range"
                    min="0"
                    max="80"
                    value={target.lift}
                    onChange={(e) => placePart({ lift: +e.target.value })}
                  />
                </label>
                <small>Tap or drag on mat</small>
              </>
            )}
          </div>
        )}
        <div className="chips">
          <span>
            {frozen
              ? 'Frozen frame'
              : state.mat
                ? surface
                  ? surface.pin
                    ? pinStatus
                    : 'Virtual · 180 × 140 mm'
                  : locked
                    ? 'Mat locked'
                    : 'Show all four markers'
                : guide
                  ? 'Guide view'
                  : 'Your camera'}
          </span>
          {blocked && (
            <Button
              label="Enable sound"
              show
              icon={Volume2}
              onClick={() => call.current?.wake()}
            />
          )}
        </div>
        <Button
          icon={full ? Minimize2 : Maximize2}
          cls="expand"
          label="Toggle focus"
          onClick={() => maximize(!full)}
        />
        {guide && !frozen && status !== 'Live' && (
          <div className="waiting">
            <Wifi />
            <p>{text}</p>
            <button className="secondary" onClick={() => location.reload()}>
              Reconnect
            </button>
          </div>
        )}
        {!guide && peer && status === 'Retry connection' && (
          <div className="waiting">
            <button
              className="secondary"
              onClick={() => call.current?.peer(true)}
            >
              Retry connection
            </button>
          </div>
        )}
        {stats && (
          <div className="stats">
            {r.rtc.appId ? 'Agora' : 'WebRTC'} · {status}
            <br />
            Sync {online ? 'online' : 'offline'} · rev {state.rev}
            <br />
            {video.current?.videoWidth} × {video.current?.videoHeight} ·{' '}
            {state.items.length} marks
            <br />
            <button onClick={() => location.reload()}>Reconnect</button>
          </div>
        )}
        {liveDesign?.visible && lesson && (
          <div className="lessonStrip">
            {guide && (
              <button
                aria-label="Earlier step"
                onClick={() =>
                  updateForge({ ...liveDesign, step: liveDesign.step - 1 })
                }
              >
                <ChevronLeft />
              </button>
            )}
            <b>
              {liveDesign.step + 1} / {liveDesign.steps.length}
            </b>
            {lesson.text}
            {guide && (
              <button
                aria-label="Advance step"
                onClick={() =>
                  updateForge({
                    ...liveDesign,
                    step:
                      liveDesign.step + 1 === liveDesign.steps.length
                        ? -1
                        : liveDesign.step + 1,
                  })
                }
              >
                <ChevronRight />
              </button>
            )}
          </div>
        )}
        {message && <div className="toast">{message}</div>}
        {guide && !editing && (
          <div className="bar tools">
            {tools.map(([id, label, icon]) => (
              <Button
                key={id}
                icon={icon}
                label={label}
                active={tool === id}
                onClick={() => {
                  select(id)
                  paletteSet(false)
                }}
              />
            ))}
            {state.mat && (
              <Button
                icon={Ruler}
                label="Measure"
                active={tool === 'measure'}
                onClick={() => {
                  select('measure')
                  paletteSet(false)
                  tell(
                    surface
                      ? 'Measures virtual distances. Physical scale depends on camera setup.'
                      : 'Drag between two points on the printed mat. Approximate paper distance in mm.',
                  )
                }}
              />
            )}
            <em />
            <button
              className="icon"
              title="Drawing color"
              aria-label="Drawing color"
              onClick={() => paletteSet(!palette)}
            >
              <b style={{ background: color }} />
            </button>
            {palette && (
              <div className="palette bar">
                {colors.map((c) => (
                  <button
                    className="icon"
                    key={c}
                    aria-label={c}
                    onClick={() => {
                      pick(c)
                      paletteSet(false)
                    }}
                  >
                    <b style={{ background: c }} />
                  </button>
                ))}
              </div>
            )}
            <Button
              icon={Undo2}
              label="Undo"
              disabled={!state.items.length || !online}
              onClick={() => op('undo')}
            />
          </div>
        )}
      </div>
      <div className="controls">
        <Button
          icon={muted ? MicOff : Mic}
          active={muted}
          label={muted ? 'Unmute' : 'Mute'}
          show
          onClick={toggle}
        />
        {!guide && (
          <Button
            icon={SwitchCamera}
            label="Flip"
            show
            disabled={frozen || !online}
            onClick={async () => {
              try {
                await call.current!.flip()
                op('rotate')
              } catch {
                tell('Camera switch unavailable')
              }
            }}
          />
        )}
        <Button
          icon={frozen ? Play : Pause}
          label={frozen ? 'Resume' : 'Freeze'}
          show
          active={frozen}
          disabled={!online || (guide && !ready)}
          onClick={freeze}
        />
        {guide && (
          <Button
            icon={Grid3X3}
            label="Virtual mat"
            active={!!surface && state.mat}
            show
            disabled={frozen || !ready}
            onClick={() => {
              setHands(false)
              editPlane(false)
              if (surface && state.mat) {
                op('mat')
                return
              }
              changeSurface(preset())
              if (!state.mat) op('mat')
              tell('Align the grid, then pin it to a textured surface.')
            }}
          />
        )}
        <Button
          icon={Scan}
          label="GhostMat"
          active={state.mat && !surface}
          show
          disabled={frozen || !online}
          onClick={() => {
            if (surface && state.mat && guide) {
              editPlane(false)
              setHands(false)
              changeSurface(undefined)
              return
            }
            op('mat')
            if (!state.mat)
              tell(
                'Place the printed mat in view. Keep all four corners visible.',
              )
          }}
        />
        <Button
          icon={Trash2}
          label="Clear"
          show
          disabled={!online || !state.items.length}
          onClick={() => op('clear')}
        />
        <Button icon={Download} label="Save" show onClick={save} />
        <Button
          icon={PhoneOff}
          label="End"
          cls="danger"
          show
          onClick={() => confirm(true)}
        />
      </div>
      {invite && (
        <Modal close={() => show(false)}>
          <h2>Invite your guide</h2>
          <p>
            {peer
              ? 'A guide is already connected. Only one guide can join.'
              : !r.base &&
                  ['localhost', '127.0.0.1'].includes(location.hostname)
                ? 'This room is on this computer only. Open another tab and join with the code. For a phone, use the Wi-Fi launcher.'
                : 'Share this private code or scan the QR on the other device. Only one guide can join.'}
          </p>
          <div className="qr">
            <QRCodeSVG value={link} size={144} />
          </div>
          <strong className="code">
            {token.slice(0, 5)} {token.slice(5)}
          </strong>
          <button
            className="primary"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(link)
                copy(true)
              } catch {
                window.prompt('Copy invitation', link)
              }
            }}
          >
            {copied ? <Check /> : <Copy />}
            {copied ? 'Copied' : 'Copy invite link'}
          </button>
        </Modal>
      )}
      {end && (
        <Modal close={() => confirm(false)}>
          <h2>End session?</h2>
          <p>
            This closes the room for both people and removes its drawings and
            frozen frame.
          </p>
          <button
            className="primary danger"
            onClick={() => {
              socket.emit('end')
              setTimeout(leave, 500)
            }}
          >
            End session
          </button>
        </Modal>
      )}
    </div>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
