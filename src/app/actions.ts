"use server";

import { redirect } from "next/navigation";
import { firma } from "@/lib/firma";
import { sendOne } from "@/lib/send";

// Part 2: upload a PDF or DOCX and turn it into a Firma.dev template.
export async function createTemplate(formData: FormData) {
  const file = formData.get("document");
  const name = String(formData.get("name") || "").trim();
  if (!(file instanceof File) || file.size === 0) throw new Error("Choose a PDF or DOCX file.");

  const document = Buffer.from(await file.arrayBuffer()).toString("base64");
  const template = await firma.templates.createTemplate({
    name: name || file.name.replace(/\.(pdf|docx)$/i, ""),
    document,
  });

  // Next step: place the signing fields in the embedded template editor.
  redirect(`/templates/${template.id}/edit`);
}

// Part 3: send a contract for signature, then sign it inside the app.
// The sending logic lives in src/lib/send.ts, shared with batch sending (Part 6).
export async function sendContract(formData: FormData) {
  const source = String(formData.get("source"));
  // Part 5: which customer is sending. Empty = the demo workspace from Parts 1 to 4.
  const customerId = String(formData.get("customer_id") || "") || null;
  const signer = {
    firstName: String(formData.get("first_name")).trim(),
    lastName: String(formData.get("last_name")).trim(),
    email: String(formData.get("email")).trim(),
  };
  const contractId = await sendOne(source, signer, customerId);
  redirect(`/contracts/${contractId}/sign`);
}
