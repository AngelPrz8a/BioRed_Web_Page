"use client";

import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";

function responseMessage(body: unknown) {
  if (body && typeof body === "object" && "error" in body && typeof body.error === "string") {
    return body.error;
  }
  return "No se pudieron guardar los datos de la cuenta.";
}

export function ProfileForm({
  initialName,
  initialEmail,
}: {
  initialName: string;
  initialEmail: string;
}) {
  const router = useRouter();
  const [name, setName] = useState(initialName);
  const [email, setEmail] = useState(initialEmail);
  const [notice, setNotice] = useState<{ message: string; isError: boolean } | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setNotice(null);
    const nextName = name.trim();
    const nextEmail = email.trim().toLowerCase();
    try {
      const response = await fetch("/api/auth/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nombre: nextName, correo: nextEmail }),
      });
      const body: unknown = await response.json();
      if (!response.ok) throw new Error(responseMessage(body));
      setName(nextName);
      setEmail(nextEmail);
      setNotice({ message: "Los datos de tu cuenta se actualizaron.", isError: false });
      router.refresh();
    } catch (error) {
      setNotice({
        message: error instanceof Error ? error.message : "No se pudieron guardar los datos de la cuenta.",
        isError: true,
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="mt-4 flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="flex flex-col gap-1.5 text-caption font-semibold text-text">
          Nombre
          <input
            name="nombre"
            value={name}
            onChange={(event) => {
              setName(event.target.value);
              setNotice(null);
            }}
            required
            minLength={2}
            maxLength={100}
            autoComplete="name"
            className="h-10 rounded-md border border-border bg-surface px-3 text-xs font-normal text-text focus-visible:outline-primary"
          />
        </label>
        <label className="flex flex-col gap-1.5 text-caption font-semibold text-text">
          Correo electrónico
          <input
            name="correo"
            type="email"
            value={email}
            onChange={(event) => {
              setEmail(event.target.value);
              setNotice(null);
            }}
            required
            maxLength={150}
            autoComplete="email"
            className="h-10 rounded-md border border-border bg-surface px-3 text-xs font-normal text-text focus-visible:outline-primary"
          />
        </label>
      </div>
      <p className="text-caption text-text-muted">
        El correo actualizado también será el que uses para iniciar sesión.
      </p>
      <div>
        <button
          type="submit"
          disabled={busy}
          className="inline-flex min-h-9 items-center justify-center rounded-md bg-primary px-4 text-xs font-semibold text-white hover-bright disabled:cursor-wait disabled:opacity-60"
        >
          {busy ? "Guardando..." : "Guardar cambios"}
        </button>
        {notice && (
          <p
            role={notice.isError ? "alert" : "status"}
            className={`mt-2 text-caption ${notice.isError ? "text-warning" : "text-text-muted"}`}
          >
            {notice.message}
          </p>
        )}
      </div>
    </form>
  );
}
