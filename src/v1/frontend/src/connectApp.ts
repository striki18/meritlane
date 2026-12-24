/**
 * MeritLane route connectors.
 *
 * Wires each recovered page shell to live MeritLane API data. Public pages are
 * presentation-only; workspace and company routes render their main content
 * from the existing /v1/api backend while keeping the recovered header,
 * sidebar and visual design.
 */
import type { ConnectAppBridge, Panel, PanelAction, PanelField, User } from './types'
import {
  applyShellIdentity, bindLinkInterception, cleanShell, markActiveNav, wireResponsiveMenu, wireShellAccount,
} from './live'
import { refreshWorkspaceShell, runWorkspaceAccountRoute } from './workspaceRoutes'
import { runLearningRoute } from './learningRoutes'
import { runCompanyRoute } from './companyRoutes'
import { runHiringRoute } from './hiringRoutes'

export type { Panel, PanelAction, PanelField, User, ConnectAppBridge } from './types'

export function isWorkspacePath(path: string): boolean {
  return path === '/workspace' || path.startsWith('/workspace/') || path === '/company' || path.startsWith('/company/')
}

export function connectApp(root: HTMLElement, path: string, user: User | null, bridge: ConnectAppBridge): () => void {
  const controller = new AbortController()
  const { signal } = controller
  const zone: 'workspace' | 'company' | 'public' =
    path === '/workspace' || path.startsWith('/workspace/') ? 'workspace'
      : path === '/company' || path.startsWith('/company/') ? 'company' : 'public'

  // Strip demo badges/disclaimers and fake shell identities everywhere.
  cleanShell(root)
  if (zone === 'public') {
    root.querySelectorAll('nav[aria-label="Primary"] a[href="/how-it-works"]').forEach(a => a.remove())
    for (const link of root.querySelectorAll<HTMLAnchorElement>('header a[href="/get-started"]')) {
      if (link.textContent?.trim() !== 'Sign in') continue
      link.href = '/workspace'
      if (user) link.textContent = 'My workspace'
      else {
        link.dataset.returning = 'true'
        link.setAttribute('aria-haspopup', 'dialog')
      }
    }
    const actions = root.querySelector('header a[href="/get-started"]')?.parentElement
    const menu = root.querySelector('nav[aria-label="Primary"]')?.parentElement
    if (actions && menu && !menu.querySelector('[data-mobile-auth]')) {
      const mobile = actions.cloneNode(true) as HTMLElement
      mobile.dataset.mobileAuth = 'true'
      mobile.className = 'flex items-center gap-2 sm:hidden'
      menu.append(mobile)
    }
    if (path === '/get-started') {
      const main = root.querySelector('main')!
      const heading = main.querySelector('h1')!
      heading.textContent = 'What would you like to do first?'
      for (const p of main.querySelectorAll('p')) {
        const text = p.textContent?.trim() ?? ''
        if (text.startsWith('Choose the Talent workspace')) p.textContent = 'Start building work you can share with recruiters, or set up a hiring workspace for your team.'
        if (text === 'Sign in and account creation') p.textContent = user ? 'Your account' : 'One account for both workspaces'
        if (text.startsWith('Sign-in creates')) p.textContent = user ? 'Company tools depend on your organisation permissions.' : 'Verify your email to save your progress. Company tools require the appropriate organisation permissions.'
      }
      for (const link of main.querySelectorAll<HTMLAnchorElement>('a[href="/workspace"],a[href="/company"]')) {
        const talent = link.pathname === '/workspace'
        if (talent) link.href = '/workspace/learn'
        link.dataset.start = talent ? 'Start learning' : 'Open company workspace'
        link.textContent = link.dataset.start
      }
    }
  }
  markActiveNav(root, path, zone)
  bindLinkInterception(root, signal, user, bridge)
  wireResponsiveMenu(root, signal)

  if (zone === 'public') return () => controller.abort()

  if (!user) {
    // App renders the AuthGate before this function is called on gated paths.
    return () => controller.abort()
  }

  if (zone === 'workspace') {
    void (async () => {
      try {
        const profile = await refreshWorkspaceShell(root, user, bridge.apiClient)
        if (signal.aborted) return
        applyShellIdentity(root, {
          pseudonym: profile?.pseudonym || user.email,
          headline: profile?.headline,
          email: user.email,
        })
        wireShellAccount(root, bridge, {
          pseudonym: profile?.pseudonym || user.email,
          headline: profile?.headline,
          email: user.email,
          roleLabel: 'Talent',
        })
        if (await runWorkspaceAccountRoute(root, path, user, bridge, signal)) return
        if (signal.aborted) return
        await runLearningRoute(root, path, user, bridge, signal)
      } catch (err) {
        if (signal.aborted) return
        bridge.announce(err && typeof err === 'object' && 'message' in err ? String((err as any).message) : 'Could not load this page.')
      }
    })()
    return () => controller.abort()
  }

  // Company routes load the active organisation themselves and update the shell.
  void (async () => {
    try {
      wireShellAccount(root, bridge, { email: user.email })
      if (await runCompanyRoute(root, path, user, bridge, signal)) return
      if (signal.aborted) return
      await runHiringRoute(root, path, user, bridge, signal)
    } catch (err) {
      if (signal.aborted) return
      bridge.announce(err && typeof err === 'object' && 'message' in err ? String((err as any).message) : 'Could not load this page.')
    }
  })()
  return () => controller.abort()
}
