import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db, type Contract } from "@/lib/db";
import { getCustomer } from "@/lib/tenant";
import { isTestKey } from "@/lib/send";
import { retryFailed } from "../actions";
import { refreshBatchStatus } from "./refresh";

const EUR_PER_ENVELOPE = 0.049; // Firma.dev price per envelope (about 5 US cents)
const eur = (n: number) => `€${(n * EUR_PER_ENVELOPE).toFixed(3)}`;
const usd = (n: number) => `about $${(n * 0.05).toFixed(2)}`;

type Item = {
  id: string;
  first_name: string;
  last_name: string;
  email: string;
  status: string;
  attempts: number;
  error: string | null;
  contract_id: string | null;
  firma_signing_request_id: string | null;
};

async function BatchView({ params }: { params: Promise<{ id: string; batchId: string }> }) {
  const { id, batchId } = await params;
  const customer = await getCustomer(id);
  const { data: batch } = await db.from("batches").select("*").eq("id", batchId).eq("customer_id", id).maybeSingle();
  if (!customer || !batch) notFound();

  const { data: itemRows } = await db.from("batch_items").select("*").eq("batch_id", batchId).order("email");
  const items = (itemRows ?? []) as Item[];
  const contractIds = items.map((i) => i.contract_id).filter(Boolean) as string[];
  const { data: contractRows } = contractIds.length
    ? await db.from("contracts").select("id, status").in("id", contractIds)
    : { data: [] };
  const contractStatus = new Map((contractRows as Pick<Contract, "id" | "status">[]).map((c) => [c.id, c.status]));

  const count = (s: string) => items.filter((i) => i.status === s).length;
  const sent = count("sent");
  // "sending" left over from a crash is as uncertain as "unknown".
  const unknown = count("unknown") + count("sending");
  const signed = items.filter((i) => i.contract_id && contractStatus.get(i.contract_id) === "completed").length;

  return (
    <>
      <h1 className="text-2xl font-semibold">{batch.name}</h1>
      <p className="mt-2 text-sm text-zinc-500">
        {customer.name} · {items.length} signers · {sent} sent · {count("failed")} failed · {signed} signed
        {unknown ? ` · ${unknown} unknown` : ""}
      </p>
      <p className="mt-1 text-sm text-zinc-500">
        Cost for this client: {sent} envelope{sent === 1 ? "" : "s"} × €{EUR_PER_ENVELOPE} = {eur(sent)} ({usd(sent)}).
        {isTestKey(customer.firma_api_key) ? " Test mode: no credits used." : ""}
      </p>
      {unknown ? (
        <p className="mt-2 rounded border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
          {unknown} row{unknown === 1 ? "" : "s"} may already have been sent (and billed). They are never retried automatically.
          Check them in Firma.dev before sending again.
        </p>
      ) : null}
      <div className="mt-4 flex gap-4 text-sm">
        {count("failed") > 0 ? (
          <form action={retryFailed}>
            <input type="hidden" name="batch_id" value={batch.id} />
            <button type="submit" className="underline">
              Retry failed
            </button>
          </form>
        ) : null}
        <form action={refreshBatchStatus}>
          <input type="hidden" name="batch_id" value={batch.id} />
          <button type="submit" className="underline">
            Refresh signing status
          </button>
        </form>
      </div>

      <table className="mt-6 w-full text-left text-sm">
        <thead className="text-zinc-500">
          <tr>
            <th className="py-2">Signer</th>
            <th>Send</th>
            <th>Contract</th>
          </tr>
        </thead>
        <tbody className="divide-y">
          {items.map((i) => (
            <tr key={i.id} className="align-top">
              <td className="py-2">
                {i.first_name} {i.last_name}
                <div className="text-zinc-500">{i.email}</div>
              </td>
              <td className="py-2">
                {i.status}
                {i.attempts > 1 ? ` (${i.attempts} tries)` : ""}
                {i.error ? <div className="max-w-xs text-red-700">{i.error}</div> : null}
                {i.firma_signing_request_id ? <div className="text-zinc-500">Firma.dev id {i.firma_signing_request_id}</div> : null}
              </td>
              <td className="py-2">
                {i.contract_id ? (
                  <Link href={`/contracts/${i.contract_id}`} className="underline">
                    {contractStatus.get(i.contract_id)}
                  </Link>
                ) : (
                  "-"
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}

export default function BatchPage({ params }: { params: Promise<{ id: string; batchId: string }> }) {
  return (
    <main className="mx-auto max-w-3xl px-6 py-16 font-sans">
      <Suspense fallback={<p className="text-sm text-zinc-500">Loading batch...</p>}>
        <BackLink params={params} />
        <div className="mt-6">
          <BatchView params={params} />
        </div>
      </Suspense>
    </main>
  );
}

async function BackLink({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <Link href={`/customers/${id}`} className="text-sm underline">
      Back to client
    </Link>
  );
}
