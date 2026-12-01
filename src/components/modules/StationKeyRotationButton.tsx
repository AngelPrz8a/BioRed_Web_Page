"use client";

import { useState } from "react";

function responseMessage(body: unknown) {
  if (body && typeof body === "object" && "error" in body && typeof body.error === "string") {
    return body.error;
  }
  return "No se pudo renovar la clave de la estación.";
}

export function StationKeyRotationButton({
  stationId,
}: {
  stationId: number;
}) {
  const [apiKey, setApiKey] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function rotate() {
    if (
      apiKey &&
      !window.confirm("La clave actual dejará de funcionar. ¿Quieres generar una nueva?")
    ) {
      return;
    }
    setBusy(true);
    setNotice(null);
    setApiKey(null);
    try {
      const response = await fetch(`/api/stations/${stationId}/api-key`, { method: "POST" });
      const body: unknown = await response.json();
      if (!response.ok) throw new Error(responseMessage(body));
      if (!body || typeof body !== "object" || !("api_key" in body) || typeof body.api_key !== "string") {
        throw new Error("No se recibió la clave nueva. Contacta al administrador.");
      }
      setApiKey(body.api_key);
      setNotice("Clave renovada. Actualiza la configuración del ESP32; la anterior ya no funciona.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "No se pudo renovar la clave de la estación.");
    } finally {
      setBusy(false);
    }
  }

  async function copyApiKey() {
    if (!apiKey) return;
    try {
      await navigator.clipboard.writeText(apiKey);
      setNotice("Clave copiada.");
    } catch {
      setNotice("No se pudo copiar automáticamente. Selecciona y copia la clave.");
    }
  }

  return (
    <div className="flex flex-col items-start gap-2">
      <button
        type="button"
        onClick={rotate}
        disabled={busy}
        className="text-caption font-semibold text-primary hover:underline disabled:opacity-60"
      >
        {busy ? "Renovando clave..." : "Renovar clave API"}
      </button>
      {notice && <p role="status" className="text-caption text-text-muted">{notice}</p>}
      {apiKey && (
        <div className="flex w-full flex-col gap-2 sm:flex-row">
          <input
            aria-label="Nueva clave API de la estación"
            readOnly
            value={apiKey}
            title="Clave nueva del ESP32. Actualiza el dispositivo; la clave anterior ya no funciona."
            className="h-9 min-w-0 flex-1 rounded-md border border-border bg-background px-3 font-mono text-xs text-text"
          />
          <button
            type="button"
            onClick={copyApiKey}
            className="min-h-9 rounded-md border border-border px-3 text-caption font-semibold text-text hover:bg-background"
          >
            Copiar clave
          </button>
        </div>
      )}
    </div>
  );
}
