import type { Api, ConnectAppBridge, User } from './types'
import { isAuthError } from './apiClient'
import { esc, fmtDate, handleRouteError, liveHead, liveMain, signOutButtonHtml } from './live'
import { loadCompanyContext, orgSwitcherHtml, orgSwitcherListener, renderOrgOnboarding } from './companyShared'

const SDR_COMPETENCIES = [
  'market understanding', 'ICP interpretation', 'account research', 'lead research', 'data quality',
  'prioritization', 'trigger identification', 'personalization', 'cold email', 'cold calling',
  'discovery', 'qualification', 'objection handling', 'follow-up', 'CRM discipline',
  'pipeline math', 'judgement and ethics', 'handoff',
]

function errMsg(err: unknown, fallback: string): string {
  return err && typeof err === 'object' && 'message' in err ? String((err as any).message) : fallback
}

function handleErr(root: HTMLElement, bridge: ConnectAppBridge, signal: AbortSignal, err: unknown, fallback: string): void {
  if (signal.aborted) return
  if (isAuthError(err)) { bridge.authRequired(); return }
  bridge.announce(errMsg(err, fallback))
  handleRouteError(root, err, bridge, () => signal.aborted)
}

/* ━━━ Company dashboard ━━━ */

async function companyDashboard(root: HTMLElement, user: User, bridge: ConnectAppBridge, signal: AbortSignal): Promise<void> {
  const { apiClient: api, announce } = bridge
  const main = (root.querySelector('main') ?? root) as HTMLElement
  let org: any = null
  let orgs: any[] = []

  main.addEventListener('click', (event) => {
    const btn = (event.target as HTMLElement).closest?.('[data-action]') as HTMLElement | null
    if (!btn) return
    if (btn.getAttribute('data-action') === 'signout') bridge.signOut()
  }, { signal })

  async function load(): Promise<void> {
    const ctx = await loadCompanyContext(root, user, api)
    if (signal.aborted) return
    if (!ctx) { renderOrgOnboarding(root, bridge, signal, load); return }
    org = ctx.org
    orgs = ctx.orgs
    const home = await api.getOrganization(org.id)
    if (signal.aborted) return
    const profile = home?.profile || {}
    const assessments = Array.isArray(home?.assessments) ? home.assessments : []
    const cards: Array<[string, string, string, string]> = [
      ['Discover', 'Find discoverable candidates by track, tool and headline.', '/company/talent', 'Open Discover'],
      ['Pipeline', 'Requisitions, applications and introduction requests.', '/company/pipeline', 'Open Pipeline'],
      ['Shortlists', 'Private shortlist notes saved by your team.', '/company/shortlists', 'Open Shortlists'],
      ['Assessments', 'Create, test and invite candidates to company assessments.', '/company/assessments', 'Open Assessments'],
      ['Challenges', 'Publish local test competitions and review entries.', '/company/challenges', 'Open Challenges'],
      ['Company settings', 'Profile, team access, verification and memberships.', '/company/settings', 'Open settings'],
    ]
    liveMain(root, `
      ${liveHead('Company workspace', profile.display_name || org.display_name || 'Your organisation', 'Hire on demonstrated ability: inspect shared evidence, request introductions and run structured assessment.', `<div class="ml-live-actions">${signOutButtonHtml()}</div>`)}
      ${orgSwitcherHtml(orgs, org.id)}
      <div class="ml-live-grid">
        <div class="ml-live-card">
          <p class="ml-live-section-title">Organisation profile</p>
          <div class="ml-live-kv"><span>Display name</span><span>${esc(profile.display_name || '—')}</span></div>
          <div class="ml-live-kv"><span>Legal name</span><span>${esc(profile.legal_name || '—')}</span></div>
          <div class="ml-live-kv"><span>Domain</span><span>${esc(profile.domain || '—')}</span></div>
          <div class="ml-live-kv"><span>Country</span><span>${esc(profile.country || '—')}</span></div>
          <div class="ml-live-kv"><span>Verification</span><span class="ml-live-pill ${profile.verification_state === 'verified' ? 'ok' : 'warn'}">${esc(String(profile.verification_state || 'unverified').replace(/_/g, ' '))}</span></div>
          <div class="ml-live-kv"><span>Your role</span><span>${esc(String(org.role_id || 'member').replace(/_/g, ' '))}</span></div>
        </div>
        <div class="ml-live-card">
          <div class="ml-live-row"><p class="ml-live-section-title">Company assessments</p><span class="ml-live-pill">${assessments.length}</span></div>
          ${assessments.length
            ? `<div class="ml-live-list">${assessments.slice(0, 4).map((a: any) => `<li><span>${esc(a.title || 'Assessment')}</span><span class="ml-live-pill ${a.state === 'local_test' ? 'ok' : 'warn'}">${esc(a.state || 'draft')}</span></li>`).join('')}</div>`
            : `<div class="ml-live-empty">No company assessments yet.</div>`}
          <p class="ml-live-muted">Business details: ${esc(profile.business_details || '—')}</p>
        </div>
      </div>
      <div class="ml-live-grid">
        ${cards.map(([title, body, href, cta]) => `<div class="ml-live-card"><p class="ml-live-section-title">${esc(title)}</p><p class="ml-live-muted">${esc(body)}</p><div class="ml-live-actions"><a class="ml-live-btn alt" href="${href}">${esc(cta)}</a></div></div>`).join('')}
      </div>
    `)
  }

  orgSwitcherListener(main, signal, load)
  try {
    await load()
  } catch (err) {
    handleErr(root, bridge, signal, err, 'Could not load company workspace.')
  }
}

