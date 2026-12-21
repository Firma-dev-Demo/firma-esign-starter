import "server-only";
import { db } from "@/lib/db";
import { verifyFirmaRequest } from "@/lib/webhook-signature";

// Firma.dev calls a webhook URL when something happens to a signing request.
// This is the source of truth for contract status, not the browser.

type FirmaEvent = {
  id?: string; // missing on test deliveries (type "webhook.test")
  type: string;
  data?: { signing_request?: { id?: string } };
};

// Which events change our contract status.
const STATUS_BY_EVENT: Record<string, string> = {
  "signing_request.viewed": "viewed",
  "signing_request.completed": "completed",
  "signing_request.recipient.declined": "declined",
  "signing_request.cancelled": "cancelled",
  "signing_request.expired": "expired",
};

function contractsFor(signingRequestId: string, customerId: string | null) {
  const query = db.from("contracts").select("id").eq("firma_signing_request_id", signingRequestId);
  // Tenant boundary: an event on one customer's URL can only touch that customer's contracts.
  return customerId ? query.eq("customer_id", customerId) : query.is("customer_id", null);
}

// Applies one event's status to the contract. Safe to run twice.
async function applyStatus(eventType: string, signingRequestId: string, customerId: string | null) {
  const status = STATUS_BY_EVENT[eventType];
  if (!status) return null;
  const update: Record<string, string> = { status };
  if (status === "completed") update.completed_at = new Date().toISOString();
  let query = db.from("contracts").update(update).eq("firma_signing_request_id", signingRequestId);
  query = customerId ? query.eq("customer_id", customerId) : query.is("customer_id", null);
  // "viewed" can arrive after "completed": never move a finished contract back.
  if (status === "viewed") query = query.eq("status", "sent");
  const { error } = await query;
  return error;
}

// customerId: null for the demo workspace (Parts 1 to 4), or the customer the URL belongs to (Part 5).
export async function handleFirmaWebhook(request: Request, secret: string, customerId: string | null) {
  // Verify against the raw body. Parsing and re-serializing JSON would change the bytes.
  const rawBody = await request.text();
  if (!verifyFirmaRequest(rawBody, request.headers, secret)) {
    return Response.json({ error: "Invalid signature" }, { status: 401 });
  }

  const event = JSON.parse(rawBody) as FirmaEvent;
  if (event.type === "webhook.test" || !event.id) return Response.json({ received: true });

  const signingRequestId = event.data?.signing_request?.id ?? null;

  // Idempotency: Firma.dev retries with the same event id. Skip events we already stored.
  const { data: seen } = await db.from("webhook_events").select("id").eq("id", event.id).maybeSingle();
  if (seen) return Response.json({ received: true, duplicate: true });

  // Race: create-and-send can fire webhooks before our app has saved the contract row.
  // If the contract is not there yet, store the event as pending; sendContract replays it.
  let applied = true;
  if (signingRequestId && STATUS_BY_EVENT[event.type]) {
    const { data: rows, error: findError } = await contractsFor(signingRequestId, customerId);
    if (findError) return Response.json({ error: "Could not read contracts" }, { status: 500 });
    if (rows && rows.length > 0) {
      // 1. Apply the change first. Not 2xx on failure, so Firma.dev retries and nothing is marked handled.
      const updateError = await applyStatus(event.type, signingRequestId, customerId);
      if (updateError) return Response.json({ error: "Could not update contract" }, { status: 500 });
    } else {
      applied = false;
    }
  }

  // 2. Then record the event. A duplicate here means a parallel retry won the race: fine.
  const { error: insertError } = await db
    .from("webhook_events")
    .insert({ id: event.id, type: event.type, signing_request_id: signingRequestId, payload: event, applied });
  if (insertError && insertError.code !== "23505") {
    return Response.json({ error: "Could not store event" }, { status: 500 });
  }

  // Answer fast: Firma.dev waits at most 5 seconds.
  return Response.json({ received: true, applied });
}

// Called right after a contract row is saved: apply any events that arrived before it, in order.
export async function replayPendingEvents(signingRequestId: string, customerId: string | null) {
  const { data: pending } = await db
    .from("webhook_events")
    .select("id, type")
    .eq("signing_request_id", signingRequestId)
    .eq("applied", false)
    .order("received_at", { ascending: true });
  for (const e of pending ?? []) {
    const error = await applyStatus(e.type, signingRequestId, customerId);
    if (error) throw error;
    await db.from("webhook_events").update({ applied: true }).eq("id", e.id);
  }
}
