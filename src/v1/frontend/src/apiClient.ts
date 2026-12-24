/**
 * MeritLane API client.
 *
 * Replaces the in-memory demo state in the recovered frontend with real HTTP
 * calls to the existing MeritLane backend at /v1/api/*. All requests include
 * credentials so the ml_local_session cookie is sent and received.
 *
 * Every function below maps to an existing route in src/v1/local-api.js.
 */
const API_BASE = '/v1/api'

export class ApiError extends Error {
  status: number
  constructor(message: string, status: number) {
    super(message)
    this.status = status
  }
}

async function apiRequest(path: string, options: RequestInit = {}): Promise<any> {
  const headers: Record<string, string> = { ...(options.headers as Record<string, string> | undefined) }
  if (options.body && !(options.body instanceof FormData)) {
    headers['Content-Type'] = 'application/json'
  }
  // The local API parses JSON for every POST, so always send a JSON object body.
  if (options.method === 'POST' && !options.body) {
    options = { ...options, body: JSON.stringify({}) }
    headers['Content-Type'] = 'application/json'
  }
  let res: Response
  try {
    res = await fetch(API_BASE + path, {
      credentials: 'include',
      ...options,
      headers,
    })
  } catch {
    throw new ApiError('Network unavailable. Could not reach the MeritLane API.', 0)
  }

  if (res.status === 401) throw new ApiError('Authentication required. Please sign in again.', 401)

  let data: any = null
  const contentType = res.headers.get('content-type') || ''
  if (contentType.includes('application/json')) {
    data = await res.json()
  } else {
    data = await res.text()
  }

  if (!res.ok) {
    const message = (data && typeof data === 'object' && data.error) || `Request failed (${res.status})`
    throw new ApiError(String(message), res.status)
  }
  return data
}

/* ━━━ Authentication ━━━ */

export async function authRequest(email: string) {
  return apiRequest('/auth/request', { method: 'POST', body: JSON.stringify({ email }) })
}

export async function authVerify(token: string) {
  return apiRequest('/auth/verify', { method: 'POST', body: JSON.stringify({ token }) })
}

export async function authLogout() {
  return apiRequest('/auth/logout', { method: 'POST' })
}

export async function authMe() {
  return apiRequest('/auth/me', { method: 'GET' })
}

/* ━━━ Talent profile ━━━ */

export async function getProfile() {
  return apiRequest('/profile', { method: 'GET' })
}

export async function updateProfile(body: { headline: string; discoverable: boolean; interests: string[] }) {
  return apiRequest('/profile', { method: 'POST', body: JSON.stringify(body) })
}

/* ━━━ My Work ━━━ */

export async function listWork(q = '') {
  return apiRequest('/work' + (q ? '?q=' + encodeURIComponent(q) : ''), { method: 'GET' })
}

export async function createWork(body: {
  title: string
  kind: string
  content: string
  folder?: string
  tags?: string[]
}) {
  return apiRequest('/work', {
    method: 'POST',
    body: JSON.stringify({ folder: '', tags: [], ...body }),
  })
}

export async function getWork(id: string) {
  return apiRequest('/work/' + encodeURIComponent(id), { method: 'GET' })
}

export async function editWork(
  id: string,
  body: { title?: string; folder?: string; tags?: string[]; content?: string; restoreVersion?: string },
) {
  return apiRequest('/work/' + encodeURIComponent(id), { method: 'POST', body: JSON.stringify(body) })
}

export async function deleteWork(id: string) {
  return apiRequest('/work/' + encodeURIComponent(id) + '/delete', { method: 'POST', body: JSON.stringify({}) })
}

export async function shareWork(id: string, body: { orgId: string; versionId: string; consentVersion: string }) {
  return apiRequest('/work/' + encodeURIComponent(id) + '/share', { method: 'POST', body: JSON.stringify(body) })
}

export async function revokeShare(id: string) {
  return apiRequest('/work/revoke', { method: 'POST', body: JSON.stringify({ id }) })
}

/* ━━━ My Progress ━━━ */

export async function getProgress() {
  return apiRequest('/progress', { method: 'GET' })
}

/* ━━━ Learning ━━━ */

export async function getLearn() {
  return apiRequest('/learn', { method: 'GET' })
}

