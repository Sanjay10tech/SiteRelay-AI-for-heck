import { QrCode, TriangleAlert } from 'lucide-react'
import { useState } from 'react'
import {
  ArrowRight,
  Check,
  Download,
  History,
  MapPin,
  Pencil,
  Plus,
  RotateCcw,
  ScanLine,
  Search,
  Settings2,
  Truck,
} from 'lucide-react'
import {
  Csv,
  Empty,
  Heading,
  Material,
  Route,
  SiteFilter,
  date,
  money,
  num,
  status,
  sum,
  useApp,
} from './shared'
import { Landmark } from './City'
import { request } from './api'

function Balance({ r }) {
  if (r.need) return <span className="badge danger">{num(r.need)} short</span>
  if (r.surplus) return <span className="badge">{num(r.surplus)} spare</span>
  if (r.incoming) return <span className="badge warning">{num(r.incoming)} inbound</span>
  return <span className="badge neutral">Balanced</span>
}

export function Inventory() {
  const { s, open, item, site, filter, setFilter } = useApp()
  const [query, search] = useState('')
  const [view, set] = useState('all')
  const catalog = view === 'catalog'
  const matches = (id) =>
    (item(id).name + ' ' + item(id).spec).toLowerCase().includes(query.trim().toLowerCase())
  const rows = s.rows.filter(
    (r) => (!filter || r.site === filter) && matches(r.item) && (view === 'all' || r[view] > 0),
  )
  const exportRows = [
    [
      'Site',
      'Material',
      'Specification',
      'Unit',
      'On hand',
      'Required',
      'Reserve',
      'Damaged',
      'Inbound',
      'Committed',
      'Short',
      'Spare',
    ],
    ...rows.map((r) => [
      site(r.site).name,
      item(r.item).name,
      item(r.item).spec,
      item(r.item).unit,
      r.on_hand,
      r.target,
      r.reserve,
      r.blocked,
      r.incoming,
      r.outgoing,
      r.need,
      r.surplus,
    ]),
  ]
  return (
    <>
      <Heading title="Inventory" subtitle="Check stock, set requirements and manage material prices.">
        <button className="btn plain" onClick={() => open('item')}>
          <Plus size={16} /> New material
        </button>
        {s.sites.length && s.catalog.length ? (
          <button className="btn primary" onClick={() => open('stock', { siteId: filter })}>
            <Plus size={16} /> Update stock
          </button>
        ) : null}
      </Heading>
      <div className="stock-summary">
        {[
          [
            'all',
            'Stock value',
            money(s.rows.reduce((a, r) => a + (r.on_hand - r.blocked) * item(r.item).price, 0)),
          ],
          [
            'surplus',
            'Spare stock',
            money(s.rows.reduce((a, r) => a + r.surplus * item(r.item).price, 0)),
          ],
          ['need', 'Shortages', s.rows.filter((r) => r.need > 0).length + ' lines'],
          ['catalog', 'Materials', s.catalog.length],
        ].map(([id, label, value]) => (
          <button
            key={id}
            type="button"
            className={'card ' + (id === view ? 'picked' : '')}
            onClick={() => {
              search('')
              setFilter('')
              set(id)
            }}
          >
            <small>
              {label}
              <ArrowRight size={14} />
            </small>
            <strong>{value}</strong>
          </button>
        ))}
      </div>
      <div className="tabs">
        {[
          ['all', 'All stock'],
          ['surplus', 'Surplus'],
          ['need', 'Shortages'],
          ['catalog', 'Catalog'],
        ].map(([id, name]) => (
          <button key={id} className={view === id ? 'selected' : ''} onClick={() => set(id)}>
            {name}
          </button>
        ))}
      </div>
      <section className="card table-card">
        <div className="cardhead">
          <label className="search">
            <Search size={16} />
            <input
              type="search"
              aria-label="Find material"
              placeholder="Find material or grade"
              value={query}
              onChange={(e) => search(e.target.value)}
            />
          </label>
          {!catalog && (
            <div className="flex items-center gap-2">
              <SiteFilter value={filter} set={setFilter} />
              <Csv
                className="iconbtn borderbtn"
                aria-label="Download stock CSV"
                rows={exportRows}
                filename="stock"
              >
                <Download size={16} />
              </Csv>
            </div>
          )}
        </div>
        {catalog ? (
          <div>
            {s.catalog
              .filter((m) => matches(m.id))
              .map((m) => (
                <div className="catalog-row" key={m.id}>
                  <Material id={m.id} />
                  <span>
                    {money(m.price)} <small>per unit ({m.unit})</small>
                  </span>
                  <span>
                    {num(m.capacity)} {m.unit}
                    <small>per truck</small>
                  </span>
                  <button className="btn plain" onClick={() => open('item', { m })}>
                    Edit price
                  </button>
                </div>
              ))}
            {!s.catalog.some((m) => matches(m.id)) && (
              <Empty title="No matching material" detail="Check the search or add a new material." />
            )}
          </div>
        ) : rows.length ? (
          <div className="responsive-table">
            <table className="stock-table">
              <thead>
                <tr>
                  <th>Material</th>
                  <th>Site</th>
                  <th>On hand</th>
                  <th>Required</th>
                  <th>Reserve</th>
                  <th>Balance</th>
                  <th aria-label="Edit" />
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.site + r.item}>
                    <td>
                      <Material id={r.item} />
                    </td>
                    <td>{site(r.site).name}</td>
                    <td>
                      {num(r.on_hand)} {item(r.item).unit}
                      {r.blocked > 0 && <small>{num(r.blocked)} damaged</small>}
                      {r.outgoing > 0 && <small>{num(r.outgoing)} reserved</small>}
                    </td>
                    <td>{num(r.target)}</td>
                    <td>{num(r.reserve)}</td>
                    <td>
                      <Balance r={r} />
                    </td>
                    <td>
                      <button
                        className="iconbtn borderbtn"
                        aria-label={`Edit ${item(r.item).name} at ${site(r.site).name}`}
                        onClick={() => open('stock', { row: r })}
                      >
                        <Pencil size={15} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty title="No stock to show" detail="Change filters, or add a site and record its stock." />
        )}
      </section>
      {s.sites.length > 0 && s.catalog.length > 0 && (
        <button className="btn plain mt-5" onClick={() => open('scan')}>
          <ScanLine size={16} /> Scan bill
        </button>
      )}
    </>
  )
}

