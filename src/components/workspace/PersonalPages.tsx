import Link from "next/link";
import { ArrowRight, LockKeyhole, Plus, UserRound } from "lucide-react";
import { notFound } from "next/navigation";
import { Breadcrumbs } from "@/components/layout/Breadcrumbs";
import { GroupDirectoryPage } from "@/components/groups/GroupPages";
import {
  getPublicCatalogData,
  getAuthorizedModuleForUser,
  getGroupJoinStatus,
  getUserGroupCreationStatus,
  listManageableModules,
  isModuleOwner,
  listActiveUserLabels,
  listPersonalModules,
  listPersonalVisualizationSources,
  listUserModuleAccess,
  listPersonalRequests,
  listGroupsForUser,
  AuthError,
  type GroupWorkspaceItem,
  type PersonalRequestView,
} from "@/lib/server/auth-store";
import { getSessionUser } from "@/lib/server/authorization";
import {
  GroupMembershipRequestForm,
  CreateGroupForm,
  CoordinatorRoleRequestForm,
  GroupRoleRequestForm,
  ModuleAccessRequestForm,
} from "./RequestForms";
import {
  CreateModuleForm,
  ManageModuleControls,
} from "@/components/modules/ModuleActions";
import { VisualizationCreateForm } from "@/components/modules/VisualizationCreateForm";
import { StationRegistrationForm } from "@/components/modules/StationRegistrationForm";
import { StationKeyRotationButton } from "@/components/modules/StationKeyRotationButton";
import { RefreshDataButton } from "@/components/modules/RefreshDataButton";
import { TelemetryDashboard } from "@/components/telemetry/TelemetryViews";
import type { TelemetryChartType } from "@/components/telemetry/TelemetryViews";
import { listTelemetryPoints, SENSOR_MODELS } from "@/lib/server/telemetry-store";

const base = "/espacio";

function PageHeader({
  title,
  description,
  backHref = base,
  backLabel = "Mi resumen",
  breadcrumbHref = base,
  breadcrumbLabel = "Mi espacio",
  action,
}: {
  title: string;
  description: string;
  backHref?: string;
  backLabel?: string;
  breadcrumbHref?: string;
  breadcrumbLabel?: string;
  action?: React.ReactNode;
}) {
  return (
    <header className="flex flex-col gap-2.5">
      <Breadcrumbs items={[{ label: breadcrumbLabel, href: breadcrumbHref }, { label: title }]} />
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-[1.8125rem] leading-normal tracking-[-0.05rem] text-text">
            {title}
          </h1>
          <p className="mt-1.5 max-w-3xl text-[0.8125rem] leading-[1.55] text-text-muted">
            {description}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {action}
          <Link href={backHref} className="text-xs font-semibold text-primary hover:underline">
            ← {backLabel}
          </Link>
        </div>
      </div>
    </header>
  );
}

function Panel({
  title,
  children,
  className = "",
}: {
  title: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={`rounded-brand border border-border bg-surface p-4 sm:p-5 ${className}`}>
      <h2 className="text-base font-semibold text-text">{title}</h2>
      <div className="mt-3">{children}</div>
    </section>
  );
}

function InfoNotice({
  children,
  tone = "info",
}: {
  children: React.ReactNode;
  tone?: "info" | "warning";
}) {
  return (
    <p
      className={`rounded-md px-3.5 py-3 text-xs leading-[1.55] ${
        tone === "warning"
          ? "bg-warning-soft text-text"
          : "bg-primary-soft text-text"
      }`}
    >
      {children}
    </p>
  );
}

function ActionLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className="inline-flex min-h-9 items-center justify-center gap-2 rounded-md border border-border bg-surface px-3.5 text-xs font-semibold text-primary hover:bg-primary-soft"
    >
      {children}
    </Link>
  );
}

function EmptyCapability({
  title,
  detail,
  href,
  linkLabel,
}: {
  title: string;
  detail: string;
  href?: string;
  linkLabel?: string;
}) {
  return (
    <div className="rounded-brand border border-dashed border-border bg-surface p-7 sm:p-9">
      <div className="mx-auto flex max-w-xl flex-col items-center text-center">
        <span className="flex size-11 items-center justify-center rounded-full bg-primary-soft text-primary">
          <LockKeyhole className="size-5" aria-hidden />
        </span>
        <h2 className="mt-3 text-base font-semibold text-text">{title}</h2>
        <p className="mt-1.5 text-xs leading-[1.6] text-text-muted">{detail}</p>
        {href && linkLabel && (
          <Link
            href={href}
            className="mt-4 inline-flex min-h-9 items-center gap-2 rounded-md bg-primary px-4 text-xs font-semibold text-white hover-bright"
          >
            {linkLabel}
            <ArrowRight className="size-3.5" aria-hidden />
          </Link>
        )}
      </div>
    </div>
  );
}

