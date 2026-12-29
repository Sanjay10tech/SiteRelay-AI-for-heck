import { useState } from 'react'
import {
  ArrowRight,
  ArrowUpRight,
  Mic,
  Camera,
  Truck,
  FileSearch,
  QrCode,
  PackageSearch,
  Plus,
  TriangleAlert,
  ArrowLeftRight,
  Sparkles,
  Send,
  Pencil,
  ChevronRight,
  Clock3,
  Building2,
} from 'lucide-react'
import {
  useApp,
  Heading,
  Dialog,
  Field,
  Material,
  Submit,
  Empty,
  Route,
  countProps,
  num,
  money,
} from './shared'
import { Speak } from './Capture'
import { request } from './api'

const sections = {
  field: 'Site manager',
  forecast: 'Demand & delays',
  returns: 'Return trucks',
  suppliers: 'Suppliers',
}
export function Desk({ section }) {
  const { go, s, snapshot } = useApp()
  return (
    <>
      <Heading
        title="Field tools"
        subtitle={
          snapshot
            ? 'Offline examples · Open the full app for live input and saved changes.'
            : 'Check deliveries, plan supplies and review costs.'
        }
      />
      <nav aria-label="Field tools" className="tabs ops-tabs">
        {Object.entries(sections).map(([key, label]) => (
          <button
            key={key}
            aria-current={section === key ? 'page' : undefined}
            className={section === key ? 'selected' : ''}
            onClick={() => go(key)}
          >
            {label}
          </button>
        ))}
      </nav>
      {!s.sites.length || !s.catalog.length ? (
        <section className="card">
          <Empty
            title="Set up your workspace"
            detail="Create a site and add your first material to use field tools."
          >
            <button className="btn primary mt-3" onClick={() => go('overview')}>
              Get started
            </button>
          </Empty>
        </section>
      ) : section === 'field' ? (
        <Manager />
      ) : section === 'forecast' ? (
        <Forecast />
      ) : section === 'returns' ? (
        <Returns />
      ) : (
        <Suppliers />
      )}
    </>
  )
}

