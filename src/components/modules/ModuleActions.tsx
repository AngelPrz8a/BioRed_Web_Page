"use client";

import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";

export type ModuleManagementData = {
  id_modulo: number;
  id_grupo: number | null;
  nombre: string;
  descripcion: string | null;
  visibilidad: "publico" | "identificados" | "grupo" | "privado";
  id_estacion: number | null;
  device_uid: string | null;
  station_name: string | null;
  location_detail: string | null;
  sensores: Array<{ id_sensor: number; tipo: string; alias: string | null }>;
};

export type ModuleGroupOption = { id_grupo: number; nombre: string };

function responseMessage(body: unknown, fallback: string) {
  if (body && typeof body === "object" && "error" in body && typeof body.error === "string") {
    return body.error;
  }
  return fallback;
}

export function CreateModuleForm({
  groupId,
  groups = [],
  defaultVisibility = "privado",
}: {
  groupId?: number;
  groups?: ModuleGroupOption[];
  defaultVisibility?: ModuleManagementData["visibilidad"];
}) {
  const router = useRouter();
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    setBusy(true);
    setNotice(null);
    const form = new FormData(formElement);
    try {
      const response = await fetch("/api/modules", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nombre: form.get("nombre"),
          descripcion: form.get("descripcion"),
          visibilidad: form.get("visibilidad"),
          ...(groupId !== undefined
            ? { id_grupo: groupId }
            : groups.length
              ? form.get("id_grupo")
                ? { id_grupo: Number(form.get("id_grupo")) }
                : {}
              : {}),
        }),
      });
      const body: unknown = await response.json();
      if (!response.ok) throw new Error(responseMessage(body, "No se pudo crear el módulo."));
      setNotice("Módulo creado.");
      formElement.reset();
      router.refresh();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "No se pudo crear el módulo.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="grid gap-3 md:grid-cols-2">
      <label className="flex flex-col gap-1.5 text-caption font-semibold text-text">
        Nombre *
        <input name="nombre" required minLength={3} maxLength={100} className="h-10 rounded-md border border-border bg-surface px-3 text-xs text-text" />
      </label>
      <label className="flex flex-col gap-1.5 text-caption font-semibold text-text">
        Visibilidad
        <select name="visibilidad" defaultValue={defaultVisibility} className="h-10 rounded-md border border-border bg-surface px-3 text-xs text-text">
          <option value="privado">Privado</option>
          <option value="identificados">Solo identificados</option>
          <option value="grupo">Grupo</option>
          <option value="publico">Público</option>
        </select>
      </label>
      {groupId !== undefined && (
        <p className="text-caption text-text-muted">
          Este módulo quedará asociado al grupo que coordinas.
        </p>
      )}
      {groupId === undefined && groups.length > 0 && (
        <label className="flex flex-col gap-1.5 text-caption font-semibold text-text">
          Grupo
          <select name="id_grupo" defaultValue="" className="h-10 rounded-md border border-border bg-surface px-3 text-xs text-text">
            <option value="">Sin grupo</option>
            {groups.map((group) => (
              <option key={group.id_grupo} value={group.id_grupo}>{group.nombre}</option>
            ))}
          </select>
        </label>
      )}
      <label className="flex flex-col gap-1.5 text-caption font-semibold text-text md:col-span-2">
        Descripción
        <textarea name="descripcion" maxLength={500} rows={3} className="rounded-md border border-border bg-surface px-3 py-2 text-xs text-text" />
      </label>
      <div className="md:col-span-2">
        <button disabled={busy} type="submit" className="min-h-9 rounded-md bg-primary px-4 text-xs font-semibold text-white disabled:opacity-60">
          {busy ? "Guardando..." : "Crear módulo"}
        </button>
        {notice && <p className="mt-2 text-caption text-text-muted">{notice}</p>}
      </div>
    </form>
  );
}

