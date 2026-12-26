import http from "node:http";
import { WebSocketServer } from "ws";
import { agentReply, GREETING } from "./src/agent.js";

const PORT = process.env.PORT || 8080;
const sessions = new Map();
const recentCalls = [];

function publicHost(req) {
  return process.env.PUBLIC_HOST || req.headers["x-forwarded-host"] || req.headers.host;
}

function twiml(req) {
  const host = publicHost(req);
  const voice = process.env.TWILIO_VOICE || "Google.en-US-Neural2-F";
  const language = process.env.TWILIO_LANGUAGE || "en-US";
  return `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Connect>
    <ConversationRelay url="wss://${host}/ws" voice="${voice}" language="${language}" welcomeGreeting="${GREETING}" dtmfDetection="true" interruptible="true" />
  </Connect>
</Response>`;
}

async function sendSms(to, body) {
  const sid = process.env.TWILIO_ACCOUNT_SID, token = process.env.TWILIO_AUTH_TOKEN, from = process.env.TWILIO_PHONE_NUMBER;
  if (!sid || !token || !from || !to) return { skipped: true };
  const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
    method: "POST",
    headers: { Authorization: "Basic " + Buffer.from(`${sid}:${token}`).toString("base64"), "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ To: to, From: from, Body: body }),
  });
  return { ok: res.ok, status: res.status };
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  if (url.pathname === "/twiml" || url.pathname === "/voice") {
    res.writeHead(200, { "Content-Type": "text/xml" }); return res.end(twiml(req));
  }
  if (url.pathname === "/healthz") {
    res.writeHead(200, { "Content-Type": "application/json" });
    return res.end(JSON.stringify({ ok: true, service: "bloodbridge-hotline", llm: Boolean(process.env.LLM_API_KEY) }));
  }
  if (url.pathname === "/api/outbound-call" && req.method === "POST") {
    // Judge trigger: POST {"to":"+1..."} and BloodBridge calls them.
    let body = ""; for await (const chunk of req) body += chunk;
    const { to } = JSON.parse(body || "{}");
    const sid = process.env.TWILIO_ACCOUNT_SID, token = process.env.TWILIO_AUTH_TOKEN, from = process.env.TWILIO_PHONE_NUMBER;
    if (!to || !sid || !token || !from) { res.writeHead(400, { "Content-Type": "application/json" }); return res.end(JSON.stringify({ error: "to and Twilio credentials required" })); }
    const r = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Calls.json`, {
      method: "POST",
      headers: { Authorization: "Basic " + Buffer.from(`${sid}:${token}`).toString("base64"), "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ To: to, From: from, Url: `https://${publicHost(req)}/twiml` }),
    });
    res.writeHead(r.ok ? 200 : 502, { "Content-Type": "application/json" });
    return res.end(JSON.stringify({ ok: r.ok, status: r.status }));
  }
  if (url.pathname === "/") {
    res.writeHead(200, { "Content-Type": "text/html" });
    return res.end(`<!doctype html><title>BloodBridge Hotline</title>
<body style="font-family:system-ui;max-width:720px;margin:40px auto;padding:0 20px;line-height:1.6">
<h1>🩸 BloodBridge Hotline</h1>
<p>A real-time voice AI agent on <b>Twilio Conversation Relay</b> that matches urgent blood requests to nearby volunteer donors — by ordinary phone call, no app or internet needed for the caller.</p>
<p>Call the demo number and say: <i>“I need O negative blood in Lagos, urgently.”</i></p>
<p>Health: <a href="/healthz">/healthz</a> · TwiML webhook: <code>POST /twiml</code> · Relay WebSocket: <code>/ws</code></p>
<p style="color:#666">Demo donor registry contains fictional records. In an emergency, call emergency services and go to the nearest hospital.</p>
</body>`);
  }
  res.writeHead(404); res.end("not found");
});

const wss = new WebSocketServer({ server, path: "/ws" });
wss.on("connection", (ws) => {
  let session = { history: [] };
  let currentTurn = 0;
  ws.on("message", async (raw) => {
    let msg; try { msg = JSON.parse(raw.toString()); } catch { return; }
    if (msg.type === "setup") {
      session = { history: [], callSid: msg.callSid, from: msg.from };
      sessions.set(msg.callSid, session);
      recentCalls.push({ callSid: msg.callSid, at: new Date().toISOString() });
      return;
    }
    if (msg.type === "interrupt") { currentTurn++; return; } // barge-in: abandon in-flight reply
    if (msg.type === "dtmf") {
      const digit = msg.digit;
      const reply = digit === "0" ? GREETING : digit === "9" ? "Thank you for calling BloodBridge. Stay safe. Goodbye." : "Press 0 to hear the greeting again, or just tell me the blood type and city you need.";
      ws.send(JSON.stringify({ type: "text", token: reply, last: true }));
      if (digit === "9") ws.send(JSON.stringify({ type: "end" }));
      return;
    }
    if (msg.type === "prompt") {
      const turn = ++currentTurn;
      const started = Date.now();
      try {
        const reply = await agentReply(session, msg.voicePrompt || "", null);
        if (turn !== currentTurn) return; // caller interrupted
        ws.send(JSON.stringify({ type: "text", token: reply, last: true }));
        console.log(JSON.stringify({ callSid: session.callSid, ms: Date.now() - started, prompt: msg.voicePrompt, reply }));
        if (session.lastRequest?.donor && session.from) {
          await sendSms(session.from, `BloodBridge: request ${session.lastRequest.ref} matched donor ${session.lastRequest.donor.name} (${session.lastRequest.donor.bloodType}, ${session.lastRequest.donor.area}, ${session.lastRequest.donor.city}). Give the reference to the hospital desk.`);
          session.lastRequest = null;
        }
      } catch (e) {
        ws.send(JSON.stringify({ type: "text", token: "Sorry, I had a problem there. Please tell me the blood type and city again.", last: true }));
      }
    }
  });
});

server.listen(PORT, () => console.log(`BloodBridge listening on :${PORT}`));
