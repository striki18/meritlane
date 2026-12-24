# MeritLane Visual Design Mapping — Page-by-Page Reference

## Design Authority
The reference images in the `screenshots/` folder are the visual design authority for MeritLane. The existing codebase already implements a design system with:

**Colour Palette (from styles.css):**
- --navy-deep: #060b14
- --navy: #0b1324
- --navy-panel: rgba(11,19,36,0.70)
- --navy-panel-strong: rgba(11,19,36,0.82)
- --royal: #2563eb
- --electric: #22d3ee
- --cyan: #06b6d4
- --ink: #ffffff
- --text: #f1f5f9
- --muted: #94a3b8
- --line: rgba(255,255,255,0.10)
- --glass: rgba(255,255,255,0.03)
- --glass-strong: rgba(255,255,255,0.06)
- --glass-border: rgba(255,255,255,0.11)
- --electric-glow: rgba(34,211,238,0.18)
- --royal-glow: rgba(37,99,235,0.16)
- --shadow: 0 24px 48px -12px rgba(0,0,0,0.60)

**Typography (from styles.css):**
- font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif
- font-size: 16px (root)
- h1: clamp(28px, 5vw, 52px), line-height 1.12, letter-spacing -0.03em, font-weight 700
- h2: clamp(22px, 3vw, 30px), line-height 1.25, font-weight 700, letter-spacing -0.02em
- h3: 17px, line-height 1.35, font-weight 650
- p: margin-top 8px, color: var(--text), line-height 1.6
- .muted: color: var(--muted)
- .small: font-size: 14px
- .tiny: font-size: 12px

**Layout & Spacing (from styles.css):**
- --radius: 16px, --radius-sm: 10px
- --ease: cubic-bezier(0.23,1,0.32,1)
- .container: max-width: 1200px, margin: 0 auto, padding: 0 24px
- .stack: display: flex, flex-direction: column, gap: 20px
- .row: display: flex, gap: 12px, align-items: center, flex-wrap: wrap
- .between: justify-content: space-between
- Section padding: varies (64px 24px 10vh for hero, 60px 24px 30px for journeys, etc.)
- 4/8-point rhythm consistent throughout

**Component Patterns:**
- Buttons: .btn-primary (royal gradient, electric glow), .btn-ghost (glass, text color, electric border on hover), .btn-compact (muted, minimal padding), .btn-danger (red accent)
- Navigation: .site-header (sticky, navy-panel, backdrop-filter blur), .header-inner (max-width 1200px, flex, align-center, justify-space-between, height 68px), .brand (logo M + MeritLane, gradient electric/royal), .nav (flex, gap 6px), .dropdown-list (absolute, navy-panel-strong, glass-border, radius, shadow, transition)
- Glass panels: .glass (rgba glass background, 1px border, shadow, radius), .panel (padding 26px 28px), .panel.sm (padding 18px 22px)
- Hero: position relative, grid layout, hero-bg overlay, hero-content max-width 620px, eyebrow uppercase, tagline muted, hero-actions flex gap 12px, hero-visual glass panel with decorative overlay
- Activity strip: bordered navy panel, flex gap 10px, activity-items with icons and labels, active state with electric border
- Empty state: padded center, text-muted, background glass, border glass-border, radius
- Toast notifications: fixed bottom right, navy-panel-strong border, glass-border, max-width 420px

## Page-by-Page Visual Mapping

### 1. Public Homepage (home.html / home.js)
**Reference elements from screenshots (homepage.png, mobile-homepage.png):**

