<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/esportshub-wordmark-dark.svg">
    <img src="docs/images/esportshub-wordmark-light.svg" alt="EsportsHub" width="380">
  </picture>
</p>

<h3 align="center">Your team. Your schedule. Your competitive workspace.</h3>
<p align="center">An esports operations platform for players, captains, coaches and organizations.</p>

<p align="center">
  <a href="https://www.esportshub.tech/"><img alt="Live application" src="https://img.shields.io/badge/Open-EsportsHub-60279B?style=flat-square"></a>
  <a href="LICENSE"><img alt="MIT license" src="https://img.shields.io/badge/License-MIT-009FDF?style=flat-square"></a>
  <img alt="JavaScript frontend" src="https://img.shields.io/badge/Frontend-JavaScript-F7DF1E?style=flat-square&logo=javascript&logoColor=black">
  <img alt="Cloudflare Workers API" src="https://img.shields.io/badge/API-Cloudflare%20Workers-F38020?style=flat-square&logo=cloudflare&logoColor=white">
</p>

<p align="center">
  <a href="#features">Features</a> · <a href="#screenshots">Screenshots</a> · <a href="#competition-integrations">Integrations</a> · <a href="#architecture">Architecture</a> · <a href="#development">Development</a>
</p>

---

## Overview

EsportsHub brings competitive team operations into one browser-based workspace. Built around collegiate esports workflows, it combines roster management, scheduling, availability, attendance, match preparation, communication and league integrations.

Players see their next event, team updates and preparation tools. Staff coordinate lineups, practices and resources. Administrators manage games, teams, invitations and scoped access.

