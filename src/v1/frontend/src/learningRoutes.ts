import {mountIndustry} from './industry'
import type { ConnectAppBridge, User } from './types'
import {
  esc, fmtDate, handleRouteError, liveErrorBox, liveHead, liveMain, newIdempotencyKey, parseJson, slugify,
} from './live'

export async function runLearningRoute(
  root: HTMLElement,
  path: string,
  user: User,
  bridge: ConnectAppBridge,
  signal: AbortSignal,
): Promise<boolean> {
  if (path === '/workspace/learn') { await learnOverview(root, bridge, signal); return true }
  if (/^\/workspace\/learn\/[^/]+$/.test(path)) { await learnDetail(root, path, bridge, signal); return true }
  if (path === '/workspace/practice') { await practiceOverview(root, bridge, signal); return true }
  if (/^\/workspace\/practice\/[^/]+$/.test(path)) { await practiceDetail(root, path, bridge, signal); return true }
  if (path === '/workspace/compete') { await competeOverview(root, bridge, signal); return true }
  if (/^\/workspace\/compete\/[^/]+$/.test(path)) { await competeDetail(root, path, bridge, signal); return true }
  return false
}

/* ━━━ Learning ━━━ */

function moduleStatePill(state: unknown): string {
  const label = state ? String(state) : 'not started'
  const cls = label === 'assessed' ? 'ok' : label === 'practised' || label === 'learning' ? 'warn' : ''
  return `<span class="ml-live-pill ${cls}">${esc(label)}</span>`
}

async function learnOverview(root: HTMLElement, bridge: ConnectAppBridge, signal: AbortSignal): Promise<void> {
  const { apiClient: api } = bridge
  const main = (root.querySelector('main') ?? root) as HTMLElement
  main.addEventListener('click', (event) => {
    const btn = (event.target as HTMLElement).closest?.('[data-action="open-path"]') as HTMLElement | null
    if (!btn) return
    bridge.navigate('/workspace/learn/' + encodeURIComponent(btn.getAttribute('data-path') || ''))
  }, { signal })
  try {
    const paths = await api.getLearn()
    if (signal.aborted) return
    const list = Array.isArray(paths) ? paths : []
    const cards = list.length ? list.map((p: any) => {
      const modules = Array.isArray(p.modules) ? p.modules : []
      const assessed = modules.filter((m: any) => m.state === 'assessed' || m.state === 'practised' || m.state === 'learning').length
      return `<div class="ml-live-card">
        <div class="ml-live-row">
          <div>
            <p class="ml-live-section-title">${esc(p.title || p.id || 'Learning path')}</p>
            <p class="ml-live-muted">Track: ${esc(p.track || p.id)} · ${modules.length} modules · ${assessed} started or assessed${p.beginner ? ' · Beginner guide' : ''}</p>
          </div>
          <button type="button" class="ml-live-btn" data-action="open-path" data-path="${esc(p.id)}">Open path</button>
        </div>
        <div class="ml-live-list">
          ${modules.slice(0, 5).map((m: any) => `<li><span>${esc(m.title || m.id)}</span>${moduleStatePill(m.state)}</li>`).join('')}
          ${modules.length > 5 ? `<li><span class="ml-live-muted">+ ${modules.length - 5} more modules</span></li>` : ''}
        </div>
      </div>`
    }).join('') : `<div class="ml-live-empty">No learning paths are available.</div>`
    liveMain(root, `
      ${liveHead('Learn', 'Learning paths', 'Structured paths with lessons, objective exercises and recorded evidence. Pick up where you stopped.')}
      <div class="ml-live-grid two">${cards}</div>
      <section data-industry class="ml-live-stack">
        <div class="ml-live-row"><h2>Learn from the Best</h2>
          <label>Track <select class="ml-live-input" aria-label="Industry track"><option value="sdr">SDR</option><option value="gtm">GTM Engineering</option></select></label>
        </div>
        <div data-feed aria-live="polite" class="ml-live-stack"></div>
      </section>
    `)
    mountIndustry(main,list,signal)
  } catch (err) {
    handleRouteError(root, err, bridge, () => signal.aborted)
  }
}

const LEARN_ALIASES: Record<string, string> = {
  'sdr-foundations': 'sdr',
  'gtm-engineering': 'gtm',
  'beginner': 'beginner',
}

