import { NextResponse } from "next/server";
import { apiErrorResponse, readJsonObject } from "@/lib/server/api-response";
import { AuthError, createModuleStation } from "@/lib/server/auth-store";
import { getSessionUser } from "@/lib/server/authorization";

const deviceUidPattern = /^([0-9A-F]{2}:){5}[0-9A-F]{2}$/;

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const user = await getSessionUser();
    if (!user) throw new AuthError("Inicia sesión para registrar una estación.", 401);
    const { id } = await context.params;
    if (!/^[1-9]\d*$/.test(id) || !Number.isSafeInteger(Number(id))) {
      throw new AuthError("Módulo no válido.", 400);
    }
    const body = await readJsonObject(request);
    if (
      Object.keys(body).some((key) => !["device_uid", "nombre", "location_detail"].includes(key)) ||
      typeof body.device_uid !== "string" ||
      !deviceUidPattern.test(body.device_uid.trim().toUpperCase()) ||
      typeof body.nombre !== "string" ||
      body.nombre.trim().length < 3 ||
      body.nombre.trim().length > 100 ||
      (body.location_detail !== undefined &&
        (typeof body.location_detail !== "string" || body.location_detail.length > 255))
    ) {
      throw new AuthError("Revisa el nombre, la MAC y la ubicación de la estación.", 400);
    }
    const result = await createModuleStation(Number(id), user, {
      device_uid: body.device_uid.trim().toUpperCase(),
      nombre: body.nombre.trim(),
      location_detail:
        typeof body.location_detail === "string" ? body.location_detail.trim() : undefined,
    });
    return NextResponse.json(
      { station: result.station, api_key: result.apiKey },
      { status: 201 },
    );
  } catch (error) {
    return apiErrorResponse(error);
  }
}
