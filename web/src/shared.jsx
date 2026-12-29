import { createContext, useContext, useEffect, useRef } from 'react'
import { motion } from 'framer-motion'
import { X, ChevronDown, ArrowRight, Inbox } from 'lucide-react'
import { MaterialIcon } from './Illustration'

export const AppData = createContext(null)
export const useApp = () => useContext(AppData)
export const num = (n) => (n ?? 0).toLocaleString('en-IN')
export const money = (n) => '₹' + num(n)
export const date = (value) =>
  new Date(value).toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })
export const sum = (list, key) => list.reduce((total, r) => total + r[key], 0)
export const status = {
  approved: 'Approved',
  in_transit: 'In transit',
  review: 'Needs review',
  received: 'Received',
  cancelled: 'Cancelled',
}
export const countProps = {
  type: 'number',
  min: 0,
  max: 10000000,
  required: true,
  step: 1,
  inputMode: 'numeric',
}
export const getValues = (ev) => {
  ev.preventDefault()
  const values = Object.fromEntries(new FormData(ev.currentTarget))
  for (const field of ev.currentTarget.elements)
    if (field.type === 'number') values[field.name] = Number(field.value)
  return values
}

export function Heading({ title, subtitle, children }) {
  return (
    <header className="pagehead flex justify-between gap-4 items-center">
      <div>
        <h1>{title}</h1>
        <p className="muted mt-1.5">{subtitle}</p>
      </div>
      {children && <div className="actions flex gap-2.5">{children}</div>}
    </header>
  )
}

export function Dialog({ title, description, children, wide = false }) {
  const ref = useRef(null)
  const { close, busy, error } = useApp()
  useEffect(() => {
    const dialog = ref.current
    dialog.showModal()
    document.body.style.overflow = 'hidden'
    return () => {
      dialog.close()
      document.body.style.overflow = ''
    }
  }, [])
  return (
    <dialog
      ref={ref}
      className={wide ? 'wide' : ''}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
      aria-labelledby="modal-heading"
    >
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.17 }}
        className="dialog-body"
      >
        <header className="flex items-start gap-3 justify-between mb-5">
          <div>
            <h2 id="modal-heading">{title}</h2>
            {description && <p className="muted mt-2">{description}</p>}
          </div>
          <button aria-label="Close" className="iconbtn" onClick={close} disabled={busy}>
            <X size={20} />
          </button>
        </header>
        {error && (
          <div role="alert" className="error">
            {error}
          </div>
        )}
        {children}
      </motion.div>
    </dialog>
  )
}

export function Submit({ label = 'Save changes', disabled = false, children }) {
  const { busy, close } = useApp()
  return (
    <footer className="modalfoot flex gap-2 justify-end">
      {children}
      <button type="button" className="btn plain" onClick={close} disabled={busy}>
        Cancel
      </button>
      <button className="btn primary" disabled={disabled || busy}>
        {busy ? 'Working…' : label}
      </button>
    </footer>
  )
}

export function Field({ label, hint, children, ...props }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children || <input {...props} />}
      {hint && <small>{hint}</small>}
    </label>
  )
}

export function SiteFilter({ value, set }) {
  const { s } = useApp()
  return (
    <label className="picker">
      <select aria-label="Filter by site" value={value} onChange={(e) => set(e.target.value)}>
        <option value="">All sites</option>
        {s.sites.map((t) => (
          <option key={t.id} value={t.id}>
            {t.name}
          </option>
        ))}
      </select>
      <ChevronDown size={15} />
    </label>
  )
}

export function Material({ id, mini = false }) {
  const { item } = useApp()
  const m = item(id)
  return (
    <div className="material flex items-center gap-3">
      {!mini && <MaterialIcon kind={m.kind} />}
      <div>
        <strong>{m.name}</strong>
        <small>{m.spec}</small>
      </div>
    </div>
  )
}

export function Route({ t }) {
  const { site } = useApp()
  return (
    <div className="route flex items-center gap-2">
      <span>{site(t.source).name}</span>
      <ArrowRight size={15} />
      <span>{site(t.destination).name}</span>
    </div>
  )
}

export function Empty({ title, detail, children }) {
  return (
    <div className="empty">
      <Inbox size={28} />
      <h3>{title}</h3>
      <p className="muted">{detail}</p>
      {children}
    </div>
  )
}

export function Csv({ rows, filename, children, ...rest }) {
  function save() {
    const safe = (val) => {
      const str = String(val ?? '')
      return '"' + (/^[=+@\-\t\r]/.test(str) ? "'" : '') + str.replaceAll('"', '""') + '"'
    }
    const csv = rows.map((row) => row.map(safe).join(',')).join('\r\n')
    const url = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }))
    const a = document.createElement('a')
    a.href = url
    a.download = 'siterelay-' + filename + '.csv'
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 500)
  }
  return (
    <button {...rest} onClick={save}>
      {children}
    </button>
  )
}
