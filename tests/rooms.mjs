import { io } from 'socket.io-client'
import assert from 'node:assert/strict'
const url = process.env.URL || 'http://localhost:8080'
const clients = []
async function join(ticket) {
  const s = io(url, {
    forceNew: true,
    ...(process.env.FUNCTION_TEST ? { path: '/api/realtime', addTrailingSlash: false } : {}),
    transports: ['websocket'],
    rejectUnauthorized: false,
  })
  clients.push(s)
  const d = await s.timeout(5000).emitWithAck('enter', ticket)
  return [s, d]
}
try {
  const [a, r] = await join({ create: true })
  const [b, g] = await join({ invite: r.invite })
  assert.equal(g.role, 'guide')
  assert((await join({ invite: r.invite }))[1].error)
  assert((await join({ id: g.id, key: 'wrong' }))[1].error)
  const op = (s, data) =>
    s.timeout(2500).emitWithAck('op', { epoch: 1, ...data })
  const mark = {
    kind: 'add',
    tool: 'step',
    points: [{ x: 0.4, y: 0.6 }],
    color: '#33ff33',
    id: 'one',
  }
  assert.equal(await op(a, mark), false)
  assert.equal(await op(b, { ...mark, points: [{ x: -1, y: 0.6 }] }), false)
  assert(await op(b, mark))
  assert(await op(b, mark))
  const [, again] = await join({ id: r.id, key: r.key })
  assert.equal(again.state.items.length, 1)
  assert.equal(again.state.rev, 1)
  assert(await op(b, { kind: 'mat', id: 'mat' }))
  assert.equal(await op(b, { ...mark, id: 'two' }), false)
  assert.equal(
    await op(b, {
      kind: 'freeze',
      frame: Buffer.from('no'),
      epoch: 2,
      id: 'bad',
    }),
    false,
  )
  const ended = new Promise((resolve) => b.once('ended', resolve))
  b.emit('end')
  await ended
  assert((await join({ id: r.id, key: r.key }))[1].error)
  console.log(
    'Role checks, bad codes, capacity, recovery, deduplication, stale updates and cleanup passed',
  )
} finally {
  clients.forEach((c) => c.disconnect())
}
