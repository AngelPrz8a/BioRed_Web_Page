"use client";

import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";

const sensors = [
  { value: "DHT22", label: "DHT22 · temperatura y humedad" },
  { value: "LDR", label: "LDR · luz" },
  { value: "MQ135", label: "MQ-135 · calidad del aire" },
  { value: "MAX9814", label: "MAX9814 · sonido" },
];

function responseMessage(body: unknown) {
  if (body && typeof body === "object" && "error" in body && typeof body.error === "string") {
    return body.error;
  }
  return "No se pudo registrar la estación.";
}

export function StationRegistrationForm() {
  const router = useRouter();
  const [notice, setNotice] = useState<string | null>(null);
  const [credentials, setCredentials] = useState<{ deviceUid: string; apiKey: string } | null>(null);
  const [copyNotice, setCopyNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const deviceUid = String(form.get("device_uid") ?? "").trim().toUpperCase();
    setBusy(true);
    setNotice(null);
    setCredentials(null);
    setCopyNotice(null);
    try {
      const response = await fetch("/api/stations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          device_uid: form.get("device_uid"),
          nombre: form.get("nombre"),
          location_detail: form.get("location_detail"),
          sensores: form.getAll("sensores"),
        }),
      });
      const body: unknown = await response.json();
      if (!response.ok) throw new Error(responseMessage(body));
      if (
        !body ||
        typeof body !== "object" ||
        !("api_key" in body) ||
        typeof body.api_key !== "string"
      ) {
        throw new Error("La estación se registró, pero no se recibió su clave. Contacta al administrador.");
      }
      setCredentials({ deviceUid, apiKey: body.api_key });
      formElement.reset();
      setNotice("Estación registrada. Guarda ahora la clave del dispositivo; no volverá a mostrarse.");
      router.refresh();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "No se pudo registrar la estación.");
    } finally {
      setBusy(false);
    }
  }

  async function copyApiKey() {
    if (!credentials) return;
    try {
      await navigator.clipboard.writeText(credentials.apiKey);
      setCopyNotice("Clave copiada.");
    } catch {
      setCopyNotice("No se pudo copiar automáticamente. Selecciona y copia la clave.");
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="flex flex-col gap-1.5 text-caption font-semibold text-text">
          Nombre de la estación *
          <input
            name="nombre"
            required
            minLength={3}
            maxLength={100}
            placeholder="Ej. Estación del invernadero"
            title="Nombre descriptivo para identificar esta estación; por ejemplo, Estación del invernadero."
            className="h-10 rounded-md border border-border bg-surface px-3 text-xs font-normal text-text focus-visible:outline-primary"
          />
        </label>
        <label className="flex flex-col gap-1.5 text-caption font-semibold text-text">
          Dirección MAC del ESP32 *
          <input
            name="device_uid"
            required
            pattern="[0-9A-Fa-f]{2}(:[0-9A-Fa-f]{2}){5}"
            title="Dirección MAC del ESP32, escrita en seis pares hexadecimales; por ejemplo, AA:BB:CC:DD:EE:FF."
            placeholder="AA:BB:CC:DD:EE:FF"
            autoCapitalize="characters"
            spellCheck={false}
            className="h-10 rounded-md border border-border bg-surface px-3 font-mono text-xs font-normal uppercase text-text focus-visible:outline-primary"
          />
        </label>
        <label className="flex flex-col gap-1.5 text-caption font-semibold text-text sm:col-span-2">
          Ubicación o referencia
          <input
            name="location_detail"
            maxLength={255}
            placeholder="Ej. Invernadero, mesa norte"
            title="Ubicación física o referencia para encontrar la estación; por ejemplo, Invernadero, mesa norte."
            className="h-10 rounded-md border border-border bg-surface px-3 text-xs font-normal text-text focus-visible:outline-primary"
          />
        </label>
      </div>
      <fieldset className="flex flex-col gap-3">
        <legend className="text-caption font-semibold text-text">Sensores instalados</legend>
        <p className="text-caption text-text-muted">
          Selecciona los sensores conectados a esta estación. Puedes dejarlo vacío y agregarlos después.
        </p>
        <div className="grid gap-2 sm:grid-cols-2">
          {sensors.map((sensor) => (
            <label
              key={sensor.value}
              title={`Marca si el sensor ${sensor.value} está instalado en esta estación.`}
              className="flex min-h-10 items-center gap-2.5 rounded-md border border-border bg-surface px-3 text-xs text-text"
            >
              <input
                type="checkbox"
                name="sensores"
                value={sensor.value}
                className="size-4 accent-primary"
              />
              {sensor.label}
            </label>
          ))}
        </div>
      </fieldset>
      <div>
        <button
          type="submit"
          disabled={busy}
          className="inline-flex min-h-10 items-center justify-center rounded-md bg-primary px-4 text-xs font-semibold text-white hover-bright disabled:cursor-wait disabled:opacity-60"
        >
          {busy ? "Registrando..." : "Registrar estación"}
        </button>
        {notice && <p role="status" className="mt-2 text-caption text-text-muted">{notice}</p>}
      </div>
      {credentials && (
        <section className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-4" aria-labelledby="station-key-title">
          <div>
            <h3 id="station-key-title" className="text-label font-semibold text-text">Credenciales del ESP32</h3>
            <p className="mt-1 text-caption text-text-muted">
              Configura la MAC como <code>{credentials.deviceUid}</code> y envía esta clave en el encabezado
              <code> x-api-key</code>. No la compartas; solo se muestra esta vez.
            </p>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              aria-label="Clave API de la estación"
              readOnly
              value={credentials.apiKey}
              title="Clave secreta del dispositivo. Guárdala en la configuración del ESP32; solo se muestra una vez."
              className="h-10 min-w-0 flex-1 rounded-md border border-border bg-background px-3 font-mono text-xs text-text"
            />
            <button
              type="button"
              onClick={copyApiKey}
              className="min-h-10 rounded-md border border-border px-4 text-xs font-semibold text-text hover:bg-background"
            >
              Copiar clave
            </button>
          </div>
          {copyNotice && <p role="status" className="text-caption text-text-muted">{copyNotice}</p>}
        </section>
      )}
    </form>
  );
}
