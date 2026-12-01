"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

type RequestType = "acceso_modulo" | "cambio_rol_grupo";
type MembershipStatus = "activo" | "inactivo" | "pendiente";

function getErrorMessage(body: unknown, fallback: string) {
  if (body && typeof body === "object" && "error" in body && typeof body.error === "string") {
    return body.error;
  }
  return fallback;
}

function useRequestSubmit(type: RequestType, resourceId?: number) {
  const router = useRouter();
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>, fields: Record<string, unknown>) {
    event.preventDefault();
    const form = event.currentTarget;
    setBusy(true);
    setNotice(null);
    const formData = new FormData(form);
    try {
      const response = await fetch("/api/requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tipo: type,
          ...(type === "acceso_modulo"
            ? { id_modulo: resourceId ?? Number(formData.get("id_modulo")) }
            : { id_grupo: resourceId }),
          ...fields,
          justificacion: formData.get("justificacion"),
        }),
      });
      const body: unknown = await response.json();
      if (!response.ok) throw new Error(getErrorMessage(body, "No se pudo enviar la solicitud."));
      setNotice("Solicitud enviada y registrada. Puedes consultar su estado en Mis solicitudes.");
      form.reset();
      router.refresh();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "No se pudo enviar la solicitud.");
    } finally {
      setBusy(false);
    }
  }

  return { submit, notice, busy };
}

function JustificationField() {
  return (
    <label className="flex flex-col gap-1.5 text-caption text-text-muted">
      Justificación <span className="font-normal">(opcional)</span>
      <textarea
        name="justificacion"
        rows={3}
        maxLength={500}
        className="w-full resize-y rounded-md border border-border bg-surface px-3 py-2 text-xs text-text focus-visible:outline-primary"
      />
    </label>
  );
}

function SubmitState({
  notice,
  busy,
  buttonLabel = "Enviar solicitud",
}: {
  notice: string | null;
  busy: boolean;
  buttonLabel?: string;
}) {
  return (
    <>
      {notice && <p role="status" className="text-xs text-text">{notice}</p>}
      <button
        type="submit"
        disabled={busy}
        className="min-h-9 w-fit rounded-md bg-primary px-4 text-xs font-semibold text-surface hover-bright disabled:opacity-60"
      >
        {busy ? "Enviando..." : buttonLabel}
      </button>
    </>
  );
}

export function ModuleAccessRequestForm({ moduleId }: { moduleId?: number }) {
  const { submit, notice, busy } = useRequestSubmit("acceso_modulo", moduleId);
  return (
    <form
      onSubmit={(event) =>
        submit(event, {
          nivel_acceso_solicitado: new FormData(event.currentTarget).get("nivel_acceso_solicitado"),
        })
      }
      className="flex flex-col gap-3 rounded-brand border border-border bg-surface p-4 sm:p-5"
    >
      <div>
        <h2 className="text-sm font-semibold text-text">Solicitar acceso a módulo</h2>
        <p className="mt-1 text-xs leading-[1.5] text-text-muted">
          La solicitud se enviará al administrador para su revisión.
        </p>
      </div>
      {moduleId === undefined && (
        <label className="flex flex-col gap-1.5 text-caption text-text-muted">
          Identificador del módulo
          <input
            name="id_modulo"
            type="number"
            min={1}
            required
            className="h-10 rounded-md border border-border bg-surface px-3 text-xs text-text"
          />
        </label>
      )}
      <label className="flex flex-col gap-1.5 text-caption text-text-muted">
        Nivel solicitado
        <select
          name="nivel_acceso_solicitado"
          defaultValue="lectura"
          className="h-10 rounded-md border border-border bg-surface px-3 text-xs text-text"
        >
          <option value="lectura">Lectura</option>
          <option value="escritura">Escritura</option>
        </select>
      </label>
      <JustificationField />
      <SubmitState notice={notice} busy={busy} />
    </form>
  );
}

export function GroupRoleRequestForm({
  groupId,
  groupName,
}: {
  groupId: number;
  groupName: string;
}) {
  const { submit, notice, busy } = useRequestSubmit("cambio_rol_grupo", groupId);
  return (
    <form
      onSubmit={(event) => submit(event, { rol_solicitado: "coordinador" })}
      className="flex flex-col gap-3 rounded-md bg-surface-subtle p-4"
    >
      <div>
        <h3 className="text-sm font-semibold text-text">
          Solicitar coordinación · {groupName}
        </h3>
        <p className="mt-1 text-xs leading-[1.5] text-text-muted">
          Un administrador revisará tu solicitud. Este trámite no cambia el rol hasta que sea aprobado.
        </p>
      </div>
      <JustificationField />
      <SubmitState
        notice={notice}
        busy={busy}
        buttonLabel="Solicitar rol de coordinador"
      />
    </form>
  );
}

