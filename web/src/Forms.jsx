import { useState, useEffect } from 'react'
import { FileText, Plus, ScanLine, Trash2, Upload } from 'lucide-react'
import {
  Dialog,
  Field,
  Material,
  Route,
  Submit,
  countProps,
  getValues,
  money,
  num,
  useApp,
} from './shared'
import { request } from './api'

function SiteSelect({ label = 'Site', ...props }) {
  const { s } = useApp()
  return (
    <Field label={label}>
      <select name="site" required {...props}>
        {s.sites.map((t) => (
          <option key={t.id} value={t.id}>
            {t.name}
          </option>
        ))}
      </select>
    </Field>
  )
}

function ItemSelect({ ...props }) {
  const { s } = useApp()
  return (
    <Field label="Material & specification">
      <select name="item" required {...props}>
        <option disabled value="">
          Select matching material
        </option>
        {s.catalog.map((i) => (
          <option key={i.id} value={i.id}>
            {i.name} · {i.spec} ({i.unit})
          </option>
        ))}
      </select>
    </Field>
  )
}

export function StockForm({ row, siteId }) {
  const { s, save, item, open } = useApp()
  const [site, selectSite] = useState(row?.site || siteId || s.sites[0].id)
  const [sku, selectItem] = useState(row?.item || s.catalog[0].id)
  const r = s.rows.find((t) => t.site === site && t.item === sku)
  return (
    <Dialog
      title="Update stock"
      description="Enter the latest totals at this site. Use required stock to request materials."
    >
      <form
        onSubmit={(e) =>
          save({ action: 'stock', ...getValues(e) }, 'Stock updated and plan recalculated')
        }
      >
        <SiteSelect value={site} onChange={(e) => selectSite(e.target.value)} />
        <ItemSelect value={sku} onChange={(e) => selectItem(e.target.value)} />
        <div className="callout">
          Count in {item(sku).unit} · {money(item(sku).price)} per unit
        </div>
        <div className="formgrid" key={site + sku}>
          <Field
            name="on_hand"
            label="On hand"
            hint="Including damaged units"
            {...countProps}
            defaultValue={r?.on_hand ?? 0}
          />
          <Field
            name="target"
            label="Required stock"
            hint="Total needed for work"
            {...countProps}
            defaultValue={r?.target ?? 0}
          />
          <Field
            name="reserve"
            label="Safety reserve"
            hint="Extra stock to keep"
            {...countProps}
            defaultValue={r?.reserve ?? 0}
          />
          <Field
            name="blocked"
            label="Damaged units"
            hint="Unavailable for use"
            {...countProps}
            defaultValue={r?.blocked ?? 0}
          />
        </div>
        {r && (r.outgoing > 0 || r.incoming > 0) && (
          <p className="muted">
            {num(r.outgoing)} committed · {num(r.incoming)} inbound
          </p>
        )}
        <button type="button" className="link" onClick={() => open('message')}>
          Use a site message instead
        </button>
        <Submit label="Save stock" />
      </form>
    </Dialog>
  )
}

export function SiteForm() {
  const { s, save } = useApp()
  return (
    <Dialog title="Add site" description="Use a building, site or individual flat as a location.">
      <form
        onSubmit={(e) => {
          const { name, area, ...distances } = getValues(e)
          save({ action: 'site', name, area, distances }, 'Site added')
        }}
      >
        <Field
          label="Project name"
          name="name"
          required
          maxLength={60}
          placeholder="e.g. Greenfield Tower"
        />
        <Field label="Area" name="area" required maxLength={60} placeholder="e.g. Nipania, Indore" />
        {s.sites.length > 0 && <h3 className="mb-3">Road distance to existing sites</h3>}
        <div className="formgrid">
          {s.sites.map((t) => (
            <Field
              key={t.id}
              label={t.name + ' (km)'}
              name={t.id}
              {...countProps}
              max={5000}
              placeholder="0 if same site"
            />
          ))}
        </div>
        <Submit label="Add site" />
      </form>
    </Dialog>
  )
}

