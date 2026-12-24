import type { ConnectAppBridge, User } from './types'
import { isAuthError, PIPELINE_STAGES, pipelineStageReverse } from './apiClient'
import {
  esc, fmtDate, handleRouteError, liveHead, liveMain, parseJson, signOutButtonHtml, slugify,
} from './live'
import { companyErrorHandler, loadCompanyContext, orgSwitcherHtml, orgSwitcherListener, renderOrgOnboarding } from './companyShared'

function interestsOf(raw: unknown): string[] {
  if (Array.isArray(raw)) return raw.map((x) => String(x)).filter(Boolean)
  const parsed = parseJson<any>(raw, null)
  if (Array.isArray(parsed)) return parsed.map((x) => String(x)).filter(Boolean)
  if (typeof raw === 'string' && raw.trim()) return raw.split(',').map((s) => s.trim()).filter(Boolean)
  return []
}

function failWith(root: HTMLElement, bridge: ConnectAppBridge, signal: AbortSignal) {
  return (err: unknown) => {
    if (signal.aborted) return
    if (isAuthError(err)) { bridge.authRequired(); return }
    handleRouteError(root, err, bridge, () => signal.aborted)
  }
}

/* ━━━ Talent discovery ━━━ */

async function talentList(root: HTMLElement, user: User, bridge: ConnectAppBridge, signal: AbortSignal): Promise<void> {
  const { apiClient: api, announce, open } = bridge
  const main = (root.querySelector('main') ?? root) as HTMLElement
  const filters = { query: '', track: '', tool: '' }

  main.addEventListener('click', (event) => {
    const btn = (event.target as HTMLElement).closest?.('[data-action]') as HTMLElement | null
    if (!btn) return
    const action = btn.getAttribute('data-action')
    if (action === 'signout') { bridge.signOut(); return }
    if (action === 'shortlist') {
      const pseudonym = btn.getAttribute('data-candidate') || ''
      open({
        title: 'Shortlist ' + pseudonym,
        description: 'Shortlisting adds this candidate to your organisation\'s shortlist. Saving again updates the note on the existing shortlist entry.',
        fields: [{ name: 'note', label: 'Shortlist note', multiline: true, required: false, hint: 'Up to 3,000 characters. Visible to your organisation only.' }],
        action: 'Save shortlist entry',
        submit: async (data) => {
          await api.shortlistCandidate(org.id, pseudonym, data.note || '')
          announce(pseudonym + ' saved to your shortlist.')
          await loadList()
          return 'Shortlist entry saved.'
        },
      }, btn)
    }
  }, { signal })

  main.addEventListener('submit', (event) => {
    const form = event.target as HTMLElement
    if (!form.matches?.('[data-form="talent-filter"]')) return
    event.preventDefault()
    const data = new FormData(form as HTMLFormElement)
    filters.query = String(data.get('query') || '').trim()
    filters.track = String(data.get('track') || '').trim()
    filters.tool = String(data.get('tool') || '').trim()
    void loadList().catch(failWith(root, bridge, signal))
  }, { signal })

  let org: any = null
  let orgs: any[] = []

  async function loadList(): Promise<void> {
    const listEl = main.querySelector('[data-talent-list]')
    if (listEl) listEl.innerHTML = `<div class="ml-live-empty">Searching discoverable candidates…</div>`
    try {
      const rows = await api.discoverCandidates(org.id, filters)
      if (signal.aborted) return
      const list = Array.isArray(rows) ? rows : []
      if (!listEl) return
      if (!list.length) {
        listEl.innerHTML = `<div class="ml-live-empty">No discoverable candidates match these filters. Candidates appear here only when they set their profile to discoverable and share matching evidence.</div>`
        return
      }
      listEl.innerHTML = list.map((c: any) => {
        const pseudonym = String(c.pseudonym || 'Candidate')
        const slug = slugify(pseudonym)
        const interests = interestsOf(c.interests)
        return `<div class="ml-live-card">
          <div class="ml-live-row">
            <div>
              <p class="ml-live-section-title">${esc(pseudonym)}</p>
              <p class="ml-live-muted">${esc(c.headline || 'No headline provided.')}</p>
            </div>
            <a class="ml-live-btn alt" href="/company/talent/${esc(slug)}">View evidence</a>
          </div>
          ${interests.length ? `<div class="ml-live-row" style="justify-content:flex-start;gap:.35rem">${interests.map((i) => `<span class="ml-live-tag">${esc(i)}</span>`).join('')}</div>` : ''}
          <div class="ml-live-actions">
            <button type="button" class="ml-live-btn" data-action="shortlist" data-candidate="${esc(pseudonym)}">Shortlist</button>
          </div>
        </div>`
      }).join('')
    } catch (err) {
      if (listEl) listEl.innerHTML = `<div class="ml-live-error" role="alert">${esc(err && typeof err === 'object' && 'message' in err ? String((err as any).message) : 'Could not load candidates.')}</div>`
    }
  }

  async function load(): Promise<void> {
    const ctx = await loadCompanyContext(root, user, api)
    if (signal.aborted) return
    if (!ctx) { renderOrgOnboarding(root, bridge, signal, load); return }
    org = ctx.org
    orgs = ctx.orgs
    liveMain(root, `
      ${liveHead('Talent', 'Discover candidates', 'Candidates choose to be discoverable. You see their pseudonym, headline, interests and the work versions they explicitly share with you. Readiness scores are not exposed by the backend.', `<div class="ml-live-actions">${signOutButtonHtml()}</div>`)}
      ${orgSwitcherHtml(orgs, org.id)}
      <div class="ml-live-card">
        <form class="ml-live-form" data-form="talent-filter">
          <div class="row">
            <label class="ml-live-field">Search headline or interests<input class="ml-live-input" name="query" value="${esc(filters.query)}" placeholder="e.g. outbound" /></label>
            <label class="ml-live-field">Evaluated track
              <select class="ml-live-input" name="track">
                <option value="" ${filters.track === '' ? 'selected' : ''}>Any track</option>
                <option value="sdr" ${filters.track === 'sdr' ? 'selected' : ''}>SDR</option>
                <option value="gtm" ${filters.track === 'gtm' ? 'selected' : ''}>GTM</option>
              </select></label>
            <label class="ml-live-field">Tool evidence<input class="ml-live-input" name="tool" value="${esc(filters.tool)}" placeholder="e.g. hubspot" /></label>
          </div>
          <div class="ml-live-actions"><button type="submit" class="ml-live-btn">Search candidates</button></div>
        </form>
      </div>
      <div class="ml-live-stack" data-talent-list><div class="ml-live-empty">Loading discoverable candidates…</div></div>
    `)
    orgSwitcherListener(main, signal, load)
    await loadList()
  }

  try {
    await load()
  } catch (err) {
    failWith(root, bridge, signal)(err)
  }
}

