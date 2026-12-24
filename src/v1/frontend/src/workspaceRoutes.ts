import type { Api, ConnectAppBridge, User } from './types'
import {
  applyShellIdentity, authErrorOf, esc, fmtDate, handleRouteError, liveErrorBox, liveHead, liveMain,
  parseJson, query, settledValue, signOutButtonHtml, text,
} from './live'

export async function refreshWorkspaceShell(root: HTMLElement, user: User, api: Api): Promise<any | null> {
  try {
    const profile = await api.getProfile()
    applyShellIdentity(root, {
      pseudonym: profile?.pseudonym,
      headline: profile?.headline,
      email: user.email,
    })
    return profile
  } catch {
    applyShellIdentity(root, { email: user.email })
    return null
  }
}

export async function runWorkspaceAccountRoute(
  root: HTMLElement,
  path: string,
  user: User,
  bridge: ConnectAppBridge,
  signal: AbortSignal,
): Promise<boolean> {
  if (path === '/workspace') {
    await talentDashboard(root, user, bridge, signal)
    return true
  }
  if (path === '/workspace/settings') {
    await accountSettings(root, user, bridge, signal)
    return true
  }
  if (path === '/workspace/profile') {
    await talentProfile(root, user, bridge, signal)
    return true
  }
  if (path === '/workspace/work') {
    await myWork(root, user, bridge, signal)
    return true
  }
  if (path === '/workspace/progress') {
    await myProgress(root, user, bridge, signal)
    return true
  }
  return false
}

