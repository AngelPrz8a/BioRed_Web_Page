"use client";

import { useState } from "react";
import type { TelemetryPoint } from "@/lib/server/telemetry-store";
import type {
  SensorChartPreference,
  TelemetryChartType,
} from "@/lib/telemetry-visualizations";

function formatValue(value: number | null, unit: string) {
  if (value === null || !Number.isFinite(value)) return "Dato no válido";
  return `${new Intl.NumberFormat("es-CO", { maximumFractionDigits: 2 }).format(value)} ${unit}`;
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("es-CO", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: "America/Bogota",
  }).format(new Date(value));
}

function formatGapDuration(durationMs: number) {
  const totalMinutes = Math.max(1, Math.round(durationMs / 60_000));
  const days = Math.floor(totalMinutes / 1440);
  const hours = Math.floor((totalMinutes % 1440) / 60);
  const minutes = totalMinutes % 60;
  if (days) return `${days} ${days === 1 ? "día" : "días"}${hours ? ` ${hours} h` : ""}`;
  if (hours) return `${hours} h${minutes ? ` ${minutes} min` : ""}`;
  return `${minutes} min`;
}

function pointKey(point: TelemetryPoint) {
  return `${point.readingId}:${point.sensorId}:${point.metric}`;
}

const bogotaCalendarDate = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Bogota",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

