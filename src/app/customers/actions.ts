"use server";

import { redirect } from "next/navigation";
import { db, type Customer } from "@/lib/db";
import { FIRMA_KEY_MODE, firma, firmaAdmin, firmaFor, firmaFetch } from "@/lib/firma";

const WEBHOOK_EVENTS = [
  "signing_request.sent",
  "signing_request.viewed",
  "signing_request.completed",
  "signing_request.recipient.signed",
  "signing_request.recipient.declined",
  "signing_request.cancelled",
  "signing_request.expired",
];

// Part 5: a new customer signs up for your SaaS. Give them their own Firma.dev workspace.
export async function createCustomer(formData: FormData) {
  const name = String(formData.get("name") ?? "").trim();
  const brandColor = String(formData.get("brand_color") ?? "").trim();
  // Check input before creating anything, so bad input never leaves a half-built customer.
  if (!name) throw new Error("Customer name is required.");
  if (!/^#[0-9a-fA-F]{6}$/.test(brandColor)) throw new Error("Brand color must look like #1d4ed8.");

  // 1. Create the workspace. This needs the account admin key.
  const workspace = await firmaAdmin.workspaces.createWorkspace({ name });
  // Test key while building, live key in production (FIRMA_KEY_MODE, Part 7).
  const apiKey = FIRMA_KEY_MODE === "live" ? workspace.api_key : workspace.test_api_key;
  if (!apiKey) throw new Error(`Firma.dev did not return a ${FIRMA_KEY_MODE} key for the new workspace.`);

  // 2. Save the customer right away, so the workspace is never orphaned.
  const { data: customer, error } = await db
    .from("customers")
    .insert({ name, brand_color: brandColor, firma_workspace_id: workspace.id, firma_api_key: apiKey, setup_status: "setting_up" })
    .select("*")
    .single<Customer>();
  if (error) throw error;

  await finishSetup(customer);
  redirect(`/customers/${customer.id}`);
}

// Re-run the setup steps for a customer whose setup failed. Every step is safe to repeat.
export async function retrySetup(formData: FormData) {
  const id = String(formData.get("customer_id"));
  const { data: customer } = await db.from("customers").select("*").eq("id", id).single<Customer>();
  if (!customer) throw new Error("Customer not found");
  await finishSetup(customer);
  redirect(`/customers/${customer.id}`);
}

async function finishSetup(customer: Customer) {
  try {
    await setupSteps(customer);
    await db.from("customers").update({ setup_status: "ready", setup_error: null }).eq("id", customer.id);
  } catch (err) {
    // Keep the customer, mark the failure, and let the customer page offer "Retry setup".
    const message = err instanceof Error ? err.message : String(err);
    await db.from("customers").update({ setup_status: "failed", setup_error: message.slice(0, 500) }).eq("id", customer.id);
  }
}

async function setupSteps(customer: Customer) {
  const workspaceId = customer.firma_workspace_id;
  const ws = firmaFor(customer.firma_api_key);

  // 3. Brand the signing page with the customer's color. Setting the same value again is harmless.
  await ws.workspaceSettings.updateWorkspaceSettings({ workspace_id: workspaceId, color_primary: customer.brand_color });

  // 4. A starter template, copied from our demo workspace. Skip it if the workspace already has templates.
  //    The SDK has no method for the copy endpoint yet, and it needs the admin key.
  const { results: existing } = await ws.templates.listTemplates({ page_size: 1 });
  const { results: starters } = await firma.templates.listTemplates({ page_size: 1 });
  if (existing.length === 0 && starters[0]) {
    await firmaFetch(process.env.FIRMA_ADMIN_API_KEY!, `/templates/${starters[0].id}/copy`, {
      method: "POST",
      body: { workspace_id: workspaceId, name: starters[0].name },
    });
  }

  // 5. Webhooks, only when Firma.dev can reach us (PUBLIC_BASE_URL).
  const baseUrl = process.env.PUBLIC_BASE_URL;
  if (!baseUrl) return;

  // 5a. Signing secret. Store it the moment we get it: rotating again is blocked for an hour.
  if (!customer.firma_webhook_secret) {
    const { new_secret } = await ws.webhooks.rotateWorkspaceWebhookSecret({ id: workspaceId });
    const { error } = await db.from("customers").update({ firma_webhook_secret: new_secret }).eq("id", customer.id);
    if (error) throw new Error(`Could not save the webhook secret: ${error.message}`);
  }

  // 5b. Master switch. The guide documents webhook_enabled on PATCH /workspaces/{id}; the current spec does not.
  await firmaFetch(customer.firma_api_key, `/workspaces/${workspaceId}`, { method: "PATCH", body: { webhook_enabled: true } });

  // 5c. The subscription. The path tells our route which customer's secret to verify with.
  const url = `${baseUrl}/api/firma-webhook/${customer.id}`;
  const list = await ws.webhooks.listWebhooks({ workspace_id: workspaceId });
  const hooks = (Array.isArray(list) ? list : list.results) ?? [];
  if (!hooks.some((h) => h.url === url)) {
    await ws.webhooks.createWebhook({ url, events: WEBHOOK_EVENTS, workspace_id: workspaceId });
  }
}
