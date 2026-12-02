import { NextResponse } from "next/server";
import { apiErrorResponse, readJsonObject } from "@/lib/server/api-response";
import {
  AuthError,
  listPersonalVisualizations,
  savePersonalVisualization,
} from "@/lib/server/auth-store";
import { getSessionUser } from "@/lib/server/authorization";

export async function GET() {
  try {
    const user = await getSessionUser();
    if (!user) throw new AuthError("Inicia sesión para consultar tus visualizaciones.", 401);
    return NextResponse.json({ visualizations: await listPersonalVisualizations(user.id_usuario) });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) throw new AuthError("Inicia sesión para guardar una configuración.", 401);
    const body = await readJsonObject(request);
    const sensorId = Number(body.id_sensor);
    if (
      Object.keys(body).some((key) => !["id_sensor", "tipo", "configuracion"].includes(key)) ||
      !Number.isSafeInteger(sensorId) ||
      sensorId < 1 ||
      typeof body.tipo !== "string" ||
      !["línea", "barra", "área"].includes(body.tipo)
    ) {
      throw new AuthError("Selecciona un sensor y un tipo de visualización válidos.", 400);
    }
    const rawConfiguration = body.configuracion ?? { rango: "24h" };
    if (
      !rawConfiguration ||
      typeof rawConfiguration !== "object" ||
      Array.isArray(rawConfiguration) ||
      Object.keys(rawConfiguration).some((key) => key !== "rango")
    ) {
      throw new AuthError("Selecciona un rango de visualización válido.", 400);
    }
    const range = "rango" in rawConfiguration ? rawConfiguration.rango : "24h";
    if (range !== "24h" && range !== "7d" && range !== "30d") {
      throw new AuthError("Selecciona un rango de visualización válido.", 400);
    }
    const visualization = await savePersonalVisualization(user.id_usuario, {
      id_sensor: sensorId,
      tipo: body.tipo,
      configuracion: { rango: range },
    });
    return NextResponse.json({ visualization });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