function groupVisibility(group: GroupWorkspaceItem) {
  return group.visibilidad === "publico" ? "Público" : "Privado";
}

function MemberGroupList({ groups }: { groups: GroupWorkspaceItem[] }) {
  if (!groups.length) {
    return (
      <div className="rounded-md border border-dashed border-border bg-surface-subtle p-5 text-xs text-text-muted">
        Aún no tienes membresías activas o pendientes.
      </div>
    );
  }

  return (
    <div className="divide-y divide-border">
      {groups.map((group) => (
        <article
          key={group.id_grupo}
          className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
        >
          <div className="min-w-0">
            <h3 className="text-sm font-semibold text-text">
              <Link
                href={`${base}/grupos/${group.id_grupo}`}
                className="hover:text-primary hover:underline"
              >
                {group.nombre}
              </Link>
            </h3>
            <p className="mt-1 text-caption text-text-muted">
              {groupVisibility(group)} ·{" "}
              {group.my_status === "pendiente"
                ? "Membresía pendiente"
                : group.my_role === "coordinador"
                  ? "Coordinas este grupo"
                  : "Miembro"}
            </p>
          </div>
          <Link
            href={`${base}/grupos/${group.id_grupo}`}
            className="text-xs font-semibold text-primary hover:underline"
          >
            Abrir grupo →
          </Link>
        </article>
      ))}
    </div>
  );
}

export async function WorkspaceHomePage() {
  const user = await getSessionUser();
  if (!user) return null;
  const [groups, catalog] = await Promise.all([
    listGroupsForUser(user, "member"),
    getPublicCatalogData(),
  ]);
  const pendingMemberships = groups.filter((group) => group.my_status === "pendiente").length;

  return (
    <section className="flex w-full flex-col gap-5">
      <PageHeader
        title={`Bienvenido a tu espacio${user.nombre.trim().split(/\s+/)[0] ? `, ${user.nombre.trim().split(/\s+/)[0]}` : ""}`}
        description="Consulta tus vínculos y explora los datos públicos disponibles. La información personal solo se muestra cuando existe una fuente autorizada."
      />

      <Panel title="Tu espacio está listo">
        <p className="text-xs leading-[1.55] text-text-muted">
          Explora módulos de acceso público o revisa tus grupos. Los módulos propios y las
          visualizaciones no están conectados a registros personales en la base de datos actual.
        </p>
        <div className="mt-4 flex flex-wrap gap-2.5">
          <ActionLink href={`${base}/explorar-modulos`}>Explorar módulos públicos</ActionLink>
          <ActionLink href={`${base}/explorar-grupos`}>Explorar grupos</ActionLink>
        </div>
      </Panel>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Panel title={<Link className="hover:text-primary hover:underline" href={`${base}/grupos`}>Grupos vinculados</Link>}>
          <p className="font-mono text-2xl text-text">{groups.length}</p>
          <p className="mt-1 text-caption text-text-muted">Membresías activas o pendientes.</p>
        </Panel>
        <Panel title={<Link className="hover:text-primary hover:underline" href={`${base}/grupos`}>Membresías pendientes</Link>}>
          <p className="font-mono text-2xl text-text">{pendingMemberships}</p>
          <p className="mt-1 text-caption text-text-muted">Estado informado por el servicio de grupos.</p>
        </Panel>
        <Panel title={<Link className="hover:text-primary hover:underline" href={`${base}/explorar-modulos`}>Módulos públicos</Link>}>
          <p className="font-mono text-2xl text-text">{catalog.modules.length}</p>
          <p className="mt-1 text-caption text-text-muted">Disponibles para consulta pública.</p>
        </Panel>
        <Panel title={<Link className="hover:text-primary hover:underline" href={`${base}/cuenta`}>Datos personales</Link>}>
          <p className="text-sm font-semibold text-text">No conectados</p>
          <p className="mt-1 text-caption text-text-muted">Sin inventario propio ni paneles personales.</p>
        </Panel>
      </div>

      <Panel title={<Link className="hover:text-primary hover:underline" href={`${base}/grupos`}>Mis grupos</Link>}>
        <MemberGroupList groups={groups} />
        <div className="mt-4 border-t border-border pt-3">
          <Link href={`${base}/grupos`} className="text-xs font-semibold text-primary hover:underline">
            Ver mis grupos →
          </Link>
        </div>
      </Panel>
    </section>
  );
}

