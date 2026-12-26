import type { Socket } from 'socket.io-client'
export type Role = 'student' | 'guide'
const camera = (rear: boolean) => ({
  facingMode: { ideal: rear ? 'environment' : 'user' },
  width: { ideal: 1280 },
  height: { ideal: 720 },
  frameRate: { ideal: 24 },
})
export async function acquire(student: boolean) {
  if (!navigator.mediaDevices?.getUserMedia)
    throw Error(
      'Open this page over trusted HTTPS or localhost to enable your devices.',
    )
  return navigator.mediaDevices.getUserMedia({
    video: student ? camera(true) : false,
    audio: {
      noiseSuppression: true,
      echoCancellation: true,
      autoGainControl: true,
    },
  })
}
export class Call {
  local: MediaStream
  video: HTMLVideoElement
  audio: HTMLAudioElement
  socket: Socket
  student: boolean
  config: any
  status: (text: string) => void
  blocked: (off: boolean) => void
  pc?: RTCPeerConnection
  client: any
  published: any[] = []
  rear = true
  generation = ''
  pending: RTCIceCandidateInit[] = []
  closed = false
  timer = 0
  watchdog = 0
  constructor(
    stream: MediaStream,
    video: HTMLVideoElement,
    audio: HTMLAudioElement,
    socket: Socket,
    student: boolean,
    config: any,
    status: (s: string) => void,
    blocked: (off: boolean) => void,
  ) {
    this.local = stream
    this.video = video
    this.audio = audio
    this.socket = socket
    this.student = student
    this.config = config
    this.status = status
    this.blocked = blocked
    if (student) this.attach(stream.getVideoTracks()[0])
    socket.on('signal', this.receive)
    document.addEventListener('visibilitychange', this.wake)
  }
  wake = () => {
    if (document.hidden) return
    if (this.video.srcObject) this.video.play().catch(() => this.blocked(true))
    if (this.audio.srcObject) this.sound()
    if (this.local.getTracks().some((t) => t.readyState === 'ended'))
      this.status('Device interrupted · reload to restore')
  }
  sound = () => {
    this.audio
      .play()
      .then(() => this.blocked(false))
      .catch(() => this.blocked(true))
  }
  attach(t: MediaStreamTrack) {
    if (t.kind === 'video') {
      this.video.srcObject = new MediaStream([t])
      this.video.play().catch(() => {})
    } else {
      this.audio.srcObject = new MediaStream([t])
      this.sound()
    }
  }
  async start(peer: boolean) {
    const c = this.config
    if (!c.appId) {
      this.peer(peer)
      return
    }
    const sdk = (await import('agora-rtc-sdk-ng')).default
    if (this.closed) return
    const client = (this.client = sdk.createClient({
      mode: 'rtc',
      codec: 'vp8',
    }))
    client.on('user-published', async (user, type) => {
      if (type !== 'video' && type !== 'audio') return
      await client.subscribe(user, type)
      const track = type === 'video' ? user.videoTrack : user.audioTrack
      if (track) {
        this.attach(track.getMediaStreamTrack())
        this.status('Live')
      }
    })
    client.on('token-privilege-will-expire', () =>
      this.socket.emit('renew', (d: any) => client.renewToken(d.token)),
    )
    client.on('token-privilege-did-expire', () =>
      this.socket.emit('renew', (d: any) =>
        client
          .join(d.appId, d.channel, d.token, d.uid)
          .then(() => client.publish(this.published)),
      ),
    )
    client.on('connection-state-change', (s) => {
      if (s === 'RECONNECTING') this.status('Reconnecting')
      else if (s === 'CONNECTED' && client.remoteUsers.length)
        this.status('Live')
    })
    await client.join(c.appId, c.channel, c.token, c.uid)
    if (this.closed) return void client.leave()
    this.published = [
      sdk.createCustomAudioTrack({
        mediaStreamTrack: this.local.getAudioTracks()[0],
      }),
    ]
    if (this.student)
      this.published.push(
        sdk.createCustomVideoTrack({
          mediaStreamTrack: this.local.getVideoTracks()[0],
        }),
      )
    await client.publish(this.published)
  }
  peer = (present: boolean) => {
    if (!present) {
      this.pc?.close()
      clearTimeout(this.timer)
      clearTimeout(this.watchdog)
      this.status('Waiting')
      return
    }
    if (this.config.appId) {
      if (this.client?.remoteUsers.length) this.status('Live')
      return
    }
    if (this.student) this.offer().catch(() => this.status('Retry connection'))
    else this.socket.emit('signal', { ready: true })
  }
  connect(id: string) {
    this.pc?.close()
    this.generation = id
    this.pending = []
    this.status('Connecting')
    const pc = (this.pc = new RTCPeerConnection({
      iceServers: this.config.iceServers,
    }))
    clearTimeout(this.watchdog)
    this.watchdog = window.setTimeout(() => {
      if (pc === this.pc && pc.connectionState !== 'connected')
        this.status('Retry connection')
    }, 12000)
    this.local.getTracks().forEach((t) => pc.addTrack(t, this.local))
    pc.ontrack = (e) => {
      if (pc === this.pc) this.attach(e.track)
    }
    pc.onicecandidate = (e) => {
      if (e.candidate && pc === this.pc)
        this.socket.emit('signal', { id, ice: e.candidate.toJSON() })
    }
    pc.onconnectionstatechange = () => {
      if (this.pc !== pc) return
      if (pc.connectionState === 'connected') {
        clearTimeout(this.timer)
        this.status('Live')
      }
      if (['failed', 'disconnected'].includes(pc.connectionState)) {
        this.status('Reconnecting')
        clearTimeout(this.timer)
        if (this.student)
          this.timer = window.setTimeout(() => this.peer(true), 3000)
      }
    }
    return pc
  }
  async offer() {
    const id = crypto.randomUUID()
    const pc = this.connect(id)
    await pc.setLocalDescription(await pc.createOffer())
    if (pc === this.pc)
      this.socket.emit('signal', { id, sdp: pc.localDescription })
  }
  receive = async (d: any) => {
    if (this.closed || this.config.appId || !d) return
    try {
      if (this.student && d.ready) {
        if (
          !this.pc ||
          ['closed', 'failed', 'connected'].includes(this.pc.connectionState)
        )
          await this.offer()
        return
      }
      if (!this.student && d.sdp?.type === 'offer') this.connect(d.id)
      const pc = this.pc
      if (!pc || d.id !== this.generation) return
      if (d.ice) {
        if (!pc.remoteDescription) this.pending.push(d.ice)
        else await pc.addIceCandidate(d.ice)
      }
      if (d.sdp) {
        await pc.setRemoteDescription(d.sdp)
        if (pc !== this.pc) return
        for (const candidate of this.pending.splice(0))
          await pc.addIceCandidate(candidate)
        if (!this.student) {
          await pc.setLocalDescription(await pc.createAnswer())
          this.socket.emit('signal', { id: d.id, sdp: pc.localDescription })
        }
      }
    } catch {
      if (d.id === this.generation) this.status('Retry connection')
    }
  }
  async flip() {
    const prev = this.local.getVideoTracks()[0]
    const next = (
      await navigator.mediaDevices.getUserMedia({ video: camera(!this.rear) })
    ).getVideoTracks()[0]
    try {
      if (this.client) await this.published[1].replaceTrack(next, false)
      else
        await this.pc
          ?.getSenders()
          .find((s) => s.track?.kind === 'video')
          ?.replaceTrack(next)
    } catch (e) {
      next.stop()
      throw e
    }
    prev.stop()
    this.local.removeTrack(prev)
    this.local.addTrack(next)
    this.attach(next)
    this.rear = !this.rear
  }
  close() {
    this.closed = true
    clearTimeout(this.timer)
    clearTimeout(this.watchdog)
    this.socket.off('signal', this.receive)
    document.removeEventListener('visibilitychange', this.wake)
    this.pc?.close()
    this.client?.leave()
    this.published.forEach((t) => t.close())
    this.local.getTracks().forEach((t) => t.stop())
  }
}
