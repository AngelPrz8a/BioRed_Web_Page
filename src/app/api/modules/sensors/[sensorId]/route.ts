import { NextResponse } from "next/server";
import { apiErrorResponse, readJsonObject } from "@/lib/server/api-response";
import { AuthError, deletePersonalSensor, updatePersonalSensor } from "@/lib/server/auth-store";
import { getSessionUser } from "@/lib/server/authorization";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ sensorId: string }> },
) {
  try {
    const user = await getSessionUser();
    if (!user) throw new AuthError("Inicia sesión para modificar sensores.", 401);
    const { sensorId } = await context.params;
    const id = Number(sensorId);
    if (!Number.isSafeInteger(id) || id < 1) throw new AuthError("Sensor no válido.", 400);
    const body = await readJsonObject(request);
    if (
      !Object.keys(body).length ||
      Object.keys(body).some((key) => !["tipo", "alias"].includes(key)) ||
      (body.tipo !== undefined &&
        (typeof body.tipo !== "string" ||
          body.tipo.trim().length < 2 ||
          body.tipo.trim().length > 50)) ||
      (body.alias !== undefined &&
        (typeof body.alias !== "string" || body.alias.length > 100))
    ) {
      throw new AuthError("La modificación contiene campos no válidos.", 400);
    }
    const sensor = await updatePersonalSensor(id, user, {
      tipo: typeof body.tipo === "string" ? body.tipo.trim() : undefined,
      alias: typeof body.alias === "string" ? body.alias : undefined,
    });
    return NextResponse.json({ sensor });
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ sensorId: string }> },
) {
  try {
    const user = await getSessionUser();
    if (!user) throw new AuthError("Inicia sesión para eliminar sensores.", 401);
    const { sensorId } = await context.params;
    const id = Number(sensorId);
    if (!Number.isSafeInteger(id) || id < 1) throw new AuthError("Sensor no válido.", 400);
    await deletePersonalSensor(id, user);
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
