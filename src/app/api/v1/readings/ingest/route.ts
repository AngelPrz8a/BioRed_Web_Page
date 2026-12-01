import { NextResponse } from "next/server";
import { IngestionError, ingestReading } from "@/lib/server/reading-ingestion";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const result = await ingestReading(request);
    return NextResponse.json({ data: result }, { status: 201 });
  } catch (error) {
    if (error instanceof IngestionError) {
      return NextResponse.json(
        {
          error: {
            code: error.code,
            message: error.message,
            ...(error.details === undefined ? {} : { details: error.details }),
          },
        },
        { status: error.status },
      );
    }

    console.error("No se pudo guardar una lectura ESP32.", error);
    return NextResponse.json(
      { error: { code: "INTERNAL_ERROR", message: "No se pudo guardar la lectura." } },
      { status: 500 },
    );
  }
}
