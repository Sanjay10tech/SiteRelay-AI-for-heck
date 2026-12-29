import { Speak } from './Capture'
import { useState } from 'react'
import { ArrowRight, ClipboardCopy, MessageSquareText } from 'lucide-react'
import { Dialog, Field, Material, Submit, money, num, useApp } from './shared'
import { request } from './api'

const example = 'Parkview Villas, TMT steel, stock 238, chahiye 140, reserve 10, खराब 18'
const names = { on_hand: 'On hand', target: 'Required', reserve: 'Reserve', blocked: 'Damaged' }

export function Message({ voice = false }) {
  const { s, item, site, save, busy, run, setError } = useApp()
  const [text, set] = useState('')
  const [place, setPlace] = useState(s.sites.find((t) => t.id === 'park')?.id || s.sites[0].id)
  const [sku, pick] = useState(s.catalog.find((t) => t.id === 'bar')?.id || s.catalog[0].id)
  const [cloud, consent] = useState(false)
  const [result, show] = useState(null)
  const change = result?.change
  const impact = result ? result.plan.savings - s.plan.savings : 0
  const analyze = () =>
    run(async () => {
      const report = voice
        ? site(place).name + ', ' + item(sku).name + ' ' + item(sku).spec + ', ' + text
        : text
      const data = await request('message', { text: report, use_claude: cloud })
      if (voice && (data.change.site !== place || data.change.item !== sku))
        throw Error('Check your selected site and material against the transcript.')
      if (data.version !== s.version) throw Error('Inventory changed. Refresh first.')
      show(data)
    })
  return (
    <Dialog
      title={voice ? 'Voice update' : 'Site message'}
      description={
        voice
          ? 'Choose a site and material. Speak absolute totals in Hindi or English.'
          : 'Speak or paste one site report. Review its impact before changing stock.'
      }
    >
      {!result ? (
        <>
          {voice && (
            <>
              <Field label="Site">
                <select value={place} onChange={(e) => setPlace(e.target.value)}>
                  {s.sites.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Material">
                <select value={sku} onChange={(e) => pick(e.target.value)}>
                  {s.catalog.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} · {t.spec}
                    </option>
                  ))}
                </select>
              </Field>
            </>
          )}
          <Speak onText={set} disabled={busy} />
          <Field label="Message from site">
            <textarea
              rows={4}
              value={text}
              onChange={(e) => set(e.target.value)}
              maxLength={2000}
              placeholder={voice ? 'स्टॉक 238 खराब 18' : example}
            />
          </Field>
          <p className="muted">
            {voice
              ? 'Try “स्टॉक 238 खराब 18” or “18 रॉड खराब”.'
              : 'Include the exact site and material. Use totals like “stock 80, chahiye 60, kharab 5”.'}
            Omitted counts stay unchanged.
          </p>
          {s.demo && (
            <button className="link my-4" onClick={() => set(voice ? 'खराब अठारह' : example)}>
              Try a damaged stock report <ArrowRight size={15} />
            </button>
          )}
          {s.claude && (
            <label className="checkbox my-4">
              <input type="checkbox" checked={cloud} onChange={(e) => consent(e.target.checked)} />
              Send this report, site names and catalog to Claude for free-form analysis. API charges may
              apply.
            </label>
          )}
          <button className="btn primary w-full mt-3" disabled={busy || !text.trim()} onClick={analyze}>
            <MessageSquareText size={16} />
            {busy ? 'Checking…' : 'Preview impact'}
          </button>
        </>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            save(change, 'Report applied and plan updated', 'overview')
          }}
        >
          <pre>{text}</pre>
          <div className="my-4 flex items-center justify-between gap-3">
            <Material id={change.item} />
            <strong>{site(change.site).name}</strong>
          </div>
          <div className="summary">
            {Object.entries(names).map(([key, label]) => (
              <p key={key}>
                {label}
                <b>
                  {result.before[key] !== change[key] && <>{num(result.before[key])} → </>}
                  {num(change[key])} {item(change.item).unit}
                </b>
              </p>
            ))}
            <p>
              New potential savings <b>{money(result.plan.savings)}</b>
            </p>
          </div>
          <p className="callout">
            {impact === 0
              ? 'Potential savings stay the same.'
              : `This report ${impact < 0 ? 'reduces' : 'increases'} potential savings by ${money(Math.abs(impact))}.`}
          </p>
          <button
            type="button"
            className="link"
            onClick={() => {
              show(null)
              setError('')
            }}
          >
            Edit message
          </button>
          <Submit label="Confirm update" />
        </form>
      )}
    </Dialog>
  )
}

export function Slip({ t }) {
  const { site, item } = useApp()
  const [hi, set] = useState(true)
  const [copied, mark] = useState('')
  const m = item(t.item)
  const unit = { bags: 'बोरी', rods: 'रॉड', pcs: 'नग', boxes: 'बॉक्स', tonnes: 'टन' }[m.unit] || m.unit
  const ref = '#' + t.id.toUpperCase()
  const note = hi
    ? [
        'SiteRelay · ट्रांसफर पर्ची ' + ref,
        'सामान भेजें — ' + site(t.source).name + ' से ' + site(t.destination).name + ' तक',
        m.name + ' · ' + m.spec,
        'मात्रा — ' + num(t.qty) + ' ' + unit,
        'दूरी — ' + t.km + ' किमी · ट्रक — ' + t.trucks,
        'अनुमानित भाड़ा — ' + money(t.freight),
        'लोड करने से पहले ग्रेड और मात्रा मिलाएँ। सामान मिलने पर इसी पर्ची नंबर से पुष्टि करें।',
      ]
    : [
        'SiteRelay · Transfer slip ' + ref,
        'From ' + site(t.source).name + ' to ' + site(t.destination).name,
        m.name + ' · ' + m.spec,
        num(t.qty) + ' ' + m.unit + ' · ' + t.km + ' km · ' + t.trucks + ' truck(s)',
        'Estimated freight ' + money(t.freight),
        'Check grade and quantity before loading. Confirm receipt using this slip number.',
      ]
  const value = note.join('\n')
  async function copy() {
    try {
      await navigator.clipboard.writeText(value)
      mark('Copied')
    } catch {
      mark('Select the text above to copy it.')
    }
  }
  return (
    <Dialog title="Transfer slip" description="Copy the dispatch instructions for your site team.">
      <div className="tabs">
        {['हिंदी', 'English'].map((l, i) => (
          <button
            key={l}
            className={hi === (i === 0) ? 'selected' : ''}
            onClick={() => {
              set(i === 0)
              mark('')
            }}
          >
            {l}
          </button>
        ))}
      </div>
      <pre lang={hi ? 'hi' : 'en'} className="slip">
        {value}
      </pre>
      <div className="mt-5 flex justify-between items-center gap-2">
        <span role="status">{copied}</span>
        <button className="btn primary" onClick={copy}>
          <ClipboardCopy size={16} /> Copy slip
        </button>
      </div>
    </Dialog>
  )
}
