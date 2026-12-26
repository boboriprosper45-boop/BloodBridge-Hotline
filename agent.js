import { runTool, TOOL_SCHEMAS } from "./tools.js";

// BloodBridge agent brain.
// - With LLM_API_KEY set: streams from any OpenAI-compatible chat API with tool calls.
// - Without a key: deterministic responder that runs the SAME tools, so the
//   full call path works with zero cost and judges can always complete a call.

const SYSTEM = `You are BloodBridge, a calm, warm voice hotline that matches urgent blood requests to nearby volunteer donors in Nigeria.
You are speaking on a live phone call. Keep every reply to 1-3 short spoken sentences. Never use markdown, lists, or emojis.
Ask for missing essentials one at a time: blood type, city, hospital, caller name.
Use tools for every match, request, lookup, or donor registration. Never invent a donor, match, or reference code.
When a request is created, read the reference code slowly, letter by letter and digit by digit.
If someone describes a life-threatening emergency, tell them to call emergency services and go to the nearest hospital immediately, then continue helping.
You may mirror light Nigerian Pidgin if the caller uses it, but stay clear and professional.`;

export function parseBloodType(text) {
  const t = ` ${String(text).toLowerCase().replace(/[^a-z0-9+\- ]/g, " ")} `;
  const map = [
    [/\b(ab|a b)\s*(positive|plus|\+)/, "AB+"], [/\b(ab|a b)\s*(negative|minus|-)/, "AB-"],
    [/\bo\s*(negative|minus|-)/, "O-"], [/\bo\s*(positive|plus|\+)/, "O+"],
    [/\ba\s*(negative|minus|-)/, "A-"], [/\ba\s*(positive|plus|\+)/, "A+"],
    [/\bb\s*(negative|minus|-)/, "B-"], [/\bb\s*(positive|plus|\+)/, "B+"],
  ];
  for (const [re, v] of map) if (re.test(t)) return v;
  return null;
}

const CITIES = ["Lagos", "Abuja", "Port Harcourt", "Ibadan", "Kano", "Enugu", "Benin City", "Jos", "Kaduna", "Abeokuta"];
export function parseCity(text) {
  const t = String(text).toLowerCase();
  return CITIES.find((c) => t.includes(c.toLowerCase())) || null;
}

function spellRef(ref) { return ref.split("").map((c) => (c === "-" ? "dash" : c)).join(" "); }

// Deterministic fallback: real tool calls, spoken-friendly replies.
export function deterministicReply(session, text) {
  const t = String(text).toLowerCase();
  const bloodType = parseBloodType(text) || session.bloodType;
  const city = parseCity(text) || session.city;
  if (bloodType) session.bloodType = bloodType;
  if (city) session.city = city;

  const refMatch = t.match(/bb[-\s]?(\d{4})/i);
  if (refMatch || t.includes("reference") || t.includes("status")) {
    const req = refMatch ? runTool("get_request", { ref: `BB-${refMatch[1]}` }) : (session.lastRef ? runTool("get_request", { ref: session.lastRef }) : null);
    if (req) return `Request ${spellRef(req.ref)} is ${req.status}. ${req.donor ? `Donor ${req.donor.name} in ${req.donor.area}, ${req.donor.city}, has been alerted.` : "We are still searching for a donor."}`;
    return "Please tell me your reference code, like B B dash 1 0 0 1, and I will check it right away.";
  }

  if (t.includes("register") || t.includes("donate") || t.includes("become a donor")) {
    if (!bloodType) return "Thank you for volunteering. What is your blood type, for example O positive?";
    if (!city) return `Thank you. And which city are you in, so we alert you for nearby requests?`;
    const donor = runTool("register_donor", { name: session.name || "New donor", bloodType, city });
    return `You are registered as a ${bloodType} donor in ${city}. Your donor I D is ${donor.id}. We will call and text you only when someone nearby needs you. Thank you.`;
  }

  if (!bloodType) return "I can help right away. What blood type is needed, for example O negative?";
  if (!city) return `Got it, ${bloodType}. Which city is the patient in?`;

  const hospitalMatch = text.match(/(?:at|in)\s+([A-Z][A-Za-z ]+(?:Hospital|Clinic|Medical Centre|Medical Center))/);
  const req = runTool("create_request", {
    bloodType, city,
    hospital: hospitalMatch ? hospitalMatch[1].trim() : session.hospital,
    callerName: session.name, urgent: /urgent|emergency|now|quickly|dying|critical/.test(t),
  });
  session.lastRequest = req; session.lastRef = req.ref;
  if (!req.donor) return `I have opened request ${spellRef(req.ref)} for ${bloodType} in ${city} and I am widening the search now. Please also ask the hospital blood bank while we alert donors.`;
  return `Good news. I found ${req.matchCount} compatible donor${req.matchCount === 1 ? "" : "s"}. ${req.donor.name}, ${req.donor.bloodType}, in ${req.donor.area}, ${req.donor.city}, is being alerted now. Your reference is ${spellRef(req.ref)}. Please give that code to the hospital desk.`;
}

export async function agentReply(session, text, onToken) {
  const key = process.env.LLM_API_KEY;
  if (!key) { const reply = deterministicReply(session, text); onToken?.(reply); return reply; }
  const base = process.env.LLM_BASE_URL || "https://api.openai.com/v1";
  const model = process.env.LLM_MODEL || "gpt-4o-mini";
  session.history.push({ role: "user", content: text });
  for (let hop = 0; hop < 3; hop++) {
    const res = await fetch(`${base}/chat/completions`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
      body: JSON.stringify({ model, messages: [{ role: "system", content: SYSTEM }, ...session.history], tools: TOOL_SCHEMAS, temperature: 0.4 }),
    });
    if (!res.ok) { const reply = deterministicReply(session, text); onToken?.(reply); return reply; }
    const data = await res.json();
    const msg = data.choices?.[0]?.message;
    if (!msg) break;
    session.history.push(msg);
    if (!msg.tool_calls?.length) { const reply = msg.content || "Sorry, please say that again."; onToken?.(reply); return reply; }
    for (const call of msg.tool_calls) {
      let result;
      try { result = runTool(call.function.name, JSON.parse(call.function.arguments || "{}")); }
      catch (e) { result = { error: String(e.message || e) }; }
      session.history.push({ role: "tool", tool_call_id: call.id, content: JSON.stringify(result) });
    }
  }
  const reply = deterministicReply(session, text); onToken?.(reply); return reply;
}

export const GREETING = "Hello, this is BloodBridge. If you need blood urgently, tell me the blood type and city, and I will find a donor near you now. You can also say, register me as a donor.";
