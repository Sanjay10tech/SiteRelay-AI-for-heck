import { useEffect, useState } from 'react'
import {
  ArrowRight,
  ArrowDownUp,
  ChevronRight,
  Download,
  Info,
  PackageCheck,
  Plus,
  ScanLine,
  SlidersHorizontal,
  ArrowDown,
  ArrowUp,
} from 'lucide-react'
import {
  Csv,
  Dialog,
  Empty,
  Field,
  Heading,
  Material,
  Route,
  SiteFilter,
  Submit,
  countProps,
  money,
  num,
  useApp,
} from './shared'
import { Network, MoneyPanel } from './Network'
import { Scenario } from './Scenario'
import { request } from './api'

export function MathDialog({ plan }) {
  const { s, go, close, snapshot } = useApp()
  const p = plan || s.plan
  return (
    <Dialog
      title="How savings work"
      description="Estimates use your current material prices and the route distance entered for each pair of sites."
    >
      <div className="summary">
        <p>
          Buying everything new <b>{money(p.baseline)}</b>
        </p>
        <p>
          Unmatched purchases <b>− {money(p.remaining)}</b>
        </p>
        <p>
          Estimated freight <b>− {money(p.freight)}</b>
        </p>
        <p>
          Potential savings <b>{money(p.savings)}</b>
        </p>
      </div>
      <p className="muted mt-4">
        Only matching specifications can move. Damaged stock, safety reserves and existing commitments
        are protected. Received transfers are tracked separately.
      </p>
      <button className="btn primary mt-5" onClick={snapshot ? close : () => go('optimizer')}>
        {snapshot ? 'Back to plan' : 'Open optimizer'} <ArrowRight size={17} />
      </button>
    </Dialog>
  )
}