export function AddSensorForm({ moduleId }: { moduleId: number }) {
  const router = useRouter();
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    setBusy(true);
    setNotice(null);
    try {
      const response = await fetch(`/api/modules/${moduleId}/sensors`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tipo: form.get("tipo"), alias: form.get("alias") }),
      });
      const body: unknown = await response.json();
      if (!response.ok) throw new Error(responseMessage(body, "No se pudo agregar el sensor."));
      formElement.reset();
      setNotice("Sensor agregado.");
      router.refresh();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "No se pudo agregar el sensor.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
      <input name="tipo" required minLength={2} placeholder="Tipo (DHT22, LDR, MQ135...)" className="h-9 rounded-md border border-border bg-surface px-3 text-xs text-text" />
      <input name="alias" maxLength={100} placeholder="Nombre del sensor" className="h-9 rounded-md border border-border bg-surface px-3 text-xs text-text" />
      <button type="submit" disabled={busy} className="h-9 rounded-md border border-border px-3 text-xs font-semibold text-primary hover:bg-primary-soft disabled:opacity-60">
        {busy ? "Agregando..." : "Agregar"}
      </button>
      {notice && <p role="status" className="sm:col-span-3 text-caption text-text-muted">{notice}</p>}
    </form>
  );
}

function ModuleStationCreateForm({ moduleId }: { moduleId: number }) {
  const router = useRouter();
  const [notice, setNotice] = useState<string | null>(null);
  const [apiKey, setApiKey] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    setBusy(true);
    setNotice(null);
    setApiKey(null);
    try {
      const response = await fetch(`/api/modules/${moduleId}/station`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          device_uid: form.get("device_uid"),
          nombre: form.get("nombre"),
          location_detail: form.get("location_detail"),
        }),
      });
      const body: unknown = await response.json();
      if (!response.ok) throw new Error(responseMessage(body, "No se pudo registrar la estación."));
      if (!body || typeof body !== "object" || !("api_key" in body) || typeof body.api_key !== "string") {
        throw new Error("La estación se registró, pero no se recibió su clave. Contacta al administrador.");
      }
      setApiKey(body.api_key);
      setNotice("Estación registrada. Guarda ahora la clave del dispositivo; no volverá a mostrarse.");
      formElement.reset();
      router.refresh();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "No se pudo registrar la estación.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-md border border-border p-3">
      <p className="mb-2 text-caption font-semibold text-text">Registrar estación</p>
      <form onSubmit={submit} className="grid gap-2 sm:grid-cols-2">
        <input
          name="nombre"
          required
          minLength={3}
          maxLength={100}
          placeholder="Ej. Estación del invernadero"
          title="Nombre descriptivo para identificar esta estación; por ejemplo, Estación del invernadero."
          className="h-9 rounded-md border border-border bg-surface px-3 text-xs text-text"
        />
        <input
          name="device_uid"
          required
          pattern="[0-9A-Fa-f]{2}(:[0-9A-Fa-f]{2}){5}"
          title="Dirección MAC del ESP32 en seis pares hexadecimales; por ejemplo, AA:BB:CC:DD:EE:FF."
          placeholder="AA:BB:CC:DD:EE:FF"
          className="h-9 rounded-md border border-border bg-surface px-3 font-mono text-xs uppercase text-text"
        />
        <input
          name="location_detail"
          maxLength={255}
          placeholder="Ej. Invernadero, mesa norte"
          title="Ubicación física o referencia para encontrar la estación; por ejemplo, Invernadero, mesa norte."
          className="h-9 rounded-md border border-border bg-surface px-3 text-xs text-text sm:col-span-2"
        />
        <button type="submit" disabled={busy} className="h-9 rounded-md bg-primary px-3 text-xs font-semibold text-white disabled:opacity-60 sm:col-span-2">
          {busy ? "Registrando..." : "Registrar estación"}
        </button>
      </form>
      {notice && <p role="status" className="mt-2 text-caption text-text-muted">{notice}</p>}
      {apiKey && (
        <label className="mt-2 flex flex-col gap-1 text-caption text-text">
          Clave API · guárdala, solo se mostrará una vez
          <input
            readOnly
            value={apiKey}
            title="Clave secreta del dispositivo. Guárdala en la configuración del ESP32; solo se muestra una vez."
            className="h-9 rounded-md border border-border bg-background px-3 font-mono text-xs"
          />
        </label>
      )}
    </div>
  );
}

