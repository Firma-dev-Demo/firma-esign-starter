import { db, type Contract } from "@/lib/db";
import { clientForContract } from "@/lib/tenant";

// Part 4: download the signed PDF. Firma.dev returns a short-lived URL,
// so we ask for a fresh one on every click and redirect to it.
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { data: contract } = await db.from("contracts").select("*").eq("id", id).single<Contract>();
  if (!contract) return new Response("Not found", { status: 404 });

  const file = await (await clientForContract(contract)).signingRequests.downloadSigningRequest({ id: contract.firma_signing_request_id });
  // For a request that is not completed, Firma.dev returns a partial snapshot (is_partial: true).
  // This route promises the signed PDF, so refuse the snapshot.
  if (!("is_partial" in file) || file.is_partial) return new Response("The contract is not fully signed yet", { status: 409 });
  return Response.redirect(file.download_url, 302);
}
