import { NextResponse } from "next/server";
import {
  assignUserLabel,
  AuthError,
} from "@/lib/server/auth-store";
import { apiErrorResponse, readJsonObject } from "@/lib/server/api-response";
import { getSessionUser } from "@/lib/server/authorization";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const actor = await getSessionUser();
    if (!actor) throw new AuthError("Inicia sesión para continuar.", 401);
    if (actor.rol_global !== "administrador") {
      throw new AuthError("Solo un administrador puede asignar etiquetas.", 403);
    }
    const { id } = await params;
    const userId = Number(id);
    if (!Number.isSafeInteger(userId) || userId < 1) {
      throw new AuthError("El identificador de usuario no es válido.", 400);
    }
    const body = await readJsonObject(request);
    if (
      Object.keys(body).some((key) => key !== "id_etiqueta") ||
      typeof body.id_etiqueta !== "number" ||
      !Number.isSafeInteger(body.id_etiqueta) ||
      body.id_etiqueta < 1
    ) {
      throw new AuthError("El identificador de etiqueta no es válido.", 400);
    }
    const assignment = await assignUserLabel(userId, body.id_etiqueta, actor);
    return NextResponse.json({ assignment }, { status: 201 });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
