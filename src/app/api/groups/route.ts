import { NextResponse } from "next/server";
import { apiErrorResponse, readJsonObject } from "@/lib/server/api-response";
import {
  AuthError,
  createGroupForAuthorizedUser,
  type GroupVisibility,
} from "@/lib/server/auth-store";
import { getSessionUser } from "@/lib/server/authorization";

const visibilities: GroupVisibility[] = ["publico", "privado"];

export async function POST(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) throw new AuthError("Inicia sesión para crear un grupo.", 401);
    if (user.rol_global !== "coordinador") {
      throw new AuthError("Solo un coordinador global puede crear grupos.", 403);
    }
    const body = await readJsonObject(request);
    if (
      Object.keys(body).some((key) => !["nombre", "descripcion", "visibilidad"].includes(key)) ||
      typeof body.nombre !== "string" ||
      body.descripcion !== undefined && typeof body.descripcion !== "string" ||
      !visibilities.includes(body.visibilidad as GroupVisibility)
    ) {
      throw new AuthError("Revisa el nombre, la descripción y la visibilidad del grupo.", 400);
    }
    const group = await createGroupForAuthorizedUser(
      {
        nombre: body.nombre,
        descripcion: body.descripcion ?? "",
        visibilidad: body.visibilidad as GroupVisibility,
      },
      user,
    );
    return NextResponse.json({ group }, { status: 201 });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
