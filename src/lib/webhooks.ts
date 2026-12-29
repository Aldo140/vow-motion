import { lookup } from "node:dns/promises";
import { request as httpsRequest } from "node:https";
import { isIP } from "node:net";
import { after } from "next/server";
import { rows, db } from "./db";
import { id, rateLimit } from "./auth";
import {
  WEBHOOK_BACKOFF_MS,
  WEBHOOK_MAX_ATTEMPTS,
  WEBHOOK_TIMEOUT_MS,
  SIGNATURE_HEADER,
  buildRsvpPayload,
  checkWebhookUrl,
  isPublicAddress,
  signPayload,
  type PayloadGuest,
  type ResponseRow,
  type WebhookEvent,
} from "./webhook-core";

export type WebhookRow = {
  id: string;
  wedding_id: string;
  url: string;
  secret: string;
  events: WebhookEvent[];
  include_contact: boolean;
  enabled: boolean;
  created_at: string;
  updated_at: string;
  secret_rotated_at: string;
};

export async function webhookFor(weddingId: string) {
  return (
    await rows<WebhookRow>("SELECT * FROM webhooks WHERE wedding_id=$1", [
      weddingId,
    ])
  )[0];
}

/** Demo and showcase weddings never call out: their deliveries are simulated. */
export async function isDemoWedding(weddingId: string) {
  const row = (
    await rows<{ is_demo: boolean; showcase: string | null }>(
      "SELECT u.is_demo, w.settings->>'showcase' showcase FROM weddings w JOIN users u ON u.id=w.owner_id WHERE w.id=$1",
      [weddingId],
    )
  )[0];
  return !row || Boolean(row.is_demo) || Boolean(row.showcase);
}

/**
 * Resolve the host and insist every address it points to is public. The
 * connection is then pinned to the checked address, so a second DNS answer
 * (rebinding) cannot steer the request somewhere private.
 */
export async function resolvePublicHost(hostname: string) {
  const host = hostname.replace(/^\[|\]$/g, "");
  let addresses: { address: string; family: number }[];
  try {
    addresses = await lookup(host, { all: true, verbatim: true });
  } catch {
    throw new Error("That address could not be found.");
  }
  if (!addresses.length) throw new Error("That address could not be found.");
  if (addresses.some((a) => !isPublicAddress(a.address)))
    throw new Error("That address is on a private network.");
  return addresses[0];
}

type SendResult = { ok: boolean; status?: number; error?: string };