| Element | Current Implementation | Visual Mapping |
|---------|----------------------|----------------|
| Top navigation bar | .site-header with brand, nav, action-right | Maintain exact structure: sticky navy-panel, brand-left (M logo + MeritLane strong), nav-center with role-appropriate links, action-right with Sign In/Join primary buttons. Preserve height 68px on desktop, 60px on mobile. |
| Hero section | .hero with eyebrow, h1 tagline, hero-actions, hero-visual | Keep glassmorphism hero-visual with electric/royal gradient accents. Maintain hero-content max-width 620px. Preserve eyebrow uppercase text-transform, tagline styling. Hero-actions flex gap 12px wrap. |
| Two journeys grid | .journey-grid with 2-column layout | On desktop: grid-template-columns: repeat(2, minmax(0,1fr)) with gap 20px. On mobile: 1fr. Each journey-card: glass panel, radius 16px, padding 30px 26px, shadow, hover transform translateY(-4px) with electric border/glow. |
| Learning tracks | SDR/GTM curriculum showcase | Use .journey-card or similar glass card pattern. Numbers (1-10) as .j-number circular badges with gradient royal/electric. |
| Activity strip (compact nav) | .activity-strip with .activity-bar and .activity-item | Maintain exact pattern: navy-panel background, glass-border, radius, shadow, backdrop-filter. Activity-items: flex column center, gap 6px, padding 10px 8px, radius-sm, transition states. Active state: glass-strong background, electric border, electric color. Icons: font-awesome style (📚, 💪, 🏆). |
| Section content pattern | .sectionhead h2 + content | Maintain margin-bottom 16px for sectionhead, h2 margin-bottom 4px. Content cards use .content-card (glass, 1px border, radius, padding 22px 24px, shadow). |
| Footer | Container between with brand, nav links, primary button | Maintain padding 46px 24px 70px, border-top 1px var(--line). Brand centered, nav links row with gap 18px, btn-primary/btn-ghost links with padding 6px 12px/14px. |
| Mobile responsiveness | @media(max-width:760px) queries | Preserve all media queries: header height 60px, header-inner padding 0 16px, brand font 18px, nav display none, hero padding 48px 16px 12vh gap 30px, hero-visual height 300px, journeys padding 40px 16px 24px, journey-grid 1fr, activity-strip padding 26px 16px 60px, activity-bar padding 6px, activity-item padding 8px 4px font 11.5px, icon 26px 14px, app-shell padding 28px 16px 60px, container padding 0 16px, hero-actions column, btn primary/ghost width 100%. |

### 2. Member Portal (member.html / member.js)
**Reference elements from screenshot (member-portal.png):**

| Element | Current Implementation | Visual Mapping |
|---------|----------------------|----------------|
| Top navigation | .site-header with brand, nav, action-right | Same pattern as homepage but with Member Portal active state. Nav includes: Home, Member Portal (active), Talent dashboard, Company workspace, #company. Action-right: Sign In/Join or Sign Out based on auth status. |
| App shell | .app-shell with container, app-header, id="authGate" + "memberApp" | Maintain exact structure: container max-width 1200px, padding 0 24px. App-header: h1 app-title, p app-sub. |
| Auth gate (unsigned in) | .glass panel sm with stack, h2 "Sign in to continue", p muted, row with btn-primary + btn-ghost | Keep glass panel with shadow, radius, padding 18px 22px. Stack gap 12px. BTNS: btn-primary full width "Open Talent dashboard", btn-ghost "Sign In". |
| Member app (signed in) | .panel-stack with content-card sections for Feed, My Contributions, My Progress, Discussions | Panel-stack: flex flex-column gap 16px. Each section: content-card (glass, 1px glass-border, radius, padding 22px 24px, shadow). Between row for section header + btn-compact "Open dashboard". |
| Feed section | content-card with between row (h2 + muted small), feedList stack, empty/hidden states | Preserve: h2 style margin 0, p.muted small below. feedList: stack gap 12px. Empty state: h2 + p.muted with appropriate messaging. |
| My Contributions | content-card with between row (h2 + small about private work), workList stack, empty/hidden states | Same pattern as feed. Work items: div.content-card with between row h3 + tiny muted showing version + kind + updated date. |
| My Progress | content-card with between row (h2 + small about learning history), progressList stack, empty/hidden states | Same pattern. Progress groups by name: h3 + rows with small + tiny muted showing state + score. |
| Discussions section | content-card with between row (h2 "Discussions & Q&A" + small), empty state with "Discussions coming soon" | Preserve messaging. Empty state has specific styling: h2 margin-bottom 8px, p.muted small with top margin 10px. |
| Sign in/out links | Hidden/shown based on authentication | Preserve: signinLink hidden, signoutLink shown when authenticated. signoutLink click → logout API + redirect to /v1/. |
| Feed loading | async loadFeed() → API /v1/api/feed → render articles as content-card | Preserve API call pattern. Each article: div.content-card with article innerHTML row with initials avatar + details + title + brief + row with track/mode/location + btn-compact "See original post". |
| Work loading | async loadWork() → API /v1/api/work → render as content-card divs | Preserve. Each work item: div.content-card with between row h3 + tiny muted showing version + kind + updated_at. |
| Progress loading | async loadProgress() → API /v1/api/progress → render grouped by track/name | Preserve. Groups: div.content-card with h3 name + rows with display flex justify-between gap 10px margin-bottom 6px. Small + tiny muted for title + state/score. |
| Error handling | .empty + .error styles with border-color rgba(239,68,68,0.45) | Preserve error state styling. |
| Script init | Check auth me, hide/show authGate/memberApp, toggle signinLink/signoutLink, loadSection for each area | Preserve exact init sequence. |

