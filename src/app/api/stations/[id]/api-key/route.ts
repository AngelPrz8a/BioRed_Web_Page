import { NextResponse } from "next/server";
import { apiErrorResponse } from "@/lib/server/api-response";
import { AuthError, rotatePersonalStationApiKey } from "@/lib/server/auth-store";
import { getSessionUser } from "@/lib/server/authorization";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const user = await getSessionUser();
    if (!user) throw new AuthError("Inicia sesión para administrar la estación.", 401);
    const { id } = await context.params;
    if (!/^[1-9]\d*$/.test(id) || !Number.isSafeInteger(Number(id))) {
      throw new AuthError("Identificador de estación inválido.", 400);
    }
    const result = await rotatePersonalStationApiKey(user.id_usuario, Number(id));
    return NextResponse.json({ api_key: result.apiKey });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
