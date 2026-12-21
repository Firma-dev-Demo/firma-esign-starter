import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { FIRMA_KEY_MODE, firma, firmaAdmin } from "@/lib/firma";
import { db, type Contract, type Customer } from "@/lib/db";
import { createTemplate, sendContract } from "./actions";
import { createCustomer } from "./customers/actions";

// Part 1: prove the app can reach Firma.dev from the server.
// Part 2: list templates, with a link to the embedded template editor.
async function TemplateList() {
  await connection(); // render on each request (skip prerendering at build time)
  const { results: templates, pagination } = await firma.templates.listTemplates({ page_size: 50 });
  const total = pagination.total_count; // count across all pages

  return (
    <>
      <p className="mt-2 text-sm text-zinc-500">
        Connected to Firma.dev. {total} template{total === 1 ? "" : "s"} in this workspace.
      </p>
      <ul className="mt-4 divide-y rounded border">
        {templates.map((t) => (
          <li key={t.id} className="flex items-center justify-between px-4 py-3">
            <span>
              <span className="font-medium">{t.name}</span>
              {t.page_count ? (
                <span className="ml-2 text-sm text-zinc-500">
                  {t.page_count} page{t.page_count === 1 ? "" : "s"}
                </span>
              ) : null}
            </span>
            <Link href={`/templates/${t.id}/edit`} className="text-sm underline">
              Edit fields
            </Link>
          </li>
        ))}
      </ul>

      {/* Part 3: send a contract for signature */}
      <form action={sendContract} className="mt-10 space-y-3 rounded border p-4">
        <h2 className="font-medium">Send for signature</h2>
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
        <button type="submit" className="rounded bg-black px-4 py-2 text-sm text-white">
          Send and sign here
        </button>
      </form>
    </>
  );
}

// Part 3: contracts we sent, from our own database.
async function ContractList() {
  await connection();
  const { data } = await db.from("contracts").select("*").is("customer_id", null).order("created_at", { ascending: false }).limit(20);
  const contracts = (data ?? []) as Contract[];
  if (contracts.length === 0) return <p className="mt-2 text-sm text-zinc-500">No contracts sent yet.</p>;

  return (
    <ul className="mt-4 divide-y rounded border">
      {contracts.map((c) => (
        <li key={c.id} className="flex items-center justify-between px-4 py-3 text-sm">
          <span>
            <Link href={`/contracts/${c.id}`} className="font-medium underline">
              {c.name}
            </Link>
            <span className="ml-2 text-zinc-500">{c.signer_email}</span>
          </span>
          <span className="flex items-center gap-3">
            <span className="rounded bg-zinc-100 px-2 py-0.5 text-zinc-900">{c.status}</span>
            {c.status !== "completed" ? (
              <Link href={`/contracts/${c.id}/sign`} className="underline">
                Sign
              </Link>
            ) : null}
          </span>
        </li>
      ))}
    </ul>
  );
}

// Part 5: your SaaS customers. Each one has its own Firma.dev workspace.
async function CustomerList() {
  await connection();
  const { data } = await db.from("customers").select("*").order("created_at", { ascending: false });
  const customers = (data ?? []) as Customer[];
  return (
    <>
      {customers.length === 0 ? (
        <p className="mt-2 text-sm text-zinc-500">No customers yet.</p>
      ) : (
        <ul className="mt-4 divide-y rounded border">
          {customers.map((c) => (
            <li key={c.id} className="flex items-center gap-3 px-4 py-3 text-sm">
              <span className="inline-block h-3 w-3 rounded" style={{ background: c.brand_color }} />
              <Link href={`/customers/${c.id}`} className="font-medium underline">
                {c.name}
              </Link>
            </li>
          ))}
        </ul>
      )}
      <form action={createCustomer} className="mt-4 flex gap-2 rounded border p-4">
        <input name="name" placeholder="New customer name" required className="w-full rounded border px-3 py-2 text-sm" />
        <input name="brand_color" type="color" defaultValue="#0066cc" className="h-9 w-12 rounded border" />
        <button type="submit" className="shrink-0 rounded bg-black px-4 py-2 text-sm text-white">
          Add customer
        </button>
      </form>
    </>
  );
}

// Part 7: the account's credit balance. Only the admin key can read it (GET /company).
// Live sends use credits (see credit_cost on templates); test keys use none.
async function Credits() {
  await connection();
  let credits: number | string = "unknown";
  try {
    credits = (await firmaAdmin.company.getCompany()).credits ?? "unknown";
  } catch {
    credits = "could not be read"; // a failed balance check must not take the page down
  }
  return (
    <p className="mt-2 rounded border px-3 py-2 text-sm">
      Mode: <strong>{FIRMA_KEY_MODE}</strong> keys for new customers · Credits left: <strong>{credits}</strong>
      {FIRMA_KEY_MODE === "test" ? " (test sends use none)" : " (live sends use credits; buy more in the Firma.dev dashboard)"}
    </p>
  );
}

export default function Home() {
  return (
    <main className="mx-auto max-w-2xl px-6 py-16 font-sans">
      <Suspense fallback={null}>
        <Credits />
      </Suspense>
      <h1 className="mt-8 text-2xl font-semibold">Customers</h1>
      <Suspense fallback={<p className="mt-2 text-sm text-zinc-500">Loading customers...</p>}>
        <CustomerList />
      </Suspense>

      <h2 className="mt-12 text-lg font-semibold">Demo workspace contracts (Parts 1 to 4)</h2>
      <Suspense fallback={<p className="mt-2 text-sm text-zinc-500">Loading contracts...</p>}>
        <ContractList />
      </Suspense>

      <h2 className="mt-12 text-lg font-semibold">Templates</h2>
      <Suspense fallback={<p className="mt-2 text-sm text-zinc-500">Connecting to Firma.dev...</p>}>
        <TemplateList />
      </Suspense>

      {/* Part 2: upload a document to create a template */}
      <form action={createTemplate} className="mt-10 space-y-3 rounded border p-4">
        <h2 className="font-medium">New template</h2>
        <input name="name" placeholder="Template name" className="w-full rounded border px-3 py-2 text-sm" />
        <input name="document" type="file" accept=".pdf,.docx" required className="block text-sm" />
        <button type="submit" className="rounded bg-black px-4 py-2 text-sm text-white">
          Upload and place fields
        </button>
      </form>
    </main>
  );
}