async function talentDashboard(root: HTMLElement, user: User, bridge: ConnectAppBridge, signal: AbortSignal): Promise<void> {
  const { apiClient: api, navigate, announce, authRequired, signOut } = bridge
  const main = (root.querySelector('main') ?? root) as HTMLElement
  main.addEventListener('click', (event) => {
    const btn = (event.target as HTMLElement).closest?.('[data-action]') as HTMLElement | null
    if (!btn) return
    const action = btn.getAttribute('data-action')
    void (async () => {
      try {
        if (action === 'signout') { signOut(); return }
        if (action === 'intro-respond') {
          const id = btn.getAttribute('data-id')!
          const accept = btn.getAttribute('data-accept') === 'true'
          await api.respondIntro(id, accept)
          announce(accept ? 'Introduction accepted. Your contact email is shared with the organisation.' : 'Introduction declined.')
          await load()
        }
      } catch (err: any) {
        if (signal.aborted) return
        if (err?.status === 401) { authRequired(); return }
        announce(err?.message || 'Request failed.')
      }
    })()
  }, { signal })

  async function load(): Promise<void> {
    const results = await Promise.allSettled([
      api.getProfile(), api.getLearn(), api.getProgress(), api.listWork(), api.getIntros(),
      api.getCompetitions(), api.getPractice(), api.getCandidateInvitations(), api.getNotifications(),
    ])
    if (signal.aborted) return
    const authErr = authErrorOf(results)
    if (authErr) throw authErr
    const profile = settledValue<any>(results, 0)
    const paths = settledValue<any[]>(results, 1) || []
    const progress = settledValue<any>(results, 2) || { assessments: [], learning: [], tools: [] }
    const work = settledValue<any[]>(results, 3) || []
    const intros = settledValue<any[]>(results, 4) || []
    const comps = settledValue<any[]>(results, 5) || []
    const practice = settledValue<any[]>(results, 6) || []
    const invitations = settledValue<any[]>(results, 7) || []
    const notifications = settledValue<any[]>(results, 8) || []

    const assessments = Array.isArray(progress.assessments) ? progress.assessments : []
    const learning = Array.isArray(progress.learning) ? progress.learning : []
    const reviewed = assessments.filter((a: any) => a.state === 'evaluated').length
    const totalModules = paths.reduce((n, p) => n + (Array.isArray(p.modules) ? p.modules.length : 0), 0)
    const activeModules = paths.reduce((n, p) => n + (Array.isArray(p.modules) ? p.modules.filter((m: any) => m.state).length : 0), 0)
    const pendingIntros = intros.filter((i: any) => i.status === 'pending')

    const card = (title: string, body: string, actions: string) => `<div class="ml-live-card"><div class="ml-live-row"><p class="ml-live-section-title">${esc(title)}</p></div>${body}<div class="ml-live-actions">${actions}</div></div>`

    const introHtml = intros.length
      ? `<div class="ml-live-stack">${intros.map((i: any) => `
          <div class="ml-live-card">
            <div class="ml-live-row">
              <div><p class="ml-live-section-title">${esc(i.display_name || 'Organisation')}</p><p class="ml-live-muted">${esc(i.message || '')}</p></div>
              <span class="ml-live-pill ${i.status === 'accepted' ? 'ok' : i.status === 'declined' ? 'bad' : 'warn'}">${esc(i.status)}</span>
            </div>
            ${i.status === 'pending' ? `<div class="ml-live-actions">
              <button type="button" class="ml-live-btn" data-action="intro-respond" data-id="${esc(i.id)}" data-accept="true">Accept introduction</button>
              <button type="button" class="ml-live-btn alt" data-action="intro-respond" data-id="${esc(i.id)}" data-accept="false">Decline</button>
            </div>` : ''}
          </div>`).join('')}</div>`
      : `<div class="ml-live-empty">No introduction requests yet. When you accept an introduction, your email is shared with that organisation.</div>`

    const invitationHtml = invitations.length
      ? `<div class="ml-live-list">${invitations.map((i: any) => `
          <li><span><b>${esc(i.title || 'Assessment invitation')}</b> · ${esc(i.display_name || 'Organisation')} · accepted: ${i.accepted_at ? esc(fmtDate(i.accepted_at)) : 'no'}</span>
          ${!i.accepted_at ? `<button type="button" class="ml-live-btn alt" data-action="accept-invitation" data-id="${esc(i.id)}">Accept invitation</button>` : `<span class="ml-live-pill ok">Accepted</span>`}</li>`).join('')}</div>`
      : ''
    const notificationHtml = notifications.length
      ? `<div class="ml-live-list">${notifications.slice(0, 5).map((n: any) => `<li><span>${esc(n.title || n.type || n.kind || 'Notification')} ${n.body || n.message ? '· ' + esc(n.body || n.message) : ''}</span><span class="ml-live-muted">${esc(fmtDate(n.created_at || n.at))}</span></li>`).join('')}</div>`
      : `<div class="ml-live-empty">No notifications.</div>`

    const html = `
      ${liveHead('Talent workspace', `Welcome back, ${profile?.pseudonym || user.email}`, 'Your learning, practice, competition and work activity in one place.', `<div class="ml-live-actions"><button type="button" class="ml-live-btn alt" data-action="go" data-href="/workspace/settings">Account settings</button>${signOutButtonHtml()}</div>`)}
      <div class="ml-live-grid">
        ${card('Profile',
          `<p class="ml-live-muted">${esc(profile?.headline || 'No headline yet. Add one in your profile settings.')}</p>
           <div class="ml-live-row"><span class="ml-live-muted">Pseudonym: ${esc(profile?.pseudonym || '—')}</span><span class="ml-live-pill ${profile?.discoverable ? 'ok' : 'warn'}">${profile?.discoverable ? 'Discoverable' : 'Hidden from companies'}</span></div>`,
          `<button type="button" class="ml-live-btn alt" data-action="go" data-href="/workspace/profile">View profile</button><button type="button" class="ml-live-btn" data-action="go" data-href="/workspace/settings">Edit profile</button>`)}
        ${card('Learning',
          `<p class="ml-live-muted">${paths.length} learning paths · ${activeModules} of ${totalModules} modules started or assessed.</p>`,
          `<button type="button" class="ml-live-btn" data-action="go" data-href="/workspace/learn">Open Learn</button>`)}
        ${card('Practice',
          `<p class="ml-live-muted">${practice.length} practice assessments available. Attempts are scored against a published rubric.</p>`,
          `<button type="button" class="ml-live-btn" data-action="go" data-href="/workspace/practice">Open Practice</button>`)}
        ${card('Compete',
          `<p class="ml-live-muted">${comps.length} open challenge${comps.length === 1 ? '' : 's'} available to your account. Submissions are judged on the work itself.</p>`,
          `<button type="button" class="ml-live-btn" data-action="go" data-href="/workspace/compete">Open Compete</button>`)}
        ${card('My work',
          work.length ? `<div class="ml-live-list">${work.slice(0, 3).map((w: any) => `<li><span>${esc(w.title || 'Untitled')}</span><span class="ml-live-muted">v${esc(w.version ?? 1)}</span></li>`).join('')}</div>` : `<div class="ml-live-empty">No work items yet.</div>`,
          `<button type="button" class="ml-live-btn" data-action="go" data-href="/workspace/work">Open My work</button>`)}
        ${card('My progress',
          `<p class="ml-live-muted">${assessments.length} assessment attempt${assessments.length === 1 ? '' : 's'} · ${reviewed} evaluated · ${learning.length} learning module record${learning.length === 1 ? '' : 's'}.</p>`,
          `<button type="button" class="ml-live-btn" data-action="go" data-href="/workspace/progress">Open My progress</button>`)}
      </div>
      <div class="ml-live-card">
        <div class="ml-live-row"><p class="ml-live-section-title">Introductions</p><span class="ml-live-pill ${pendingIntros.length ? 'warn' : ''}">${pendingIntros.length} pending</span></div>
        ${introHtml}
      </div>
      ${invitationHtml ? `<div class="ml-live-card"><p class="ml-live-section-title">Assessment invitations</p>${invitationHtml}</div>` : ''}
      <div class="ml-live-card"><p class="ml-live-section-title">Recent notifications</p>${notificationHtml}</div>
      ${results.some((r) => r.status === 'rejected') ? `<div class="ml-live-error">Some dashboard sections could not be loaded: ${results.filter((r) => r.status === 'rejected').map((r: any) => esc(r.reason?.message || 'request failed')).join('; ')}</div>` : ''}
    `
    liveMain(root, html)
  }

  main.addEventListener('click', (event) => {
    const btn = (event.target as HTMLElement).closest?.('[data-action="go"]') as HTMLElement | null
    if (!btn) return
    navigate(btn.getAttribute('data-href') || '/workspace')
  }, { signal })
  main.addEventListener('click', (event) => {
    const btn = (event.target as HTMLElement).closest?.('[data-action="accept-invitation"]') as HTMLElement | null
    if (!btn) return
    void (async () => {
      try {
        await api.acceptAssessmentInvitation(btn.getAttribute('data-id')!)
        announce('Invitation accepted.')
        await load()
      } catch (err: any) {
        if (signal.aborted) return
        if (err?.status === 401) { authRequired(); return }
        announce(err?.message || 'Could not accept invitation.')
      }
    })()
  }, { signal })

  try {
    await load()
  } catch (err) {
    handleRouteError(root, err, bridge, () => signal.aborted)
  }
}

