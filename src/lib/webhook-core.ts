import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { isIP } from "node:net";

// Pure pieces of planner connections: what counts as a safe destination, how
// a payload is signed, and how guest rows are shaped for a spreadsheet. Kept
// free of the database and the network so each rule is unit tested.

export const WEBHOOK_EVENTS = [
  "rsvp.submitted",
  "rsvp.changed",
  "household.declined",
  "guest_list.changed",
] as const;
export type WebhookEvent = (typeof WEBHOOK_EVENTS)[number];

export const WEBHOOK_TIMEOUT_MS = 5_000;
export const WEBHOOK_MAX_ATTEMPTS = 3;
/** Waits before the second and third attempt. Bounded so one RSVP never keeps a function busy for long. */
export const WEBHOOK_BACKOFF_MS = [1_000, 4_000];
export const SIGNATURE_HEADER = "X-VowMotion-Signature";

export const newWebhookSecret = () =>
  "whsec_" + randomBytes(24).toString("base64url");

/** `t=<unix seconds>,v1=<hex HMAC-SHA256 of "<t>.<body>">`, the Stripe-style scheme most receivers already know. */
export function signPayload(secret: string, body: string, timestamp: number) {
  const mac = createHmac("sha256", secret)
    .update(`${timestamp}.${body}`)
    .digest("hex");
  return `t=${timestamp},v1=${mac}`;
}

/** Receiver-side check, also used by tests: signature valid and no older than `toleranceSeconds`. */
export function verifySignature(
  secret: string,
  body: string,
  header: string,
  nowSeconds = Math.floor(Date.now() / 1000),
  toleranceSeconds = 300,
) {
  const parts = Object.fromEntries(
    header.split(",").map((p) => p.trim().split("=", 2) as [string, string]),
  );
  const t = Number(parts.t);
  if (!Number.isFinite(t) || !parts.v1) return false;
  if (Math.abs(nowSeconds - t) > toleranceSeconds) return false;
  const expected = Buffer.from(signPayload(secret, body, t).split("v1=")[1]);
  const given = Buffer.from(parts.v1);
  return expected.length === given.length && timingSafeEqual(expected, given);
}

function ipv4Parts(ip: string) {
  const parts = ip.split(".").map(Number);
  return parts.length === 4 && parts.every((n) => n >= 0 && n <= 255)
    ? parts
    : null;
}

/**
 * True only for addresses on the public internet. Loopback, private ranges,
 * link-local (including the cloud metadata address), carrier-grade NAT,
 * multicast, documentation and reserved ranges are all refused, for IPv4,
 * IPv6 and IPv4 addresses written inside IPv6.
 */
export function isPublicAddress(address: string): boolean {
  const ip = address.replace(/^\[|\]$/g, "").split("%")[0].toLowerCase();
  const family = isIP(ip);
  if (family === 4) {
    const p = ipv4Parts(ip);
    if (!p) return false;
    const [a, b, c] = p;
    if (a === 0 || a === 10 || a === 127) return false;
    if (a === 100 && b >= 64 && b <= 127) return false; // CGNAT
    if (a === 169 && b === 254) return false; // link-local, metadata
    if (a === 172 && b >= 16 && b <= 31) return false;
    if (a === 192 && b === 168) return false;
    if (a === 192 && b === 0 && (c === 0 || c === 2)) return false;
    if (a === 198 && (b === 18 || b === 19)) return false; // benchmarking
    if (a === 198 && b === 51 && c === 100) return false;
    if (a === 203 && b === 0 && c === 113) return false;
    if (a >= 224) return false; // multicast, reserved, broadcast
    return true;
  }
  if (family === 6) {
    if (ip === "::" || ip === "::1") return false;
    // IPv4-mapped / translated forms: judge the IPv4 address inside.
    const mapped = ip.match(/^(?:::ffff:|::ffff:0:|64:ff9b::)(\d+\.\d+\.\d+\.\d+)$/);
    if (mapped) return isPublicAddress(mapped[1]);
    const hexMapped = ip.match(/^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/);
    if (hexMapped) {
      const hi = parseInt(hexMapped[1], 16),
        lo = parseInt(hexMapped[2], 16);
      return isPublicAddress(
        [hi >> 8, hi & 255, lo >> 8, lo & 255].join("."),
      );
    }
    const first = parseInt(ip.split(":")[0] || "0", 16);
    if ((first & 0xfe00) === 0xfc00) return false; // fc00::/7 unique local
    if ((first & 0xffc0) === 0xfe80) return false; // fe80::/10 link-local
    if ((first & 0xffc0) === 0xfec0) return false; // site-local (deprecated)
    if ((first & 0xff00) === 0xff00) return false; // multicast
    if (ip.startsWith("2001:db8:") || ip.startsWith("2001:0db8:")) return false;
    if (ip.startsWith("::")) return false; // other embedded / reserved forms
    return true;
  }
  return false;
}

