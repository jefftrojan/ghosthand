import { writeFileSync } from 'node:fs'
const many = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('')
const pin = (x, y) =>
  `<g transform="translate(${x},${y})"><rect fill="#151a21" width="21" height="22" rx="3"/><rect fill="url(#metal)" x="4" y="4" width="13" height="13" rx="2"/><rect fill="#302719" x="7" y="7" width="7" height="7"/></g>`
const chip = (x, y, w, h) =>
  `<g transform="translate(${x},${y})">${many(Math.floor(w / 10), (i) => `<path stroke="url(#silver)" stroke-width="6" d="M${i * 10 + 5} -10v${h + 20}"/>`)}<rect y="3" width="${w}" height="${h}" rx="5" fill="#090c12"/><rect y="-2" width="${w}" height="${h}" rx="5" fill="url(#chip)" stroke="#57616a"/><circle cx="9" cy="7" r="3" fill="#15181d"/></g>`
const cap = (x, y) =>
  `<g transform="translate(${x},${y})"><ellipse rx="21" ry="22" fill="#101625"/><rect x="-21" y="-12" width="42" height="14" fill="url(#silver)"/><ellipse cy="-12" rx="21" ry="19" fill="#b7c3d0" stroke="#f0f2fa"/><path d="M-12 -19l24 14m0 -14L-12 -5" stroke="#718294" stroke-width="2"/></g>`
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 760 600" width="1520" height="1200">
<defs>
<linearGradient id="pcb" x2=".5" y2="1"><stop stop-color="#2991a2"/><stop offset=".55" stop-color="#12677b"/><stop offset="1" stop-color="#0f485d"/></linearGradient>
<linearGradient id="metal"><stop stop-color="#ffdf8d"/><stop offset="1" stop-color="#a26d26"/></linearGradient>
<linearGradient id="chip" x2=".6" y2="1"><stop stop-color="#3a424b"/><stop offset="1" stop-color="#171a1f"/></linearGradient>
<linearGradient id="silver"><stop stop-color="#687580"/><stop offset=".3" stop-color="#fff"/><stop offset=".7" stop-color="#c6d3de"/><stop offset="1" stop-color="#6b7882"/></linearGradient>
<pattern id="grid" width="32" height="32" patternUnits="userSpaceOnUse"><path d="M0 32V0H32" fill="none" stroke="#ffffff" opacity=".09"/><circle r="1.7" fill="#59636a"/></pattern>
<filter id="shadow" x="-40%" width="180%" y="-50%" height="210%"><feGaussianBlur stdDeviation="18"/></filter>
<radialGradient id="bg"><stop stop-color="#374448"/><stop offset="1" stop-color="#1c2024"/></radialGradient>
<path id="outline" d="M0 15Q0 0 15 0H462L488 26V90L503 105V280L478 305H15Q0 305 0 290Z"/>
</defs>
<path fill="url(#bg)" d="M0 0H760V600H0Z"/><path fill="url(#grid)" d="M0 0H760V600H0Z"/>
<g transform="translate(122 135) rotate(-14 250 155)">
<use href="#outline" y="30" filter="url(#shadow)" fill="#000" opacity=".85"/>
<use href="#outline" y="10" fill="#052633"/><use href="#outline" y="6" fill="#0f414c" stroke="#427a81"/>
<use href="#outline" fill="url(#pcb)" stroke="#56acb2" stroke-width="2"/>
<g stroke="#65bdc3" opacity=".44" fill="none" stroke-width="2">
${many(15, (i) => `<path d="M${105 + i * 21} 32v${i * 3 + 19}l-40 40v55l65 65V275"/>`)}
${many(9, (i) => `<path d="M30 ${60 + i * 12}h${100 + i * 5}l45 45h230l48 -48V50"/>`)}
</g>
${[
  [24, 23],
  [24, 281],
  [465, 279],
  [462, 25],
]
  .map(
    ([x, y]) =>
      `<circle cx="${x}" cy="${y}" r="13" fill="url(#metal)"/><circle cx="${x}" cy="${y}" r="8" fill="#101a21"/>`,
  )
  .join('')}
${many(16, (i) => pin(88 + i * 22 + (i > 7 ? 14 : 0), 14))}
${many(14, (i) => pin(130 + i * 22 + (i > 5 ? 14 : 0), 266))}
<g font-family="monospace" fill="#dbf8f6" font-size="10">${many(16, (i) => `<text x="${91 + i * 22 + (i > 7 ? 14 : 0)}" y="50">${15 - i}</text>`)}
<text x="132" y="259">POWER</text><text x="303" y="259">ANALOG IN</text><text x="347" y="70">DIGITAL I/O</text>
<text x="296" y="144" font-family="Arial" font-size="34" font-weight="bold" letter-spacing="-1">GH–01</text>
<text x="300" y="161" letter-spacing="2">MAKER BOARD</text></g>
${chip(173, 182, 240, 48)}${chip(119, 88, 60, 48)}
<text x="207" y="211" font-family="monospace" font-size="13" letter-spacing="2" fill="#98a5b3">ATMEGA328P</text>
<rect x="-17" y="67" width="103" height="80" fill="#232c39" rx="5"/><rect x="-17" y="57" width="103" height="80" fill="url(#silver)" rx="5"/><path d="M-15 63H78V128H-15" stroke="#798b9c" fill="none"/><path d="M18 80H42M18 114H42" stroke="#42515e" stroke-width="7"/>
<rect x="-10" y="209" width="89" height="53" fill="#0d131c" rx="6"/><rect x="-10" y="199" width="89" height="53" fill="url(#chip)" rx="6"/><path d="M6 201V250M59 201V250" stroke="#0e1116" stroke-width="6"/>
${cap(112, 211)}${cap(113, 260)}
${many(6, (i) => pin(424 + (i % 3) * 20, 180 + Math.floor(i / 3) * 22))}
${many(5, (i) => `<rect x="${204 + i * 15}" y="88" width="10" height="30" fill="url(#silver)"/><rect x="${204 + i * 15}" y="94" width="10" height="18" fill="#303343"/>`)}
${many(4, (i) => `<rect x="60" y="${155 + i * 10}" width="22" height="6" fill="url(#metal)"/>`)}
<rect x="420" y="84" width="45" height="45" rx="4" fill="url(#silver)"/><circle cx="442" cy="107" r="17" fill="#75190f"/><circle cx="442" cy="103" r="16" fill="#ff5e42"/><text x="425" y="144" font-size="10" font-family="monospace" fill="white">RESET</text>
<rect x="298" y="79" width="24" height="11" rx="2" fill="#c6ff66"/><circle cx="310" cy="84" r="18" fill="#aeff41" filter="url(#shadow)"/>
</g></svg>`
writeFileSync('public/board.svg', svg)