/* ━━━ Company settings ━━━ */

async function companySettings(root: HTMLElement, user: User, bridge: ConnectAppBridge, signal: AbortSignal): Promise<void> {
  const { apiClient: api, announce, open } = bridge
  const main = (root.querySelector('main') ?? root) as HTMLElement
  let org: any = null
  let orgs: any[] = []
  let profile: any = {}
  let team: any[] = []
  let teamError = ''

  main.addEventListener('click', (event) => {
    const btn = (event.target as HTMLElement).closest?.('[data-action]') as HTMLElement | null
    if (!btn) return
    const action = btn.getAttribute('data-action')
    if (action === 'signout') { bridge.signOut(); return }
    if (action === 'revoke-member') {
      const userId = btn.getAttribute('data-user') || ''
      const member = team.find((m) => m.user_id === userId)
      open({
        title: 'Revoke membership',
        description: `Remove ${member?.email || 'this member'} from ${org.display_name || 'your organisation'}? They will lose access immediately.`,
        action: 'Revoke membership',
        submit: async () => {
          await api.revokeMember(org.id, userId)
          announce('Membership revoked.')
          await load()
          return 'Membership revoked.'
        },
      }, btn)
    }
  }, { signal })

  main.addEventListener('submit', (event) => {
    const form = event.target as HTMLElement
    if (!form.matches?.('form[data-form]')) return
    event.preventDefault()
    const kind = form.getAttribute('data-form')
    const data = new FormData(form as HTMLFormElement)
    void (async () => {
      try {
        if (kind === 'invite-member') {
          const email = String(data.get('email') || '').trim()
          const role = String(data.get('role') || '')
          if (!email) throw new Error('Enter the email address to invite.')
          await api.inviteMember(org.id, email, role)
          announce('Invitation recorded for ' + email + '.')
          ;(form as HTMLFormElement).reset()
          await load()
        } else if (kind === 'verification') {
          const evidence = String(data.get('evidence') || '').trim()
          if (!evidence) throw new Error('Describe the verification evidence.')
          if (evidence.length > 2000) throw new Error('Verification evidence must be 2,000 characters or fewer.')
          await api.requestOrgVerification(org.id, evidence)
          announce('Verification request submitted.')
          await load()
        } else if (kind === 'profile') {
          const display_name = String(data.get('display_name') || '').trim()
          const business_details = String(data.get('business_details') || '').trim()
          if (!display_name) throw new Error('Enter an organisation display name.')
          await api.updateOrganizationProfile(org.id, { display_name, business_details })
          announce('Organisation profile saved.')
          await load()
        }
      } catch (err) {
        if (signal.aborted) return
        if (isAuthError(err)) { bridge.authRequired(); return }
        announce(errMsg(err, 'Request failed.'))
      }
    })()
  }, { signal })

  async function load(): Promise<void> {
    const ctx = await loadCompanyContext(root, user, api)
    if (signal.aborted) return
    if (!ctx) { renderOrgOnboarding(root, bridge, signal, load); return }
    org = ctx.org
    orgs = ctx.orgs
    const home = await api.getOrganization(org.id)
    if (signal.aborted) return
    profile = home?.profile || {}
    team = []
    teamError = ''
    try {
      const rows = await api.getTeam(org.id)
      if (signal.aborted) return
      team = Array.isArray(rows) ? rows : []
    } catch (err) {
      if (signal.aborted) return
      if (isAuthError(err)) { bridge.authRequired(); return }
      teamError = errMsg(err, 'Team list unavailable.')
    }
    const role = String(org.role_id || 'member')
    const canManageOrg = role === 'owner' || role === 'admin'
    const roleOptions = ['hiring_manager', 'assessor', 'finance', ...(role === 'owner' ? ['admin'] : [])]
    liveMain(root, `
      ${liveHead('Company settings', 'Organisation and team', 'Profile details, membership access and verification for your organisation.', `<div class="ml-live-actions">${signOutButtonHtml()}</div>`)}
      ${orgSwitcherHtml(orgs, org.id)}
      <div class="ml-live-grid two">
        <div class="ml-live-card">
          <p class="ml-live-section-title">Organisation profile</p>
          <form class="ml-live-form" data-form="profile">
            <label class="ml-live-field">Display name<input class="ml-live-input" name="display_name" value="${esc(profile.display_name || '')}" maxlength="180" required ${canManageOrg ? '' : 'disabled'} /></label>
            <label class="ml-live-field">Business details<textarea class="ml-live-input" name="business_details" maxlength="3000" ${canManageOrg ? '' : 'disabled'}>${esc(profile.business_details || '')}</textarea></label>
            ${canManageOrg ? `<div class="ml-live-actions"><button type="submit" class="ml-live-btn">Save organisation profile</button></div>` : `<p class="ml-live-muted">Only an organisation owner or admin can change these fields.</p>`}
          </form>
          <div class="ml-live-kv"><span>Legal name</span><span>${esc(profile.legal_name || '—')}</span></div>
          <div class="ml-live-kv"><span>Domain</span><span>${esc(profile.domain || '—')}</span></div>
          <div class="ml-live-kv"><span>Country</span><span>${esc(profile.country || '—')}</span></div>
          <div class="ml-live-kv"><span>Verification</span><span class="ml-live-pill ${profile.verification_state === 'verified' ? 'ok' : 'warn'}">${esc(String(profile.verification_state || 'unverified').replace(/_/g, ' '))}</span></div>
          <p class="ml-live-muted">Legal name, domain and country stay fixed after setup because they support organisation verification.</p>
        </div>
        <div class="ml-live-card">
          <p class="ml-live-section-title">Verification</p>
          <p class="ml-live-muted">Submit evidence that you represent this organisation. Verification is reviewed by MeritLane; this form records a request and does not mark the organisation verified automatically.</p>
          <form class="ml-live-form" data-form="verification">
            <label class="ml-live-field">Verification evidence<span class="ml-live-hint">Up to 2,000 characters</span>
              <textarea class="ml-live-input" name="evidence" maxlength="2000" required placeholder="e.g. company registration reference or domain mailbox"></textarea></label>
            <div class="ml-live-actions"><button type="submit" class="ml-live-btn">Submit verification request</button></div>
          </form>
        </div>
      </div>
      <div class="ml-live-card">
        <div class="ml-live-row"><p class="ml-live-section-title">Team members</p><span class="ml-live-pill">${team.length}</span></div>
        ${teamError
          ? `<div class="ml-live-error" role="alert">${esc(teamError)}</div>`
          : team.length
            ? `<div class="ml-live-table-wrap"><table class="ml-live-table"><thead><tr><th>Email</th><th>Role</th><th>Joined</th><th>Status</th><th></th></tr></thead><tbody>
                ${team.map((m: any) => `<tr>
                  <td>${esc(m.email || m.user_id || '—')}</td>
                  <td>${esc(String(m.role_id || '').replace(/_/g, ' '))}</td>
                  <td>${esc(fmtDate(m.created_at))}</td>
                  <td>${m.revoked_at ? `<span class="ml-live-pill bad">revoked</span>` : `<span class="ml-live-pill ok">active</span>`}</td>
                  <td>${!m.revoked_at && m.role_id !== 'owner' ? `<button type="button" class="ml-live-btn danger" data-action="revoke-member" data-user="${esc(m.user_id)}">Revoke</button>` : ''}</td>
                </tr>`).join('')}
              </tbody></table></div>`
            : `<div class="ml-live-empty">No team members returned.</div>`}
        <form class="ml-live-form" data-form="invite-member">
          <div class="row">
            <label class="ml-live-field">Invite email<input class="ml-live-input" name="email" type="email" required placeholder="colleague@example.com" /></label>
            <label class="ml-live-field">Role
              <select class="ml-live-input" name="role">
                ${roleOptions.map((r) => `<option value="${r}">${esc(r.replace(/_/g, ' '))}</option>`).join('')}
              </select></label>
          </div>
          <div class="ml-live-actions"><button type="submit" class="ml-live-btn">Invite member</button></div>
          <p class="ml-live-muted">Invitations require the team management permission. The invited person accepts using the invitation code delivered to their email.</p>
        </form>
      </div>
    `)
  }

  orgSwitcherListener(main, signal, load)
  try {
    await load()
  } catch (err) {
    handleErr(root, bridge, signal, err, 'Could not load company settings.')
  }
}

