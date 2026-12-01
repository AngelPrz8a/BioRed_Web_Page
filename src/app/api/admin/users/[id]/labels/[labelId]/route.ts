import { NextResponse } from "next/server";
import {
  AuthError,
  removeUserLabel,
} from "@/lib/server/auth-store";
import { apiErrorResponse } from "@/lib/server/api-response";
import { getSessionUser } from "@/lib/server/authorization";

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string; labelId: string }> },
) {
  try {
    const actor = await getSessionUser();
    if (!actor) throw new AuthError("Inicia sesión para continuar.", 401);
    if (actor.rol_global !== "administrador") {
      throw new AuthError("Solo un administrador puede retirar etiquetas.", 403);
    }
    const { id, labelId } = await params;
    const userId = Number(id);
    const parsedLabelId = Number(labelId);
    if (
      !Number.isSafeInteger(userId) || userId < 1 ||
      !Number.isSafeInteger(parsedLabelId) || parsedLabelId < 1
    ) {
      throw new AuthError("El identificador de usuario o etiqueta no es válido.", 400);
    }
    const assignment = await removeUserLabel(userId, parsedLabelId, actor);
    return NextResponse.json({ assignment });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