function dateKey(value: string) {
  const parts = bogotaCalendarDate.formatToParts(new Date(value));
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((item) => item.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}`;
}

type TelemetryHistoryFilters = {
  startDate: string;
  endDate: string;
  metric: string;
  validity: string;
  rowLimit: string;
};

function defaultTelemetryHistoryFilters(): TelemetryHistoryFilters {
  return {
    startDate: "",
    endDate: "",
    metric: "",
    validity: "all",
    rowLimit: "500",
  };
}

function filterTelemetryPoints(
  points: TelemetryPoint[],
  filters: TelemetryHistoryFilters,
) {
  return points.filter((point) => {
    const readingDate = dateKey(point.receivedAt);
    return (
      (!filters.startDate || readingDate >= filters.startDate) &&
      (!filters.endDate || readingDate <= filters.endDate) &&
      (!filters.metric || point.metric === filters.metric) &&
      (filters.validity === "all" ||
        (filters.validity === "valid" ? point.isValid : !point.isValid))
    );
  });
}

function countTelemetryReadings(points: TelemetryPoint[]) {
  return new Set(points.map((point) => point.readingId)).size;
}

function limitTelemetryReadings(points: TelemetryPoint[], readingLimit: string) {
  if (readingLimit === "all") return points;
  const limit = Number(readingLimit);
  if (!Number.isFinite(limit) || limit < 1) return [];
  const readingIds = new Set<number>();
  for (const point of points) {
    readingIds.add(point.readingId);
    if (readingIds.size >= limit) break;
  }
  return points.filter((point) => readingIds.has(point.readingId));
}

function filterBySensorRange(
  points: TelemetryPoint[],
  preferences: Record<number, SensorChartPreference>,
  referenceTime: number,
) {
  return points.filter((point) => {
    const rangeHours = preferences[point.sensorId]?.rangeHours ?? 720;
    return Date.parse(point.receivedAt) >= referenceTime - rangeHours * 60 * 60 * 1000;
  });
}

type MetricSeries = {
  sensorId: number;
  metric: string;
  unit: string;
  points: TelemetryPoint[];
};

function groupSeries(points: TelemetryPoint[]): MetricSeries[] {
  const series = new Map<string, MetricSeries>();
  for (const point of points) {
    const key = `${point.sensorId}:${point.metric}:${point.unit}`;
    const current = series.get(key) ?? {
      sensorId: point.sensorId,
      metric: point.metric,
      unit: point.unit,
      points: [],
    };
    current.points.push(point);
    series.set(key, current);
  }
  return [...series.values()]
    .map((item) => ({
      ...item,
      points: item.points.sort(
        (left, right) => Date.parse(left.receivedAt) - Date.parse(right.receivedAt),
      ),
    }))
    .sort(
      (left, right) =>
        left.sensorId - right.sensorId || left.metric.localeCompare(right.metric, "es"),
    );
}

type ChartSegment = {
  representative: TelemetryPoint;
  value: number | null;
  isValid: boolean;
  isPlottable: boolean;
  startAt: string;
  endAt: string;
  gapBeforeMs: number | null;
  readingCount: number;
  sourceStart: number;
  sourceEnd: number;
};

function compressChartPoints(points: TelemetryPoint[]): ChartSegment[] {
  const segments: ChartSegment[] = [];
  const intervals = points
    .slice(1)
    .map((point, index) => Date.parse(point.receivedAt) - Date.parse(points[index].receivedAt))
    .filter((interval) => Number.isFinite(interval) && interval > 0)
    .sort((left, right) => left - right);
  const typicalInterval = intervals.length
    ? intervals[Math.floor((intervals.length - 1) / 2)]
    : 0;
  points.forEach((point, index) => {
    const isPlottable =
      point.value !== null && Number.isFinite(point.value) && point.isValid;
    const previous = segments.at(-1);
    const gapBeforeMs = previous
      ? Date.parse(point.receivedAt) - Date.parse(previous.endAt)
      : 0;
    const isReadingGap =
      gapBeforeMs > 24 * 60 * 60 * 1000 ||
      (typicalInterval > 0 && gapBeforeMs > typicalInterval * 3);
    if (
      isPlottable &&
      previous?.isPlottable &&
      previous.value === point.value &&
      !isReadingGap
    ) {
      previous.endAt = point.receivedAt;
      previous.readingCount += 1;
      previous.sourceEnd = index;
      return;
    }
    segments.push({
      representative: point,
      value: point.value,
      isValid: point.isValid,
      isPlottable,
      startAt: point.receivedAt,
      endAt: point.receivedAt,
      gapBeforeMs: isReadingGap ? gapBeforeMs : null,
      readingCount: 1,
      sourceStart: index,
      sourceEnd: index,
    });
  });
  return segments;
}

function segmentDescription(point: ChartSegment, unit: string) {
  const time = point.readingCount > 1
    ? `Desde ${formatDate(point.startAt)} hasta ${formatDate(point.endAt)}`
    : formatDate(point.startAt);
  const count = `${point.readingCount} ${point.readingCount === 1 ? "registro" : "registros"}`;
  return `${time}: ${formatValue(point.value, unit)} · ${count}`;
}

function TelemetryChart({
  sensorId,
  metric,
  unit,
  points,
  chartType,
  activePointKey,
  onPointHover,
}: {
  sensorId: number;
  metric: string;
  unit: string;
  points: TelemetryPoint[];
  chartType: TelemetryChartType;
  activePointKey: string | null;
  onPointHover: (point: TelemetryPoint) => void;
}) {
  const segments = compressChartPoints(points);
  const selectedSourceIndex = activePointKey
    ? points.findIndex(
        (point) =>
          pointKey(point) === activePointKey &&
          point.value !== null &&
          Number.isFinite(point.value) &&
          point.isValid,
      )
    : -1;
  const selectedIndex = selectedSourceIndex < 0
    ? -1
    : segments.findIndex(
        (segment) =>
          selectedSourceIndex >= segment.sourceStart &&
          selectedSourceIndex <= segment.sourceEnd,
      );
  const latestWindowStart = Math.max(0, segments.length - 60);
  const selectedOutsideLatestWindow =
    selectedIndex >= 0 && selectedIndex < latestWindowStart;
  const windowStart = selectedOutsideLatestWindow
    ? Math.max(0, Math.min(selectedIndex - 30, segments.length - 60))
    : latestWindowStart;
  const chartPoints = segments.slice(windowStart, windowStart + 60);
  const validPoints = chartPoints.filter((point) => point.isPlottable);
  const values = validPoints.flatMap((point) =>
    point.value === null ? [] : [point.value],
  );
  const minimum = values.length ? Math.min(...values) : 0;
  const maximum = values.length ? Math.max(...values) : 1;
  const spread = maximum - minimum || 1;
  const timelineStart = Date.parse(chartPoints[0]?.startAt ?? "");
  const timelineEnd = Date.parse(chartPoints.at(-1)?.endAt ?? "");
  const toXTime = (time: number) =>
    chartPoints.length < 2 || timelineEnd <= timelineStart
      ? 320
      : 32 + ((time - timelineStart) / (timelineEnd - timelineStart)) * 576;
  const toX = (index: number) => {
    const point = chartPoints[index];
    if (!point) return 320;
    const start = Date.parse(point.startAt);
    const end = Date.parse(point.endAt);
    return toXTime(start + (end - start) / 2);
  };
  const toY = (value: number) => 176 - ((value - minimum) / spread) * 136;
  let drawing = false;
  let path = "";
  chartPoints.forEach((point, index) => {
    if (point.value === null || !Number.isFinite(point.value) || !point.isValid) {
      drawing = false;
      return;
    }
    if (point.gapBeforeMs !== null) drawing = false;
    path += `${drawing ? "L" : "M"}${toX(index).toFixed(1)},${toY(point.value).toFixed(1)} `;
    drawing = true;
  });
  const hasGaps = chartPoints.some((point) => point.gapBeforeMs !== null);
  const areaPath =
    chartType === "área" && validPoints.length === chartPoints.length && !hasGaps && path
      ? `${path}L${toX(chartPoints.length - 1).toFixed(1)},176 L${toX(0).toFixed(1)},176 Z`
      : "";
  const pointSpacings = chartPoints
    .slice(1)
    .map((_, index) => toX(index + 1) - toX(index))
    .filter((spacing) => spacing > 0)
    .sort((left, right) => left - right);
  const typicalPointSpacing = pointSpacings.length
    ? pointSpacings[Math.floor((pointSpacings.length - 1) / 2)]
    : 24;
  const barWidth = Math.max(2, Math.min(20, typicalPointSpacing * 0.55));
  const gapAnnotations = chartPoints.flatMap((point, index) => {
    if (index === 0 || point.gapBeforeMs === null) return [];
    return [{
      x1: toXTime(Date.parse(chartPoints[index - 1].endAt)),
      x2: toXTime(Date.parse(point.startAt)),
      duration: point.gapBeforeMs,
      key: `${point.startAt}-${index}`,
    }];
  });
  const latest = points.at(-1);
  const latestValid = [...points].reverse().find(
    (point) => point.value !== null && Number.isFinite(point.value) && point.isValid,
  );
  const activeIndex =
    selectedIndex >= windowStart && selectedIndex < windowStart + chartPoints.length
      ? selectedIndex - windowStart
      : -1;
  const activePoint = activeIndex >= 0 ? chartPoints[activeIndex] : null;
  const activeValueY =
    activePoint?.value === null || activePoint?.value === undefined
      ? 0
      : toY(activePoint.value);
  const tooltipX = Math.max(8, Math.min(392, toX(activeIndex) - 120));
  const tooltipY = activeValueY < 86 ? activeValueY + 10 : activeValueY - 76;

  return (
    <article className="min-w-0 rounded-brand border border-border bg-surface p-4">
      <header className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-text">{metric}</h3>
          <p className="mt-1 text-caption text-text-muted">
            Módulo {points[0]?.moduleId} · Sensor {sensorId} · {points.length} registros · {segments.length} puntos graficados
          </p>
        </div>
        <p className="text-right text-xs font-semibold text-primary">
          {latestValid ? formatValue(latestValid.value, unit) : "Sin mediciones válidas"}
          {latestValid && (
            <span className="mt-1 block text-caption font-normal text-text-muted">
              {formatDate(latestValid.receivedAt)}
            </span>
          )}
        </p>
      </header>
      {validPoints.length ? (
        <svg
          viewBox="0 0 640 220"
          role="img"
          aria-label={`${
            selectedOutsideLatestWindow
              ? `Gráfica de ${metric}, lecturas alrededor del punto seleccionado`
              : `Gráfica de ${metric}, últimas ${chartPoints.length} lecturas`
          }${
            gapAnnotations.length ? `, con ${gapAnnotations.length} intervalos prolongados` : ""
          }`}
          className="mt-3 h-52 w-full overflow-visible"
          preserveAspectRatio="xMidYMid meet"
        >
          <title>{metric} · {unit}</title>
          <line x1="32" x2="608" y1="40" y2="40" className="stroke-border" />
          <line x1="32" x2="608" y1="108" y2="108" className="stroke-border" />
          <line x1="32" x2="608" y1="176" y2="176" className="stroke-border" />
          <text x="28" y="28" textAnchor="end" className="fill-text-muted text-[11px]">
            {new Intl.NumberFormat("es-CO", { maximumFractionDigits: 1 }).format(maximum)}
          </text>
          <text x="28" y="190" textAnchor="end" className="fill-text-muted text-[11px]">
            {new Intl.NumberFormat("es-CO", { maximumFractionDigits: 1 }).format(minimum)}
          </text>
          {areaPath && <path d={areaPath} className="fill-primary" fillOpacity="0.12" />}
          {activePoint && (
            <line
              x1={toX(activeIndex)}
              x2={toX(activeIndex)}
              y1="40"
              y2="176"
              className="stroke-primary"
              strokeDasharray="4 4"
              strokeOpacity="0.65"
            />
          )}
          {chartType === "barra" ? (
            chartPoints.map((point, index) =>
              point.value === null || !Number.isFinite(point.value) || !point.isValid ? null : (
                <rect
                  key={`${point.representative.readingId}-${index}`}
                  x={toX(index) - barWidth / 2}
                  y={toY(point.value)}
                  width={barWidth}
                  height={Math.max(1, 176 - toY(point.value))}
                  rx="1"
                  className={index === activeIndex ? "fill-primary stroke-surface" : "fill-primary"}
                  strokeWidth={index === activeIndex ? 2 : 0}
                  onPointerEnter={() => onPointHover(point.representative)}
                  onFocus={() => onPointHover(point.representative)}
                  tabIndex={0}
                  aria-label={segmentDescription(point, unit)}
                />
              ),
            )
          ) : (
            <>
              <path d={path} fill="none" className="stroke-primary" strokeWidth="2.5" />
              {chartPoints.map((point, index) =>
                point.value === null || !Number.isFinite(point.value) || !point.isValid ? null : (
                  <g
                    key={`${point.representative.readingId}-${index}`}
                    onPointerEnter={() => onPointHover(point.representative)}
                    onFocus={() => onPointHover(point.representative)}
                    tabIndex={0}
                    role="img"
                    aria-label={segmentDescription(point, unit)}
                  >
                    <circle cx={toX(index)} cy={toY(point.value)} r="9" fill="transparent" />
                    <circle
                      cx={toX(index)}
                      cy={toY(point.value)}
                      r={index === activeIndex ? "6" : "3"}
                      className="fill-primary stroke-surface"
                      strokeWidth={index === activeIndex ? 2 : 0}
                    />
                  </g>
                ),
              )}
            </>
          )}
          {gapAnnotations.map((gap) => (
            <g key={gap.key} aria-hidden="true">
              <line
                x1={gap.x1}
                x2={gap.x2}
                y1="192"
                y2="192"
                className="stroke-primary"
                strokeDasharray="3 2"
                strokeWidth="1.5"
              />
              <line
                x1={gap.x1}
                x2={gap.x1}
                y1="188"
                y2="196"
                className="stroke-primary"
                strokeWidth="1.5"
              />
              <line
                x1={gap.x2}
                x2={gap.x2}
                y1="188"
                y2="196"
                className="stroke-primary"
                strokeWidth="1.5"
              />
              <text
                x={(gap.x1 + gap.x2) / 2}
                y="213"
                textAnchor="middle"
                className="fill-primary text-[9px] font-semibold"
              >
                {formatGapDuration(gap.duration)}
              </text>
            </g>
          ))}
          {activePoint && activePoint.value !== null && (
            <g pointerEvents="none">
              <rect
                x={tooltipX}
                y={tooltipY}
                width="240"
                height="66"
                rx="6"
                className="fill-surface stroke-border"
              />
              <text
                x={tooltipX + 120}
                y={tooltipY + 18}
                textAnchor="middle"
                className="fill-text text-[11px] font-semibold"
              >
                {activePoint.readingCount > 1
                  ? `Desde ${formatDate(activePoint.startAt)}`
                  : formatDate(activePoint.startAt)}
              </text>
              <text
                x={tooltipX + 120}
                y={tooltipY + 34}
                textAnchor="middle"
                className="fill-text-muted text-[11px]"
              >
                {activePoint.readingCount > 1
                  ? `Hasta ${formatDate(activePoint.endAt)}`
                  : "Lectura puntual"}
              </text>
              <text
                x={tooltipX + 120}
                y={tooltipY + 52}
                textAnchor="middle"
                className="fill-text text-[11px] font-semibold"
              >
                {formatValue(activePoint.value, unit)} · {activePoint.readingCount}{" "}
                {activePoint.readingCount === 1 ? "registro" : "registros"}
              </text>
            </g>
          )}
        </svg>
      ) : (
        <p className="mt-4 rounded-md bg-surface-subtle p-4 text-xs text-text-muted">
          No hay valores válidos para graficar en este rango.
        </p>
      )}
      {latest && !latest.isValid && (
        <p className="mt-2 text-caption text-warning">
          La última lectura reportó una señal inválida.
        </p>
      )}
    </article>
  );
}

export function TelemetryDashboard({
  points,
  emptyMessage = "Todavía no hay lecturas de sensores en los últimos 30 días.",
  chartType = "línea",
  historyPoints,
  sensorPreferences = {},
  rangeAnchor,
}: {
  points: TelemetryPoint[];
  emptyMessage?: string;
  chartType?: TelemetryChartType;
  historyPoints?: TelemetryPoint[];
  sensorPreferences?: Record<number, SensorChartPreference>;
  rangeAnchor: string;
}) {
  const [activePointKey, setActivePointKey] = useState<string | null>(null);
  const [filters, setFilters] = useState(defaultTelemetryHistoryFilters);
  const referenceTime = Date.parse(rangeAnchor);
  const rangedPoints = filterBySensorRange(points, sensorPreferences, referenceTime);
  const rangedHistoryPoints = historyPoints
    ? filterBySensorRange(historyPoints, sensorPreferences, referenceTime)
    : undefined;
  const filteredPoints = filterTelemetryPoints(rangedPoints, filters);
  const chartPoints = limitTelemetryReadings(filteredPoints, filters.rowLimit);
  const series = groupSeries(chartPoints);
  if (!points.length) {
    return (
      <div className="rounded-brand border border-dashed border-border bg-surface p-7 text-center">
        <p className="text-sm font-semibold text-text">Sin lecturas disponibles</p>
        <p className="mt-1.5 text-xs text-text-muted">{emptyMessage}</p>
      </div>
    );
  }
  return (
    <section className="flex flex-col gap-3" aria-label="Historial y gráficas de telemetría">
      {series.length ? (
        <div
          className={`grid gap-3 ${
            series.length === 1 ? "" : "lg:grid-cols-2"
          }`}
        >
          {series.map((item) => (
            <TelemetryChart
              key={`${item.sensorId}-${item.metric}-${item.unit}`}
              sensorId={item.sensorId}
              metric={item.metric}
              unit={item.unit}
              points={item.points}
              chartType={sensorPreferences[item.sensorId]?.chartType ?? chartType}
              activePointKey={activePointKey}
              onPointHover={(point) => setActivePointKey(pointKey(point))}
            />
          ))}
        </div>
      ) : (
        <div className="rounded-brand border border-dashed border-border bg-surface p-7 text-center">
          <p className="text-sm font-semibold text-text">Sin lecturas para estos filtros</p>
          <p className="mt-1.5 text-xs text-text-muted">
            Ajusta o limpia los filtros para volver a ver las gráficas.
          </p>
        </div>
      )}
      {historyPoints && (
        <RecentTelemetryTable
          points={rangedHistoryPoints ?? []}
          activePointKey={activePointKey}
          onPointHover={(point) => setActivePointKey(pointKey(point))}
          filters={filters}
          onFiltersChange={(nextFilters) => {
            setFilters(nextFilters);
            setActivePointKey(null);
          }}
          scrollable
        />
      )}
    </section>
  );
}

export function RecentTelemetryTable({
  points,
  activePointKey,
  onPointHover,
  scrollable = false,
  filters: controlledFilters,
  onFiltersChange,
}: {
  points: TelemetryPoint[];
  activePointKey?: string | null;
  onPointHover?: (point: TelemetryPoint) => void;
  scrollable?: boolean;
  filters?: TelemetryHistoryFilters;
  onFiltersChange?: (filters: TelemetryHistoryFilters) => void;
}) {
  const [localFilters, setLocalFilters] = useState(defaultTelemetryHistoryFilters);
  const activeFilters = controlledFilters ?? localFilters;
  function updateFilters(nextFilters: TelemetryHistoryFilters) {
    if (onFiltersChange) onFiltersChange(nextFilters);
    else setLocalFilters(nextFilters);
  }
  function updateFilter<Key extends keyof TelemetryHistoryFilters>(
    key: Key,
    value: TelemetryHistoryFilters[Key],
  ) {
    updateFilters({ ...activeFilters, [key]: value });
  }
  const metrics = [...new Set(points.map((point) => point.metric))].sort((a, b) =>
    a.localeCompare(b, "es"),
  );
  const filteredPoints = filterTelemetryPoints(points, activeFilters);
  const visiblePoints = limitTelemetryReadings(filteredPoints, activeFilters.rowLimit);
  const visibleReadingCount = countTelemetryReadings(visiblePoints);
  const filteredReadingCount = countTelemetryReadings(filteredPoints);

  if (!points.length) return null;
  return (
    <div
      className={`rounded-brand border border-border bg-surface ${
        scrollable ? "max-h-64 overflow-auto" : "overflow-x-auto"
      }`}
    >
      <div className="flex flex-wrap items-end gap-3 border-b border-border p-3">
        <label className="flex flex-col gap-1 text-caption text-text-muted">
          Desde
          <input
            type="date"
            value={activeFilters.startDate}
            onChange={(event) => updateFilter("startDate", event.target.value)}
            className="h-9 rounded-md border border-border bg-surface px-2 text-xs text-text"
          />
        </label>
        <label className="flex flex-col gap-1 text-caption text-text-muted">
          Hasta
          <input
            type="date"
            value={activeFilters.endDate}
            onChange={(event) => updateFilter("endDate", event.target.value)}
            className="h-9 rounded-md border border-border bg-surface px-2 text-xs text-text"
          />
        </label>
        <label className="flex flex-col gap-1 text-caption text-text-muted">
          Variable
          <select
            value={activeFilters.metric}
            onChange={(event) => updateFilter("metric", event.target.value)}
            className="h-9 rounded-md border border-border bg-surface px-2 text-xs text-text"
          >
            <option value="">Todas</option>
            {metrics.map((metric) => (
              <option key={metric} value={metric}>{metric}</option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-caption text-text-muted">
          Estado
          <select
            value={activeFilters.validity}
            onChange={(event) => updateFilter("validity", event.target.value)}
            className="h-9 rounded-md border border-border bg-surface px-2 text-xs text-text"
          >
            <option value="all">Todos</option>
            <option value="valid">Válidas</option>
            <option value="invalid">Inválidas</option>
          </select>
        </label>
        <label className="flex flex-col gap-1 text-caption text-text-muted">
          Registros
          <select
            value={activeFilters.rowLimit}
            onChange={(event) => updateFilter("rowLimit", event.target.value)}
            className="h-9 rounded-md border border-border bg-surface px-2 text-xs text-text"
          >
            <option value="100">100</option>
            <option value="500">500</option>
            <option value="1000">1.000</option>
            <option value="all">Sin límite</option>
          </select>
        </label>
        <button
          type="button"
          onClick={() => updateFilters(defaultTelemetryHistoryFilters())}
          className="h-9 rounded-md px-2 text-caption font-semibold text-primary hover:bg-primary-soft"
        >
          Limpiar filtros
        </button>
        <p className="ml-auto text-caption text-text-muted" aria-live="polite">
          {visibleReadingCount} de {filteredReadingCount} lecturas
        </p>
      </div>
      <table className="w-full min-w-[42rem] border-collapse text-left text-xs">
        <thead className="sticky top-0 z-10 bg-surface-subtle text-micro font-medium uppercase text-text-muted">
          <tr>
            <th className="px-3 py-3 sm:px-4">Fecha</th>
            <th className="px-3 py-3 sm:px-4">Módulo</th>
            <th className="px-3 py-3 sm:px-4">Variable</th>
            <th className="px-3 py-3 sm:px-4">Valor</th>
            <th className="px-3 py-3 sm:px-4">Estado</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {visiblePoints.map((point, index) => (
            <tr
              key={`${point.readingId}-${point.sensorId}-${point.metric}-${index}`}
              className={
                onPointHover
                  ? `cursor-pointer ${pointKey(point) === activePointKey ? "bg-primary-soft" : ""}`
                  : undefined
              }
              onMouseEnter={onPointHover ? () => onPointHover(point) : undefined}
              onFocus={onPointHover ? () => onPointHover(point) : undefined}
              tabIndex={onPointHover ? 0 : undefined}
            >
              <td className="px-3 py-3 text-text-muted sm:px-4">{formatDate(point.receivedAt)}</td>
              <td className="px-3 py-3 text-text sm:px-4">Módulo {point.moduleId}</td>
              <td className="px-3 py-3 text-text sm:px-4">{point.metric}</td>
              <td className="px-3 py-3 font-mono text-text sm:px-4">
                {formatValue(point.value, point.unit)}
              </td>
              <td className="px-3 py-3 text-text-muted sm:px-4">{point.isValid ? "Válida" : "Inválida"}</td>
            </tr>
          ))}
          {!visiblePoints.length && (
            <tr>
              <td colSpan={5} className="px-3 py-6 text-center text-text-muted">
                No hay lecturas que coincidan con los filtros.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
