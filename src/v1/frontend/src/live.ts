import type { Api, Panel, User } from './types'
import { isAuthError } from './apiClient'

export const esc = (s: unknown): string =>
  String(s ?? '').replace(/[&<>"']/g, (x) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[x]!))

export const text = (e?: Element | null) => e?.textContent?.replace(/\s+/g, ' ').trim() ?? ''

export const query = <E extends HTMLElement = HTMLElement>(node: ParentNode, selector: string): E[] =>
  [...node.querySelectorAll<E>(selector)]

export function parseJson<T>(value: unknown, fallback: T): T {
  if (value && typeof value === 'object') return value as T
  if (typeof value !== 'string' || !value.trim()) return fallback
  try { return JSON.parse(value) as T } catch { return fallback }
}

export function fmtDate(value: unknown): string {
  if (value === null || value === undefined || value === '') return '—'
  const d = new Date(typeof value === 'number' && value < 1e12 ? value * 1000 : (value as string | number))
  return Number.isNaN(d.getTime()) ? String(value) : d.toLocaleString()
}

export function initials(name: string): string {
  const parts = String(name || '').trim().split(/[\s._-]+/).filter(Boolean)
  if (!parts.length) return 'ML'
  return (parts[0][0] + (parts[1]?.[0] ?? '')).toUpperCase().slice(0, 2)
}

export function slugify(value: string): string {
  return String(value || '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
}

export function newIdempotencyKey(): string {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  } catch { /* fall through */ }
  return 'attempt-' + Date.now() + '-' + Math.random().toString(16).slice(2, 12)
}

export function liveMain(root: HTMLElement, html: string): HTMLElement {
  const main = (root.querySelector('main') ?? root) as HTMLElement
  main.innerHTML = `<div class="ml-wide ml-live-wrap"><div class="ml-live">${html}</div></div>`
  return main
}

export function liveHead(eyebrow: string, title: string, sub?: string, extra = ''): string {
  return `<div class="ml-live-head"><div><p class="ml-eyebrow">${esc(eyebrow)}</p><h1 class="ml-live-title" style="margin-top:.5rem">${esc(title)}</h1>${sub ? `<p class="ml-live-sub">${esc(sub)}</p>` : ''}</div>${extra}</div>`
}

export function liveErrorBox(err: unknown): string {
  const message = err && typeof err === 'object' && 'message' in err ? String((err as any).message) : String(err || 'Request failed.')
  return `<div class="ml-live-error" role="alert">${esc(message)}</div>`
}

export function authErrorOf(items: PromiseSettledResult<unknown>[]): unknown {
  for (const item of items) {
    if (item.status === 'rejected' && isAuthError(item.reason)) return item.reason
  }
  return null
}

/** Makes the recovered public site's primary navigation usable below desktop. */
export function wireResponsiveMenu(root: HTMLElement, signal: AbortSignal): void {
  const button = root.querySelector<HTMLButtonElement>('button[aria-label="Open menu"]')
  const menu = button?.parentElement?.parentElement?.querySelector<HTMLElement>('nav[aria-label="Primary"]')?.parentElement
  if (!button || !menu) return
  const close = () => {
    button.setAttribute('aria-expanded', 'false')
    button.setAttribute('aria-label', 'Open menu')
    menu.classList.remove('ml-responsive-menu-open')
    menu.classList.add('hidden')
  }
  const toggle = () => {
    const open = button.getAttribute('aria-expanded') !== 'true'
    button.setAttribute('aria-expanded', String(open))
    button.setAttribute('aria-label', open ? 'Close menu' : 'Open menu')
    menu.classList.toggle('ml-responsive-menu-open', open)
    menu.classList.toggle('hidden', !open)
  }
  button.addEventListener('click', toggle, { signal })
  menu.addEventListener('click', (event) => {
    if ((event.target as Element | null)?.closest('a')) close()
  }, { signal })
  root.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && button.getAttribute('aria-expanded') === 'true') {
      close()
      button.focus()
    }
  }, { signal })
  close()
}

export function settledValue<T>(items: PromiseSettledResult<unknown>[], index: number): T | null {
  const item = items[index]
  return item && item.status === 'fulfilled' ? (item.value as T) : null
}

