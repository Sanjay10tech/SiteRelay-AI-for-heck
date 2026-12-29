// Standalone, read-only version of the planning board. Built by scripts/build_demo.py.
import { OfflineAccess } from './Access'
import { useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { MotionConfig } from 'framer-motion'
import { CircleHelp, Check, Waypoints, PackageX, Truck } from 'lucide-react'
import { AppData, Heading, Dialog, useApp } from './shared'
import { Approval, MathDialog, Board } from './Overview'
import { Desk } from './FieldDesk'
import { Examples } from './Examples'
import { NetworkDialog } from './Network'

function Tour() {
  const { close } = useApp()
  return (
    <Dialog
      title="Explore a transfer plan"
      description="Choose Field tools for the delivery, photo and forecast examples. Choose Material plan to try the following steps."
    >
      <div className="tour-step">
        <Waypoints />
        <div>
          <strong>Trace a delivery</strong>
          <p>Choose a building to filter its routes. Select a yellow truck to see the cost of a trip.</p>
        </div>
      </div>
      <div className="tour-step">
        <PackageX />
        <div>
          <strong>Test a damage report</strong>
          <p>
            In What if?, tap +10 to change damaged units from 8 to 18. Parkview Villas can send 70 steel
            rods instead of 80. See how that changes the purchase list.
          </p>
        </div>
      </div>
      <div className="tour-step">
        <Truck />
        <div>
          <strong>Find the tipping point</strong>
          <p>
            Increase the truck rate. Any trip that costs more than buying new drops out of the plan.
            Reset restores the sample values.
          </p>
        </div>
      </div>
      <button className="btn primary w-full mt-5" onClick={close}>
        <Check size={16} />
        Got it
      </button>
    </Dialog>
  )
}
const dialogs = {
  example: Examples,
  approve: Approval,
  math: MathDialog,
  network: NetworkDialog,
  tour: Tour,
}

function Demo({ snapshot }) {
  const [access, show] = useState(false)
  const accounts = useRef(new Map())
  return (
    <MotionConfig reducedMotion="user">
      {access ? (
        <Workspace snapshot={snapshot} exit={() => show(false)} />
      ) : (
        <OfflineAccess
          enter={() => {
            window.scrollTo(0, 0)
            show(true)
          }}
          accounts={accounts.current}
        />
      )}
    </MotionConfig>
  )
}
function Workspace({ snapshot, exit }) {
  const [page, go] = useState('field')
  const [modal, show] = useState(null)
  const s = snapshot.state
  const Active = dialogs[modal?.name]
  const value = {
    s,
    go,
    snapshot,
    item: (id) => s.catalog.find((m) => m.id === id),
    site: (id) => s.sites.find((t) => t.id === id),
    open: (name, props = {}) => show({ name, props }),
    close: () => show(null),
  }
  return (
    <MotionConfig reducedMotion="user">
      <AppData.Provider value={value}>
        <div className="offlinebar">
          <div>
            <div className="brand">
              <img width={32} height={32} src="__LOGO__" alt="" />
              SiteRelay <span>AI</span>
            </div>
            <div className="sandbox-label">Offline demo</div>
            <button onClick={() => value.open('tour')}>
              <CircleHelp size={16} />
              Quick tour
            </button>
            <button
              className="exit-preview"
              onClick={() => {
                window.scrollTo(0, 0)
                exit()
              }}
            >
              Sign out
            </button>
          </div>
        </div>
        <main className="demo-main">
          <div className="demo-switch">
            <button aria-pressed={page !== 'overview'} onClick={() => go('field')}>
              Field tools
            </button>
            <button aria-pressed={page === 'overview'} onClick={() => go('overview')}>
              Material plan
            </button>
          </div>
          <div key={page} className="demo-transition">
            {page !== 'overview' ? (
              <Desk section={page} />
            ) : (
              <>
                <Heading
                  title="Material overview"
                  subtitle="Compare transfer costs across 4 sample sites."
                />
                <Board snapshot={snapshot} defaultSim />
              </>
            )}
          </div>
          <p className="offline-note">
            This demo uses {snapshot.damages.length * snapshot.rates.length} sample plans calculated with
            Google OR-Tools. Open the full app to scan bills and approve deliveries.
          </p>
        </main>
        {Active && <Active key={modal.name} {...modal.props} />}
      </AppData.Provider>
    </MotionConfig>
  )
}
createRoot(document.getElementById('root')).render(<Demo snapshot={window.scenarios} />)
