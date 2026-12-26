import React, { useState, useRef, useEffect } from 'react'
import {
  X,
  RotateCw,
  Copy,
  Trash2,
  Printer,
  Download,
  Layers,
  RotateCcw,
  Send,
} from 'lucide-react'
import {
  objects,
  templates,
  artwork,
  dimensions,
  samples,
  unitLabel,
  board,
  type Item,
} from './boards.ts'
import tags from './tags.json'
import './studio.css'
function bound(item: Item) {
  const [w, h] = dimensions(item)
  return {
    ...item,
    x: Math.min(180 - w / 2, Math.max(w / 2, Math.round(item.x))),
    y: Math.min(140 - h / 2, Math.max(h / 2, Math.round(item.y))),
  }
}
function load() {
  try {
    const v = JSON.parse(localStorage.getItem('ghosthand-design-v1') || 'null')
    if (
      v?.sets?.length === 3 &&
      v.sets.every(
        (l: Item[]) =>
          Array.isArray(l) &&
          l.every(
            (i) =>
              Number.isInteger(i.kind) &&
              objects[i.kind] &&
              [i.x, i.y, i.turn].every(Number.isFinite),
          ),
      )
    )
      return v.sets as Item[][]
  } catch {}
  return [0, 1, 2].map(samples)
}
export default function Studio({
  close,
  share,
}: {
  close: () => void
  share?: (frame: ArrayBuffer) => Promise<void>
}) {
  const [tab, setTab] = useState(0),
    [sets, save] = useState(load),
    [selected, choose] = useState(-1),
    [msg, info] = useState('')
  const items = sets[tab],
    current = items[selected]
  const svg = board(tab, items, tags, false)
  const ref = useRef<HTMLDivElement>(null),
    drag = useRef<{ dx: number; dy: number; index: number } | null>(null)
  useEffect(() => {
    try {
      localStorage.setItem('ghosthand-design-v1', JSON.stringify({ sets }))
    } catch {
      info('Storage unavailable. Download your design before closing.')
    }
  }, [sets])
  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close()
    }
    window.addEventListener('keydown', f)
    return () => window.removeEventListener('keydown', f)
  }, [close])
  function update(list: Item[]) {
    save(sets.map((l, i) => (tab === i ? list : l)))
  }
  function edit(i: number, fields: Partial<Item>) {
    update(
      items.map((item, j) => (i === j ? bound({ ...item, ...fields }) : item)),
    )
  }
  function add(kind: number, copy?: Item) {
    if (items.length >= 40)
      return info('40 objects per board. Delete one to add another.')
    update([
      ...items,
      bound({
        kind,
        turn: copy?.turn || 0,
        x: copy ? copy.x + 10 : 90,
        y: copy ? copy.y + 10 : 70,
      }),
    ])
    choose(items.length)
  }
  function point(e: React.PointerEvent) {
    const r = ref.current!.getBoundingClientRect()
    return {
      x: (297 * (e.clientX - r.left)) / r.width - 58.5,
      y: (210 * (e.clientY - r.top)) / r.height - 35,
    }
  }
  function down(e: React.PointerEvent) {
    const { x, y } = point(e)
    let i = items.length - 1
    for (; i >= 0; i--) {
      const [w, h] = dimensions(items[i])
      if (
        Math.abs(items[i].x - x) <= w / 2 &&
        Math.abs(items[i].y - y) <= h / 2
      )
        break
    }
    choose(i)
    if (i >= 0) {
      drag.current = { index: i, dx: x - items[i].x, dy: y - items[i].y }
      e.currentTarget.setPointerCapture(e.pointerId)
    }
  }
  function move(e: React.PointerEvent) {
    const d = drag.current
    if (!d) return
    const p = point(e)
    edit(d.index, { x: p.x - d.dx, y: p.y - d.dy })
  }
  function download() {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }))
    a.download = templates[tab] + '.svg'
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 3000)
  }
  async function send() {
    if (!share) return
    try {
      const image = new Image()
      image.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)
      await image.decode()
      const c = document.createElement('canvas')
      c.width = 1485
      c.height = 1050
      c.getContext('2d')!.drawImage(image, 0, 0, 1485, 1050)
      const blob = await new Promise<Blob | null>((res) =>
        c.toBlob(res, 'image/jpeg', 0.93),
      )
      if (!blob || blob.size > 1000000) throw Error()
      await share(await blob.arrayBuffer())
      close()
    } catch {
      info('Could not share this design. Check your connection.')
    }
  }
  const [w, h] = current ? dimensions(current) : [0, 0]
  return (
    <div
      className="studio"
      role="dialog"
      aria-label="Mat studio"
      aria-modal="true"
    >
      <div className="sthead">
        <h2>
          <Layers />
          Mat studio
        </h2>
        <button aria-label="Close studio" onClick={close}>
          <X />
        </button>
      </div>
      <div className="stbody">
        <section>
          <div className="tabs">
            {templates.map((name, i) => (
              <button
                key={name}
                className={tab === i ? 'on' : ''}
                onClick={() => {
                  setTab(i)
                  choose(-1)
                  info('')
                }}
              >
                {name}
              </button>
            ))}
          </div>
          <div
            ref={ref}
            className="paper"
            onPointerDown={down}
            onPointerMove={move}
            onPointerCancel={() => (drag.current = null)}
            onPointerUp={() => (drag.current = null)}
          >
            <div dangerouslySetInnerHTML={{ __html: svg }} />
            {current && (
              <div
                className="outline"
                style={{
                  left: (58.5 + current.x - w / 2) / 2.97 + '%',
                  top: (35 + current.y - h / 2) / 2.1 + '%',
                  width: w / 2.97 + '%',
                  height: h / 2.1 + '%',
                }}
              />
            )}
          </div>
          <div className="strow">
            <button
              onClick={() => {
                update(samples(tab))
                choose(-1)
                info('')
              }}
            >
              <RotateCcw />
              Reset sample
            </button>
            <button
              onClick={() => {
                update([])
                choose(-1)
                info('')
              }}
            >
              Blank board
            </button>
          </div>
          <p>
            {tab === 2
              ? 'The room represents 9 × 7 m at 1:50. Each small square is 25 cm.'
              : tab === 1
                ? 'Arrange the parts to explain a layout. Symbols are illustrative.'
                : 'Each small square is 5 mm. Drag objects to position them in 1 mm increments.'}{' '}
            The four markers must stay visible.
          </p>
        </section>
        <aside>
          <h3>Add objects</h3>
          <div className="parts">
            {objects
              .map(([name, width, height], kind) => ({
                name,
                width,
                height,
                kind,
              }))
              .filter((o) => Math.floor(o.kind / 4) === tab)
              .map(({ name, width, height, kind }) => (
                <button key={name} onClick={() => add(kind)}>
                  <svg
                    viewBox={`-1 -1 ${width + 2} ${height + 2}`}
                    dangerouslySetInnerHTML={{
                      __html: artwork({
                        kind,
                        x: width / 2,
                        y: height / 2,
                        turn: 0,
                      }),
                    }}
                  />
                  {name}
                </button>
              ))}
          </div>
          {current ? (
            <div className="inspect">
              <div className="strow">
                <b>{objects[current.kind][0]}</b>
                <div>
                  <button
                    aria-label="Rotate"
                    onClick={() =>
                      edit(selected, { turn: (current.turn + 90) % 360 })
                    }
                  >
                    <RotateCw />
                  </button>
                  <button
                    aria-label="Duplicate"
                    onClick={() => add(current.kind, current)}
                  >
                    <Copy />
                  </button>
                  <button
                    aria-label="Remove object"
                    onClick={() => {
                      update(items.filter((_, i) => i !== selected))
                      choose(-1)
                    }}
                  >
                    <Trash2 />
                  </button>
                </div>
              </div>
              <strong>
                {unitLabel(w, tab)} × {unitLabel(h, tab)}
              </strong>
              <p>Center from top left, in mm</p>
              <div className="xy">
                {(['x', 'y'] as const).map((axis) => (
                  <label key={axis}>
                    {axis.toUpperCase()}{' '}
                    <input
                      key={selected + '-' + current[axis]}
                      type="number"
                      defaultValue={current[axis]}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') e.currentTarget.blur()
                      }}
                      onBlur={(e) => {
                        if (e.target.value)
                          edit(selected, { [axis]: Number(e.target.value) })
                      }}
                    />
                  </label>
                ))}
              </div>
            </div>
          ) : (
            <p>
              Choose an object to add it. Select any piece on the mat to see
              dimensions, rotate or duplicate it.
            </p>
          )}
          {msg && <p role="alert">{msg}</p>}
          {share && (
            <>
              <button className="primary" onClick={send}>
                <Send />
                Share as frozen board
              </button>
              <p>
                Sharing clears existing marks. Both people see the board until
                Resume.
              </p>
            </>
          )}
          <button className="secondary" onClick={() => window.print()}>
            <Printer />
            Print this design
          </button>
          <button className="secondary" onClick={download}>
            <Download />
            Save SVG
          </button>
          <a target="_blank" href="/GhostMats.pdf">
            All four printable sheets ↗
          </a>
          <p>
            A4 landscape · Actual size (100%). Verify the 50 mm line with a
            ruler.
          </p>
        </aside>
      </div>
    </div>
  )
}