/* ━━━ Company assessments ━━━ */

async function companyAssessments(root: HTMLElement, user: User, bridge: ConnectAppBridge, signal: AbortSignal): Promise<void> {
  const { apiClient: api, announce, open } = bridge
  const main = (root.querySelector('main') ?? root) as HTMLElement
  let org: any = null
  let orgs: any[] = []
  let assessments: any[] = []
  let catalogue: any[] = []
  let catalogueError = ''

  main.addEventListener('click', (event) => {
    const btn = (event.target as HTMLElement).closest?.('[data-action]') as HTMLElement | null
    if (!btn) return
    const action = btn.getAttribute('data-action')
    if (action === 'signout') { bridge.signOut(); return }
    const id = btn.getAttribute('data-id') || ''
    const row = assessments.find((a) => a.id === id)
    if (action === 'create-assessment') {
      open({
        title: 'Create a company assessment',
        description: 'Creates a formal company assessment draft in local test mode. GTM assessments use one qualitative dimension; SDR assessments include the two mandatory buyer calls and full competency rubric.',
        fields: [
          { name: 'title', label: 'Title', hint: 'Up to 120 characters' },
          { name: 'track', label: 'Track', type: 'select', value: 'gtm', options: [{ value: 'gtm', label: 'GTM — written deliverable' }, { value: 'sdr', label: 'SDR — written deliverable + two buyer calls' }] },
          { name: 'level', label: 'Level (1–10)', type: 'number', value: '3' },
          { name: 'minutes', label: 'Time limit in minutes', type: 'number', value: '45', hint: '1–240 minutes' },
          { name: 'pass', label: 'Pass threshold (0–10)', type: 'number', value: '6' },
          { name: 'taskId', label: 'Deliverable ID', value: 'task-1', hint: 'Short identifier used for the task' },
          { name: 'instruction', label: 'Task instruction', multiline: true, hint: 'What the candidate must produce' },
          { name: 'description', label: 'Brief description', multiline: true, required: false },
        ],
        action: 'Create assessment',
        submit: async (values) => {
          const title = (values.title || '').trim()
          const track = values.track === 'sdr' ? 'sdr' : 'gtm'
          const level = Number(values.level)
          const minutes = Number(values.minutes)
          const pass = Number(values.pass)
          const taskId = (values.taskId || '').trim() || 'task-1'
          const instruction = (values.instruction || '').trim()
          if (!title) throw new Error('Title is required.')
          if (!Number.isInteger(level) || level < 1 || level > 10) throw new Error('Level must be a whole number from 1 to 10.')
          if (!Number.isFinite(minutes) || minutes <= 0 || minutes > 240) throw new Error('Minutes must be between 1 and 240.')
          if (!Number.isFinite(pass) || pass < 0 || pass > 10) throw new Error('Pass threshold must be between 0 and 10.')
          if (!instruction) throw new Error('Task instruction is required.')
          const personas = track === 'sdr'
            ? [
                { id: 'buyer-ops', public: 'Operations leader at a growing B2B software company evaluating outbound tools.', private: 'You are sceptical of generic pitches and want specific evidence of relevant research.', variants: ['Ask about current lead response times and where leads are lost.', 'Push back on price and ask how the tool improves qualified meetings.'] },
                { id: 'buyer-finance', public: 'Finance director who approves software spend for a 60-person sales team.', private: 'You care about measurable payback and will challenge vague ROI claims.', variants: ['Ask for a concrete payback calculation.', 'Compare the proposal with keeping the current process.'] },
              ]
            : []
          const dimensions = track === 'sdr'
            ? SDR_COMPETENCIES.map((competency, i) => ({
                id: 'dim-' + (i + 1), competency, weight: 1,
                anchor: 'Evidence of ' + competency + ' at a professional standard in the submitted work.',
                method: 'qualitative',
              }))
            : [
                { id: 'dim-quality', competency: 'qualitative judgement', weight: 1, anchor: 'Clear, specific, well-reasoned deliverable.', method: 'qualitative' },
              ]
          const contract = {
            title,
            track,
            level,
            brief: { description: (values.description || '').trim() || 'Complete the task using the provided brief.', tasks: [{ id: taskId, instruction }] },
            spec: { personas, minutes },
            rubric: { pass, dimensions },
            fixtures: {},
          }
          await api.createCompanyAssessment(org.id, contract)
          announce('Company assessment created as a draft.')
          await load()
          return 'Assessment draft created.'
        },
      }, btn)
      return
    }
    if (action === 'enable-test') {
      open({
        title: 'Enable local test',
        description: `Enable local test mode for "${row?.title || 'this assessment'}"? This makes it available for invitations in this local environment.`,
        action: 'Enable local test',
        submit: async () => {
          await api.enableLocalTest(org.id, id)
          announce('Local test enabled.')
          await load()
          return 'Local test enabled.'
        },
      }, btn)
      return
    }
    if (action === 'invite-candidate') {
      open({
        title: 'Invite a candidate',
        description: 'Send an assessment invitation to an email address. Invitations expire after 7 days and appear in the candidate\'s workspace.',
        fields: [{ name: 'email', label: 'Candidate email', type: 'email' }],
        action: 'Create invitation',
        submit: async (values) => {
          const email = (values.email || '').trim()
          if (!email) throw new Error('Candidate email is required.')
          const res = await api.inviteAssessment(org.id, id, email)
          announce('Assessment invitation created.')
          return 'Invitation created: ' + res.id
        },
      }, btn)
    }
  }, { signal })

  async function load(): Promise<void> {
    const ctx = await loadCompanyContext(root, user, api)
    if (signal.aborted) return
    if (!ctx) { renderOrgOnboarding(root, bridge, signal, load); return }
    org = ctx.org
    orgs = ctx.orgs
    const home = await api.getOrganization(org.id)
    if (signal.aborted) return
    assessments = Array.isArray(home?.assessments) ? home.assessments : []
    catalogue = []
    catalogueError = ''
    try {
      const list = await api.getAssess()
      if (signal.aborted) return
      catalogue = Array.isArray(list) ? list : []
    } catch (err) {
      if (signal.aborted) return
      if (isAuthError(err)) { bridge.authRequired(); return }
      catalogueError = errMsg(err, 'Published assessment catalogue unavailable.')
    }
    liveMain(root, `
      ${liveHead('Company assessments', 'Assessments', 'Create structured assessments, enable local test mode and invite candidates. Published formal assessments appear in the catalogue below.', `<div class="ml-live-actions"><button type="button" class="ml-live-btn" data-action="create-assessment">New assessment</button>${signOutButtonHtml()}</div>`)}
      ${orgSwitcherHtml(orgs, org.id)}
      <div class="ml-live-card">
        <div class="ml-live-row"><p class="ml-live-section-title">Your company assessments</p><span class="ml-live-pill">${assessments.length}</span></div>
        ${assessments.length ? `<div class="ml-live-table-wrap"><table class="ml-live-table"><thead><tr><th>Title</th><th>State</th><th>Scenario ID</th><th>Created</th><th>Actions</th></tr></thead><tbody>
          ${assessments.map((a: any) => `<tr>
            <td>${esc(a.title || 'Assessment')}</td>
            <td><span class="ml-live-pill ${a.state === 'local_test' ? 'ok' : 'warn'}">${esc(a.state || 'draft')}</span></td>
            <td>${esc(a.scenario_id || '—')}</td>
            <td>${esc(fmtDate(a.created_at))}</td>
            <td><div class="ml-live-actions">
              ${a.state === 'draft' ? `<button type="button" class="ml-live-btn alt" data-action="enable-test" data-id="${esc(a.id)}">Enable local test</button>` : ''}
              ${a.state === 'local_test' ? `<button type="button" class="ml-live-btn alt" data-action="invite-candidate" data-id="${esc(a.id)}">Invite candidate</button>` : ''}
            </div></td>
          </tr>`).join('')}
        </tbody></table></div>` : `<div class="ml-live-empty">No company assessments yet. Create one to start assessing candidates against your own rubric.</div>`}
        <p class="ml-live-muted">Formal assessments require an organisation requisition outside local test mode. In this local environment assessments can be created without one and enabled for local testing.</p>
      </div>
      <div class="ml-live-card">
        <div class="ml-live-row"><p class="ml-live-section-title">Published formal catalogue</p><span class="ml-live-pill">${catalogue.length}</span></div>
        ${catalogueError
          ? `<div class="ml-live-error" role="alert">${esc(catalogueError)}</div>`
          : catalogue.length
            ? `<div class="ml-live-list">${catalogue.map((c: any) => `<li><span><b>${esc(c.title || 'Assessment')}</b> · ${esc(String(c.track || '').toUpperCase())} · Level ${esc(c.level ?? '—')} · v${esc(c.version ?? 1)} · ${esc(c.kind || '')}</span><span class="ml-live-muted">${esc(c.stage || '')}</span></li>`).join('')}</div>`
            : `<div class="ml-live-empty">No formal assessments are published in the catalogue.</div>`}
      </div>
    `)
  }

  orgSwitcherListener(main, signal, load)
  try {
    await load()
  } catch (err) {
    handleErr(root, bridge, signal, err, 'Could not load company assessments.')
  }
}

