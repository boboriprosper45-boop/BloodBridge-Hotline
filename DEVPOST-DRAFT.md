# Devpost submission draft
Title: BloodBridge Hotline — a voice AI agent that finds blood donors by phone
Track: Track 1: The Voice AI Agent
Tagline: One phone number. Say the blood type and city. BloodBridge finds a compatible donor near you, alerts them, and gives you a reference code for the hospital desk.

What it does: [from README intro]
How we built it: Twilio Conversation Relay for real-time speech, interruptions and DTMF; Node.js WebSocket server; LLM with tool calls (find_donors, create_request, get_request, register_donor) over a compatibility + eligibility engine; deterministic fallback engine so live calls never fail; Twilio SMS recap; outbound-call trigger for judges.
Challenges: natural turn-taking on a phone call, reading reference codes clearly, guaranteeing a working call even if the LLM is down.
Accomplishments: end-to-end live matching by voice, barge-in handling, donor registration and status lookup by reference code.
What's next: opt-in donor registry partnerships with hospitals/blood banks, more Nigerian languages, WhatsApp/SMS channels.
Testing access: call [NUMBER] or POST /api/outbound-call on [HOST] to be called back.
Repo: [GITHUB URL] (MIT)  Video: [YOUTUBE URL]