function postOnce(
  url: URL,
  pinned: { address: string; family: number },
  body: string,
  headers: Record<string, string>,
): Promise<SendResult> {
  return new Promise((resolve) => {
    const req = httpsRequest(
      {
        protocol: "https:",
        hostname: url.hostname.replace(/^\[|\]$/g, ""),
        port: 443,
        path: url.pathname + url.search,
        method: "POST",
        ...(isIP(url.hostname.replace(/^\[|\]$/g, ""))
          ? {}
          : { servername: url.hostname }),
        headers: {
          ...headers,
          "Content-Type": "application/json",
          "Content-Length": String(Buffer.byteLength(body)),
          "User-Agent": "VowMotion-Webhooks/1",
        },
        // Pin the socket to the address we already checked.
        lookup: (_host, options, callback) => {
          if ((options as { all?: boolean }).all)
            (callback as (e: null, a: { address: string; family: number }[]) => void)(
              null,
              [pinned],
            );
          else callback(null, pinned.address, pinned.family);
        },
        timeout: WEBHOOK_TIMEOUT_MS,
      },
      (res) => {
        // Redirects are not followed: a 3xx is reported as a failure.
        res.resume();
        const status = res.statusCode || 0;
        resolve(
          status >= 200 && status < 300
            ? { ok: true, status }
            : { ok: false, status, error: `Responded ${status}` },
        );
      },
    );
    const timer = setTimeout(() => {
      req.destroy(new Error("Timed out after 5 seconds"));
    }, WEBHOOK_TIMEOUT_MS);
    req.on("timeout", () => req.destroy(new Error("Timed out after 5 seconds")));
    req.on("error", (e) => resolve({ ok: false, error: e.message.slice(0, 200) }));
    req.on("close", () => clearTimeout(timer));
    req.end(body);
  });
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Signs and sends one payload with bounded retries, recording the outcome. */
export async function sendSigned(
  webhook: Pick<WebhookRow, "id" | "wedding_id" | "url" | "secret">,
  event: WebhookEvent,
  deliveryId: string,
  payload: unknown,
  test = false,
) {
  const connection = await db();
  await connection.query(
    "INSERT INTO webhook_deliveries(id,webhook_id,wedding_id,event,status,test) VALUES($1,$2,$3,$4,'pending',$5)",
    [deliveryId, webhook.id, webhook.wedding_id, event, test],
  );
  const finish = async (
    status: "delivered" | "failed" | "skipped",
    attempts: number,
    result: SendResult,
  ) => {
    await connection.query(
      "UPDATE webhook_deliveries SET status=$2,attempts=$3,response_status=$4,error=$5,completed_at=now() WHERE id=$1",
      [deliveryId, status, attempts, result.status ?? null, result.error ?? null],
    );
    await pruneDeliveries(webhook.id);
    return { status, attempts, response_status: result.status, error: result.error };
  };
  try {
    await rateLimit("webhook-send:" + webhook.wedding_id, 300);
  } catch {
    return finish("skipped", 0, { ok: false, error: "Too many sends in 15 minutes" });
  }
  const checked = checkWebhookUrl(webhook.url);
  if (!checked.ok) return finish("failed", 0, { ok: false, error: checked.reason });
  const body = JSON.stringify(payload);
  let last: SendResult = { ok: false };
  for (let attempt = 1; attempt <= WEBHOOK_MAX_ATTEMPTS; attempt++) {
    try {
      // Resolve again on each attempt; an address that turns private is refused.
      const pinned = await resolvePublicHost(checked.url.hostname);
      const timestamp = Math.floor(Date.now() / 1000);
      last = await postOnce(checked.url, pinned, body, {
        [SIGNATURE_HEADER]: signPayload(webhook.secret, body, timestamp),
        "X-VowMotion-Event": event,
        "X-VowMotion-Delivery": deliveryId,
      });
    } catch (e) {
      last = { ok: false, error: (e as Error).message };
      if (/private network/.test(last.error || ""))
        return finish("failed", attempt, last);
    }
    if (last.ok) return finish("delivered", attempt, last);
    // A 4xx other than 408/429 will not change on retry.
    if (last.status && last.status < 500 && ![408, 429].includes(last.status))
      return finish("failed", attempt, last);
    if (attempt < WEBHOOK_MAX_ATTEMPTS) await sleep(WEBHOOK_BACKOFF_MS[attempt - 1]);
  }
  return finish("failed", WEBHOOK_MAX_ATTEMPTS, last);
}

export async function recordSimulated(
  webhook: Pick<WebhookRow, "id" | "wedding_id">,
  event: WebhookEvent,
  deliveryId: string,
  test: boolean,
) {
  await (
    await db()
  ).query(
    "INSERT INTO webhook_deliveries(id,webhook_id,wedding_id,event,status,test,attempts,completed_at) VALUES($1,$2,$3,$4,'simulated',$5,0,now())",
    [deliveryId, webhook.id, webhook.wedding_id, event, test],
  );
  await pruneDeliveries(webhook.id);
}

/** The log is for "did it arrive", not an archive: keep the latest 50. */
async function pruneDeliveries(webhookId: string) {
  await (
    await db()
  ).query(
    "DELETE FROM webhook_deliveries WHERE webhook_id=$1 AND id NOT IN (SELECT id FROM webhook_deliveries WHERE webhook_id=$1 ORDER BY created_at DESC LIMIT 50)",
    [webhookId],
  );
}

export async function householdPayload(
  weddingId: string,
  householdId: string,
  type: WebhookEvent,
  deliveryId: string,
  includeContact: boolean,
  test = false,
) {
  const [wedding] = await rows<{
    id: string;
    names: string;
    date: string;
    location: string;
  }>("SELECT id,names,date,location FROM weddings WHERE id=$1", [weddingId]);
  const [household] = await rows<{ id: string; name: string }>(
    "SELECT id,name FROM households WHERE id=$1 AND wedding_id=$2",
    [householdId, weddingId],
  );
  const guests = await rows<PayloadGuest>(
    "SELECT id,name,household_id,status,meal,dietary,is_child,is_plus_one,email,phone FROM guests WHERE household_id=$1 ORDER BY created_at,name",
    [householdId],
  );
  const events = await rows<{ id: string; title: string; starts_at: string }>(
    "SELECT id,title,starts_at FROM events WHERE wedding_id=$1 ORDER BY starts_at",
    [weddingId],
  );
  const questions = await rows<{ id: string; label: string }>(
    "SELECT id,label FROM rsvp_questions WHERE wedding_id=$1",
    [weddingId],
  );
  const responses = await rows<ResponseRow>(
    "SELECT r.guest_id,r.event_id,r.attending,r.meal,r.dietary,r.answers FROM guest_event_responses r JOIN guests g ON g.id=r.guest_id WHERE g.household_id=$1",
    [householdId],
  );
  return buildRsvpPayload({
    deliveryId,
    type,
    createdAt: new Date().toISOString(),
    test,
    wedding,
    household,
    guests: guests.map((g) => ({
      ...g,
      is_child: Boolean(g.is_child),
      is_plus_one: Boolean(g.is_plus_one),
    })),
    events: events.map((e) => ({ ...e, starts_at: new Date(e.starts_at).toISOString() })),
    questions,
    responses,
    includeContact,
  });
}

export async function guestListPayload(
  weddingId: string,
  change: "added" | "updated" | "removed",
  count: number,
  deliveryId: string,
  test = false,
) {
  const [wedding] = await rows<{
    id: string;
    names: string;
    date: string;
    location: string;
  }>("SELECT id,names,date,location FROM weddings WHERE id=$1", [weddingId]);
  const [totals] = await rows<{ guests: string; households: string }>(
    "SELECT (SELECT count(*) FROM guests WHERE wedding_id=$1) guests, (SELECT count(*) FROM households WHERE wedding_id=$1) households",
    [weddingId],
  );
  return {
    id: deliveryId,
    type: "guest_list.changed" as const,
    created_at: new Date().toISOString(),
    test,
    wedding,
    change,
    count,
    totals: { guests: Number(totals.guests), households: Number(totals.households) },
  };
}

async function dispatch(
  weddingId: string,
  event: WebhookEvent,
  build: (deliveryId: string, includeContact: boolean) => Promise<unknown>,
) {
  const webhook = await webhookFor(weddingId);
  if (!webhook || !webhook.enabled || !webhook.events.includes(event)) return;
  const deliveryId = id();
  if (await isDemoWedding(weddingId))
    return recordSimulated(webhook, event, deliveryId, false);
  await sendSigned(
    webhook,
    event,
    deliveryId,
    await build(deliveryId, webhook.include_contact),
  );
}

/** Runs after the response is sent, so a slow receiver never slows a guest's RSVP. */
function later(work: () => Promise<unknown>) {
  const run = () =>
    work().catch((e) => console.error("Webhook delivery failed", e));
  try {
    after(run);
  } catch {
    // Outside a request (tests, scripts): run in the background.
    void run();
  }
}

export function notifyRsvp(
  weddingId: string,
  householdId: string,
  events: WebhookEvent[],
) {
  later(async () => {
    for (const event of events)
      await dispatch(weddingId, event, (deliveryId, includeContact) =>
        householdPayload(weddingId, householdId, event, deliveryId, includeContact),
      );
  });
}

export function notifyGuestList(
  weddingId: string,
  change: "added" | "updated" | "removed",
  count: number,
) {
  later(() =>
    dispatch(weddingId, "guest_list.changed", (deliveryId) =>
      guestListPayload(weddingId, change, count, deliveryId),
    ),
  );
}
