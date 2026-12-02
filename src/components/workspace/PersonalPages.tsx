import Link from "next/link";
import { ArrowRight, LockKeyhole, Plus, UserRound } from "lucide-react";
import { notFound } from "next/navigation";
import { Breadcrumbs } from "@/components/layout/Breadcrumbs";
import { GroupDirectoryPage } from "@/components/groups/GroupPages";
import {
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
import { ProfileForm } from "@/components/workspace/ProfileForm";
import {
  chartTypeForVisualization,
  preferencesForModule,
  rangeHoursForVisualization,
  visualizationRangeLabel,
} from "@/lib/telemetry-visualizations";
import { listTelemetryPoints, SENSOR_MODELS } from "@/lib/server/telemetry-store";

const base = "/espacio";

function visibilityLabel(visibility: "publico" | "identificados" | "grupo" | "privado") {
  if (visibility === "publico") return "Público";
  if (visibility === "identificados") return "Solo identificados";
  if (visibility === "grupo") return "Grupo";
  return "Privado";
}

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

export async function WorkspaceHomePage() {
  const user = await getSessionUser();
  if (!user) return null;
  const [groups, manageableModules, requests] = await Promise.all([
    listGroupsForUser(user, "member"),
    listManageableModules(user),
    listPersonalRequests(user.id_usuario),
  ]);
  const modules = manageableModules.filter((module) =>
    isModuleOwner(module, user.id_usuario),
  );
  const activeGroups = groups.filter((group) => group.my_status === "activo");
  const pendingRequests = requests.filter((request) => request.estado === "pendiente").length;

  return (
    <section className="flex w-full flex-col gap-5">
      <PageHeader
        title="Mi resumen"
        description="Consulta el estado de tus módulos, grupos y solicitudes."
      />

      <div className="grid gap-3 sm:grid-cols-3">
        <Panel title="Módulos propios">
          <p className="font-mono text-2xl text-text">{modules.length}</p>
          <p className="mt-1 text-caption text-text-muted">Módulos que administras.</p>
        </Panel>
        <Panel title="Grupos">
          <p className="font-mono text-2xl text-text">{activeGroups.length}</p>
          <p className="mt-1 text-caption text-text-muted">Membresías activas.</p>
        </Panel>
        <Panel title="Solicitudes pendientes">
          <p className="font-mono text-2xl text-text">{pendingRequests}</p>
          <p className="mt-1 text-caption text-text-muted">Trámites en revisión.</p>
        </Panel>
      </div>

      <Panel title="Mis módulos">
        {modules.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[44rem] text-left text-xs">
              <thead className="bg-surface-subtle text-micro font-semibold text-text-muted">
                <tr>
                  <th scope="col" className="px-3 py-3">MÓDULO</th>
                  <th scope="col" className="px-3 py-3">CONTEXTO</th>
                  <th scope="col" className="px-3 py-3">SENSORES</th>
                  <th scope="col" className="px-3 py-3">CONSULTA</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {modules.map((module) => (
                  <tr key={module.id_modulo}>
                    <td className="px-3 py-3 font-medium text-text">
                      {module.station_name || module.nombre}
                    </td>
                    <td className="px-3 py-3 text-text-muted">
                      {module.group_name || "Sin grupo"} · {visibilityLabel(module.visibilidad)}
                    </td>
                    <td className="px-3 py-3 text-text-muted">
                      {module.sensores.map((sensor) => sensor.alias || sensor.tipo).join(" · ") ||
                        "Sin sensores"}
                    </td>
                    <td className="px-3 py-3">
                      <Link
                        href={`${base}/modulos/privados/${module.id_modulo}`}
                        className="font-semibold text-primary hover:underline"
                      >
                        Abrir módulo →
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-xs text-text-muted">Todavía no tienes módulos registrados.</p>
        )}
      </Panel>

      <div className="flex flex-wrap gap-2.5">
        <ActionLink href={`${base}/modulos/nuevo`}>Registrar estación ESP32</ActionLink>
        <ActionLink href={`${base}/solicitudes`}>Mis solicitudes</ActionLink>
      </div>
    </section>
  );
}

export async function MyModulesPage() {
  const user = await getSessionUser();
  if (!user) return null;
  const [manageableModules, coordinatorGroups, memberGroups] = await Promise.all([
    listManageableModules(user),
    listGroupsForUser(user, "coordinator"),
    listGroupsForUser(user, "member"),
  ]);
  const modules = manageableModules.filter((module) => isModuleOwner(module, user.id_usuario));
  const moduleGroups = memberGroups
    .filter((group) => group.my_status === "activo")
    .map(({ id_grupo, nombre }) => ({ id_grupo, nombre }));
  const moduleCreationGroups = coordinatorGroups.map(({ id_grupo, nombre }) => ({
    id_grupo,
    nombre,
  }));
  return (
    <section className="flex w-full flex-col gap-5">
      <PageHeader
        title="Mis módulos"
        description="Administra tus módulos, estaciones y sensores; asícialos a grupos donde tengas membresía activa."
        action={<RefreshDataButton />}
      />
      <Panel title={`Mis módulos · ${modules.length}`}>
        {modules.length ? (
          <div className="divide-y divide-border">
            <div className="hidden grid-cols-[1.1fr_1fr_1fr_1fr] bg-surface-subtle text-micro font-semibold text-text-muted md:grid">
              <span className="px-3 py-3">MÓDULO</span>
              <span className="px-3 py-3">CONTEXTO</span>
              <span className="px-3 py-3">SENSORES</span>
              <span className="px-3 py-3">CONSULTA</span>
            </div>
            {modules.map((module) => {
              const groups =
                module.id_grupo !== null &&
                !moduleGroups.some((group) => group.id_grupo === module.id_grupo)
                  ? [
                      ...moduleGroups,
                      {
                        id_grupo: module.id_grupo,
                        nombre: module.group_name || `Grupo ${module.id_grupo}`,
                      },
                    ]
                  : moduleGroups;
              return (
                <article
                  key={module.id_modulo}
                  className="grid gap-2 py-3 md:grid-cols-[1.1fr_1fr_1fr_1fr] md:items-center"
                >
                  <div className="px-3">
                    <h2 className="text-xs font-semibold text-text">
                      {module.station_name || module.nombre}
                    </h2>
                    <p className="mt-1 text-caption text-text-muted">
                      {module.descripcion || "Sin descripción"}
                    </p>
                    {module.device_uid && (
                      <p className="mt-1 font-mono text-caption text-text-muted">
                        MAC {module.device_uid}
                        {module.location_detail ? ` · ${module.location_detail}` : ""}
                      </p>
                    )}
                  </div>
                  <p className="px-3 text-xs text-text-muted">
                    {module.group_name || "Sin grupo"} · {visibilityLabel(module.visibilidad)}
                  </p>
                  <p className="px-3 text-xs text-text-muted">
                    {module.sensores.map((sensor) => sensor.alias || sensor.tipo).join(" · ") ||
                      "Sin sensores"}
                  </p>
                  <div className="px-3">
                    <Link
                      href={`${base}/modulos/privados/${module.id_modulo}`}
                      className="text-caption font-semibold text-primary hover:underline"
                    >
                      Configurar · Ver lecturas →
                    </Link>
                    {module.id_estacion && (
                      <div className="mt-2">
                        <StationKeyRotationButton stationId={module.id_estacion} />
                      </div>
                    )}
                  </div>
                  <div className="px-3 md:col-span-4">
                    <ManageModuleControls module={module} groups={groups} canChangeGroup />
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <p className="text-xs text-text-muted">Todavía no tienes módulos registrados.</p>
        )}
      </Panel>
      <Panel title="Crear módulo">
        <CreateModuleForm groups={moduleCreationGroups} />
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
  const areaBase =
    role === "identificado" ? base : role === "coordinador" ? "/coordinador" : "/admin";
  return (
    <section className="flex w-full flex-col gap-5">
      <PageHeader
        title="Configurar gráficos"
        description="Configura el tipo y el rango de cada sensor; los cambios se aplican al gráfico dentro del módulo."
        action={<RefreshDataButton />}
        breadcrumbHref={areaBase}
        breadcrumbLabel={role === "identificado" ? "Mi espacio" : role === "coordinador" ? "Coordinación" : "Administración"}
        backHref={`${areaBase}/modulos`}
        backLabel="Mis módulos"
      />
      {!modules.some((module) => module.sensores.length > 0) ? (
        <InfoNotice tone="warning">
          Primero agrega un módulo y al menos un sensor antes de configurar su gráfico.
        </InfoNotice>
      ) : (
        <Panel title="Configurar gráfico de sensor">
          <VisualizationCreateForm modules={modules} visualizations={visualizations} />
        </Panel>
      )}
      <Panel title={`Configuraciones activas · ${visualizations.length}`}>
        {visualizations.length ? (
          <ul className="divide-y divide-border">
            {visualizations.map((visualization) => {
              const module = modules.find((item) => item.id_modulo === visualization.id_modulo);
              const sensor = module?.sensores.find(
                (item) => item.id_sensor === visualization.id_sensor,
              );
              const chartType = chartTypeForVisualization(visualization.tipo);
              const rangeHours = rangeHoursForVisualization(visualization.configuracion);
              return (
                <li
                  key={visualization.id_visualizacion}
                  className="flex flex-wrap items-center justify-between gap-3 py-3"
                >
                  <div>
                    <p className="text-xs font-semibold text-text">
                      {module?.nombre ?? `Módulo ${visualization.id_modulo}`} ·{" "}
                      {sensor?.alias || sensor?.tipo || visualization.sensor_type}
                    </p>
                    <p className="mt-1 text-caption text-text-muted">
                      Gráfico de {chartType} · últimos {visualizationRangeLabel(rangeHours)}
                    </p>
                  </div>
                  {module && (
                    <Link
                      href={`${areaBase}/modulos/privados/${module.id_modulo}`}
                      className="text-caption font-semibold text-primary hover:underline"
                    >
                      Abrir módulo
                    </Link>
                  )}
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="text-xs text-text-muted">
            Aún no tienes configuraciones guardadas. Los módulos muestran por defecto los últimos
            30 días con gráfico de línea.
          </p>
        )}
      </Panel>
      <ActionLink href={`${areaBase}/lecturas`}>Consultar lecturas</ActionLink>
    </section>
  );
}

export async function VisualizationEditorPage() {
  const user = await getSessionUser();
  if (!user) return null;
  const [modules, visualizations] = await Promise.all([
    listPersonalModules(user.id_usuario),
    listPersonalVisualizationSources(user.id_usuario),
  ]);
  return (
    <section className="flex w-full flex-col gap-5">
      <PageHeader
        title="Editor de visualizaciones"
        description="Actualiza el tipo y el rango del gráfico de un sensor dentro de su módulo."
        backHref={`${base}/visualizaciones`}
        backLabel="Mis visualizaciones"
      />
      {modules.some((module) => module.sensores.length > 0) ? (
        <Panel title="Configurar gráfico de sensor">
          <VisualizationCreateForm modules={modules} visualizations={visualizations} />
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
  const [requests, groups, creationStatus] = await Promise.all([
    listPersonalRequests(user.id_usuario),
    listGroupsForUser(user, "member"),
    getUserGroupCreationStatus(user.id_usuario),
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
  const pendingCount = requests.filter((request) => request.estado === "pendiente").length;
  const areaBase = role === "coordinador" ? "/coordinador" : base;
  const canRequestCoordinatorRole = !creationStatus.isCoordinator;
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
        description="Consulta tus trámites y envía desde aquí las solicitudes de acceso o cambio de rol."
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
      {(canRequestCoordinatorRole || roleEligibleGroups.length > 0) && (
        <Panel title="Solicitudes de cambio de rol">
          <div className="flex flex-col gap-5">
            {canRequestCoordinatorRole && (
              <section>
                <h3 className="text-sm font-semibold text-text">
                  Solicitar rol global de coordinador
                </h3>
                <p className="mb-3 mt-1 text-caption text-text-muted">
                  No necesitas pertenecer a un grupo. Si se aprueba, podrás crear grupos y coordinarlos.
                </p>
                {creationStatus.latestRequest?.estado === "pendiente" ? (
                  <p className="rounded-md bg-primary-soft px-4 py-3 text-xs text-text">
                    Tu solicitud está en revisión desde {creationStatus.latestRequest.fecha_creacion}.
                  </p>
                ) : (
                  <>
                    {creationStatus.latestRequest?.estado === "aprobada" && (
                      <InfoNotice tone="warning">
                        Tu solicitud anterior fue aprobada, pero tu rol global de coordinador ya no
                        está activo. Puedes volver a solicitarlo.
                      </InfoNotice>
                    )}
                    {creationStatus.latestRequest?.estado === "rechazada" && (
                      <p className="mb-3 rounded-md bg-surface-subtle px-4 py-3 text-xs text-text-muted">
                        Solicitud anterior rechazada:{" "}
                        {creationStatus.latestRequest.respuesta_resolucion || "No se indicó una respuesta."}
                      </p>
                    )}
                    <CoordinatorRoleRequestForm />
                  </>
                )}
              </section>
            )}
            {roleEligibleGroups.length > 0 && (
              <section className={canRequestCoordinatorRole ? "border-t border-border pt-4" : ""}>
                <h3 className="text-sm font-semibold text-text">
                  Solicitar coordinación en un grupo
                </h3>
                <p className="mb-3 mt-1 text-caption text-text-muted">
                  Solo puedes solicitar el cambio en grupos donde tienes una membresía activa.
                </p>
                <div className="flex flex-col gap-4">
                  {roleEligibleGroups.map((group) => (
                    <div key={group.id_grupo}>
                      {pendingRoleRequests.has(group.id_grupo) ? (
                        <p className="rounded-md bg-primary-soft px-4 py-3 text-xs text-text">
                          Tu solicitud para coordinar <strong>{group.nombre}</strong> está en revisión.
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
              </section>
            )}
          </div>
        </Panel>
      )}
      <ModuleAccessRequestForm />
      <div className="flex flex-wrap gap-2.5">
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
  if (!user) return null;
  let detail: Awaited<ReturnType<typeof getAuthorizedModuleForUser>>;
  try {
    detail = await getAuthorizedModuleForUser(moduleId, user);
  } catch (error) {
    if (error instanceof AuthError && error.status === 404) notFound();
    throw error;
  }
  const [points, visualizations] = await Promise.all([
    listTelemetryPoints({ moduleId, readingLimit: null }),
    listPersonalVisualizationSources(user.id_usuario),
  ]);
  const sensorPreferences = preferencesForModule(visualizations, moduleId);
  const rangeAnchor = new Date().toISOString();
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
      <TelemetryDashboard
        points={points}
        historyPoints={points}
        sensorPreferences={sensorPreferences}
        rangeAnchor={rangeAnchor}
      />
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
  return <GroupDirectoryPage role="identificado" scope="member" />;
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
            <ProfileForm initialName={user.nombre} initialEmail={user.correo} />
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
        </div>
      </div>
      <InfoNotice>
        Los permisos explícitos de acceso se mantienen separados de la membresía. Un grupo o rol no
        implica autorización automática para consultar módulos.
      </InfoNotice>
    </section>
  );
}
