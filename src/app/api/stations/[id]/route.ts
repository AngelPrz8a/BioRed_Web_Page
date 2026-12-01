import { NextResponse } from "next/server";
import { apiErrorResponse, readJsonObject } from "@/lib/server/api-response";
import {
  AuthError,
  deletePersonalStation,
  updatePersonalStation,
} from "@/lib/server/auth-store";
import { getSessionUser } from "@/lib/server/authorization";

const deviceUidPattern = /^([0-9A-F]{2}:){5}[0-9A-F]{2}$/;

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const user = await getSessionUser();
    if (!user) throw new AuthError("Inicia sesión para modificar una estación.", 401);
    const { id } = await context.params;
    if (!/^[1-9]\d*$/.test(id) || !Number.isSafeInteger(Number(id))) {
      throw new AuthError("Identificador de estación inválido.", 400);
    }
    const body = await readJsonObject(request);
    if (
      !Object.keys(body).length ||
      Object.keys(body).some((key) => !["device_uid", "nombre", "location_detail"].includes(key)) ||
      (body.device_uid !== undefined &&
        (typeof body.device_uid !== "string" ||
          !deviceUidPattern.test(body.device_uid.trim().toUpperCase()))) ||
      (body.nombre !== undefined &&
        (typeof body.nombre !== "string" ||
          body.nombre.trim().length < 3 ||
          body.nombre.trim().length > 100)) ||
      (body.location_detail !== undefined &&
        (typeof body.location_detail !== "string" || body.location_detail.length > 255))
    ) {
      throw new AuthError("Revisa el nombre, la MAC y la ubicación de la estación.", 400);
    }
    const station = await updatePersonalStation(Number(id), user, {
      device_uid:
        typeof body.device_uid === "string" ? body.device_uid.trim().toUpperCase() : undefined,
      nombre: typeof body.nombre === "string" ? body.nombre.trim() : undefined,
      location_detail:
        typeof body.location_detail === "string" ? body.location_detail.trim() : undefined,
    });
    return NextResponse.json({ station });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function DELETE(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const user = await getSessionUser();
    if (!user) throw new AuthError("Inicia sesión para eliminar una estación.", 401);
    const { id } = await context.params;
    if (!/^[1-9]\d*$/.test(id) || !Number.isSafeInteger(Number(id))) {
      throw new AuthError("Identificador de estación inválido.", 400);
    }
    await deletePersonalStation(Number(id), user);
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
