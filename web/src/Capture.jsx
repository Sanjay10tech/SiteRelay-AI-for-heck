import { useState, useEffect, useRef } from 'react'
import {
  Mic,
  Square,
  QrCode,
  Camera,
  Download,
  ScanLine,
  RefreshCw,
  Undo2,
  TriangleAlert,
} from 'lucide-react'
import { Dialog, useApp, Field, Submit, money, num, countProps, Route, Material } from './shared'
import { request } from './api'

export function Speak({ onText, disabled = false }) {
  const [live, setLive] = useState(false)
  const [lang, language] = useState('hi-IN')
  const [note, hint] = useState('')
  const rec = useRef()
  const Engine = window.SpeechRecognition || window.webkitSpeechRecognition
  useEffect(
    () => () => {
      if (rec.current) {
        rec.current.onend = rec.current.onresult = rec.current.onerror = null
        rec.current.abort()
      }
    },
    [],
  )
  function start() {
    if (live) {
      rec.current?.stop()
      return
    }
    if (!Engine) {
      hint('Speech input is unavailable here. Type your message or use the keyboard mic.')
      return
    }
    try {
      const r = new Engine()
      rec.current = r
      r.lang = lang
      r.interimResults = false
      r.maxAlternatives = 1
      r.onresult = (e) => {
        onText(e.results[0][0].transcript)
        hint('Check the transcript before continuing.')
      }
      r.onerror = () => {
        hint('Unable to hear you. Check microphone access or type a message.')
        setLive(false)
      }
      r.onend = () => setLive(false)
      hint('')
      setLive(true)
      r.start()
    } catch {
      hint('Microphone unavailable. Type your message.')
      setLive(false)
    }
  }
  return (
    <div className="speech">
      <div>
        <button
          type="button"
          className={'btn plain ' + (live ? 'listening' : '')}
          onClick={start}
          disabled={disabled}
        >
          {live ? <Square size={15} /> : <Mic size={16} />}
          {live ? 'Listening…' : 'Speak'}
        </button>
        <select
          aria-label="Speech language"
          disabled={live}
          value={lang}
          onChange={(e) => language(e.target.value)}
        >
          <option value="hi-IN">हिंदी</option>
          <option value="en-IN">English</option>
        </select>
      </div>
      <small role="status">{note || 'Your browser may send audio to its speech service.'}</small>
    </div>
  )
}

function Upload({ name, choose, icon: Icon = Camera, disabled }) {
  return (
    <label className="upload">
      <Icon size={23} />
      <strong>{name}</strong>
      <small>Take a photo on mobile or select a file · up to 8 MB</small>
      <input
        aria-label={name}
        type="file"
        disabled={disabled}
        className="sr-only"
        accept="image/png,image/jpeg,image/webp"
        onChange={(e) => {
          const f = e.target.files?.[0]
          e.target.value = ''
          if (f) choose(f)
        }}
      />
    </label>
  )
}