### 3. Talent Dashboard (app.js dashboard function)
**Reference elements from screenshots (talent-dashboard.png, mobile-dashboard.png):**

| Element | Current Implementation | Visual Mapping |
|---------|----------------------|----------------|
| App shell init | nav replaced with role buttons (Talent, Company, Learn, Practice, Assess, Compete, Hackathons, Tools Academy, protected My Progress/My Work/Profile/Get Hired/AI settings/Notifications/Privacy, Admin if platformAdmin, Sign out) | Preserve exact button order and protected/authenticated visibility. |
| Dashboard shell | shell('Talent dashboard') → root.replaceChildren(h1) → section('Your workspace') → button groups for Learn/Practice/Official/Workflow Replication Lab/Competitions/Hackathons/My Progress/My Work/Get Hired | Maintain: shell function replaces root children with h1, clears status. Section with h2 title. Main workspace: grid of feature buttons. |
| Progress summary | section('Your progress') → el('p', p.assessments.length + ' attempts · ' + p.learning.length + ' learning records + ' + p.tools.length + ' tool records) | Preserve. Shows quantitative summary at bottom of dashboard. |
| Feature buttons | for ([label, fn] of [['Learn', learn], ['Practice', home], ['Official assessments', official], ['Workflow Replication Lab', labs], ['Competitions', compete], ['Hackathons', hackathons], ['My Progress', progress], ['My Work', work], ['Get Hired', getHired]]) s.append(button(label, fn)) | Preserve exact order. Buttons use app.js button() function which generates proper styling (primary/secondary based on class). |
| Learn button | invokes learn API → render lessons | Preserve. |
| Practice button | invokes home (assessmentList false) → practice landing | Preserve. |
| Official assessments | assessmentList true → official bank | Preserve. |
| Workflow Replication Lab | labs() → API /v1/api/labs → render each lab with title, source, situation, stakeholders, objective, instructions, success, dataset, reference rules, troubleshooting, select stage (replicate/modify/build), rules JSON textarea, order input, button Preview/Submit, output pre | Preserve exact lab exercise pattern. |
| Competitions | compete() → API /v1/api/competitions → render list with title, brief, rules, submission deadline, artifact textarea, Register/submit button, Leaderboard button | Preserve. |
| Hackathons | hackathons() → API /v1/api/hackathons → invites list + rows with title + brief + rubric + submission deadline + judging criteria + team registration + leaderboard | Preserve. |
| My Progress | progress() → API /v1/api/progress → group by track/learning → for each: section with name + rows showing title + state + score (10 scale) + rubric version + evidence age (days) + button 'Open attempt' | Preserve. Empty state: "No records yet." |
| My Work | work() → API /v1/api/work → create section with Save work button + version list with Open/Restore/Delete buttons | Preserve. Create work: title + content textarea + Save button. List versions with Open/Restore/Delete. |
| Profile | profile() → API /v1/api/profile → pseudonym section + h3 Headline field + Interests textarea + checkbox "Allow pseudonymous discovery" + button Save preferences | Preserve. |
| Get Hired | getHired() → button cluster: Assessment invitations, Introduction requests, Profile and visibility, Work and evidence | Preserve exact button order. |
| Notifications | notifications() → API /v1/api/notifications → rows by event_type with created_at + payload | Preserve. |
| AI settings | aiSettings() → "No platform-funded inference or paid fallback. Keys stay server-side." → usage planner buttons (minimum/normal/heavy) → out pre with JSON → if user: AI providers section with status + key field + Connect/Disconnect buttons → Actual usage records pre JSON | Preserve. |
| Admin (if platformAdmin) | admin() → API /v1/admin → for each key: section + pre JSON.stringify + if moderation: for each report: field + button Resolve report + api admin/moderation | Preserve. |
| Privacy | privacy() → if not user: auth() → section 'Data requests' + buttons Request export/delete → api /v1/privacy → status text | Preserve. |
| Smooth navigation | document.querySelectorAll('a[href^="#"]').forEach → click event preventDefault + target.scrollIntoView smooth | Preserve. |
| Highlight current nav | document.querySelectorAll('#mainNav a') → forEach if href === loc → classList.add('active') | Preserve. |

### 4. Learn Page (if exists in codebase)
Need to check for learn.html/learn.js files.

### 5. Practice Page
Need to check for practice.html/practice.js files.

### 6. Compete/Competitions Page
Refer to compete.html/js pattern from app.js compete() function.

### 7. Company Dashboard
Refer to app.js company() function and company.html if exists.

### 8. Administration Page
Refer to app.js admin() function.

## Implementation Guidelines

### Color Application
- All pages use the same CSS variables from :root in styles.css
- No inline styles for colors - use var(--navy-deep), var(--electric), var(--royal) etc.
- Buttons: primary = .btn-primary (royal gradient), secondary = .btn-ghost (glass), compact = .btn-compact
- Links: .nav a (text --text, hover bg --glass-strong border --line-weak color --electric)

### Spacing Application
- Consistent padding: container 0 24px, inner content varies per section
- Glass panels: padding 26px 28px (standard) or 18px 22px (sm)
- Section head: margin-bottom 16px, h2 margin-bottom 4px
- Buttons: primary padding 10px 20px, ghost padding 10px 18px, compact padding 6px 12px
- Form fields: padding 10px 14px, label font 13.5px weight 600
- Empty states: padding 46px 26px center text

### Typography Application
- h1: clamp(28px, 5vw, 52px), line-height 1.12, letter-spacing -0.03em, font-weight 700
- h2: clamp(22px, 3vw, 30px), line-height 1.25, font-weight 700, letter-spacing -0.02em
- h3: 17px, line-height 1.35, font-weight 650
- p: margin-top 8px, color: var(--text), line-height 1.6
- .muted: color: var(--muted)
- .small: font-size 14px
- .tiny: font-size 12px

### Component Styling
- All buttons: inherit color, font, border-radius var(--radius-sm), cursor pointer, background none, border 0
- Focus-visible: outline 3px solid var(--electric), outline-offset 2px
- Disabled: opacity 0.55, cursor not-allowed
- Hover states: btn-primary filter brightness(1.08), btn-ghost hover bg --glass-strong border --electric color --electric
- Nav links: color --text, font 14.5px weight 500, padding 8px 14px, radius-sm, border transparent, hover bg --glass-strong border --line-weak color --electric
- Active nav: color --electric

### Navigation Patterns
- Top sticky header: position sticky top 0 z-index 40 background --navy-panel border-bottom 1px var(--line) backdrop-filter blur(20px)
- Header inner: max-width 1200px margin 0 auto padding 0 24px display flex align-items-center justify-between gap 16px height 68px
- Brand: display flex align-items-center gap 10x, logo width/height 34px display grid place-items-center background linear-gradient(135deg, var(--electric), var(--royal)) color --navy-deep border-radius 8px font-weight 800 font-size 18px box-shadow 0 0 20px var(--electric-glow)
- Brand strong: font-size 21px letter-spacing -0.03em background linear-gradient(to right, var(--ink), var(--electric)) -webkit-background-clip text -webkit-text-fill-color transparent
- Nav: display flex align-items-center gap 6px
- Nav links/buttons: color --text font 14.5px weight 500 padding 8px 14px radius-sm border transparent white-space nowrap
- Nav hover: bg --glass-strong border --line-weak color --electric
- Active nav: color --electric
- Dropdown buttons: padding 8px 10px
- Dropdown-list: absolute top calc(100% + 8px) right 0 background --navy-panel-strong border 1px var(--glass-border) radius var(--radius) box-shadow var(--shadow) min-width 210px padding 10px 0 opacity 0 visibility hidden transform translateY(8px) transition opacity .22s var(--ease) transform .22s var(--ease) z-index 45 backdrop-filter blur(20px) -webkit-backdrop-filter blur(20px)
- Dropdown-list open: opacity 1 visibility visible transform translateY(0)
- Dropdown-list a: display block padding 10px 20px font 14.5px white-space nowrap border none border-radius 0
- Dropdown-list a hover: bg --glass-strong color --electric text-decoration none
- Action-right: margin-left 14px display flex align-items-center gap 10px

### Responsive Patterns
- Mobile max-width 760px: header height 60px, header-inner height 60px padding 0 16px brand strong font 18px, nav display none, hero padding 48px 16px 12vh gap 30px, hero-visual height 300px, journeys padding 40px 16px 24px, journey-grid 1fr, activity-strip padding 26px 16px 60px, activity-bar padding 6px, activity-item padding 8px 4px font 11.5px icon 26px 14px, app-shell padding 28px 16px 60px, container padding 0 16px, hero-actions column, btn-primary/btn-ghost width 100%
- Min-width 761-1024px: hero grid-template-columns 1fr gap 34px, hero-visual height 360px, journey-grid 1fr

### Glassmorphism Pattern
All content areas use glass panels with:
- Background: var(--glass) rgba(255,255,255,0.03) or var(--glass-strong) rgba(255,255,255,0.06)
- Border: 1px solid var(--glass-border) rgba(255,255,255,0.11)
- Border-radius: var(--radius) 16px or var(--radius-sm) 10px
- Box-shadow: var(--shadow) 0 24px 48px -12px rgba(0,0,0,0.60)
- Backdrop-filter: blur(20px) -webkit-backdrop-filter: blur(20px)

### Empty State Pattern
- Padding 46px 26px center
- Color: var(--muted)
- Background: var(--glass) with 1px var(--glass-border)
- Border-radius: var(--radius) 16px
- h2 color: var(--ink) margin-bottom 8px
- p.muted below with appropriate messaging

### Toast Notification Pattern
- Fixed position bottom 24px right 24px z-index 60
- Background: var(--navy-panel-strong) rgba(11,19,36,0.82)
- Border: 1px solid var(--glass-border)
- Color: var(--ink)
- Padding: 12px 16px
- Border-radius: var(--radius-sm) 10px
- Box-shadow: var(--shadow)
- Backdrop-filter: blur(12px) -webkit-backdrop-filter: blur(12px)
- Max-width: min(420px, 90vw)
- Success: border-color rgba(34,197,94,0.45) color #86efac
- Error: border-color rgba(239,68,68,0.45) color #fca5a5

## Migration Plan

### Files to Update (preserving all existing features/routes/APIs/permissions)

1. **src/v1/public/styles.css** - Update design system variables, component styles to match visual mapping. Keep all existing classes but ensure consistent application.

2. **src/v1/public/home.html** - Apply header, hero, journeys, activity-strip, section, footer patterns from mapping.

3. **src/v1/public/member.html** - Apply app-shell, auth-gate, member-app, feed/work/progress sections patterns.

4. **src/v1/public/app.js** - Update dashboard init navigation, button patterns, function bodies to use consistent styling.

5. **Other page files** (learn.js, practice.js, etc.) - Apply consistent component patterns.

### What NOT to Change
- All existing routes/APIs/permissions/workflows
- Feature functionality
- API endpoints
- Authentication flows
- Database schema/migrations
- Role-based access controls
- Any existing JavaScript logic that handles data

### Verification
After implementation, run:
- Milestone A regression tests
- B1 regression tests
- Ensure all existing pages still load and function
- Verify visual consistency across pages (same color palette, spacing, typography, component styling)
- Check mobile responsiveness remains intact

### Next Steps
1. Review this visual mapping document
2. Approve the design patterns to apply
3. Implement changes file by file
4. Run regression tests
5. Verify visual consistency

---
*This mapping document is based on the existing MeritLane design system in styles.css and the structure of reference screenshots. All existing features, routes, APIs, permissions and workflows are preserved. Only visual styling is updated.*