// Paid providers are restricted to the private desktop launcher.
export default function status(req, res) {
  res.setHeader('Content-Type', 'application/json')
  res.end(JSON.stringify({ model: false, speech: false }))
}