export async function MyModulesPage() {
  const user = await getSessionUser();
  if (!user) return null;
  const [manageableModules, groups] = await Promise.all([
    listManageableModules(user),
    listGroupsForUser(user, "coordinator"),
  ]);
  const modules = manageableModules.filter((module) => isModuleOwner(module, user.id_usuario));
  const moduleGroups = groups.map(({ id_grupo, nombre }) => ({ id_grupo, nombre }));
  return (
    <section className="flex w-full flex-col gap-5">
      <PageHeader
        title="Mis módulos"
        description="Administra los módulos asociados a tu cuenta y sus sensores."
        action={<RefreshDataButton />}
      />
      <Panel title="Crear módulo">
        <CreateModuleForm groups={moduleGroups} />
      </Panel>
      <Panel title={`Inventario · ${modules.length} módulos`}>
        {modules.length ? (
          <div className="divide-y divide-border">
            {modules.map((module) => (
              <article key={module.id_modulo} className="py-4 first:pt-0 last:pb-0">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="text-sm font-semibold text-text">
                      {module.station_name || module.nombre}
                    </h2>
                    <p className="mt-1 text-caption text-text-muted">
                      {module.descripcion || "Sin descripción"} · {module.visibilidad}
                    </p>
                    {module.device_uid && (
                      <p className="mt-1 font-mono text-caption text-text-muted">
                        MAC {module.device_uid}
                        {module.location_detail ? ` · ${module.location_detail}` : ""}
                      </p>
                    )}
                    {module.id_estacion && (
                      <div className="mt-2">
                        <StationKeyRotationButton stationId={module.id_estacion} />
                      </div>
                    )}
                  </div>
                  <ActionLink href={`${base}/modulos/privados/${module.id_modulo}`}>Abrir módulo</ActionLink>
                </div>
                <div className="mt-3 grid gap-3 rounded-md bg-surface-subtle p-3">
                  <p className="text-caption font-semibold text-text">
                    Sensores · {module.sensores.length}
                  </p>
                  {module.sensores.map((sensor) => (
                    <p key={sensor.id_sensor} className="text-caption text-text-muted">
                      {sensor.alias || sensor.tipo} · {sensor.tipo}
                    </p>
                  ))}
                  <ManageModuleControls
                    module={module}
                    groups={
                      module.id_grupo !== null &&
                      !moduleGroups.some((group) => group.id_grupo === module.id_grupo)
                        ? [
                            ...moduleGroups,
                            {
                              id_grupo: module.id_grupo,
                              nombre: module.group_name || `Grupo ${module.id_grupo}`,
                            },
                          ]
                        : moduleGroups
                    }
                    canChangeGroup
                  />
                </div>
              </article>
            ))}
          </div>
        ) : (
          <p className="text-xs text-text-muted">Todavía no tienes módulos registrados.</p>
        )}
      </Panel>
      <div className="flex flex-wrap gap-2.5">
        <ActionLink href={`${base}/modulos/nuevo`}>Registrar estación ESP32</ActionLink>
        <ActionLink href={`${base}/modulos/accesos`}>Revisar accesos de mis módulos</ActionLink>
        <ActionLink href={`${base}/explorar-modulos`}>Explorar módulos públicos</ActionLink>
      </div>
    </section>
  );
}

export async function AddOwnModulePage() {
  return (
    <section className="flex w-full flex-col gap-5">
      <PageHeader
        title="Registrar estación ESP32"
        description="Registra desde BioRed el identificador de tu dispositivo, la ubicación y sus sensores."
        backHref={`${base}/modulos`}
        backLabel="Mis módulos"
      />
      <Panel title="Datos de la estación">
        <StationRegistrationForm />
        <p className="mt-4 border-t border-border pt-3 text-caption leading-[1.55] text-text-muted">
          Este formulario registra la estación en BioRed; no configura la red Wi-Fi ni instala firmware en el ESP32.
        </p>
      </Panel>
    </section>
  );
}

function visualizationRange(configuration: unknown) {
  const range =
    configuration && typeof configuration === "object" && "rango" in configuration
      ? configuration.rango
      : null;
  if (range === "24h") return { days: 1 as const, label: "24 horas" };
  if (range === "7d") return { days: 7 as const, label: "7 días" };
  return { days: 30 as const, label: "30 días" };
}

function visualizationChartType(value: string): TelemetryChartType {
  if (value === "barra" || value === "área") return value;
  return "línea";
}

