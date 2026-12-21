"use server";

import { redirect } from "next/navigation";
import { db, type Contract } from "@/lib/db";
import { firmaFetch } from "@/lib/firma";
import { getCustomer } from "@/lib/tenant";

// GET /signing-requests/status uses its own words (not_sent, in_progress, finished, ...).
// Map them to the words this app uses. in_progress keeps our more precise "sent" or "viewed".
const FROM_STATUS_LIST: Record<string, string | null> = {
  not_sent: "draft",
  in_progress: null,
  finished: "completed",
  cancelled: "cancelled",
  declined: "declined",
  expired: "expired",
};

// One call for up to 100 signing requests, instead of one GET per contract.
// The SDK (0.5.0) has no method for this endpoint, so it is a plain fetch.
export async function refreshBatchStatus(formData: FormData) {
  const batchId = String(formData.get("batch_id"));
  const { data: batch } = await db.from("batches").select("*").eq("id", batchId).single();
  if (!batch) throw new Error("Batch not found");
  const customer = await getCustomer(batch.customer_id);
  if (!customer) throw new Error("Customer not found");

  const { data: items } = await db.from("batch_items").select("contract_id").eq("batch_id", batchId).not("contract_id", "is", null);
  const contractIds = (items ?? []).map((i) => i.contract_id as string);
  const { data: rows } = contractIds.length ? await db.from("contracts").select("*").in("id", contractIds) : { data: [] };
  const contracts = (rows ?? []) as Contract[];

  for (let i = 0; i < contracts.length; i += 100) {
    const chunk = contracts.slice(i, i + 100);
    const ids = chunk.map((c) => c.firma_signing_request_id).join(",");
    const res = (await firmaFetch(customer.firma_api_key, `/signing-requests/status?ids=${ids}`, { method: "GET" })) as {
      results: { id: string; status: string; finished_on?: string | null }[];
    };
    for (const r of res.results) {
      const status = FROM_STATUS_LIST[r.status];
      if (!status) continue;
      const update: Record<string, string | null> = { status };
      if (status === "completed") update.completed_at = r.finished_on ?? new Date().toISOString();
      await db.from("contracts").update(update).eq("firma_signing_request_id", r.id).eq("customer_id", customer.id);
    }
  }
  redirect(`/customers/${customer.id}/batches/${batch.id}`);
}
