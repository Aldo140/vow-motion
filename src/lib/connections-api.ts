import { NextResponse } from "next/server";
import { z } from "zod";
import { db, rows } from "./db";
import { HttpError, audit, id, rateLimit } from "./auth";
import { studioData } from "./data";
import { csvCell } from "./validation";
import {
  SIGNATURE_HEADER,
  WEBHOOK_EVENTS,
  checkWebhookUrl,
  individualRows,
  maskWebhookUrl,
  newWebhookSecret,
  signPayload,
  type WebhookEvent,
} from "./webhook-core";
import {
  guestListPayload,
  householdPayload,
  isDemoWedding,
  recordSimulated,
  resolvePublicHost,
  sendSigned,
  webhookFor,
  type WebhookRow,
} from "./webhooks";

const json = (data: unknown, status = 200) =>
  NextResponse.json(data, { status, headers: { "Cache-Control": "no-store" } });

const configSchema = z
  .object({
    url: z.string().max(500).optional(),
    events: z.array(z.enum(WEBHOOK_EVENTS)).min(1).max(4).optional(),
    include_contact: z.boolean().optional(),
    enabled: z.boolean().optional(),
  })
  .strict();

function publicView(webhook: WebhookRow | undefined) {
  if (!webhook) return null;
  return {
    id: webhook.id,
    destination: maskWebhookUrl(webhook.url),
    events: webhook.events,
    include_contact: webhook.include_contact,
    enabled: webhook.enabled,
    created_at: webhook.created_at,
    secret_rotated_at: webhook.secret_rotated_at,
  };
}

async function validDestination(raw: string, demo: boolean) {
  const checked = checkWebhookUrl(raw);
  if (!checked.ok) throw new HttpError(400, checked.reason);
  // A demo never calls out, so it never needs to look the address up.
  if (!demo)
    try {
      await resolvePublicHost(checked.url.hostname);
    } catch (e) {
      throw new HttpError(400, (e as Error).message);
    }
  return checked.url.toString();
}

/**
 * /api/studio/connections/<item>?wedding=… for planners linking Vow Motion
 * to the tools they already use. `item`:
 *   webhook  GET status + recent deliveries · POST create (secret shown once)
 *            · PATCH change · DELETE disconnect
 *   rotate   POST a new secret (shown once)
 *   test     POST one signed sample (simulated, with the exact payload, on demos)
 *   export   GET one row per guest, party grouped, Excel friendly
 */
