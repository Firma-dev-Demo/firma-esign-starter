import { getCustomer } from "@/lib/tenant";
import { handleFirmaWebhook } from "@/lib/webhook-handler";

// Part 5: one webhook URL per customer. Each customer's workspace has its own signing secret,
// so the URL path tells us which secret to verify with, before we trust anything in the body.
export async function POST(request: Request, { params }: { params: Promise<{ customerId: string }> }) {
  const { customerId } = await params;
  const customer = await getCustomer(customerId);
  if (!customer?.firma_webhook_secret) return Response.json({ error: "Unknown webhook" }, { status: 404 });
  return handleFirmaWebhook(request, customer.firma_webhook_secret, customer.id);
}