/* ━━━ Candidate detail ━━━ */

async function talentDetail(root: HTMLElement, path: string, user: User, bridge: ConnectAppBridge, signal: AbortSignal): Promise<void> {
  const { apiClient: api, announce, open } = bridge
  const main = (root.querySelector('main') ?? root) as HTMLElement
  const slug = decodeURIComponent(path.split('/')[3] || '')
  let org: any = null
  let orgs: any[] = []
  let candidate: any = null
  let evidence: any[] = []
  let evidenceError = ''
  let introStatus: any = null

  main.addEventListener('click', (event) => {
    const btn = (event.target as HTMLElement).closest?.('[data-action]') as HTMLElement | null
    if (!btn) return
    const action = btn.getAttribute('data-action')
    if (action === 'signout') { bridge.signOut(); return }
    if (action === 'back-talent') { bridge.navigate('/company/talent'); return }
    if (!candidate) return
    if (action === 'shortlist') {
      open({
        title: 'Shortlist ' + candidate.pseudonym,
        description: 'Saving again updates the note on the existing shortlist entry.',
        fields: [{ name: 'note', label: 'Shortlist note', multiline: true, required: false, hint: 'Up to 3,000 characters.' }],
        action: 'Save shortlist entry',
        submit: async (data) => {
          await api.shortlistCandidate(org.id, candidate.pseudonym, data.note || '')
          announce(candidate.pseudonym + ' saved to your shortlist.')
          return 'Shortlist entry saved.'
        },
      }, btn)
    }
    if (action === 'request-intro') {
      open({
        title: 'Request an introduction',
        description: 'The candidate receives your message. Your email is shared only if they accept the introduction.',
        fields: [{ name: 'message', label: 'Message to the candidate', multiline: true, hint: 'Up to 2,000 characters. Explain the role or opportunity.' }],
        action: 'Send introduction request',
        submit: async (data) => {
          const res = await api.requestIntro(org.id, candidate.pseudonym, data.message || '')
          announce('Introduction requested.')
          try {
            introStatus = await api.getIntroStatus(org.id, res.id)
          } catch {
            introStatus = { id: res.id, status: 'pending' }
          }
          render()
          return 'Introduction request sent. Request ID: ' + res.id
        },
      }, btn)
    }
    if (action === 'check-intro' && introStatus?.id) {
      void (async () => {
        try {
          introStatus = await api.getIntroStatus(org.id, introStatus.id)
          render()
        } catch (err) {
          if (signal.aborted) return
          if (isAuthError(err)) { bridge.authRequired(); return }
          announce(err && typeof err === 'object' && 'message' in err ? String((err as any).message) : 'Could not load introduction status.')
        }
      })()
    }
  }, { signal })

  function evidenceHtml(): string {
    if (evidenceError) return `<div class="ml-live-error" role="alert">${esc(evidenceError)}</div>`
    if (!evidence.length) return `<div class="ml-live-empty">This candidate has not shared any work versions with your organisation yet. Only explicitly shared versions appear here.</div>`
    return `<div class="ml-live-table-wrap"><table class="ml-live-table"><thead><tr><th>Work</th><th>Version</th><th>Content</th></tr></thead><tbody>
      ${evidence.map((row: any) => `<tr><td>${esc(row.title || row.kind || row.work_id || 'Shared work')}</td><td>${esc(row.version ?? row.version_number ?? '—')}</td><td><pre class="replica-pre" style="margin-top:0;max-height:10rem">${esc(row.content ?? '')}</pre></td></tr>`).join('')}
    </tbody></table></div>`
  }

  function render(): void {
    const interests = interestsOf(candidate?.interests)
    liveMain(root, `
      ${liveHead('Candidate profile', candidate?.pseudonym || slug, candidate?.headline || 'No headline provided.', `<div class="ml-live-actions"><button type="button" class="ml-live-btn alt" data-action="back-talent">Back to discover</button><button type="button" class="ml-live-btn alt" data-action="shortlist">Shortlist</button><button type="button" class="ml-live-btn" data-action="request-intro">Request introduction</button></div>`)}
      ${orgSwitcherHtml(orgs, org?.id || '')}
      ${interests.length ? `<div class="ml-live-row" style="justify-content:flex-start;gap:.4rem">${interests.map((i) => `<span class="ml-live-pill">${esc(i)}</span>`).join('')}</div>` : ''}
      ${introStatus ? `<div class="ml-live-success">Introduction request ${esc(introStatus.id)} · status: <b>${esc(introStatus.status || 'pending')}</b> <button type="button" class="ml-live-btn alt" data-action="check-intro" style="min-height:1.8rem;padding:.2rem .5rem;margin-left:.5rem">Refresh status</button></div>` : ''}
      <div class="ml-live-card">
        <p class="ml-live-section-title">Shared evidence</p>
        <p class="ml-live-muted">These are work versions the candidate has explicitly shared with your organisation.</p>
        ${evidenceHtml()}
      </div>
    `)
  }

  async function load(): Promise<void> {
    const ctx = await loadCompanyContext(root, user, api)
    if (signal.aborted) return
    if (!ctx) { renderOrgOnboarding(root, bridge, signal, load); return }
    org = ctx.org
    orgs = ctx.orgs
    const words = slug.replace(/-/g, ' ').trim()
    const [filtered, all] = await Promise.all([
      api.discoverCandidates(org.id, words ? { query: words } : {}).catch(() => []),
      api.discoverCandidates(org.id, {}).catch(() => []),
    ])
    if (signal.aborted) return
    const pool = [...(Array.isArray(filtered) ? filtered : []), ...(Array.isArray(all) ? all : [])]
    candidate = pool.find((c: any) => slugify(c?.pseudonym || '') === slug) || null
    if (!candidate) {
      const available = [...new Map(pool.map((c: any) => [c?.pseudonym, c])).values()]
      liveMain(root, `
        ${liveHead('Candidate profile', 'Candidate not available', `No discoverable candidate matches "${slug}". The candidate may have hidden their profile, or the link is out of date.`, `<button type="button" class="ml-live-btn alt" data-action="back-talent">Back to discover</button>`)}
        <div class="ml-live-stack">
          ${available.length ? available.map((c: any) => `<div class="ml-live-card"><div class="ml-live-row"><div><p class="ml-live-section-title">${esc(c.pseudonym || 'Candidate')}</p><p class="ml-live-muted">${esc(c.headline || '')}</p></div><a class="ml-live-btn alt" href="/company/talent/${esc(slugify(c.pseudonym || ''))}">View evidence</a></div></div>`).join('') : `<div class="ml-live-empty">No discoverable candidates are currently visible to your organisation.</div>`}
        </div>
      `)
      return
    }
    try {
      const rows = await api.getSharedEvidence(org.id, candidate.pseudonym)
      if (signal.aborted) return
      evidence = Array.isArray(rows) ? rows : []
    } catch (err) {
      if (signal.aborted) return
      if (isAuthError(err)) { bridge.authRequired(); return }
      evidence = []
      evidenceError = err && typeof err === 'object' && 'message' in err ? String((err as any).message) : 'Could not load shared evidence.'
    }
    render()
  }

  orgSwitcherListener(main, signal, load)
  try {
    await load()
  } catch (err) {
    failWith(root, bridge, signal)(err)
  }
}

