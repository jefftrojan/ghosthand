import { build } from 'esbuild'

await build({
  entryPoints: ['server.mjs'],
  outfile: 'build/room-server.js',
  bundle: true,
  packages: 'external',
  platform: 'node',
  target: 'node24',
  format: 'esm',
  define: { 'process.env.GHOSTHAND_FUNCTION': '"1"' },
})
