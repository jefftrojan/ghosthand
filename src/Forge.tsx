import { lazy, Suspense } from 'react'
import { Box, LayoutGrid } from 'lucide-react'
import { sample3, sampleNames } from './samples3d'
const ModelView = lazy(() => import('./ModelView'))
import { useEffect, useRef, useState, type PointerEvent } from 'react'
import {
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Eye,
  EyeOff,
  Layers,
  LoaderCircle,
  Mic,
  RotateCw,
  Sparkles,
  Square,
  Tag,
  Trash2,
  Undo2,
  X,
} from 'lucide-react'
import {
  clampPart,
  colors,
  design,
  ideas,
  localObject,
  part,
  size,
  starter,
  constrainObject,
  placeNew,
  type Design,
  type Part,
} from './forge-model'
import { render } from './forge-art'
import './forge.css'
const modes = ['model', 'kit', 'object', 'lesson', 'edit'] as const
type Mode = (typeof modes)[number]
const names = {
  model: 'Model',
  kit: 'Kit',
  object: 'Add object',
  lesson: 'Lesson',
  edit: 'Edit',
}
const fmt = (v: number) => Number(v.toFixed(1))
const key = 'gh-forge-library-1'
function stored() {
  try {
    const v = localStorage.getItem(key)
    if (v) return design(JSON.parse(v))
  } catch {}
}
async function request(path: string, data: Blob | string) {
  const r = await fetch('/api/forge/' + path, {
    method: 'POST',
    headers: {
      'Content-Type': typeof data === 'string' ? 'application/json' : data.type,
      'X-GhostHand': 'forge',
    },
    body: data,
    signal: AbortSignal.timeout(42000),
  })
  const result = await r.json()
  if (!r.ok) throw Error(result.error || 'Could not complete request')
  return result
}
function NumberBox({
  label,
  value,
  change,
}: {
  label: string
  value: number
  change: (v: number) => void
}) {
  return (
    <label>
      {label}
      <input
        type="number"
        step="any"
        key={value}
        defaultValue={fmt(value)}
        onBlur={(e) => {
          if (e.target.value !== '') change(+e.target.value)
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur()
        }}
      />
    </label>
  )
}
type Props = {
  close: () => void
  initial?: Design
  topic?: string
  publish?: (d: Design) => void
  mat?: boolean
}
export default function Forge({ close, initial, topic, publish, mat }: Props) {
  const gesture = useRef<Design | null>(null)
  const [d, set] = useState<Design>(
    () =>
      initial ||
      (!publish && stored()) || {
        ...starter(topic || ideas[0][1]),
        visible: !publish,
      },
  )
  const [index, pick] = useState(0),
    [prompt, write] = useState(topic || ''),
    [mode, choose] = useState<Mode>(d.spatial ? 'model' : 'kit')
  const [loading, busy] = useState(''),
    [message, info] = useState(''),
    [ai, useAI] = useState(false),
    [caps, services] = useState({ model: false, speech: false }),
    [recording, record] = useState(false)
  const recorder = useRef<MediaRecorder | null>(null),
    timer = useRef(0),
    mounted = useRef(true)
  const [history, remember] = useState<Design[]>([])
  const ref = useRef<HTMLDivElement>(null)
  const drag = useRef<{
    i: number
    x: number
    y: number
    start: Design
  } | null>(null)
  const p = d.objects[index],
    step = d.steps[d.step]
  const [solidIndex, selectSolid] = useState(0)
  const slot = Math.min(solidIndex, (p?.solids.length || 1) - 1)
  const latest = useRef(d)
  latest.current = d
  useEffect(() => {
    mounted.current = true
    fetch('/api/forge/status')
      .then((r) => r.json())
      .then((v) => {
        services(v)
        useAI(v.model)
      })
      .catch(() => {})
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close()
    }
    window.addEventListener('keydown', esc)
    return () => {
      mounted.current = false
      window.removeEventListener('keydown', esc)
      clearTimeout(timer.current)
      if (recorder.current?.state === 'recording') recorder.current.stop()
      recorder.current?.stream.getTracks().forEach((t) => t.stop())
    }
  }, [])
  function update(next: Design, undo = true) {
    const previous = latest.current
    if (undo) remember((h) => [...h.slice(-23), previous])
    latest.current = next
    set(next)
    publish?.(next)
    if (!publish)
      try {
        localStorage.setItem(key, JSON.stringify(next))
      } catch {}
  }
  function undo() {
    const prev = history.at(-1)
    if (prev) {
      update(prev, false)
      remember((h) => h.slice(0, -1))
      pick(0)
    }
  }
  function edit(delta: Partial<Part>) {
    if (!p) return
    const obj = part({ ...p, ...delta })
    const modified = d.objects.map((o, i) => (i === index ? obj : o))
    if (
      p.kind === 'gear' &&
      delta.count &&
      d.title.startsWith('Gear ratio ·') &&
      modified.length === 2 &&
      modified.every((o) => o.kind === 'gear')
    ) {
      const [a, b] = modified
      const gearSet = starter(
        a.count + ' teeth and ' + b.count + ' teeth gears',
      )
      update({
        ...d,
        title: gearSet.title,
        steps: gearSet.steps,
        objects: modified.map((g, i) => ({
          ...g,
          name: gearSet.objects[i].name,
          w: gearSet.objects[i].w,
          h: gearSet.objects[i].h,
          x: gearSet.objects[i].x,
          y: gearSet.objects[i].y,
          rotate: gearSet.objects[i].rotate,
        })),
      })
    } else update({ ...d, objects: modified })
  }
  function add(a: Part) {
    if (d.objects.length >= 24)
      return info('Remove a piece to add another. Boards hold 24.')
    pick(d.objects.length)
    update({ ...d, visible: true, objects: [...d.objects, a] })
  }
  function remove() {
    const objects = d.objects.filter((_, i) => i !== index)
    const steps = d.steps
      .filter((s) => s.focus !== index)
      .map((s) => ({ ...s, focus: s.focus > index ? s.focus - 1 : s.focus }))
    update({ ...d, objects, steps, step: -1 })
    pick(Math.max(0, index - 1))
  }
  function cursor(e: PointerEvent) {
    const r = ref.current!.getBoundingClientRect()
    return [
      ((e.clientX - r.left) / r.width) * 180,
      ((e.clientY - r.top) / r.height) * 140,
    ]
  }
  function down(e: PointerEvent) {
    if (loading) return
    const [x, y] = cursor(e)
    let i = d.objects.length - 1
    for (; i >= 0; i--) {
      const o = d.objects[i],
        [w, h] = size(o)
      if (Math.abs(x - o.x) <= w / 2 && Math.abs(y - o.y) <= h / 2) break
    }
    pick(i)
    if (i >= 0) {
      drag.current = {
        i,
        x: x - d.objects[i].x,
        y: y - d.objects[i].y,
        start: d,
      }
      e.currentTarget.setPointerCapture(e.pointerId)
    }
  }
  function move(e: PointerEvent) {
    const g = drag.current
    if (!g) return
    const [x, y] = cursor(e)
    update(
      {
        ...d,
        objects: d.objects.map((o, i) =>
          i === g.i ? clampPart({ ...o, x: fmt(x - g.x), y: fmt(y - g.y) }) : o,
        ),
      },
      false,
    )
  }
  function finish() {
    const g = drag.current
    drag.current = null
    if (g && g.start !== latest.current)
      remember((h) => [...h.slice(-23), g.start])
  }
  async function generate() {
    if (!prompt.trim() || loading) return
    if (mode === 'object' && d.objects.length >= 24)
      return info('Remove a piece first. Boards hold 24 objects.')
    info('')
    busy('Designing…')
    try {
      let result: Design
      if (ai)
        result = design(
          (
            await request(
              'generate',
              JSON.stringify({
                prompt,
                spatial: d.spatial,
                mode,
                topic:
                  mode === 'object' || mode === 'model'
                    ? ''
                    : topic || (mode === 'edit' ? d.title : ''),
                current: mode === 'edit' ? d : undefined,
              }),
            )
          ).design,
        )
      else if (
        d.spatial &&
        sampleNames.some((n) => prompt.toLowerCase().includes(n.toLowerCase()))
      )
        result = sample3(
          sampleNames.findIndex((n) =>
            prompt.toLowerCase().includes(n.toLowerCase()),
          ),
        )
      else if (mode === 'object')
        result = design({ objects: [localObject(prompt)] })
      else result = starter(prompt)
      if (!mounted.current) return
      if (!result.objects.length)
        throw Error(
          'No matching local kit. Choose a preset or use Mistral for a new topic.',
        )
      if (
        !ai &&
        mode === 'object' &&
        result.objects[0]?.kind === 'custom' &&
        !result.objects[0]?.solids.length
      )
        throw Error(
          'This object needs Mistral. Local mode recognizes named shapes such as gear or triangle.',
        )
      if (mode === 'object') {
        add(placeNew(constrainObject(result.objects[0], prompt), d.objects))
      } else {
        const next = {
          ...result,
          spatial: d.spatial,
          visible: publish ? true : d.visible,
          step: mode === 'lesson' && result.steps.length ? 0 : -1,
        }
        update(next)
        pick(next.steps[next.step]?.focus ?? 0)
      }
      info(
        ai
          ? 'Generated with Mistral. Review dimensions before use.'
          : 'Local preset loaded. Use Mistral for custom designs.',
      )
      write('')
    } catch (e: any) {
      info(e.message || 'Generation failed. Try a local preset.')
    } finally {
      busy('')
    }
  }
  async function voice() {
    if (recording) {
      recorder.current?.stop()
      return
    }
    info('')
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: true,
        video: false,
      })
      if (!mounted.current) {
        stream.getTracks().forEach((t) => t.stop())
        return
      }
      let r: MediaRecorder
      try {
        r = new MediaRecorder(stream)
      } catch (e) {
        stream.getTracks().forEach((t) => t.stop())
        throw e
      }
      recorder.current = r
      const chunks: Blob[] = []
      r.ondataavailable = (e) => chunks.push(e.data)
      r.onstop = async () => {
        clearTimeout(timer.current)
        stream.getTracks().forEach((t) => t.stop())
        record(false)
        if (!mounted.current) return
        busy('Transcribing…')
        try {
          const res = await request(
            'voice',
            new Blob(chunks, { type: r.mimeType }),
          )
          write(res.text)
          info(
            res.text
              ? 'Check the transcript, then generate.'
              : 'No speech detected. Please retry.',
          )
        } catch (e: any) {
          info(e.message)
        } finally {
          busy('')
        }
      }
      r.start()
      record(true)
      timer.current = window.setTimeout(() => {
        if (r.state === 'recording') r.stop()
      }, 12000)
    } catch {
      recorder.current?.stream.getTracks().forEach((t) => t.stop())
      info('Microphone unavailable. Allow access or type your command.')
    }
  }
  async function download() {
    if (d.spatial) {
      try {
        const { exportGLB } = await import('./solids')
        await exportGLB(d)
      } catch {
        info('GLB export failed. Try a smaller assembly.')
      }
      return
    }
    const a = document.createElement('a')
    a.href = URL.createObjectURL(
      new Blob([render(d, true)], { type: 'image/svg+xml' }),
    )
    a.download = 'GhostHand-Forge.svg'
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 5000)
  }
  function go(n: number) {
    update({ ...d, step: n }, false)
    pick(d.steps[n]?.focus ?? 0)
  }
  const [w, h] = p ? size(p) : [0, 0]
  const gears = d.objects.filter((o) => o.kind === 'gear')
  const locked = loading || recording
  return (
    <div
      className="forge"
      role="dialog"
      aria-label="GhostHand Forge"
      aria-modal="true"
    >
      <div className="fhead">
        <div>
          <Sparkles /> Forge{' '}
          <small>
            {publish ? (mat ? 'GhostMat' : 'Live session') : 'Design studio'}
          </small>
        </div>
        <div className="viewSwitch">
          <button
            aria-pressed={!d.spatial}
            onClick={() => {
              choose('kit')
              update({ ...d, spatial: false })
            }}
          >
            <LayoutGrid />
            2D
          </button>
          <button
            aria-pressed={d.spatial}
            onClick={() => {
              choose('model')
              update({ ...d, spatial: true, visible: true })
              info('3D is active. Generate a model or try a sample.')
            }}
          >
            <Box />
            3D
          </button>
        </div>
        <div>
          {publish && (
            <button
              className={'fshow ' + (d.visible ? 'lit' : '')}
              onClick={() => update({ ...d, visible: !d.visible })}
            >
              {d.visible ? <Eye /> : <EyeOff />}
              {d.visible ? 'On both screens' : 'Show in room'}
            </button>
          )}
          <button
            title={d.spatial ? 'Download GLB' : 'Download SVG'}
            aria-label={d.spatial ? 'Download GLB' : 'Download SVG'}
            onClick={download}
          >
            <Download />
          </button>
          <button aria-label="Close Forge" onClick={close}>
            <X />
          </button>
        </div>
      </div>
      <div className="fbody">
        <section className="fleft">
          <div className="ftitle">
            <h2>{d.title}</h2>
            <div>
              <button
                aria-label="Labels"
                className={d.labels ? 'lit' : ''}
                onClick={() => update({ ...d, labels: !d.labels })}
              >
                <Tag />
              </button>
              <button
                aria-label="Undo edit"
                onClick={undo}
                disabled={!history.length || !!loading}
              >
                <Undo2 />
              </button>
            </div>
          </div>
          {d.spatial ? (
            <Suspense fallback={<p>Opening 3D view…</p>}>
              <ModelView
                d={d}
                index={index}
                pick={pick}
                locked={!!loading}
                change={(i, o) => {
                  if (!gesture.current) gesture.current = latest.current
                  update(
                    {
                      ...latest.current,
                      objects: latest.current.objects.map((v, k) =>
                        i === k ? o : v,
                      ),
                    },
                    false,
                  )
                }}
                finish={() => {
                  const g = gesture.current
                  gesture.current = null
                  if (g) remember((h) => [...h.slice(-23), g])
                }}
              />
            </Suspense>
          ) : (
            <div
              className="fboard"
              ref={ref}
              onPointerDown={down}
              onPointerMove={move}
              onPointerUp={finish}
              onPointerCancel={finish}
            >
              <div dangerouslySetInnerHTML={{ __html: render(d, true) }} />
              {p && (
                <div
                  className="fbox"
                  style={{
                    left: (p.x - w / 2) / 1.8 + '%',
                    top: (p.y - h / 2) / 1.4 + '%',
                    width: w / 1.8 + '%',
                    height: h / 1.4 + '%',
                  }}
                />
              )}
            </div>
          )}
          <div className="fmeta">
            <span>180 × 140 mm · 10 mm grid</span>
            <span>
              {gears.length === 2
                ? 'Gear ratio ' + gears[0].count + ':' + gears[1].count
                : d.objects.length +
                  (d.objects.length === 1 ? ' piece' : ' pieces')}
            </span>
          </div>
          {!d.objects.length && (
            <p>Choose a preset or generate a new kit for this topic.</p>
          )}
          <div className="ftray">
            {d.objects.map((o, i) => (
              <button
                key={i}
                className={i === index ? 'chosen' : ''}
                onClick={() => pick(i)}
              >
                <i style={{ background: o.color }} />
                {o.name}
              </button>
            ))}
          </div>
          {d.steps.length > 0 && (
            <div className="flesson">
              <button
                aria-label="Previous step"
                disabled={d.step < 0}
                onClick={() => go(d.step - 1)}
              >
                <ChevronLeft />
              </button>
              <div>
                <small>
                  {step
                    ? 'Step ' + (d.step + 1) + ' of ' + d.steps.length
                    : 'Guided lesson'}
                </small>
                <div>
                  {step?.text ||
                    'Start the walkthrough to highlight each piece.'}
                </div>
              </div>
              <button
                aria-label={
                  d.step === d.steps.length - 1 ? 'Finish lesson' : 'Next step'
                }
                onClick={() =>
                  go(d.step === d.steps.length - 1 ? -1 : d.step + 1)
                }
              >
                {d.step === d.steps.length - 1 ? <Check /> : <ChevronRight />}
              </button>
            </div>
          )}
        </section>
        <aside>
          <div className="fgroup">
            <div className="ftitle">
              <b>What are you teaching?</b>
              <select
                aria-label="Generator"
                value={ai ? 'ai' : 'local'}
                disabled={!!locked}
                onChange={(e) => {
                  useAI(e.target.value === 'ai')
                  if (mode === 'edit') choose('kit')
                }}
              >
                <option value="local">Local</option>
                {caps.model && <option value="ai">Mistral</option>}
              </select>
            </div>
            {d.spatial && (
              <div className="fideas" style={{ marginBottom: 12 }}>
                <small>3D samples</small>
                {sampleNames.map((name, i) => (
                  <button
                    key={name}
                    disabled={!!locked}
                    onClick={() => {
                      update(sample3(i))
                      pick(0)
                      info('Sample loaded. Undo restores your previous design.')
                    }}
                  >
                    {name}
                  </button>
                ))}
              </div>
            )}
            {publish && stored() && (
              <button
                className="restore"
                disabled={!!locked}
                onClick={() => {
                  const v = stored()
                  if (v) {
                    update({ ...v, visible: true })
                    pick(0)
                    info('Sharing the saved design on both screens.')
                  }
                }}
              >
                <Layers />
                Share saved design
              </button>
            )}
            <div className="fmodes">
              {modes
                .filter((m) => d.spatial || m !== 'model')
                .map((m) => (
                  <button
                    key={m}
                    className={mode === m ? 'chosen' : ''}
                    disabled={!!locked || (m === 'edit' && !ai)}
                    onClick={() => choose(m)}
                  >
                    {names[m]}
                  </button>
                ))}
            </div>
            <textarea
              maxLength={550}
              aria-label="Design prompt"
              placeholder={
                mode === 'edit'
                  ? 'Make the smaller gear blue…'
                  : d.spatial
                    ? 'Design a 3D microscope with a lens, stage and curved arm…'
                    : mode === 'object'
                      ? 'A 24-tooth gear with a 6 mm bore…'
                      : 'Describe a topic or choose a starting point…'
              }
              value={prompt}
              disabled={!!locked}
              onChange={(e) => write(e.target.value)}
            />
            <div className="fideas">
              {(d.spatial && mode === 'model'
                ? [
                    [
                      'Optics',
                      'An observatory telescope with a blue tube on a tripod.',
                    ],
                    [
                      'Lamp',
                      'A hinged orange desk lamp with a round base and two arms.',
                    ],
                    [
                      'Windmill',
                      'A windmill on a stone tower with four symmetrical rotor blades.',
                    ],
                    [
                      'Microscope',
                      'A microscope with dual objective lenses and an eyepiece.',
                    ],
                  ]
                : ideas
              ).map(([name, text]) => (
                <button
                  key={name}
                  disabled={!!locked}
                  onClick={() => {
                    write(text)
                    if (mode !== 'model') choose('kit')
                  }}
                >
                  {name}
                </button>
              ))}
            </div>
            <div className="factions">
              {caps.speech && (
                <button
                  aria-label={recording ? 'Stop command' : 'Record command'}
                  className={recording ? 'recording' : ''}
                  disabled={!!loading}
                  onClick={voice}
                >
                  {recording ? <Square /> : <Mic />}
                </button>
              )}
              <button
                className="primary"
                onClick={generate}
                disabled={!prompt.trim() || !!locked}
              >
                {loading ? (
                  <>
                    <LoaderCircle className="spin" />
                    {loading}
                  </>
                ) : recording ? (
                  'Listening…'
                ) : (
                  <>
                    {ai ? 'Generate' : 'Load preset'}
                    <ArrowRight />
                  </>
                )}
              </button>
            </div>
            <p role="status">
              {message ||
                (ai
                  ? 'Mistral receives your prompt, topic and, for edits, the board.'
                  : 'Local templates and basic shapes. Free-form AI runs on the host laptop.')}
            </p>
            {caps.speech && (
              <p>
                Mic sends up to 12 seconds to ElevenLabs. Tap again to stop.
              </p>
            )}
          </div>
          {p && (
            <fieldset className="fgroup" disabled={!!loading}>
              <div className="ftitle">
                <b>Selected object</b>
                <div>
                  <button
                    aria-label="Rotate part"
                    onClick={() => edit({ rotate: (p.rotate + 45) % 360 })}
                  >
                    <RotateCw />
                  </button>
                  <button
                    aria-label="Duplicate part"
                    onClick={() =>
                      add(clampPart({ ...p, x: p.x + 10, y: p.y + 10 }))
                    }
                  >
                    <Copy />
                  </button>
                  <button aria-label="Delete part" onClick={remove}>
                    <Trash2 />
                  </button>
                </div>
              </div>
              <input
                aria-label="Object name"
                maxLength={34}
                value={p.name}
                onChange={(e) =>
                  update({
                    ...d,
                    objects: d.objects.map((o, i) =>
                      i === index ? { ...p, name: e.target.value } : o,
                    ),
                  })
                }
              />
              <div className="fcolors">
                {colors.map((c) => (
                  <button
                    key={c}
                    aria-label={'Color ' + c}
                    style={{ background: c }}
                    onClick={() =>
                      edit({
                        color: c,
                        solids: p.solids.map((b) =>
                          b[7] === p.color
                            ? ([...b.slice(0, 7), c, ...b.slice(8)] as typeof b)
                            : b,
                        ),
                      })
                    }
                  >
                    {p.color === c && <Check />}
                  </button>
                ))}
              </div>
              {d.spatial && p.solids.length > 0 && (
                <details className="solidEditor">
                  <summary>Materials · {p.solids.length} solids</summary>
                  {Array.from(new Set(p.solids.map((b) => b[7]))).map(
                    (col, i) => (
                      <label key={col}>
                        <input
                          type="color"
                          aria-label={'Material ' + (i + 1)}
                          value={col}
                          onChange={(e) =>
                            edit({
                              color: p.color === col ? e.target.value : p.color,
                              solids: p.solids.map((b) =>
                                b[7] === col
                                  ? ([
                                      ...b.slice(0, 7),
                                      e.target.value,
                                      ...b.slice(8),
                                    ] as typeof b)
                                  : b,
                              ),
                            })
                          }
                        />
                        {col}
                      </label>
                    ),
                  )}
                </details>
              )}
              {d.spatial && p.solids.length > 0 && (
                <details className="pieceEditor">
                  <summary>Edit individual solid</summary>
                  <select
                    aria-label="Solid"
                    value={slot}
                    onChange={(e) => selectSolid(+e.target.value)}
                  >
                    {p.solids.map((b, i) => (
                      <option key={i} value={i}>
                        {i + 1} · {b[0]} · {b[7]}
                      </option>
                    ))}
                  </select>
                  <p>Local units. The model keeps its overall size.</p>
                  <div className="fnums" key={slot}>
                    {[
                      'Local X',
                      'Local Y',
                      'Local Z',
                      'Width',
                      'Length',
                      'Height',
                      'Turn X °',
                      'Turn Y °',
                      'Turn Z °',
                    ].map((label, i) => {
                      const field = ([1, 2, 3, 4, 5, 6, 8, 9, 10] as const)[i]
                      return (
                        <NumberBox
                          key={field}
                          label={label}
                          value={p.solids[slot][field]}
                          change={(v) => {
                            const solids = p.solids.slice()
                            const block = solids[
                              slot
                            ].slice() as (typeof solids)[number]
                            block[field] = v
                            solids[slot] = block
                            edit({ solids })
                          }}
                        />
                      )
                    })}
                  </div>
                  {p.solids.length > 1 && (
                    <button
                      onClick={() =>
                        edit({ solids: p.solids.filter((_, i) => i !== slot) })
                      }
                    >
                      Remove solid
                    </button>
                  )}
                </details>
              )}
              <div className="fnums" key={index}>
                {d.spatial && (
                  <>
                    <NumberBox
                      label="Z size (mm)"
                      value={p.depth}
                      change={(depth) => edit({ depth })}
                    />
                    <NumberBox
                      label="Lift (mm)"
                      value={p.lift}
                      change={(lift) => edit({ lift })}
                    />
                    <NumberBox
                      label="Tilt °"
                      value={p.tilt}
                      change={(tilt) => edit({ tilt })}
                    />
                    <NumberBox
                      label="Roll °"
                      value={p.roll}
                      change={(roll) => edit({ roll })}
                    />
                  </>
                )}
                <NumberBox
                  label="Width (mm)"
                  value={p.w}
                  change={(w) => edit({ w })}
                />
                {![
                  'gear',
                  'circle',
                  'wheel',
                  'bearing',
                  'nut',
                  'washer',
                  'polygon',
                  'pulley',
                ].includes(p.kind) && (
                  <NumberBox
                    label={d.spatial ? 'Length (mm)' : 'Height (mm)'}
                    value={p.h}
                    change={(h) => edit({ h })}
                  />
                )}
                {[
                  'gear',
                  'polygon',
                  'angle',
                  'wheel',
                  'spring',
                  'pulley',
                ].includes(p.kind) && (
                  <NumberBox
                    label={
                      (
                        {
                          gear: 'Teeth',
                          polygon: 'Sides',
                          angle: 'Angle °',
                          wheel: 'Spokes',
                          spring: 'Coils',
                          pulley: 'Spokes',
                        } as Record<string, string>
                      )[p.kind]
                    }
                    value={p.count}
                    change={(count) => edit({ count })}
                  />
                )}
                {p.kind === 'gear' && (
                  <NumberBox
                    label="Bore (mm)"
                    value={p.bore}
                    change={(bore) => edit({ bore })}
                  />
                )}
                <NumberBox
                  label="Rotation °"
                  value={p.rotate}
                  change={(rotate) => edit({ rotate })}
                />
                <NumberBox
                  label="X (mm)"
                  value={p.x}
                  change={(x) => edit({ x })}
                />
                <NumberBox
                  label="Y (mm)"
                  value={p.y}
                  change={(y) => edit({ y })}
                />
              </div>
              <p>
                Drag to place. Illustrations are for teaching, not
                manufacturing.
              </p>
            </fieldset>
          )}
          {publish && (
            <button className="freturn" onClick={close}>
              Return to camera <ArrowRight />
            </button>
          )}
        </aside>
      </div>
    </div>
  )
}
