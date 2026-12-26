import { networkInterfaces } from 'node:os'
import { mkdirSync, writeFileSync, existsSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
const env = process.env
const ips = Object.values(networkInterfaces())
  .flat()
  .filter(
    (x) =>
      !x.internal &&
      x.family === 'IPv4' &&
      /^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(x.address),
  )
  .map((x) => x.address)
const ip = env.LAN_IP || ips[0]
if (!ip || (!ips.includes(ip) && ip !== '127.0.0.1'))
  throw Error(
    'Join your home Wi-Fi first. Choose a LAN_IP from ' + ips.join(', '),
  )
const dir = '.local-tls/' + ip
mkdirSync(dir, { recursive: true, mode: 0o700 })
env.PORT ||= '8443'
env.HOST = ip
env.LAN_IP = ip
if (!(env.TLS_CERT && env.TLS_KEY)) {
  env.TLS_CERT = dir + '/camera.crt'
  env.TLS_KEY = dir + '/camera.key'
  const run = (...args) =>
    execFileSync('openssl', args, { cwd: dir, stdio: 'inherit' })
  if (!existsSync(env.TLS_CERT) || !existsSync(env.TLS_KEY)) {
    writeFileSync(
      dir + '/openssl.cnf',
      `[req]
prompt=no
distinguished_name=subject
x509_extensions=ext
[subject]
CN=${ip}
[ext]
subjectAltName=IP:${ip}
basicConstraints=critical,CA:FALSE
keyUsage=critical,digitalSignature,keyEncipherment
extendedKeyUsage=serverAuth
`,
    )
    run(
      'req',
      '-x509',
      '-newkey',
      'rsa:2048',
      '-nodes',
      '-days',
      '14',
      '-sha256',
      '-config',
      'openssl.cnf',
      '-keyout',
      'camera.key',
      '-out',
      'camera.crt',
    )
  }
  console.log(
    'Local development certificate. Check its fingerprint on each device. No trust settings have been changed.',
  )
  run(
    'x509',
    '-in',
    'camera.crt',
    '-noout',
    '-fingerprint',
    '-sha256',
    '-enddate',
  )
}
console.log(
  'Open this address on BOTH devices on the same trusted Wi-Fi network.',
)
await import('./server.mjs')
