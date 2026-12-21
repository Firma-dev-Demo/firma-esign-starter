import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db, type Contract } from "@/lib/db";
import { clientForContract } from "@/lib/tenant";

// Part 4: one contract, its status (kept up to date by webhooks) and its audit trail.
async function ContractDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { data: contract } = await db.from("contracts").select("*").eq("id", id).single<Contract>();
  if (!contract) notFound();

  const { results: events } = await (await clientForContract(contract)).signingRequests.listSigningRequestAuditTrail({
    id: contract.firma_signing_request_id,
  });

  return (
    <>
      <h1 className="text-2xl font-semibold">{contract.name}</h1>
      <p className="mt-2 text-sm text-zinc-500">
        {contract.signer_name} ({contract.signer_email}) <span className="ml-2 rounded bg-zinc-100 px-2 py-0.5 text-zinc-900">{contract.status}</span>
      </p>
      <div className="mt-4 flex gap-4 text-sm">
        {contract.status === "completed" ? (
          <a href={`/contracts/${contract.id}/download`} className="underline">
            Download signed PDF
          </a>
        ) : (
          <Link href={`/contracts/${contract.id}/sign`} className="underline">
            Sign
          </Link>
        )}
      </div>

      <h2 className="mt-10 font-medium">Audit trail</h2>
      <ol className="mt-3 space-y-2 text-sm">
        {(events ?? []).map((e) => (
          <li key={e.id} className="flex gap-3">
            <span className="shrink-0 text-zinc-500">{e.timestamp ? new Date(e.timestamp).toLocaleString("en-GB") : ""}</span>
            <span>{e.description}</span>
          </li>
        ))}
      </ol>
    </>
  );
}

export default function ContractPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <main className="mx-auto max-w-2xl px-6 py-16 font-sans">
      <Link href="/" className="text-sm underline">
        Back to contracts
      </Link>
      <div className="mt-6">
        <Suspense fallback={<p className="text-sm text-zinc-500">Loading contract...</p>}>
          <ContractDetail params={params} />
        </Suspense>
      </div>
    </main>
  );
}
