import { NextResponse } from "next/server";
import { apiErrorResponse, readJsonObject } from "@/lib/server/api-response";
import {
  AuthError,
  deletePersonalModule,
  updatePersonalModule,
  type ModuleVisibility,
} from "@/lib/server/auth-store";
import { getSessionUser } from "@/lib/server/authorization";

const visibilities: ModuleVisibility[] = ["publico", "identificados", "grupo", "privado"];

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const user = await getSessionUser();
    if (!user) throw new AuthError("Inicia sesión para modificar un módulo.", 401);
    const { id } = await context.params;
    const moduleId = Number(id);
    if (!Number.isSafeInteger(moduleId) || moduleId < 1) throw new AuthError("Módulo no válido.", 400);
    const body = await readJsonObject(request);
    if (
      Object.keys(body).some((key) => !["nombre", "descripcion", "visibilidad", "id_grupo"].includes(key)) ||
      (body.nombre !== undefined &&
        (typeof body.nombre !== "string" ||
          body.nombre.trim().length < 3 ||
          body.nombre.trim().length > 100)) ||
      (body.descripcion !== undefined &&
        (typeof body.descripcion !== "string" || body.descripcion.length > 500)) ||
      (body.visibilidad !== undefined && !visibilities.includes(body.visibilidad as ModuleVisibility)) ||
      (body.id_grupo !== undefined && body.id_grupo !== null &&
        (!Number.isSafeInteger(body.id_grupo) || Number(body.id_grupo) < 1)) ||
      body.visibilidad === "grupo" && body.id_grupo === null
    ) {
      throw new AuthError("La modificación contiene campos no válidos.", 400);
    }
    const module = await updatePersonalModule(moduleId, user, {
      nombre: typeof body.nombre === "string" ? body.nombre.trim() : undefined,
      descripcion: typeof body.descripcion === "string" ? body.descripcion : undefined,
      visibilidad: body.visibilidad as ModuleVisibility | undefined,
      id_grupo: body.id_grupo as number | null | undefined,
    });
    return NextResponse.json({ module });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function DELETE(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const user = await getSessionUser();
    if (!user) throw new AuthError("Inicia sesión para eliminar un módulo.", 401);
    const { id } = await context.params;
    const moduleId = Number(id);
    if (!Number.isSafeInteger(moduleId) || moduleId < 1) throw new AuthError("Módulo no válido.", 400);
    await deletePersonalModule(moduleId, user);
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