async function learnDetail(root: HTMLElement, path: string, bridge: ConnectAppBridge, signal: AbortSignal): Promise<void> {
  const { apiClient: api, announce, open } = bridge
  const main = (root.querySelector('main') ?? root) as HTMLElement
  const rawId = decodeURIComponent(path.split('/')[3] || '')
  let requestedLesson = new URLSearchParams(location.search).get('lesson')
  let paths: any[] = []
  let target: any = null

  main.addEventListener('click', (event) => {
    const btn = (event.target as HTMLElement).closest?.('[data-action]') as HTMLElement | null
    if (!btn) return
    const action = btn.getAttribute('data-action')
    if (action === 'back-learn') { bridge.navigate('/workspace/learn'); return }
    if (action === 'apply-lesson') {
      void api.getPractice().then((cases:any[]) => {
        if (signal.aborted) return
        const first = cases.find(c=>c.track===target.id && Number(c.level)===1)
        bridge.navigate(first ? '/workspace/practice/'+encodeURIComponent(first.id) : '/workspace/practice')
      }).catch(()=>announce('Could not load practice. Try again.'))
      return
    }
    if (action === 'open-path') { bridge.navigate('/workspace/learn/' + encodeURIComponent(btn.getAttribute('data-path') || '')); return }
    if (action === 'open-lesson') {
      const moduleId = btn.getAttribute('data-module') || ''
      const moduleTitle = btn.getAttribute('data-title') || moduleId
      void (async () => {
        try {
          const lesson = await api.getLesson(moduleId)
          if (signal.aborted) return
          open({
            title: lesson.title || moduleTitle,
            description: lesson.lesson || '',
            fields: [{
              name: 'answer', label: lesson.assignment || 'Your answer', multiline: true,
              required: false, hint: 'Objective exercise: enter a number, a word, or a comma-separated set depending on the question. You can mark the module started first.',
            }],
            action: 'Submit answer',
            submit: async (data) => {
              const answer = data.answer ?? ''
              if (!answer.trim()) throw new Error('Enter an answer before submitting.')
              const res = await api.submitLearn(moduleId, answer)
              announce('Answer recorded.')
              await load()
              return `Score: ${res.score}/10. ${res.feedback || ''} Evidence ID: ${res.evidenceId}`
            },
            actions: [{
              label: 'Mark module started',
              variant: 'alt',
              onClick: async () => {
                await api.startLearn(moduleId)
                announce('Module started.')
                await load()
                return 'Module marked as started.'
              },
            }],
          }, btn)
        } catch (err: any) {
          if (signal.aborted) return
          if (err?.status === 401) { bridge.authRequired(); return }
          announce(err?.message || 'Could not open lesson.')
        }
      })()
    }
  }, { signal })

  async function load(): Promise<void> {
    paths = await api.getLearn()
    if (signal.aborted) return
    const list = Array.isArray(paths) ? paths : []
    target = list.find((p: any) => p.id === rawId) || list.find((p: any) => p.id === LEARN_ALIASES[rawId]) || null
    if (!target) {
      liveMain(root, `
        ${liveHead('Learn', 'Learning path unavailable', `"${rawId}" is not one of the current learning paths. Choose an available path below.`)}
        <div class="ml-live-stack">
          ${list.map((p: any) => `<div class="ml-live-card"><div class="ml-live-row"><div><p class="ml-live-section-title">${esc(p.title || p.id)}</p><p class="ml-live-muted">Track: ${esc(p.track || p.id)} · ${(p.modules || []).length} modules</p></div><button type="button" class="ml-live-btn" data-action="open-path" data-path="${esc(p.id)}">Open path</button></div></div>`).join('') || '<div class="ml-live-empty">No learning paths are available.</div>'}
        </div>
      `)
      return
    }
    const modules = Array.isArray(target.modules) ? target.modules : []
    const done = modules.filter((m: any) => m.state === 'assessed' || m.state === 'practised').length
    liveMain(root, `
      ${liveHead(target.beginner ? 'Beginner guide' : 'Learning path', target.title || target.id, `${esc(target.track || target.id)} track · ${modules.length} modules · ${done} practised or assessed`, `<button type="button" class="ml-live-btn alt" data-action="back-learn">All learning paths</button>`)}
      ${done && ['gtm','sdr'].includes(target.id) ? `<div class="ml-live-card"><p>${target.id==='gtm'?'Build an outbound workflow and explain your safeguards.':'Choose target accounts and write a handoff for your team.'} After evaluation, save a private sample to My Work.</p><button type="button" class="ml-live-btn" data-action="apply-lesson">Apply in practice</button></div>` : ''}
      ${rawId !== target.id ? `<div class="ml-live-success">Opened the live "${esc(target.title || target.id)}" path. Legacy path addresses now map to the current catalogue.</div>` : ''}
      <div class="ml-live-stack">
        ${modules.length ? modules.map((m: any) => `
          <div class="ml-live-card">
            <div class="ml-live-row">
              <div><p class="ml-live-section-title">${esc(m.position ?? '')}${m.position ? '. ' : ''}${esc(m.title || m.id)}</p><p class="ml-live-muted">Module ID: ${esc(m.id)}</p></div>
              <div class="ml-live-actions">${moduleStatePill(m.state)}<button type="button" class="ml-live-btn" data-action="open-lesson" data-module="${esc(m.id)}" data-title="${esc(m.title || m.id)}">Open lesson</button></div>
            </div>
          </div>`).join('') : `<div class="ml-live-empty">This path has no modules yet.</div>`}
      </div>
    `)
    if(requestedLesson) {
      const lesson=Array.from(main.querySelectorAll<HTMLButtonElement>('[data-module]')).find(b=>b.dataset.module===requestedLesson)
      requestedLesson=null
      lesson?.click()
    }
  }

  try {
    await load()
  } catch (err) {
    handleRouteError(root, err, bridge, () => signal.aborted)
  }
}

/* ━━━ Practice ━━━ */

