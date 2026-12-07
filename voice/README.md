# EsportsHub native team voice pilot

The native voice room renders directly inside Messages using EsportsHub styles and WebSpeak3's microphone/audio helpers. It does not load an iframe or the WebSpeak3 website. The existing authenticated Worker issues a single-use, short-lived ticket for the user's assigned TeamSpeak channel.

## Gateway
- Install the matching native voice gateway bundle on the existing pilot host, port 8091. Do not replace the original port 8080 service or native TeamSpeak UDP address.
- Keep Cloudflare Access enabled and restricted to approved testers. Authenticate to the pilot hostname in the same browser profile as EsportsHub.
- Keep gateway EH_VOICE_ENABLED=0 and EH_VOICE_DIRECT_ENABLED=0 until the protected test is ready. The pilot uses the existing private ticket secret and exact allowed EsportsHub origins.
- The direct WebSocket mode validates the signed ticket before upgrading, never exposes it in a URL, and checks the assigned TeamSpeak channel before allowing audio.

## Test
- With the gateway updated, approved users can click Start / Join Call, then Join voice. Check two-way audio, speaking indicators, mute, deafen, push-to-talk, volume, sensitivity, leave and reconnect.
- Verify that unassigned teams and roles are denied, that native channel permissions remain authoritative, and that a user cannot hear other channels.
- Firefox, mobile and real TeamSpeak audio need live testing. The local gateway build, authorization unit checks and HTTP/WebSocket smoke test passed. Immediate membership revocation, native permission synchronization, ringing and screen sharing remain unimplemented.
