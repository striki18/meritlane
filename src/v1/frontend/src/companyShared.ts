import type { Api, ConnectAppBridge, User } from './types'
import { isAuthError } from './apiClient'
import {
  activeCompany, applyShellIdentity, handleRouteError, liveMain, orgOnboardingHtml, readOrgForm, roleLabel,
  setActiveOrg,
} from './live'

export type CompanyContext = { orgs: any[]; org: any }

/** Loads the signed-in user's organisation and applies it to the company shell. Null means onboarding is required. */
export async function loadCompanyContext(root: HTMLElement, user: User, api: Api): Promise<CompanyContext | null> {
  const { orgs, org } = await activeCompany(api)
  if (!org) return null
  applyShellIdentity(root, {
    email: user.email,
    orgName: org.display_name,
    orgVerification: org.verification_state,
    roleLabel: roleLabel(org.role_id),
  })
  return { orgs, org }
}

export function companyErrorHandler(
  root: HTMLElement,
  bridge: ConnectAppBridge,
  signal: AbortSignal,
): (err: unknown) => void {
  return (err: unknown) => {
    if (signal.aborted) return
    if (isAuthError(err)) { bridge.authRequired(); return }
    handleRouteError(root, err, bridge, () => signal.aborted)
  }
}

/** Renders the organisation creation form and wires its submit handler. */
export function renderOrgOnboarding(root: HTMLElement, bridge: ConnectAppBridge, signal: AbortSignal, onCreated: () => Promise<void>): void {
  const { apiClient: api, announce } = bridge
  const main = (root.querySelector('main') ?? root) as HTMLElement
  liveMain(root, orgOnboardingHtml())
  main.addEventListener('submit', (event) => {
    const form = event.target as HTMLElement
    if (!form.matches?.('[data-form="create-org"]')) return
    event.preventDefault()
    const values = readOrgForm(form as HTMLFormElement)
    void (async () => {
      try {
        if (!values.legal_name || !values.display_name || !values.country || !values.business_details) {
          throw new Error('Complete every organisation field.')
        }
        if (!/^[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(values.domain.toLowerCase())) {
          throw new Error('Enter a valid lowercase domain such as example.com.')
        }
        const res = await api.createOrganization({ ...values, domain: values.domain.toLowerCase() })
        if (signal.aborted) return
        setActiveOrg(res.id)
        announce('Organisation created. You are its owner.')
        await onCreated()
      } catch (err) {
        if (signal.aborted) return
        if (isAuthError(err)) { bridge.authRequired(); return }
        announce(err && typeof err === 'object' && 'message' in err ? String((err as any).message) : 'Could not create organisation.')
      }
    })()
  }, { signal })
}

/** Renders a compact organisation switcher for users with multiple memberships. */
export function orgSwitcherHtml(orgs: any[], activeId: string): string {
  if (!Array.isArray(orgs) || orgs.length < 2) return ''
  return `<label class="ml-live-field">Active organisation
    <select class="ml-live-input" data-org-switch>
      ${orgs.map((o) => `<option value="${String(o.id).replace(/[^a-z0-9]/g, '')}" ${o.id === activeId ? 'selected' : ''}>${escapeAttr(o.display_name || o.id)}</option>`).join('')}
    </select>
  </label>`
}

function escapeAttr(s: unknown): string {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!))
}

export function orgSwitcherListener(main: HTMLElement, signal: AbortSignal, onChanged: () => Promise<void>): void {
  main.addEventListener('change', (event) => {
    const select = event.target as HTMLSelectElement
    if (!select.matches?.('[data-org-switch]')) return
    setActiveOrg(select.value)
    void onChanged()
  }, { signal })
}