async function accountSettings(root: HTMLElement, user: User, bridge: ConnectAppBridge, signal: AbortSignal): Promise<void> {
  const { apiClient: api, announce, authRequired, signOut } = bridge
  const main = (root.querySelector('main') ?? root) as HTMLElement

  main.addEventListener('submit', (event) => {
    const form = event.target as HTMLElement
    if (!form.matches?.('[data-form="profile-settings"]')) return
    event.preventDefault()
    const data = new FormData(form as HTMLFormElement)
    const headline = String(data.get('headline') || '')
    const discoverable = String(data.get('discoverable') || 'false') === 'true'
    const interests = String(data.get('interests') || '').split(',').map((s) => s.trim()).filter(Boolean).slice(0, 10)
    void (async () => {
      try {
        if (headline.length > 160) throw new Error('Headline must be 160 characters or fewer.')
        await api.updateProfile({ headline, discoverable, interests })
        announce('Profile preferences saved.')
        await load()
      } catch (err: any) {
        if (signal.aborted) return
        if (err?.status === 401) { authRequired(); return }
        announce(err?.message || 'Could not save profile settings.')
      }
    })()
  }, { signal })

  main.addEventListener('click', (event) => {
    const btn = (event.target as HTMLElement).closest?.('[data-action]') as HTMLElement | null
    if (!btn) return
    const action = btn.getAttribute('data-action')
    if (action === 'signout') { signOut(); return }
    if (action === 'privacy-export') {
      void (async () => {
        try { await api.requestPrivacy('export'); announce('Data export request recorded.') }
        catch (err: any) { if (signal.aborted) return; if (err?.status === 401) { authRequired(); return } announce(err?.message || 'Export request failed.') }
      })()
    }
    if (action === 'privacy-delete') {
      bridge.open({
        title: 'Request account deletion',
        description: 'This records a deletion request with MeritLane. It does not immediately erase data without review.',
        action: 'Request deletion',
        submit: async () => {
          await api.requestPrivacy('delete')
          announce('Deletion request recorded.')
          return 'Deletion request recorded.'
        },
      }, btn)
    }
  }, { signal })

  async function load(): Promise<void> {
    const [profile, notifications] = await Promise.all([api.getProfile(), api.getNotifications().catch(() => null)])
    if (signal.aborted) return
    applyShellIdentity(root, { pseudonym: profile?.pseudonym, headline: profile?.headline, email: user.email })
    const interests = parseJson<string[]>(profile?.interests, [])
    const interestList = Array.isArray(interests) ? interests : []
    const notifHtml = Array.isArray(notifications) && notifications.length
      ? `<div class="ml-live-list">${notifications.slice(0, 10).map((n: any) => `<li><span>${esc(n.title || n.type || n.kind || 'Notification')}${n.body || n.message ? ' · ' + esc(n.body || n.message) : ''}</span><span class="ml-live-muted">${esc(fmtDate(n.created_at || n.at))}</span></li>`).join('')}</div>`
      : `<div class="ml-live-empty">No notifications yet.</div>`
    liveMain(root, `
      ${liveHead('Account settings', 'Your account', 'Profile details, privacy requests and how your record is shared.', signOutButtonHtml())}
      <div class="ml-live-grid two">
        <div class="ml-live-card">
          <p class="ml-live-section-title">Profile details</p>
          <form class="ml-live-form" data-form="profile-settings">
            <label class="ml-live-field">Headline<span class="ml-live-hint">Up to 160 characters. Shown to companies when you are discoverable.</span>
              <input class="ml-live-input" name="headline" maxlength="160" value="${esc(profile?.headline || '')}" /></label>
            <label class="ml-live-field">Interests<span class="ml-live-hint">Comma-separated, up to 10 interests</span>
              <input class="ml-live-input" name="interests" value="${esc(interestList.join(', '))}" /></label>
            <label class="ml-live-field">Discoverability
              <select class="ml-live-input" name="discoverable">
                <option value="true" ${profile?.discoverable ? 'selected' : ''}>Discoverable — companies can find my pseudonym and shared evidence</option>
                <option value="false" ${!profile?.discoverable ? 'selected' : ''}>Hidden — excluded from company discovery</option>
              </select></label>
            <div class="ml-live-actions"><button type="submit" class="ml-live-btn">Save changes</button></div>
          </form>
          <p class="ml-live-muted">Pseudonym, name, email and location are not editable through the current profile API. Your email is ${esc(user.email)}.</p>
        </div>
        <div class="ml-live-stack">
          <div class="ml-live-card">
            <p class="ml-live-section-title">Privacy</p>
            <p class="ml-live-muted">Request an export of your data or ask for your account to be deleted.</p>
            <div class="ml-live-actions">
              <button type="button" class="ml-live-btn alt" data-action="privacy-export">Request data export</button>
              <button type="button" class="ml-live-btn danger" data-action="privacy-delete">Request deletion</button>
            </div>
          </div>
          <div class="ml-live-card">
            <p class="ml-live-section-title">Notifications</p>
            ${notifHtml}
            <p class="ml-live-muted">Notification preference controls are not available in the current backend.</p>
          </div>
        </div>
      </div>
    `)
  }

  try {
    await load()
  } catch (err) {
    handleRouteError(root, err, bridge, () => signal.aborted)
  }
}