export function CountPhoto() {
  const { s, save, run, busy, item, site, go, setError } = useApp()
  const materials = s.catalog.filter((m) => ['pipe', 'cement'].includes(m.kind))
  const [sku, pick] = useState(materials.find((m) => m.kind === 'pipe')?.id || materials[0]?.id)
  const [place, setPlace] = useState(s.rows.find((r) => r.item === sku)?.site || s.sites[0]?.id)
  const [ai, setAI] = useState(false)
  const [result, set] = useState(null)
  const [pts, mark] = useState([])
  const [ack, check] = useState(false)
  const m = item(sku)
  const row = s.rows.find((r) => r.site === place && r.item === sku)
  const [manual, adjust] = useState('')
  const count = manual === '' ? pts.length : Number(manual)
  function update(points) {
    mark(points)
    check(false)
    adjust('')
  }
  function analyze(file) {
    run(async () => {
      const form = new FormData()
      if (!file) {
        const sample = await fetch('/api/target/' + m.kind)
        if (!sample.ok) throw Error('Could not load sample.')
        file = await sample.blob()
      }
      form.append('photo', file, 'capture.jpg')
      form.append('kind', m.kind)
      form.append('use_claude', String(ai && !!file.name))
      const data = await request('count', form)
      set({ ...data, sample: !file.name })
      update(data.points)
    })
  }
  if (!m || !place)
    return (
      <Dialog title="Photo count">
        <p>Add a construction site and a material in the cement or pipe category first.</p>
        <button className="btn primary mt-4" onClick={() => go(!place ? 'sites' : 'inventory')}>
          Set up workspace
        </button>
      </Dialog>
    )
  return (
    <Dialog
      title="Photo count"
      description="Count visible pipe ends or separated cement bags. Check each marker before replacing the stock total."
      wide={!!result}
    >
      {!result ? (
        <>
          <Field label="What are you counting?">
            <select
              value={sku}
              disabled={busy}
              onChange={(e) => {
                pick(e.target.value)
                setPlace(s.rows.find((r) => r.item === e.target.value)?.site || place)
              }}
            >
              {materials.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.name} · {x.spec}
                </option>
              ))}
            </select>
          </Field>
          <p className="muted mb-3">
            {m.kind === 'pipe'
              ? 'Photograph open ends straight on.'
              : 'Use an overhead view with a gap between bags.'}{' '}
            Hidden or overlapping items may be missed.
          </p>
          {s.claude && (
            <label className="checkbox mb-4">
              <input type="checkbox" checked={ai} onChange={(e) => setAI(e.target.checked)} />
              Use Claude Vision for my photo. A resized copy is sent to Claude and API fees may apply.
            </label>
          )}
          <Upload name={busy ? 'Counting…' : 'Choose material photo'} disabled={busy} choose={analyze} />
          <button className="btn plain w-full" onClick={() => analyze()} disabled={busy}>
            <ScanLine size={17} />
            Try sample {m.kind === 'pipe' ? 'pipes' : 'bags'}
          </button>
        </>
      ) : (
        <>
          <div className="photo-head">
            <b>
              {count} {m.unit}
            </b>
            <small>
              {result.sample ? 'Test image · ' : ''}
              {result.method} · {result.points.length} detected
            </small>
          </div>
          <div className="count-image">
            <img
              src={result.image}
              alt="Material count. Select missing items to mark them."
              onClick={(e) => {
                if (pts.length >= 150) return
                const r = e.currentTarget.getBoundingClientRect()
                update([...pts, [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]])
              }}
            />
            {pts.map(([x, y], i) => (
              <button
                key={i}
                aria-label={'Remove marker ' + (i + 1)}
                onClick={() => update(pts.filter((_, k) => k !== i))}
                style={{ left: x * 100 + '%', top: y * 100 + '%' }}
              >
                {i + 1}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-3 justify-between my-3">
            <small>Tap an item to add a dot. Tap a dot to remove it.</small>
            <button className="link" onClick={() => update(result.points)}>
              <Undo2 size={14} />
              Reset markers
            </button>
          </div>
          <button
            className="link mb-3"
            onClick={() => {
              set(null)
              setError('')
            }}
          >
            <RefreshCw size={14} />
            Choose another photo
          </button>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              if (ack && (!result.sample || s.demo))
                save(
                  {
                    action: 'stock',
                    site: place,
                    item: sku,
                    on_hand: count,
                    blocked: row?.blocked || 0,
                    target: row?.target || 0,
                    reserve: row?.reserve || 0,
                  },
                  'Count recorded',
                  'inventory',
                )
            }}
          >
            <div className="formgrid">
              <Field label="Counted site">
                <select
                  value={place}
                  onChange={(e) => {
                    setPlace(e.target.value)
                    check(false)
                  }}
                >
                  {s.sites.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </Field>
              <Field
                label="Final quantity"
                {...countProps}
                value={manual === '' ? pts.length : manual}
                onChange={(e) => {
                  adjust(e.target.value)
                  check(false)
                }}
              />
            </div>
            <p className="callout">
              {site(place).name} · {m.name} · {num(row?.on_hand || 0)} → {num(count)} {m.unit}
            </p>
            {result.sample && !s.demo ? (
              <small>Sample counts cannot change a signed-in workspace.</small>
            ) : (
              <>
                <label className="checkbox mt-4">
                  <input type="checkbox" checked={ack} onChange={(e) => check(e.target.checked)} />I
                  checked the full site total, including damaged units.
                </label>
                <Submit disabled={!ack} label="Replace stock count" />
              </>
            )}
          </form>
        </>
      )}
    </Dialog>
  )
}