export function Recommendations({ p, preview, selection, onSelect, highlight = () => {}, openOffer }) {
  const { open, site, item } = useApp()
  const [localFilter, setLocal] = useState('')
  const filter = selection ?? localFilter
  const setFilter = onSelect || setLocal
  const [sort, setSort] = useState({ key: 'savings', direction: -1 })
  const offers = p.transfers.filter((t) => !filter || [t.source, t.destination].includes(filter))
  offers.sort((a, b) => sort.direction * (a[sort.key] - b[sort.key]))
  function sortHeader(key, label) {
    const selected = sort.key === key
    const Icon = selected ? (sort.direction > 0 ? ArrowUp : ArrowDown) : ArrowDownUp
    return (
      <th aria-sort={!selected ? 'none' : sort.direction > 0 ? 'ascending' : 'descending'}>
        <button
          className="sortby"
          onClick={() => setSort({ key, direction: selected ? -sort.direction : 1 })}
        >
          {label}
          <Icon size={13} />
        </button>
      </th>
    )
  }
  const rows = [
    [
      'Material',
      'Specification',
      'Source',
      'Destination',
      'Quantity',
      'Unit',
      'Distance km',
      'Trucks',
      'Avoided INR',
      'Freight INR',
      'Net INR',
    ],
    ...offers.map((t) => [
      item(t.item).name,
      item(t.item).spec,
      site(t.source).name,
      site(t.destination).name,
      t.qty,
      item(t.item).unit,
      t.km,
      t.trucks,
      t.gross,
      t.freight,
      t.savings,
    ]),
  ]
  return (
    <section className="card table-card recommendations">
      <div className="cardhead">
        <div className="cardtitle">
          <h2>Recommended transfers</h2>
          <span className="count">{offers.length}</span>
        </div>
        <div className="flex items-center gap-2">
          <SiteFilter value={filter} set={setFilter} />
          <Csv
            rows={rows}
            filename="plan"
            className="iconbtn borderbtn"
            aria-label="Download plan CSV"
            title="Download CSV"
          >
            <Download size={16} />
          </Csv>
        </div>
      </div>
      {offers.length ? (
        <div className="responsive-table">
          <table className="offers">
            <thead>
              <tr>
                <th>Material</th>
                <th>Transfer route</th>
                {sortHeader('qty', 'Quantity')}
                {sortHeader('savings', 'Net savings')}
                <th aria-label="Review" />
              </tr>
            </thead>
            <tbody>
              {offers.map((t) => (
                <tr
                  key={t.item + t.source + t.destination}
                  onMouseEnter={() => highlight(t)}
                  onMouseLeave={() => highlight(null)}
                  onFocus={() => highlight(t)}
                  onBlur={() => highlight(null)}
                >
                  <td>
                    <Material id={t.item} />
                  </td>
                  <td>
                    <Route t={t} />
                    <small className="transport">
                      {t.km} km <span>·</span> {money(t.freight)} freight
                    </small>
                  </td>
                  <td>
                    <strong>{num(t.qty)}</strong> <span className="muted">{item(t.item).unit}</span>
                  </td>
                  <td>
                    <strong className="green">{money(t.savings)}</strong>
                    <div className="share-bar" aria-hidden="true">
                      <i
                        style={{ width: Math.max(2, (100 * t.savings) / p.transfers[0].savings) + '%' }}
                      />
                    </div>
                  </td>
                  <td>
                    <button
                      className="btn review"
                      onClick={() => (openOffer ? openOffer(t) : open('approve', { t, preview }))}
                    >
                      Review <ChevronRight size={14} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <Empty
          title="No profitable routes"
          detail="Update requirements or check material specifications and truck costs."
        />
      )}
    </section>
  )
}

export function Purchases({ p }) {
  const { site, item } = useApp()
  const rows = [
    ['Material', 'Specification', 'Site', 'Quantity', 'Unit', 'Estimated INR'],
    ...p.purchases.map((t) => [
      item(t.item).name,
      item(t.item).spec,
      site(t.site).name,
      t.qty,
      item(t.item).unit,
      t.cost,
    ]),
  ]
  return (
    <section className="card table-card">
      <div className="cardhead">
        <div className="cardtitle">
          <h2>Still to purchase</h2>
          <span className="count neutral">{p.purchases.length}</span>
        </div>
        {p.purchases.length > 0 && (
          <Csv rows={rows} className="btn plain" filename="procurement">
            <Download size={15} /> Export list
          </Csv>
        )}
      </div>
      {p.purchases.length ? (
        p.purchases.map((t) => (
          <div key={t.site + t.item} className="purchase">
            <Material id={t.item} />
            <span>{site(t.site).name}</span>
            <span>
              {num(t.qty)} {item(t.item).unit}
            </span>
            <b>{money(t.cost)}</b>
          </div>
        ))
      ) : (
        <div className="callout m-5">
          <PackageCheck size={19} /> No uncovered material needs.
        </div>
      )}
    </section>
  )
}

function Simulator({ p, setPlan, preview, setPreview }) {
  const { s, save, busy } = useApp()
  const [rates, setRates] = useState({ fee: s.fee, rate: s.rate })
  const [message, setMessage] = useState('')
  const [waiting, setWaiting] = useState(false)
  useEffect(() => {
    setRates({ fee: s.fee, rate: s.rate })
    setPlan(s.plan)
    setPreview(false)
  }, [s])
  useEffect(() => {
    const ac = new AbortController()
    const changed = Number(rates.fee) !== s.fee || Number(rates.rate) !== s.rate
    setPreview(changed)
    setMessage('')
    setWaiting(changed)
    if (!changed) {
      setPlan(s.plan)
      return
    }
    const timer = setTimeout(async () => {
      try {
        const next = await request(
          'preview',
          { action: 'rates', fee: Number(rates.fee), rate: Number(rates.rate) },
          { signal: ac.signal },
        )
        if (!ac.signal.aborted) setPlan(next)
      } catch (e) {
        if (!ac.signal.aborted) setMessage(e.message)
      } finally {
        if (!ac.signal.aborted) setWaiting(false)
      }
    }, 250)
    return () => {
      clearTimeout(timer)
      ac.abort()
    }
  }, [rates, s])
  return (
    <section className="card simulator">
      <div className="cardtitle">
        <SlidersHorizontal size={19} />
        <h2>Freight simulator</h2>
        {preview && <span className="badge warning">Preview</span>}
      </div>
      <p className="muted mt-2 mb-4">
        Adjust the cost per truck. Each route is recalculated before you save.
      </p>
      <form
        className="rategrid"
        onSubmit={(e) => {
          e.preventDefault()
          save(
            { action: 'rates', fee: Number(rates.fee), rate: Number(rates.rate) },
            'Freight rates saved',
          )
        }}
      >
        <Field
          label="Loading fee (₹)"
          {...countProps}
          value={rates.fee}
          onChange={(e) => setRates({ ...rates, fee: e.target.value })}
        />
        <Field
          label="Rate per km (₹)"
          {...countProps}
          value={rates.rate}
          onChange={(e) => setRates({ ...rates, rate: e.target.value })}
        />
        <div>
          <small>Potential savings</small>
          <h2 className="green">{waiting ? 'Calculating…' : money(p.savings)}</h2>
        </div>
        <button className="btn primary" disabled={!preview || waiting || busy || !!message}>
          Apply rates
        </button>
      </form>
      {message && (
        <p role="alert" className="error">
          {message}
        </p>
      )}
      <div className="summary compact mt-4">
        <p>
          Buy new <b>{money(p.baseline)}</b>
        </p>
        <p>
          Buy remainder <b>{money(p.remaining)}</b>
        </p>
        <p>
          Freight <b>{money(p.freight)}</b>
        </p>
        <p>
          Planned spend <b>{money(p.freight + p.remaining)}</b>
        </p>
      </div>
    </section>
  )
}

export function Board({ snapshot, defaultSim = false }) {
  const { s, open } = useApp()
  const [filter, select] = useState('')
  const [highlight, setHighlight] = useState(null)
  const [simulation, toggle] = useState(defaultSim)
  const [result, onPlan] = useState(s.plan)
  const [waiting, setWaiting] = useState(false)
  const p = simulation ? result : s.plan
  const changeMode = () => {
    toggle(!simulation)
    onPlan(s.plan)
    setWaiting(false)
    setHighlight(null)
    if (!simulation && window.innerWidth <= 740)
      requestAnimationFrame(() =>
        document.querySelector('.scenario')?.scrollIntoView({ block: 'center' }),
      )
  }
  function review(t) {
    open('approve', { t, preview: simulation ? 'scenario' : false })
  }
  function setFilter(next) {
    select(next)
    setHighlight(null)
  }
  return (
    <>
      <div className={'board ' + (waiting ? 'busy' : '')}>
        <MoneyPanel
          p={p}
          onAction={changeMode}
          actionLabel={simulation ? 'Exit simulation' : 'Simulate changes'}
          compare={simulation ? s.plan.savings : undefined}
        />
        <Network {...{ p, filter, setFilter, highlight }} openOffer={review} />
      </div>
      {simulation && <Scenario {...{ snapshot, waiting, setWaiting, onPlan, result }} />}
      <Recommendations
        p={p}
        selection={filter}
        onSelect={setFilter}
        highlight={setHighlight}
        preview={simulation}
        openOffer={review}
      />
      <Purchases p={p} />
    </>
  )
}

export function Overview({ optimize = false }) {
  const { s, open, go } = useApp()
  const [plan, setPlan] = useState(s.plan)
  const [preview, setPreview] = useState(false)
  const p = preview ? plan : s.plan
  if (!s.sites.length || !s.catalog.length)
    return (
      <>
        <Heading title="Welcome to SiteRelay" subtitle="Set up your first project." />
        <section className="card">
          <Empty
            title={!s.sites.length ? 'Add a construction site' : 'Create your first material'}
            detail="Add two sites and record their stock and requirements to find possible transfers."
          >
            <button className="btn primary mt-4" onClick={() => open(!s.sites.length ? 'site' : 'item')}>
              <Plus size={16} /> Add {!s.sites.length ? 'site' : 'material'}
            </button>
          </Empty>
        </section>
      </>
    )
  return (
    <>
      {optimize ? (
        <>
          <Heading title="Transfer optimizer" subtitle="Compare transfer costs with buying new stock.">
            <button className="btn plain" onClick={() => open('math')}>
              <Info size={16} /> How it works
            </button>
          </Heading>
          <Simulator {...{ p, setPlan, preview, setPreview }} />
        </>
      ) : (
        <>
          <Heading
            title="Material overview"
            subtitle={`Stock and savings across ${s.sites.length} active sites`}
          >
            <button className="btn plain" onClick={() => open('scan')}>
              <ScanLine size={17} /> Scan bill
            </button>
            <button className="btn primary" onClick={() => open('stock')}>
              <Plus size={18} /> Update stock
            </button>
          </Heading>
          <Board key={s.version} />
        </>
      )}
      {optimize && (
        <>
          <Recommendations p={p} preview={preview} />
          <Purchases p={p} />
        </>
      )}
      <button className="link my-3" onClick={() => go('transfers')}>
        View transfer history <ArrowRight size={14} />
      </button>
    </>
  )
}

export function Approval({ t, preview }) {
  const { item, save, close, snapshot } = useApp()
  const m = item(t.item)
  const [qty, setQty] = useState(t.qty)
  const trips = Math.ceil(Number(qty) / m.capacity)
  const freight = (trips * t.freight) / t.trucks
  const savings = m.price * qty - freight
  return (
    <Dialog
      title="Review transfer"
      description={
        preview || snapshot
          ? 'Compare different quantities and see how the number of trucks affects the total.'
          : 'Approval reserves these units. Dispatch and receipt are confirmed separately.'
      }
    >
      <div className="summary">
        <Material id={t.item} />
        <div className="my-3">
          <Route t={t} />
        </div>
        <div className="truckline">
          <i />
          {t.km} km
          <i />
        </div>
        <p>
          {trips} {trips === 1 ? 'truck' : 'trucks'}
          <span>
            Capacity {num(m.capacity)} {m.unit}/truck
          </span>
        </p>
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (preview || snapshot || savings <= 0) return
          save(
            {
              action: 'approve',
              source: t.source,
              destination: t.destination,
              item: t.item,
              qty: Number(qty),
            },
            'Stock reserved',
            'transfers',
          )
        }}
      >
        <Field
          className="mt-1"
          label={`Quantity in ${m.unit} · max ${num(t.qty)}`}
          {...countProps}
          min={1}
          max={t.qty}
          value={qty}
          onChange={(e) => setQty(e.target.value)}
        />
        <div className="summary mt-4">
          <p>
            Purchase avoided at {money(m.price)}/{m.unit}
            <b>{money(m.price * qty)}</b>
          </p>
          <p>
            Freight <b>− {money(freight)}</b>
          </p>
          <p>
            Net savings <b>{money(savings)}</b>
          </p>
        </div>
        {preview === true && <p className="error">Apply the new rates before approving a transfer.</p>}
        {savings <= 0 && <p className="error">This quantity would not save money.</p>}
        {preview === 'scenario' || snapshot ? (
          <button type="button" className="btn primary w-full" onClick={close}>
            Back to plan
          </button>
        ) : (
          <Submit label="Approve transfer" disabled={preview || savings <= 0} />
        )}
      </form>
    </Dialog>
  )
}
