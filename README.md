<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/esportshub-wordmark-dark.svg">
    <img src="docs/images/esportshub-wordmark-light.svg" alt="EsportsHub" width="380">
  </picture>
</p>

<p align="center"><strong>One place for your roster, schedule, and team preparation.</strong></p>

<p align="center">
  <a href="https://www.esportshub.tech/">Open EsportsHub</a> ·
  <a href="#screenshots">Screenshots</a> ·
  <a href="#features">Features</a> ·
  <a href="#roles-and-access">Roles & Access</a> ·
  <a href="#competition-integrations">Integrations</a> ·
  <a href="#deployment">Deployment</a>
</p>

<p align="center">
  <a href="https://www.esportshub.tech/"><img alt="Live application" src="https://img.shields.io/badge/EsportsHub-live-7856c8"></a>
  <a href="LICENSE"><img alt="MIT license" src="https://img.shields.io/badge/license-MIT-blue"></a>
  <img alt="Frontend: JavaScript" src="https://img.shields.io/badge/frontend-JavaScript-F7DF1E?logo=javascript&logoColor=black">
  <img alt="Backend: Cloudflare Workers" src="https://img.shields.io/badge/API-Cloudflare%20Workers-F38020?logo=cloudflare&logoColor=white">
</p>

## Overview

EsportsHub is a web-based management platform for esports teams and organizations. Players can check their next match, respond to events, share availability, and review team notes. Captains, coaches, and managers can coordinate lineups, attendance, resources, and match preparation. Guests get a separate, limited view of the teams they follow.

The interface uses Bai Jamjuree, compact HUD frames, themed controls, and responsive layouts. Cyber combines black surfaces with lavender, purple, and blue; additional light, neutral, and game-inspired presets are available.

## Getting Started

