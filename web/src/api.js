function demoId() {
  let id = localStorage.getItem('siterelay.demo')
  if (!id) {
    const bytes = crypto.getRandomValues(new Uint8Array(16))
    id = Array.from(bytes, (b) => b.toString(16).padStart(2, '0'))
      .join('')
      .replace(/^(.{8})(.{4})(.{4})(.{4})(.+)$/, '$1-$2-$3-$4-$5')
    localStorage.setItem('siterelay.demo', id)
  }
  return id
}

let auth = null
let localUser = null
let accountId = null
const changes = typeof BroadcastChannel === 'function' ? new BroadcastChannel('siterelay.session') : null
if (changes)
  changes.onmessage = () => {
    if (accountId) leaveDemo()
  }
const guest = 'siterelay.exploring'
export function leaveDemo() {
  sessionStorage.removeItem(guest)
  history.replaceState(null, '', location.pathname)
  location.reload()
}
export function explore() {
  sessionStorage.setItem(guest, '1')
  location.reload()
}
export async function request(path, payload, options = {}) {
  const form = payload instanceof FormData
  const headers = {}
  if (path.startsWith('account/')) headers['x-siterelay'] = 'workspace'
  if (localUser) headers['x-siterelay-user'] = localUser.id
  if (auth) {
    const { data, error } = await auth.getSession()
    if (error) throw error
    if ((data.session?.user.id ?? null) !== accountId) {
      leaveDemo()
      throw Error('Your account changed. Please sign in again.')
    }
    if (data.session) headers.authorization = 'Bearer ' + data.session.access_token
  }
  if (!headers.authorization && !localUser && path !== 'config' && !path.startsWith('account/')) {
    if (accountId) throw Error('Your session ended. Reload to sign in again.')
    headers['x-demo-id'] = demoId()
  }
  if (!form && payload) headers['content-type'] = 'application/json'
  const res = await fetch('/api/' + path, {
    method: payload ? 'POST' : 'GET',
    headers,
    body: payload ? (form ? payload : JSON.stringify(payload)) : undefined,
    ...options,
  })
  const result = await res.json().catch(() => null)
  if (res.status === 401 && localUser) leaveDemo()
  if (!res.ok || !result)
    throw new Error(result?.detail || 'Unable to reach the SiteRelay API. Please retry.')
  return result
}

export async function boot() {
  const config = await request('config')
  if (config.supabase) {
    const { createClient } = await import('@supabase/supabase-js')
    auth = createClient(config.supabase.url, config.supabase.key).auth
  }
  const session = auth ? (await auth.getSession()).data.session : null
  if (config.local_auth) localUser = (await request('account/session')).user
  const user = session?.user || localUser
  accountId = user?.id ?? null
  if (user) sessionStorage.removeItem(guest)
  const receipt = new URLSearchParams(location.search).get('session_id')
  let notice = ''
  if (receipt) {
    try {
      await request('verify', { session: receipt })
      notice = 'Stripe test payment verified'
    } catch (e) {
      notice = e.message
    }
    history.replaceState(null, '', location.pathname + '#transfers')
  }
  const entered = user || sessionStorage.getItem(guest) || receipt
  async function authenticate({ email, password }, signup) {
    if (auth) {
      const { data, error } = await (signup
        ? auth.signUp({ email, password })
        : auth.signInWithPassword({ email, password }))
      if (error) throw error
      if (!data.session) return { confirm: true }
    } else if (config.local_auth) {
      await request('account/' + (signup ? 'register' : 'login'), { email, password })
    } else throw Error('Sign-in has not been configured.')
    changes?.postMessage('account-changed')
    leaveDemo()
  }
  async function signOut() {
    if (user && auth) {
      const { error } = await auth.signOut()
      if (error) throw error
    } else if (localUser) await request('account/logout', {})
    localUser = null
    if (user) changes?.postMessage('signed-out')
    leaveDemo()
  }
  return {
    config,
    auth,
    user,
    signOut,
    authenticate,
    state: entered ? await request('state') : null,
    notice,
  }
}
