import { NextResponse } from "next/server";
import {
  AuthError,
  createGovernanceLabel,
  listGovernanceLabels,
} from "@/lib/server/auth-store";
import { apiErrorResponse, readJsonObject } from "@/lib/server/api-response";
import { getSessionUser } from "@/lib/server/authorization";

export async function GET() {
  try {
    const actor = await getSessionUser();
    if (!actor) throw new AuthError("Inicia sesión para continuar.", 401);
    if (actor.rol_global !== "administrador") {
      throw new AuthError("Solo un administrador puede consultar etiquetas.", 403);
    }
    return NextResponse.json({ labels: await listGovernanceLabels() });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const actor = await getSessionUser();
    if (!actor) throw new AuthError("Inicia sesión para continuar.", 401);
    if (actor.rol_global !== "administrador") {
      throw new AuthError("Solo un administrador puede crear etiquetas.", 403);
    }
    const body = await readJsonObject(request);
    if (
      Object.keys(body).some((key) => key !== "nombre") ||
      typeof body.nombre !== "string"
    ) {
      throw new AuthError("Indica un nombre válido para la etiqueta.", 400);
    }
    const label = await createGovernanceLabel(body.nombre, actor);
    return NextResponse.json({ label }, { status: 201 });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