export async function MyVisualizationsPage({
  role = "identificado",
}: {
  role?: "identificado" | "coordinador" | "administrador";
} = {}) {
  const user = await getSessionUser();
  if (!user) return null;
  const [visualizations, modules] = await Promise.all([
    listPersonalVisualizationSources(user.id_usuario),
    listPersonalModules(user.id_usuario),
  ]);
  const visualizationsWithData = await Promise.all(
    visualizations.map(async (visualization) => {
      const range = visualizationRange(visualization.configuracion);
      try {
        await getAuthorizedModuleForUser(visualization.id_modulo, user);
      } catch (error) {
        if (error instanceof AuthError && error.status === 404) {
          return { visualization, range, points: null };
        }
        throw error;
      }
      const sensorType = SENSOR_MODELS.find((model) => model === visualization.sensor_type);
      const points = sensorType
        ? await listTelemetryPoints({
            moduleId: visualization.id_modulo,
            sensorType,
            days: range.days,
            readingLimit: null,
          })
        : [];
      return {
        visualization,
        range,
        points: points.filter((point) => point.sensorId === visualization.id_sensor),
      };
    }),
  );
  const areaBase =
    role === "identificado" ? base : role === "coordinador" ? "/coordinador" : "/admin";
  return (
    <section className="flex w-full flex-col gap-5">
      <PageHeader
        title="Mis visualizaciones"
        description="Consulta gráficos configurados con las lecturas recientes de tus sensores autorizados."
        action={<RefreshDataButton />}
        breadcrumbHref={areaBase}
        breadcrumbLabel={role === "identificado" ? "Mi espacio" : role === "coordinador" ? "Coordinación" : "Administración"}
        backHref={`${areaBase}/modulos`}
        backLabel="Mis módulos"
      />
      {modules.length === 0 ? (
        <InfoNotice tone="warning">
          Primero agrega un módulo y al menos un sensor antes de crear una visualización.
        </InfoNotice>
      ) : (
        <Panel title="Crear visualización">
          <VisualizationCreateForm modules={modules} />
        </Panel>
      )}
      <Panel title={`Mis paneles · ${visualizations.length}`}>
        {visualizations.length ? (
          <div className="flex flex-col gap-4">
            {visualizationsWithData.map(({ visualization, range, points }) => (
              <article
                key={visualization.id_visualizacion}
                className="flex flex-col gap-3 border-b border-border pb-4 last:border-0 last:pb-0"
              >
                <header>
                  <h2 className="text-sm font-semibold text-text">
                    {visualization.tipo} · {visualization.sensor_type}
                  </h2>
                  <p className="mt-1 text-caption text-text-muted">
                    Módulo {visualization.id_modulo} · Sensor {visualization.id_sensor} · Últimos {range.label}
                  </p>
                </header>
                {points === null ? (
                  <InfoNotice tone="warning">
                    El acceso a este módulo ya no está disponible; no se muestran sus lecturas.
                  </InfoNotice>
                ) : (
                  <TelemetryDashboard
                    points={points}
                    historyPoints={points}
                    chartType={visualizationChartType(visualization.tipo)}
                    emptyMessage={`No hay lecturas de este sensor en los últimos ${range.label}.`}
                  />
                )}
              </article>
            ))}
          </div>
        ) : (
          <p className="text-xs text-text-muted">Aún no tienes visualizaciones guardadas.</p>
        )}
      </Panel>
      <ActionLink href={`${areaBase}/lecturas`}>Consultar lecturas</ActionLink>
    </section>
  );
}

export async function VisualizationEditorPage() {
  const user = await getSessionUser();
  if (!user) return null;
  const modules = await listPersonalModules(user.id_usuario);
  return (
    <section className="flex w-full flex-col gap-5">
      <PageHeader
        title="Editor de visualizaciones"
        description="Configura paneles con fuentes y unidades autorizadas."
        backHref={`${base}/visualizaciones`}
        backLabel="Mis visualizaciones"
      />
      {modules.some((module) => module.sensores.length > 0) ? (
        <Panel title="Nueva visualización">
          <VisualizationCreateForm modules={modules} />
        </Panel>
      ) : (
        <InfoNotice tone="warning">
          Agrega primero un módulo y un sensor para poder crear una visualización.
        </InfoNotice>
      )}
    </section>
  );
}

