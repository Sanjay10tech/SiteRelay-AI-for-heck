import { useEffect, useState } from 'react'
import { SlidersHorizontal, RotateCcw, Truck, PackageX } from 'lucide-react'
import { request } from './api'
import { useApp, money, num } from './shared'
import { motion } from 'framer-motion'

function Range({ label, value, max, display, onChange, icon: Icon, hint, action }) {
  return (
    <div className="range-control">
      <span>
        <Icon size={16} />
        {label} <strong>{display}</strong>
        {action}
      </span>
      <input
        type="range"
        min="0"
        max={max}
        aria-label={label}
        aria-valuetext={display}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        style={{ '--fill': (100 * value) / Math.max(1, max) + '%' }}
      />
      {hint && <small>{hint}</small>}
    </div>
  )
}

// A preview never changes a reservation or an order. Abort superseded quotes while dragging.
export function Scenario({ onPlan, snapshot, waiting, setWaiting, result }) {
  const { s, site, item } = useApp()
  const sources = s.rows
    .filter((r) => r.surplus > 0 || r.blocked > 0)
    .sort((a, b) => {
      const value = (r) =>
        s.plan.transfers
          .filter((t) => t.source === r.site && t.item === r.item)
          .reduce((acc, t) => acc + t.savings, 0)
      return value(b) - value(a)
    })
  const [index, setIndex] = useState(0)
  const row = sources[index]
  const [damage, setDamage] = useState(row?.blocked || 0)
  const [rate, setRate] = useState(s.rate)
  const [error, setError] = useState('')
  const maxDamage = row
    ? Math.min(row.on_hand - row.outgoing, Math.max(row.blocked + row.surplus, row.blocked))
    : 0
  const baseRate = Math.max(150, s.rate * 3)
  const rates =
    snapshot?.rates ||
    [
      ...new Set([
        0,
        12,
        24,
        36,
        48,
        60,
        72,
        96,
        120,
        150,
        200,
        300,
        500,
        800,
        1200,
        2000,
        4000,
        8000,
        s.rate,
        baseRate,
      ]),
    ].sort((a, b) => a - b)
  const flags = snapshot?.damages
  const delta = result.savings - s.plan.savings
  const canAdd = flags ? flags.includes(damage + 10) : damage + 10 <= maxDamage
  const restore = () => {
    setDamage(row?.blocked || 0)
    setRate(s.rate)
  }
  useEffect(() => {
    setError('')
    if (snapshot) {
      onPlan(snapshot.results[flags.indexOf(damage)][rates.indexOf(rate)])
      return
    }
    if ((row?.blocked || 0) === damage && rate === s.rate) {
      onPlan(s.plan)
      setWaiting(false)
      return
    }
    const abort = new AbortController()
    setWaiting(true)
    const timer = setTimeout(async () => {
      try {
        const next = await request(
          'scenario',
          {
            rate,
            version: s.version,
            site: row?.site || null,
            item: row?.item || null,
            blocked: damage,
          },
          { signal: abort.signal },
        )
        if (!abort.signal.aborted) onPlan(next)
      } catch (e) {
        if (!abort.signal.aborted) setError(e.message)
      } finally {
        if (!abort.signal.aborted) setWaiting(false)
      }
    }, 110)
    return () => {
      clearTimeout(timer)
      abort.abort()
    }
  }, [rate, damage, index, s, snapshot])
  return (
    <motion.section
      className="card scenario"
      initial={{ opacity: 0, y: -5 }}
      animate={{ opacity: 1, y: 0 }}
    >
      <div className="scenario-title">
        <span className="signal-icon">
          <SlidersHorizontal size={18} />
        </span>
        <div>
          <h2>What if?</h2>
          <small>{waiting ? 'Recalculating…' : 'Preview only · Stock stays unchanged'}</small>
        </div>
        <button className="btn plain compact-btn" onClick={restore}>
          <RotateCcw size={14} />
          Reset
        </button>
      </div>
      <div className="scenario-total">
        <div>
          <small>Potential savings</small>
          <b>{money(result.savings)}</b>
        </div>
        <strong>
          {!delta ? 'Current estimate' : money(Math.abs(delta)) + (delta < 0 ? ' less' : ' more')}
        </strong>
      </div>
      <div className="scenario-fields">
        {row && (
          <div>
            <Range
              icon={PackageX}
              label="Damaged units"
              action={
                <button
                  className="add-ten"
                  aria-label="Add 10 damaged units"
                  disabled={!canAdd}
                  onClick={() => setDamage(damage + 10)}
                >
                  +10
                </button>
              }
              value={flags ? flags.indexOf(damage) : damage}
              max={flags ? flags.length - 1 : maxDamage}
              display={num(damage) + ' ' + item(row.item).unit}
              onChange={(v) => setDamage(flags ? flags[v] : v)}
              hint={snapshot ? item(row.item).name + ' · ' + site(row.site).name : null}
            />
            {!snapshot && (
              <select
                className="route-choice"
                aria-label="Choose a material for simulation"
                value={index}
                onChange={(e) => {
                  const ix = Number(e.target.value)
                  setIndex(ix)
                  setDamage(sources[ix].blocked)
                }}
              >
                {sources.map((r, i) => (
                  <option key={r.item + r.site} value={i}>
                    {item(r.item).name} · {site(r.site).name} · {item(r.item).spec}
                  </option>
                ))}
              </select>
            )}
          </div>
        )}
        <Range
          icon={Truck}
          label="Truck rate"
          display={money(rate) + ' / km'}
          value={rates.indexOf(rate)}
          max={rates.length - 1}
          onChange={(i) => setRate(rates[i])}
          hint={`Plus ${money(s.fee)} loading per trip`}
        />
      </div>
      {error && (
        <p role="alert" className="error">
          Showing the last successful calculation. {error}
        </p>
      )}
    </motion.section>
  )
}
