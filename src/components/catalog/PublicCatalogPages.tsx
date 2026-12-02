import Link from "next/link";
import { Breadcrumbs } from "@/components/layout/Breadcrumbs";
import { RefreshDataButton } from "@/components/modules/RefreshDataButton";
import { RecentTelemetryTable, TelemetryDashboard } from "@/components/telemetry/TelemetryViews";
import {
  getPublicCatalogData,
  listPersonalVisualizationSources,
} from "@/lib/server/auth-store";
import { getSessionUser } from "@/lib/server/authorization";
import { preferencesForModule } from "@/lib/telemetry-visualizations";
import {
  listTelemetryPoints,
  SENSOR_MODELS,
  type SensorModel,
} from "@/lib/server/telemetry-store";

type CatalogSearchParams = {
  sensor?: string;
  grupo?: string;
  modulo?: string;
};

type PublicCatalogData = Awaited<ReturnType<typeof getPublicCatalogData>>;

const sensorLabels: Record<string, string> = {
  temperatura: "Temperatura",
  humedad: "Humedad",
  luz: "Luz",
  gas: "Gas",
  dht22: "DHT22 · temperatura y humedad",
  ldr: "LDR · luz",
  mq135: "MQ-135 · calidad del aire",
  max9814: "MAX9814 · audio",
};

function labelForSensor(type: string) {
  return sensorLabels[type.toLowerCase()] ?? type.charAt(0).toUpperCase() + type.slice(1);
}

function sensorModelForFilter(sensor: string): SensorModel | undefined {
  return SENSOR_MODELS.find((model) => model.toLowerCase() === sensor.toLowerCase());
}

function formatReadingDate(value: string) {
  return new Intl.DateTimeFormat("es-CO", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: "America/Bogota",
  }).format(new Date(value));
}

function moduleLabel(data: PublicCatalogData, moduleId: number) {
  return data.moduleLabels.find((label) => label.id_modulo === moduleId);
}

function moduleSensors(data: PublicCatalogData, moduleId: number) {
  return data.sensors.filter((sensor) => sensor.id_modulo === moduleId);
}

function readingsPathForModuleAction(moduleAction: string) {
  return moduleAction.endsWith("/explorar-modulos")
    ? moduleAction.replace(/\/explorar-modulos$/, "/lecturas")
    : "/lecturas";
}

function explorePathForAction(action: string) {
  if (action === "/modulos" || action === "/lecturas") return "/";
  return action.replace(/\/(?:explorar-modulos|lecturas)$/, "") || "/";
}

function DemoNotice() {
  return (
    <p className="rounded-md bg-primary-soft px-3.5 py-3 text-xs leading-[1.5] text-text">
      Las mediciones corresponden a datos enviados por los dispositivos durante los últimos 30 días.
      Un sensor sin lecturas no implica que esté desconectado.
    </p>
  );
}

function CatalogFilters({
  data,
  action,
  kind,
  sensor = "",
  group = "",
  module = "",
}: {
  data: PublicCatalogData;
  action: string;
  kind: "modules" | "readings";
  sensor?: string;
  group?: string;
  module?: string;
}) {
  const sensorTypes = [...new Set(data.sensors.map((item) => item.tipo.toLowerCase()))].sort();

  return (
    <form
      action={action}
      method="get"
      className="grid gap-3 rounded-brand border border-border bg-surface p-4 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_auto]"
    >
      <label className="flex flex-col gap-1.5 text-caption text-text-muted">
        Variable
        <select
          name="sensor"
          defaultValue={sensor}
          className="h-10 rounded-md border border-border bg-surface px-3 text-xs text-text"
        >
          <option value="">Todas las variables</option>
          {sensorTypes.map((type) => (
            <option key={type} value={type}>
              {labelForSensor(type)}
            </option>
          ))}
          {sensor && !sensorTypes.includes(sensor.toLowerCase()) && (
            <option value={sensor}>{labelForSensor(sensor)}</option>
          )}
        </select>
      </label>

      {kind === "modules" && (
        <label className="flex flex-col gap-1.5 text-caption text-text-muted">
          Grupo
          <select
            name="grupo"
            defaultValue={group}
            className="h-10 rounded-md border border-border bg-surface px-3 text-xs text-text"
          >
            <option value="">Todos los grupos</option>
            {data.groups.map((item) => (
              <option key={item.id_grupo} value={item.id_grupo}>
                {item.nombre}
              </option>
            ))}
          </select>
        </label>
      )}

      {kind === "readings" && (
        <label className="flex flex-col gap-1.5 text-caption text-text-muted">
          Módulo
          <select
            name="modulo"
            defaultValue={module}
            className="h-10 rounded-md border border-border bg-surface px-3 text-xs text-text"
          >
            <option value="">Todos los módulos</option>
            {data.modules.map((item) => (
              <option key={item.id_modulo} value={item.id_modulo}>
                {moduleLabel(data, item.id_modulo)?.label ?? `Módulo ${item.id_modulo}`}
              </option>
            ))}
          </select>
        </label>
      )}

      <div className="flex items-end gap-3">
        <button
          type="submit"
          className="h-10 rounded-md bg-primary px-4 text-xs font-semibold text-white hover-bright"
        >
          Aplicar filtros
        </button>
        <Link href={action} className="pb-2.5 text-xs text-primary hover:underline">
          Limpiar
        </Link>
      </div>
    </form>
  );
}