export type UrlCheck = { ok: true; url: URL } | { ok: false; reason: string };

/** Shape rules applied before any DNS lookup. */
export function checkWebhookUrl(raw: string): UrlCheck {
  const value = raw.trim();
  if (value.length > 500) return { ok: false, reason: "Keep the address under 500 characters." };
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return { ok: false, reason: "Paste the full address, starting with https://" };
  }
  if (url.protocol !== "https:")
    return { ok: false, reason: "Only secure https:// addresses can receive replies." };
  if (url.username || url.password)
    return { ok: false, reason: "Remove the username or password from the address." };
  if (url.port && url.port !== "443")
    return { ok: false, reason: "Use an address on the standard https port." };
  const host = url.hostname.toLowerCase().replace(/\.$/, "");
  if (
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    host.endsWith(".lan") ||
    host.endsWith(".home.arpa")
  )
    return { ok: false, reason: "That address is on a private network." };
  const literal = host.replace(/^\[|\]$/g, "");
  if (isIP(literal)) {
    if (!isPublicAddress(literal))
      return { ok: false, reason: "That address is on a private network." };
  } else if (!host.includes("."))
    return { ok: false, reason: "Paste the full address, including its domain." };
  url.hash = "";
  return { ok: true, url };
}

/** Shows enough of a saved address to recognise it without exposing the hook token. */
export function maskWebhookUrl(raw: string) {
  try {
    const url = new URL(raw);
    const path = url.pathname.replace(/\/$/, "");
    return url.host + (path.length > 1 ? "/…" + path.slice(-4) : "");
  } catch {
    return "Saved address";
  }
}

export type ResponseRow = {
  guest_id: string;
  event_id: string;
  attending: boolean;
  meal: string;
  dietary?: string;
  answers: Record<string, string>;
};
export type PayloadGuest = {
  id: string;
  name: string;
  household_id: string;
  status: string;
  meal: string;
  dietary: string;
  is_child: boolean;
  is_plus_one: boolean;
  email?: string;
  phone?: string;
};
export type PayloadEvent = { id: string; title: string; starts_at: string };
export type PayloadQuestion = { id: string; label: string };

