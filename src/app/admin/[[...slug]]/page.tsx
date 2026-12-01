import {
  AdminAuditPage,
  AdminCatalogsPage,
  AdminModulesPage,
  AdminOverviewPage,
  AdminRequestsPage,
  AdminUsersPage,
  type AdminGroup,
  type AdminCoordinator,
  type AdminMembership,
  type AdminModule,
  type AdminRequest,
  type AdminSensor,
  type AdminUser,
} from "@/components/workspace/AdminPages";
import { PlaceholderPage } from "@/components/layout/PlaceholderPage";
import {
  AdminCreateGroupPage,
  GroupDetailPage,
  GroupDirectoryPage,
} from "@/components/groups/GroupPages";
import {
  PublicModuleDetailPage,
  PublicModulesPage,
  PublicReadingsPage,
} from "@/components/catalog/PublicCatalogPages";
import { AuthorizedModulePage, ProfilePage } from "@/components/workspace/PersonalPages";
import {
  listGovernanceRequests,
  listGlobalCoordinators,
  listManageableModules,
  listGovernanceLabels,
  listGovernanceMemberships,
  listGovernanceUsers,
  listGroupsForUser,
} from "@/lib/server/auth-store";
import { requireAreaAccess } from "@/lib/server/authorization";
import { titleForPath } from "@/lib/titles";

async function governanceData() {
  const actor = await requireAreaAccess("administrador");
  const [users, memberships, groups] = await Promise.all([
    listGovernanceUsers(),
    listGovernanceMemberships(),
    listGroupsForUser(actor, "all"),
  ]);
  const requests = await listGovernanceRequests();
  return {
    users: users as AdminUser[],
    memberships: memberships as AdminMembership[],
    groups: groups as AdminGroup[],
    requests: requests as AdminRequest[],
  };
}

async function moduleInventory() {
  const actor = await requireAreaAccess("administrador");
  const [groups, publicData] = await Promise.all([
    listGroupsForUser(actor, "all"),
    listManageableModules(actor),
  ]);
  const sensors: AdminSensor[] = publicData.flatMap((module) =>
    module.sensores.map((sensor) => ({
      id_sensor: sensor.id_sensor,
      id_modulo: sensor.id_modulo,
      tipo: sensor.tipo,
      alias: sensor.alias,
    })),
  );
  return {
    modules: publicData as AdminModule[],
    sensors,
    groups: groups.map(({ id_grupo, nombre }) => ({ id_grupo, nombre })),
  };
}

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ slug?: string[] }>;
  searchParams: Promise<{ sensor?: string; grupo?: string; modulo?: string }>;
}) {
  const { slug = [] } = await params;
  const path = `/admin${slug.length ? "/" + slug.join("/") : ""}`;
  const query = await searchParams;
  const moduleBase = "/admin/explorar-modulos";

  if (path === "/admin/cuenta") {
    return <ProfilePage role="administrador" />;
  }
  if (path === "/admin" || path === "/admin/resumen") {
    const data = await governanceData();
    return <AdminOverviewPage {...data} />;
  }
  if (path === "/admin/usuarios") {
    const [data, labels] = await Promise.all([
      governanceData(),
      listGovernanceLabels(),
    ]);
    return (
      <AdminUsersPage
        users={data.users}
        memberships={data.memberships}
        groups={data.groups}
        labels={labels}
      />
    );
  }
  if (path === "/admin/auditoria") {
    const data = await governanceData();
    return <AdminAuditPage users={data.users} groups={data.groups} memberships={data.memberships} />;
  }
  if (path === "/admin/solicitudes") {
    await requireAreaAccess("administrador");
    const [requests, coordinators] = await Promise.all([
      listGovernanceRequests(),
      listGlobalCoordinators(),
    ]);
    return (
      <AdminRequestsPage
        requests={requests as AdminRequest[]}
        coordinators={coordinators as AdminCoordinator[]}
      />
    );
  }
  if (path === "/admin/modulos") {
    const data = await moduleInventory();
    return <AdminModulesPage modules={data.modules} groups={data.groups} />;
  }
  if (/^\/admin\/modulos\/privados\/\d+$/.test(path)) {
    return <AuthorizedModulePage moduleId={Number(slug.at(-1))} role="administrador" />;
  }
  if (path === "/admin/catalogos") {
    const data = await moduleInventory();
    const labels = await listGovernanceLabels();
    return <AdminCatalogsPage sensors={data.sensors} labels={labels} />;
  }
  if (path === "/admin/explorar-grupos") {
    return <GroupDirectoryPage role="administrador" scope="public" />;
  }
  if (path === "/admin/grupos") {
    return <GroupDirectoryPage role="administrador" scope="all" />;
  }
  if (path === "/admin/grupos/nuevo") {
    return <AdminCreateGroupPage />;
  }
  if (/^\/admin\/grupos\/\d+$/.test(path)) {
    return <GroupDetailPage groupId={Number(slug[1])} role="administrador" />;
  }
  if (path === moduleBase) return <PublicModulesPage action={moduleBase} searchParams={query} />;
  if (path === "/admin/lecturas") {
    return <PublicReadingsPage action="/admin/lecturas" searchParams={query} />;
  }
  if (/^\/admin\/explorar-modulos\/\d+$/.test(path)) {
    return <PublicModuleDetailPage moduleId={slug[1]} moduleAction={moduleBase} />;
  }

  return <PlaceholderPage title={titleForPath("administrador", path)} path={path} />;
}
