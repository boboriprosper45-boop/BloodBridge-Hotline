import { DONORS, COMPATIBLE } from "./donors.js";

const requests = new Map();
let counter = 1000;

export function findDonors({ bloodType, city }) {
  const ok = COMPATIBLE[bloodType] || [];
  return DONORS
    .filter((d) => ok.includes(d.bloodType))
    .filter((d) => d.lastDonationDaysAgo >= 56) // minimum interval between donations
    .map((d) => ({ ...d, exact: d.bloodType === bloodType, sameCity: city ? d.city.toLowerCase() === city.toLowerCase() : false }))
    .sort((a, b) => (b.sameCity - a.sameCity) || (b.exact - a.exact) || (b.lastDonationDaysAgo - a.lastDonationDaysAgo));
}

export function createRequest({ bloodType, city, hospital, callerName, units = 1, urgent = false }) {
  const matches = findDonors({ bloodType, city });
  const ref = `BB-${++counter}`;
  const req = { ref, bloodType, city, hospital, callerName, units, urgent, status: matches.length ? "matched" : "searching", donor: matches[0] || null, createdAt: new Date().toISOString() };
  requests.set(ref, req);
  return { ...req, matchCount: matches.length, alternatives: matches.slice(1, 4) };
}

export function getRequest(ref) {
  return requests.get(String(ref || "").toUpperCase()) || null;
}

export function registerDonor({ name, bloodType, city, area }) {
  const donor = { id: `D-${DONORS.length + 101}`, name, bloodType, city, area: area || city, lastDonationDaysAgo: 999, phone: "" };
  DONORS.push(donor);
  return donor;
}

export const TOOL_SCHEMAS = [
  { type: "function", function: { name: "find_donors", description: "Find compatible, eligible blood donors for a recipient blood type and city", parameters: { type: "object", properties: { bloodType: { type: "string", enum: Object.keys(COMPATIBLE) }, city: { type: "string" } }, required: ["bloodType"] } } },
  { type: "function", function: { name: "create_request", description: "Create an urgent blood request, match the best donor, return a reference code", parameters: { type: "object", properties: { bloodType: { type: "string" }, city: { type: "string" }, hospital: { type: "string" }, callerName: { type: "string" }, units: { type: "number" }, urgent: { type: "boolean" } }, required: ["bloodType", "city"] } } },
  { type: "function", function: { name: "get_request", description: "Look up a blood request by reference code like BB-1001", parameters: { type: "object", properties: { ref: { type: "string" } }, required: ["ref"] } } },
  { type: "function", function: { name: "register_donor", description: "Register the caller as a blood donor", parameters: { type: "object", properties: { name: { type: "string" }, bloodType: { type: "string" }, city: { type: "string" }, area: { type: "string" } }, required: ["name", "bloodType", "city"] } } },
];

export function runTool(name, args) {
  if (name === "find_donors") return findDonors(args);
  if (name === "create_request") return createRequest(args);
  if (name === "get_request") return getRequest(args.ref);
  if (name === "register_donor") return registerDonor(args);
  throw new Error(`unknown tool ${name}`);
}
