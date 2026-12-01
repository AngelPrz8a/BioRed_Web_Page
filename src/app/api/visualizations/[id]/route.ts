import { NextResponse } from "next/server";
import { apiErrorResponse } from "@/lib/server/api-response";
import { AuthError, deletePersonalVisualization } from "@/lib/server/auth-store";
import { getSessionUser } from "@/lib/server/authorization";

export async function DELETE(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const user = await getSessionUser();
    if (!user) throw new AuthError("Inicia sesión para eliminar visualizaciones.", 401);
    const { id } = await context.params;
    const visualizationId = Number(id);
    if (!Number.isSafeInteger(visualizationId) || visualizationId < 1) {
      throw new AuthError("Visualización no válida.", 400);
    }
    await deletePersonalVisualization(visualizationId, user.id_usuario);
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
