import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db, type Contract } from "@/lib/db";
import { firmaFor } from "@/lib/firma";
import { getCustomer } from "@/lib/tenant";
import { sendContract } from "@/app/actions";
import { retrySetup } from "@/app/customers/actions";
import { createBatch } from "./batches/actions";

// Part 5: everything one customer sees, read with that customer's own workspace key.
async function CustomerView({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const customer = await getCustomer(id);
  if (!customer) notFound();

  const ws = firmaFor(customer.firma_api_key);
  const [{ results: templates }, { data }, { data: batchRows }, { count: unknownCount }] = await Promise.all([
    ws.templates.listTemplates({ page_size: 50 }),
    db.from("contracts").select("*").eq("customer_id", customer.id).order("created_at", { ascending: false }),
    db.from("batches").select("id, name, created_at").eq("customer_id", customer.id).order("created_at", { ascending: false }),
    // Batch rows whose envelope may exist without a contract row (see Part 6).
    db.from("batch_items").select("id, batches!inner(customer_id)", { count: "exact", head: true })
      .eq("batches.customer_id", customer.id).in("status", ["unknown", "sending"]),
  ]);
  const contracts = (data ?? []) as Contract[];
  const batches = batchRows ?? [];
  // Part 6: every contract row is one sent envelope, so cost per client is a count.
  const envelopes = contracts.length;

  return (
    <>
      <h1 className="flex items-center gap-3 text-2xl font-semibold">
        <span className="inline-block h-5 w-5 rounded" style={{ background: customer.brand_color }} />
        {customer.name}
      </h1>
      <p className="mt-2 text-sm text-zinc-500">
        Firma.dev workspace {customer.firma_workspace_id}
        {customer.setup_status === "ready" ? (customer.firma_webhook_secret ? " · webhooks on" : " · webhooks off (no PUBLIC_BASE_URL)") : null}
      </p>
      <p className="mt-1 text-sm text-zinc-500">
        {envelopes} envelope{envelopes === 1 ? "" : "s"} sent for this client · €{(envelopes * 0.049).toFixed(3)} at €0.049 (about 5¢ US) each · no seat or monthly fees
        {unknownCount ? ` · ${unknownCount} more may have been sent (unknown, see batches)` : ""}
      </p>
      {customer.setup_status !== "ready" ? (
        <form action={retrySetup} className="mt-4 rounded border border-red-300 bg-red-50 p-3 text-sm text-red-900">
          <input type="hidden" name="customer_id" value={customer.id} />
          Setup is not finished{customer.setup_error ? `: ${customer.setup_error}` : "."}
          <button type="submit" className="ml-3 underline">
            Retry setup
          </button>
        </form>
      ) : (
        // Every setup step is safe to repeat, e.g. after a deploy changes PUBLIC_BASE_URL (Part 7).
        <form action={retrySetup} className="mt-1 text-sm">
          <input type="hidden" name="customer_id" value={customer.id} />
          <button type="submit" className="text-zinc-500 underline">
            Re-run setup (branding, template, webhooks)
          </button>
        </form>
      )}

      <h2 className="mt-10 text-lg font-semibold">Contracts</h2>
      {contracts.length === 0 ? (
        <p className="mt-2 text-sm text-zinc-500">No contracts sent yet.</p>
      ) : (
        <ul className="mt-4 divide-y rounded border">
          {contracts.map((c) => (
            <li key={c.id} className="flex items-center justify-between px-4 py-3 text-sm">
              <Link href={`/contracts/${c.id}`} className="font-medium underline">
                {c.name}
              </Link>
              <span className="rounded bg-zinc-100 px-2 py-0.5 text-zinc-900">{c.status}</span>
            </li>
          ))}
        </ul>
      )}

      <h2 className="mt-10 text-lg font-semibold">Templates in this workspace</h2>
      <ul className="mt-4 divide-y rounded border">
        {templates.map((t) => (
          <li key={t.id} className="flex items-center justify-between px-4 py-3 text-sm">
            <span className="font-medium">{t.name}</span>
            <Link href={`/templates/${t.id}/edit?customer=${customer.id}`} className="underline">
              Edit fields
            </Link>
          </li>
        ))}
      </ul>

      <form action={sendContract} className="mt-10 space-y-3 rounded border p-4">
        <h2 className="font-medium">Send for signature as {customer.name}</h2>
        <input type="hidden" name="customer_id" value={customer.id} />
        <select name="source" className="w-full rounded border px-3 py-2 text-sm" defaultValue="sample">
          <option value="sample">Sample PDF with anchor tags</option>
          {templates.map((t) => (
            <option key={t.id} value={t.id}>
              Template: {t.name}
            </option>
          ))}
        </select>
        <div className="flex gap-2">
          <input name="first_name" placeholder="First name" required className="w-full rounded border px-3 py-2 text-sm" />
          <input name="last_name" placeholder="Last name" required className="w-full rounded border px-3 py-2 text-sm" />
        </div>
        <input name="email" type="email" placeholder="Signer email" required className="w-full rounded border px-3 py-2 text-sm" />
        <button type="submit" className="rounded px-4 py-2 text-sm text-white" style={{ background: customer.brand_color }}>
          Send and sign here
        </button>
      </form>

      {/* Part 6: one contract to many signers. One create-and-send call per signer. */}
      <form action={createBatch} className="mt-10 space-y-3 rounded border p-4">
        <h2 className="font-medium">Send to many signers</h2>
        <input type="hidden" name="customer_id" value={customer.id} />
        <input name="name" placeholder="Batch name (optional)" className="w-full rounded border px-3 py-2 text-sm" />
        <select name="source" className="w-full rounded border px-3 py-2 text-sm" defaultValue="sample">
          <option value="sample">Sample PDF with anchor tags</option>
          {templates.map((t) => (
            <option key={t.id} value={t.id}>
              Template: {t.name}
            </option>
          ))}
        </select>
        <textarea
          name="signers"
          rows={5}
          required
          placeholder={"One signer per line:\nAda Lovelace, ada@example.com\nAlan Turing, alan@example.com"}
          className="w-full rounded border px-3 py-2 font-mono text-sm"
        />
        <button type="submit" className="rounded px-4 py-2 text-sm text-white" style={{ background: customer.brand_color }}>
          Send to all
        </button>
      </form>

      {batches.length > 0 ? (
        <>
          <h2 className="mt-10 text-lg font-semibold">Batches</h2>
          <ul className="mt-4 divide-y rounded border text-sm">
            {batches.map((b) => (
              <li key={b.id} className="px-4 py-3">
                <Link href={`/customers/${customer.id}/batches/${b.id}`} className="underline">
                  {b.name}
                </Link>
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </>
  );
}

export default function CustomerPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <main className="mx-auto max-w-2xl px-6 py-16 font-sans">
      <Link href="/" className="text-sm underline">
        All customers
      </Link>
      <div className="mt-6">
        <Suspense fallback={<p className="text-sm text-zinc-500">Loading customer...</p>}>
          <CustomerView params={params} />
        </Suspense>
      </div>
    </main>
  );
}
