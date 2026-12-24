/// <reference types="vite/client" />
import { useEffect, useMemo, useRef, useState } from 'react'
import titles from './reference/titles.json'
import * as apiClient from './apiClient'
import { authRequest, authVerify, authLogout, authMe } from './apiClient'
import type { Panel, User } from './connectApp'
import { connectApp, isWorkspacePath } from './connectApp'

const fragments = import.meta.glob<string>('./reference/pages/*.html', {
  eager: true, query: '?raw', import: 'default',
})

const pathname = () => window.location.pathname.replace(/\/+$/, '') || '/'
const pageFile = (path: string) => `./reference/pages/${path === '/' ? 'home' : path.slice(1).replaceAll('/', '__')}.html`

export function resolveFragment(path: string): string | undefined {
  const exact = fragments[pageFile(path)]
  if (path === '/about' && exact) {
    // Reuse the original six steps and preserve the full guide for existing links.
    const guide = fragments[pageFile('/how-it-works')]
    const steps = guide.match(/<section\b[\s\S]*?<\/section>/g)?.find(s => s.includes('Six steps from learning'))
    if (steps) return exact.replace(/<section\b[\s\S]*?<\/section>/g, section =>
      section.includes('Four lanes, one continuous record.') ? steps.replace('The ecosystem', 'How it works') : section)
  }
  if (exact) return exact
  if (/^\/company\/talent\/[^/]+$/.test(path)) return fragments['./reference/pages/company__talent__aarav-mehta.html']
  if (/^\/workspace\/learn\/[^/]+$/.test(path)) return fragments['./reference/pages/workspace__learn__sdr-foundations.html']
  if (/^\/workspace\/practice\/[^/]+$/.test(path)) return fragments['./reference/pages/workspace__practice__cold-call-open.html']
  if (/^\/workspace\/compete\/[^/]+$/.test(path)) return fragments['./reference/pages/workspace__compete__outreach-sprint-12.html']
  return undefined
}

function titleFor(path: string): string {
  if (titles[path as keyof typeof titles]) return titles[path as keyof typeof titles]
  if (/^\/company\/talent\/[^/]+$/.test(path)) return 'Candidate profile — MeritLane'
  if (/^\/workspace\/learn\/[^/]+$/.test(path)) return 'Learning path — MeritLane'
  if (/^\/workspace\/practice\/[^/]+$/.test(path)) return 'Assessment — MeritLane'
  if (/^\/workspace\/compete\/[^/]+$/.test(path)) return 'Challenge — MeritLane'
  return 'Page not found — MeritLane'
}