export async function MyRequestsPage({
  role = "identificado",
}: {
  role?: "identificado" | "coordinador";
} = {}) {
  const user = await getSessionUser();
  if (!user) return null;
  const requests = await listPersonalRequests(user.id_usuario);
  const pendingCount = requests.filter((request) => request.estado === "pendiente").length;
  const areaBase = role === "coordinador" ? "/coordinador" : base;
  const creationHref =
    role === "coordinador" ? `${areaBase}/grupos/nuevo` : `${base}/solicitudes/habilitacion`;
  const requestLabels: Record<PersonalRequestView["tipo"], string> = {
    acceso_modulo: "Acceso a módulo",
    ingreso_grupo: "Ingreso a grupo",
    cambio_rol_grupo: "Cambio de rol en grupo",
    cambio_rol_global: "Cambio de rol global a coordinador",
  } as const;

  return (
    <section className="flex w-full flex-col gap-5">
      <PageHeader
        title="Mis solicitudes"
        description="Consulta en un solo lugar el estado, el recurso y la respuesta de todas tus solicitudes."
        backHref={areaBase}
        backLabel={role === "coordinador" ? "Coordinación" : "Mi resumen"}
        breadcrumbHref={areaBase}
        breadcrumbLabel={role === "coordinador" ? "Coordinación" : "Mi espacio"}
      />
      <Panel title={`Solicitudes · ${requests.length} · ${pendingCount} pendientes`}>
        {requests.length ? (
          <div className="divide-y divide-border">
            {requests.map((request) => (
              <article
                key={request.id_solicitud}
                className="grid gap-2 py-3 first:pt-0 last:pb-0 sm:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)_auto]"
              >
                <div>
                  <h3 className="text-sm font-semibold text-text">
                    {requestLabels[request.tipo]}
                  </h3>
                  <p className="mt-1 text-caption text-text-muted">
                    {request.destino}
                  </p>
                  {request.nivel_acceso_solicitado && (
                    <p className="mt-1 text-caption text-text-muted">
                      Nivel solicitado: {request.nivel_acceso_solicitado}
                    </p>
                  )}
                  {request.rol_solicitado && (
                    <p className="mt-1 text-caption text-text-muted">
                      Rol solicitado: {request.rol_solicitado}
                    </p>
                  )}
                  {request.justificacion_solicitante && (
                    <p className="mt-1 text-caption text-text-muted">
                      Motivo: {request.justificacion_solicitante}
                    </p>
                  )}
                  {request.respuesta_resolucion && (
                    <p className="mt-1 text-caption text-text-muted">
                      Respuesta: {request.respuesta_resolucion}
                    </p>
                  )}
                  {request.tipo === "acceso_modulo" &&
                    request.estado === "aprobada" &&
                    request.id_modulo !== null && (
                      <Link
                        href={`${areaBase}/modulos/privados/${request.id_modulo}`}
                        className="mt-2 inline-flex text-caption font-semibold text-primary hover:underline"
                      >
                        Abrir módulo aprobado →
                      </Link>
                    )}
                </div>
                <p className="text-caption text-text-muted">
                  Enviada: {request.fecha_creacion}
                  {request.fecha_resolucion && ` · Resuelta: ${request.fecha_resolucion}`}
                </p>
                <span className="h-fit w-fit rounded-full bg-primary-soft px-2.5 py-1 text-micro font-semibold text-primary">
                  {request.estado}
                </span>
              </article>
            ))}
          </div>
        ) : (
          <p className="text-xs text-text-muted">Aún no has enviado solicitudes.</p>
        )}
      </Panel>
      <InfoNotice>
        Aquí aparecen las solicitudes de ingreso, acceso a módulos y cambios de rol global o por
        grupo, junto con las respuestas de administración.
      </InfoNotice>
      <div className="flex flex-wrap gap-2.5">
        <ActionLink href={creationHref}>
          Ver habilitación para crear grupos
        </ActionLink>
        <ActionLink href={`${areaBase}/explorar-grupos`}>Explorar grupos</ActionLink>
        <ActionLink href={`${areaBase}/explorar-modulos`}>Explorar módulos públicos</ActionLink>
      </div>
    </section>
  );
}

export async function ModuleAccessPage({ moduleId }: { moduleId?: number } = {}) {
  const user = await getSessionUser();
  const accesses = user && moduleId === undefined
    ? await listUserModuleAccess(user.id_usuario)
    : [];
  return (
    <section className="flex w-full flex-col gap-5">
      <PageHeader
        title={moduleId ? "Solicitar acceso a módulo" : "Accesos de mis módulos"}
        description={
          moduleId
            ? "Solicita un nivel de acceso para revisión administrativa."
            : "Consulta y crea solicitudes para módulos restringidos."
        }
      />
      {moduleId ? (
        <ModuleAccessRequestForm moduleId={moduleId} />
      ) : (
        <>
          {accesses.length > 0 && (
            <Panel title="Módulos con acceso vigente">
              <div className="divide-y divide-border">
                {accesses.map((access) => (
                  <article
                    key={access.id_modulo}
                    className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                  >
                    <div>
                      <h2 className="text-sm font-semibold text-text">{access.label}</h2>
                      <p className="mt-1 text-caption text-text-muted">
                        Acceso de {access.nivel_acceso}
                        {access.fecha_expiracion && ` · Vence ${access.fecha_expiracion}`}
                      </p>
                    </div>
                    <ActionLink href={`${base}/modulos/privados/${access.id_modulo}`}>
                      Abrir módulo
                    </ActionLink>
                  </article>
                ))}
              </div>
            </Panel>
          )}
          <InfoNotice>
            Puedes solicitar acceso a un módulo restringido usando su identificador. Los módulos
            públicos o disponibles para toda persona con sesión no necesitan aprobación.
          </InfoNotice>
          <ModuleAccessRequestForm />
        </>
      )}
    </section>
  );
}

