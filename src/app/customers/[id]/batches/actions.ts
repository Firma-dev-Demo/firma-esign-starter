"use server";

import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { assertTemplateSignable, NotSentError, SentNotSavedError, sendWithRateLimit, UnknownSendError, type Signer } from "@/lib/send";

const CONCURRENCY = 4; // parallel create-and-send calls. Firma.dev allows 120 writes/min per workspace key.
const MAX_SIGNERS = 100; // a server action is not a job queue. For bigger batches, use a background worker.

// One line per signer: "First Last, email@example.com"
function parseSigners(text: string): Signer[] {
  const lines = text.split("\n").map((l) => l.trim()).filter(Boolean);
  if (lines.length === 0) throw new Error("Add at least one signer.");
  if (lines.length > MAX_SIGNERS) throw new Error(`At most ${MAX_SIGNERS} signers per batch.`);
  const seen = new Set<string>();
  return lines.map((line, i) => {
    const comma = line.lastIndexOf(",");
    const name = line.slice(0, comma).trim();
    const email = line.slice(comma + 1).trim().toLowerCase();
    const [firstName, ...rest] = name.split(/\s+/);
    if (comma < 0 || !firstName || rest.length === 0 || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
      throw new Error(`Line ${i + 1} must look like "First Last, email@example.com".`);
    }
    if (seen.has(email)) throw new Error(`Line ${i + 1}: ${email} is in the list twice.`);
    seen.add(email);
    return { firstName, lastName: rest.join(" "), email };
  });
}

// Part 6: an agency sends the same contract to many signers of one client.
// Firma.dev sends one signing request per call, so this is one create-and-send per signer.
export async function createBatch(formData: FormData) {
  const customerId = String(formData.get("customer_id"));
  const source = String(formData.get("source"));
  const name = String(formData.get("name") || "").trim() || `Batch ${new Date().toISOString().slice(0, 16)}`;
  const signers = parseSigners(String(formData.get("signers") ?? "")); // check everything before saving anything

  const { data: batch, error } = await db.from("batches").insert({ customer_id: customerId, name, source }).select("id").single();
  if (error) throw error;
  const { error: itemsError } = await db.from("batch_items").insert(
    signers.map((s) => ({ batch_id: batch.id, first_name: s.firstName, last_name: s.lastName, email: s.email })),
  );
  if (itemsError) throw itemsError;

  await processBatch(batch.id, customerId, source, ["pending"]);
  redirect(`/customers/${customerId}/batches/${batch.id}`);
}

// Retry only rows that failed (Firma.dev refused them, nothing was sent).
// Rows in "unknown" or "sending" are never retried: the envelope may already exist.
export async function retryFailed(formData: FormData) {
  const batchId = String(formData.get("batch_id"));
  const { data: batch } = await db.from("batches").select("*").eq("id", batchId).single();
  if (!batch) throw new Error("Batch not found");
  await processBatch(batch.id, batch.customer_id, batch.source, ["failed"]);
  redirect(`/customers/${batch.customer_id}/batches/${batch.id}`);
}

async function processBatch(batchId: string, customerId: string, source: string, from: string[]) {
  const { data: items } = await db.from("batch_items").select("*").eq("batch_id", batchId).in("status", from);
  const queue = [...(items ?? [])];
  if (queue.length === 0) return;

  // Check a template once per batch, before any signer is sent.
  if (source !== "sample") {
    try {
      await assertTemplateSignable(source, customerId);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      await db.from("batch_items").update({ status: "failed", error: message.slice(0, 500), updated_at: new Date().toISOString() })
        .eq("batch_id", batchId).in("status", from);
      return;
    }
  }

  async function worker() {
    for (let item = queue.shift(); item; item = queue.shift()) {
      // Claim the row first. If another run already claimed it, skip it: two runs never send the same row.
      const { data: claimed } = await db
        .from("batch_items")
        .update({ status: "sending", attempts: item.attempts + 1, error: null, updated_at: new Date().toISOString() })
        .eq("id", item.id)
        .in("status", from)
        .select("id");
      if (!claimed || claimed.length === 0) continue;

      const now = () => new Date().toISOString();
      try {
        const contractId = await sendWithRateLimit(source, { firstName: item.first_name, lastName: item.last_name, email: item.email }, customerId, true);
        await db.from("batch_items").update({ status: "sent", contract_id: contractId, updated_at: now() }).eq("id", item.id);
      } catch (err) {
        const message = (err instanceof Error ? err.message : String(err)).slice(0, 500);
        if (err instanceof NotSentError) {
          // Refused before anything was sent: "Retry failed" may send it again.
          await db.from("batch_items").update({ status: "failed", error: message, updated_at: now() }).eq("id", item.id);
        } else {
          // Unknown or sent-but-not-saved: the envelope may exist. Never retried automatically.
          const srId = err instanceof UnknownSendError || err instanceof SentNotSavedError ? err.signingRequestId : null;
          await db
            .from("batch_items")
            .update({ status: "unknown", error: message, firma_signing_request_id: srId, updated_at: now() })
            .eq("id", item.id);
        }
      }
    }
  }

  await Promise.all(Array.from({ length: CONCURRENCY }, worker));
}
