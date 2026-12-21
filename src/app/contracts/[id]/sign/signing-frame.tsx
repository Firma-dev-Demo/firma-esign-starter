"use client";

import { useEffect, useState } from "react";
import { refreshContract } from "./refresh";

const FIRMA_ORIGIN = "https://app.firma.dev";

export function SigningFrame({ contractId, signerId }: { contractId: string; signerId: string }) {
  const [message, setMessage] = useState("");

  useEffect(() => {
    function onMessage(event: MessageEvent) {
      if (event.origin !== FIRMA_ORIGIN) return; // only trust messages from Firma.dev
      const data = event.data as { type?: string; code?: string; error?: string };
      if (data.type === "signing.completed") {
        setMessage("Signed. Updating the contract...");
        // The webhook (Part 4) is the source of truth. This is a quick refresh for the UI.
        refreshContract(contractId).then((status) => setMessage(`Signed. Contract status: ${status}.`));
      }
      if (data.type === "signing.declined") setMessage("The signer declined.");
      if (data.type === "signing.error") setMessage(`Signing error: ${data.code ?? ""} ${data.error ?? ""}`);
    }
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [contractId]);

  return (
    <>
      {message ? <p className="bg-zinc-100 px-6 py-2 text-sm text-zinc-900">{message}</p> : null}
      <iframe
        src={`${FIRMA_ORIGIN}/signing/${signerId}?zoom=1.0`}
        className="min-h-0 w-full flex-1 border-0"
        allow="camera;microphone;clipboard-write"
        title="Sign the contract"
      />
    </>
  );
}