export async function AuthorizedModulePage({
  moduleId,
  role = "identificado",
}: {
  moduleId: number;
  role?: "identificado" | "coordinador" | "administrador";
}) {
  const user = await getSessionUser();
  let detail: Awaited<ReturnType<typeof getAuthorizedModuleForUser>>;
  try {
    detail = await getAuthorizedModuleForUser(moduleId, user);
  } catch (error) {
    if (error instanceof AuthError && error.status === 404) notFound();
    throw error;
  }
  const points = await listTelemetryPoints({ moduleId, readingLimit: null });
  const areaBase = role === "identificado" ? base : role === "coordinador" ? "/coordinador" : "/admin";
  return (
    <section className="flex w-full flex-col gap-5">
      <PageHeader
        title={detail.label}
        description={`Módulo ${detail.module.visibilidad}${detail.group ? ` · Grupo ${detail.group}` : ""}`}
        action={<RefreshDataButton />}
        breadcrumbHref={areaBase}
        breadcrumbLabel={
          role === "identificado" ? "Mi espacio" : role === "coordinador" ? "Coordinación" : "Administración"
        }
        backHref={role === "identificado" ? `${base}/modulos/accesos` : `${areaBase}/grupos`}
        backLabel={role === "identificado" ? "Mis accesos" : "Volver a grupos"}
      />
      {detail.access && (
        <InfoNotice>
          Acceso autorizado: {detail.access}. Puedes consultar las lecturas registradas en este módulo.
        </InfoNotice>
      )}
      {detail.sensors.length === 0 && (
        <EmptyCapability
          title="Sin sensores disponibles"
          detail="El módulo está autorizado, pero todavía no tiene sensores asociados en la base de datos."
        />
      )}
      <TelemetryDashboard points={points} historyPoints={points} />
      <InfoNotice>Se muestran hasta 100 lecturas de los últimos 30 días.</InfoNotice>
    </section>
  );
}

export async function CreateGroupPage() {
  return <GroupCreationFlow />;
}

async function GroupCreationFlow({
  role = "identificado",
}: {
  role?: "identificado" | "coordinador";
}) {
  const user = await getSessionUser();
  if (!user) return null;
  const { isCoordinator, latestRequest } = await getUserGroupCreationStatus(user.id_usuario);
  const areaBase = role === "coordinador" ? "/coordinador" : base;
  const requestsHref = `${areaBase}/solicitudes`;

  return (
    <section className="flex w-full flex-col gap-5">
      <PageHeader
        title={isCoordinator ? "Crear grupo de trabajo" : "Solicitud de rol coordinador"}
        description="Puedes solicitar el rol global de coordinador sin pertenecer a ningún grupo. Si se aprueba, podrás crear grupos y coordinar los que crees."
        backHref={`${areaBase}/grupos`}
        backLabel={role === "coordinador" ? "Grupos coordinados" : "Mis grupos"}
      />
      {isCoordinator ? (
        <CreateGroupForm destination="/coordinador/grupos" />
      ) : (
        <>
          {latestRequest?.estado === "aprobada" && (
            <InfoNotice tone="warning">
              Tu solicitud anterior fue aprobada, pero tu rol global de coordinador ya no está
              activo. Puedes volver a solicitarlo.
            </InfoNotice>
          )}
          {latestRequest?.estado === "pendiente" ? (
            <Panel title="Solicitud en revisión">
              <p className="text-xs leading-[1.55] text-text-muted">
                Tu solicitud fue enviada el {latestRequest.fecha_creacion} y está pendiente de
                revisión administrativa.
              </p>
            </Panel>
          ) : (
            <>
              {latestRequest?.estado === "rechazada" && (
                <Panel title="Solicitud anterior rechazada">
                  <p className="text-xs leading-[1.55] text-text-muted">
                    {latestRequest.respuesta_resolucion || "No se indicó una respuesta."} Puedes enviar una nueva solicitud.
                  </p>
                </Panel>
              )}
              <CoordinatorRoleRequestForm />
            </>
          )}
        </>
      )}
      <div>
        <ActionLink href={requestsHref}>Ver todas mis solicitudes</ActionLink>
      </div>
    </section>
  );
}

