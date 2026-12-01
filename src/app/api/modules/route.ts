import { NextResponse } from "next/server";
import { apiErrorResponse, readJsonObject } from "@/lib/server/api-response";
import {
  AuthError,
  createPersonalModule,
  listPersonalModules,
  type ModuleVisibility,
} from "@/lib/server/auth-store";
import { getSessionUser } from "@/lib/server/authorization";

const visibilities: ModuleVisibility[] = ["publico", "identificados", "grupo", "privado"];

export async function GET() {
  try {
    const user = await getSessionUser();
    if (!user) throw new AuthError("Inicia sesión para consultar tus módulos.", 401);
    return NextResponse.json({ modules: await listPersonalModules(user.id_usuario) });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) throw new AuthError("Inicia sesión para crear un módulo.", 401);
    const body = await readJsonObject(request);
    if (
      Object.keys(body).some((key) => !["nombre", "descripcion", "visibilidad", "id_grupo"].includes(key)) ||
      typeof body.nombre !== "string" ||
      body.nombre.trim().length < 3 ||
      body.nombre.trim().length > 100 ||
      (body.descripcion !== undefined &&
        (typeof body.descripcion !== "string" || body.descripcion.length > 500)) ||
      (body.id_grupo !== undefined && (!Number.isSafeInteger(body.id_grupo) || Number(body.id_grupo) < 1)) ||
      !visibilities.includes(body.visibilidad as ModuleVisibility) ||
      body.visibilidad === "grupo" && body.id_grupo === undefined
    ) {
      throw new AuthError("Revisa el nombre, la descripción y la visibilidad del módulo.", 400);
    }
    const module = await createPersonalModule(user, {
      nombre: body.nombre.trim(),
      descripcion: typeof body.descripcion === "string" ? body.descripcion : undefined,
      visibilidad: body.visibilidad as ModuleVisibility,
      id_grupo: typeof body.id_grupo === "number" ? body.id_grupo : undefined,
    });
    return NextResponse.json({ module }, { status: 201 });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
