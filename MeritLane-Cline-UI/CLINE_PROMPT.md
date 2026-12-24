# MeritLane — UI redesign and implementation directive

## Objective
Redesign the existing MeritLane website and authenticated application into a cohesive, premium, production-quality SaaS product. Use the supplied screenshots as direct visual references, not as content templates. The current UI must not resemble a collection of buttons, an e-commerce storefront, or a generic generated dashboard.

## Sources of truth
1. Locate and read the approved MeritLane V1 master product/website/technical specification and the approved batch implementation plan in the workspace or ask me for their locations. The latest approved scope takes precedence over older broader plans.
2. Inspect the actual repository, routes, components, styles, data models, APIs, tests and current implementation status. Do not assume any batch is complete.
3. Inspect all 12 original screenshots in the `MeritLane-Cline-UI/references/` folder using your image-capable model or image viewing tools. If you cannot inspect them, stop and tell me which images are inaccessible. Do not pretend to have seen them.
4. Product documents govern functionality; screenshots govern visual direction. This prompt governs redesign constraints. Report conflicts before implementing.

## Reference mapping
| File in references/ | Intended application |
|---|---|
| 01-public-feature-section.webp | Public product capability section; premium feature illustrations |
| 02-zevidt-audience-panels.webp | Public talent/employer segmentation and primary brand quality benchmark |
| 03-recruiter-dashboard.webp | Employer overview and candidate intelligence |
| 04-get-hired.webp | Career readiness and job discovery |
| 05-my-work.webp | Work artifacts and verified portfolio |
| 06-my-progress.webp | Competency analytics and progression |
| 07-community.webp | Community workspace, only if approved |
| 08-practice-evaluation.webp | Practice results, voice playback, persona and assessment feedback |
| 09-workflow-lab.webp | GTM workflow editor, only where approved |
| 10-tools-academy.webp | Professional tools directory |
| 11-learn-academy.webp | Learning workspace |
| 12-talent-home.webp | Primary authenticated talent dashboard and application shell |

Study each reference directly for layout, visual hierarchy, proportions, density, spacing, typography, navigation and component treatment. Do not embed the screenshots as the actual UI. Do not reproduce third-party logos, names, sample metrics, browser chrome, watermarks or presentation backgrounds. Adapt the reference structure to MeritLane's real content. Where screenshots differ, use 02 for public brand direction and 12 for authenticated shell consistency.

## Non-negotiable design direction
- Public website: premium navy, white and blue; restrained gradients and product-specific interface illustrations. Clear talent and employer journeys. No unnecessary decorative controls.
- Authenticated app: light, professional, data-driven workspaces with consistent sidebar, header, navigation, typography and spacing. Do not use marketing heroes on every internal page.
- No green branding, green buttons or green decorative accents. Use blue/indigo, neutral slate and restrained amber/red for semantic states; include text/icons so colour is not the only signal.
- No e-commerce aesthetic, oversized clickable tiles, excessive pills, generic icon grids, excessive shadows, or competing primary buttons. Use actual tables, charts, editors, lists, tabs and workspaces where appropriate.
- Establish reusable design tokens and components. Use existing stack and dependencies where practical. Proposed starting tokens: navy #080D1C, primary blue #3D5CEB, background #F7F8FC, surface #FFFFFF, text #111827, secondary #64748B, border #E2E8F0. These are suggested, not measured screenshot colours. Use Inter or existing comparable font. Start with 240px desktop sidebar, 64px header, 24px workspace padding, 16–24px grid gaps and 10–14px card radius; adjust after visual inspection.
- One dominant action per workspace when appropriate. Navigation is navigation, not a grid of CTA buttons. Ensure accessible focus, keyboard operation, readable contrast and responsive mobile layouts.