function Manager() {
  const { s, open, go, site, item, snapshot } = useApp()
  const [q, write] = useState('')
  const [ai, enable] = useState(false)
  const [answer, show] = useState(null)
  const [waiting, wait] = useState(false)
  const [err, fail] = useState('')
  const alerts = s.orders.filter((t) => t.status === 'review')
  const risks = s.forecasts.filter((t) => t.delay > 0)
  const flags = (s.bills || []).filter((b) => b.alerts.length)
  const prompts = [
    'Which jobs risk delays?',
    'कितनी बचत होगी?',
    'What should I buy?',
    'Cheapest supplier?',
  ]
  async function ask(text) {
    if (text.trim().length < 2 || waiting) return
    write(text)
    fail('')
    wait(true)
    try {
      show(snapshot ? snapshot.answers[text] : await request('ask', { text, use_claude: ai }))
    } catch (e) {
      fail(e.message)
      show(null)
    } finally {
      wait(false)
    }
  }
  const options = [
    [Mic, 'Voice update', 'Speak a stock count', 'voice'],
    [Camera, 'Photo count', 'Pipes & cement bags', 'count'],
    [FileSearch, 'Check a bill', 'Find unusual charges', 'scan'],
    [QrCode, 'Scan delivery QR', 'Verify a shipment', 'qrscan'],
  ]
  return (
    <>
      <section className="desk-layout">
        <div className="manager-box">
          <svg className="soundwave" viewBox="0 0 310 90" aria-hidden="true">
            {Array.from({ length: 63 }, (_, i) => {
              const size =
                6 +
                Math.sin(0.56 * i) ** 2 *
                  (14 + 63 * Math.sin(0.105 * i) ** 2) *
                  Math.sin((Math.PI * i) / 63)
              return (
                <path
                  key={i}
                  d={'M' + (i * 5 + 2) + ' ' + (45 - size / 2) + 'v' + size}
                  style={{ '--beat': -0.13 * i + 's' }}
                  stroke="#ffcd32"
                  strokeLinecap="round"
                  strokeWidth="2.5"
                />
              )
            })}
          </svg>
          <div className="manager-name">
            <Sparkles size={17} />
            AI Site Manager
          </div>
          <h2>Ask about your sites</h2>
          <p>
            {snapshot
              ? 'Choose a sample question about four construction sites.'
              : 'Get answers from your current inventory and transfer plan.'}
          </p>
          {!snapshot && (
            <form
              onSubmit={(e) => {
                e.preventDefault()
                ask(q)
              }}
            >
              <input
                aria-label="Ask site manager"
                value={q}
                disabled={waiting}
                maxLength={500}
                placeholder="Ask in Hindi or English…"
                onChange={(e) => write(e.target.value)}
              />
              <button
                className="btn primary"
                aria-label="Send question"
                disabled={waiting || q.trim().length < 2}
              >
                <Send size={17} />
              </button>
            </form>
          )}
          <div className="quick-ask">
            {prompts.map((p) => (
              <button key={p} disabled={waiting} onClick={() => ask(p)}>
                {p}
              </button>
            ))}
          </div>
          {!snapshot && <Speak onText={write} disabled={waiting} />}
          {s.claude && (
            <label className="checkbox mt-3">
              <input type="checkbox" checked={ai} onChange={(e) => enable(e.target.checked)} />
              Send only my question to Claude to identify the topic. API charges may apply.
            </label>
          )}
          {err && <p role="alert">{err}</p>}
        </div>
        <div className="desk-shortcuts">
          {options.map(([Icon, label, caption, id]) => (
            <button
              key={id}
              className="card"
              onClick={() =>
                snapshot
                  ? open('example', { id })
                  : open(id === 'voice' ? 'message' : id, { voice: id === 'voice' })
              }
            >
              <span className="quick-icon">
                <Icon size={21} strokeWidth={1.8} />
              </span>
              <ArrowUpRight className="north" size={17} />
              <b>{snapshot && id === 'qrscan' ? 'QR delivery' : label}</b>
              <small>{snapshot && id === 'voice' ? 'Hindi report example' : caption}</small>
            </button>
          ))}
        </div>
      </section>
      <div aria-live="polite">
        {waiting ? (
          <p className="my-5">Reading the workspace…</p>
        ) : (
          answer && (
            <section className="card desk-answer">
              <div className="desk-heading">
                <h2>{answer.title}</h2>
                <small>{answer.method} · Workspace data</small>
              </div>
              {answer.lines.map((l, i) => (
                <p key={i}>{l}</p>
              ))}
              {!!answer.more && <small>+ {answer.more} more matches</small>}
              {answer.target !== 'field' && (
                <button className="link mt-3" onClick={() => go(answer.target)}>
                  Open {sections[answer.target] || answer.target}
                  <ArrowRight size={15} />
                </button>
              )}
            </section>
          )
        )}
      </div>
      <div className="desk-lower">
        <section className="card desk-list">
          <div className="desk-heading">
            <h2>Site alerts</h2>
            <span className="count">{alerts.length + risks.length + (s.reductions?.length || 0)}</span>
          </div>
          {alerts.map((t) => (
            <button
              className="desk-row"
              key={t.id}
              onClick={() => open('receive', { t, resolve: true })}
            >
              <span className="quick-icon bad">
                <TriangleAlert size={18} />
              </span>
              <span>
                <b>Check delivery at {site(t.destination).name}</b>
                <small>
                  {t.qty - t.received_qty} {item(t.item).unit} missing · Freight on hold
                </small>
              </span>
              <ChevronRight size={17} />
            </button>
          ))}
          {s.reductions?.map((row) => (
            <button key={row.id} className="desk-row" onClick={() => open('reconcile', { row })}>
              <span className="quick-icon bad">
                <TriangleAlert size={18} />
              </span>
              <span>
                <b>Recount · {site(row.site).name}</b>
                <small>
                  {item(row.item).name} · {num(row.qty)} fewer · {money(row.value)} to review
                </small>
              </span>
              <ChevronRight size={17} />
            </button>
          ))}
          {risks.map((f) => (
            <button className="desk-row" key={f.site + f.item} onClick={() => go('forecast')}>
              <span className="quick-icon warn">
                <Clock3 size={18} />
              </span>
              <span>
                <b>
                  {f.task} · {site(f.site).name}
                </b>
                <small>{item(f.item).name} may run out before restocking</small>
              </span>
              <strong>{f.delay}d risk</strong>
            </button>
          ))}
          {!s.reductions?.length && !alerts.length && !risks.length && (
            <p className="muted">No open shortages or predicted delays for tracked jobs.</p>
          )}
        </section>
        <section className="card desk-list">
          <div className="desk-heading">
            <h2>Planning</h2>
          </div>
          {[
            [
              Truck,
              'Return trips',
              s.pairs.length === 1 ? '1 potential match' : s.pairs.length + ' potential matches',
              'returns',
            ],
            [Building2, 'Supplier quotes', (s.quotes || []).length + ' saved quotes', 'suppliers'],
            [PackageSearch, 'Consumption', s.forecasts.length + ' tracked jobs', 'forecast'],
          ].map(([Icon, title, n, key]) => (
            <button key={key} className="desk-row" onClick={() => go(key)}>
              <span className="quick-icon">
                <Icon size={17} />
              </span>
              <span>
                <b>{title}</b>
                <small>{n}</small>
              </span>
              <ChevronRight size={16} />
            </button>
          ))}
        </section>
      </div>
      {flags.length > 0 && (
        <section className="card desk-answer">
          <h2>Reviewed bill warnings</h2>
          {flags.slice(0, 5).map((b) => (
            <p key={b.reference}>
              <b>{b.reference}</b> · {b.alerts.join(' ')}
            </p>
          ))}
        </section>
      )}
    </>
  )
}

