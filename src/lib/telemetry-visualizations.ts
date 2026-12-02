export type TelemetryChartType = "línea" | "barra" | "área";
export type TelemetryRangeHours = 24 | 168 | 720;

export type SensorChartPreference = {
  chartType: TelemetryChartType;
  rangeHours: TelemetryRangeHours;
};

type VisualizationSource = {
  id_modulo: number;
  id_sensor: number;
  tipo: string;
  configuracion: unknown;
};

export function chartTypeForVisualization(value: string): TelemetryChartType {
  if (value === "barra" || value === "área") return value;
  return "línea";
}

export function rangeHoursForVisualization(configuration: unknown): TelemetryRangeHours {
  const range =
    configuration && typeof configuration === "object" && "rango" in configuration
      ? configuration.rango
      : null;
  if (range === "24h") return 24;
  if (range === "7d") return 168;
  return 720;
}

export function visualizationRangeLabel(rangeHours: TelemetryRangeHours) {
  if (rangeHours === 24) return "24 horas";
  if (rangeHours === 168) return "7 días";
  return "30 días";
}

export function preferencesForModule(
  visualizations: VisualizationSource[],
  moduleId: number,
): Record<number, SensorChartPreference> {
  return Object.fromEntries(
    visualizations
      .filter((visualization) => visualization.id_modulo === moduleId)
      .map((visualization) => [
        visualization.id_sensor,
        {
          chartType: chartTypeForVisualization(visualization.tipo),
          rangeHours: rangeHoursForVisualization(visualization.configuracion),
        },
      ]),
  );
}