async function talentProfile(root: HTMLElement, user: User, bridge: ConnectAppBridge, signal: AbortSignal): Promise<void> {
  const { apiClient: api, announce, authRequired } = bridge
  const main = (root.querySelector('main') ?? root) as HTMLElement
  let profile: any = null
  let interests: string[] = []

  main.addEventListener('click', (event) => {
    const btn = (event.target as HTMLElement).closest?.('[data-action]') as HTMLElement | null
    if (!btn) return
    const action = btn.getAttribute('data-action')
    if (action === 'edit-profile') {
      bridge.open({
        title: 'Edit profile',
        description: 'These are the profile fields supported by the current backend.',
        fields: [
          { name: 'headline', label: 'Headline', value: profile?.headline || '', required: false, hint: 'Up to 160 characters' },
          { name: 'interests', label: 'Interests', value: interests.join(', '), required: false, hint: 'Comma-separated, up to 10 interests' },
          {
            name: 'discoverable', label: 'Discoverability', type: 'select', value: profile?.discoverable ? 'true' : 'false',
            options: [
              { value: 'true', label: 'Discoverable — companies can find my pseudonym' },
              { value: 'false', label: 'Hidden — excluded from company discovery' },
            ],
          },
        ],
        action: 'Save profile',
        submit: async (data) => {
          const headline = data.headline || ''
          if (headline.length > 160) throw new Error('Headline must be 160 characters or fewer.')
          const nextInterests = (data.interests || '').split(',').map((s) => s.trim()).filter(Boolean).slice(0, 10)
          await api.updateProfile({ headline, discoverable: data.discoverable === 'true', interests: nextInterests })
          announce('Profile updated.')
          await load()
        },
      }, btn)
    }
    if (action === 'share-profile') {
      const url = window.location.origin + '/workspace/profile'
      bridge.open({
        title: 'Share profile',
        description: 'This is your profile link on this MeritLane instance. Companies only see your discoverable pseudonym and work you choose to share.',
        lines: [url],
        actions: [{
          label: 'Copy link',
          onClick: async () => {
            try { await navigator.clipboard.writeText(url); return 'Profile link copied.' }
            catch { return 'Copy failed. Select the link above to copy it manually.' }
          },
        }],
      }, btn)
    }
  }, { signal })

  async function load(): Promise<void> {
    profile = await api.getProfile()
    if (signal.aborted) return
    applyShellIdentity(root, { pseudonym: profile?.pseudonym, headline: profile?.headline, email: user.email })
    interests = parseJson<string[]>(profile?.interests, [])
    if (!Array.isArray(interests)) interests = []
    const interestHtml = interests.length
      ? interests.map((i) => `<span class="ml-live-pill">${esc(i)}</span>`).join('')
      : `<span class="ml-live-muted">No interests added yet.</span>`
    liveMain(root, `
      ${liveHead('Profile', profile?.pseudonym || 'Your profile', 'A record of demonstrated ability. Nothing here is shared without your consent.', `<div class="ml-live-actions"><button type="button" class="ml-live-btn alt" data-action="share-profile">Share profile</button><button type="button" class="ml-live-btn" data-action="edit-profile">Edit profile</button></div>`)}
      <div class="ml-live-grid two">
        <div class="ml-live-card">
          <p class="ml-live-section-title">How companies see you</p>
          <div class="ml-live-row">
            <div class="ml-live-row" style="justify-content:flex-start">
              <span class="ml-live-pill" style="width:2.6rem;height:2.6rem;justify-content:center;border-radius:.7rem;font-size:.8rem">${esc(initialsFor(profile?.pseudonym || user.email))}</span>
              <div><p class="ml-live-section-title">${esc(profile?.pseudonym || 'Candidate')}</p><p class="ml-live-muted">${esc(profile?.headline || 'No headline yet.')}</p></div>
            </div>
            <span class="ml-live-pill ${profile?.discoverable ? 'ok' : 'warn'}">${profile?.discoverable ? 'Discoverable' : 'Hidden'}</span>
          </div>
          <div class="ml-live-row" style="justify-content:flex-start;gap:.4rem">${interestHtml}</div>
          <p class="ml-live-muted">Companies see your pseudonym, headline, interests and any work versions you explicitly share. Your email stays private until you accept an introduction.</p>
        </div>
        <div class="ml-live-card">
          <p class="ml-live-section-title">Profile details</p>
          <div class="ml-live-kv"><span>Pseudonym</span><span>${esc(profile?.pseudonym || '—')}</span></div>
          <div class="ml-live-kv"><span>Discoverable</span><span>${profile?.discoverable ? 'Yes' : 'No'}</span></div>
          <div class="ml-live-kv"><span>Headline</span><span>${esc(profile?.headline || '—')}</span></div>
          <div class="ml-live-kv"><span>Email (private)</span><span>${esc(user.email)}</span></div>
          <p class="ml-live-muted">Portfolio evidence lives in <button type="button" class="ml-live-btn alt" data-action="go" data-href="/workspace/work" style="min-height:1.8rem;padding:.2rem .5rem">My work</button>.</p>
        </div>
      </div>
    `)
  }

  main.addEventListener('click', (event) => {
    const btn = (event.target as HTMLElement).closest?.('[data-action="go"]') as HTMLElement | null
    if (btn) bridge.navigate(btn.getAttribute('data-href') || '/workspace/work')
  }, { signal })

  try {
    await load()
  } catch (err) {
    if (signal.aborted) return
    if (authErrorOf([{ status: 'rejected', reason: err }])) { authRequired(); return }
    handleRouteError(root, err, bridge, () => signal.aborted)
  }
}