function SelectPair({ place, setPlace, sku, pick }) {
  const { s } = useApp()
  return (
    <div className="formgrid">
      <Field label="Construction site">
        <select required value={place} onChange={(e) => setPlace(e.target.value)}>
          {s.sites.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Material specification">
        <select required value={sku} onChange={(e) => pick(e.target.value)}>
          {s.catalog.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name} · {t.spec}
            </option>
          ))}
        </select>
      </Field>
    </div>
  )
}

export function Usage({ record }) {
  const { s, save, item } = useApp()
  const [place, setPlace] = useState(record?.site || s.sites[0].id)
  const [sku, pick] = useState(record?.item || s.catalog[0].id)
  const current = s.forecasts.find((t) => t.site === place && t.item === sku)
  const [err, fail] = useState('')
  return (
    <Dialog
      title="Daily usage"
      description="Enter consecutive daily totals, oldest first. Updating the forecast leaves physical stock unchanged."
    >
      <SelectPair {...{ place, setPlace, sku, pick }} />
      <form
        key={place + sku}
        onSubmit={(e) => {
          e.preventDefault()
          const d = new FormData(e.currentTarget)
          const days = d
            .get('days')
            .trim()
            .split(/[,\s]+/)
          if (
            days.length < 3 ||
            days.length > 28 ||
            days.some((v) => !/^\d+$/.test(v) || Number(v) > 10000000)
          ) {
            fail('Enter 3–28 whole daily totals separated by commas.')
            return
          }
          save(
            {
              action: 'usage',
              site: place,
              item: sku,
              task: d.get('task'),
              lead: Number(d.get('lead')),
              days: days.map(Number),
            },
            'Forecast updated',
          )
        }}
      >
        <Field
          label="Work activity"
          name="task"
          defaultValue={current?.task}
          required
          maxLength={60}
          placeholder="Foundation pour"
        />
        <Field
          label={'Daily use in ' + item(sku).unit}
          name="days"
          required
          defaultValue={current?.days.join(', ')}
          placeholder="2, 3, 2, 3, 3, 3, 4"
          hint="3 to 28 days. Use 0 for days with no consumption."
        />
        <Field
          label="Days until restock"
          name="lead"
          {...countProps}
          max={365}
          defaultValue={current?.lead ?? 3}
        />
        {err && (
          <p role="alert" className="error">
            {err}
          </p>
        )}
        <Submit label="Save forecast" />
      </form>
    </Dialog>
  )
}
function Forecast() {
  const { s, open, item, site, snapshot } = useApp()
  return (
    <section className="card desk-list">
      <div className="desk-heading">
        <div>
          <h2>Demand forecast</h2>
          <small>
            Estimates use daily usage. Coverage excludes damaged, reserved and committed stock.
          </small>
        </div>
        {!snapshot && (
          <>
            <button className="btn primary" onClick={() => open('usage')}>
              <Plus size={16} />
              Add usage
            </button>
          </>
        )}
      </div>
      {s.forecasts.map((f) => {
        const m = item(f.item)
        return (
          <article key={f.site + f.item} className="usage-row">
            <div>
              <Material id={f.item} />
              <small className="mt-2">
                {site(f.site).name} · {f.task}
              </small>
            </div>
            <div>
              <small>Last {f.days.length} days</small>
              <div className="spark" role="img" aria-label={'Daily use ' + f.days.join(', ')}>
                {f.days.map((v, i) => (
                  <i
                    key={i}
                    title={v + ' ' + m.unit}
                    style={{ height: Math.max(4, (100 * v) / Math.max(1, ...f.days)) + '%' }}
                  />
                ))}
              </div>
            </div>
            <div>
              <small>Next 7 days</small>
              <strong>
                {num(f.week)} {m.unit}
              </strong>
              <small>{f.daily} / day</small>
              <small>{f.method}</small>
            </div>
            <div>
              <small>Stock cover</small>
              <strong>{f.cover === null ? 'No usage' : f.cover + ' days'}</strong>
              <small>
                {f.available} usable · Restock in {f.lead}d
              </small>
            </div>
            <div>
              <span className={'risk-tag ' + (f.delay ? 'risk' : '')}>
                {f.delay ? f.delay + 'd delay risk' : f.daily ? 'Covered' : 'No usage'}
              </span>
              <small>
                {f.gap ? num(f.gap) + ' ' + m.unit + ' needed before restock' : 'No projected gap'}
              </small>
              {f.incoming > 0 && <small>{num(f.incoming)} incoming · ETA unconfirmed</small>}
            </div>
            {!snapshot && (
              <>
                <button
                  className="iconbtn"
                  aria-label={'Edit ' + f.task}
                  onClick={() => open('usage', { record: f })}
                >
                  <Pencil size={16} />
                </button>
              </>
            )}
          </article>
        )
      })}
      {!s.forecasts.length && (
        <Empty title="No usage history" detail="Add at least three daily totals for a job." />
      )}
      <p className="deck-note">
        A linear trend is used when it predicts the last three days better than a weighted average. Delay
        risk counts workdays with insufficient stock before the expected delivery. It assumes the
        activity depends on this material. Unreceived transfers are excluded.
      </p>
    </section>
  )
}