/** One reply, shaped so Zapier / Make can map each guest to its own sheet row. */
export function buildRsvpPayload(input: {
  deliveryId: string;
  type: WebhookEvent;
  createdAt: string;
  test?: boolean;
  wedding: { id: string; names: string; date: string; location: string };
  household: { id: string; name: string };
  guests: PayloadGuest[];
  events: PayloadEvent[];
  questions: PayloadQuestion[];
  responses: ResponseRow[];
  includeContact: boolean;
}) {
  const label = (id: string) =>
    input.questions.find((q) => q.id === id)?.label || id;
  const guests = input.guests.map((g) => {
    const mine = input.responses.filter((r) => r.guest_id === g.id);
    const events = input.events
      .filter((e) => mine.some((r) => r.event_id === e.id))
      .map((e) => {
        const r = mine.find((x) => x.event_id === e.id)!;
        return {
          event_id: e.id,
          title: e.title,
          starts_at: e.starts_at,
          attending: r.attending,
          meal: r.attending ? r.meal : "",
          dietary: r.attending ? (r.dietary ?? "") : "",
        };
      });
    const answers: Record<string, string> = {};
    for (const r of mine)
      for (const [key, value] of Object.entries(r.answers || {}))
        if (value && !answers[label(key)]) answers[label(key)] = value;
    return {
      id: g.id,
      name: g.name,
      status: g.status,
      attending_events: events.filter((e) => e.attending).map((e) => e.title).join(", "),
      meal: g.meal,
      dietary: g.dietary,
      is_child: g.is_child,
      is_plus_one: g.is_plus_one,
      ...(input.includeContact ? { email: g.email ?? "", phone: g.phone ?? "" } : {}),
      events,
      answers,
    };
  });
  return {
    id: input.deliveryId,
    type: input.type,
    created_at: input.createdAt,
    test: Boolean(input.test),
    wedding: input.wedding,
    household: {
      ...input.household,
      attending: guests.filter((g) => g.status === "attending").length,
      declined: guests.filter((g) => g.status === "declined").length,
    },
    guests,
  };
}

/** Pick the events a reply triggers: submitted or changed, plus declined when nobody is coming. */
export function rsvpEvents(
  previouslyReplied: boolean,
  responses: { attending: boolean }[],
): WebhookEvent[] {
  const events: WebhookEvent[] = [
    previouslyReplied ? "rsvp.changed" : "rsvp.submitted",
  ];
  if (responses.length && responses.every((r) => !r.attending))
    events.push("household.declined");
  return events;
}

/** Best-effort split for spreadsheets that want first and last names apart. */
export function splitName(full: string) {
  const name = full.trim().replace(/\s+/g, " ");
  const at = name.lastIndexOf(" ");
  return at > 0
    ? { first: name.slice(0, at), last: name.slice(at + 1) }
    : { first: name, last: "" };
}

/**
 * One row per guest with their party beside them: the "By Individual" shape
 * planning tools and spreadsheets expect. Party order is kept, the lead guest
 * first, so a pasted block reads the way the invitation was addressed.
 */
export function individualRows(input: {
  households: { id: string; name: string }[];
  guests: (PayloadGuest & {
    address?: string;
    tags?: string;
    table_name?: string | null;
  })[];
  events: PayloadEvent[];
  questions: PayloadQuestion[];
  responses: ResponseRow[];
}) {
  const header = [
    "Party",
    "Party size",
    "Party role",
    "First name",
    "Last name",
    "Full name",
    "Email",
    "Phone",
    "Mailing address",
    "RSVP",
    ...input.events.map((e) => `${e.title} attending`),
    "Meal",
    "Dietary needs",
    "Table",
    "Tags",
    ...input.questions.map((q) => q.label),
  ];
  const rows: unknown[][] = [header];
  for (const household of input.households) {
    const party = input.guests.filter((g) => g.household_id === household.id);
    party.forEach((g, index) => {
      const { first, last } = splitName(g.name);
      const mine = input.responses.filter((r) => r.guest_id === g.id);
      const answer = (qid: string) =>
        mine.map((r) => r.answers?.[qid]).find((v) => v) || "";
      rows.push([
        household.name,
        party.length,
        g.is_plus_one
          ? "Plus-one"
          : g.is_child
            ? "Child"
            : index === 0
              ? "Lead guest"
              : "Guest",
        first,
        last,
        g.name,
        g.email ?? "",
        g.phone ?? "",
        g.address ?? "",
        g.status === "attending"
          ? "Attending"
          : g.status === "declined"
            ? "Declined"
            : "Awaiting reply",
        ...input.events.map((e) => {
          const r = mine.find((x) => x.event_id === e.id);
          return r ? (r.attending ? "Yes" : "No") : "";
        }),
        g.status === "attending" ? g.meal : "",
        g.status === "attending" ? g.dietary : "",
        g.table_name || "",
        g.tags ?? "",
        ...input.questions.map((q) => answer(q.id)),
      ]);
    });
  }
  return rows;
}
