import { describe, expect, it } from "vitest";
import {
  buildRsvpPayload,
  checkWebhookUrl,
  individualRows,
  isPublicAddress,
  maskWebhookUrl,
  newWebhookSecret,
  rsvpEvents,
  signPayload,
  splitName,
  verifySignature,
  type ResponseRow,
} from "../src/lib/webhook-core";

describe("isPublicAddress", () => {
  it.each([
    "127.0.0.1",
    "10.1.2.3",
    "172.16.0.1",
    "172.31.255.255",
    "192.168.1.1",
    "169.254.169.254",
    "100.64.0.1",
    "0.0.0.0",
    "224.0.0.1",
    "255.255.255.255",
    "::1",
    "::",
    "fc00::1",
    "fd12:3456::1",
    "fe80::1",
    "ff02::1",
    "::ffff:127.0.0.1",
    "::ffff:7f00:1",
    "::ffff:10.0.0.1",
    "2001:db8::1",
    "not-an-ip",
  ])("refuses %s", (ip) => expect(isPublicAddress(ip)).toBe(false));
  it.each(["8.8.8.8", "54.172.10.1", "172.32.0.1", "2606:4700:4700::1111", "::ffff:8.8.8.8"])(
    "allows %s",
    (ip) => expect(isPublicAddress(ip)).toBe(true),
  );
});

describe("checkWebhookUrl", () => {
  it("accepts a Zapier catch hook", () => {
    const r = checkWebhookUrl("https://hooks.zapier.com/hooks/catch/123/abc/");
    expect(r.ok).toBe(true);
  });
  it.each([
    ["http://hooks.zapier.com/x", /https/],
    ["https://localhost/x", /private/],
    ["https://printer.local/x", /private/],
    ["https://127.0.0.1/x", /private/],
    ["https://[::1]/x", /private/],
    ["https://169.254.169.254/latest", /private/],
    ["https://user:pw@example.com/x", /username/],
    ["https://example.com:8080/x", /port/],
    ["https://intranet/x", /domain/],
    ["not a url", /full address/],
  ])("refuses %s", (url, reason) => {
    const r = checkWebhookUrl(url);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toMatch(reason);
  });
});

describe("signatures", () => {
  it("round-trips and rejects tampering or stale messages", () => {
    const secret = newWebhookSecret();
    expect(secret).toMatch(/^whsec_[A-Za-z0-9_-]{32}$/);
    const body = JSON.stringify({ hello: "world" });
    const t = 1_800_000_000;
    const header = signPayload(secret, body, t);
    expect(header).toMatch(/^t=1800000000,v1=[0-9a-f]{64}$/);
    expect(verifySignature(secret, body, header, t + 10)).toBe(true);
    expect(verifySignature(secret, body + " ", header, t + 10)).toBe(false);
    expect(verifySignature("whsec_other", body, header, t + 10)).toBe(false);
    expect(verifySignature(secret, body, header, t + 3600)).toBe(false);
  });
});

it("masks the hook token in a saved address", () => {
  expect(maskWebhookUrl("https://hooks.zapier.com/hooks/catch/123/abcdefg/")).toBe(
    "hooks.zapier.com/…defg",
  );
});

it("names the events a reply triggers", () => {
  expect(rsvpEvents(false, [{ attending: true }])).toEqual(["rsvp.submitted"]);
  expect(rsvpEvents(true, [{ attending: false }, { attending: false }])).toEqual([
    "rsvp.changed",
    "household.declined",
  ]);
  expect(rsvpEvents(true, [{ attending: false }, { attending: true }])).toEqual([
    "rsvp.changed",
  ]);
});

const guests = [
  {
    id: "g1",
    name: "Lucía Navarro",
    household_id: "h1",
    status: "attending",
    meal: "Snapper",
    dietary: "No shellfish",
    is_child: false,
    is_plus_one: false,
    email: "lucia@example.com",
    phone: "+15555550100",
  },
  {
    id: "g2",
    name: "Owen Bell",
    household_id: "h1",
    status: "declined",
    meal: "",
    dietary: "",
    is_child: false,
    is_plus_one: true,
    email: "",
    phone: "",
  },
];
const events = [
  { id: "e1", title: "Ceremony", starts_at: "2027-03-20T22:00:00.000Z" },
  { id: "e2", title: "Farewell", starts_at: "2027-03-21T14:00:00.000Z" },
];
const responses: ResponseRow[] = [
  { guest_id: "g1", event_id: "e1", attending: true, meal: "Snapper", dietary: "No shellfish", answers: { q1: "Yes please" } },
  { guest_id: "g1", event_id: "e2", attending: false, meal: "", answers: {} },
  { guest_id: "g2", event_id: "e1", attending: false, meal: "", answers: {} },
];

describe("buildRsvpPayload", () => {
  const base = {
    deliveryId: "d1",
    type: "rsvp.submitted" as const,
    createdAt: "2026-12-29T00:00:00.000Z",
    wedding: { id: "w1", names: "Lucía & Owen", date: "2027-03-20", location: "Siesta Key" },
    household: { id: "h1", name: "The Navarros" },
    guests,
    events,
    questions: [{ id: "q1", label: "Shuttle from the hotel?" }],
    responses,
  };
  it("carries attendance per event, meals, dietary and labelled answers", () => {
    const p = buildRsvpPayload({ ...base, includeContact: false });
    expect(p.household).toMatchObject({ name: "The Navarros", attending: 1, declined: 1 });
    expect(p.guests[0].events).toEqual([
      expect.objectContaining({ title: "Ceremony", attending: true, meal: "Snapper", dietary: "No shellfish" }),
      expect.objectContaining({ title: "Farewell", attending: false, meal: "" }),
    ]);
    expect(p.guests[0].attending_events).toBe("Ceremony");
    expect(p.guests[0].answers).toEqual({ "Shuttle from the hotel?": "Yes please" });
    expect(p.guests[0]).not.toHaveProperty("email");
    expect(p.guests[0]).not.toHaveProperty("phone");
  });
  it("includes contact details only when switched on", () => {
    const p = buildRsvpPayload({ ...base, includeContact: true });
    expect(p.guests[0]).toMatchObject({ email: "lucia@example.com", phone: "+15555550100" });
  });
});

describe("individualRows", () => {
  it("writes one row per guest with the party beside them", () => {
    const rows = individualRows({
      households: [{ id: "h1", name: "The Navarros" }],
      guests: guests.map((g) => ({ ...g, table_name: g.id === "g1" ? "Heron" : null })),
      events,
      questions: [{ id: "q1", label: "Shuttle from the hotel?" }],
      responses,
    });
    expect(rows[0]).toEqual([
      "Party", "Party size", "Party role", "First name", "Last name", "Full name",
      "Email", "Phone", "Mailing address", "RSVP", "Ceremony attending", "Farewell attending",
      "Meal", "Dietary needs", "Table", "Tags", "Shuttle from the hotel?",
    ]);
    expect(rows[1]).toEqual([
      "The Navarros", 2, "Lead guest", "Lucía", "Navarro", "Lucía Navarro",
      "lucia@example.com", "+15555550100", "", "Attending", "Yes", "No",
      "Snapper", "No shellfish", "Heron", "", "Yes please",
    ]);
    expect(rows[2].slice(0, 3)).toEqual(["The Navarros", 2, "Plus-one"]);
    expect(rows[2][9]).toBe("Declined");
  });
  it("splits names on the last space", () => {
    expect(splitName("Mary Ann  de la Cruz")).toEqual({ first: "Mary Ann de la", last: "Cruz" });
    expect(splitName("Cher")).toEqual({ first: "Cher", last: "" });
  });
});