/** Removes demo badges, demo footers and known sample identities from a page shell. */
export function cleanShell(root: HTMLElement): void {
  // Remove "Sample data" badges.
  for (const el of query(root, 'span')) {
    if (text(el) === 'Sample data') el.remove()
  }
  // Replace demo disclaimers in text nodes.
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  const nodes: Node[] = []
  while (walker.nextNode()) nodes.push(walker.currentNode)
  for (const node of nodes) {
    const raw = node.nodeValue ?? ''
    let v = raw
      .replace(/Interface demonstration\. Content shown inside the workspaces is sample data, not real user or company information\./g,
        'MeritLane connects proven ability with opportunity.')
      .replace(/MeritLane talent workspace · interface demonstration/g, 'MeritLane talent workspace')
      .replace(/All activity, scores and profiles shown here are sample data\./g, 'Live data from your MeritLane account.')
      .replace(/This replica uses sample data and does not connect to the original account service\. Choose a workspace above to explore the demo\./g,
        'Sign in with your email to open the Talent or Company workspace using your real MeritLane account.')
      .replace(/Enter the demo/g, 'Get started')
      .replace(/Demo entry/g, 'Email sign-in')
      .replace(/Sample workspace data/g, 'Illustrative product preview — your workspace shows live data.')
    if (v !== raw) node.nodeValue = v
  }
}

export type ShellIdentity = {
  pseudonym?: string
  headline?: string
  email?: string
  orgName?: string
  orgVerification?: string
  roleLabel?: string
}

/** Applies live account/organisation values to the recovered header/sidebar shell. */
export function applyShellIdentity(root: HTMLElement, identity: ShellIdentity): void {
  const pseudo = /^Candidate [a-f0-9]{8,}$/i.test(identity.pseudonym || '') ? 'My account' : identity.pseudonym || identity.email || 'Your account'
  const email = identity.email || ''
  const orgName = identity.orgName || 'Your organisation'
  const role = identity.roleLabel || 'Member'
  const mapped = new Map<string, string>([
    ['AM', initials(pseudo)],
    ['Aarav', pseudo],
    ['Aarav Mehta', pseudo],
    ['NW', initials(orgName)],
    ['Northwind Labs', orgName],
    ['Northwind', orgName],
    ['Growing SMB', identity.orgVerification ? String(identity.orgVerification).replace(/_/g, ' ') : 'Organisation'],
    ['PR', initials(email || pseudo)],
    ['Priya Raman', email || pseudo],
    ['Talent partner', role],
    ['Bengaluru, India', 'Location private'],
    // Cleaned source-shell placeholders
    ['ML', initials(orgName && identity.orgName ? orgName : pseudo)],
    ['Account', pseudo],
    ['Your organisation', orgName],
    ['Organisation', identity.orgVerification ? String(identity.orgVerification).replace(/_/g, ' ') : 'Organisation'],
    ['Member', role],
  ])
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  const nodes: Node[] = []
  while (walker.nextNode()) nodes.push(walker.currentNode)
  for (const node of nodes) {
    const trimmed = (node.nodeValue ?? '').trim()
    if (!trimmed) continue
    const replacement = mapped.get(trimmed)
    if (replacement !== undefined && replacement !== trimmed) {
      node.nodeValue = (node.nodeValue ?? '').replace(trimmed, replacement)
    }
  }
}

export function markActiveNav(root: HTMLElement, path: string, zone: 'workspace' | 'company' | 'public'): void {
  const links = query<HTMLAnchorElement>(root, 'header nav a[href], aside nav a[href]')
  const activeTokens = ['bg-ml-royal/[0.08]', 'bg-ml-royal/[0.07]', 'text-ml-sky', 'border-ml-royal/20', 'active', 'replica-active']
  for (const a of links) {
    for (const t of activeTokens) a.classList.remove(t)
    a.removeAttribute('aria-current')
    const href = a.getAttribute('href') || ''
    if (!href) continue
    if (zone === 'workspace' && !href.startsWith('/workspace')) continue
    if (zone === 'company' && !href.startsWith('/company')) continue
    const active = path === href || (href !== '/workspace' && href !== '/company' && path.startsWith(href + '/'))
    if (active) {
      a.classList.add('replica-active')
      a.setAttribute('aria-current', 'page')
    }
  }
}

/** Wires account buttons in the workspace header and company sidebar. */
export function wireShellAccount(root: HTMLElement, bridge: { open: (panel: Panel, from?: HTMLElement) => void; navigate: (url: string) => void; signOut: () => void }, identity: ShellIdentity): void {
  const accountButtons = query<HTMLButtonElement>(root, 'header button[aria-expanded]')
    .filter((b) => !/menu/i.test(b.getAttribute('aria-label') || '') && b.querySelector('span'))
  for (const btn of accountButtons) {
    btn.setAttribute('aria-expanded', 'false')
    btn.onclick = (e) => {
      e.preventDefault()
      bridge.open({
        title: identity.pseudonym || identity.orgName || 'Account',
        description: identity.email ? `Signed in as ${identity.email}` : 'Account options',
        lines: [
          identity.pseudonym ? `Talent profile: ${identity.pseudonym}` : '',
          identity.orgName ? `Organisation: ${identity.orgName}${identity.roleLabel ? ` (${identity.roleLabel})` : ''}` : '',
        ].filter(Boolean),
        actions: [
          { label: 'Account settings', onClick: () => { bridge.navigate('/workspace/settings'); return 'Opened account settings.' } },
          { label: 'Sign out', variant: 'danger', onClick: () => { bridge.signOut(); return 'Signed out.' } },
        ],
      }, btn)
    }
  }
}