export async function getLesson(id: string) {
  return apiRequest('/lessons/' + encodeURIComponent(id), { method: 'GET' })
}

export async function startLearn(moduleId: string) {
  return apiRequest('/learn/start', { method: 'POST', body: JSON.stringify({ module: moduleId }) })
}

export async function submitLearn(moduleId: string, answer: string) {
  return apiRequest('/learn/submit', { method: 'POST', body: JSON.stringify({ module: moduleId, answer }) })
}

/* ━━━ Practice & assessments ━━━ */

export async function getPractice() {
  return apiRequest('/practice', { method: 'GET' })
}

export async function getAssess() {
  return apiRequest('/assess', { method: 'GET' })
}

export async function beginAttempt(scenario: string, idempotencyKey: string, retryOf?: string | null) {
  return apiRequest('/attempts', {
    method: 'POST',
    body: JSON.stringify({ scenario, idempotencyKey, ...(retryOf ? { retryOf } : {}) }),
  })
}

export async function getAttempt(id: string) {
  return apiRequest('/attempts/' + encodeURIComponent(id), { method: 'GET' })
}

export async function saveDraft(id: string, answers: Record<string, unknown>) {
  return apiRequest('/attempts/' + encodeURIComponent(id) + '/draft', {
    method: 'POST',
    body: JSON.stringify({ answers }),
  })
}

export async function submitAttempt(id: string, answers: Record<string, unknown>) {
  return apiRequest('/attempts/' + encodeURIComponent(id) + '/submit', {
    method: 'POST',
    body: JSON.stringify({ answers }),
  })
}

export async function evaluateAttempt(id: string) {
  return apiRequest('/attempts/' + encodeURIComponent(id) + '/evaluate', { method: 'POST', body: JSON.stringify({}) })
}

export async function runTask(id: string, body: { kind: string; sql?: string; order?: unknown }) {
  return apiRequest('/attempts/' + encodeURIComponent(id) + '/run', { method: 'POST', body: JSON.stringify(body) })
}

export async function startCall(attemptId: string, callId: string) {
  return apiRequest('/attempts/' + encodeURIComponent(attemptId) + '/calls/' + encodeURIComponent(callId) + '/start', {
    method: 'POST',
    body: JSON.stringify({}),
  })
}

export async function callTurn(attemptId: string, callId: string, utterance: string) {
  return apiRequest('/attempts/' + encodeURIComponent(attemptId) + '/calls/' + encodeURIComponent(callId) + '/turn', {
    method: 'POST',
    body: JSON.stringify({ utterance }),
  })
}

export async function finishCall(attemptId: string, callId: string) {
  return apiRequest('/attempts/' + encodeURIComponent(attemptId) + '/calls/' + encodeURIComponent(callId) + '/finish', {
    method: 'POST',
    body: JSON.stringify({}),
  })
}

/* ━━━ Challenges, competitions & hackathons ━━━ */

export async function getCompetitions() {
  return apiRequest('/competitions', { method: 'GET' })
}

export async function registerCompetition(id: string) {
  return apiRequest('/competitions/register', { method: 'POST', body: JSON.stringify({ id }) })
}

export async function submitCompetition(registrationId: string, artifact: string) {
  return apiRequest('/competitions/submit', { method: 'POST', body: JSON.stringify({ registrationId, artifact }) })
}

export async function getLeaderboard(id: string) {
  return apiRequest('/competitions/leaderboard?id=' + encodeURIComponent(id), { method: 'GET' })
}

export async function createCompetition(
  orgId: string,
  contract: {
    title: string
    visibility: 'public' | 'private' | 'invite'
    brief: { instructions: string; rules: string; ipTerms: string }
    registrationDeadline: string
    submissionDeadline: string
    prizeMinor: number
  },
) {
  return apiRequest('/competition-admin/' + encodeURIComponent(orgId) + '/create', {
    method: 'POST',
    body: JSON.stringify(contract),
  })
}

export async function activateCompetition(orgId: string, id: string) {
  return apiRequest('/competition-admin/' + encodeURIComponent(orgId) + '/activate', {
    method: 'POST',
    body: JSON.stringify({ id }),
  })
}

export async function getHackathons() {
  return apiRequest('/hackathons', { method: 'GET' })
}

export async function getHackathonInvites() {
  return apiRequest('/hackathons/invites', { method: 'GET' })
}

