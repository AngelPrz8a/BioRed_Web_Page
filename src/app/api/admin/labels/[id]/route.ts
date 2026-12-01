import { NextResponse } from "next/server";
import {
  AuthError,
  deleteGovernanceLabel,
  getGovernanceLabel,
  updateGovernanceLabel,
} from "@/lib/server/auth-store";
import { apiErrorResponse, readJsonObject } from "@/lib/server/api-response";
import { getSessionUser } from "@/lib/server/authorization";

const labelStates = ["activa", "inactiva"] as const;

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const actor = await getSessionUser();
    if (!actor) throw new AuthError("Inicia sesión para continuar.", 401);
    if (actor.rol_global !== "administrador") {
      throw new AuthError("Solo un administrador puede consultar etiquetas.", 403);
    }
    const { id } = await params;
    const labelId = Number(id);
    if (!Number.isSafeInteger(labelId) || labelId < 1) {
      throw new AuthError("El identificador de etiqueta no es válido.", 400);
    }
    return NextResponse.json({ label: await getGovernanceLabel(labelId) });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const actor = await getSessionUser();
    if (!actor) throw new AuthError("Inicia sesión para continuar.", 401);
    if (actor.rol_global !== "administrador") {
      throw new AuthError("Solo un administrador puede modificar etiquetas.", 403);
    }
    const { id } = await params;
    const labelId = Number(id);
    if (!Number.isSafeInteger(labelId) || labelId < 1) {
      throw new AuthError("El identificador de etiqueta no es válido.", 400);
    }
    const body = await readJsonObject(request);
    if (
      Object.keys(body).some((key) => key !== "nombre" && key !== "estado") ||
      (body.nombre !== undefined && typeof body.nombre !== "string") ||
      (body.estado !== undefined &&
        (typeof body.estado !== "string" ||
          !labelStates.includes(body.estado as (typeof labelStates)[number])))
    ) {
      throw new AuthError("El nombre o estado de la etiqueta no es válido.", 400);
    }
    const label = await updateGovernanceLabel(
      labelId,
      {
        ...(body.nombre !== undefined && { nombre: body.nombre as string }),
        ...(body.estado !== undefined && {
          estado: body.estado as (typeof labelStates)[number],
        }),
      },
      actor,
    );
    return NextResponse.json({ label });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const actor = await getSessionUser();
    if (!actor) throw new AuthError("Inicia sesión para continuar.", 401);
    if (actor.rol_global !== "administrador") {
      throw new AuthError("Solo un administrador puede eliminar etiquetas.", 403);
    }
    const { id } = await params;
    const labelId = Number(id);
    if (!Number.isSafeInteger(labelId) || labelId < 1) {
      throw new AuthError("El identificador de etiqueta no es válido.", 400);
    }
    const label = await deleteGovernanceLabel(labelId, actor);
    return NextResponse.json({ label });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
