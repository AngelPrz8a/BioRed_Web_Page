"use client";

import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";

type ModuleOption = {
  id_modulo: number;
  nombre: string;
  sensores: Array<{ id_sensor: number; tipo: string; alias: string | null }>;
};

type SavedVisualization = {
  id_sensor: number;
  tipo: string;
  configuracion: unknown;
};

type VisualizationSettings = {
  chartType: "línea" | "barra" | "área";
  range: "24h" | "7d" | "30d";
};

function chartTypeValue(value: string): VisualizationSettings["chartType"] {
  if (value === "barra" || value === "área") return value;
  return "línea";
}

function isRangeValue(value: unknown): value is VisualizationSettings["range"] {
  return value === "24h" || value === "7d" || value === "30d";
}

function responseMessage(body: unknown, fallback: string) {
  if (body && typeof body === "object" && "error" in body && typeof body.error === "string") {
    return body.error;
  }
  return fallback;
}

function settingsForSensor(
  sensorId: number,
  visualizations: SavedVisualization[],
): VisualizationSettings {
  const saved = visualizations.find((item) => item.id_sensor === sensorId);
  const range =
    saved?.configuracion &&
    typeof saved.configuracion === "object" &&
    "rango" in saved.configuracion &&
    isRangeValue(saved.configuracion.rango)
      ? saved.configuracion.rango
      : "24h";
  return {
    chartType: saved ? chartTypeValue(saved.tipo) : "línea",
    range,
  };
}

export function VisualizationCreateForm({
  modules,
  visualizations = [],
}: {
  modules: ModuleOption[];
  visualizations?: SavedVisualization[];
}) {
  const router = useRouter();
  const [notice, setNotice] = useState<string | null>(null);
  const sensors = modules.flatMap((module) =>
    module.sensores.map((sensor) => ({
      ...sensor,
      moduleName: module.nombre,
    })),
  );
  const [selectedSensor, setSelectedSensor] = useState(
    sensors[0] ? String(sensors[0].id_sensor) : "",
  );
  const [settings, setSettings] = useState<VisualizationSettings>(() =>
    sensors[0]
      ? settingsForSensor(sensors[0].id_sensor, visualizations)
      : { chartType: "línea", range: "24h" },
  );

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const response = await fetch("/api/visualizations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id_sensor: Number(selectedSensor),
        tipo: settings.chartType,
        configuracion: { rango: settings.range },
      }),
    });
    const body: unknown = await response.json();
    if (!response.ok) {
      setNotice(responseMessage(body, "No se pudo guardar la visualización."));
      return;
    }
    setNotice("Configuración guardada y aplicada al gráfico del módulo.");
    router.refresh();
  }

  return (
    <form onSubmit={submit} className="grid gap-3 sm:grid-cols-3">
      <label className="flex flex-col gap-1.5 text-caption font-semibold text-text">
        Sensor
        <select
          name="sensor"
          required
          value={selectedSensor}
          onChange={(event) => {
            setSelectedSensor(event.target.value);
            setSettings(settingsForSensor(Number(event.target.value), visualizations));
            setNotice(null);
          }}
          className="h-10 rounded-md border border-border bg-surface px-3 text-xs text-text"
        >
          {sensors.map((sensor) => (
            <option key={sensor.id_sensor} value={sensor.id_sensor}>
              {sensor.moduleName} · {sensor.alias || sensor.tipo}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1.5 text-caption font-semibold text-text">
        Tipo
        <select
          value={settings.chartType}
          onChange={(event) =>
            setSettings((current) => ({
              ...current,
              chartType: chartTypeValue(event.target.value),
            }))
          }
          className="h-10 rounded-md border border-border bg-surface px-3 text-xs text-text"
        >
          <option value="línea">Línea</option>
          <option value="barra">Barra</option>
          <option value="área">Área</option>
        </select>
      </label>
      <label className="flex flex-col gap-1.5 text-caption font-semibold text-text">
        Rango
        <select
          value={settings.range}
          onChange={(event) =>
            setSettings((current) => ({
              ...current,
              range: isRangeValue(event.target.value) ? event.target.value : "24h",
            }))
          }
          className="h-10 rounded-md border border-border bg-surface px-3 text-xs text-text"
        >
          <option value="24h">Últimas 24 horas</option>
          <option value="7d">Últimos 7 días</option>
          <option value="30d">Últimos 30 días</option>
        </select>
      </label>
      <div className="sm:col-span-3">
        <button type="submit" className="min-h-9 rounded-md bg-primary px-4 text-xs font-semibold text-white">
          Guardar configuración
        </button>
        {notice && <p className="mt-2 text-caption text-text-muted">{notice}</p>}
      </div>
    </form>
  );
}