export function Sites() {
  const { s, open, go, item } = useApp()
  return (
    <>
      <Heading title="Construction sites" subtitle="View material availability at each location.">
        <button className="btn primary" onClick={() => open('site')}>
          <Plus size={17} /> Add site
        </button>
      </Heading>
      <div className="site-grid">
        {s.sites.map((site, i) => {
          const rows = s.rows.filter((r) => r.site === site.id)
          const val = rows.reduce((total, r) => total + r.surplus * item(r.item).price, 0)
          return (
            <section key={site.id} className="card padded">
              <div className="flex items-center gap-4">
                <span className="site-icon">
                  <Landmark index={i % 4} />
                </span>
                <div>
                  <h2>{site.name}</h2>
                  <small className="flex items-center gap-1">
                    <MapPin size={13} />
                    {site.area}
                  </small>
                </div>
              </div>
              <div className="summary mt-5">
                <p>
                  Materials tracked <b>{rows.length}</b>
                </p>
                <p>
                  Open shortages <b>{rows.filter((r) => r.need).length}</b>
                </p>
                <p>
                  Value of spare stock <b>{money(val)}</b>
                </p>
              </div>
              <div className="flex items-center justify-between gap-2">
                <button className="link" onClick={() => go('inventory', site.id)}>
                  View inventory <ArrowRight size={15} />
                </button>
                {!!s.catalog.length && (
                  <button className="btn plain" onClick={() => open('stock', { siteId: site.id })}>
                    <Plus size={15} /> Stock
                  </button>
                )}
              </div>
            </section>
          )
        })}
      </div>
      {!s.sites.length && (
        <Empty title="Add your first site" detail="You can also use a floor or a flat as a site." />
      )}
      {s.sites.length > 1 && (
        <section className="card padded mt-6">
          <h2>Route distances</h2>
          <p className="muted mt-1">One-way road estimates used for freight costs.</p>
          <div className="route-list">
            {Object.entries(s.distances).map(([key, km]) => {
              const [source, destination] = key.split(':')
              return (
                <div key={key} className="flex justify-between gap-3">
                  <Route t={{ source, destination }} />
                  <b>{km} km</b>
                </div>
              )
            })}
          </div>
        </section>
      )}
    </>
  )
}

