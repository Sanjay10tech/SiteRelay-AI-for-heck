import { useState } from 'react'
import {
  ArrowRight,
  ArrowDownRight,
  Maximize2,
  Waypoints,
  Truck,
  X,
  SlidersHorizontal,
  Info,
} from 'lucide-react'
import { motion, useReducedMotion } from 'framer-motion'
import { City, Landmark } from './City'
import { Dialog, SiteFilter, money, num, useApp } from './shared'

// Coordinates are percentages of a schematic, separate from entered road distances.
const layouts = [
  [],
  [[50, 60]],
  [
    [24, 58],
    [76, 49],
  ],
  [
    [20, 66],
    [50, 34],
    [80, 69],
  ],
  [
    [21, 38],
    [70, 33],
    [29, 81],
    [79, 75],
  ],
]
function road(a, b, reverse) {
  const [x, y] = a,
    [u, v] = b
  const tall = Math.abs(x - u) < 25
  const diagonal = Math.abs(y - v) > 30 && !tall
  const bend = reverse ? -1 : 1
  const cx = (x + u) / 2 + (tall ? (x < 50 ? -19 : 19) * bend : diagonal && reverse ? 23 : 0)
  const cy = (y + v) / 2 + (tall || (diagonal && reverse) ? 0 : (y < 55 ? -18 : 14) * bend)
  return {
    d: `M${x * 7.2} ${y * 3.32} Q${cx * 7.2} ${cy * 3.32} ${u * 7.2} ${v * 3.32}`,
    left: (x + u + cx * 2) / 4 + '%',
    top: (y + v + cy * 2) / 4 + '%',
  }
}

export function MoneyPanel({ p, compare, onAction, actionLabel = 'Simulate changes' }) {
  const { open } = useApp()
  const ratio = p.baseline ? p.savings / p.baseline : 0
  const cost = p.freight + p.remaining
  const delta = p.savings - compare
  return (
    <section className="saving-panel">
      <svg className="contours" viewBox="0 0 350 260" preserveAspectRatio="none" aria-hidden="true">
        {Array.from({ length: 28 }, (_, i) => (
          <path key={i} fill="none" d={`M ${110 + i * 9} -20 q 98 74 53 150 t 110 155`} />
        ))}
      </svg>
      <div className="saving-content">
        <button className="saving-label" onClick={() => open('math', { plan: p })}>
          Potential savings <Info size={15} />
        </button>
        <div className="flex items-center flex-wrap gap-3">
          <motion.div
            key={p.savings}
            initial={{ y: 3, opacity: 0.55 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ duration: 0.19 }}
            className="amount"
            aria-live="polite"
          >
            {money(p.savings)}
          </motion.div>
          {p.baseline > 0 && (
            <span title="Percentage reduction in purchasing costs" className="percent">
              <ArrowDownRight size={15} />
              {(ratio * 100).toFixed(1)}%
            </span>
          )}
        </div>
        <div className="saving-caption">
          {compare !== undefined && delta !== 0
            ? `${money(Math.abs(delta))} ${delta < 0 ? 'less' : 'more'} than the current plan`
            : `After ${money(p.freight)} in freight costs`}
        </div>
        <div className="saving-track" aria-hidden="true">
          <motion.div
            initial={{ width: '0%' }}
            animate={{ width: ratio * 100 + '%' }}
            transition={{ duration: 0.65, ease: [0.15, 0.7, 0.3, 1] }}
          />
        </div>
        <div className="base-prices">
          <div>
            <small>Buying new</small>
            <b>{money(p.baseline)}</b>
          </div>
          <ArrowRight aria-hidden="true" size={19} />
          <div>
            <small>With transfers</small>
            <b>{money(cost)}</b>
          </div>
        </div>
        <button className="btn signal" onClick={onAction}>
          <SlidersHorizontal size={16} /> {actionLabel}
          <ArrowRight className="ml-auto" size={17} />
        </button>
      </div>
    </section>
  )
}

