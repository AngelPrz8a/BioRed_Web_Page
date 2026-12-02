import { NextResponse } from "next/server";
import { AuthError, updateOwnProfile } from "@/lib/server/auth-store";
import { apiErrorResponse, readJsonObject } from "@/lib/server/api-response";
import { getSessionUser } from "@/lib/server/authorization";

export async function PATCH(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) throw new AuthError("Inicia sesión para continuar.", 401);

    const body = await readJsonObject(request);
    if (
      Object.keys(body).some((key) => key !== "nombre" && key !== "correo") ||
      typeof body.nombre !== "string" ||
      typeof body.correo !== "string"
    ) {
      throw new AuthError("Indica un nombre y un correo electrónico válidos.", 400);
    }

    const updatedUser = await updateOwnProfile(user.id_usuario, {
      nombre: body.nombre,
      correo: body.correo,
    });
    return NextResponse.json({ user: updatedUser });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