export function Transfers() {
  const { s, open, go, item, run, busy, site } = useApp()
  const [view, set] = useState('all')
  const orders = s.orders.filter((t) => view === 'all' || view === t.status)
  const realized = sum(
    s.orders.filter((o) => o.status === 'received'),
    'savings',
  )
  const rows = [
    [
      'Order',
      'Actual received',
      'Verification',
      'Short at receipt',
      'Status',
      'Material',
      'Specification',
      'Quantity',
      'Unit',
      'From',
      'To',
      'Freight INR',
      'Estimated savings INR',
      'Updated',
    ],
    ...orders.map((t) => [
      t.id,
      t.received_qty ?? '',
      t.verified_by || '',
      t.short_at_receipt || 0,
      status[t.status],
      item(t.item).name,
      item(t.item).spec,
      t.qty,
      item(t.item).unit,
      site(t.source).name,
      site(t.destination).name,
      t.freight,
      ['review', 'cancelled'].includes(t.status) ? 0 : t.savings,
      t.updated,
    ]),
  ]
  return (
    <>
      <Heading title="Transfers" subtitle={`${money(realized)} estimated savings on received shipments`}>
        <Csv rows={rows} className="btn plain" filename="shipments">
          <Download size={16} /> Export
        </Csv>
        <button className="btn primary" onClick={() => go('optimizer')}>
          Review plan <ArrowRight size={16} />
        </button>
      </Heading>
      <div className="tabs">
        {Object.entries({ all: 'All', ...status }).map(([id, name]) => (
          <button key={id} className={view === id ? 'selected' : ''} onClick={() => set(id)}>
            {name}
          </button>
        ))}
      </div>
      {!orders.length && (
        <section className="card">
          <Empty
            title="No transfers here yet"
            detail="Approved routes appear here for dispatch and receipt."
          >
            <button className="link mt-3" onClick={() => go('overview')}>
              View recommendations <ArrowRight size={15} />
            </button>
          </Empty>
        </section>
      )}
      {s.orders.some((t) => t.status === 'in_transit') && (
        <button className="btn plain mb-4" onClick={() => open('qrscan')}>
          <QrCode size={16} />
          Scan delivery QR
        </button>
      )}
      {orders.map((t) => (
        <section className="card shipment padded mb-4" key={t.id}>
          <div className="flex justify-between items-center gap-2">
            <span className="muted small">
              #{t.id.toUpperCase()} · {date(t.updated)}
            </span>
            <span
              className={
                'badge ' +
                (t.status === 'cancelled' ? 'neutral' : t.status === 'received' ? '' : 'warning')
              }
            >
              {status[t.status]}
            </span>
          </div>
          {t.status !== 'cancelled' && (
            <ol className="timeline">
              {['approved', 'in_transit', 'received'].map((state, index) => {
                const complete =
                  index <=
                  ['approved', 'in_transit', 'received'].indexOf(
                    t.status === 'review' ? 'in_transit' : t.status,
                  )
                return (
                  <li key={state} className={complete ? 'done' : ''}>
                    <i>{complete ? <Check size={12} /> : index + 1}</i>
                    {status[state]}
                  </li>
                )
              })}
            </ol>
          )}
          {t.leg && (
            <p className="pair-info">
              Paired trip · {t.leg} {t.discount ? ' · ' + money(t.discount) + ' return discount' : ''}
            </p>
          )}
          {t.status === 'review' && (
            <div className="exception">
              <TriangleAlert size={19} />
              <div>
                <strong>
                  {t.short_at_receipt} {item(t.item).unit} short ·{' '}
                  {money((t.short_at_receipt * t.gross) / t.qty)} at risk
                </strong>
                <p>Freight on hold. Check the slip and recount with the crew.</p>
              </div>
            </div>
          )}
          {t.verified_by && (
            <p className="mb-3">
              {t.verified_by} · {t.received_qty} of {t.qty} received{' '}
              {t.resolution && ' · ' + t.resolution}
            </p>
          )}
          <div className="shipping-row">
            <Material id={t.item} />
            <Route t={t} />
            <b>
              {num(t.qty)} {item(t.item).unit}
            </b>
          </div>
          <div className="flex flex-wrap gap-3 items-center justify-between">
            <span>
              {money(t.freight)} freight{' '}
              {!['review', 'cancelled'].includes(t.status) && (
                <span className="green"> · {money(t.savings)} savings</span>
              )}
            </span>
            <div className="flex flex-wrap gap-2">
              {['approved', 'in_transit'].includes(t.status) && (
                <button className="btn plain" onClick={() => open('slip', { t })}>
                  Transfer slip
                </button>
              )}
              {t.status === 'review' && (
                <button className="btn primary" onClick={() => open('receive', { t, resolve: true })}>
                  Review shortage
                </button>
              )}
              {t.status === 'approved' && (
                <>
                  <button className="btn plain" onClick={() => open('move', { action: 'cancel', t })}>
                    Cancel
                  </button>
                  <button
                    className="btn primary"
                    disabled={
                      t.leg === 'return' &&
                      !s.orders.some((x) => x.id === t.paired && x.status === 'received')
                    }
                    title={
                      t.leg === 'return'
                        ? 'Receive the first shipment before dispatching the return load.'
                        : undefined
                    }
                    onClick={() => open('move', { action: 'dispatch', t })}
                  >
                    <Truck size={16} /> Dispatch
                  </button>
                </>
              )}
              {t.status === 'in_transit' && t.has_qr && (
                <button className="btn plain" onClick={() => open('qr', { t })}>
                  <QrCode size={16} />
                  Delivery QR
                </button>
              )}
              {t.status === 'in_transit' && (
                <button className="btn primary" onClick={() => open('receive', { t })}>
                  <Check size={16} /> Receive
                </button>
              )}
              {t.status === 'received' &&
                t.freight > 0 &&
                (t.paid ? (
                  <span className="badge">Test payment verified</span>
                ) : s.stripe ? (
                  <button
                    className="btn plain"
                    disabled={busy}
                    onClick={() =>
                      run(async () => {
                        const { url } = await request('checkout', { order: t.id })
                        location.assign(url)
                      })
                    }
                  >
                    Pay freight · Stripe test
                  </button>
                ) : (
                  <button className="link" onClick={() => go('settings')}>
                    Stripe test setup
                  </button>
                ))}
            </div>
          </div>
        </section>
      ))}
    </>
  )
}