export async function MyGroupsPage() {
  const user = await getSessionUser();
  if (!user) return null;
  const [groups, requests] = await Promise.all([
    listGroupsForUser(user, "member"),
    listPersonalRequests(user.id_usuario),
  ]);
  const roleEligibleGroups = groups.filter(
    (group) => group.my_status === "activo" && group.my_role === "miembro",
  );
  const pendingRoleRequests = new Set(
    requests
      .filter(
        (request) =>
          request.tipo === "cambio_rol_grupo" &&
          request.estado === "pendiente" &&
          request.id_grupo !== null,
      )
      .map((request) => request.id_grupo),
  );
  return (
    <section className="flex w-full flex-col gap-5">
      <Panel title="Crear grupos">
        <p className="mb-4 text-xs leading-[1.55] text-text-muted">
          Solicita el rol global de coordinador. No necesitas pertenecer a un grupo; al aprobarse,
          podrás crear grupos y coordinar los que crees.
        </p>
        <ActionLink href={`${base}/solicitudes/habilitacion`}>
          Consultar o solicitar rol de coordinador
        </ActionLink>
      </Panel>
      {roleEligibleGroups.length > 0 && (
        <Panel title="Solicitar coordinación en un grupo existente">
          <p className="mb-4 text-xs leading-[1.55] text-text-muted">
            Este cambio solo afecta tu rol en un grupo existente y requiere una membresía activa.
            Para crear grupos propios, solicita el rol global de coordinador.
          </p>
          <div className="flex flex-col gap-4">
            {roleEligibleGroups.map((group) => (
              <div key={group.id_grupo}>
                {pendingRoleRequests.has(group.id_grupo) ? (
                  <p className="rounded-md bg-primary-soft px-4 py-3 text-xs text-text">
                    Tu solicitud para coordinar <strong>{group.nombre}</strong> está pendiente de
                    revisión. Puedes consultar su estado en{" "}
                    <Link href={`${base}/solicitudes`} className="font-semibold text-primary hover:underline">
                      Mis solicitudes
                    </Link>.
                  </p>
                ) : (
                  <GroupRoleRequestForm
                    groupId={group.id_grupo}
                    groupName={group.nombre}
                  />
                )}
              </div>
            ))}
          </div>
        </Panel>
      )}
      {roleEligibleGroups.length === 0 && (
        <InfoNotice>
          Aún no tienes grupos donde solicitar un cambio de coordinación local. Puedes solicitar
          habilitación para crear grupos sin pertenecer a uno.
        </InfoNotice>
      )}
      <GroupDirectoryPage role="identificado" scope="member" />
    </section>
  );
}

export async function GroupActivationPage({
  role = "identificado",
}: {
  role?: "identificado" | "coordinador";
} = {}) {
  return <GroupCreationFlow role={role} />;
}

export async function PrivateGroupJoinPage({ groupId }: { groupId: number }) {
  const user = await getSessionUser();
  if (!user) return null;
  const membershipStatus = await getGroupJoinStatus(groupId, user.id_usuario);
  return (
    <section className="flex w-full flex-col gap-5">
      <PageHeader
        title="Solicitud de ingreso a grupo privado"
        description="El acceso a grupos privados depende de una autorización explícita."
        backHref={`${base}/explorar-grupos`}
        backLabel="Explorar grupos"
      />
      <InfoNotice tone="warning">
        El servidor valida el grupo y registra la solicitud sin revelar información privada antes
        de que se conceda el acceso.
      </InfoNotice>
      <GroupMembershipRequestForm groupId={groupId} membershipStatus={membershipStatus} />
      <ActionLink href={`${base}/solicitudes`}>Consultar mis solicitudes</ActionLink>
    </section>
  );
}