function initialsFor(name: string): string {
  const parts = String(name || '').trim().split(/[\s._-]+/).filter(Boolean)
  if (!parts.length) return 'ML'
  return (parts[0][0] + (parts[1]?.[0] ?? '')).toUpperCase().slice(0, 2)
}

async function myWork(root: HTMLElement, user: User, bridge: ConnectAppBridge, signal: AbortSignal): Promise<void> {
  const { apiClient: api, announce, authRequired, open } = bridge
  const main = (root.querySelector('main') ?? root) as HTMLElement
  let search = ''
  let searchTimer: number | undefined

  function renderShell(): void {
    liveMain(root, `
      ${liveHead('My work', 'Portfolio', 'Save your work privately, then choose which samples to show recruiters.', `<div class="ml-live-actions"><button type="button" class="ml-live-btn" data-action="add-work">Add work</button><button type="button" class="ml-live-btn alt" data-action="export-data">Export data</button></div>`)}
      <details class="ml-live-card" data-public>
        <summary style="cursor:pointer;font-weight:650">Share a portfolio on LinkedIn or with recruiters</summary>
        <p>Choose up to six documents or saved practice samples. Preview the exact text first. Formal assessments, SQL answers and recordings stay private. Remove personal or confidential details first.</p>
        <div data-current></div>
        <label class="ml-live-field">Public name or alias<input class="ml-live-input" maxlength="100" data-byline></label>
        <div data-options></div>
        <label><input type="checkbox" data-consent> Anyone with the link may read, copy and forward these exact samples and my public name. I have permission to share them.</label>
        <p>Publishing replaces your previous link. Later edits stay private. Revoking stops new access but cannot recall copies.</p>
        <button type="button" class="ml-live-btn" data-publish>Publish selected samples</button>
        <p role="status" data-result></p>
      </details>
      <div class="ml-live-card">
        <label class="ml-live-field">Search your work<input class="ml-live-input" data-work-search placeholder="Search titles, folders and tags" value="${esc(search)}" /></label>
      </div>
      <div class="ml-live-stack" data-work-list><div class="ml-live-empty">Loading work items…</div></div>
    `)
  }

  const wirePortfolio = () => {
    const panel = main.querySelector<HTMLDetailsElement>('[data-public]')!
    const current = panel.querySelector<HTMLElement>('[data-current]')!
    const result = panel.querySelector<HTMLElement>('[data-result]')!
    const options = panel.querySelector<HTMLElement>('[data-options]')!
    const name = panel.querySelector<HTMLInputElement>('[data-byline]')!
    const consent = panel.querySelector<HTMLInputElement>('[data-consent]')!
    const publish = panel.querySelector<HTMLButtonElement>('[data-publish]')!
    function show(data: any) {
      current.replaceChildren()
      if (!data.token) return
      name.value = data.byline
      const summary = data.samples?.map((s:any)=>esc(s.title)+' (v'+esc(s.version)+')').join(' / ')
      const url = location.origin + '/portfolio.html#' + data.token
      current.innerHTML = `<p data-live-samples>${summary ? "Shared now: "+summary : "No visible samples. Revoke this link or publish a new selection."}</p><div class="ml-live-actions"><a class="ml-live-btn alt" target="_blank" rel="noopener" href="${esc(url)}">View portfolio</a>
        <button type="button" class="ml-live-btn alt" data-copy>Copy link</button>
        <button type="button" class="ml-live-btn danger" data-stop>Revoke link</button></div>
        <input class="ml-live-input" aria-label="Portfolio link" readonly value="${esc(url)}">`
      current.querySelector('[data-copy]')!.addEventListener('click', async () => {
        try { await navigator.clipboard.writeText(url); result.textContent = 'Link copied. Paste it into LinkedIn or a message.' }
        catch { current.querySelector('input')!.select(); result.textContent = 'Copy the selected link manually.' }
      })
      current.querySelector('[data-stop]')!.addEventListener('click', () => save({action:'revoke'}))
    }
    async function save(body: object, selectedSamples: any[] = []) {
      if (panel.hasAttribute('aria-busy')) return
      panel.setAttribute('aria-busy','true')
      try {
        const data = await api.portfolio(body)
        show(data.token ? {...data,samples:selectedSamples} : data)
        consent.checked = false
        result.textContent = data.token ? 'Portfolio published. Your new link is above.' : 'Link revoked.'
      } catch (err) { handleWorkError(err) }
      finally { panel.removeAttribute('aria-busy') }
    }
    options.onchange = () => { consent.checked = false }
    name.oninput = () => { consent.checked = false }
    panel.ontoggle = async () => {
      if (!panel.open || panel.hasAttribute('aria-busy')) return
      panel.setAttribute('aria-busy','true')
      publish.disabled = true
      consent.checked = false
      result.textContent = 'Loading samples…'
      try {
        show(await api.portfolio())
        const items = (await api.listWork('')).filter((w:any)=>!w.source_type || w.source_type==='practice')
        options.replaceChildren()
        for (const w of items) {
          const row = document.createElement('div')
          row.innerHTML = `<label><input type="checkbox" disabled> ${esc(w.title)} · v${esc(w.version)}</label>
            <button type="button" class="ml-live-btn alt">Preview sample</button><pre style="white-space:pre-wrap;overflow-wrap:anywhere;max-height:16rem;overflow:auto"></pre>`
          const input = row.querySelector('input')!
          if (w.source_type==='practice' && w.version===1) row.append('The original practice title and submission date will appear with this sample.')
          row.querySelector('button')!.onclick = async () => {
            try {
              const v = (await api.getWork(w.id)).versions.find((x:any)=>x.id===w.version_id)
              row.querySelector('pre')!.textContent = v.content
              input.disabled = !v.content.trim()
            } catch (err) { handleWorkError(err) }
          }
          options.append(row)
        }
        result.textContent = items.length ? 'Preview a sample to enable selection.' : 'Use Add work to create your first document.'
        publish.disabled = !items.length
        publish.onclick = () => {
          const selected = items.filter((_:any,i:number)=>options.children[i].querySelector('input')!.checked)
          if (!consent.checked || !name.value.trim() || !selected.length || selected.length>6) {
            result.textContent = 'Enter a public name, select one to six samples and confirm permission.'
            return
          }
          void save({action:'publish',byline:name.value,consent:'public-samples-v1',
            items:selected.map((w:any)=>({versionId:w.version_id,title:w.title}))}, selected)
        }
      } catch (err) { result.textContent = 'Could not load samples. Reopen to retry.'; handleWorkError(err) }
      finally { panel.removeAttribute('aria-busy') }
    }
  }
  async function loadList(): Promise<void> {
    const items = await api.listWork(search)
    if (signal.aborted) return
    const list = main.querySelector('[data-work-list]')
    if (!list) return
    const rows = Array.isArray(items) ? items : []
    if (!rows.length) {
      list.innerHTML = `<div class="ml-live-empty">${search ? 'No work items match your search.' : 'No work items yet. Add an artefact to start building your portfolio.'}</div>`
      return
    }
    list.innerHTML = rows.map((w: any) => {
      const tags = parseJson<string[]>(w.tags, [])
      const tagHtml = (Array.isArray(tags) ? tags : []).map((t) => `<span class="ml-live-tag">${esc(t)}</span>`).join('')
      return `<div class="ml-live-card">
        <div class="ml-live-row">
          <div>
            <p class="ml-live-section-title">${esc(w.title || 'Untitled')}</p>
            <p class="ml-live-muted">v${esc(w.version ?? 1)} · ${esc(w.kind || 'document')}${w.folder ? ' · ' + esc(w.folder) : ''} · updated ${esc(fmtDate(w.updated_at))}</p>
            ${tagHtml ? `<div class="ml-live-row" style="justify-content:flex-start;gap:.35rem;margin-top:.35rem">${tagHtml}</div>` : ''}
          </div>
          <div class="ml-live-actions">
            <button type="button" class="ml-live-btn alt" data-action="view-work" data-id="${esc(w.id)}">View</button>
            <button type="button" class="ml-live-btn alt" data-action="edit-work" data-id="${esc(w.id)}">Edit</button>
            <button type="button" class="ml-live-btn alt" data-action="share-work" data-id="${esc(w.id)}">Share</button>
            <button type="button" class="ml-live-btn danger" data-action="delete-work" data-id="${esc(w.id)}">Delete</button>
          </div>
        </div>
      </div>`
    }).join('')
  }

  main.addEventListener('input', (event) => {
    const target = event.target as HTMLInputElement
    if (!target.matches?.('[data-work-search]')) return
    search = target.value
    window.clearTimeout(searchTimer)
    searchTimer = window.setTimeout(() => { void loadList().catch((err) => handleWorkError(err)) }, 250)
  }, { signal })

  function handleWorkError(err: any): void {
    if (signal.aborted) return
    if (err?.status === 401) { authRequired(); return }
    announce(err?.message || 'Request failed.')
  }

  main.addEventListener('click', (event) => {
    const btn = (event.target as HTMLElement).closest?.('[data-action]') as HTMLElement | null
    if (!btn) return
    const action = btn.getAttribute('data-action')
    const id = btn.getAttribute('data-id') || ''
    if (action === 'add-work') {
      open({
        title: 'Add work',
        description: 'Create a private work artefact. Only versions you explicitly share are visible to a company.',
        fields: [
          { name: 'title', label: 'Title' },
          { name: 'kind', label: 'Kind', type: 'select', value: 'document', options: [
            { value: 'document', label: 'Document' }, { value: 'email', label: 'Email' }, { value: 'sequence', label: 'Sequence' },
            { value: 'research', label: 'Research brief' }, { value: 'call_notes', label: 'Call notes' }, { value: 'automation', label: 'Automation' },
            { value: 'playbook', label: 'Playbook' }, { value: 'other', label: 'Other' },
          ] },
          { name: 'folder', label: 'Folder', required: false, hint: 'Optional, up to 100 characters' },
          { name: 'tags', label: 'Tags', required: false, hint: 'Comma-separated, up to 20 tags' },
          { name: 'content', label: 'Content', multiline: true, hint: 'Up to 180,000 characters' },
        ],
        action: 'Save work',
        submit: async (data) => {
          const tags = (data.tags || '').split(',').map((s) => s.trim()).filter(Boolean).slice(0, 20)
          await api.createWork({
            title: (data.title || '').trim(), kind: data.kind || 'document', content: data.content || '',
            folder: (data.folder || '').trim(), tags,
          })
          announce('Work saved.')
          await loadList()
          return 'Work item saved.'
        },
      }, btn)
      return
    }
    if (action === 'export-data') {
      void (async () => {
        try { await api.requestPrivacy('export'); announce('Data export request recorded.') }
        catch (err: any) { handleWorkError(err) }
      })()
      return
    }
    if (action === 'view-work') {
      void (async () => {
        try {
          const detail = await api.getWork(id)
          if (signal.aborted) return
          const item = detail.item || {}
          const versions = Array.isArray(detail.versions) ? detail.versions : []
          const shares = Array.isArray(detail.shares) ? detail.shares : []
          open({
            title: item.title || 'Work item',
            description: `Version ${item.version ?? '—'} · ${item.kind || 'document'}${item.folder ? ' · ' + item.folder : ''}`,
            content: item.content ?? latestContent(versions),
            lines: [
              `Versions: ${versions.map((v: any) => `v${v.version}`).join(', ') || '—'}`,
              `Shares: ${shares.map((s: any) => `${s.org_id} (${s.revoked_at ? 'revoked' : 'active'})`).join(', ') || 'none'}`,
            ],
            actions: [{
              label: 'Close',
              variant: 'alt',
              close: true,
              onClick: () => undefined,
            }],
          }, btn)
        } catch (err: any) { handleWorkError(err) }
      })()
      return
    }
    if (action === 'edit-work') {
      void (async () => {
        try {
          const detail = await api.getWork(id)
          if (signal.aborted) return
          const item = detail.item || {}
          const tags = parseJson<string[]>(item.tags, [])
          open({
            title: 'Edit ' + (item.title || 'work item'),
            description: 'Saving changes creates a new immutable version of this work item.',
            fields: [
              { name: 'title', label: 'Title', value: item.title || '' },
              { name: 'folder', label: 'Folder', value: item.folder || '', required: false },
              { name: 'tags', label: 'Tags', value: (Array.isArray(tags) ? tags : []).join(', '), required: false, hint: 'Comma-separated, up to 20 tags' },
              { name: 'content', label: 'Content', multiline: true, value: latestContent(detail.versions) },
            ],
            action: 'Save new version',
            submit: async (data) => {
              const nextTags = (data.tags || '').split(',').map((s) => s.trim()).filter(Boolean).slice(0, 20)
              await api.editWork(id, {
                title: (data.title || '').trim(), folder: (data.folder || '').trim(), tags: nextTags, content: data.content || '',
              })
              announce('Work item updated.')
              const panel = main.querySelector<HTMLDetailsElement>('[data-public]')
              if (panel) panel.open = false
              await loadList()
              return 'New version saved.'
            },
          }, btn)
        } catch (err: any) { handleWorkError(err) }
      })()
      return
    }
    if (action === 'share-work') {
      void (async () => {
        try {
          const [detail, linkedOrgs, shareableOrgs] = await Promise.all([api.getWork(id), api.getOrganizations(), api.getShareableOrganizations()])
          if (signal.aborted) return
          const item = detail.item || {}
          const versions = Array.isArray(detail.versions) ? detail.versions : []
          const shares = Array.isArray(detail.shares) ? detail.shares : []
          const orgList = [...new Map([...(Array.isArray(linkedOrgs) ? linkedOrgs : []), ...(Array.isArray(shareableOrgs) ? shareableOrgs : [])].map((org: any) => [org.id, org])).values()]
          if (!orgList.length || !versions.length) {
            announce(!orgList.length
              ? 'No verified company can receive a share yet. Your work stays private until a company completes verification.'
              : 'No version is available to share.')
            return
          }
          const activeShares = shares.filter((s: any) => !s.revoked_at)
          open({
            title: 'Share ' + (item.title || 'work item'),
            description: 'Sharing grants one organisation access to an exact version of this work item with recorded consent.',
            lines: activeShares.length
              ? activeShares.map((s: any) => `Active share: ${orgList.find((o: any) => o.id === s.org_id)?.display_name || s.org_id} · version ${versions.find((v: any) => v.id === s.version_id)?.version ?? '—'} · created ${fmtDate(s.created_at)}`)
              : ['No active shares for this item.'],
            fields: [
              { name: 'orgId', label: 'Organisation', type: 'select', options: orgList.map((o: any) => ({ value: o.id, label: o.display_name })) },
              { name: 'versionId', label: 'Version', type: 'select', options: versions.map((v: any) => ({ value: v.id, label: `Version ${v.version}` })) },
              { name: 'consentVersion', label: 'Consent version', value: 'v1', hint: 'Recorded with the share, e.g. v1' },
            ],
            action: 'Share version',
            confirmation: 'Work version shared.',
            submit: async (data) => {
              await api.shareWork(id, { orgId: data.orgId, versionId: data.versionId, consentVersion: (data.consentVersion || '').trim() })
              announce('Work version shared.')
              await loadList()
            },
            actions: activeShares.map((s: any) => ({
              label: `Revoke share (${orgList.find((o: any) => o.id === s.org_id)?.display_name || String(s.org_id).slice(0, 8)})`,
              variant: 'danger' as const,
              onClick: async () => {
                await api.revokeShare(s.id)
                announce('Share revoked.')
                await loadList()
                return 'Share revoked.'
              },
            })),
          }, btn)
        } catch (err: any) { handleWorkError(err) }
      })()
      return
    }
    if (action === 'delete-work') {
      void (async () => {
        try {
          const detail = await api.getWork(id)
          if (signal.aborted) return
          const item = detail.item || {}
          open({
            title: 'Delete ' + (item.title || 'work item'),
            description: 'Deleting removes the item from your portfolio and revokes its active shares. This cannot be undone.',
            action: 'Delete work item',
            submit: async () => {
              await api.deleteWork(id)
              announce('Work item deleted.')
              await loadList()
              return 'Work item deleted.'
            },
          }, btn)
        } catch (err: any) { handleWorkError(err) }
      })()
    }
  }, { signal })

  try {
    renderShell()
    wirePortfolio()
    await loadList()
  } catch (err: any) {
    if (signal.aborted) return
    if (err?.status === 401) { authRequired(); return }
    handleRouteError(root, err, bridge, () => signal.aborted)
  }
}

