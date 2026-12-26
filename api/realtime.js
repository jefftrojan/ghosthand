import server from '../server.mjs'
// Accept both the full public upgrade path and a platform-stripped prefix.
server.prependListener('upgrade', req => {
  if (req.url.startsWith('/api/realtime/socket.io/'))
    req.url = req.url.slice('/api/realtime'.length)
})
export default server