function EmptyResults({
  title = "No hay resultados",
  message,
}: {
  title?: string;
  message: string;
}) {
  return (
    <div className="rounded-brand border border-dashed border-border bg-surface p-8 text-center">
      <p className="text-sm font-semibold text-text">{title}</p>
      <p className="mt-1.5 text-xs text-text-muted">{message}</p>
    </div>
  );
}

export async function PublicModulesPage({
  action = "/modulos",
  searchParams = {},
}: {
  action?: string;
  searchParams?: CatalogSearchParams;
}) {
  const data = await getPublicCatalogData();
  const selectedSensor = searchParams.sensor?.trim().toLowerCase() ?? "";
  const selectedGroup = searchParams.grupo ?? "";
  const filteredModules = data.modules.filter((module) => {
    const matchesSensor =
      !selectedSensor ||
      moduleSensors(data, module.id_modulo).some(
        (sensor) => sensor.tipo.toLowerCase() === selectedSensor,
      );
    const matchesGroup = !selectedGroup || String(module.id_grupo ?? "") === selectedGroup;
    return matchesSensor && matchesGroup;
  });

  return (
    <section className="flex w-full flex-col gap-6">
      <header className="flex flex-col gap-2.5">
        <Breadcrumbs
          items={[
            { label: "Explorar", href: explorePathForAction(action) },
            { label: "Módulos públicos" },
          ]}
        />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-[1.8125rem] leading-normal tracking-[-0.05rem] text-text">
            Módulos públicos
          </h1>
          <div className="flex flex-wrap items-center gap-3">
            <p className="text-xs text-primary">
              {filteredModules.length}{" "}
              {filteredModules.length === 1 ? "módulo disponible" : "módulos disponibles"}
            </p>
            <RefreshDataButton />
          </div>
        </div>
        <p className="text-[0.8125rem] leading-[1.45] text-text-muted">
          Consulta sensores y lecturas de acceso público sin necesidad de iniciar sesión.
        </p>
      </header>

      <CatalogFilters
        data={data}
        action={action}
        kind="modules"
        sensor={selectedSensor}
        group={selectedGroup}
      />

      {data.modules.length === 0 ? (
        <EmptyResults
          title="Aún no hay módulos públicos"
          message="Las vistas de módulos aparecerán aquí cuando haya estaciones con acceso público."
        />
      ) : filteredModules.length ? (
        <div className="overflow-x-auto rounded-brand border border-border bg-surface">
          <table className="w-full min-w-[42rem] border-collapse text-left">
            <thead className="bg-surface-subtle text-micro font-medium uppercase text-text-muted">
              <tr>
                <th className="px-3 py-3 sm:px-4">Módulo</th>
                <th className="px-3 py-3 sm:px-4">Locaciones</th>
                <th className="px-3 py-3 sm:px-4">Sensores</th>
                <th className="px-3 py-3 sm:px-4">Telemetría</th>
                <th className="px-3 py-3 sm:px-4">Consulta</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filteredModules.map((module) => {
                const label = moduleLabel(data, module.id_modulo);
                const sensors = moduleSensors(data, module.id_modulo);
                const latestReading = data.telemetrySummary.latestByModule.find(
                  (reading) => reading.moduleId === module.id_modulo,
                );
                return (
                  <tr key={module.id_modulo} className="text-xs text-text">
                    <td className="px-3 py-3.5 sm:px-4">
                      <Link
                        href={`${action}/${module.id_modulo}`}
                        className="font-semibold text-text hover:text-primary hover:underline"
                      >
                        {label?.label ?? `Módulo ${module.id_modulo}`}
                      </Link>
                      <p className="mt-1 text-caption text-text-muted">ESP32-{module.id_modulo.toString().padStart(2, "0")}</p>
                    </td>
                    <td className="px-3 py-3.5 text-text-muted sm:px-4">{label?.location ?? "No especificada"}</td>
                    <td className="px-3 py-3.5 text-text-muted sm:px-4">
                      {sensors.map((sensor) => labelForSensor(sensor.tipo)).join(" · ") || "Sin sensores"}
                    </td>
                    <td className="px-3 py-3.5 text-text-muted sm:px-4">
                      {latestReading
                        ? `${latestReading.readingCount} · ${formatReadingDate(latestReading.receivedAt)}`
                        : "Sin lecturas"}
                    </td>
                    <td className="px-3 py-3.5 sm:px-4">
                      <Link
                        href={`${readingsPathForModuleAction(action)}?modulo=${module.id_modulo}${selectedSensor ? `&sensor=${encodeURIComponent(selectedSensor)}` : ""}`}
                        className="whitespace-nowrap text-primary hover:underline"
                      >
                        Ver lecturas →
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <EmptyResults
          message={
            selectedSensor
              ? `No hay módulos públicos con sensor de ${labelForSensor(selectedSensor).toLowerCase()}.`
              : "Prueba con otros filtros para consultar los módulos públicos."
          }
        />
      )}

      <DemoNotice />
    </section>
  );
}

export async function PublicReadingsPage({
  action = "/lecturas",
  searchParams = {},
}: {
  action?: string;
  searchParams?: CatalogSearchParams;
}) {
  const data = await getPublicCatalogData();
  const selectedSensor = searchParams.sensor?.trim().toLowerCase() ?? "";
  const selectedModule = searchParams.modulo ?? "";
  const parsedModuleId = /^\d+$/.test(selectedModule) ? Number(selectedModule) : undefined;
  const moduleId = parsedModuleId !== undefined && Number.isSafeInteger(parsedModuleId)
    ? parsedModuleId
    : undefined;
  const telemetrySensor = sensorModelForFilter(selectedSensor);
  const moduleFilterInvalid =
    Boolean(selectedModule) &&
    (moduleId === undefined || !data.modules.some((item) => item.id_modulo === moduleId));
  const sensorFilterInvalid = Boolean(selectedSensor) && telemetrySensor === undefined;
  const rangeAnchor = new Date().toISOString();
  const points = moduleFilterInvalid || sensorFilterInvalid
    ? []
    : await listTelemetryPoints({
        moduleId,
        sensorType: telemetrySensor,
        readingLimit: null,
        publicOnly: true,
      });
  const user = moduleId !== undefined ? await getSessionUser() : null;
  const visualizations =
    user && moduleId !== undefined
      ? await listPersonalVisualizationSources(user.id_usuario)
      : [];
  const sensorPreferences =
    moduleId === undefined ? {} : preferencesForModule(visualizations, moduleId);
  return (
    <section className="flex w-full flex-col gap-6">
      <header className="flex flex-col gap-2.5">
        <Breadcrumbs
          items={[
            { label: "Explorar", href: explorePathForAction(action) },
            { label: "Lecturas públicas" },
          ]}
        />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-[1.8125rem] leading-normal tracking-[-0.05rem] text-text">
            Lecturas públicas
          </h1>
          <div className="flex flex-wrap items-center gap-3">
            <p className="text-xs text-primary">{points.length} mediciones</p>
            <RefreshDataButton />
          </div>
        </div>
        <p className="text-[0.8125rem] leading-[1.45] text-text-muted">
          Historial de telemetría pública. Selecciona un módulo para consultar sus gráficos por sensor y sus rangos configurados.
        </p>
      </header>

      <CatalogFilters
        data={data}
        action={action}
        kind="readings"
        sensor={selectedSensor}
        module={selectedModule}
      />

      {moduleId !== undefined ? (
        <TelemetryDashboard
          points={points}
          historyPoints={points}
          emptyMessage={
            selectedSensor
              ? `No hay lecturas públicas de ${labelForSensor(selectedSensor).toLowerCase()} para este módulo en los últimos 30 días.`
              : "Este módulo todavía no tiene telemetría pública en los últimos 30 días."
          }
          sensorPreferences={sensorPreferences}
          rangeAnchor={rangeAnchor}
        />
      ) : points.length ? (
        <RecentTelemetryTable points={points} scrollable />
      ) : (
        <EmptyResults
          message={
            selectedSensor
              ? `No hay lecturas públicas de ${labelForSensor(selectedSensor).toLowerCase()} en los últimos 30 días.`
              : "Todavía no hay telemetría para los módulos públicos en los últimos 30 días."
          }
        />
      )}

      <DemoNotice />
    </section>
  );
}

export async function PublicModuleDetailPage({
  moduleId,
  moduleAction = "/modulos",
}: {
  moduleId: string;
  moduleAction?: string;
}) {
  const data = await getPublicCatalogData();
  const readingsAction = readingsPathForModuleAction(moduleAction);
  const module = data.modules.find((item) => String(item.id_modulo) === moduleId);
  if (!module) {
    return (
      <section className="flex flex-col gap-4">
        <Breadcrumbs
          items={[
            { label: "Explorar", href: explorePathForAction(moduleAction) },
            { label: "Módulos públicos", href: moduleAction },
            { label: "Módulo no disponible" },
          ]}
        />
        <h1 className="text-[1.8125rem] text-text">Módulo no disponible</h1>
        <p className="text-xs text-text-muted">
          No se encontró un módulo público con ese identificador.
        </p>
        <Link href={moduleAction} className="text-xs text-primary hover:underline">
          ← Volver a módulos públicos
        </Link>
      </section>
    );
  }

  const label = moduleLabel(data, module.id_modulo);
  const user = await getSessionUser();
  const rangeAnchor = new Date().toISOString();
  const [points, visualizations] = await Promise.all([
    listTelemetryPoints({
      moduleId: module.id_modulo,
      readingLimit: null,
      publicOnly: true,
    }),
    user ? listPersonalVisualizationSources(user.id_usuario) : Promise.resolve([]),
  ]);
  const sensorPreferences = preferencesForModule(visualizations, module.id_modulo);

  return (
    <section className="flex w-full flex-col gap-6">
      <header className="flex flex-col gap-2.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Breadcrumbs
            items={[
              { label: "Explorar", href: explorePathForAction(moduleAction) },
              { label: "Módulos públicos", href: moduleAction },
              { label: label?.label ?? `Módulo ${module.id_modulo}` },
            ]}
          />
          <div className="flex flex-wrap items-center gap-3">
            <RefreshDataButton />
            <Link href={moduleAction} className="text-xs text-primary hover:underline">
              ← Módulos públicos
            </Link>
          </div>
        </div>
        <h1 className="text-[1.8125rem] leading-normal tracking-[-0.05rem] text-text">
          {label?.label ?? `Módulo ${module.id_modulo}`}
        </h1>
        <p className="text-[0.8125rem] text-text-muted">
          Módulo público · {label?.location ?? "Locación no especificada"}
        </p>
      </header>

      <section className="flex flex-col gap-3 rounded-brand border border-border bg-surface p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-text">Lecturas disponibles</h2>
          <Link
            href={`${readingsAction}?modulo=${module.id_modulo}`}
            className="text-xs text-primary hover:underline"
          >
            Ver todas las lecturas →
          </Link>
        </div>
        <TelemetryDashboard
          points={points}
          historyPoints={points}
          sensorPreferences={sensorPreferences}
          rangeAnchor={rangeAnchor}
        />
      </section>

      <DemoNotice />
    </section>
  );
}
