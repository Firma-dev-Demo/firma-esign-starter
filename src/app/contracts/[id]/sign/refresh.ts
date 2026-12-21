"use server";

import { db, type Contract } from "@/lib/db";
import { clientForContract } from "@/lib/tenant";

// GET /signing-requests/{id} returns status as flags ({ sent, finished, declined, ... }),
// while create-and-send returns a plain string ("sent"). Turn the flags into one word.
function statusFromFlags(status: unknown): string {
  if (typeof status === "string") return status;
  const s = (status ?? {}) as Record<string, boolean>;
  if (s.finished) return "completed";
  if (s.declined) return "declined";
  if (s.cancelled) return "cancelled";
  if (s.expired) return "expired";
  if (s.sent) return "sent";
  return "draft";
}

// Reads the signing request from Firma.dev and copies its status to our table.
export async function refreshContract(contractId: string) {
  const { data: contract } = await db.from("contracts").select("*").eq("id", contractId).single<Contract>();
  if (!contract) throw new Error("Contract not found");

  const request = await (await clientForContract(contract)).signingRequests.getSigningRequest({ id: contract.firma_signing_request_id });
  const status = statusFromFlags(request.status);
  await db
    .from("contracts")
    .update({ status, completed_at: status === "completed" ? new Date().toISOString() : null })
    .eq("id", contractId);
  return status;
}