**[Launch EsportsHub](https://www.esportshub.tech/)** to sign in, set up your profile and join an invited team or follow a team as a guest.

## Features

| Workspace | Capabilities |
| --- | --- |
| **Dashboard** | Role-aware overview, next event, season snapshot, recent match results, availability graph, team news and customizable layout |
| **Teams** | Grouped full-width roster rows, captain/coach/starter/substitute sections, search, role filters, profile actions, linked FACEIT details and attendance history |
| **Schedule** | Agenda and calendar, event creation, RSVPs, event lineups, match readiness, attendance and competition filters |
| **Availability** | Shared weekly half-hour availability, coverage heatmap, hourly graph, submission counts and suggested practice windows |
| **Reports** | Scrim notes, match summaries, VOD reviews, practice reports, formatted content, images and replay codes |
| **Player Concerns** | Private submissions, threaded replies, status tracking and authorized reviewer access |
| **Messages** | Direct and team conversations, unread counts, history search, grouped messages, GIF support and queued send retries |
| **Voice & Audio** | Native team voice pilot, participant tiles, speaking indicators, mute, deafen, push-to-talk and device preferences |
| **Workshop Analysis** | Local Overwatch Workshop Inspector log processing, supported statistics and report/JSON export |
| **Organization** | Games, teams, assignments, invitations, match syncing, map pools and administrative exports |
| **Settings** | Profile customization, game accounts, themes, presence, followed teams and audio preferences |

Features depend on the user's permissions and compatible backend configuration.

### Communication and device support

Messages uses the same HUD design language as the rest of EsportsHub. Desktop retains its workspace and call dock; phones use a full-screen conversation view with a scrolling transcript and bottom composer. Dedicated compact styling targets narrow screens such as the Nokia 3210 4G's 240 × 320 display.

Team voice renders inside EsportsHub using TeamSpeak 3 and WebSpeak3 audio helpers. It remains a protected pilot requiring a separately configured gateway and compatible browser audio support. See [voice pilot documentation](voice/README.md). Ringing, screen sharing and native permission synchronization remain incomplete. UI compatibility does not establish audio compatibility.

In-app notifications support unread items, event reminders, schedule updates and read state. Closed-browser Web Push is not implemented.

### Team preparation

Personal weekly availability is shared across a player's teams. Missing submissions are treated as unknown. Staff can review suggested practice windows and attendance history. Events use Eastern Time (EST/EDT). Team reports and private player concerns have separate access rules.

### Design

EsportsHub uses Bai Jamjuree typography, angular HUD panels, violet brand accents, cyan positive states and amber warnings. Theme-aware shared controls support Cyber, light, neutral and game-inspired presets. Existing inline icons and responsive layouts are retained.

## Screenshots

These screenshots show the application running locally with fictional sample data. Messages shows the empty inbox. The 240 × 320 capture shows the dashboard in a desktop browser at feature-phone dimensions.

### Dashboard

![EsportsHub dashboard preview](docs/images/dashboard.png)

### Teams and scheduling

| Teams | Schedule |
| --- | --- |
| ![Team roster preview](docs/images/teams.png) | ![Schedule agenda preview](docs/images/schedule.png) |

### Planning and preparation

| Availability | Reports |
| --- | --- |
| ![Availability heatmap](docs/images/availability.png) | ![Report library](docs/images/reports.png) |

<details>
<summary><strong>More application screenshots</strong></summary>

### Player Concerns
![Private concern workspace](docs/images/concerns.png)

### Workshop Analysis
![Workshop analysis import](docs/images/workshop-analysis.png)

### Members
![Member directory](docs/images/members.png)

### Organization
![Organization invitation form](docs/images/organization.png)

### Settings
![Profile settings](docs/images/settings.png)

### Messages

| Desktop inbox | Mobile inbox |
| --- | --- |
| ![Desktop Messages inbox](docs/images/messages-desktop.png) | ![Mobile Messages inbox](docs/images/messages-mobile.png) |

### Feature-phone viewport

![Dashboard at 240 × 320](docs/images/feature-phone.png)

</details>

## Competition integrations

| Integration | Supported workflows |
| --- | --- |
| **NECC / LeagueOS** | Calendar import, supported match results, playoff calendar configuration and external match/check-in links |
| **FACEIT** | Team and competition discovery, regular-season linking, upcoming games, score imports, season snapshots, historical summaries and supported player statistics |

### Connecting a competition

1. Open **Organization → Match Sync** with the appropriate management permissions.
2. Select a team and choose NECC or FACEIT.
3. Configure the provider's team/calendar or team/championship identifiers.
4. Save, sync and verify imported results against the original competition.

FACEIT uses the documented [FACEIT Data API](https://developers.faceit.com/). A compatible Worker and server-side API key are required. League season IDs and championship IDs are not interchangeable. Historical imports reflect the selected competition stage. Manager-confirmed registrations and player links are not equivalent to verified account ownership.

Discovery is bounded by upstream coverage and rate limits. Automatic syncing requires the corresponding Worker scheduled trigger. Scores reflect the latest successful sync, not guaranteed live streaming. See the [feature reference](docs/FEATURE-REFERENCE.md) for detailed configuration and historical import limitations.

## Roles and access

| Role | Scope |
| --- | --- |
| Administrator | Organization-wide management, assignments and authorized review |
| Game Manager | Assigned games, teams, map pools and authorized concerns |
| Team Manager | Assigned team operations and scoped staff tools |
| Captain | Team preparation, events, lineups, attendance and reports |
| Coach | Assigned team coordination and coaching |
| Player | Assigned team tools, availability, RSVPs, reports and personal concerns |
| Guest | Limited permitted team information and followed-team views |

Substitute is a lineup designation, not an elevated permission. Following a team does not grant membership. View As Role switches between roles already assigned to the account; it does not grant new access. Private concerns are not automatically accessible to all team staff.

## Architecture

```mermaid
flowchart LR
    Browser["EsportsHub browser app"] --> Clerk["Clerk authentication"]
    Browser -->|"Authenticated requests"| API["Cloudflare Worker"]
    API --> DB["Turso / libSQL"]
    API --> NECC["NECC / LeagueOS"]
    API --> FACEIT["FACEIT Data API"]
    API --> AI["Workers AI (optional)"]
    Browser --> Local["Local Workshop analysis"]
    Browser -->|"Authorized voice session"| Gateway["Protected voice gateway"]
    Gateway --> TS["TeamSpeak 3"]
```

| Layer | Technology |
| --- | --- |
| Frontend | HTML, CSS, JavaScript |
| Hosting | GitHub Pages |
| Authentication | Clerk |
| API | Cloudflare Workers |
| Database | Turso / libSQL |
| Voice pilot | TeamSpeak 3, WebSpeak3 audio helpers |
| Local processing | Browser Web Worker, jsPDF |
| Optional support assistant | Cloudflare Workers AI |
| UI | Bai Jamjuree, HUD theme, inline SVG icons |

The Worker source, gateway deployment bundle and production secrets are maintained separately. This repository contains the static frontend and browser-side voice components, not a standalone backend.

### Repository structure

```text
esportshub/
├── index.html             # Main application
├── signin.html            # Authentication entry
├── onboarding.html        # First-time setup
├── css/
│   ├── style.css          # Base styles
│   ├── hud.css            # Shared HUD design
│   ├── voice.css          # Calling UI
│   └── feature-phone.css  # Compact layouts
├── js/
│   ├── portal.js          # State, API and team workflows
│   ├── messenger.js       # Messaging and call dock
│   ├── voice-room.js      # Voice integration
│   ├── hud.js             # Dashboard and HUD behavior
│   ├── sidebar.js         # Navigation
│   ├── workshop.js        # Local log analysis
│   └── admin-export.js    # Administrative PDF export
├── voice/                 # Audio, identity and pilot configuration
├── assets/                # Fonts, logos and game assets
└── docs/                  # Screenshots and documentation
```

## Development

Clone and serve the static frontend:

```sh
git clone https://github.com/frankrosello/esportshub.git
cd esportshub
python -m http.server 8000
```

Open `http://localhost:8000/`. Signing in and loading data still require a compatible Clerk configuration, Worker API and permitted origin. The static server does not create a local backend or sample accounts.

Basic JavaScript syntax checks with Node.js:

```sh
node --check js/portal.js
node --check js/messenger.js
node --check js/hud.js
```

Before submitting a UI change, test desktop, mobile, 320 × 480 and 240 × 320 layouts where applicable. Verify keyboard navigation, active/focus states, team switching, permission boundaries and the relevant backend workflows. The repository does not establish a comprehensive automated regression suite.

## Deployment

Publish the static frontend with its directory structure intact. Configure Clerk authentication and redirects, and deploy the compatible Cloudflare Worker independently with database credentials, permitted origins and optional provider bindings. Deploy the protected voice gateway separately when testing voice. Frontend-only styling changes do not normally require a Worker deployment.

Keep credentials and voice ticket secrets out of browser code and Git history. Enforce team-scoped access on the backend and exclude private member data from public screenshots and issues.

Administrative PDF exports are generated locally and are not restorable database backups. Workshop log analysis runs locally in the browser. The optional AI support assistant uses a curated product guide rather than reading team records or executing administrative actions.

## Documentation

| Resource | Description |
| --- | --- |
| [Feature reference](docs/FEATURE-REFERENCE.md) | Detailed workflows, competition setup and limitations |
| [HUD update notes](docs/HUD-UPDATE.md) | UI and layout documentation |
| [Onboarding notes](docs/ONBOARDING-DEMO.md) | Profile setup flow |
| [Voice pilot](voice/README.md) | Gateway setup, security and testing |
| [Administrative PDF export](docs/ADMIN-PDF-EXPORT.md) | Export behavior and setup |

## Contributing

Create a focused branch from `main` and open a pull request describing the change, testing performed and any backend or database requirements. Include redacted screenshots for visual changes. Preserve shared styling, responsive behavior and existing role-based access controls.

## Author and license

Built by **Frank Rosello** · [GitHub](https://github.com/frankrosello) · [LinkedIn](https://www.linkedin.com/in/frank-rosello/)

Released under the [MIT License](LICENSE). EsportsHub is independently developed; third-party games, leagues and services remain separate from this project.
