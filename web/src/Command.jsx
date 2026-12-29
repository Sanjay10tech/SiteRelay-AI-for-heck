import { useState, useEffect, useRef } from 'react'
import {
  Search,
  ScanLine,
  ArrowUpRight,
  Boxes,
  MapPin,
  MessageSquareText,
  CalendarCheck,
  CornerDownLeft,
  FileStack,
  LayoutDashboard,
  SlidersHorizontal,
} from 'lucide-react'
import { Dialog, useApp, num, money } from './shared'

export function Command() {
  const { s, item, site, go, open } = useApp()
  const [q, setQuery] = useState('')
  const [index, setIndex] = useState(0)
  const input = useRef()
  const selected = useRef()
  const entries = [
    ...(s.catalog.length && s.sites.length
      ? [
          ['Count a photo', 'Cement bags or pipes', ScanLine, () => open('count')],
          [
            'Voice update',
            'Hindi or English stock report',
            MessageSquareText,
            () => open('message', { voice: true }),
          ],
          ['Scan bill', 'Add a delivery to inventory', ScanLine, () => open('scan')],
          ['Update stock', 'Count materials or change requirements', Boxes, () => open('stock')],
          ['Site message', 'Review a report from the field', MessageSquareText, () => open('message')],
        ]
      : []),
    ['Field tools', 'AI Site Manager', MessageSquareText, () => go('field')],
    ['Demand & delays', 'Forecast stock and delay risks', CalendarCheck, () => go('forecast')],
    ['Return trucks', 'Book two loads together', Boxes, () => go('returns')],
    ['Suppliers', 'Compare quotes', FileStack, () => go('suppliers')],
    ['Scan delivery QR', 'Confirm counted units', ScanLine, () => open('qrscan')],
    ['Overview', 'Compare costs and simulate changes', LayoutDashboard, () => go('overview')],
    ['Transfer optimizer', 'Edit freight rates', SlidersHorizontal, () => go('optimizer')],
    ['Transfers', 'Dispatch and receive orders', CalendarCheck, () => go('transfers')],
    ['New material', 'Add a specification', FileStack, () => open('item')],
    ...s.sites.map((t) => [t.name, t.area + ' · View inventory', MapPin, () => go('inventory', t.id)]),
    ...s.plan.transfers.map((t) => [
      item(t.item).name + ' · ' + money(t.savings) + ' savings',
      site(t.source).name + ' → ' + site(t.destination).name,
      ArrowUpRight,
      () => open('approve', { t }),
    ]),
    ...s.rows.map((row) => [
      item(row.item).name + ' · ' + item(row.item).spec,
      site(row.site).name + ' · ' + num(row.on_hand) + ' ' + item(row.item).unit + ' on hand',
      Boxes,
      () => open('stock', { row }),
    ]),
  ]
  const results = entries
    .filter(([title, detail]) =>
      q
        .trim()
        .toLowerCase()
        .split(/\s+/)
        .every((part) => (title + ' ' + detail).toLowerCase().includes(part)),
    )
    .slice(0, 24)
  useEffect(() => {
    input.current?.focus()
  }, [])
  useEffect(() => {
    selected.current?.scrollIntoView({ block: 'nearest' })
  }, [index])
  function keys(e) {
    if (e.key === 'Enter') {
      e.preventDefault()
      results[index]?.[3]()
    }
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault()
      setIndex((index + (e.key === 'ArrowUp' ? -1 : 1) + results.length) % (results.length || 1))
    }
  }
  return (
    <Dialog title="Search workspace">
      <div className="search command-input">
        <Search size={19} />
        <input
          ref={input}
          placeholder="Search sites, materials and actions"
          aria-label="Search sites, materials and actions"
          onKeyDown={keys}
          value={q}
          onChange={(e) => {
            setQuery(e.target.value)
            setIndex(0)
          }}
        />
      </div>
      <div className="command-results">
        {results.map(([title, detail, Icon, action], i) => (
          <button
            ref={i === index ? selected : null}
            className={'detail-line ' + (i === index ? 'highlighted' : '')}
            key={title + detail + i}
            onClick={action}
            onMouseMove={() => setIndex(i)}
          >
            <Icon size={18} />
            <span>
              <strong>{title}</strong>
              <small>{detail}</small>
            </span>
            {i === index && <CornerDownLeft size={15} />}
          </button>
        ))}
        {!results.length && (
          <p className="muted p-4">No matches. Try a material grade or a site name.</p>
        )}
      </div>
    </Dialog>
  )
}