export function ManageModuleControls({
  module,
  groups = [],
  canChangeGroup = false,
}: {
  module: ModuleManagementData;
  groups?: ModuleGroupOption[];
  canChangeGroup?: boolean;
}) {
  const router = useRouter();
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function mutate(
    url: string,
    method: "PATCH" | "DELETE",
    successMessage: string,
    payload?: Record<string, unknown>,
  ) {
    setBusy(true);
    setNotice(null);
    try {
      const response = await fetch(url, {
        method,
        ...(payload ? {
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        } : {}),
      });
      const body: unknown = response.status === 204 ? null : await response.json();
      if (!response.ok) throw new Error(responseMessage(body, "No se pudo guardar el cambio."));
      setNotice(successMessage);
      router.refresh();
      return true;
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "No se pudo guardar el cambio.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  function submitModule(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const payload: Record<string, unknown> = {
      nombre: form.get("nombre"),
      descripcion: form.get("descripcion"),
      visibilidad: form.get("visibilidad"),
    };
    if (canChangeGroup) {
      const group = form.get("id_grupo");
      payload.id_grupo = group ? Number(group) : null;
    }
    void mutate(`/api/modules/${module.id_modulo}`, "PATCH", "Módulo actualizado.", payload);
  }

  function submitStation(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!module.id_estacion) return;
    const form = new FormData(event.currentTarget);
    void mutate(`/api/stations/${module.id_estacion}`, "PATCH", "Estación actualizada.", {
      device_uid: form.get("device_uid"),
      nombre: form.get("nombre"),
      location_detail: form.get("location_detail"),
    });
  }

  function submitSensor(event: FormEvent<HTMLFormElement>, sensorId: number) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    void mutate(`/api/modules/sensors/${sensorId}`, "PATCH", "Sensor actualizado.", {
      tipo: form.get("tipo"),
      alias: form.get("alias"),
    });
  }

  function deleteSensor(sensorId: number) {
    if (!window.confirm("¿Eliminar este sensor? Se borrarán sus visualizaciones vinculadas. Si tiene lecturas, el sistema conservará el sensor para proteger el historial.")) {
      return;
    }
    void mutate(`/api/modules/sensors/${sensorId}`, "DELETE", "Sensor eliminado.");
  }

  function deleteStation() {
    if (!module.id_estacion || !window.confirm("¿Eliminar esta estación? Si tiene lecturas históricas, no se permitirá borrarla.")) {
      return;
    }
    void mutate(`/api/stations/${module.id_estacion}`, "DELETE", "Estación eliminada.");
  }

  function deleteModule() {
    if (!window.confirm("¿Eliminar este módulo? No se permite borrarlo si tiene lecturas históricas o solicitudes pendientes. Si se elimina, también desaparecerán su estación, sensores y visualizaciones vinculadas.")) {
      return;
    }
    void mutate(`/api/modules/${module.id_modulo}`, "DELETE", "Módulo eliminado.");
  }

  return (
    <details className="mt-3 rounded-md border border-border bg-surface p-3">
      <summary className="cursor-pointer text-xs font-semibold text-primary">Editar y administrar</summary>
      <div className="mt-3 grid gap-4">
        <form onSubmit={submitModule} className="grid gap-2 sm:grid-cols-2">
          <label className="flex flex-col gap-1 text-caption font-semibold text-text">
            Nombre del módulo
            <input name="nombre" required minLength={3} maxLength={100} defaultValue={module.nombre} className="h-9 rounded-md border border-border bg-background px-3 text-xs font-normal" />
          </label>
          <label className="flex flex-col gap-1 text-caption font-semibold text-text">
            Visibilidad
            <select name="visibilidad" defaultValue={module.visibilidad} className="h-9 rounded-md border border-border bg-background px-3 text-xs font-normal">
              <option value="privado">Privado</option>
              <option value="identificados">Solo identificados</option>
              <option value="grupo">Grupo</option>
              <option value="publico">Público</option>
            </select>
          </label>
          {canChangeGroup && (
            <div className="flex flex-col gap-1 sm:col-span-2">
              <label className="flex flex-col gap-1 text-caption font-semibold text-text">
                Compartir con un grupo
                <select
                  name="id_grupo"
                  defaultValue={module.id_grupo ?? ""}
                  onChange={(event) => {
                    const visibility = event.currentTarget.form?.elements.namedItem("visibilidad");
                    if (!(visibility instanceof HTMLSelectElement)) return;
                    if (event.currentTarget.value && visibility.value === "privado") {
                      visibility.value = "grupo";
                    } else if (!event.currentTarget.value && visibility.value === "grupo") {
                      visibility.value = "privado";
                    }
                    setNotice(null);
                  }}
                  className="h-9 rounded-md border border-border bg-background px-3 text-xs font-normal"
                >
                  <option value="">No compartir con un grupo</option>
                  {groups.map((group) => (
                    <option key={group.id_grupo} value={group.id_grupo}>{group.nombre}</option>
                  ))}
                </select>
              </label>
              <p className="text-caption font-normal text-text-muted">
                Al asociarlo a un grupo, la visibilidad privada cambia a «Grupo» para que sus
                miembros puedan consultarlo. Puedes elegir otra visibilidad si lo prefieres.
              </p>
            </div>
          )}
          <label className="flex flex-col gap-1 text-caption font-semibold text-text sm:col-span-2">
            Descripción
            <textarea name="descripcion" maxLength={500} rows={2} defaultValue={module.descripcion ?? ""} className="rounded-md border border-border bg-background px-3 py-2 text-xs font-normal" />
          </label>
          <button type="submit" disabled={busy} className="h-9 rounded-md border border-border px-3 text-xs font-semibold text-primary disabled:opacity-60 sm:col-span-2">
            Guardar módulo
          </button>
        </form>

        {module.id_estacion ? (
          <form onSubmit={submitStation} className="grid gap-2 rounded-md border border-border p-3 sm:grid-cols-2">
            <p className="text-caption font-semibold text-text sm:col-span-2">Estación</p>
            <input
              name="nombre"
              required
              minLength={3}
              maxLength={100}
              defaultValue={module.station_name ?? ""}
              aria-label="Nombre de la estación"
              placeholder="Ej. Estación del invernadero"
              title="Nombre descriptivo para identificar esta estación; por ejemplo, Estación del invernadero."
              className="h-9 rounded-md border border-border bg-background px-3 text-xs"
            />
            <input
              name="device_uid"
              required
              pattern="[0-9A-Fa-f]{2}(:[0-9A-Fa-f]{2}){5}"
              title="Dirección MAC del ESP32 en seis pares hexadecimales; por ejemplo, AA:BB:CC:DD:EE:FF."
              defaultValue={module.device_uid ?? ""}
              aria-label="Dirección MAC"
              placeholder="AA:BB:CC:DD:EE:FF"
              className="h-9 rounded-md border border-border bg-background px-3 font-mono text-xs uppercase"
            />
            <input
              name="location_detail"
              maxLength={255}
              defaultValue={module.location_detail ?? ""}
              aria-label="Ubicación"
              placeholder="Ej. Invernadero, mesa norte"
              title="Ubicación física o referencia para encontrar la estación; por ejemplo, Invernadero, mesa norte."
              className="h-9 rounded-md border border-border bg-background px-3 text-xs sm:col-span-2"
            />
            <button type="submit" disabled={busy} className="h-9 rounded-md border border-border px-3 text-xs font-semibold text-primary disabled:opacity-60">
              Guardar estación
            </button>
            <button type="button" disabled={busy} onClick={deleteStation} className="h-9 rounded-md border border-border px-3 text-xs font-semibold text-danger disabled:opacity-60">
              Eliminar estación
            </button>
          </form>
        ) : (
          <ModuleStationCreateForm moduleId={module.id_modulo} />
        )}

        <div className="grid gap-2">
          <p className="text-caption font-semibold text-text">Sensores · {module.sensores.length}</p>
          {module.sensores.map((sensor) => (
            <form key={sensor.id_sensor} onSubmit={(event) => submitSensor(event, sensor.id_sensor)} className="grid gap-2 rounded-md border border-border p-3 sm:grid-cols-[1fr_1fr_auto_auto]">
              <input name="tipo" required minLength={2} maxLength={50} defaultValue={sensor.tipo} aria-label="Tipo de sensor" className="h-9 rounded-md border border-border bg-background px-3 text-xs" />
              <input name="alias" maxLength={100} defaultValue={sensor.alias ?? ""} aria-label="Alias del sensor" placeholder="Alias" className="h-9 rounded-md border border-border bg-background px-3 text-xs" />
              <button type="submit" disabled={busy} className="h-9 rounded-md border border-border px-3 text-xs font-semibold text-primary disabled:opacity-60">Guardar</button>
              <button type="button" disabled={busy} onClick={() => deleteSensor(sensor.id_sensor)} className="h-9 rounded-md border border-border px-3 text-xs font-semibold text-danger disabled:opacity-60">Eliminar</button>
            </form>
          ))}
          <AddSensorForm moduleId={module.id_modulo} />
        </div>
        <button type="button" disabled={busy} onClick={deleteModule} className="h-9 justify-self-start rounded-md border border-danger px-3 text-xs font-semibold text-danger disabled:opacity-60">
          Eliminar módulo
        </button>
        {notice && <p role="status" className="text-caption text-text-muted">{notice}</p>}
      </div>
    </details>
  );
}
