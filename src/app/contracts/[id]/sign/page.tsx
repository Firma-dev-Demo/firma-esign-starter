import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db, type Contract } from "@/lib/db";
import { SigningFrame } from "./signing-frame";

// Part 3: embedded signing. The signer signs inside our app, in an iframe.
async function Signing({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { data: contract } = await db.from("contracts").select("*").eq("id", id).single<Contract>();
  if (!contract || !contract.firma_signer_id) notFound();

  return (
    <>
      <div className="border-b px-6 py-3 text-sm">
        <Link href="/" className="underline">
          Back to contracts
        </Link>
        <span className="ml-4 text-zinc-500">
          {contract.name} for {contract.signer_email}
        </span>
      </div>
      <SigningFrame contractId={contract.id} signerId={contract.firma_signer_id} />
    </>
  );
}

export default function SignPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <main className="flex h-screen flex-col font-sans">
      <Suspense fallback={<p className="p-6 text-sm text-zinc-500">Loading...</p>}>
        <Signing params={params} />
      </Suspense>
    </main>
  );
}