export async function connectionsAction(
  item: string | undefined,
  method: string,
  weddingId: string,
  userId: string,
  role: string,
  body: () => Promise<unknown>,
) {
  if (item === "export" && method === "GET") {
    const data = await studioData(weddingId);
    const sheet = individualRows({
      households: data.households,
      guests: data.guests,
      events: data.events.filter((e) => e.rsvp_required),
      questions: data.questions,
      responses: (data.responses || []) as never,
    });
    // The byte-order mark makes Excel read accents (Lucía, Muñoz) correctly.
    return new NextResponse(
      "\uFEFF" + sheet.map((r) => r.map(csvCell).join(",")).join("\r\n"),
      {
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition":
            'attachment; filename="guests-by-individual.csv"',
          "Cache-Control": "no-store",
        },
      },
    );
  }
  // The address and the log reveal where guest data goes; view-only access does not see them.
  if (role === "viewer")
    throw new HttpError(403, "Only the couple and their planner can manage connections.");
  const demo = await isDemoWedding(weddingId);
  const current = await webhookFor(weddingId);
  const connection = await db();

  if (item === "webhook" && method === "GET") {
    const deliveries = current
      ? await rows(
          "SELECT id,event,status,test,attempts,response_status,error,created_at,completed_at FROM webhook_deliveries WHERE webhook_id=$1 ORDER BY created_at DESC LIMIT 12",
          [current.id],
        )
      : [];
    return json({ demo, webhook: publicView(current), deliveries, events: WEBHOOK_EVENTS });
  }

  if (item === "webhook" && method === "POST") {
    await rateLimit("webhook-save:" + weddingId, 20);
    const input = configSchema.parse(await body());
    if (!input.url) throw new HttpError(400, "Paste the address to send replies to.");
    const url = await validDestination(input.url, demo);
    const secret = newWebhookSecret();
    const events = input.events ?? ["rsvp.submitted", "rsvp.changed", "household.declined"];
    if (current) await connection.query("DELETE FROM webhooks WHERE id=$1", [current.id]);
    await connection.query(
      "INSERT INTO webhooks(id,wedding_id,url,secret,events,include_contact,enabled,created_by) VALUES($1,$2,$3,$4,$5::jsonb,$6,true,$7)",
      [id(), weddingId, url, secret, JSON.stringify(events), Boolean(input.include_contact), userId],
    );
    await audit(weddingId, userId, "Reply connection added");
    return json({ webhook: publicView(await webhookFor(weddingId)), secret });
  }

  if (!current) throw new HttpError(404, "Add a connection first.");

  if (item === "webhook" && method === "PATCH") {
    await rateLimit("webhook-save:" + weddingId, 20);
    const input = configSchema.parse(await body());
    const url = input.url ? await validDestination(input.url, demo) : current.url;
    await connection.query(
      "UPDATE webhooks SET url=$2,events=$3::jsonb,include_contact=$4,enabled=$5,updated_at=now() WHERE id=$1",
      [
        current.id,
        url,
        JSON.stringify(input.events ?? current.events),
        input.include_contact ?? current.include_contact,
        input.enabled ?? current.enabled,
      ],
    );
    await audit(weddingId, userId, "Reply connection updated");
    return json({ webhook: publicView(await webhookFor(weddingId)) });
  }

  if (item === "webhook" && method === "DELETE") {
    await connection.query("DELETE FROM webhooks WHERE id=$1", [current.id]);
    await audit(weddingId, userId, "Reply connection removed");
    return json({ ok: true });
  }

  if (item === "rotate" && method === "POST") {
    await rateLimit("webhook-save:" + weddingId, 20);
    const secret = newWebhookSecret();
    await connection.query(
      "UPDATE webhooks SET secret=$2,secret_rotated_at=now(),updated_at=now() WHERE id=$1",
      [current.id, secret],
    );
    await audit(weddingId, userId, "Reply connection secret replaced");
    return json({ secret });
  }

  if (item === "test" && method === "POST") {
    await rateLimit("webhook-test:" + weddingId, 10);
    const { event } = z
      .object({ event: z.enum(WEBHOOK_EVENTS).default("rsvp.submitted") })
      .parse((await body().catch(() => ({}))) ?? {});
    const deliveryId = id();
    const payload = await samplePayload(weddingId, event, deliveryId, current);
    if (demo) {
      await recordSimulated(current, event, deliveryId, true);
      const bodyText = JSON.stringify(payload);
      return json({
        simulated: true,
        status: "simulated",
        headers: {
          "Content-Type": "application/json",
          [SIGNATURE_HEADER]: signPayload(current.secret, bodyText, Math.floor(Date.now() / 1000)),
          "X-VowMotion-Event": event,
          "X-VowMotion-Delivery": deliveryId,
        },
        payload,
      });
    }
    const result = await sendSigned(current, event, deliveryId, payload, true);
    return json({ simulated: false, ...result, payload });
  }

  throw new HttpError(404, "This connection action is unavailable.");
}

/** A test carries a real household's shape (the most recent reply, else the first household). */
async function samplePayload(
  weddingId: string,
  event: WebhookEvent,
  deliveryId: string,
  webhook: WebhookRow,
) {
  if (event === "guest_list.changed")
    return guestListPayload(weddingId, "added", 1, deliveryId, true);
  const [household] = await rows<{ id: string }>(
    `SELECT h.id FROM households h
      LEFT JOIN guests g ON g.household_id=h.id
      LEFT JOIN guest_event_responses r ON r.guest_id=g.id
      WHERE h.wedding_id=$1
      GROUP BY h.id, h.created_at
      ORDER BY max(r.updated_at) DESC NULLS LAST, h.created_at
      LIMIT 1`,
    [weddingId],
  );
  if (!household) throw new HttpError(400, "Add a guest first, so the test has a household to send.");
  return householdPayload(weddingId, household.id, event, deliveryId, webhook.include_contact, true);
}