Visit [esportshub.tech](https://www.esportshub.tech/), sign in, and complete the first-time setup. Follow a team as a guest or redeem an invitation to join a competitive roster. Team following does not grant membership or staff permissions.

| For players | For team staff | For organizations |
|---|---|---|
| Check schedules and RSVPs | Coordinate lineups and attendance | Manage games, teams and assignments |
| Share availability and review reports | Plan practices and review results | Configure competition syncing |
| Message teammates and manage profiles | Publish team news and preparation notes | Review authorized concerns and export records |

## Screenshots

These repository screenshots show a sample-data preview at 1440 × 1000, not live member data. They may not include newer features. Controls depend on assigned roles and configured backend services.

### Dashboard

The next event, match preparation, season record, attendance, practice hours, and team totals at a glance. Further down are the upcoming schedule, availability, contacts, map pool, notes, news, and recent results.

![Dashboard showing the featured match and season snapshot](docs/images/dashboard.png)

<details>
<summary><strong>Teams</strong></summary>

Switch teams, search the roster, open profiles, and see captain, coach, starter, and substitute groups. Authorized staff can change the lineup and review attendance. Team resources and the game’s shared map pool follow the roster.

![Teams page with grouped roster and lineup controls](docs/images/teams.png)

</details>

<details>
<summary><strong>Schedule</strong></summary>

Agenda and calendar views, team and event filters, event creation, RSVPs, lineup readiness, attendance, and NECC match links.

![Schedule agenda with an event selected](docs/images/schedule.png)

</details>

<details>
<summary><strong>Availability</strong></summary>

A weekly team heatmap, shared personal availability, suggested practice windows, and submission totals. Times use Eastern Time with 12-hour labels.

![Team availability heatmap and suggested practice times](docs/images/availability.png)

</details>

<details>
<summary><strong>Reports</strong></summary>

A searchable library for scrim notes, VOD reviews, match summaries, and practice reports, with type and category filters.

![Scrim and VOD report library](docs/images/reports.png)

</details>

<details>
<summary><strong>Player Concerns</strong></summary>

A formatted writing interface and private conversations with authorized reviewers. Authors can follow replies and the conversation’s status.

![Private player concern editor and conversation list](docs/images/concerns.png)

</details>

<details>
<summary><strong>Workshop Analysis</strong></summary>

Import an Overwatch Workshop Inspector log by dropping a file or choosing one. Analysis runs locally in the browser.

![Workshop log import interface](docs/images/workshop-analysis.png)

</details>

<details>
<summary><strong>Members</strong></summary>

A searchable directory, separate member and guest lists, scoped assignments, and an invitation launcher. Administrators can directly assign a player to the substitute lineup.

![Member directory and scoped assignment editor](docs/images/members.png)

</details>

<details>
<summary><strong>Organization</strong></summary>

Games and teams, game-filtered Up/Down ordering, creation and deletion controls, recoverable deleted items, and a unified Match Sync tab with separate NECC and FACEIT provider settings, plus administrative tools.

![Organization games and teams management](docs/images/organization.png)

</details>

<details>
<summary><strong>Profile Settings</strong></summary>

A banner and avatar header, profile tabs, identity fields, presence preferences, and an expandable preview. Existing edits stay in place while switching sections.

![Profile customization in Settings](docs/images/settings.png)

</details>

## Features

### Dashboard and Team Updates

- Choose a default dashboard team and switch between accessible teams.
- Show a role-aware dashboard with the information and actions relevant to the active role.
- Feature the next event without repeating it in the upcoming schedule below.
- Open RSVP and match readiness directly from the featured event.
- Review season win/loss record, recorded attendance rate, and scheduled practice hours.
- See the **three most recent completed match results**.
- Read formatted team news, open the full news reader, and publish or edit articles when authorized.
- Review recent reports, team contacts, current map rotation, and relevant follow-up tasks.

### Rosters and Organization

- Group captains, coaches, starters, and substitutes with consistent role labels and profile controls.
- Show usernames first; guest-facing rosters disclose real names only when the player opts in.
- Keep guests out of competitive rosters and separate from members in the directory.
- Support multiple team, game, and organization assignments per account.
- Assign substitutes directly while retaining player permissions; lineup status is separate from administrative access.
- Manage games and teams in Organization, with Up/Down ordering and game-specific filters.
- Confirm team deletion and use the existing deleted-item recovery flow.
- Maintain shared map pools per game, grouped by mode, with images and date-based restrictions. Game managers can edit their assigned game’s pool.

### Events, Availability, and Attendance

- Let assigned players and authorized staff create team events through a popup composer.
- Browse agenda or calendar views, filter event types, and switch between teams or all accessible teams.
- Collect Going, Maybe, or Not Going responses and choose each event’s starters and substitutes.
- Review lineup confirmation, warmup time, and preparation notes. Captains use the NECC match link for check-in.
- Keep event editing, deletion, result management, and attendance controls scoped to authorized users.
- Share one personal weekly availability schedule across all of a player’s teams.
- Open availability in team view; edit personal half-hour slots with draft retention and mobile hold-and-drag selection.
- Show five proportional availability shades, empty slots, and a green state when every starter is available. Hover, focus, or tap a slot to inspect players.
- Suggest practice windows from submitted schedules while identifying missing availability as unknown.
- Track Present, Late, Excused, Absent, and Unrecorded attendance, with separate starter/substitute groups and searchable history.
- Display event times in **Eastern Time (EST/EDT)**, including daylight saving changes.

### Reports and Private Concerns

- Write scrim, VOD, match, and practice reports with headings, emphasis, lists, quotes, links, and spacing controls.
- Organize notes as General, Review, Strategy, Opponent Scouting, or Training.
- Add map names, VOD replay codes, image uploads, and hosted video links.
- Allow assigned players to publish reports and edit their own; authorized staff can manage team reports.
- Submit named private concerns, edit submissions, and exchange formatted replies with authorized reviewers.
- Let authorized game managers and administrators close or reopen concerns. Closed conversations do not accept new replies.

### Profiles, Search, and Notifications

- Guide new accounts through first-time profile setup.
- Customize display name, pronouns, biography, avatar, banner, primary/accent colors, decorations, and profile effects.
- Add an About Me GIF and HTTPS profile connections such as GitHub, LinkedIn, and Battle.net. Connections are links, not verified account integrations.
- Keep drafts across profile tabs and background updates; cache loaded profiles during the current session.
- Open a mini profile from the account control and a full profile from the avatar or View Full Bio.
- Show team role badges and games played based on recorded attendance, rather than claiming unrecorded matches.
- Change Online, Away, Do Not Disturb, or Invisible preferences from the mini profile. Presence uses recent activity, rather than a permanent online flag.
- Search accessible pages, teams, and members with **Command+K on Apple devices** or **Ctrl+K elsewhere**.
- Use the notification popover for unread items, event actions, Mark All as Read, and preferences. Reminders are in-site; they are not closed-browser push notifications.
- Choose Cyber, Black / Dark Grey, White, System, or game-inspired themes. The logo’s Hub color follows the theme highlight.

### Messaging and Administrative Tools

- Open direct conversations, search contacts, review message history, and manage conversation preferences.
- View unread counts, presence, and read receipts where available.
- Use GIF attachments or configured GIF search; availability depends on backend configuration.
- Retry queued messages when connectivity returns. Browser-local queues are not a substitute for server-confirmed delivery.
- Administrators can export selected records to a locally generated PDF through Organization → Data Export, with a compatible Worker. Exports may contain private information; they are not restorable database backups.

### Workshop and Competition Tools

- Analyze supported Overwatch Workshop Inspector text logs locally in a Web Worker, with a 20 MB import limit.
- Review map/team information, hero usage, final blows, deaths, eliminations, damage, healing, and ultimates where present in the log.
- Export analysis as JSON or create a report from the summary. Raw logs are not uploaded automatically.
- This is EsportsHub’s basic built-in analyzer, not the hosted Parsertime service or its full skill-rating system.
- Configure NECC / LeagueOS calendar syncing and supported match-result retrieval through the backend.
- Preserve saved results when NECC data cannot be verified or is unavailable. League check-ins remain on NECC.

## Competition Integrations

FACEIT searches default to the selected team's supported game (for example, Overwatch 2 / `ow2`). Managers can change the game filter or choose All games. Competition results prioritize numbered seasons from highest to lowest, then start dates when available. Search is limited to the first 100 results returned by FACEIT; refine broad queries by league name. This feature requires the matching Worker update.

Competition syncing is optional and configured per team under **Organization → Match Sync**. Select a team using the shared, game-filtered selector, then switch between the **NECC** and **FACEIT** tabs. The selected team is retained when switching providers, and each provider has independent settings. Imported events appear in the existing schedule and results interface.

| Integration | Configuration | Information |
|---|---|---|
| NECC / LeagueOS | Team or calendar URL; optional playoff calendar | Match schedule, supported results and match links |
| FACEIT | FACEIT team ID, competition ID and competition type | Linked-team dashboard, roster where available, upcoming matches and imported results |

### FACEIT setup

The FACEIT frontend is included on `main`, but requires the separately deployed FACEIT-enabled Worker. The integration is designed around the [FACEIT Data API](https://developers.faceit.com/), not scraping.

1. Configure a server-side FACEIT API key as an encrypted Worker secret. Use the binding name expected by your deployed Worker; never put the key in frontend JavaScript.
2. Open **Organization → Match Sync** as an authorized manager, select a team, and open the **FACEIT** tab.
3. Choose **Link FACEIT team**, search for the FACEIT team by name, and select the correct result. Select Championship or Tournament, search for the competition by name, and select it. Expand **Enter ID manually** if search does not find the desired record. Name search requires the updated Worker search endpoint.
4. Select **Link FACEIT team**, then **Sync FACEIT matches**.
5. Check the dashboard and schedule against the original competition. Verify the opponent, timestamp and score before relying on imported data.

The FACEIT dashboard is hidden for unlinked teams. Authorized managers can configure unlinked teams from the FACEIT tab in Organization → Match Sync. If the settings cannot load, the tab displays an error rather than disappearing. Unlinking disables the connection without deleting previously imported events. Automatic syncing requires a compatible Worker and its scheduled trigger. Live API and end-to-end integration validation are not established by this repository alone.

### NECC setup

Open **Organization → Match Sync → NECC**, select a team, configure the LeagueOS calendar or team link, optionally add a separate playoff calendar, then import the schedule. NECC bulk synchronization and administrator-only university discovery remain in the NECC tab. Result and playoff-label verification may require separately configured Cloudflare Browser Rendering. Scheduled synchronization requires the Worker cron trigger. League check-in remains on NECC.

## Roles and Access

Access is scoped to the account’s assigned teams and games. **View As Role** switches between roles already assigned to the signed-in user; it does not grant new permissions.

| Role | Intended Access |
|---|---|
| **Administrator** | Organization-wide games, teams, member assignments, invitations, and administrative review. |
| **Game Manager** | Assigned games and their teams, shared map pools, and authorized private-concern review. |
| **Team Manager** | Assigned team operations, events, lineups, attendance, reports, and scoped team operations; competition sync permissions depend on the assigned management role. |
| **Captain** | Assigned team preparation, events, lineups, attendance, and reports. |
| **Coach** | Assigned team events, reports, lineups, attendance, and coaching coordination. |
| **Player** | Assigned team tools, event creation, availability, RSVPs, reports, personal concerns, and permitted guest invitations. Player navigation shows Invite Guests instead of Members. |
| **Guest** | A limited dashboard for assigned teams, with permitted event information, public roster details, and team news. No private team tools or member directory. |

**Substitute** is a player lineup designation. It does not confer staff or administrative permissions. Captains, coaches, and team managers do not automatically receive access to other players’ private concerns.

### Administrative Data Export

Administrators can use **Organization → Data Export** with a compatible Worker. The responsive record selector supports search, selection counts, bulk selection, paper and theme preferences, and export progress. PDFs are generated locally and can contain private records; they are not restorable database backups.

### AI Support Assistant

Signed-in users can open **Help** from the bottom-right corner of the application. The assistant answers questions about navigation, scheduling, availability, rosters, reports, concerns, messaging, profiles, invitations, role permissions, NECC/FACEIT, Workshop Analysis and administrative exports. It uses Cloudflare Workers AI and a curated product guide; it does not read team records or execute administrative actions. Chats are held in browser memory and reset when the account or active role changes. Avoid including sensitive information in questions.

Deployment requires the AI-enabled Worker and a Workers AI binding named `AI`. The authenticated `POST /support/chat` route validates message length and role order, applies per-user rate limiting, and uses the active role categories and page (not private records) as context. AI inference may incur Cloudflare usage charges. Configure production rate and spending limits before enabling broadly. See [Workers AI bindings](https://developers.cloudflare.com/workers-ai/configuration/bindings/).

## Technology

| Layer | Technology |
|---|---|
| Frontend | Static HTML, CSS, and JavaScript |
| Typography and icons | Bai Jamjuree and inline Heroicons outline SVGs |
| Authentication | Clerk |
| API | Cloudflare Workers |
| Database | Turso / libSQL |
| Frontend hosting | GitHub Pages |
| Images | Existing Worker/database upload routes; no separate storage bucket required |
| Workshop processing | Browser Web Worker |
| Match integration | NECC / LeagueOS and optional FACEIT Data API v4 (requires compatible Worker) |

## Architecture

```mermaid
flowchart LR
    Browser["EsportsHub browser app"] --> Clerk["Clerk authentication"]
    Browser -->|"Authenticated API requests"| Worker["Cloudflare Worker"]
    Worker --> Database["Turso / libSQL"]
    Worker --> NECC["NECC / LeagueOS"]
    Worker --> FACEIT["FACEIT Data API"]
    Browser --> Analyzer["Local Workshop Web Worker"]
```

The frontend is static. Authentication, authorization, persistence and competition API credentials belong to the backend. Workshop processing runs in the browser.

| Path | Purpose |
|---|---|
| `index.html`, `signin.html`, `onboarding.html` | Application entry, sign-in and onboarding |
| `js/portal.js` | Application state, team workflows and API requests |
| `js/hud.js`, `js/sidebar.js`, `css/` | HUD, navigation and styling |
| `js/messenger.js` | Direct messaging |
| `js/workshop.js` | Local Workshop analysis |
| `js/admin-export.js`, `js/vendor/` | Administrative PDF generation |
| `assets/` | Fonts, logos, maps and other static assets |
| `docs/` | Feature notes, screenshots and third-party licenses |

The Worker source and production secrets are managed separately and are not included in this frontend repository.

## Local Development

Serve the frontend from the repository root:

```sh
python3 -m http.server 8000
```

Open `http://localhost:8000/`. Authentication and team data still require a configured Clerk instance, Worker API, and permitted frontend origin. Serving these files alone does not create a demo backend. The sample-data fixture used for screenshots is excluded from the deployment package.

The shipped frontend uses inline icons and needs no runtime icon library. For a basic syntax check of the application scripts (Node.js required):

```sh
node --check js/portal.js
node --check js/messenger.js
```

The current repository does not include a dashboard regression test suite. Before publishing changes, verify desktop and mobile navigation, sign-in, role-scoped access, team switching, and the relevant feature against a test backend.

## Deployment

1. Publish the frontend with `index.html`, `css/`, `js/`, and `assets/` preserved. Include `js/workshop.js` and all map/logo assets.
2. Configure and deploy the Cloudflare Worker separately, with its database connection, Clerk verification settings, permitted frontend origin, and any required NECC or FACEIT services. Deploying GitHub Pages does not deploy the Worker.
3. Keep Worker secrets and database credentials in deployment secrets, outside browser code and Git history.
4. Configure Clerk for the production origin and supported sign-in redirects.
5. Test sign-in, team access, an event response, profile changes, and staff controls using the appropriate roles after deployment.

Image uploads use the existing Worker/database routes with a 4 MB limit. Videos are added by hosted link. No Supabase project or R2 bucket is required by this upload flow. Discord bot integration is not included.

### Security and Privacy

Use least-privilege roles, enforce team and game authorization on the Worker, and keep credentials out of Git history. Do not include live member records, private conversations, or tokens in screenshots, issues, or public contributions. Frontend visibility rules are not a replacement for server-side authorization.

## Documentation and Contributing

See [HUD update notes](docs/HUD-UPDATE.md), [onboarding notes](docs/ONBOARDING-DEMO.md), and [administrative PDF export](docs/ADMIN-PDF-EXPORT.md).

For changes, create a branch from `main`, keep commits focused, and open a pull request describing the behavior changed, testing performed, and any required backend deployment or configuration. Include redacted screenshots for UI changes where helpful.

## Author and License

Built by **Frank Rosello**. [GitHub](https://github.com/frankrosello) · [LinkedIn](https://www.linkedin.com/in/frank-rosello/)

Released under the [MIT License](LICENSE). EsportsHub is independently developed; third-party game and league services remain separate from this project.


### Future FACEIT seasons

Competition search derives season options from live search results instead of hardcoding season numbers. Use Refresh league seasons, select a discovered season, and optionally exclude qualifiers and playoffs. The official Overwatch league history is linked separately. Regular league discovery and team schedule syncing are not guaranteed by the documented Data API; league URL IDs must not be assumed to be championship IDs. Existing links are not automatically migrated to a new season.


### Regular FACEIT League season sync

Choose Organization → Match Sync → FACEIT, select a game and team, and choose **Regular league season**. Enter a season number and optional region/division (e.g. `11 NA Open`). The Worker searches published championship records by season-name prefix, excludes qualifiers/playoffs, and returns regular-season stages. Select the actual division championship and save the link. If discovery misses a stage, choose **Find from match room** and paste an official FACEIT match room URL from that stage; the Worker resolves its championship through the documented match and championship endpoints. The parent league/season URL is not a championship ID. Requires the league-sync Worker update. Existing sync imports only the linked team's matched events, with a 1,000-match scan cap per competition and no automatic migration to a new season. Future season numbers are not hardcoded. Coverage depends on FACEIT public API availability and naming; live verification is required.


### Support chat and FACEIT picker refresh

The support assistant has a fixed header and composer with stacked suggested questions in its scrolling conversation. FACEIT team and competition selectors have full-width search fields, visible selection summaries and responsive result cards. Selecting a FACEIT team reveals a Find team competitions action. Discovery is explicitly requested to avoid unnecessary FACEIT rate-limit errors; manual search is available under a collapsed section. Suggestions come from public team tournament registrations and recent matches with an exact team ID match. Active/upcoming statuses are prioritized when available. Select a suggested competition and save the link before syncing. The existing one-competition-per-team configuration remains unchanged. Discovery checks up to three roster members' recent 120-day match histories (100 records each), up to 12 championship details and 100 tournament records; registrations without published matches may not appear. Manual season and match-room lookup remain available. Requires the Worker supporting `kind=teamcompetitions`.


The support assistant reuses native messenger transcript, identity, composer, HUD buttons and navigation icons, with layout-only support CSS. FACEIT selection progressively reveals competition controls after team selection and hides secondary search options until needed. Discovery permits one in-flight request per picker and does not automatically retry upstream rate limits.


### Preseason FACEIT registration

Select a FACEIT team, then open **Already registered for a league?**. Enter season, region, division and regular-season dates, confirm existing registration, and save. The Overwatch S11 NA Open preset uses December 14, 2026–February 14, 2027. Status is calculated on page load using UTC calendar dates: Registered before start, Active during the regular season, Completed afterward. This is manager-confirmed participation, not API-verified registration. The Worker validates the FACEIT team identity and retains pending registration without requesting nonexistent championship matches. Once the real division championship appears, select it via competition discovery or match-room lookup, and save to enable synchronization; the backend checks matching game, season, region and division in the championship metadata. No automatic enrollment or automatic championship linking is claimed. Requires the league-registration Worker update; one competition per team remains supported.


### Past FACEIT seasons

In Organization → Match Sync → FACEIT, expand **Past FACEIT seasons** to add, edit or remove completed-season summaries. Record game, season, region, division, historical team name, optional dates, wins/losses/draws, placement and notes. Records are manager-confirmed and stored independently of the current competition link. Team members can view them on the dashboard; only game managers and administrators can change them. The updated Worker creates the history table on demand and uses team-scoped, allowlisted parameterized SQL. Historical summaries do not automatically fetch old matches or verify results against FACEIT. Optional dates, if entered, must be in the past. Up to 200 entries per team; the same game/season/region/division updates the existing record.


### Import historical FACEIT results

Open Past FACEIT seasons → Add/Edit past season → Import from FACEIT. Enter game and season, search/select the historical FACEIT team and completed championship (or enter their IDs), and import. The Worker validates the game, season, completed championship and exact team ID. It scans up to 1,000 matches and reads official placement ranges from championship results when available. Review the score preview, apply the imported values, confirm and save the summary. Regular-season and playoff stages are distinct; the import reflects the selected championship only. It does not invent missing rankings, automatically combine stages, or modify the active league link or event calendar. The stored record is a manager-reviewed summary; individual scores are previewed but not stored as historical events. Repeat the import to refresh the summary. Requires the history-sync Worker. The lookup is bounded and rate limited; incomplete scans are labeled.


Use **Find past seasons** under Past FACEIT seasons to discover completed, numbered championships returned by the linked team's competition search. Select Import to populate the game, season, historical team and championship IDs and fetch the results preview. Region and division must still be reviewed or entered before saving. Discovery is cached in the open settings view for five minutes. The existing Worker discovery endpoint has bounded recent-history coverage; older seasons or teams with a different historical FACEIT ID may require manual search. No automatic save or background polling occurs.


### Direct historical championship discovery

Find past seasons defaults to the previous registered season and current region/division when available. Expand Historical search options to change the season, filter, or historical FACEIT team ID. The updated Worker searches past championships, checks exact team IDs against results and subscription records, and returns unverified candidate stages separately. Each direct search is bounded to six stages and 18 upstream requests; some registrations and results may be beyond the scanned pages. Select a candidate to check/import using the existing results preview. No season number falls back to bounded player-history discovery. The saved history count refers only to saved EsportsHub records. No claims of complete coverage or automatic membership verification by name. Deploy the direct-history Worker before using this feature.


### FACEIT match history and compact dashboard widget

Schedule supports FACEIT Games, NECC Games, Other Games and All Games & Events. Profile appearance counts are grouped by provider. The compact dashboard widget displays the synced season record and last scored match, including an in-progress score when available; use Customize Dashboard to drag or move the FACEIT card with the existing directional controls, Save Layout to retain the position, and Auto Arrange to restore automatic placement. Historical season import can sync completed matches into the calendar. Player stats use published FACEIT per-round fields, and exact username matches are suggested for manager confirmation; no automatic identity assignment. Staff can sync individual match stats and managers can link roster members. Deploy the provider-match-stats Worker. Up to three missing match statistics are fetched per competition sync; individual stats may be unavailable for some games. Scores are last synced, not live streaming.