async function practiceOverview(root: HTMLElement, bridge: ConnectAppBridge, signal: AbortSignal): Promise<void> {
  const { apiClient: api } = bridge
  const main = (root.querySelector('main') ?? root) as HTMLElement
  main.addEventListener('click', (event) => {
    const btn = (event.target as HTMLElement).closest?.('[data-action="open-scenario"]') as HTMLElement | null
    if (!btn) return
    bridge.navigate('/workspace/practice/' + encodeURIComponent(btn.getAttribute('data-scenario') || ''))
  }, { signal })
  try {
    const [items, invitations] = await Promise.all([
      api.getPractice(),
      api.getCandidateInvitations().catch(() => []),
    ])
    if (signal.aborted) return
    const list = Array.isArray(items) ? items : []
    const invites = (Array.isArray(invitations) ? invitations : []).filter((i: any) => i.accepted_at)
    const cards = list.length ? list.map((item: any) => {
      const brief = parseJson<any>(item.candidate_brief, {})
      return `<div class="ml-live-card">
        <div class="ml-live-row">
          <div>
            <p class="ml-live-section-title">${esc(item.title || 'Practice assessment')}</p>
            <p class="ml-live-muted">${esc(String(item.track || '').toUpperCase())} · Level ${esc(item.level ?? '—')} · ${esc(brief.minutes ?? '—')} minutes · v${esc(item.version ?? 1)}</p>
          </div>
          <span class="ml-live-pill">${esc(item.track || 'assessment')}</span>
        </div>
        <p class="ml-live-muted">${esc(brief.description || 'Open this assessment to see its brief and tasks.')}</p>
        <div class="ml-live-actions"><button type="button" class="ml-live-btn" data-action="open-scenario" data-scenario="${esc(item.id)}">Open assessment</button></div>
      </div>`
    }).join('') : `<div class="ml-live-empty">No practice assessments are available in the current catalogue.</div>`
    const inviteHtml = invites.length
      ? `<div class="ml-live-card">
          <p class="ml-live-section-title">Invited company assessments</p>
          <p class="ml-live-muted">You accepted these assessment invitations. Each runs as a formal attempt against the company's rubric.</p>
          <div class="ml-live-stack">
            ${invites.map((i: any) => `<div class="ml-live-row"><div><p class="ml-live-section-title" style="font-size:.92rem">${esc(i.title || 'Company assessment')}</p><p class="ml-live-muted">${esc(i.display_name || 'Organisation')} · expires ${esc(fmtDate(i.expires_at))}</p></div><button type="button" class="ml-live-btn" data-action="open-scenario" data-scenario="${esc(i.scenario_id)}">Open assessment</button></div>`).join('')}
          </div>
        </div>`
      : ''
    liveMain(root, `
      ${liveHead('Practice', 'Practical assessments', 'Short, realistic briefs scored against a published rubric. Attempts are unlimited; each submission is frozen for scoring.')}
      ${inviteHtml}
      <div class="ml-live-grid two">${cards}</div>
    `)
  } catch (err) {
    handleRouteError(root, err, bridge, () => signal.aborted)
  }
}

