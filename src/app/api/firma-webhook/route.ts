import { handleFirmaWebhook } from "@/lib/webhook-handler";

// Part 4: webhook for the demo workspace. The logic lives in src/lib/webhook-handler.ts.
export async function POST(request: Request) {
  const secret = process.env.FIRMA_WEBHOOK_SECRET;
  if (!secret) return Response.json({ error: "FIRMA_WEBHOOK_SECRET is not set" }, { status: 500 });
  return handleFirmaWebhook(request, secret, null);
}
