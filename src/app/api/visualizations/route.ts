import { NextResponse } from "next/server";
import { apiErrorResponse, readJsonObject } from "@/lib/server/api-response";
import {
  AuthError,
  createPersonalVisualization,
  listPersonalVisualizations,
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
    if (!user) throw new AuthError("Inicia sesión para crear una visualización.", 401);
    const body = await readJsonObject(request);
    const sensorId = Number(body.id_sensor);
    if (
      Object.keys(body).some((key) => !["id_sensor", "tipo", "configuracion"].includes(key)) ||
      !Number.isSafeInteger(sensorId) ||
      sensorId < 1 ||
      typeof body.tipo !== "string"
    ) {
      throw new AuthError("Selecciona un sensor y un tipo de visualización válidos.", 400);
    }
    const visualization = await createPersonalVisualization(user.id_usuario, {
      id_sensor: sensorId,
      tipo: body.tipo,
      configuracion: body.configuracion ?? {},
    });
    return NextResponse.json({ visualization }, { status: 201 });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
