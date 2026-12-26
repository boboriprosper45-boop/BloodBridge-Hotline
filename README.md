# 🩸 BloodBridge Hotline — Twilio Voice AI Hackathon

**Track 1: The Voice AI Agent.** When a patient needs blood urgently, families in Nigeria often race between hospitals and blood banks, calling around for a compatible donor. BloodBridge is one phone number anyone can call — no app, no internet, no literacy barrier. Say the blood type and city; the agent finds compatible, eligible volunteer donors nearby, alerts the best match, gives you a reference code for the hospital desk, and texts you a recap. Callers can also register as donors by voice, and check a request by its reference code.

- Hackathon: Twilio Voice AI Hackathon ($30,000; Track 1 first place $7,500), closes 25 Jan 2027 5pm PT
- Stack: **Twilio Conversation Relay** (real-time STT/TTS, interruptions, DTMF) + Node.js WebSocket server + optional OpenAI-compatible LLM with tool calls + Twilio SMS
- Safety: emergency guidance in the agent prompt; demo donor registry is fictional and labelled as such

## How a call works
```
Caller --PSTN--> Twilio number --HTTP--> POST /twiml
/twiml returns <Connect><ConversationRelay url="wss://HOST/ws" .../></Connect>
Twilio --WebSocket--> /ws
  setup     -> new session keyed by callSid
  prompt    -> caller transcript -> agent (LLM + tools, or deterministic engine)
               -> spoken reply streamed back as {type:"text", token, last:true}
  interrupt -> barge-in: in-flight reply abandoned, caller takes the floor
  dtmf      -> 0 = repeat greeting, 9 = goodbye + end session
Tools: find_donors (compatibility + 56-day eligibility + same-city ranking),
       create_request (match + BB-XXXX reference), get_request, register_donor
After a match: SMS recap to the caller via Twilio Messages API.
Judge trigger: POST /api/outbound-call {"to":"+1..."} makes BloodBridge call you.
```

## Run locally (no Twilio account, no API key needed)
```
npm install
npm test     # mock Conversation Relay session: 8 checks, no network
npm start    # http://localhost:8080  (deterministic mode without LLM_API_KEY)
```
With `LLM_API_KEY` set (see `.env.example`), replies come from the LLM with the same tools; if the LLM call fails, the deterministic engine answers instead, so a live call never dies.

## Going live (Twilio side)
1. Register for the hackathon on Devpost, create a Twilio account, request the $25 promo code (Conversation Relay is not available on trial accounts; request by 22 Jan 2027 noon PT).
2. Deploy this repo to any HTTPS/WSS host (Render, Railway, Fly.io, a VPS) and set `PUBLIC_HOST`, Twilio credentials, and optionally `LLM_API_KEY`.
3. In Twilio Console → Phone Numbers → your number → Voice Configuration: **A call comes in** → Webhook → `https://YOUR_HOST/twiml` (HTTP POST).
4. Call the number and say: “I need O negative blood in Lagos, urgently.”
5. Keep the number and host live through judging (4–16 Feb 2027).

## Judging criteria mapping
- **Technological Implementation:** Conversation Relay protocol handled end to end (setup/prompt/interrupt/dtmf), tool-calling LLM with deterministic fallback, SMS + outbound-call APIs, latency logging per turn.
- **Design:** 1–3 spoken sentences per reply, reference codes read digit by digit, barge-in support, DTMF shortcuts, graceful error recovery.
- **Potential Impact:** a phone-first donor-matching hotline for a real, time-critical problem; works on any phone.
- **Innovation:** voice-first donor registry + compatibility/eligibility engine + reference-code workflow for hospital desks.
- **Presentation:** demo video opens on a live call being matched in the first 15 seconds.

## License
MIT — see `LICENSE`.
