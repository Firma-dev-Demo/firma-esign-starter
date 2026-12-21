"use client";

import { useEffect, useRef, useState } from "react";
import Script from "next/script";

type FirmaEditor = { destroy?: () => void };
declare global {
  interface Window {
    FirmaTemplateEditor?: new (options: Record<string, unknown>) => FirmaEditor;
  }
}

export function TemplateEditor({ templateId, jwt }: { templateId: string; jwt: string }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const [status, setStatus] = useState("");

  useEffect(() => {
    if (!ready || !containerRef.current || !window.FirmaTemplateEditor) return;
    const editor = new window.FirmaTemplateEditor({
      container: containerRef.current,
      jwt,
      templateId,
      width: "100%",
      height: "100%",
      onSave: () => setStatus("Saved"),
      onError: (error: unknown) => setStatus(`Error: ${String((error as Error)?.message ?? error)}`),
    });
    return () => editor.destroy?.();
  }, [ready, jwt, templateId]);

  return (
    <>
      <Script
        src="https://api.firma.dev/functions/v1/embed-proxy/template-editor.js"
        onReady={() => setReady(true)}
      />
      {status ? <p className="px-6 py-2 text-sm text-zinc-600">{status}</p> : null}
      <div ref={containerRef} className="min-h-0 flex-1" />
    </>
  );
}