async function practiceDetail(root: HTMLElement, path: string, bridge: ConnectAppBridge, signal: AbortSignal): Promise<void> {
  const { apiClient: api, announce, authRequired } = bridge
  const main = (root.querySelector('main') ?? root) as HTMLElement
  const rawId = decodeURIComponent(path.split('/')[3] || '')
  let items: any[] = []
  let scenario: any = null
  let attemptData: any = null
  let evaluation: any = null
  let busy = false

  function fail(err: any): void {
    if (signal.aborted) return
    if (err?.status === 401) { authRequired(); return }
    announce(err?.message || 'Request failed.')
  }

  main.addEventListener('click', (event) => {
    const btn = (event.target as HTMLElement).closest?.('[data-action]') as HTMLElement | null
    if (!btn) return
    const action = btn.getAttribute('data-action')
    if (action === 'back-practice') { bridge.navigate('/workspace/practice'); return }
    if (action === 'open-scenario') { bridge.navigate('/workspace/practice/' + encodeURIComponent(btn.getAttribute('data-scenario') || '')); return }
    if (busy) return
    if (action === 'save-sample') {
      busy = true
      void api.savePractice(attemptData.attempt.id).then(()=>{
        if (!signal.aborted) bridge.navigate('/workspace/work')
      }).catch(fail).finally(()=>{busy=false})
      return
    }
    if (action === 'begin') {
      void (async () => {
        if (!scenario) return
        busy = true
        try {
          attemptData = await api.beginAttempt(scenario.id, newIdempotencyKey())
          evaluation = null
          if (signal.aborted) return
          announce('Attempt started.')
          renderAttempt()
        } catch (err) { fail(err) } finally { busy = false }
      })()
      return
    }
    if (action === 'refresh-attempt') {
      void (async () => {
        busy = true
        try { await reloadAttempt(); announce('Attempt refreshed.') }
        catch (err) { fail(err) } finally { busy = false }
      })()
      return
    }
    if (action === 'save-draft') {
      void (async () => {
        if (!attemptData) return
        busy = true
        try {
          const answers = collectAnswers()
          await api.saveDraft(attemptData.attempt.id, answers)
          announce('Draft saved.')
        } catch (err) { fail(err) } finally { busy = false }
      })()
      return
    }
    if (action === 'submit-attempt') {
      void (async () => {
        if (!attemptData) return
        busy = true
        try {
          const answers = collectAnswers()
          for (const task of attemptData.brief.tasks || []) {
            if (!String(answers[task.id] ?? '').trim()) throw new Error('Every assigned task needs a deliverable before submission.')
          }
          await api.saveDraft(attemptData.attempt.id, answers)
          await api.submitAttempt(attemptData.attempt.id, answers)
          announce('Submission recorded. It is now frozen for scoring.')
          await reloadAttempt()
        } catch (err) { fail(err) } finally { busy = false }
      })()
      return
    }
    if (action === 'evaluate-attempt') {
      void (async () => {
        if (!attemptData) return
        busy = true
        try {
          evaluation = await api.evaluateAttempt(attemptData.attempt.id)
          announce(evaluation.status === 'review' ? 'Submission recorded for review.' : evaluation.status === 'pending' ? 'Evaluation pending: evaluator provider unavailable.' : 'Evaluation complete.')
          await reloadAttempt(false)
          renderAttempt()
        } catch (err) { fail(err) } finally { busy = false }
      })()
      return
    }
    if (action === 'start-call') {
      const callId = btn.getAttribute('data-call') || ''
      void (async () => {
        if (!attemptData) return
        busy = true
        try { await api.startCall(attemptData.attempt.id, callId); announce('Call started.'); await reloadAttempt() }
        catch (err) { fail(err) } finally { busy = false }
      })()
      return
    }
    if (action === 'turn-call') {
      const callId = btn.getAttribute('data-call') || ''
      const input = main.querySelector<HTMLTextAreaElement>(`[data-utterance-call="${callId}"]`)
      const utterance = input?.value?.trim() || ''
      void (async () => {
        if (!attemptData) return
        if (!utterance) { announce('Enter what you want to say before sending a turn.'); return }
        busy = true
        try { await api.callTurn(attemptData.attempt.id, callId, utterance); announce('Turn recorded.'); await reloadAttempt() }
        catch (err) { fail(err) } finally { busy = false }
      })()
      return
    }
    if (action === 'finish-call') {
      const callId = btn.getAttribute('data-call') || ''
      void (async () => {
        if (!attemptData) return
        busy = true
        try { await api.finishCall(attemptData.attempt.id, callId); announce('Call completed.'); await reloadAttempt() }
        catch (err) { fail(err) } finally { busy = false }
      })()
    }
  }, { signal })

  function collectAnswers(): Record<string, string> {
    const answers: Record<string, string> = {}
    const tasks = attemptData?.brief?.tasks || []
    for (const task of tasks) {
      const input = main.querySelector<HTMLTextAreaElement>(`[data-task-id="${task.id}"]`)
      answers[task.id] = input ? input.value : ''
    }
    return answers
  }

  async function reloadAttempt(render = true): Promise<void> {
    if (!attemptData) return
    const next = await api.getAttempt(attemptData.attempt.id)
    if (signal.aborted) return
    attemptData = next
    if (render) renderAttempt()
  }

  function resultHtml(): string {
    if (!evaluation) return ''
    const capability = parseJson<any[]>(evaluation.capability, [])
    const scoreText = evaluation.score !== null && evaluation.score !== undefined ? Number(evaluation.score).toFixed(2) + ' / 10' : 'Not scored (review required)'
    const statusClass = evaluation.status === 'pass' ? 'ok' : evaluation.status === 'fail' ? 'bad' : 'warn'
    const dims = Array.isArray(capability) && capability.length
      ? `<div class="ml-live-table-wrap"><table class="ml-live-table"><thead><tr><th>Dimension</th><th>Score</th><th>Reason</th></tr></thead><tbody>
          ${capability.map((r: any) => `<tr><td>${esc(r.competency || r.id || '')}</td><td>${r.score !== null && r.score !== undefined ? esc(Number(r.score).toFixed(1)) : '—'}</td><td>${esc(r.reason || '')}</td></tr>`).join('')}
        </tbody></table></div>`
      : ''
    return `<div class="ml-live-card">
      <div class="ml-live-row"><p class="ml-live-section-title">Evaluation result</p><span class="ml-live-pill ${statusClass}">${esc(evaluation.status || 'pending')}</span></div>
      <p class="ml-live-sub" style="margin-top:0">Score: ${esc(scoreText)}</p>
      ${evaluation.reason ? `<p class="ml-live-muted">${esc(evaluation.reason)}</p>` : ''}
      ${evaluation.status === 'review' || evaluation.status === 'pending' ? `<p class="ml-live-muted">Qualitative evaluation requires a configured evaluator provider, which is not available in this local environment. Your submission remains frozen${evaluation.status === 'pending' ? ' and evaluation is pending' : ' and the result is marked for review'}.</p>` : ''}
      ${dims}
    </div>`
  }

  function renderAttempt(): void {
    if (!attemptData) return
    const attempt = attemptData.attempt || {}
    const brief = attemptData.brief || {}
    const tasks = Array.isArray(brief.tasks) ? brief.tasks : []
    const draft = attemptData.draft || {}
    const calls = Array.isArray(attemptData.calls) ? attemptData.calls : []
    const active = attempt.state === 'active'

    const tasksHtml = tasks.map((task: any) => `<label class="ml-live-field">${esc(task.instruction || task.id)}
      <textarea class="ml-live-input" data-task-id="${esc(task.id)}" ${active ? '' : 'disabled'} placeholder="Deliverable for ${esc(task.id)}">${esc(draft[task.id] ?? '')}</textarea></label>`).join('')

    const callsHtml = calls.length ? `<div class="ml-live-card">
      <div class="ml-live-row"><p class="ml-live-section-title">Assigned calls (${calls.filter((c: any) => c.state === 'complete').length}/${calls.filter((c: any) => !String(c.persona_id).includes('~')).length} complete)</p></div>
      <p class="ml-live-muted">Every assigned call must be completed before the attempt can be submitted. Calls use the configured buyer AI provider; if it is not configured, turns return a real provider error rather than a simulated reply.</p>
      ${calls.map((call: any) => {
        const turns = Array.isArray(call.turns) ? call.turns : []
        return `<div class="ml-live-stack" style="gap:.55rem">
          <div class="ml-live-row">
            <div><p class="ml-live-section-title" style="font-size:.92rem">Persona ${esc(call.persona_id)}</p><p class="ml-live-muted">Call ID ${esc(String(call.id).slice(0, 8))} · ${call.deadline ? 'deadline ' + esc(fmtDate(call.deadline)) : ''}</p></div>
            <span class="ml-live-pill ${call.state === 'complete' ? 'ok' : call.state === 'active' ? 'warn' : ''}">${esc(call.state)}</span>
          </div>
          <div class="ml-live-chat">
            ${turns.length ? turns.map((t: any) => `<div class="ml-live-turn"><b>You:</b> ${esc(t.candidate_text)}<br><b>Buyer:</b> ${esc(t.buyer_text)}</div>`).join('') : `<p class="ml-live-muted">No turns yet.</p>`}
          </div>
          ${call.score !== null && call.score !== undefined ? `<p class="ml-live-muted">Call score: ${esc(call.score)} ${call.feedback ? '· ' + esc(call.feedback) : ''}</p>` : ''}
          <div class="ml-live-actions">
            ${call.state === 'assigned' ? `<button type="button" class="ml-live-btn" data-action="start-call" data-call="${esc(call.id)}">Start call</button>` : ''}
            ${call.state === 'active' ? `<textarea class="ml-live-input" data-utterance-call="${esc(call.id)}" placeholder="What you say to the buyer"></textarea><button type="button" class="ml-live-btn" data-action="turn-call" data-call="${esc(call.id)}">Send turn</button><button type="button" class="ml-live-btn alt" data-action="finish-call" data-call="${esc(call.id)}">Finish call</button>` : ''}
          </div>
        </div>`
      }).join('')}
    </div>` : ''

    liveMain(root, `
      ${liveHead('Practice attempt', scenario?.title || 'Practice assessment', `${esc(String(scenario?.track || '').toUpperCase())} · Level ${esc(scenario?.level ?? '—')} · Attempt ${esc(attempt.id || '')} · State: ${esc(attempt.state || '')}${attempt.deadline ? ' · Deadline ' + esc(fmtDate(attempt.deadline)) : ''}`, `<div class="ml-live-actions"><button type="button" class="ml-live-btn alt" data-action="back-practice">All practice</button><button type="button" class="ml-live-btn alt" data-action="refresh-attempt">Refresh attempt</button></div>`)}
      <div class="ml-live-card">
        <p class="ml-live-section-title">Submission tasks</p>
        ${brief.sqlSchema ? `<details><summary>SQL tables and sample data</summary><pre style="overflow:auto;max-height:18rem">${esc(JSON.stringify({tables:brief.sqlSchema,rows:brief.sqlDataset},null,2))}</pre></details>` : ''}
        ${brief.workbench ? `<details><summary>Workflow rules and examples</summary><pre style="overflow:auto;max-height:18rem">${esc(JSON.stringify(brief.workbench,null,2))}</pre></details>` : ''}
        <p class="ml-live-muted">${esc(brief.description || '')} ${brief.minutes ? `Time limit: ${esc(brief.minutes)} minutes.` : ''}</p>
        ${active ? `<div class="ml-live-form">${tasksHtml}
          <div class="ml-live-actions">
            <button type="button" class="ml-live-btn alt" data-action="save-draft">Save draft</button>
            <button type="button" class="ml-live-btn" data-action="submit-attempt">Submit for assessment</button>
          </div></div>` : `<div class="ml-live-form">${tasksHtml}<p class="ml-live-muted">This submission is frozen because the attempt is ${esc(attempt.state || 'no longer active')}.</p></div>`}
      </div>
      ${callsHtml}
      ${attempt.state !== 'active' ? `<div class="ml-live-card"><div class="ml-live-row"><p class="ml-live-section-title">Scoring</p><button type="button" class="ml-live-btn" data-action="evaluate-attempt">${attempt.state === 'evaluated' ? 'Show evaluation result' : 'Evaluate submission'}</button></div><p class="ml-live-muted">Evaluation is deterministic where objective checks are available and marks qualitative dimensions for review when no evaluator provider is configured.</p></div>` : ''}
      ${resultHtml()}
      ${attempt.state==='evaluated' && ['gtm','sdr'].includes(scenario?.track) ? `<div class="ml-live-card"><p>Keep your ${scenario.track==='gtm'?'workflow and safeguards':'account selection, outreach and handoff'} as a private work sample. You can preview it before sharing.</p><button type="button" class="ml-live-btn" data-action="save-sample">Save to My Work</button></div>` : ''}
    `)
  }

  function renderScenario(): void {
    const brief = parseJson<any>(scenario.candidate_brief, {})
    const tasks = Array.isArray(brief.tasks) ? brief.tasks : []
    const rubric = brief.rubric || {}
    const dims = Array.isArray(rubric.dimensions) ? rubric.dimensions : []
    const personas = Array.isArray(brief.personas) ? brief.personas : []
    liveMain(root, `
      ${liveHead('Practice assessment', scenario.title || 'Practice assessment', `${esc(String(scenario.track || '').toUpperCase())} · Level ${esc(scenario.level ?? '—')} · ${esc(brief.minutes ?? '—')} minutes`, `<button type="button" class="ml-live-btn alt" data-action="back-practice">All practice</button>`)}
      <div class="ml-live-grid two">
        <div class="ml-live-card">
          <p class="ml-live-section-title">The brief</p>
          <p class="ml-live-muted">${esc(brief.description || '')}</p>
          <div class="ml-live-stack">${tasks.map((t: any) => `<div class="ml-live-kv" style="display:grid;gap:.25rem"><span>Task ${esc(t.id)}</span><span>${esc(t.instruction || '')}</span></div>`).join('')}</div>
          ${personas.length ? `<p class="ml-live-muted">Required calls (${esc(brief.requiredCalls ?? personas.length)}): ${personas.map((p: any) => esc(p.id) + ' — ' + esc(p.description || '')).join(' · ')}</p>` : ''}
        </div>
        <div class="ml-live-card">
          <p class="ml-live-section-title">Rubric</p>
          <div class="ml-live-kv"><span>Pass threshold</span><span>${esc(rubric.pass ?? '—')} / 10</span></div>
          <div class="ml-live-stack">${dims.map((d: any) => `<div class="ml-live-kv"><span>${esc(d.competency || d.id)}</span><span>${esc(d.method || '')} · weight ${esc(d.weight ?? '')}</span></div>`).join('') || '<p class="ml-live-muted">No rubric details available.</p>'}</div>
          <div class="ml-live-actions"><button type="button" class="ml-live-btn" data-action="begin">Begin attempt</button></div>
        </div>
      </div>
    `)
  }

  function renderInvitation(): void {
    liveMain(root, `
      ${liveHead('Invited assessment', scenario.title || 'Company assessment', `Invited by ${scenario.invitedBy || 'a company'} · formal employer assessment`, `<button type="button" class="ml-live-btn alt" data-action="back-practice">All practice</button>`)}
      <div class="ml-live-card">
        <p class="ml-live-section-title">Before you begin</p>
        <p class="ml-live-muted">This assessment was published by a company and requires an invitation. Starting creates a formal attempt; the brief, tasks and any required buyer calls are shown once the attempt starts. Submitting freezes your work for scoring against the company's rubric.</p>
        <div class="ml-live-actions"><button type="button" class="ml-live-btn" data-action="begin">Begin attempt</button></div>
      </div>
    `)
  }

  async function load(): Promise<void> {
    const list = await api.getPractice()
    if (signal.aborted) return
    items = Array.isArray(list) ? list : []
    scenario = items.find((item: any) => item.id === rawId) || null
    if (!scenario) {
      const invitations = await api.getCandidateInvitations().catch(() => [])
      if (signal.aborted) return
      const invite = (Array.isArray(invitations) ? invitations : []).find((i: any) => i.scenario_id === rawId && i.accepted_at)
      if (invite) {
        scenario = { id: rawId, title: invite.title, track: 'employer', level: '—', invitedBy: invite.display_name }
        renderInvitation()
        return
      }
    }
    if (!scenario) {
      liveMain(root, `
        ${liveHead('Practice', 'Assessment unavailable', `"${rawId}" is not in the current practice catalogue. Choose an available assessment below.`, `<button type="button" class="ml-live-btn alt" data-action="back-practice">All practice</button>`)}
        <div class="ml-live-stack">
          ${items.map((item: any) => `<div class="ml-live-card"><div class="ml-live-row"><div><p class="ml-live-section-title">${esc(item.title)}</p><p class="ml-live-muted">${esc(String(item.track || '').toUpperCase())} · Level ${esc(item.level)}</p></div><button type="button" class="ml-live-btn" data-action="open-scenario" data-scenario="${esc(item.id)}">Open assessment</button></div></div>`).join('') || '<div class="ml-live-empty">No practice assessments are available.</div>'}
        </div>
      `)
      return
    }
    renderScenario()
  }

  try {
    await load()
  } catch (err) {
    handleRouteError(root, err, bridge, () => signal.aborted)
  }
}

