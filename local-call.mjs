// Mock-mode end-to-end test: fake Twilio Conversation Relay session, no network, no keys.
import { spawn } from "node:child_process";
import WebSocket from "ws";

const port = 18080;
const server = spawn("node", ["server.js"], { env: { ...process.env, PORT: String(port), LLM_API_KEY: "" }, stdio: "pipe" });
await new Promise((r) => setTimeout(r, 800));

let passed = 0, failed = 0;
const check = (name, cond) => { cond ? passed++ : failed++; console.log(`${cond ? "PASS" : "FAIL"} ${name}`); };

try {
  const twiml = await (await fetch(`http://localhost:${port}/twiml`)).text();
  check("TwiML has ConversationRelay", twiml.includes("<ConversationRelay"));
  check("TwiML has welcome greeting", twiml.includes("BloodBridge"));

  const ws = new WebSocket(`ws://localhost:${port}/ws`);
  await new Promise((r) => ws.on("open", r));
  const replies = [];
  ws.on("message", (d) => { const m = JSON.parse(d.toString()); if (m.type === "text") replies.push(m.token); });
  const say = async (voicePrompt) => { const before = replies.length; ws.send(JSON.stringify({ type: "prompt", voicePrompt, last: true })); await new Promise((r) => setTimeout(r, 400)); return replies[before] || ""; };

  ws.send(JSON.stringify({ type: "setup", callSid: "CA-test", from: "+2348000000000" }));
  let r = await say("I need O negative blood in Lagos urgently");
  check("urgent O- Lagos request matched", /found \d+ compatible donor/.test(r));
  check("reference code read out", /B B dash/.test(r));
  const ref = r.match(/B B dash ([\d ]+)/)?.[1].replace(/ /g, "");
  r = await say(`What is the status of BB-${ref}?`);
  check("status lookup works", r.includes("matched"));
  r = await say("Register me as a donor, I am A positive in Abuja");
  check("donor registration works", r.includes("registered as a A+ donor in Abuja"));
  ws.send(JSON.stringify({ type: "setup", callSid: "CA-test-2", from: "+2348000000001" }));
  r = await say("I need blood");
  check("asks for blood type when missing", /blood type/i.test(r));
  ws.send(JSON.stringify({ type: "dtmf", digit: "0" }));
  await new Promise((res) => setTimeout(res, 300));
  check("DTMF 0 repeats greeting", replies.at(-1).includes("BloodBridge"));
  ws.close();
} finally {
  server.kill();
}
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