export function bindLinkInterception(root: HTMLElement, signal: AbortSignal, user: User | null, bridge: { navigate: (url: string) => void; open: (panel: Panel, from?: HTMLElement) => void }): void {
  root.addEventListener('click', (event) => {
    const target = event.target as HTMLElement | null
    const link = target?.closest?.('a[href]') as HTMLAnchorElement | null
    if (!link || !root.contains(link)) return
    if (link.target && link.target !== '_self') return
    if (link.hasAttribute('download')) return
    const href = link.getAttribute('href') || ''
    if (!href || href.startsWith('#') || /^(?:mailto|tel):/i.test(href)) return
    let url: URL
    try { url = new URL(href, window.location.href) } catch { return }
    if (url.origin !== window.location.origin) return
    const isWorkspace = url.pathname === '/workspace' || url.pathname.startsWith('/workspace/') || url.pathname === '/company' || url.pathname.startsWith('/company/')
    if (isWorkspace && !user) {
      event.preventDefault()
      bridge.open({
        title: link.dataset.start || 'Sign in to MeritLane',
        authForm: {
          description: link.dataset.start
            ? 'Verify your email to create your account or continue with an existing one.'
            : 'Use the email you signed up with. We’ll send a one-time code.',
          emailLabel: 'Email address',
          tokenLabel: 'Verification token',
          requestButton: 'Request verification',
          verifyButton: 'Verify and sign in',
        },
        targetPath: url.pathname + url.search,
        from: link,
      }, link)
      return
    }
    event.preventDefault()
    bridge.navigate(url.pathname + url.search + url.hash)
  }, { signal })
}

/** Standard route error handler: auth failures return to the sign-in gate, others show an error card. */
export function handleRouteError(root: HTMLElement, error: unknown, bridge: { announce: (t: string) => void; authRequired: () => void }, disposed: () => boolean): void {
  if (disposed()) return
  if (isAuthError(error)) { bridge.authRequired(); return }
  const message = error && typeof error === 'object' && 'message' in error ? String((error as any).message) : 'Request failed.'
  liveMain(root, `${liveHead('MeritLane', 'Could not load this page')}${liveErrorBox(error)}`)
  bridge.announce(message)
}

export function signOutButtonHtml(): string {
  return `<button type="button" class="ml-live-btn alt" data-action="signout">Sign out</button>`
}

export function orgOnboardingHtml(): string {
  return `${liveHead('Company workspace', 'Create your organisation', 'You need an organisation to use the company workspace. Creating one makes you its owner.')}
  <div class="ml-live-card">
    <form class="ml-live-form" data-form="create-org">
      <div class="row">
        <label class="ml-live-field">Legal name<input class="ml-live-input" name="legal_name" data-org-field="legal_name" required maxlength="180" /></label>
        <label class="ml-live-field">Display name<input class="ml-live-input" name="display_name" data-org-field="display_name" required maxlength="180" /></label>
      </div>
      <div class="row">
        <label class="ml-live-field">Domain<span class="ml-live-hint">Lowercase domain such as example.com</span><input class="ml-live-input" name="domain" data-org-field="domain" required maxlength="253" placeholder="example.com" /></label>
        <label class="ml-live-field">Country<input class="ml-live-input" name="country" data-org-field="country" required maxlength="100" /></label>
      </div>
      <label class="ml-live-field">Business details<textarea class="ml-live-input" name="business_details" data-org-field="business_details" required maxlength="3000"></textarea></label>
      <div class="ml-live-actions"><button type="submit" class="ml-live-btn">Create organisation</button></div>
    </form>
  </div>`
}

export function readOrgForm(form: HTMLFormElement): { legal_name: string; display_name: string; domain: string; country: string; business_details: string } {
  const get = (name: string) => (form.querySelector(`[data-org-field="${name}"]`) as HTMLInputElement | HTMLTextAreaElement | null)?.value?.trim() ?? ''
  return {
    legal_name: get('legal_name'),
    display_name: get('display_name'),
    domain: get('domain'),
    country: get('country'),
    business_details: get('business_details'),
  }
}

export async function activeCompany(api: Api): Promise<{ orgs: any[]; org: any | null }> {
  const orgs = await api.getOrganizations()
  const list = Array.isArray(orgs) ? orgs : []
  let stored = ''
  try { stored = localStorage.getItem('ml_company_org') || '' } catch { /* ignore */ }
  const org = list.find((o) => o.id === stored) || list[0] || null
  return { orgs: list, org }
}

export function setActiveOrg(orgId: string): void {
  try { localStorage.setItem('ml_company_org', orgId) } catch { /* ignore */ }
}

export function roleLabel(roleId: string): string {
  return String(roleId || 'member').replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
}
