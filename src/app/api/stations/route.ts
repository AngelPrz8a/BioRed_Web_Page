import { NextResponse } from "next/server";
import { apiErrorResponse, readJsonObject } from "@/lib/server/api-response";
import { AuthError, createPersonalStation } from "@/lib/server/auth-store";
import { getSessionUser } from "@/lib/server/authorization";

const sensorModels = ["DHT22", "LDR", "MQ135", "MAX9814"] as const;
const deviceUidPattern = /^([0-9A-F]{2}:){5}[0-9A-F]{2}$/;

export async function POST(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) throw new AuthError("Inicia sesión para registrar una estación.", 401);
    const body = await readJsonObject(request);
    if (
      Object.keys(body).some(
        (key) => !["device_uid", "nombre", "location_detail", "sensores"].includes(key),
      ) ||
      typeof body.device_uid !== "string" ||
      !deviceUidPattern.test(body.device_uid.trim().toUpperCase()) ||
      typeof body.nombre !== "string" ||
      body.nombre.trim().length < 3 ||
      body.nombre.trim().length > 100 ||
      (body.location_detail !== undefined &&
        (typeof body.location_detail !== "string" || body.location_detail.length > 255)) ||
      body.sensores !== undefined &&
        (!Array.isArray(body.sensores) ||
          body.sensores.some(
            (sensor) => typeof sensor !== "string" || !sensorModels.includes(sensor as (typeof sensorModels)[number]),
          ) ||
          new Set(body.sensores).size !== body.sensores.length)
    ) {
      throw new AuthError("Revisa el nombre, la MAC, la ubicación y los sensores seleccionados.", 400);
    }

    const result = await createPersonalStation(user.id_usuario, {
      device_uid: body.device_uid.trim().toUpperCase(),
      nombre: body.nombre.trim(),
      location_detail:
        typeof body.location_detail === "string" ? body.location_detail.trim() : undefined,
      sensores: Array.isArray(body.sensores) ? body.sensores as string[] : [],
    });
    return NextResponse.json({ station: result.station, api_key: result.apiKey }, { status: 201 });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