export async function respondHackathonInvite(id: string, accept: boolean) {
  return apiRequest('/hackathons/invites', { method: 'POST', body: JSON.stringify({ id, accept }) })
}

export async function createHackathonTeam(competitionId: string, name: string) {
  return apiRequest('/hackathons/team', { method: 'POST', body: JSON.stringify({ id: competitionId, name }) })
}

export async function getHackathonTeam(id: string) {
  return apiRequest('/hackathons/team/' + encodeURIComponent(id), { method: 'GET' })
}

export async function saveHackathonWorkspace(teamId: string, artifact: unknown) {
  return apiRequest('/hackathons/team/' + encodeURIComponent(teamId) + '/save', {
    method: 'POST',
    body: JSON.stringify({ artifact }),
  })
}

export async function submitHackathon(teamId: string, version: string) {
  return apiRequest('/hackathons/team/' + encodeURIComponent(teamId) + '/submit', {
    method: 'POST',
    body: JSON.stringify({ version }),
  })
}

/* ━━━ Candidate discovery & hiring (company) ━━━ */

export async function discoverCandidates(orgId: string, params: { query?: string; track?: string; tool?: string } = {}) {
  const clean = Object.fromEntries(Object.entries(params).filter(([, v]) => typeof v === 'string' && v !== ''))
  const qs = new URLSearchParams(clean as Record<string, string>).toString()
  return apiRequest('/hiring/' + encodeURIComponent(orgId) + '/discover' + (qs ? '?' + qs : ''), { method: 'GET' })
}

export async function shortlistCandidate(orgId: string, pseudonym: string, note = '') {
  return apiRequest('/hiring/' + encodeURIComponent(orgId) + '/shortlist', {
    method: 'POST',
    body: JSON.stringify({ candidate: pseudonym, note }),
  })
}

export async function getPipeline(orgId: string) {
  return apiRequest('/hiring/' + encodeURIComponent(orgId) + '/pipeline', { method: 'GET' })
}

export async function createRequisition(orgId: string, title: string, description: string) {
  return apiRequest('/hiring/' + encodeURIComponent(orgId) + '/requisition', {
    method: 'POST',
    body: JSON.stringify({ title, description }),
  })
}

export async function addApplication(orgId: string, requisition: string, intro: string) {
  return apiRequest('/hiring/' + encodeURIComponent(orgId) + '/application', {
    method: 'POST',
    body: JSON.stringify({ requisition, intro }),
  })
}

export async function moveApplication(orgId: string, id: string, stage: string, note: string) {
  return apiRequest('/hiring/' + encodeURIComponent(orgId) + '/stage', {
    method: 'POST',
    body: JSON.stringify({ id, stage, note }),
  })
}

export async function requestIntro(orgId: string, candidate: string, message: string) {
  return apiRequest('/hiring/' + encodeURIComponent(orgId) + '/intro', {
    method: 'POST',
    body: JSON.stringify({ candidate, message }),
  })
}

export async function getIntroStatus(orgId: string, id: string) {
  return apiRequest('/hiring/' + encodeURIComponent(orgId) + '/intro?id=' + encodeURIComponent(id), { method: 'GET' })
}

export async function getSharedEvidence(orgId: string, candidate: string) {
  return apiRequest(
    '/hiring/' + encodeURIComponent(orgId) + '/evidence?candidate=' + encodeURIComponent(candidate),
    { method: 'GET' },
  )
}

/* ━━━ Introductions (candidate side) ━━━ */

export async function getIntros() {
  return apiRequest('/intros', { method: 'GET' })
}

export async function respondIntro(id: string, accept: boolean) {
  return apiRequest('/intros', { method: 'POST', body: JSON.stringify({ id, accept }) })
}

/* ━━━ Notifications & privacy ━━━ */

export async function getNotifications() {
  return apiRequest('/notifications', { method: 'GET' })
}

export async function requestPrivacy(kind: 'export' | 'delete') {
  return apiRequest('/privacy', { method: 'POST', body: JSON.stringify({ kind }) })
}

/* ━━━ Organizations (company) ━━━ */

export function savePractice(attemptId: string) {
  return apiRequest('/practice/save', { method:'POST', body:JSON.stringify({attemptId}) })
}