export function Activity() {
  const { s } = useApp()
  return (
    <>
      <Heading title="Activity log" subtitle="Latest 100 workspace changes." />
      <section className="card padded">
        {!s.history.length && (
          <Empty title="No changes yet" detail="Updates to inventory and shipments will appear here." />
        )}
        {s.history.map((h) => (
          <div className="logrow" key={h.id}>
            <History size={17} />
            <span>
              {h.note}
              {h.order && <small>#{h.order.toUpperCase()}</small>}
            </span>
            <small>{date(h.at)}</small>
          </div>
        ))}
      </section>
    </>
  )
}

export function Settings() {
  const { s, config, user, auth, open, run, go, signOut } = useApp()
  return (
    <>
      <Heading title="Settings" subtitle="Workspace access, integrations and demo data." />
      <section className="card padded">
        <h2>{s.demo ? 'Demo workspace' : user?.email}</h2>
        <p className="muted mt-2 mb-4">
          {s.demo
            ? 'Sample data is linked to this browser. It may reset after a restart or seven days without edits. Use fictional bills here.'
            : auth
              ? 'Your private stock and transfer history are stored in Supabase.'
              : 'Your stock and transfer history are saved in this server’s local database.'}
        </p>
        <div className="flex flex-wrap gap-2">
          <button className="btn primary" onClick={() => run(signOut)}>
            {user ? 'Sign out' : 'Sign in / Sign up'}
          </button>
          {s.demo && (
            <button className="btn plain" onClick={() => open('reset')}>
              <RotateCcw size={15} /> Reset demo
            </button>
          )}
          <button className="btn plain" onClick={() => go('optimizer')}>
            <Settings2 size={15} /> Set freight rates
          </button>
        </div>
      </section>
      <section className="card padded mt-5">
        <h2>Integrations</h2>
        {[
          ['Google OR-Tools', 'Optimizes truckloads and compatible stock on the server.', true],
          ['Tesseract OCR', 'Reads bill photos locally on the server.', config.ocr],
          [
            'Supabase',
            'Email sign-in and private PostgreSQL storage. Requires Supabase configuration.',
            !!auth,
          ],
          [
            'Claude',
            'Optional extraction from bill text. Requires a server API key, a model and cloud access.',
            s.claude,
          ],
          [
            'Stripe sandbox',
            'Test checkout for received shipments. Requires a test key, app URL and cloud access.',
            s.stripe,
          ],
        ].map(([name, detail, enabled]) => (
          <div className="integration" key={name}>
            <div>
              <strong>{name}</strong>
              <small>{detail}</small>
            </div>
            <span className={'badge ' + (enabled ? '' : 'neutral')}>{enabled ? 'Enabled' : 'Off'}</span>
          </div>
        ))}
      </section>
    </>
  )
}