/* ━━━ Compete ━━━ */

function regKey(compId: string): string { return 'ml_comp_reg:' + compId }
function getStoredReg(compId: string): string {
  try { return localStorage.getItem(regKey(compId)) || '' } catch { return '' }
}
function setStoredReg(compId: string, registrationId: string): void {
  try { localStorage.setItem(regKey(compId), registrationId) } catch { /* ignore */ }
}

function briefOf(comp: any): any {
  return parseJson<any>(comp?.brief, {})
}

async function competeOverview(root: HTMLElement, bridge: ConnectAppBridge, signal: AbortSignal): Promise<void> {
  const { apiClient: api, announce } = bridge
  const main = (root.querySelector('main') ?? root) as HTMLElement

  main.addEventListener('click', (event) => {
    const btn = (event.target as HTMLElement).closest?.('[data-action]') as HTMLElement | null
    if (!btn) return
    const action = btn.getAttribute('data-action')
    if (action === 'open-challenge') { bridge.navigate('/workspace/compete/' + encodeURIComponent(btn.getAttribute('data-id') || '')); return }
    if (action === 'register') {
      const id = btn.getAttribute('data-id') || ''
      void (async () => {
        try {
          const res = await api.registerCompetition(id)
          setStoredReg(id, res.id)
          announce(`Registered for the challenge. Registration ${res.id} recorded.`)
          await load()
        } catch (err: any) {
          if (signal.aborted) return
          if (err?.status === 401) { bridge.authRequired(); return }
          announce(err?.message || 'Could not register.')
        }
      })()
    }
  }, { signal })

  async function load(): Promise<void> {
    const comps = await api.getCompetitions()
    if (signal.aborted) return
    const list = Array.isArray(comps) ? comps : []
    const cards = list.length ? list.map((c: any) => {
      const brief = briefOf(c)
      const reg = getStoredReg(c.id)
      const closed = c.registration_deadline && new Date(c.registration_deadline).getTime() <= Date.now()
      return `<div class="ml-live-card">
        <div class="ml-live-row">
          <div><p class="ml-live-section-title">${esc(c.title || 'Challenge')}</p><p class="ml-live-muted">${esc(c.visibility || 'public')} · Registration closes ${esc(fmtDate(c.registration_deadline))} · Submission closes ${esc(fmtDate(c.submission_deadline))}</p></div>
          <span class="ml-live-pill ${reg ? 'ok' : closed ? 'bad' : 'warn'}">${reg ? 'Registered' : closed ? 'Registration closed' : 'Open'}</span>
        </div>
        <p class="ml-live-muted">${esc(brief.instructions || 'Open the challenge for the brief and rules.')}</p>
        <div class="ml-live-actions">
          <button type="button" class="ml-live-btn" data-action="open-challenge" data-id="${esc(c.id)}">Open challenge</button>
          ${!reg && !closed ? `<button type="button" class="ml-live-btn alt" data-action="register" data-id="${esc(c.id)}">Register</button>` : ''}
        </div>
      </div>`
    }).join('') : `<div class="ml-live-empty">No active challenges are available right now. Companies can publish local test challenges from the company workspace.</div>`
    liveMain(root, `
      ${liveHead('Compete', 'Challenges and hackathons', 'Live briefs judged on the work you submit. Register, submit an artefact before the deadline and view the leaderboard once it is published.')}
      <div class="ml-live-grid two">${cards}</div>
    `)
  }

  try {
    await load()
  } catch (err) {
    handleRouteError(root, err, bridge, () => signal.aborted)
  }
}

