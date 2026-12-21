import "server-only";
import { FirmaError } from "@firma-dev/sdk";
import { db } from "@/lib/db";
import { clientForCustomer } from "@/lib/tenant";
import { replayPendingEvents } from "@/lib/webhook-handler";
import { SAMPLE_PDF_BASE64 } from "@/lib/sample-pdf";

export type Signer = { firstName: string; lastName: string; email: string };

// Three outcomes matter when a send fails, because create-and-send has no idempotency key:
//  - NotSentError: Firma.dev refused the request. Nothing was sent. Safe to retry.
//  - UnknownSendError: the envelope may or may not exist. Never retry automatically; check first.
//  - SentNotSavedError: the envelope exists, but our database write failed. Never retry.
export class NotSentError extends Error {}
export class UnknownSendError extends Error {
  constructor(message: string, public signingRequestId: string | null) { super(message); }
}
export class SentNotSavedError extends Error {
  constructor(message: string, public signingRequestId: string) { super(message); }
}

type FirmaBody = { code?: string; error?: string; signing_request_id?: string } | undefined;

// Sorts a create-and-send error using the status codes in the OpenAPI spec.
function classify(err: unknown): Error {
  if (!(err instanceof FirmaError) || err.statusCode === undefined) {
    // Timeout or network error: the request may have reached Firma.dev.
    return new UnknownSendError(`No answer from Firma.dev: ${String((err as Error)?.message ?? err)}`, null);
  }
  const body = err.body as FirmaBody;
  const detail = `${err.statusCode} ${body?.code ?? ""} ${body?.error ?? ""}`.trim();
  const id = body?.signing_request_id ?? null;
  if (err.statusCode >= 500 && err.statusCode !== 503) {
    // 500 with signing_request_id: "created and sent ... do not send again". Without it: check before resending.
    return new UnknownSendError(`Firma.dev error ${detail}`, id);
  }
  if (err.statusCode === 409 && (/^SEND_/.test(body?.code ?? "") || body?.code === "ALREADY_SENT")) {
    return new UnknownSendError(`Firma.dev conflict ${detail}`, id);
  }
  // 400, 401, 402, 404, 413, 422, 429, 503 and other 409s: the request was refused.
  return new NotSentError(`Refused by Firma.dev: ${detail}`);
}

// Throws NotSentError if a template has no signature field. Firma.dev accepts such a template and
// sends a document with nothing to sign (and in live mode, bills it), so we refuse it ourselves.
export async function assertTemplateSignable(templateId: string, customerId: string | null) {
  const client = await clientForCustomer(customerId);
  const fields = await client.templates.listTemplateFields({ id: templateId });
  const list = (Array.isArray(fields) ? fields : (fields as { results?: unknown[] }).results ?? []) as { type?: string }[];
  if (!list.some((f) => f.type === "signature")) {
    const template = await client.templates.getTemplate({ id: templateId });
    throw new NotSentError(`Template "${template.name}" has no signature field. Place one in the template editor first.`);
  }
}

// Builds and sends one signing request, then saves the contract.
// source = a template id, or "sample" for the sample PDF with anchor tags.
// customerId = null for the demo workspace (Parts 1 to 4).
// templateChecked = true when the caller already ran assertTemplateSignable (batches check once).
export async function sendOne(source: string, signer: Signer, customerId: string | null, templateChecked = false) {
  const client = await clientForCustomer(customerId);
  const signerName = `${signer.firstName} ${signer.lastName}`.trim();
  const recipient = { id: "temp_signer", first_name: signer.firstName, last_name: signer.lastName, email: signer.email, designation: "Signer", order: 1 };
  // We show the signing page inside our app, so Firma.dev does not email the signer.
  const settings = { send_signing_email: false };

  let request: Record<string, unknown>;
  if (source === "sample") {
    // Document-based: Firma.dev finds the {{...}} markers and places the fields.
    request = {
      name: `Service Agreement - ${signerName}`,
      document: SAMPLE_PDF_BASE64, // bundled in the code, so it also works on Cloudflare Workers
      recipients: [recipient],
      settings,
      anchor_tags: [
        { anchor_string: "{{CLIENT_SIGNATURE}}", type: "signature", recipient_id: "temp_signer" },
        { anchor_string: "{{CLIENT_NAME}}", type: "text", recipient_id: "temp_signer", read_only: true, read_only_value: signerName },
        { anchor_string: "{{CLIENT_DATE}}", type: "date", recipient_id: "temp_signer", date_signing_default: true },
      ],
    };
  } else {
    // Template-based: the fields were placed in the template editor (Part 2).
    if (!templateChecked) await assertTemplateSignable(source, customerId);
    const template = await client.templates.getTemplate({ id: source });
    request = { name: `${template.name} - ${signerName}`, template_id: source, recipients: [recipient], settings };
  }

  // The SDK types this request as `unknown`, so the shape above follows the OpenAPI spec.
  // maxRetries: 0. By default the SDK retries POSTs after a 408, 429 or 5xx. If Firma.dev already sent
  // the envelope before the error, a retry would send (and bill) it twice. 429 is retried in sendWithRateLimit.
  let sent;
  try {
    sent = await client.signingRequests.createAndSendSigningRequest(request, { maxRetries: 0 });
  } catch (err) {
    // Keep the raw 429 so sendWithRateLimit can wait and retry; classify everything else.
    if (err instanceof FirmaError && err.statusCode === 429) throw err;
    throw classify(err);
  }

  // From here on the envelope exists. Any failure must never lead to a second send.
  const { data, error } = await db
    .from("contracts")
    .insert({
      name: sent.name,
      signer_name: signerName,
      signer_email: signer.email,
      firma_signing_request_id: sent.id,
      firma_signer_id: sent.first_signer?.id ?? null,
      status: sent.status,
      customer_id: customerId,
    })
    .select("id")
    .single();
  if (error) throw new SentNotSavedError(`Sent as ${sent.id}, but saving the contract failed: ${error.message}`, sent.id);

  // Webhooks can arrive before the insert above. Apply any that did. A failure here is not a send
  // failure: the events stay pending, and "Refresh signing status" reads the real state anyway.
  try {
    await replayPendingEvents(sent.id, customerId);
  } catch (err) {
    console.error("replayPendingEvents failed", sent.id, err);
  }
  return data.id as string;
}

// A 429 on create-and-send is the rate limiter answering. We treat it as refused and retry after Retry-After.
export async function sendWithRateLimit(source: string, signer: Signer, customerId: string | null, templateChecked = false, maxWaits = 3) {
  for (let attempt = 0; ; attempt++) {
    try {
      return await sendOne(source, signer, customerId, templateChecked);
    } catch (err) {
      if (err instanceof FirmaError && err.statusCode === 429) {
        if (attempt >= maxWaits) throw new NotSentError("Rate limited by Firma.dev (429) after 3 waits.");
        const retryAfter = Number(err.rawResponse?.headers?.get?.("retry-after")) || 2 ** attempt;
        await new Promise((r) => setTimeout(r, Math.min(retryAfter, 60) * 1000));
        continue;
      }
      throw err;
    }
  }
}

// True when the customer's stored key is a test key (no credits used).
export function isTestKey(apiKey: string) {
  return apiKey.startsWith("firma_test_");
}