export function DeliveryQR({ t }) {
  const [img, set] = useState('')
  const [err, fail] = useState('')
  useEffect(() => {
    request('qr', { order: t.id })
      .then((d) => set(d.image))
      .catch((e) => fail(e.message))
  }, [t.id])
  return (
    <Dialog
      title="Delivery QR"
      description="Share this code with the receiver. It identifies this shipment once in your workspace."
    >
      <div className="shipment-code">
        <Material id={t.item} />
        <Route t={t} />
        {img ? (
          <>
            <img width="245" height="245" src={img} alt="Shipment QR code" />
            <b>#{t.id.toUpperCase()}</b>
            <a href={img} download={'SiteRelay-' + t.id + '.png'} className="btn primary">
              <Download size={16} />
              Save QR
            </a>
          </>
        ) : (
          <p>{err || 'Generating code…'}</p>
        )}
      </div>
    </Dialog>
  )
}

export function QRScan() {
  const { s, open, run, busy } = useApp()
  function decode(file) {
    run(async () => {
      const data = new FormData()
      data.append('photo', file)
      const scan = await request('scan-qr', data)
      if (s.version !== scan.version) throw Error('Stock changed. Refresh and scan again.')
      const t = s.orders.find((x) => x.id === scan.order && x.status === 'in_transit')
      if (!t) throw Error('No active order. Refresh and scan again.')
      open('receive', { t, proof: scan.proof })
    })
  }
  return (
    <Dialog
      title="Scan delivery QR"
      description="Photograph the dispatched code or upload the QR image. Check the physical count before confirming."
    >
      <Upload
        name={busy ? 'Checking code…' : 'Choose QR photo'}
        icon={QrCode}
        disabled={busy}
        choose={decode}
      />
      {!s.orders.some((x) => x.status === 'in_transit') && (
        <small>No shipments in transit yet. Dispatch an approved transfer to generate its code.</small>
      )}
    </Dialog>
  )
}

export function Receive({ t, proof, resolve = false }) {
  const { save, item } = useApp()
  const m = item(t.item)
  const [value, set] = useState(resolve ? '0' : String(t.qty))
  const limit = resolve ? t.qty - t.received_qty : t.qty
  const delta = limit - Number(value)
  const [note, write] = useState('')
  return (
    <Dialog
      title={resolve ? 'Review shortage' : 'Confirm receipt'}
      description={
        resolve
          ? 'Record only newly recovered units. Any remainder will close as a recorded loss.'
          : proof
            ? 'QR matched. Verify the actual quantity before accepting.'
            : 'Manual receipt. Count the units that reached the destination.'
      }
    >
      <div className="summary mb-4">
        <Material id={t.item} />
        <div className="my-3">
          <Route t={t} />
        </div>
        <p>
          Dispatched{' '}
          <b>
            {num(t.qty)} {m.unit}
          </b>
        </p>
        {resolve && (
          <p>
            Already credited{' '}
            <b>
              {num(t.received_qty)} {m.unit}
            </b>
          </p>
        )}
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          save(
            resolve
              ? { action: 'resolve', order: t.id, recovered: Number(value), note }
              : { action: 'receive', order: t.id, actual: Number(value), proof: proof || null },
            resolve ? 'Review closed' : delta ? 'Shortage flagged · payment paused' : 'Stock received',
            'transfers',
          )
        }}
      >
        <Field
          {...countProps}
          label={resolve ? 'Recovered quantity' : 'Actual quantity received'}
          value={value}
          max={limit}
          onChange={(e) => set(e.target.value)}
        />
        {value !== '' && delta > 0 && (
          <div className="exception">
            <TriangleAlert size={18} />
            <div>
              <strong>
                {num(delta)} {m.unit} short · {money(delta * (t.gross / t.qty))} at risk
              </strong>
              <p>
                {resolve
                  ? 'Closing the review records this difference and releases the freight hold.'
                  : 'Only received units enter inventory. Freight is on hold while the team investigates.'}
              </p>
            </div>
          </div>
        )}
        {resolve && (
          <Field
            label="Investigation note"
            required
            maxLength={60}
            value={note}
            onChange={(e) => write(e.target.value)}
          />
        )}
        <Submit label={resolve ? 'Close review' : delta ? 'Report shortage' : 'Confirm receipt'} />
      </form>
    </Dialog>
  )
}
