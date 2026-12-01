import { NextResponse } from "next/server";
import { apiErrorResponse, readJsonObject } from "@/lib/server/api-response";
import { addPersonalSensor, AuthError } from "@/lib/server/auth-store";
import { getSessionUser } from "@/lib/server/authorization";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const user = await getSessionUser();
    if (!user) throw new AuthError("Inicia sesión para agregar sensores.", 401);
    const { id } = await context.params;
    const moduleId = Number(id);
    if (!Number.isSafeInteger(moduleId) || moduleId < 1) throw new AuthError("Módulo no válido.", 400);
    const body = await readJsonObject(request);
    if (
      Object.keys(body).some((key) => !["tipo", "alias"].includes(key)) ||
      typeof body.tipo !== "string" ||
      body.tipo.trim().length < 2 ||
      body.tipo.trim().length > 50 ||
      body.alias !== undefined &&
        (typeof body.alias !== "string" || body.alias.length > 100)
    ) {
      throw new AuthError("Indica el tipo del sensor.", 400);
    }
    const sensor = await addPersonalSensor(moduleId, user, {
      tipo: body.tipo.trim(),
      alias: typeof body.alias === "string" ? body.alias : undefined,
    });
    return NextResponse.json({ sensor }, { status: 201 });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
