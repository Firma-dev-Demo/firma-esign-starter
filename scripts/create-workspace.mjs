// Part 2: create a separate Firma.dev workspace for this app. Needs the account admin key.
//   node --env-file=.env.local scripts/create-workspace.mjs "E-Sign Starter Demo"
// Prints the new workspace id and its TEST key for your .env.local (your own terminal only).
import { FirmaClient } from "@firma-dev/sdk";

const name = process.argv[2] ?? "E-Sign Starter Demo";
const admin = new FirmaClient({ apiKey: process.env.FIRMA_ADMIN_API_KEY });

const ws = await admin.workspaces.createWorkspace({ name });
console.log(`Created workspace "${ws.name}" (${ws.id}). Add to .env.local:`);
console.log(`FIRMA_API_KEY=${ws.test_api_key}`);