function latestContent(versions: any[]): string {
  if (!Array.isArray(versions) || !versions.length) return ''
  return String(versions[0]?.content ?? '')
}

async function myProgress(root: HTMLElement, user: User, bridge: ConnectAppBridge, signal: AbortSignal): Promise<void> {
  const { apiClient: api, authRequired } = bridge
  try {
    const progress = await api.getProgress()
    if (signal.aborted) return
    const assessments = Array.isArray(progress?.assessments) ? progress.assessments : []
    const learning = Array.isArray(progress?.learning) ? progress.learning : []
    const tools = Array.isArray(progress?.tools) ? progress.tools : []
    const evaluated = assessments.filter((a: any) => a.state === 'evaluated')
    const bestScore = evaluated.reduce((best: number | null, a: any) => (typeof a.score === 'number' && (best === null || a.score > best) ? a.score : best), null)

    const assessHtml = assessments.length
      ? `<div class="ml-live-table-wrap"><table class="ml-live-table"><thead><tr><th>Track</th><th>Level</th><th>Mode</th><th>State</th><th>Score</th><th>Status</th><th>Result date</th></tr></thead><tbody>
          ${assessments.map((a: any) => `<tr>
            <td>${esc(a.track || '—')}</td><td>${esc(a.level ?? '—')}</td><td>${esc(a.mode || 'historical')}</td>
            <td><span class="ml-live-pill">${esc(a.state || 'unknown')}</span></td>
            <td>${a.score !== null && a.score !== undefined ? esc(Number(a.score).toFixed(2)) : '—'}</td>
            <td>${esc(a.status || '—')}</td><td>${esc(fmtDate(a.result_date))}</td>
          </tr>`).join('')}
        </tbody></table></div>`
      : `<div class="ml-live-empty">No assessment attempts yet. Start a practice assessment to record your first attempt.</div>`

    const learningHtml = learning.length
      ? `<div class="ml-live-list">${learning.map((l: any) => `<li><span>${esc(l.title || l.module_id || 'Learning module')}</span><span class="ml-live-pill ${l.state === 'assessed' ? 'ok' : 'warn'}">${esc(l.state || 'started')}</span></li>`).join('')}</div>`
      : `<div class="ml-live-empty">No learning activity yet.</div>`

    const toolsHtml = tools.length
      ? `<div class="ml-live-list">${tools.map((t: any) => `<li><span>${esc(t.name || t.tool_id || 'Tool')}</span><span class="ml-live-pill">${esc(t.state || 'not started')}</span></li>`).join('')}</div>`
      : `<div class="ml-live-empty">No tool proficiency records yet.</div>`

    liveMain(root, `
      ${liveHead('My progress', 'Development overview', 'How your learning, practice and competition work add up over time.')}
      <div class="ml-live-grid">
        <div class="ml-live-card"><p class="ml-live-muted">Assessment attempts</p><p class="ml-live-title" style="font-size:1.8rem">${assessments.length}</p></div>
        <div class="ml-live-card"><p class="ml-live-muted">Evaluated attempts</p><p class="ml-live-title" style="font-size:1.8rem">${evaluated.length}</p></div>
        <div class="ml-live-card"><p class="ml-live-muted">Best recorded score</p><p class="ml-live-title" style="font-size:1.8rem">${bestScore !== null ? esc(bestScore.toFixed(2)) : '—'}</p></div>
        <div class="ml-live-card"><p class="ml-live-muted">Learning records</p><p class="ml-live-title" style="font-size:1.8rem">${learning.length}</p></div>
      </div>
      <div class="ml-live-card"><p class="ml-live-section-title">Assessments</p>${assessHtml}</div>
      <div class="ml-live-grid two">
        <div class="ml-live-card"><p class="ml-live-section-title">Learning</p>${learningHtml}</div>
        <div class="ml-live-card"><p class="ml-live-section-title">Tools</p>${toolsHtml}</div>
      </div>
    `)
  } catch (err) {
    handleRouteError(root, err, bridge, () => signal.aborted)
  }
}