export function CoordinatorRoleRequestForm() {
  const router = useRouter();
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setBusy(true);
    setNotice(null);
    const justification = new FormData(form).get("justificacion");
    try {
      const response = await fetch("/api/requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tipo: "cambio_rol_global",
          rol_solicitado: "coordinador",
          justificacion: justification,
        }),
      });
      const body: unknown = await response.json();
      if (!response.ok) {
        throw new Error(getErrorMessage(body, "No se pudo enviar la solicitud."));
      }
      setNotice("Solicitud enviada. Un administrador revisará tu cambio de rol a coordinador.");
      form.reset();
      router.refresh();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "No se pudo enviar la solicitud.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-3 rounded-brand border border-border bg-surface p-4 sm:p-5">
      <div>
        <h2 className="text-sm font-semibold text-text">Solicitar rol global de coordinador</h2>
        <p className="mt-1 text-xs leading-[1.5] text-text-muted">
          No necesitas pertenecer a un grupo. Si se aprueba, podrás crear grupos y serás coordinador de ellos.
        </p>
      </div>
      <JustificationField />
      {notice && <p role="status" className="text-xs text-text">{notice}</p>}
      <button
        type="submit"
        disabled={busy}
        className="min-h-9 w-fit rounded-md bg-primary px-4 text-xs font-semibold text-surface hover-bright disabled:opacity-60"
      >
        {busy ? "Enviando..." : "Solicitar cambio de rol"}
      </button>
    </form>
  );
}

export function CreateGroupForm({
  destination = "/espacio/grupos",
}: {
  destination?: string;
}) {
  const router = useRouter();
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    setBusy(true);
    setNotice(null);
    try {
      const response = await fetch("/api/groups", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nombre: formData.get("nombre"),
          descripcion: formData.get("descripcion"),
          visibilidad: formData.get("visibilidad"),
        }),
      });
      const body: unknown = await response.json();
      if (!response.ok) {
        throw new Error(getErrorMessage(body, "No se pudo crear el grupo."));
      }
      if (
        !body ||
        typeof body !== "object" ||
        !("group" in body) ||
        !body.group ||
        typeof body.group !== "object" ||
        !("id_grupo" in body.group) ||
        typeof body.group.id_grupo !== "number"
      ) {
        throw new Error("El servidor no devolvió el grupo creado.");
      }
      router.push(`${destination}/${body.group.id_grupo}`);
      router.refresh();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "No se pudo crear el grupo.");
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-3 rounded-brand border border-border bg-surface p-4 sm:p-5">
      <div>
        <h2 className="text-sm font-semibold text-text">Crear grupo de trabajo</h2>
        <p className="mt-1 text-xs leading-[1.5] text-text-muted">
          Al crearlo tendrás una membresía activa como coordinador.
        </p>
      </div>
      <label className="flex flex-col gap-1.5 text-caption text-text-muted">
        Nombre del grupo
        <input
          name="nombre"
          required
          minLength={3}
          maxLength={100}
          className="h-10 rounded-md border border-border bg-surface px-3 text-xs text-text"
        />
      </label>
      <label className="flex flex-col gap-1.5 text-caption text-text-muted">
        Descripción <span className="font-normal">(opcional)</span>
        <textarea
          name="descripcion"
          rows={3}
          maxLength={1000}
          className="w-full resize-y rounded-md border border-border bg-surface px-3 py-2 text-xs text-text"
        />
      </label>
      <label className="flex flex-col gap-1.5 text-caption text-text-muted">
        Visibilidad
        <select
          name="visibilidad"
          defaultValue="publico"
          className="h-10 rounded-md border border-border bg-surface px-3 text-xs text-text"
        >
          <option value="publico">Público</option>
          <option value="privado">Privado</option>
        </select>
      </label>
      {notice && <p role="status" className="text-xs text-text">{notice}</p>}
      <button
        type="submit"
        disabled={busy}
        className="min-h-9 w-fit rounded-md bg-primary px-4 text-xs font-semibold text-surface hover-bright disabled:opacity-60"
      >
        {busy ? "Creando..." : "Crear grupo"}
      </button>
    </form>
  );
}

export function GroupMembershipRequestForm({
  groupId,
  membershipStatus = null,
}: {
  groupId: number;
  membershipStatus?: MembershipStatus | null;
}) {
  const router = useRouter();
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (membershipStatus === "activo") {
    return (
      <p className="rounded-md bg-primary-soft px-3 py-2 text-xs font-semibold text-primary">
        Ya haces parte de este grupo.
      </p>
    );
  }
  if (membershipStatus === "pendiente") {
    return (
      <p className="rounded-md bg-surface-subtle px-3 py-2 text-xs text-text-muted">
        Tu solicitud de ingreso está pendiente de revisión.
      </p>
    );
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setBusy(true);
    setNotice(null);
    const formData = new FormData(form);
    try {
      const response = await fetch("/api/groups/join", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id_grupo: groupId,
          justificacion: formData.get("justificacion"),
        }),
      });
      const body: unknown = await response.json();
      if (!response.ok) throw new Error(getErrorMessage(body, "No se pudo enviar la solicitud."));
      setNotice("Solicitud registrada. La persona responsable revisará el ingreso.");
      router.refresh();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "No se pudo enviar la solicitud.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-3 rounded-brand border border-border bg-surface p-4 sm:p-5">
      <div>
        <h2 className="text-sm font-semibold text-text">Solicitar ingreso al grupo</h2>
        <p className="mt-1 text-xs leading-[1.5] text-text-muted">
          El identificador se validará en el servidor; no se muestran datos del grupo privado antes de su aprobación.
        </p>
      </div>
      <JustificationField />
      {notice && <p role="status" className="text-xs text-text">{notice}</p>}
      <button
        type="submit"
        disabled={busy}
        className="min-h-9 w-fit rounded-md bg-primary px-4 text-xs font-semibold text-surface hover-bright disabled:opacity-60"
      >
        {busy ? "Enviando..." : "Enviar solicitud"}
      </button>
    </form>
  );
}