## Product-specific implementation requirements
Apply these only where consistent with the latest approved V1 scope. Do not activate deferred features simply because a screenshot exists.
- Talent home: current role track, next meaningful activity, verified progress, recent work and assessment results. Avoid invented metrics and empty decorative cards.
- Learn: structured modules and role-specific paths, distinct from practice and graded assessment.
- Practice & Assess: realistic role tasks, task brief, appropriate work surface, actual voice call controls where supported, submitted artifacts, score breakdown and actionable feedback. Respect locked scenario information and progression rules. Show actual recordings and transcripts, not fake waveforms or scripted calls masquerading as live AI.
- SDR: preserve existing written outreach, prioritisation, funnel math, call and CRM handoff requirements. Preserve deterministic scoring and AI evaluation separation.
- GTM Engineering: use a real SQL editor, schema browser, results and test output for SQL tasks. Use a node canvas and inspector only for approved workflow tasks; do not substitute a decorative canvas for a functioning editor.
- My Work: searchable evidence portfolio with artifact type, related assessment, date, score and verification status where available; previews and appropriate privacy controls.
- My Progress: real competency breakdown and historical assessment performance, with SMB/Mid-market/Enterprise progression where defined. Do not invent readiness percentages or trends.
- Get Hired: relevant US roles where approved, source-backed compensation and job links, practice-for-role and original application actions. Do not invent vacancies or salary figures.
- Employer: campaigns, assessments, candidate scorecards and recruitment funnel based on real records. Preserve anonymous candidate identifiers and consent/introduction rules. Avoid unsupported predictions of hiring success.
- Tools Academy and Community: use mapped references only if approved for the current release. Do not turn tools into a shopping marketplace or community into an engagement-maximising feed.
- Preserve the current approved role scope. If V1 is SDR and GTM Engineering only, other tracks must remain deferred as specified.

## Engineering guardrails
- Preserve authentication, permissions, routing, database integrity, API contracts, assessment scoring, privacy, integrations and existing working functionality.
- Do not rewrite the entire application, change frameworks, reset the database, expose secrets, introduce paid API dependencies, or deploy without approval.
- Inspect git status before changes. Preserve existing uncommitted user changes. Do not discard work or force-push.
- Distinguish real, demo, empty, loading, error and unavailable states. Every visible action must work or clearly communicate its unavailable state. Do not fake successful API responses.
- Reuse components and consolidate inconsistent styling. Avoid duplicate route implementations and page-specific copies of the shared shell.

## Phase 1 — Plan mode only
Do not edit source files yet. Inspect the repository and all references. Return:
1. Current stack, branch, implementation status and relevant existing routes.
2. A route-by-route mapping of current pages to reference filenames, with proposed layout and gaps.
3. A visual audit of current UI against the references, including specific causes of the button-heavy appearance.
4. Shared design system, shell and component architecture.
5. Exact files to create/modify, existing components to retain, and any dependency changes with justification.
6. Scope conflicts, deferred features, missing documents and functionality risks.
7. An incremental plan aligned to the approved batch plan, with acceptance checks per stage.
8. How you will run the app locally and verify actual rendered pages.
Stop and wait for my approval before switching to Act mode or changing source code.

## Phase 2 — After approval only
Implement in small reviewable stages: design foundation and shell; public pages; talent home; approved core workspaces; approved specialist and employer pages; responsive and accessibility polish. Adjust order to the existing batch plan. After each stage, run relevant lint/typecheck/tests/build and report changed files, results, blockers and remaining work. Do not claim a check passed if it was not run.

## Visual acceptance and QA
Use the running application, not source code alone. Capture actual rendered screenshots where browser tooling is available and compare side-by-side with the mapped reference. Verify desktop at 1440px and 1280px, tablet at 768px, mobile at 390px and 360px. Check overflow, readable text, navigation, keyboard focus, real actions, loading/error/empty states and role-based access. Test relevant assessment flows and regression risks. If browser or image tools are unavailable, state the limitation and ask for screenshots rather than claiming visual verification.

The finished product should look like a single commercially credible MeritLane application, with distinct task-appropriate layouts and the premium visual quality of Zevidt. Do not treat this as permission to expand V1 or replace the existing implementation plan.
