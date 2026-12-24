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