export function ItemForm({ m }) {
  const { save } = useApp()
  return (
    <Dialog
      title={m ? 'Price and truck capacity' : 'Add material'}
      description="Use a separate entry for each size, grade or batch that cannot be interchanged."
    >
      <form
        onSubmit={(e) =>
          save(
            { ...(m ? { action: 'pricing', item: m.id } : { action: 'item' }), ...getValues(e) },
            m ? 'Estimates updated' : 'Material added',
          )
        }
      >
        {m ? (
          <div className="mb-4">
            <Material id={m.id} />
          </div>
        ) : (
          <>
            <Field
              label="Material name"
              name="name"
              required
              maxLength={60}
              placeholder="e.g. Vitrified tiles"
            />
            <Field
              label="Specification or batch"
              name="spec"
              required
              maxLength={60}
              placeholder="e.g. 600 × 600 mm · C21"
            />
            <div className="formgrid">
              <Field label="Category">
                <select name="kind">
                  {['other', 'cement', 'brick', 'steel', 'tiles', 'pipe', 'sand'].map((k) => (
                    <option value={k} key={k}>
                      {k[0].toUpperCase() + k.slice(1)}
                    </option>
                  ))}
                </select>
              </Field>
              <Field
                label="Handling unit"
                name="unit"
                required
                maxLength={24}
                placeholder="e.g. boxes"
              />
            </div>
          </>
        )}
        <div className="formgrid">
          <Field label="Unit price (₹)" name="price" {...countProps} min={1} defaultValue={m?.price} />
          <Field
            label="Units per truck"
            name="capacity"
            {...countProps}
            min={1}
            defaultValue={m?.capacity}
          />
        </div>
        <Submit label={m ? 'Save estimates' : 'Add material'} />
      </form>
    </Dialog>
  )
}

export function MoveForm({ t, action }) {
  const { save, item, site } = useApp()
  const [label, detail, msg] = {
    dispatch: [
      'Confirm dispatch',
      'This deducts the shipment from ' + site(t.source).name + ' and marks it in transit.',
      'Shipment dispatched',
    ],
    receive: [
      'Confirm receipt',
      'Confirm that the full quantity arrived at ' + site(t.destination).name + '.',
      'Stock received',
    ],
    cancel: [
      'Cancel transfer',
      t.paired
        ? 'Cancelling releases both loads if neither has left yet.'
        : 'This releases the reserved stock and recalculates the plan.',
      'Reservation released',
    ],
  }[action]
  return (
    <Dialog title={label} description={detail}>
      <div className="summary">
        <Material id={t.item} />
        <div className="my-3">
          <Route t={t} />
        </div>
        <p>
          Quantity
          <b>
            {num(t.qty)} {item(t.item).unit}
          </b>
        </p>
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          save({ action, order: t.id }, msg)
        }}
      >
        <Submit label={label} />
      </form>
    </Dialog>
  )
}

export function Reset() {
  const { save } = useApp()
  return (
    <Dialog
      title="Reset this demo?"
      description="This will remove your demo changes, including receipts and transfers, and restore the four sample sites."
    >
      <form
        onSubmit={(e) => {
          e.preventDefault()
          save({ action: 'reset' }, 'Demo restored', 'overview')
        }}
      >
        <Submit label="Reset demo" />
      </form>
    </Dialog>
  )
}