function scopeLogoGradients(html: string): string {
  let index = 0
  return html.replace(/<svg\b[\s\S]*?<\/svg>/g, (svg) => {
    const id = `ml-logo-${index++}`
    return svg.replace(/id="ml-logo"/g, `id="${id}"`).replace(/url\(#ml-logo\)/g, `url(#${id})`)
  })
}

function verificationDeliveryMessage(result: any): string {
  const delivery = String(result?.delivery || '').toLowerCase()
  if (/local|file|test/.test(delivery)) return 'Verification code created in the local test outbox.'
  return 'Verification email sent. Check your inbox for the one-time code.'
}

function AuthGate({ onSignedIn }: { onSignedIn: (user: User) => void }) {
  const [email, setEmail] = useState('')
  const [token, setToken] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  async function requestToken() {
    if (!email.trim()) { setError('Enter your email address.'); return }
    setBusy(true); setError(''); setMessage('')
    try {
      const result = await authRequest(email.trim())
      setMessage(verificationDeliveryMessage(result))
    } catch (err: any) {
      setError(err?.message || 'Could not request verification.')
    } finally { setBusy(false) }
  }

  async function verify() {
    if (!token.trim()) { setError('Enter the verification token.'); return }
    setBusy(true); setError('')
    try {
      const res = await authVerify(token.trim())
      onSignedIn(res.user)
    } catch (err: any) {
      setError(err?.message || 'Verification failed.')
    } finally { setBusy(false) }
  }

  return (
    <div className="ml-auth-gate">
      <div className="ml-auth-card">
        <div className="ml-auth-top">
          <strong style={{ fontFamily: 'var(--font-display)', color: '#0b1730' }}>MeritLane</strong>
          <a href="/">Back to website</a>
        </div>
        <div>
          <h1>Sign in to MeritLane</h1>
          <p>Enter your email address to receive a one-time verification code, then enter it below to open your workspace.</p>
        </div>
        {error && <div className="replica-error" role="alert">{error}</div>}
        {message && <p className="replica-result" role="status">{message}</p>}
        <label>Email address
          <input name="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <div className="ml-auth-row">
          <button className="ml-live-btn" type="button" disabled={busy} onClick={() => void requestToken()}>Request verification</button>
        </div>
        <label>Verification token
          <input name="token" type="text" autoComplete="one-time-code" value={token} onChange={(e) => setToken(e.target.value)} />
        </label>
        <div className="ml-auth-row">
          <button className="ml-live-btn" type="button" disabled={busy} onClick={() => void verify()}>Verify and sign in</button>
        </div>
      </div>
    </div>
  )
}

export default function App() {
  const [path, setPath] = useState(pathname)
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)
  const [panel, setPanel] = useState<Panel | null>(null)
  const [panelBusy, setPanelBusy] = useState(false)
  const [panelError, setPanelError] = useState('')
  const [panelResult, setPanelResult] = useState('')
  const [notice, setNotice] = useState('')
  const page = useRef<HTMLDivElement>(null)
  const dialog = useRef<HTMLDialogElement>(null)

  const fragment = useMemo(() => resolveFragment(path), [path])
  const markup = useMemo(() => ({ __html: fragment ? scopeLogoGradients(fragment) : '' }), [fragment])
  const gated = isWorkspacePath(path) && !user

  // Load session on startup.
  useEffect(() => {
    let cancelled = false
    authMe()
      .then((res) => { if (!cancelled) setUser(res?.user ?? null) })
      .catch(() => { if (!cancelled) setUser(null) })
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [])

  useEffect(() => {
    const pop = () => { setPath(pathname()); setPanel(null); setNotice('') }
    window.addEventListener('popstate', pop)
    return () => window.removeEventListener('popstate', pop)
  }, [])

  function openPanel(next: Panel, from?: HTMLElement) {
    setPanelError(''); setPanelResult('')
    setPanel({ ...next, from: from ?? next.from })
  }

  function navigateTo(url: string) {
    const target = new URL(url, window.location.href)
    if (target.origin !== window.location.origin) { window.location.href = url; return }
    const nextPath = target.pathname.replace(/\/+$/, '') || '/'
    if (nextPath === path && !target.hash) {
      window.scrollTo(0, 0)
      return
    }
    window.history.pushState(null, '', target.pathname + target.search + target.hash)
    setPanel(null)
    setNotice('')
    setPath(pathname())
    window.scrollTo(0, 0)
    requestAnimationFrame(() => {
      const main = page.current?.querySelector('main') ?? page.current
      main?.setAttribute('tabindex', '-1')
      ;(main as HTMLElement | null)?.focus?.({ preventScroll: true })
    })
  }

  useEffect(() => {
    document.title = titleFor(path)
  }, [path])

  useEffect(() => {
    const root = page.current
    if (!root || loading || gated) return
    const cleanup = connectApp(root, path, user, {
      apiClient,
      navigate: navigateTo,
      open: openPanel,
      announce(text) { setNotice(text) },
      signOut() {
        authLogout()
          .catch(() => undefined)
          .finally(() => {
            setUser(null)
            if (isWorkspacePath(path)) {
              window.history.replaceState(null, '', '/')
              setPath('/')
            }
            setNotice('Signed out.')
          })
      },
      authRequired() {
        setUser(null)
        setNotice('Your session has ended. Sign in again to continue.')
      },
    })
    return cleanup
  }, [path, user, loading, gated])

  useEffect(() => {
    const element = dialog.current
    if (!element) return
    if (panel && !element.open) element.showModal()
    if (!panel && element.open) element.close()
  }, [panel])

  useEffect(() => {
    if (!notice) return
    const timer = window.setTimeout(() => setNotice(''), 5200)
    return () => window.clearTimeout(timer)
  }, [notice])

  async function runPanelAction(action: () => unknown) {
    if (panelBusy) return
    setPanelBusy(true); setPanelError('')
    try {
      const result = await action()
      if (typeof result === 'string') setPanelResult(result)
    } catch (err: any) {
      setPanelError(err?.message || 'Request failed.')
    } finally { setPanelBusy(false) }
  }

  function openAuthDialog(targetPath?: string, from?: HTMLElement) {
    openPanel({
      title: 'Sign in to MeritLane',
      authForm: {
        description: 'Enter your email address to receive a one-time verification code.',
        emailLabel: 'Email address',
        tokenLabel: 'Verification token',
        requestButton: 'Request verification',
        verifyButton: 'Verify and sign in',
      },
      targetPath,
      from,
    }, from)
  }

  return (
    <>
      {loading
        ? <div className="ml-auth-gate"><div className="ml-auth-card"><h1>Loading MeritLane…</h1></div></div>
        : gated
          ? <AuthGate onSignedIn={(next) => { setUser(next); setNotice('Signed in.') }} />
          : fragment
            ? <div key={path} ref={page} dangerouslySetInnerHTML={markup} />
            : <main className="ml-auth-gate"><div className="ml-auth-card"><h1>Page not found</h1><p>The page you requested does not exist.</p><a href="/">Back to MeritLane</a></div></main>}
      <dialog ref={dialog} className="replica-dialog" aria-labelledby="dialog-title" onClose={() => {
        const from = panel?.from
        setPanel(null); setPanelError(''); setPanelResult('')
        if (from?.isConnected) from.focus()
      }}>
        {panel && <div>
          <header className="replica-dialog-head">
            <div><p className="replica-kicker">MERITLANE</p><h2 id="dialog-title">{panel.title}</h2></div>
            <button className="replica-secondary" type="button" aria-label="Close dialog" disabled={panelBusy} onClick={() => setPanel(null)}>×</button>
          </header>
          {(panel.description || panel.authForm) && <p className="replica-description">{panel.description || panel.authForm?.description}</p>}
          {panel.content !== undefined && <pre className="replica-pre">{panel.content}</pre>}
          {panel.lines?.length ? <ul className="replica-lines">{panel.lines.map((line, index) => <li key={`${index}-${line}`}>{line}</li>)}</ul> : null}
          {panelError && <div className="replica-error" role="alert">{panelError}</div>}
          {panelResult && <p className="replica-result" role="status">{panelResult}</p>}
          {panel.authForm && (
            <div className="replica-form">
              {panel.from?.hasAttribute('data-returning') && <label><span>Open after sign-in</span>
                <select className="ml-live-input" name="destination" defaultValue="/workspace">
                  <option value="/workspace">Talent workspace</option>
                  <option value="/company">Company workspace</option>
                </select>
              </label>}
              <label><span>{panel.authForm.emailLabel}</span>
                <input name="email" type="email" required autoComplete="email" />
              </label>
              <button className="replica-primary" type="button" disabled={panelBusy} onClick={() => runPanelAction(async () => {
                const input = dialog.current?.querySelector<HTMLInputElement>('input[name="email"]')
                if (!input?.value.trim()) throw new Error('Enter your email address.')
                const result = await authRequest(input.value.trim())
                return verificationDeliveryMessage(result)
              })}>{panel.authForm.requestButton}</button>
              <label style={{ marginTop: '1rem' }}><span>{panel.authForm.tokenLabel}</span>
                <input name="token" type="text" required autoComplete="one-time-code" />
              </label>
              <button className="replica-primary" type="button" disabled={panelBusy} onClick={() => runPanelAction(async () => {
                const input = dialog.current?.querySelector<HTMLInputElement>('input[name="token"]')
                if (!input?.value.trim()) throw new Error('Enter the verification token.')
                const res = await authVerify(input.value.trim())
                setUser(res.user)
                setNotice('Signed in.')
                const choice = dialog.current?.querySelector<HTMLSelectElement>('select[name="destination"]')
                const destination = choice?.value === '/company' ? '/company' : panel.targetPath
                if (destination) {
                  window.history.pushState(null, '', destination)
                  window.scrollTo(0, 0)
                  setPath(pathname())
                }
                setPanel(null); setPanelError(''); setPanelResult('')
              })}>{panel.authForm.verifyButton}</button>
            </div>
          )}
          {!panel.authForm && panel.fields?.length ? (
            <form className="replica-form" onSubmit={(event) => {
              event.preventDefault()
              if (panelBusy) return
              const form = event.currentTarget
              const data = Object.fromEntries(new FormData(form)) as Record<string, string>
              for (const field of panel.fields ?? []) {
                if (field.type === 'checkbox') {
                  const el = form.querySelector<HTMLInputElement>(`[name="${field.name}"]`)
                  data[field.name] = el?.checked ? 'true' : 'false'
                }
              }
              void runPanelAction(async () => {
                const outcome = await panel.submit?.(data)
                return typeof outcome === 'string' ? outcome : (panel.confirmation ?? 'Saved.')
              })
            }}>
              {panel.fields.map((field) => (
                <label key={field.name}>
                  <span>{field.label}</span>
                  {field.multiline
                    ? <textarea name={field.name} rows={4} required={field.required !== false} defaultValue={field.value} placeholder={field.placeholder} />
                    : field.options
                      ? <select name={field.name} required={field.required !== false} defaultValue={field.value ?? field.options[0]?.value}>
                          {field.options.map((opt) => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
                        </select>
                      : field.type === 'checkbox'
                        ? <input name={field.name} type="checkbox" defaultChecked={field.value === 'true'} />
                        : <input name={field.name} type={field.type ?? 'text'} required={field.required !== false} defaultValue={field.value} placeholder={field.placeholder} min={field.type === 'number' ? undefined : undefined} />}
                  {field.hint && <span className="ml-live-muted" style={{ fontWeight: 400 }}>{field.hint}</span>}
                </label>
              ))}
              <button className="replica-primary" type="submit" disabled={panelBusy}>{panelBusy ? 'Working…' : (panel.action ?? 'Save')}</button>
            </form>
          ) : null}
          {!panel.authForm && !panel.fields?.length && panel.submit && (
            <div className="ml-live-actions" style={{ marginTop: '1rem' }}>
              <button
                className={`ml-live-btn ${panel.action && /delete|revoke|remove/i.test(panel.action) ? 'danger' : ''}`}
                type="button"
                disabled={panelBusy}
                onClick={() => void runPanelAction(async () => {
                  const outcome = await panel.submit!({})
                  return typeof outcome === 'string' ? outcome : (panel.confirmation ?? 'Done.')
                })}
              >{panelBusy ? 'Working…' : (panel.action ?? 'Confirm')}</button>
            </div>
          )}
          {!panel.authForm && panel.actions?.length ? (
            <div className="ml-live-actions" style={{ marginTop: '1rem' }}>
              {panel.actions.map((action) => (
                <button key={action.label} type="button" className={`ml-live-btn ${action.variant ?? ''}`} disabled={panelBusy} onClick={() => void runPanelAction(async () => {
                  const result = await action.onClick()
                  if (action.close) { setPanel(null); setPanelError(''); setPanelResult('') }
                  return result
                })}>
                  {action.label}
                </button>
              ))}
            </div>
          ) : null}
          {!panel.authForm && panel.link && <a className="replica-primary replica-link" href={panel.link.href}>{panel.link.label}</a>}
        </div>}
      </dialog>
      <div role="status" aria-live="polite" className={notice ? 'replica-toast' : 'sr-only'}>{notice}</div>
    </>
  )
}