async function competeDetail(root: HTMLElement, path: string, bridge: ConnectAppBridge, signal: AbortSignal): Promise<void> {
  const { apiClient: api, announce, authRequired } = bridge
  const main = (root.querySelector('main') ?? root) as HTMLElement
  const rawId = decodeURIComponent(path.split('/')[3] || '')
  let comps: any[] = []
  let comp: any = null
  let submission: any = null
  let leaderboard: any[] | null = null

  function fail(err: any): void {
    if (signal.aborted) return
    if (err?.status === 401) { authRequired(); return }
    announce(err?.message || 'Request failed.')
  }

  main.addEventListener('click', (event) => {
    const btn = (event.target as HTMLElement).closest?.('[data-action]') as HTMLElement | null
    if (!btn) return
    const action = btn.getAttribute('data-action')
    if (action === 'back-compete') { bridge.navigate('/workspace/compete'); return }
    if (action === 'open-challenge') { bridge.navigate('/workspace/compete/' + encodeURIComponent(btn.getAttribute('data-id') || '')); return }
    if (!comp) return
    if (action === 'register') {
      void (async () => {
        try {
          const res = await api.registerCompetition(comp.id)
          setStoredReg(comp.id, res.id)
          announce(`Registered. Registration ${res.id} recorded.`)
          render()
        } catch (err) { fail(err) }
      })()
      return
    }
    if (action === 'submit-artifact') {
      const input = main.querySelector<HTMLTextAreaElement>('[data-comp-artifact]')
      const artifact = input?.value || ''
      void (async () => {
        try {
          if (!artifact.trim()) throw new Error('Enter your submission artefact before submitting.')
          let regId = getStoredReg(comp.id)
          if (!regId) {
            const reg = await api.registerCompetition(comp.id)
            regId = reg.id
            setStoredReg(comp.id, regId)
          }
          submission = await api.submitCompetition(regId, artifact)
          announce('Submission recorded.')
          render()
        } catch (err) { fail(err) }
      })()
      return
    }
    if (action === 'load-leaderboard') {
      void (async () => {
        try {
          const rows = await api.getLeaderboard(comp.id)
          if (signal.aborted) return
          leaderboard = Array.isArray(rows) ? rows : []
          render()
        } catch (err: any) {
          if (signal.aborted) return
          if (err?.status === 401) { authRequired(); return }
          leaderboard = null
          announce(err?.message || 'Leaderboard unavailable.')
          render()
        }
      })()
    }
  }, { signal })

  function render(): void {
    if (!comp) return
    const brief = briefOf(comp)
    const regId = getStoredReg(comp.id)
    const submissionClosed = comp.submission_deadline && new Date(comp.submission_deadline).getTime() <= Date.now()
    const leaderboardHtml = leaderboard === null
      ? ''
      : `<div class="ml-live-card"><p class="ml-live-section-title">Leaderboard</p>${leaderboard.length
          ? `<div class="ml-live-table-wrap"><table class="ml-live-table"><thead><tr><th>Candidate</th><th>Average score</th><th>Submitted</th></tr></thead><tbody>${leaderboard.map((r: any) => `<tr><td>${esc(r.candidate || 'Anonymous participant')}</td><td>${esc(typeof r.score === 'number' ? r.score.toFixed(2) : r.score ?? '—')}</td><td>${esc(fmtDate(r.submitted_at))}</td></tr>`).join('')}</tbody></table></div>`
          : '<div class="ml-live-empty">No scored submissions yet.</div>'}</div>`
    liveMain(root, `
      ${liveHead('Challenge', comp.title || 'Challenge', `${esc(comp.visibility || 'public')} · Registration closes ${fmtDate(comp.registration_deadline)} · Submission closes ${fmtDate(comp.submission_deadline)}`, `<button type="button" class="ml-live-btn alt" data-action="back-compete">All challenges</button>`)}
      <div class="ml-live-grid two">
        <div class="ml-live-card">
          <p class="ml-live-section-title">Brief</p>
          <p class="ml-live-muted">${esc(brief.instructions || 'No instructions supplied.')}</p>
          <div class="ml-live-kv"><span>Rules</span><span>${esc(brief.rules || '—')}</span></div>
          <div class="ml-live-kv"><span>IP terms</span><span>${esc(brief.ipTerms || '—')}</span></div>
          <div class="ml-live-kv"><span>Registration deadline</span><span>${esc(fmtDate(comp.registration_deadline))}</span></div>
          <div class="ml-live-kv"><span>Submission deadline</span><span>${esc(fmtDate(comp.submission_deadline))}</span></div>
        </div>
        <div class="ml-live-card">
          <div class="ml-live-row"><p class="ml-live-section-title">Your submission</p><span class="ml-live-pill ${regId ? 'ok' : 'warn'}">${regId ? 'Registered' : 'Not registered'}</span></div>
          ${regId ? `<p class="ml-live-muted">Registration ID: ${esc(regId)} (stored in this browser).</p>` : `<p class="ml-live-muted">Register before the registration deadline to enter. Registration is idempotent for your account.</p>`}
          <div class="ml-live-actions">
            ${!regId ? `<button type="button" class="ml-live-btn alt" data-action="register">Register</button>` : ''}
            <button type="button" class="ml-live-btn alt" data-action="load-leaderboard">View leaderboard</button>
          </div>
          ${submission ? `<div class="ml-live-success">Submission recorded: ID ${esc(submission.id)} · hash ${esc(String(submission.content_hash || '').slice(0, 16))}… · ${esc(fmtDate(submission.submitted_at))}. Submissions are immutable.</div>` : ''}
          <label class="ml-live-field">Submission artefact<span class="ml-live-hint">Up to 180,000 characters. Submitting freezes the artefact and cannot be changed.</span>
            <textarea class="ml-live-input" data-comp-artifact ${submissionClosed ? 'disabled' : ''} placeholder="Paste or write your submission"></textarea></label>
          <div class="ml-live-actions"><button type="button" class="ml-live-btn" data-action="submit-artifact" ${submissionClosed ? 'disabled' : ''}>${submissionClosed ? 'Submission deadline passed' : 'Submit artefact'}</button></div>
        </div>
      </div>
      ${leaderboardHtml}
    `)
  }

  async function load(): Promise<void> {
    const compsRaw = await api.getCompetitions()
    if (signal.aborted) return
    comps = Array.isArray(compsRaw) ? compsRaw : []
    comp = comps.find((c: any) => c.id === rawId) || null
    submission = null
    leaderboard = null
    if (!comp) {
      liveMain(root, `
        ${liveHead('Compete', 'Challenge unavailable', `"${rawId}" is not currently open to your account. Available challenges are listed below.`, `<button type="button" class="ml-live-btn alt" data-action="back-compete">All challenges</button>`)}
        <div class="ml-live-stack">
          ${comps.map((c: any) => `<div class="ml-live-card"><div class="ml-live-row"><div><p class="ml-live-section-title">${esc(c.title)}</p><p class="ml-live-muted">Submission closes ${esc(fmtDate(c.submission_deadline))}</p></div><button type="button" class="ml-live-btn" data-action="open-challenge" data-id="${esc(c.id)}">Open challenge</button></div></div>`).join('') || '<div class="ml-live-empty">No active challenges are available right now.</div>'}
        </div>
      `)
      return
    }
    render()
  }

  try {
    await load()
  } catch (err) {
    handleRouteError(root, err, bridge, () => signal.aborted)
  }
}