function Returns() {
  const { s, go } = useApp()
  return (
    <>
      {s.pairs.map((pair) => (
        <Pair key={pair.outbound.source + pair.outbound.item + pair.back.item} {...pair} />
      ))}
      {!s.pairs.length && (
        <section className="card">
          <Empty
            title="No available round trips"
            detail="Look for two profitable single-truck loads between the same sites in opposite directions."
          >
            <button className="btn plain mt-4" onClick={() => go('transfers')}>
              See booked transfers
            </button>
          </Empty>
        </section>
      )}
    </>
  )
}
function Pair({ outbound: a, back: b }) {
  const { s, item, save, busy, snapshot } = useApp()
  const [rate, update] = useState(s.demo ? Math.floor(s.rate / 2) : s.rate)
  const [ack, check] = useState(false)
  const reduction = (s.rate - Number(rate)) * b.km
  return (
    <section className="card desk-list mb-4">
      <div className="desk-heading">
        <div>
          <h2>One truck, two loads</h2>
          <small>{a.km * 2} km round trip · Each leg needs one truck at the recorded capacity.</small>
        </div>
        <ArrowLeftRight size={21} />
      </div>
      {[a, b].map((t, i) => (
        <div className="trip-leg" key={i}>
          <span className="quick-icon">
            <Truck size={19} />
          </span>
          <div>
            <small>{i ? 'Return' : 'Outbound'}</small>
            <Route t={t} />
          </div>
          <Material id={t.item} />
          <b>
            {num(t.qty)} {item(t.item).unit}
          </b>
          <strong>{money(t.freight - (i ? reduction : 0))}</strong>
        </div>
      ))}
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (!snapshot && ack && reduction > 0)
            save(
              {
                action: 'pair',
                source: a.source,
                destination: a.destination,
                outbound: a.item,
                back: b.item,
                compatible: ack,
                rate: Number(rate),
              },
              'Both loads reserved',
              'transfers',
            )
        }}
      >
        <div className="return-pricing">
          <Field
            label="Quoted return rate · ₹/km"
            {...countProps}
            max={s.rate}
            value={rate}
            onChange={(e) => {
              update(e.target.value)
              check(false)
            }}
            hint={'Usual rate ' + money(s.rate) + '/km · ' + money(s.fee) + ' loading per leg'}
          />
          <div>
            <small>Booked separately</small>
            <b>{money(a.freight + b.freight)}</b>
          </div>
          <div>
            <small>Paired cost</small>
            <b>{money(a.freight + b.freight - reduction)}</b>
          </div>
          <div>
            <small>Additional savings</small>
            <b className="green">{money(reduction)}</b>
          </div>
        </div>
        {!snapshot && (
          <>
            <label className="checkbox my-4">
              <input type="checkbox" checked={ack} onChange={(e) => check(e.target.checked)} />I
              confirmed both materials fit the same truck, the schedule works and the carrier accepts
              this rate.
            </label>
            <button className="btn primary" disabled={!ack || busy || reduction <= 0}>
              Reserve both loads <ArrowRight size={16} />
            </button>
          </>
        )}
      </form>
    </section>
  )
}

