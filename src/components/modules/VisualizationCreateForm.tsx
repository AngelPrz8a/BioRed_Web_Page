"use client";

import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";

type ModuleOption = {
  id_modulo: number;
  nombre: string;
  sensores: Array<{ id_sensor: number; tipo: string; alias: string | null }>;
};

function responseMessage(body: unknown, fallback: string) {
  if (body && typeof body === "object" && "error" in body && typeof body.error === "string") {
    return body.error;
  }
  return fallback;
}

export function VisualizationCreateForm({ modules }: { modules: ModuleOption[] }) {
  const router = useRouter();
  const [notice, setNotice] = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const response = await fetch("/api/visualizations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id_sensor: Number(form.get("sensor")),
        tipo: form.get("tipo"),
        configuracion: { rango: form.get("rango") },
      }),
    });
    const body: unknown = await response.json();
    if (!response.ok) {
      setNotice(responseMessage(body, "No se pudo guardar la visualización."));
      return;
    }
    setNotice("Visualización guardada.");
    event.currentTarget.reset();
    router.refresh();
  }

  return (
    <form onSubmit={submit} className="grid gap-3 sm:grid-cols-3">
      <label className="flex flex-col gap-1.5 text-caption font-semibold text-text">
        Sensor
        <select name="sensor" required className="h-10 rounded-md border border-border bg-surface px-3 text-xs text-text">
          {modules.flatMap((module) =>
            module.sensores.map((sensor) => (
              <option key={sensor.id_sensor} value={sensor.id_sensor}>
                {module.nombre} · {sensor.alias || sensor.tipo}
              </option>
            )),
          )}
        </select>
      </label>
      <label className="flex flex-col gap-1.5 text-caption font-semibold text-text">
        Tipo
        <select name="tipo" defaultValue="línea" className="h-10 rounded-md border border-border bg-surface px-3 text-xs text-text">
          <option value="línea">Línea</option>
          <option value="barra">Barra</option>
          <option value="área">Área</option>
        </select>
      </label>
      <label className="flex flex-col gap-1.5 text-caption font-semibold text-text">
        Rango
        <select name="rango" defaultValue="24h" className="h-10 rounded-md border border-border bg-surface px-3 text-xs text-text">
          <option value="24h">Últimas 24 horas</option>
          <option value="7d">Últimos 7 días</option>
          <option value="30d">Últimos 30 días</option>
        </select>
      </label>
      <div className="sm:col-span-3">
        <button type="submit" className="min-h-9 rounded-md bg-primary px-4 text-xs font-semibold text-white">Guardar visualización</button>
        {notice && <p className="mt-2 text-caption text-text-muted">{notice}</p>}
      </div>
    </form>
  );
}