/* ━━━ Pipeline ━━━ */

async function pipeline(root: HTMLElement, user: User, bridge: ConnectAppBridge, signal: AbortSignal): Promise<void> {
  const { apiClient: api, announce, open } = bridge
  const main = (root.querySelector('main') ?? root) as HTMLElement
  let org: any = null
  let orgs: any[] = []
  let data: any = { requisitions: [], applications: [], introductions: [], shortlists: [] }

  main.addEventListener('click', (event) => {
    const btn = (event.target as HTMLElement).closest?.('[data-action]') as HTMLElement | null
    if (!btn) return
    const action = btn.getAttribute('data-action')
    if (action === 'signout') { bridge.signOut(); return }
    const requisitions = Array.isArray(data.requisitions) ? data.requisitions : []
    const applications = Array.isArray(data.applications) ? data.applications : []
    const introductions = Array.isArray(data.introductions) ? data.introductions : []
    if (action === 'new-requisition') {
      open({
        title: 'Create a requisition',
        description: 'Requisitions hold applications and can be linked to company assessments.',
        fields: [
          { name: 'title', label: 'Title', hint: 'Up to 150 characters' },
          { name: 'description', label: 'Description', multiline: true, hint: 'Up to 6,000 characters' },
        ],
        action: 'Create requisition',
        submit: async (values) => {
          await api.createRequisition(org.id, (values.title || '').trim(), (values.description || '').trim())
          announce('Requisition created.')
          await load()
          return 'Requisition created.'
        },
      }, btn)
      return
    }
    if (action === 'add-application') {
      const accepted = introductions.filter((i: any) => i.status === 'accepted')
      if (!requisitions.length || !accepted.length) {
        announce(!requisitions.length ? 'Create a requisition first.' : 'An accepted introduction is required before adding an application.')
        return
      }
      open({
        title: 'Add an application',
        description: 'Applications are created from an accepted introduction into a requisition.',
        fields: [
          { name: 'requisition', label: 'Requisition', type: 'select', options: requisitions.map((r: any) => ({ value: r.id, label: r.title || r.id })) },
          { name: 'intro', label: 'Accepted introduction', type: 'select', options: accepted.map((i: any) => ({ value: i.id, label: `${i.id} · accepted ${fmtDate(i.created_at)}` })) },
        ],
        action: 'Add application',
        submit: async (values) => {
          await api.addApplication(org.id, values.requisition, values.intro)
          announce('Application added.')
          await load()
          return 'Application added.'
        },
      }, btn)
      return
    }
    if (action === 'move-application') {
      const appId = btn.getAttribute('data-id') || ''
      const app = applications.find((a: any) => a.id === appId)
      if (!app) return
      open({
        title: `Move application${app.title ? ' — ' + app.title : ''}`,
        description: 'Every stage change requires a non-empty note that is recorded in the application history.',
        fields: [
          { name: 'stage', label: 'New stage', type: 'select', value: app.stage || 'new', options: PIPELINE_STAGES.map((s) => ({ value: s, label: pipelineStageReverse[s] || s })) },
          { name: 'note', label: 'Stage note', multiline: true, hint: 'Required, up to 2,000 characters.' },
        ],
        action: 'Move application',
        submit: async (values) => {
          const note = (values.note || '').trim()
          if (!note) throw new Error('A note is required for every stage change.')
          await api.moveApplication(org.id, appId, values.stage, note)
          announce('Application moved.')
          await load()
          return 'Application moved.'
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
    data = await api.getPipeline(org.id)
    if (signal.aborted) return
    render()
  }

  function render(): void {
    const requisitions = Array.isArray(data?.requisitions) ? data.requisitions : []
    const applications = Array.isArray(data?.applications) ? data.applications : []
    const introductions = Array.isArray(data?.introductions) ? data.introductions : []
    const shortlists = Array.isArray(data?.shortlists) ? data.shortlists : []
    const accepted = introductions.filter((i: any) => i.status === 'accepted')
    liveMain(root, `
      ${liveHead('Pipeline', 'Hiring pipeline', 'Requisitions, applications and introduction requests for your organisation. Candidate identities stay pseudonymous until an introduction is accepted.', `<div class="ml-live-actions"><button type="button" class="ml-live-btn alt" data-action="new-requisition">New requisition</button><button type="button" class="ml-live-btn" data-action="add-application">Add application</button>${signOutButtonHtml()}</div>`)}
      ${orgSwitcherHtml(orgs, org?.id || '')}
      <div class="ml-live-grid two">
        <div class="ml-live-card">
          <div class="ml-live-row"><p class="ml-live-section-title">Requisitions</p><span class="ml-live-pill">${requisitions.length}</span></div>
          ${requisitions.length ? `<div class="ml-live-stack">${requisitions.map((r: any) => `<div class="ml-live-kv" style="display:grid;gap:.2rem"><span>${esc(r.title || 'Requisition')} <span class="ml-live-muted">· ${esc(String(r.id).slice(0, 8))} · ${esc(fmtDate(r.created_at))}</span></span><span>${esc(r.description || '')}</span></div>`).join('')}</div>` : `<div class="ml-live-empty">No requisitions yet. Create one to start tracking applications.</div>`}
        </div>
        <div class="ml-live-card">
          <div class="ml-live-row"><p class="ml-live-section-title">Introductions</p><span class="ml-live-pill">${accepted.length} accepted</span></div>
          ${introductions.length ? `<div class="ml-live-list">${introductions.map((i: any) => `<li><span>${esc(i.id)} · ${esc(fmtDate(i.created_at))}</span><span class="ml-live-pill ${i.status === 'accepted' ? 'ok' : i.status === 'declined' ? 'bad' : 'warn'}">${esc(i.status)}</span></li>`).join('')}</div>` : `<div class="ml-live-empty">No introduction requests yet. Request introductions from Discover candidates.</div>`}
          <p class="ml-live-muted">Accepted introductions can be added to a requisition as applications. ${shortlists.length} shortlisted candidate${shortlists.length === 1 ? '' : 's'} recorded — see <a href="/company/shortlists" style="color:#304eb6;font-weight:600">Shortlists</a>.</p>
        </div>
      </div>
      <div class="ml-live-card">
        <div class="ml-live-row"><p class="ml-live-section-title">Applications</p><span class="ml-live-pill">${applications.length}</span></div>
        ${applications.length ? `<div class="ml-live-table-wrap"><table class="ml-live-table"><thead><tr><th>Requisition</th><th>Stage</th><th>Created</th><th></th></tr></thead><tbody>
          ${applications.map((a: any) => `<tr>
            <td>${esc(a.title || a.requisition_id || '—')}<br /><span class="ml-live-muted">${esc(String(a.id).slice(0, 8))}</span></td>
            <td><span class="ml-live-pill ${a.stage === 'hired' ? 'ok' : a.stage === 'rejected' ? 'bad' : 'warn'}">${esc(pipelineStageReverse[a.stage] || a.stage)}</span></td>
            <td>${esc(fmtDate(a.created_at))}</td>
            <td><button type="button" class="ml-live-btn alt" data-action="move-application" data-id="${esc(a.id)}">Move stage</button></td>
          </tr>`).join('')}
        </tbody></table></div>` : `<div class="ml-live-empty">No applications yet. Add one from an accepted introduction.</div>`}
        <p class="ml-live-muted">Candidate pseudonyms are not included in pipeline application rows by the current backend; only the application and requisition IDs are available here.</p>
      </div>
    `)
  }

  orgSwitcherListener(main, signal, load)
  try {
    await load()
  } catch (err) {
    failWith(root, bridge, signal)(err)
  }
}

/* ━━━ Shortlists ━━━ */

async function shortlists(root: HTMLElement, user: User, bridge: ConnectAppBridge, signal: AbortSignal): Promise<void> {
  const { apiClient: api } = bridge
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
    const data = await api.getPipeline(org.id)
    if (signal.aborted) return
    const rows = Array.isArray(data?.shortlists) ? data.shortlists : []
    liveMain(root, `
      ${liveHead('Shortlists', 'Shortlisted candidates', 'Candidates your team saved from Discover. Shortlist entries are organisation-private.', `<div class="ml-live-actions"><a class="ml-live-btn" href="/company/talent">Discover candidates</a>${signOutButtonHtml()}</div>`)}
      ${orgSwitcherHtml(orgs, org?.id || '')}
      <div class="ml-live-card">
        ${rows.length ? `<div class="ml-live-table-wrap"><table class="ml-live-table"><thead><tr><th>Candidate reference</th><th>Note</th><th>Saved</th></tr></thead><tbody>
          ${rows.map((r: any) => `<tr><td>${esc(String(r.candidate_id || '').slice(0, 12))}…</td><td>${esc(r.note || '—')}</td><td>${esc(fmtDate(r.created_at))}</td></tr>`).join('')}
        </tbody></table></div>` : `<div class="ml-live-empty">No shortlisted candidates yet. Shortlist a candidate from Discover to keep a private note.</div>`}
        <p class="ml-live-muted">The current backend does not expose candidate pseudonyms on shortlist rows and has no endpoint to remove a shortlist entry; saving a new note from Discover updates the existing entry.</p>
      </div>
    `)
  }

  orgSwitcherListener(main, signal, load)
  try {
    await load()
  } catch (err) {
    failWith(root, bridge, signal)(err)
  }
}

export async function runHiringRoute(
  root: HTMLElement,
  path: string,
  user: User,
  bridge: ConnectAppBridge,
  signal: AbortSignal,
): Promise<boolean> {
  if (path === '/company/talent') { await talentList(root, user, bridge, signal); return true }
  if (/^\/company\/talent\/[^/]+$/.test(path)) { await talentDetail(root, path, user, bridge, signal); return true }
  if (path === '/company/pipeline') { await pipeline(root, user, bridge, signal); return true }
  if (path === '/company/shortlists') { await shortlists(root, user, bridge, signal); return true }
  return false
}