export function portfolio(body?: object) {
  return apiRequest('/portfolio', body ? { method: 'POST', body: JSON.stringify(body) } : { method: 'GET' })
}

export async function getOrganizations() {
  return apiRequest('/organizations', { method: 'GET' })
}

export async function getShareableOrganizations() {
  return apiRequest('/organizations/shareable', { method: 'GET' })
}

export async function createOrganization(body: {
  legal_name: string
  display_name: string
  domain: string
  country: string
  business_details: string
}) {
  return apiRequest('/organizations', { method: 'POST', body: JSON.stringify(body) })
}

export async function getOrganization(orgId: string) {
  return apiRequest('/organizations/' + encodeURIComponent(orgId), { method: 'GET' })
}

export async function updateOrganizationProfile(orgId: string, body: { display_name: string; business_details: string }) {
  return apiRequest('/organizations/' + encodeURIComponent(orgId), { method: 'POST', body: JSON.stringify(body) })
}

export async function getTeam(orgId: string) {
  return apiRequest('/organizations/' + encodeURIComponent(orgId) + '/team', { method: 'GET' })
}

export async function inviteMember(orgId: string, email: string, role: string) {
  return apiRequest('/organizations/' + encodeURIComponent(orgId) + '/member/invite', {
    method: 'POST',
    body: JSON.stringify({ email, role }),
  })
}

export async function revokeMember(orgId: string, userId: string) {
  return apiRequest('/organizations/' + encodeURIComponent(orgId) + '/member/revoke', {
    method: 'POST',
    body: JSON.stringify({ userId }),
  })
}

export async function requestOrgVerification(orgId: string, evidence: string) {
  return apiRequest('/organizations/' + encodeURIComponent(orgId) + '/verification', {
    method: 'POST',
    body: JSON.stringify({ evidence }),
  })
}

/* ━━━ Company assessments ━━━ */

export async function createCompanyAssessment(orgId: string, contract: Record<string, unknown>) {
  return apiRequest('/organizations/' + encodeURIComponent(orgId) + '/assessment', {
    method: 'POST',
    body: JSON.stringify(contract),
  })
}

export async function enableLocalTest(orgId: string, id: string) {
  return apiRequest('/organizations/' + encodeURIComponent(orgId) + '/assessment/test', {
    method: 'POST',
    body: JSON.stringify({ id }),
  })
}

export async function inviteAssessment(orgId: string, id: string, email: string) {
  return apiRequest('/organizations/' + encodeURIComponent(orgId) + '/assessment/invite', {
    method: 'POST',
    body: JSON.stringify({ id, email }),
  })
}

export async function getReviewQueue(orgId: string) {
  return apiRequest('/organizations/' + encodeURIComponent(orgId) + '/review', { method: 'GET' })
}

export async function assignReviewer(orgId: string, id: string, attempt: string, reviewer: string) {
  return apiRequest('/organizations/' + encodeURIComponent(orgId) + '/assessment/reviewer', {
    method: 'POST',
    body: JSON.stringify({ id, attempt, reviewer }),
  })
}

/* ━━━ Candidate invitations ━━━ */

export async function getCandidateInvitations() {
  return apiRequest('/invitations/assessments', { method: 'GET' })
}

export async function acceptAssessmentInvitation(id: string) {
  return apiRequest('/invitations/assessments', { method: 'POST', body: JSON.stringify({ id }) })
}

/* ━━━ Admin ━━━ */

export async function getAdmin() {
  return apiRequest('/admin', { method: 'GET' })
}

export async function resolveModeration(id: string, reason: string) {
  return apiRequest('/admin/moderation', { method: 'POST', body: JSON.stringify({ id, reason }) })
}

/* ━━━ Helpers ━━━ */

export const PIPELINE_STAGES = ['new', 'screen', 'assessment', 'interview', 'offer', 'hired', 'rejected'] as const

export const pipelineStageReverse: Record<string, string> = {
  new: 'New',
  screen: 'Screening',
  assessment: 'Assessment',
  interview: 'Interview',
  offer: 'Offer',
  hired: 'Hired',
  rejected: 'Rejected',
}

export function isAuthError(err: any): boolean {
  return !!err && (err.status === 401 || err.message === 'AUTH_REQUIRED' || /Authentication required/i.test(String(err.message || '')))
}
