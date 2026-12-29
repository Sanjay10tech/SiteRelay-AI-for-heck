import { useEffect, useRef, useState } from 'react'
import {
  ArrowRight,
  Eye,
  EyeOff,
  Mail,
  LockKeyhole,
  Play,
  Pause,
  CircleAlert,
  HardHat,
  Check,
} from 'lucide-react'
import { useReducedMotion } from 'framer-motion'
import { Yard } from './Yard'

const sampleEmail = 'demo@siterelay.test'
const samplePass = 'Explore2026'

function Secret({ name, label, signup }) {
  const [show, toggle] = useState(false)
  return (
    <div className="access-field">
      <label htmlFor={name}>{label}</label>
      <div>
        <LockKeyhole size={18} />
        <input
          id={name}
          required
          type={show ? 'text' : 'password'}
          name={name}
          minLength={8}
          maxLength={128}
          autoComplete={signup ? 'new-password' : 'current-password'}
          placeholder={signup ? 'At least 8 characters' : 'Enter your password'}
        />
        <button
          type="button"
          aria-label={(show ? 'Hide ' : 'Show ') + label.toLowerCase()}
          onClick={() => toggle(!show)}
        >
          {show ? <EyeOff size={18} /> : <Eye size={18} />}
        </button>
      </div>
    </div>
  )
}

export function Access({ provider, enter, authenticate, logo = '/mark.svg', notice = '' }) {
  const offline = provider === 'offline'
  const reduced = useReducedMotion()
  const [paused, pause] = useState(!!reduced)
  const [signup, setSignup] = useState(false)
  const [err, fail] = useState('')
  const [message, inform] = useState(notice)
  const [busy, wait] = useState(false)
  const form = useRef()
  const [email, write] = useState(offline ? sampleEmail : '')
  useEffect(() => {
    if (reduced) pause(true)
  }, [reduced])
  useEffect(() => {
    if (offline && !signup && email === sampleEmail && form.current)
      form.current.elements.password.value = samplePass
  }, [offline, signup])
  function switchMode() {
    setSignup(!signup)
    fail('')
    inform('')
    if (offline) write(signup ? sampleEmail : '')
  }
  async function submit(e) {
    e.preventDefault()
    if (busy) return
    const values = new FormData(e.currentTarget)
    const password = values.get('password')
    fail('')
    inform('')
    if (signup && password !== values.get('confirm')) {
      fail('The passwords do not match.')
      return
    }
    wait(true)
    try {
      const response = await authenticate({ email: email.trim().toLowerCase(), password }, signup)
      if (response?.confirm) {
        setSignup(false)
        inform('Check your email to confirm your account, then sign in.')
      }
    } catch (e) {
      fail(e.message || 'Could not sign in. Please try again.')
    } finally {
      wait(false)
    }
  }
  return (
    <main className={'gate ' + (paused ? 'gate-paused' : '')}>
      <section className="gate-scene">
        <div className="gate-brand">
          <img width={39} height={39} src={logo} alt="" />
          SiteRelay <span>AI</span>
        </div>
        <div className="gate-copy">
          <h2>
            One view of
            <br />
            every site.
          </h2>
          <p>Manage stock, plan deliveries and track material costs across your construction sites.</p>
        </div>
        <Yard />
        {!reduced && (
          <button
            className="motion-switch"
            aria-label={paused ? 'Play animation' : 'Pause animation'}
            title={paused ? 'Play animation' : 'Pause animation'}
            onClick={() => pause(!paused)}
          >
            {paused ? <Play size={15} /> : <Pause size={15} />}
          </button>
        )}
      </section>
      <section className="gate-right">
        <div className="gate-inner">
          <div className="gate-icon">
            <HardHat size={27} strokeWidth={1.75} />
          </div>
          <h1>{signup ? 'Create account' : 'Welcome back'}</h1>
          <p className="gate-sub">
            {signup
              ? offline
                ? 'Try sign-up with fictional details for this tab.'
                : 'Set up your own material workspace.'
              : offline
                ? 'Use the sample login to explore SiteRelay.'
                : 'Sign in to your SiteRelay workspace.'}
          </p>
          <form key={signup ? 'register' : 'login'} ref={form} onSubmit={submit}>
            <div className="access-field">
              <label htmlFor="access-email">Email address</label>
              <div>
                <Mail size={18} />
                <input
                  required
                  type="email"
                  id="access-email"
                  autoComplete={offline ? 'off' : 'username'}
                  value={email}
                  maxLength={254}
                  onChange={(e) => write(e.target.value)}
                  placeholder="you@company.com"
                />
              </div>
            </div>
            <Secret name="password" label="Password" signup={signup} />
            {signup && <Secret name="confirm" label="Confirm password" signup />}
            {(err || message) && (
              <p className={'gate-feedback ' + (err ? 'invalid' : '')} role={err ? 'alert' : 'status'}>
                {err ? <CircleAlert size={16} /> : <Check size={16} />}
                {err || message}
              </p>
            )}
            <button className="gate-submit" disabled={busy || provider === 'unavailable'}>
              {busy ? 'Please wait…' : signup ? 'Create account' : 'Sign in'}
              <ArrowRight size={18} />
            </button>
          </form>
          <div className="gate-change">
            {signup ? 'Already have an account?' : 'New to SiteRelay?'}{' '}
            <button disabled={busy} onClick={switchMode}>
              {signup ? 'Sign in' : 'Create account'}
            </button>
          </div>
          <div className="gate-or">
            <span>or</span>
          </div>
          <button className="gate-demo" disabled={busy} onClick={enter}>
            <Play size={15} fill="currentColor" />
            Explore demo
          </button>
          <small className="gate-detail">
            {offline
              ? 'Offline preview · Use test details only. Changes reset on reload.'
              : provider === 'local'
                ? 'Accounts are saved on this server. Demo data stays separate.'
                : provider === 'unavailable'
                  ? 'Finish the Supabase configuration to enable sign-in.'
                  : 'Explore four sample sites without creating an account.'}
          </small>
        </div>
      </section>
    </main>
  )
}

// Test-only in-memory sign-up for the downloadable example. Cleared on reload.
export function OfflineAccess({ enter, accounts }) {
  async function auth({ email, password }, signup) {
    if (!signup && email === sampleEmail && password === samplePass) {
      enter()
      return
    }
    if (!crypto.subtle) throw Error('Use Explore demo in this browser.')
    const key = await crypto.subtle.importKey(
      'raw',
      new TextEncoder().encode(password),
      'PBKDF2',
      false,
      ['deriveBits'],
    )
    const digest = async (salt) =>
      Array.from(
        new Uint8Array(
          await crypto.subtle.deriveBits(
            { name: 'PBKDF2', salt, hash: 'SHA-256', iterations: 600000 },
            key,
            256,
          ),
        ),
      ).join('.')
    if (signup) {
      if (email === sampleEmail || accounts.has(email))
        throw Error('That sample email is already in use.')
      const salt = crypto.getRandomValues(new Uint8Array(24))
      accounts.set(email, { salt, proof: await digest(salt) })
    } else {
      const row = accounts.get(email)
      if (!row || row.proof !== (await digest(row.salt)))
        throw Error('Use the prefilled sample login or choose Explore demo.')
    }
    enter()
  }
  return <Access provider="offline" enter={enter} authenticate={auth} logo="__LOGO__" />
}
