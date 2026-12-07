# EsportsHub team voice — protected pilot

The embedded team call panel replaces the standalone launcher. Team members can start or join an assigned existing TeamSpeak 3 channel from Messages. Administrators use Messages → Voice Settings to map channel IDs and select eligible team roles. Native TeamSpeak permissions remain authoritative.

## Pilot deployment

- Start the separate authenticated WebSpeak3 pilot bundle on loopback port 8091. Leave the existing WebSpeak3 service on port 8080 unchanged. The legacy compose.yaml here was for the standalone preview and does not implement ticket verification; do not use it for embedded calls.
- Route voice-pilot.esportshub.tech to http://127.0.0.1:8091 through the existing named Cloudflare Tunnel. Require Cloudflare Access on the entire hostname including WebSockets.
- Deploy the matching Worker with voice authorization and mapping routes in a test environment. Configure the same private ESPORTSHUB_VOICE_TICKET_SECRET on the Worker and gateway. Never commit credentials.
- For a restricted pilot on main, keep ESPORTSHUB_VOICE_ENABLED=false and gateway EH_VOICE_ENABLED=0 until the Worker with voice-status and tester allowlisting is deployed. For restricted testing, use ESPORTSHUB_VOICE_MODE=pilot and ESPORTSHUB_VOICE_PILOT_USER_IDS with the approved internal EsportsHub user IDs. An empty list denies everyone. After successful live testing, set ESPORTSHUB_VOICE_MODE=team for automatic eligibility based on authenticated team membership and configured team roles; no user-ID list is needed. In both modes the server requires a valid channel assignment and issues tickets only after role and membership checks. The frontend config can be enabled because the server gates button visibility and all launch tickets; unlisted users cannot launch a call. Keep Cloudflare Access restricted to the same testers. Use test-only TeamSpeak channels and explicitly selected existing accounts; do not alter the main site's other settings.
- Sign in to Cloudflare Access in a top-level tab before starting an embedded call from the authenticated test frontend.

## Required before public rollout

- Test two authorized users, two-way audio, participant list, mute, deafen, push-to-talk and leave.
- Verify channel isolation, rejection of guests/unassigned users, role permissions and native TeamSpeak channel restrictions.
- Test logout and membership revocation. Immediate active-call revocation is not yet implemented; sessions have a 30-minute lease.
- Test Firefox, mobile, microphone delegation, Access session behavior and normal messaging.

Screen sharing, direct call ringing, live presence outside the active room and automatic native TeamSpeak permissions synchronization are not implemented. Do not enable public calls or remove Access before live pilot verification.