export function Network({ p, filter, setFilter, highlight, expanded = false, openOffer }) {
  const { s, item, site, open } = useApp()
  const motionOff = useReducedMotion()
  const [pointed, point] = useState(null)
  const active = p.transfers.find((t) => t === (highlight || pointed))
  const candidates = s.sites.map((s) => s.id)
  const priority = [
    filter,
    active?.source,
    active?.destination,
    ...p.transfers
      .filter((t) => t.source === filter || t.destination === filter)
      .flatMap((t) => [t.source, t.destination]),
    ...p.transfers.flatMap((t) => [t.source, t.destination]),
    ...candidates,
  ]
  const ids =
    candidates.length <= 4
      ? candidates
      : candidates.filter((id) => [...new Set(priority.filter(Boolean))].slice(0, 4).includes(id))
  const position = Object.fromEntries(ids.map((id, i) => [id, layouts[ids.length][i]]))
  const seen = new Set()
  const links = []
  for (const t of p.transfers) {
    if (!position[t.source] || !position[t.destination]) continue
    const key = [t.source, t.destination].sort().join(':')
    if (seen.has(key) && links.some((l) => l.t.source === t.source && l.t.destination === t.destination))
      continue
    const reverse = seen.has(key)
    seen.add(key)
    const selected = active
      ? active.source === t.source && active.destination === t.destination
      : !filter || [t.source, t.destination].includes(filter)
    const g = road(position[t.source], position[t.destination], reverse)
    links.push({ t, d: g.d, left: g.left, top: g.top, selected })
  }
  return (
    <section
      className={'network ' + (expanded ? 'enlarged' : '')}
      aria-label="Schematic transfer routes"
    >
      <City />
      <svg aria-hidden="true" className="roads" viewBox="0 0 720 332" preserveAspectRatio="none">
        {links.map(({ t, d, selected }, i) => (
          <g key={t.source + t.destination} opacity={selected ? 1 : 0.18} className="road">
            <path d={d} stroke="white" strokeWidth={6} opacity=".92" />
            <path
              d={d}
              stroke={active && selected ? '#b26900' : '#393936'}
              strokeWidth={2.3}
              strokeDasharray="5 6"
              strokeLinecap="round"
              className={selected && !motionOff ? 'travelling' : ''}
            />
            {selected && !motionOff && (
              <circle
                className="road-bead"
                r="4.4"
                fill="#ffc628"
                stroke="#3b3628"
                strokeWidth="1.2"
                style={{ animationDelay: -i * 0.7 + 's' }}
              >
                <animateMotion dur="4s" begin={-i * 0.7 + 's'} repeatCount="indefinite" path={d} />
              </circle>
            )}
          </g>
        ))}
      </svg>
      <div className="network-top">
        <span className="map-name">
          <Waypoints size={16} />
          {ids.length === s.sites.length
            ? 'Site network'
            : `Showing ${ids.length} of ${s.sites.length} sites`}
        </span>
        {filter && (
          <button className="clear-map" aria-label="Clear site selection" onClick={() => setFilter('')}>
            Clear <X size={13} />
          </button>
        )}
        {!expanded && (
          <button
            className="expand-button"
            aria-label="Expand site network"
            title="Expand site network"
            onClick={() => open('network', { p, initial: filter, onSelect: setFilter, openOffer })}
          >
            <Maximize2 size={16} />
          </button>
        )}
      </div>
      {links.map(({ t, left, top, selected }) => (
        <button
          type="button"
          key={t.source + t.destination}
          className={'road-vehicle ' + (selected ? 'selected' : '')}
          style={{ top, left }}
          onMouseEnter={() => point(t)}
          onMouseLeave={() => point(null)}
          onFocus={() => point(t)}
          onBlur={() => point(null)}
          onClick={() => {
            point(null)
            openOffer(t)
          }}
          title={`${item(t.item).name} · ${site(t.source).name} to ${site(t.destination).name} · ${money(t.savings)}`}
          aria-label={`View route for ${item(t.item).name} from ${site(t.source).name} to ${site(t.destination).name}`}
        >
          <Truck
            size={15}
            style={{
              transform: position[t.source][0] > position[t.destination][0] ? 'scaleX(-1)' : 'none',
            }}
          />
        </button>
      ))}
      {ids.map((id) => {
        const s = site(id)
        const [x, y] = position[id]
        const current = filter === id
        const dim = !!active && ![active.source, active.destination].includes(id)
        return (
          <button
            key={id}
            aria-label={`Filter routes by ${s.name}`}
            aria-pressed={current}
            title={s.name}
            className={'node ' + (current ? 'picked ' : '') + (dim ? 'dim' : '')}
            style={{ left: x + '%', top: y + '%', '--node-index': ids.indexOf(id) }}
            onClick={() => setFilter(current ? '' : id)}
          >
            <Landmark index={candidates.indexOf(id) % 4} />
            <span className="node-title">
              <i />
              <span>{s.name}</span>
            </span>
          </button>
        )
      })}
      <span className="map-credit">Schematic</span>
    </section>
  )
}

export function NetworkDialog({ p, initial, onSelect, openOffer }) {
  const { site, item, close } = useApp()
  const [filter, setFilter] = useState(initial)
  const [highlight, setHighlight] = useState(null)
  const visible = p.transfers.filter((t) => !filter || [t.source, t.destination].includes(filter))
  return (
    <Dialog
      title="Site network"
      description="Select a site to isolate its transfers. Distances use your road estimates."
      wide
    >
      <Network {...{ p, filter, setFilter, highlight, openOffer }} expanded />
      <div className="map-selector">
        <SiteFilter value={filter} set={setFilter} />
        <button
          className="btn primary"
          onClick={() => {
            onSelect(filter)
            close()
          }}
        >
          Show {visible.length} transfers <ArrowRight size={14} />
        </button>
      </div>
      {visible.map((t) => (
        <button
          className="detail-line"
          key={t.source + t.destination + t.item}
          onMouseEnter={() => setHighlight(t)}
          onMouseLeave={() => setHighlight(null)}
          onClick={() => openOffer(t)}
        >
          <span>
            <strong>
              {item(t.item).name} · {num(t.qty)} {item(t.item).unit}
            </strong>
            <small>
              {site(t.source).name} → {site(t.destination).name} · {t.km} km
            </small>
          </span>
          <b className="green">{money(t.savings)}</b>
          <ArrowRight size={16} />
        </button>
      ))}
      {!visible.length && <p className="muted">There are no matching routes in the current plan.</p>}
    </Dialog>
  )
}
