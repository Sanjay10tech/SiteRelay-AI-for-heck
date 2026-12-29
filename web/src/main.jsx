import { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { MotionConfig, motion } from 'framer-motion'
import {
  MessageSquareText,
  Search,
  Presentation,
  Minimize2,
  ArrowRightLeft,
  Bell,
  Boxes,
  Building2,
  Check,
  ChevronRight,
  CircleHelp,
  History,
  LayoutDashboard,
  Menu,
  PanelLeft,
  Settings2,
  Sparkles,
  X,
  Truck,
  ChevronsUpDown,
} from 'lucide-react'
import { NetworkDialog } from './Network'
import { Command } from './Command'
import { Message, Slip } from './FieldNotes'
import { Access } from './Access'
import { boot, request, explore } from './api'
import { AppData, useApp, Dialog, Empty, money, num } from './shared'
import { Approval, MathDialog, Overview } from './Overview'
import { Inventory, Sites, Transfers, Activity, Settings } from './Operations'
import { StockForm, SiteForm, ItemForm, MoveForm, Reset, Scan } from './Forms'
import '@fontsource-variable/inter'
import '@fontsource-variable/manrope'
import './style.css'
import './mobile.css'
import './studio.css'
import './field.css'
import './access.css'
import './motion.css'
import { HardHat, ChartNoAxesCombined, Store, TriangleAlert } from 'lucide-react'
import { Desk, Usage, Quote, Reconcile } from './FieldDesk'
import { CountPhoto, Receive, DeliveryQR, QRScan } from './Capture'

const pages = {
  overview: ['Overview', LayoutDashboard, Overview],
  inventory: ['Inventory', Boxes, Inventory],
  field: ['Field tools', HardHat, Desk],
  forecast: ['Demand & delays', ChartNoAxesCombined, Desk],
  suppliers: ['Suppliers', Store, Desk],
  returns: ['Return trucks', Truck, Desk],
  sites: ['Sites', Building2, Sites],
  transfers: ['Transfers', ArrowRightLeft, Transfers],
  optimizer: ['Optimizer', Sparkles, Overview],
  activity: ['Activity log', History, Activity],
  settings: ['Settings', Settings2, Settings],
}
const dialogs = {
  command: Command,
  count: CountPhoto,
  qr: DeliveryQR,
  qrscan: QRScan,
  receive: Receive,
  usage: Usage,
  reconcile: Reconcile,
  quote: Quote,
  network: NetworkDialog,
  message: Message,
  slip: Slip,
  approve: Approval,
  math: MathDialog,
  stock: StockForm,
  site: SiteForm,
  item: ItemForm,
  move: MoveForm,
  reset: Reset,
  scan: Scan,
  guide: Guide,
  alerts: Alerts,
}

function Guide() {
  const { go, open } = useApp()
  return (
    <Dialog
      title="Explore SiteRelay"
      description="Use spare materials from one site to cover shortages at another."
    >
      <div className="guidelist">
        {[
          [
            'Open field tools',
            'Count a photo, ask a question, forecast demand or compare suppliers.',
            () => go('field'),
          ],
          [
            'Check stock',
            'Review the quantities, exact grades and reserves at each site.',
            () => go('inventory'),
          ],
          [
            'Scan a bill',
            'Try the sample photo and review the extracted items before saving.',
            () => open('scan'),
          ],
          [
            'Compare truck costs',
            'Change the freight rate and see when buying new becomes cheaper.',
            () => go('optimizer'),
          ],
          [
            'Send materials',
            'Approve one route, dispatch the stock, then confirm receipt.',
            () => go('overview'),
          ],
        ].map(([name, detail, act], i) => (
          <button key={name} onClick={act}>
            <b>{i + 1}</b>
            <span>
              <strong>{name}</strong>
              <small>{detail}</small>
            </span>
            <ChevronRight size={16} />
          </button>
        ))}
      </div>
    </Dialog>
  )
}

function Alerts() {
  const { s, site, item, go, open } = useApp()
  const risks = s.forecasts.filter((f) => f.delay > 0)
  const active = s.orders.filter((t) => ['approved', 'in_transit', 'review'].includes(t.status))
  return (
    <Dialog title="Notifications" description="Current exceptions and pending transfers.">
      {!s.reductions?.length && !risks.length && !active.length && !s.plan.purchases.length && (
        <Empty title="All clear" detail="No outstanding purchases or active transfers." />
      )}
      <div className="guidelist">
        {s.reductions?.map((row) => (
          <button key={row.id} onClick={() => open('reconcile', { row })}>
            <TriangleAlert size={18} />
            <span>
              <strong>Stock count decreased · {site(row.site).name}</strong>
              <small>
                {item(row.item).name} · {num(row.qty)} fewer
              </small>
            </span>
            <ChevronRight size={16} />
          </button>
        ))}
        {risks.map((f) => (
          <button key={f.site + f.item + 'risk'} onClick={() => go('forecast')}>
            <TriangleAlert size={18} />
            <span>
              <strong>
                {f.task} · {f.delay}d delay risk
              </strong>
              <small>
                {site(f.site).name} · {f.gap} {item(f.item).unit} needed before restock
              </small>
            </span>
            <ChevronRight size={16} />
          </button>
        ))}
        {s.plan.purchases.map((t) => (
          <button key={t.site + t.item} onClick={() => go('optimizer')}>
            <Boxes size={18} />
            <span>
              <strong>Purchase needed at {site(t.site).name}</strong>
              <small>
                {num(t.qty)} {item(t.item).unit} of {item(t.item).name} · {money(t.cost)}
              </small>
            </span>
            <ChevronRight size={16} />
          </button>
        ))}
        {active.map((t) => (
          <button key={t.id} onClick={() => go('transfers')}>
            <Truck size={18} />
            <span>
              <strong>
                {t.status === 'review'
                  ? 'Short delivery · ' + t.short_at_receipt + ' missing'
                  : t.status === 'approved'
                    ? 'Awaiting dispatch'
                    : 'Awaiting receipt'}
              </strong>
              <small>
                {item(t.item).name} to {site(t.destination).name}
              </small>
            </span>
            <ChevronRight size={16} />
          </button>
        ))}
      </div>
    </Dialog>
  )
}

function Sidebar({ page, hide }) {
  const { s, user, go, open } = useApp()
  const count = s.orders.filter((t) => ['approved', 'in_transit', 'review'].includes(t.status)).length
  const nav = (key) => {
    const [label, Icon] = pages[key]
    const isActive =
      key === page || (key === 'field' && ['returns', 'forecast', 'suppliers'].includes(page))
    return (
      <a
        href={'#' + key}
        key={key}
        className={'navlink ' + (isActive ? 'active' : '')}
        aria-current={isActive ? 'page' : undefined}
        onClick={hide}
      >
        <Icon size={18} strokeWidth={1.8} />
        <span>{label}</span>
        {key === 'transfers' && count > 0 && <b aria-hidden="true">{count}</b>}
      </a>
    )
  }
  return (
    <aside className="sidebar">
      <div className="brand">
        <img src="/mark.svg" width={34} height={34} alt="" />
        SiteRelay<span>AI</span>
        <button className="mobile-only ml-auto" onClick={hide} aria-label="Close menu">
          <X size={18} />
        </button>
      </div>
      <nav aria-label="Main">
        <small>Workspace</small>
        {['overview', 'field', 'inventory', 'sites', 'transfers'].map(nav)}
        {!!s.sites.length && !!s.catalog.length && (
          <button
            className="navlink"
            onClick={() => {
              hide()
              open('message')
            }}
          >
            <MessageSquareText size={18} />
            Site message
          </button>
        )}
        <small>Planning</small>
        {['optimizer', 'activity'].map(nav)}
      </nav>
      <div className="sidebottom">
        <button
          className="navlink"
          onClick={() => {
            hide()
            open('guide')
          }}
        >
          <CircleHelp size={18} />
          Quick guide
        </button>
        {nav('settings')}
        <button
          className="profile"
          onClick={() => {
            hide()
            go('settings')
          }}
        >
          <span className="avatar">{user ? user.email.slice(0, 2).toUpperCase() : 'SS'}</span>
          <span>
            <strong>{user?.email || 'Site Supervisor'}</strong>
            <small>{user ? 'Personal workspace' : 'Indore Projects'}</small>
          </span>
          <ChevronsUpDown size={16} />
        </button>
      </div>
    </aside>
  )
}

const route = () => (Object.hasOwn(pages, location.hash.slice(1)) ? location.hash.slice(1) : 'overview')

function App() {
  const [page, setPage] = useState(route)
  const [present, setPresent] = useState(false)
  const [menu, setMenu] = useState(false)
  const [compact, setCompact] = useState(false)
  const [context, setContext] = useState({})
  const [s, setState] = useState(null)
  const [modal, setModal] = useState(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const [filter, setFilter] = useState('')
  const timer = useRef()
  function notify(msg) {
    clearTimeout(timer.current)
    setNotice(msg)
    timer.current = setTimeout(() => setNotice(''), 4000)
  }
  function open(name, props = {}) {
    setError('')
    setModal({ name, props })
  }
  function close() {
    if (!busy) {
      setError('')
      setModal(null)
    }
  }
  function go(path, site = '') {
    setFilter(site)
    setModal(null)
    setError('')
    setMenu(false)
    location.hash = path
  }
  async function run(fn) {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      await fn()
    } catch (e) {
      setError(e.message || 'Action failed. Try again.')
      document.querySelector('dialog')?.scrollTo(0, 0)
    } finally {
      setBusy(false)
    }
  }
  async function save(change, message, dest) {
    await run(async () => {
      const next = await request('change', { version: s.version, change })
      setState(next)
      setModal(null)
      notify(message)
      if (dest) go(dest)
    })
  }
  useEffect(() => {
    boot()
      .then(({ state, notice, ...ctx }) => {
        setState(state)
        setContext(ctx)
        if (notice) notify(notice)
      })
      .catch((e) => setError(e.message))
    function onRoute() {
      const next = route()
      if (next !== 'inventory') setFilter('')
      setPage(next)
      setPresent(false)
      setModal(null)
      setMenu(false)
      setError('')
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', onRoute)
    return () => window.removeEventListener('hashchange', onRoute)
  }, [])
  useEffect(() => {
    document.title = (s ? pages[page][0] : 'Sign in') + ' · SiteRelay AI'
  }, [page, !!s])
  useEffect(() => {
    const onKey = (e) => {
      if (!s || modal) return
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setMenu(false)
        open('command')
      }
      if (e.key === 'Escape') {
        setPresent(false)
        setMenu(false)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [modal, s])
  if (!s && context.config)
    return (
      <Access
        provider={context.auth ? 'cloud' : context.config.local_auth ? 'local' : 'unavailable'}
        authenticate={context.authenticate}
        enter={explore}
      />
    )
  if (!s)
    return (
      <div className="loading">
        <img src="/mark.svg" alt="" width={44} />
        <h2>SiteRelay</h2>
        {error ? (
          <>
            <p role="alert">{error}</p>
            <button className="btn lime" onClick={() => location.reload()}>
              Retry
            </button>
          </>
        ) : (
          <p>Checking your stock…</p>
        )}
      </div>
    )
  const [label, , Page] = pages[page]
  const Modal = modal && dialogs[modal.name]
  const alerts =
    (s.reductions?.length || 0) +
    s.plan.purchases.length +
    s.forecasts.filter((f) => f.delay > 0).length +
    s.orders.filter((t) => ['approved', 'in_transit', 'review'].includes(t.status)).length
  const value = {
    ...context,
    s,
    site: (id) => s.sites.find((x) => x.id === id),
    item: (id) => s.catalog.find((x) => x.id === id),
    save,
    notify,
    open,
    close,
    go,
    run,
    error,
    setError,
    busy,
    filter,
    setFilter,
  }
  return (
    <AppData.Provider value={value}>
      <div
        className={
          'app ' +
          (present ? 'presenting ' : '') +
          (menu ? 'menu ' : '') +
          (compact ? 'compact-nav' : '')
        }
      >
        {menu && <button className="scrim" aria-label="Close menu" onClick={() => setMenu(false)} />}
        <Sidebar page={page} hide={() => setMenu(false)} />
        <div className="workspace">
          <div className="topbar">
            <div className="crumb flex items-center">
              <button
                className="iconbtn desktop-only"
                aria-label="Toggle sidebar"
                onClick={() => setCompact(!compact)}
              >
                <PanelLeft size={18} />
              </button>
              <button
                className="iconbtn mobile-only"
                aria-label="Open menu"
                onClick={() => setMenu(true)}
              >
                <Menu size={21} />
              </button>
              <span className="mobile-brand">
                <img width="23" height="23" src="/mark.svg" alt="" /> SiteRelay
              </span>
              <span className="crumb-parent">Workspace</span>
              <ChevronRight className="crumb-parent" size={14} />
              <strong>{label}</strong>
            </div>
            <div className="header-tools">
              <button className="palette" onClick={() => open('command')} aria-label="Search workspace">
                <Search size={16} />
                <span>Search workspace</span>
                <kbd>Ctrl K</kbd>
              </button>
              {page === 'overview' && (
                <button
                  className="present-control"
                  aria-pressed={present}
                  onClick={() => setPresent(!present)}
                >
                  {present ? <Minimize2 size={16} /> : <Presentation size={16} />}{' '}
                  {present ? 'Exit view' : 'Present'}
                </button>
              )}
              {s.demo ? (
                <button className="demo-badge account-link" onClick={() => run(context.signOut)}>
                  Sign in
                </button>
              ) : (
                <button className="demo-badge account-link" onClick={() => go('settings')}>
                  <i />
                  Account
                </button>
              )}
              <button
                className="iconbtn relative"
                aria-label={`Notifications (${alerts})`}
                onClick={() => open('alerts')}
              >
                <Bell size={19} />
                {alerts > 0 && <i className="notify-dot" />}
              </button>
            </div>
          </div>
          <motion.main
            key={page}
            initial={{ y: 8, opacity: 0 }}
            transition={{ duration: 0.28, ease: [0.2, 0.75, 0.25, 1] }}
            animate={{ y: 0, opacity: 1 }}
          >
            {error && !modal && (
              <div className="error flex justify-between items-center" role="alert">
                {error}
                <button className="link" onClick={() => location.reload()}>
                  Refresh
                </button>
              </div>
            )}
            <Page section={page} optimize={page === 'optimizer'} />
          </motion.main>
        </div>
        <nav className="dock" aria-label="Quick navigation">
          {['overview', 'inventory', 'field', 'transfers', 'optimizer'].map((id) => {
            const [name, Icon] = pages[id]
            return (
              <button
                key={id}
                aria-current={
                  page === id || (id === 'field' && ['returns', 'forecast', 'suppliers'].includes(page))
                    ? 'page'
                    : undefined
                }
                onClick={() => go(id)}
              >
                <Icon size={19} />
                {name}
              </button>
            )
          })}
        </nav>
      </div>
      {Modal && <Modal key={modal.name} {...modal.props} />}
      {notice && (
        <div className="toast" role="status">
          <Check size={16} />
          {notice}
        </div>
      )}
    </AppData.Provider>
  )
}

createRoot(document.querySelector('#root')).render(
  <MotionConfig reducedMotion="user">
    <App />
  </MotionConfig>,
)