/* ━━━ Company challenges ━━━ */

function toLocalInput(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

async function companyChallenges(root: HTMLElement, user: User, bridge: ConnectAppBridge, signal: AbortSignal): Promise<void> {
  const { apiClient: api, announce, open } = bridge
  const main = (root.querySelector('main') ?? root) as HTMLElement
  let org: any = null
  let orgs: any[] = []
  let created: any[] = []

  main.addEventListener('click', (event) => {
    const btn = (event.target as HTMLElement).closest?.('[data-action]') as HTMLElement | null
    if (!btn) return
    const action = btn.getAttribute('data-action')
    if (action === 'signout') { bridge.signOut(); return }
    if (action === 'create-challenge') {
      const start = new Date(Date.now() + 86400000)
      const end = new Date(Date.now() + 7 * 86400000)
      open({
        title: 'Create a challenge',
        description: 'Creates a free local test competition draft for your organisation. Publish it by activating it; activation requires local test mode and a zero prize.',
        fields: [
          { name: 'title', label: 'Title' },
          { name: 'visibility', label: 'Visibility', type: 'select', value: 'public', options: [{ value: 'public', label: 'Public' }, { value: 'invite', label: 'Invite only' }, { value: 'private', label: 'Private' }] },
          { name: 'instructions', label: 'Instructions', multiline: true },
          { name: 'rules', label: 'Rules', multiline: true },
          { name: 'ipTerms', label: 'IP terms', multiline: true },
          { name: 'registrationDeadline', label: 'Registration deadline', type: 'datetime-local', value: toLocalInput(start), hint: 'Local time. Must be in the future.' },
          { name: 'submissionDeadline', label: 'Submission deadline', type: 'datetime-local', value: toLocalInput(end), hint: 'Must be after the registration deadline.' },
        ],
        action: 'Create challenge',
        submit: async (values) => {
          const title = (values.title || '').trim()
          if (!title) throw new Error('Title is required.')
          const registrationDeadline = new Date(values.registrationDeadline || '').getTime()
          const submissionDeadline = new Date(values.submissionDeadline || '').getTime()
          if (!Number.isFinite(registrationDeadline) || !Number.isFinite(submissionDeadline)) throw new Error('Enter valid deadlines.')
          if (registrationDeadline <= Date.now()) throw new Error('Registration deadline must be in the future.')
          if (submissionDeadline <= registrationDeadline) throw new Error('Submission deadline must be after the registration deadline.')
          const res = await api.createCompetition(org.id, {
            title,
            visibility: (values.visibility === 'private' || values.visibility === 'invite') ? values.visibility : 'public',
            brief: {
              instructions: (values.instructions || '').trim(),
              rules: (values.rules || '').trim(),
              ipTerms: (values.ipTerms || '').trim(),
            },
            registrationDeadline: String(registrationDeadline),
            submissionDeadline: String(submissionDeadline),
            prizeMinor: 0,
          })
          created = [{ id: res.id, title }, ...created]
          announce('Challenge draft created. Activate it to publish.')
          render()
          return 'Challenge created: ' + res.id + '. Activate it to make it visible to candidates.'
        },
      }, btn)
      return
    }
    if (action === 'activate-challenge') {
      const id = btn.getAttribute('data-id') || ''
      open({
        title: 'Activate challenge',
        description: 'Activating publishes the challenge as a local test competition visible to candidates (public) or invited users.',
        action: 'Activate challenge',
        submit: async () => {
          await api.activateCompetition(org.id, id)
          announce('Challenge activated.')
          await load()
          return 'Challenge activated.'
        },
      }, btn)
    }
  }, { signal })

  let competitions: any[] = []

  function render(): void {
    const list = competitions.length
      ? competitions.map((c: any) => `<div class="ml-live-card">
          <div class="ml-live-row"><div><p class="ml-live-section-title">${esc(c.title || 'Challenge')}</p><p class="ml-live-muted">${esc(c.visibility || 'public')} · registration closes ${esc(fmtDate(c.registration_deadline))} · submission closes ${esc(fmtDate(c.submission_deadline))}</p></div><span class="ml-live-pill ok">active</span></div>
        </div>`).join('')
      : `<div class="ml-live-empty">No active challenges are visible right now. Create and activate a local test challenge below.</div>`
    liveMain(root, `
      ${liveHead('Company challenges', 'Challenges', 'Publish free local test competitions that candidates enter from Compete. Challenge management requires the challenge permission on your organisation role.', `<div class="ml-live-actions"><button type="button" class="ml-live-btn" data-action="create-challenge">New challenge</button>${signOutButtonHtml()}</div>`)}
      ${orgSwitcherHtml(orgs, org?.id || '')}
      ${created.length ? `<div class="ml-live-card"><p class="ml-live-section-title">Created in this session</p><div class="ml-live-list">${created.map((c) => `<li><span>${esc(c.title)} · ${esc(c.id)}</span><button type="button" class="ml-live-btn alt" data-action="activate-challenge" data-id="${esc(c.id)}">Activate</button></li>`).join('')}</div></div>` : ''}
      <div class="ml-live-stack">${list}</div>
    `)
  }

  async function load(): Promise<void> {
    const ctx = await loadCompanyContext(root, user, api)
    if (signal.aborted) return
    if (!ctx) { renderOrgOnboarding(root, bridge, signal, load); return }
    org = ctx.org
    orgs = ctx.orgs
    try {
      const rows = await api.getCompetitions()
      if (signal.aborted) return
      competitions = Array.isArray(rows) ? rows : []
    } catch (err) {
      if (signal.aborted) return
      if (isAuthError(err)) { bridge.authRequired(); return }
      competitions = []
    }
    render()
  }

  orgSwitcherListener(main, signal, load)
  try {
    await load()
  } catch (err) {
    handleErr(root, bridge, signal, err, 'Could not load challenges.')
  }
}

export async function runCompanyRoute(
  root: HTMLElement,
  path: string,
  user: User,
  bridge: ConnectAppBridge,
  signal: AbortSignal,
): Promise<boolean> {
  if (path === '/company') { await companyDashboard(root, user, bridge, signal); return true }
  if (path === '/company/settings') { await companySettings(root, user, bridge, signal); return true }
  if (path === '/company/assessments') { await companyAssessments(root, user, bridge, signal); return true }
  if (path === '/company/challenges') { await companyChallenges(root, user, bridge, signal); return true }
  return false
}