export function Scan() {
  const { s, config, save, run, setError, busy, item } = useApp()
  const [text, setText] = useState('')
  const [file, setFile] = useState(null)
  const [result, setResult] = useState(null)
  const [ai, setAI] = useState(false)
  const [lines, setLines] = useState([])
  const [reference, setRef] = useState('')
  const [site, setSite] = useState(s.sites[0].id)
  const [checked, check] = useState(false)
  const [subtotal, setSubtotal] = useState('')
  const [audit, report] = useState(null)
  const [reviewed, accept] = useState(false)
  const draft = JSON.stringify({
    action: 'delivery',
    reference,
    site,
    subtotal: subtotal ? Number(subtotal) : null,
    lines: lines.map((l) => ({
      item: l.item,
      qty: Number(l.qty),
      price: l.price ? Number(l.price) : null,
    })),
  })
  const ready = reference.trim() && lines.length && lines.every((l) => l.item && Number(l.qty) > 0)
  const current = audit?.key === draft ? audit : null
  useEffect(() => {
    accept(false)
    check(false)
    if (!result || !ready) return
    const abort = new AbortController()
    const timer = setTimeout(async () => {
      try {
        const data = await request('bill-check', JSON.parse(draft), { signal: abort.signal })
        if (!abort.signal.aborted) report({ ...data, key: draft })
      } catch (e) {
        if (!abort.signal.aborted) report({ key: draft, error: e.message })
      }
    }, 125)
    return () => {
      abort.abort()
      clearTimeout(timer)
    }
  }, [draft, result, ready])
  function scan(sample = false) {
    run(async () => {
      const form = new FormData()
      if (sample) {
        const resp = await fetch('/api/sample.png')
        if (!resp.ok) throw Error('Could not open the example')
        if (config.ocr) form.append('photo', await resp.blob(), 'sample.png')
        else
          form.append(
            'text',
            'Invoice SR-2048\nOPC cement 53 grade 25 bags\nTMT steel 40 rods\nVitrified tiles A14 18 boxes',
          )
      } else if (file) form.append('photo', file)
      else form.append('text', text)
      form.append('use_claude', String(ai))
      const data = await request('extract', form)
      setResult(data)
      setRef(data.reference)
      setSubtotal(
        data.text.match(/sub\s*total\s*[:=]?\s*₹?\s*([\d,]+)/i)?.[1]?.replaceAll(',', '') || '',
      )
      setLines(
        data.lines.length
          ? data.lines.map((l) => ({
              ...l,
              price:
                l.source
                  ?.match(/(?:@|rate|unit price)\s*[:=]?\s*₹?\s*([\d,]+)/i)?.[1]
                  ?.replaceAll(',', '') || '',
            }))
          : [{ item: '', qty: null }],
      )
      check(false)
    })
  }
  function update(index, fields) {
    check(false)
    setLines(lines.map((l, i) => (index === i ? { ...l, ...fields } : l)))
  }
  return (
    <Dialog
      title={result ? 'Review bill' : 'Scan a bill'}
      wide={!!result}
      description={
        result
          ? 'Compare every line with the original, including grades, batches and units. Add any missed lines.'
          : 'Upload a delivery slip or paste a supplier message. Nothing is added until you review it.'
      }
    >
      {!result ? (
        <>
          {config.ocr && (
            <label className="upload">
              <Upload size={24} />
              <strong>{file ? file.name : 'Choose a bill photo'}</strong>
              <small>JPEG, PNG or WebP · up to 8 MB</small>
              <input
                className="sr-only"
                type="file"
                accept="image/jpeg,image/webp,image/png"
                onChange={(e) => {
                  setFile(e.target.files?.[0])
                  setText('')
                }}
              />
            </label>
          )}
          {file ? (
            <button className="link mb-4" onClick={() => setFile(null)}>
              Remove photo
            </button>
          ) : (
            <Field label={config.ocr ? 'Or paste a delivery message' : 'Paste bill text'}>
              <textarea
                rows={4}
                placeholder={'Bill SR-3021\nOPC cement 53 grade 25 bags\nTMT steel 40 rods'}
                value={text}
                maxLength={10000}
                onChange={(e) => setText(e.target.value)}
              />
            </Field>
          )}
          {s.claude && (
            <label className="checkbox mb-4">
              <input type="checkbox" checked={ai} onChange={(e) => setAI(e.target.checked)} />
              Send bill text and my material catalog to Claude for analysis. API charges may apply.
            </label>
          )}
          <div className="flex gap-3 flex-wrap justify-between">
            <button className="btn plain" disabled={busy} onClick={() => scan(true)}>
              <FileText size={16} /> Try sample bill
            </button>
            <button
              className="btn primary"
              disabled={busy || (!text.trim() && !file)}
              onClick={() => scan()}
            >
              <ScanLine size={16} />
              {busy ? 'Reading…' : 'Read bill'}
            </button>
          </div>
        </>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            save({ ...JSON.parse(draft), reviewed }, 'Delivery added to stock', 'inventory')
          }}
        >
          <div className="formgrid">
            <SiteSelect
              label="Delivered to"
              value={site}
              onChange={(e) => {
                setSite(e.target.value)
                check(false)
              }}
            />
            <Field
              label="Unique receipt reference"
              maxLength={60}
              required
              value={reference}
              onChange={(e) => setRef(e.target.value)}
            />
          </div>
          <details className="mb-4" open={!result.lines.length}>
            <summary>{result.method} · View original text</summary>
            <pre>{result.text}</pre>
          </details>
          {!result.lines.length && (
            <p className="error">No catalog matches. Add the correct items manually.</p>
          )}

          {lines.map((l, i) => (
            <div className="receipt-line" key={i}>
              {l.source && <small>{l.source}</small>}
              <div className="line-fields">
                <ItemSelect value={l.item} onChange={(e) => update(i, { item: e.target.value })} />
                <Field
                  label={l.item ? item(l.item).unit : 'Quantity'}
                  {...countProps}
                  min={1}
                  value={l.qty ?? ''}
                  onChange={(e) => update(i, { qty: e.target.value })}
                />
                <Field
                  label="₹ per unit"
                  type="number"
                  min={1}
                  max={10000000}
                  step={1}
                  placeholder="Optional"
                  value={l.price ?? ''}
                  onChange={(e) => update(i, { price: e.target.value })}
                />
                <button
                  className="iconbtn"
                  type="button"
                  aria-label="Remove line"
                  onClick={() => {
                    setLines(lines.filter((_, idx) => idx !== i))
                    check(false)
                  }}
                >
                  <Trash2 size={17} />
                </button>
              </div>
            </div>
          ))}
          <div className="flex justify-between mt-4">
            <button
              type="button"
              className="link"
              disabled={lines.length >= 40}
              onClick={() => {
                check(false)
                setLines([...lines, { item: '', qty: null }])
              }}
            >
              <Plus size={16} /> Add line
            </button>
            <button
              type="button"
              className="link"
              onClick={() => {
                setResult(null)
                setError('')
              }}
            >
              Scan again
            </button>
          </div>
          <div className="mt-4">
            <Field
              type="number"
              label="Bill subtotal before tax · ₹ (optional)"
              value={subtotal}
              min={1}
              max={10000000}
              step={1}
              onChange={(e) => setSubtotal(e.target.value)}
            />
            <div
              role="status"
              className={
                'audit-block ' +
                (current?.duplicate || current?.alerts?.length || current?.error ? 'flag' : '')
              }
            >
              <b>Bill checks</b>
              {!ready ? (
                <p>Complete the reference and quantities.</p>
              ) : !current ? (
                <p>Checking…</p>
              ) : current.error ? (
                <p>{current.error}</p>
              ) : current.duplicate ? (
                <p>Duplicate reference. This bill cannot be added twice.</p>
              ) : current.alerts.length ? (
                <>
                  {current.alerts.map((x, i) => (
                    <p key={i}>{x}</p>
                  ))}
                  <label className="checkbox mt-3">
                    <input
                      type="checkbox"
                      checked={reviewed}
                      onChange={(e) => accept(e.target.checked)}
                    />
                    I investigated the flagged lines and verified this is a separate delivery.
                  </label>
                </>
              ) : (
                <p>
                  No duplicate or unusual values found in the supplied fields. Verify the original bill.
                </p>
              )}
            </div>
          </div>
          <label className="checkbox mt-4">
            <input
              type="checkbox"
              checked={checked}
              onChange={(e) => check(e.target.checked)}
              required
            />
            I verified the delivered materials, quantities and destination.
          </label>
          <Submit
            label="Confirm delivery"
            disabled={
              !ready ||
              !current ||
              !!current.error ||
              current.duplicate ||
              (!!current.alerts?.length && !reviewed) ||
              !checked
            }
          />
        </form>
      )}
    </Dialog>
  )
}