export function Quote({ place, sku, entry }) {
  const { save, item, site } = useApp()
  return (
    <Dialog
      title="Supplier quote"
      description={site(place).name + ' · ' + item(sku).name + ' · ' + item(sku).spec}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault()
          const d = new FormData(e.currentTarget)
          save(
            {
              action: 'supplier',
              site: place,
              item: sku,
              supplier: d.get('name'),
              price: Number(d.get('price')),
              freight: Number(d.get('freight')),
              lead: Number(d.get('lead')),
            },
            'Supplier quote saved',
          )
        }}
      >
        <Field
          label="Supplier name"
          name="name"
          defaultValue={entry?.supplier}
          readOnly={!!entry}
          required
          maxLength={60}
          hint="A new quote from the same supplier replaces the earlier one for this site and material."
        />
        <Field
          label={'Unit price · ₹ (' + item(sku).unit + ')'}
          {...countProps}
          min={1}
          name="price"
          defaultValue={entry?.price}
        />
        <div className="formgrid">
          <Field
            label="Delivery fee · ₹"
            {...countProps}
            name="freight"
            defaultValue={entry?.freight ?? 0}
          />
          <Field
            label="Lead time · days"
            {...countProps}
            max={365}
            name="lead"
            defaultValue={entry?.lead ?? 1}
          />
        </div>
        <Submit label="Save quote" />
      </form>
    </Dialog>
  )
}

