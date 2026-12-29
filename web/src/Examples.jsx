// Precomputed, read-only examples used only by the standalone HTML release.
import { useState } from 'react'
import { Dialog, Field, useApp, money, Route } from './shared'

export function Examples({ id }) {
  const { snapshot, s, close } = useApp()
  const [actual, set] = useState(70)
  const [kind, pick] = useState('pipe')
  const target = snapshot.targets[kind]
  const [removed, hide] = useState([])
  const t = s.plan.transfers.find((x) => x.item === 'bar')
  const delta = ((t.qty - actual) * t.gross) / t.qty
  const edited =
    snapshot.results[snapshot.damages.indexOf(snapshot.draft.blocked)][snapshot.rates.indexOf(s.rate)]
  const title = {
    voice: 'Hindi voice report',
    count: 'Photo count',
    scan: 'Bill checks',
    qrscan: 'Delivery check',
  }
  return (
    <Dialog
      title={title[id]}
      description="Offline example · Use the full app for your own voice, photos, bills and delivery codes."
    >
      {id === 'qrscan' && (
        <>
          <div className="shipment-code">
            <img src={snapshot.qr} alt="Non-redeemable example QR code" width={137} />
            <Route t={t} />
            <b>{t.qty} TMT rods dispatched</b>
          </div>
          <div className="range-control my-4">
            <span>
              Rods received<strong>{actual}</strong>
            </span>
            <input
              aria-label="Rods received"
              min={0}
              max={t.qty}
              type="range"
              value={actual}
              onChange={(e) => set(Number(e.target.value))}
              style={{ '--fill': (actual / t.qty) * 100 + '%' }}
            />
          </div>
          {delta ? (
            <div className="exception">
              <div>
                <b>
                  {t.qty - actual} rods short · {money(delta)} at risk
                </b>
                <p>
                  Credit {actual} rods. Hold freight until the site team investigates the difference.
                </p>
              </div>
            </div>
          ) : (
            <p className="callout">Full delivery. Freight can be reviewed for payment.</p>
          )}
        </>
      )}
      {id === 'voice' && (
        <>
          <pre lang="hi">{snapshot.message}</pre>
          <div className="summary my-4">
            <p>
              Material <b>Parkview Villas · TMT steel</b>
            </p>
            <p>
              Damaged <b>8 → {snapshot.draft.blocked} rods</b>
            </p>
            <p>
              Available to send{' '}
              <b>
                {t.qty} → {edited.transfers.find((x) => x.item === 'bar').qty} rods
              </b>
            </p>
            <p>
              Revised savings <b>{money(edited.savings)}</b>
            </p>
          </div>
          <p className="muted">The supervisor reviews the transcript before confirming.</p>
        </>
      )}
      {id === 'count' && (
        <>
          <Field label="Sample image">
            <select
              value={kind}
              onChange={(e) => {
                pick(e.target.value)
                hide([])
              }}
            >
              <option value="pipe">Pipe ends</option>
              <option value="cement">Cement bags</option>
            </select>
          </Field>
          <div className="count-image">
            <img src={target.image} alt="Sample count with marked items" />
            {target.points.map(
              ([x, y], i) =>
                !removed.includes(i) && (
                  <button
                    key={i}
                    style={{ left: x * 100 + '%', top: y * 100 + '%' }}
                    onClick={() => hide([...removed, i])}
                    aria-label={'Remove marker ' + (i + 1)}
                  >
                    {i + 1}
                  </button>
                ),
            )}
          </div>
          <div className="desk-heading mt-4">
            <b>{target.points.length - removed.length} visible items</b>
            <button className="link" onClick={() => hide([])}>
              Reset markers
            </button>
          </div>
          <small>
            Markers were computed from this test image using local vision. Tap a marker to remove it.
          </small>
        </>
      )}
      {id === 'scan' && (
        <>
          <div className="summary">
            <p>
              OPC cement <b>25 bags at ₹600</b>
            </p>
            <p>
              Expected subtotal <b>₹15,000</b>
            </p>
            <p>
              Bill subtotal <b>₹9,900</b>
            </p>
          </div>
          <div className="audit-block flag">
            <b>Review before accepting</b>
            {snapshot.bill.alerts.map((a) => (
              <p key={a}>{a}</p>
            ))}
          </div>
        </>
      )}
      <button className="btn primary mt-4 w-full" onClick={close}>
        Back to field tools
      </button>
    </Dialog>
  )
}
