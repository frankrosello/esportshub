# EsportsHub voice — WebSpeak3 preview

The headset button in Messages opens the self-hosted WebSpeak3 client in a separate tab, preserving the existing chat. The feature is disabled in config.json until a real gateway is available. No Clerk tokens or passwords are sent to WebSpeak3.

## Deployment

1. Install Docker Desktop on the voice host. Start TeamSpeak 3 and arrange a reachable public UDP endpoint (a suitable UDP tunnel or VPS). Set a TeamSpeak server password and restrict private channels using TeamSpeak channel permissions. Do not publish passwords or privilege keys in config.json.
2. Set TS_SERVER to the actual reachable TeamSpeak hostname and port, and VOICE_ORIGIN to the exact HTTPS origin of your gateway. Run docker compose -f voice/compose.yaml up -d. Port 8091 avoids the common 8080 conflict. The upstream gateway is bound to loopback only.
3. Configure a named Cloudflare Tunnel or another HTTPS reverse proxy to http://127.0.0.1:8091. Require an identity-aware access policy for approved players on the entire gateway including WebSocket upgrades. Test that the policy rejects unauthorized direct access. The EsportsHub sign-in check is not gateway authentication. Do not expose the gateway without these protections.
4. Set enabled to true and gateway to the verified HTTPS URL in voice/config.json. Publish the frontend only after testing.
5. Test two authorized players joining the same channel, audio in both directions, mute, deafen, channel restrictions, and logout. Test unauthorized direct gateway access and Safari/iPhone separately (upstream Safari support is experimental).

## Scope

This is a first-stage browser voice launcher, not a native call subsystem. Direct/group call invitations, incoming-call notifications, in-page audio, Clerk-to-gateway SSO, and automatic team-to-TeamSpeak permission synchronization are not implemented. Enforce permissions in TeamSpeak independently. The upstream gateway is public beta; pin a tested image digest before production and review updates.

Upstream: https://github.com/WebSpeak3/webspeak3