function Suppliers() {
  const { s, open, item, snapshot } = useApp()
  const init = s.plan.purchases[0] || s.quotes?.[0]
  const [place, setPlace] = useState(init?.site || s.sites[0].id)
  const [sku, pick] = useState(init?.item || s.catalog[0].id)
  const [quantity, setQty] = useState(null)
  const qty =
    Number(quantity) || s.plan.purchases.find((p) => p.site === place && p.item === sku)?.qty || 1
  const options = (s.quotes || [])
    .filter((t) => t.site === place && t.item === sku)
    .map((t) => ({ ...t, total: t.price * qty + t.freight }))
    .sort((a, b) => a.total - b.total || a.lead - b.lead)
  const fc = s.forecasts.find((t) => t.site === place && t.item === sku)
  const add = (entry) => open('quote', { place, sku, entry })
  return (
    <section className="card desk-list">
      <div className="desk-heading">
        <div>
          <h2>Compare suppliers</h2>
          <small>Rank saved quotes by total cost including delivery.</small>
        </div>
        {!snapshot && (
          <>
            <button className="btn primary" onClick={() => add()}>
              <Plus size={16} />
              Add quote
            </button>
          </>
        )}
      </div>
      <div className="quote-choose">
        <SelectPair
          place={place}
          sku={sku}
          setPlace={(v) => {
            setPlace(v)
            setQty(null)
          }}
          pick={(v) => {
            pick(v)
            setQty(null)
          }}
        />
        <Field
          label={'Quantity · ' + item(sku).unit}
          {...countProps}
          min={1}
          value={quantity ?? qty}
          onChange={(e) => setQty(e.target.validity.valid ? e.target.value : '')}
        />
      </div>
      {options.map((q, i) => (
        <div className="vendor" key={q.supplier}>
          <span className="quick-icon">
            <Building2 size={18} />
          </span>
          <div>
            <b>{q.supplier}</b>
            <small>
              {money(q.price)} × {num(qty)} + {money(q.freight)} delivery
            </small>
          </div>
          <div>
            <b>{q.lead} days</b>
            <small>
              {fc && fc.cover != null && q.lead > fc.cover ? 'Stock may run out first' : 'Delivery time'}
            </small>
          </div>
          <div>
            <strong>{money(q.total)}</strong>
            {i === 0 && options.length > 1 ? (
              <small className="green">Lowest total</small>
            ) : (
              <small>{i ? '+' + money(q.total - options[0].total) : 'Delivered cost'}</small>
            )}
          </div>
          {!snapshot && (
            <>
              <button className="iconbtn" onClick={() => add(q)} aria-label={'Edit ' + q.supplier}>
                <Pencil size={16} />
              </button>
            </>
          )}
        </div>
      ))}
      {!options.length && (
        <Empty title="No quotes here yet" detail="Add supplier rates for this site and specification." />
      )}
      {options.length > 1 && (
        <p className="deck-note">
          The lowest quote is {money(options.at(-1).total - options[0].total)} below the highest for{' '}
          {num(qty)} {item(sku).unit}. Confirm timing and taxes before ordering.
        </p>
      )}
    </section>
  )
}

export function Reconcile({ row }) {
  const { save, item, site } = useApp()
  return (
    <Dialog
      title="Review stock decrease"
      description="A recount was lower than the previous total. Check usage, waste and count errors with the supervisor."
    >
      <div className="summary mb-4">
        <Material id={row.item} />
        <p>
          {site(row.site).name}
          <b>
            {num(row.before)} → {num(row.after)}
          </b>
        </p>
        <p>
          Difference<b>{money(row.value)}</b>
        </p>
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          save(
            { action: 'reconcile', entry: row.id, note: new FormData(e.target).get('note') },
            'Explanation recorded',
          )
        }}
      >
        <Field
          name="note"
          label="Supervisor explanation"
          maxLength={60}
          required
          placeholder="e.g. Issued to masonry crew"
          hint="This closes the alert without changing the stock count."
        />
        <Submit label="Record explanation" />
      </form>
    </Dialog>
  )
}