export async function ProfilePage({
  role,
}: {
  role: "identificado" | "coordinador" | "administrador";
}) {
  const user = await getSessionUser();
  if (!user) return null;
  const [groups, labels] = await Promise.all([
    listGroupsForUser(user, "member"),
    listActiveUserLabels(user.id_usuario),
  ]);
  const roleLabel =
    role === "administrador"
      ? "Administrador"
      : role === "coordinador"
        ? "Coordinador"
        : "Usuario identificado";
  const roleBase =
    role === "administrador"
      ? "/admin"
      : role === "coordinador"
        ? "/coordinador"
        : base;
  const roleHomeLabel =
    role === "administrador"
      ? "Administración"
      : role === "coordinador"
        ? "Coordinación"
        : "Mi espacio";

  return (
    <section className="flex w-full flex-col gap-5">
      <PageHeader
        title="Mi perfil"
        description="Consulta los datos de tu cuenta y tu contexto de pertenencia. Las etiquetas descriptivas no conceden permisos."
        backHref={roleBase}
        backLabel="Volver al resumen"
        breadcrumbHref={roleBase}
        breadcrumbLabel={roleHomeLabel}
      />
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.3fr)_minmax(18rem,0.7fr)]">
        <div className="flex flex-col gap-4">
          <Panel title="Datos personales">
            <div className="flex items-center gap-3">
              <span className="flex size-12 items-center justify-center rounded-full bg-primary-soft text-sm font-semibold text-primary">
                <UserRound className="size-5" aria-hidden />
              </span>
              <div>
                <p className="text-sm font-semibold text-text">{user.nombre}</p>
                <p className="mt-1 text-caption text-text-muted">{roleLabel} · Cuenta personal</p>
              </div>
            </div>
            <dl className="mt-4 grid gap-3 sm:grid-cols-2">
              <div className="rounded-md bg-surface-subtle p-3">
                <dt className="text-caption text-text-muted">Nombre</dt>
                <dd className="mt-1 text-xs text-text">{user.nombre}</dd>
              </div>
              <div className="rounded-md bg-surface-subtle p-3">
                <dt className="text-caption text-text-muted">Correo de cuenta</dt>
                <dd className="mt-1 break-all text-xs text-text">{user.correo}</dd>
              </div>
            </dl>
            <p className="mt-3 text-caption text-text-muted">
              La edición de perfil no está conectada a un servicio de actualización.
            </p>
          </Panel>
          <Panel title="Mis etiquetas">
            {labels.length ? (
              <div className="flex flex-wrap gap-2">
                {labels.map((label) => (
                  <span
                    key={label.id_etiqueta}
                    className="rounded-full bg-primary-soft px-2.5 py-1 text-caption font-medium text-primary"
                  >
                    {label.nombre}
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-xs text-text-muted">Aún no tienes etiquetas de perfil asignadas.</p>
            )}
            <p className="mt-3 text-caption text-text-muted">
              Las etiquetas son descriptivas y no modifican tus permisos.
            </p>
          </Panel>
          <Panel title="Grupos y roles por contexto">
            {groups.length ? (
              <div className="divide-y divide-border">
                {groups.map((group) => (
                  <div
                    key={group.id_grupo}
                    className="grid gap-1 py-3 first:pt-0 sm:grid-cols-[1.4fr_0.8fr_1fr]"
                  >
                    <p className="text-xs text-text">{group.nombre}</p>
                    <p className="text-xs text-text-muted">
                      {group.my_role === "coordinador" ? "Coordinador" : "Miembro"}
                    </p>
                    <p className="text-xs text-text-muted">
                      {group.my_status === "pendiente" ? "Membresía pendiente" : "Consulta según acceso"}
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-text-muted">No tienes membresías de grupo registradas.</p>
            )}
            <p className="mt-3 text-caption text-text-muted">
              El rol de coordinación solo aplica al grupo correspondiente.
            </p>
          </Panel>
        </div>
        <div className="flex flex-col gap-4">
          <Panel title="Seguridad y sesión">
            <dl className="space-y-3 text-xs">
              <div className="flex justify-between gap-3">
                <dt className="text-text-muted">Estado de cuenta</dt>
                <dd className="font-semibold text-text">{user.estado_cuenta}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-text-muted">Sesión</dt>
                <dd className="font-semibold text-text">Iniciada</dd>
              </div>
            </dl>
            <p className="mt-4 text-caption text-text-muted">
              El cambio de contraseña no está disponible en esta versión.
            </p>
            <form action="/api/auth/logout" method="post" className="mt-4">
              <button
                type="submit"
                className="inline-flex min-h-9 items-center rounded-md border border-border px-3.5 text-xs font-semibold text-primary hover:bg-primary-soft"
              >
                Cerrar sesión
              </button>
            </form>
          </Panel>
          {role === "identificado" && (
            <Panel title="Habilitación para crear grupos">
              <p className="text-xs leading-[1.55] text-text-muted">
                El estado del trámite no está disponible en la base de datos actual.
              </p>
              <Link
                href={`${roleBase}/solicitudes/habilitacion`}
                className="mt-3 inline-block text-xs font-semibold text-primary hover:underline"
              >
                Consultar disponibilidad →
              </Link>
            </Panel>
          )}
        </div>
      </div>
      <InfoNotice>
        Los permisos explícitos de acceso se mantienen separados de la membresía. Un grupo o rol no
        implica autorización automática para consultar módulos.
      </InfoNotice>
    </section>
  );
}
