import { createHash, timingSafeEqual } from "node:crypto";
import type { PoolConnection, ResultSetHeader, RowDataPacket } from "mysql2/promise";
import { z } from "zod";
import { queryOne, withTransaction } from "@/lib/server/mysql";

const gasNames = ["CO2", "CO", "NH3", "ALCOHOL", "TOLUENE", "ACETONE"] as const;
const sensorModels = ["DHT22", "LDR", "MQ135", "MAX9814"] as const;
const maxPpm = 99_999_999.99;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const deviceUidSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^([0-9A-F]{2}:){5}[0-9A-F]{2}$/, "device_uid invalido, ejemplo 80:B5:4E:C7:50:94");

const dht22Schema = z
  .object({
    valid: z.boolean().default(false),
    temperature_c: z.number().nullable().default(null),
    humidity_pct: z.number().nullable().default(null),
  })
  .superRefine((data, context) => {
    if (!data.valid) return;
    if (data.temperature_c === null || data.temperature_c < -40 || data.temperature_c > 80) {
      context.addIssue({
        code: "custom",
        path: ["temperature_c"],
        message: "Con valid=true la temperatura debe estar entre -40 y 80 C",
      });
    }
    if (data.humidity_pct === null || data.humidity_pct < 0 || data.humidity_pct > 100) {
      context.addIssue({
        code: "custom",
        path: ["humidity_pct"],
        message: "Con valid=true la humedad debe estar entre 0 y 100 %",
      });
    }
  });

const estimateSchema = z.object({
  gas: z.enum(gasNames),
  ppm: z.number().nullable(),
});

const mq135WarmSchema = z.object({
  warmed_up: z.literal(true),
  raw: z.number().int().min(0).max(4095),
  output_voltage: z.number().min(0).max(5.5),
  rs_kohm: z.number().min(0).max(99_999.999).nullable().default(null),
  alarm: z.boolean().nullable().default(null),
  estimates: z.array(estimateSchema).max(20).default([]),
});

const mq135Schema = z.preprocess(
  (value) => {
    if (!isRecord(value)) return value;
    if (value.warmed_up === false) return { warmed_up: false };
    return value.warmed_up === undefined ? { ...value, warmed_up: true } : value;
  },
  z.discriminatedUnion("warmed_up", [
    z.object({ warmed_up: z.literal(false) }),
    mq135WarmSchema,
  ]),
);

const ingestPayloadSchema = z
  .object({
    device_uid: deviceUidSchema,
    firmware_version: z.string().trim().max(20).nullable().default(null),
    uptime_s: z.number().int().min(0).nullable().default(null),
    dht22: dht22Schema.optional(),
    ldr: z.object({ raw: z.number().int().min(0).max(4095) }).optional(),
    mq135: mq135Schema.optional(),
    audio: z
      .object({
        valid: z.boolean().default(false),
        rms_mv: z.number().min(0).max(99_999.99),
        peak_to_peak_mv: z.number().min(0).max(99_999.99),
        offset_mv: z.number().min(0).max(99_999.9),
        sample_rate_hz: z.number().int().min(0).max(65_535),
      })
      .optional(),
  })
  .refine((payload) => payload.dht22 || payload.ldr || payload.mq135 || payload.audio, {
    message: "El envio no trae datos de ningun sensor",
  });

type IngestPayload = z.output<typeof ingestPayloadSchema>;
type GasName = (typeof gasNames)[number];
type SensorModel = (typeof sensorModels)[number];

type IngestPlan = {
  reading: { device_uptime_s: number | null; firmware_version: string | null };
  temperature?: { value_c: number | null; is_valid: boolean };
  humidity?: { value_pct: number | null; is_valid: boolean };
  light?: { raw_value: number };
  gas?: {
    raw_value: number;
    output_voltage: number;
    rs_kohm: number | null;
    alarm_triggered: boolean | null;
    estimates: { gas: GasName; ppm: number }[];
  };
  audio?: {
    rms_mv: number;
    peak_to_peak_mv: number;
    offset_mv: number;
    sample_rate_hz: number;
    is_valid: boolean;
  };
  discarded_estimates: number;
  required_models: SensorModel[];
};

type StationCredentials = RowDataPacket & {
  id_estacion: number;
  id_modulo: number;
  device_api_key_hash: string | null;
};

type SensorRow = RowDataPacket & { id_sensor: number; tipo: string };

export class IngestionError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code: string,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = "IngestionError";
  }
}

function planIngestion(payload: IngestPayload): IngestPlan {
  const plan: IngestPlan = {
    reading: {
      device_uptime_s: payload.uptime_s,
      firmware_version: payload.firmware_version,
    },
    discarded_estimates: 0,
    required_models: [],
  };

  if (payload.dht22) {
    const { valid, temperature_c, humidity_pct } = payload.dht22;
    plan.temperature = { value_c: valid ? temperature_c : null, is_valid: valid };
    plan.humidity = { value_pct: valid ? humidity_pct : null, is_valid: valid };
    plan.required_models.push("DHT22");
  }
  if (payload.ldr) {
    plan.light = { raw_value: payload.ldr.raw };
    plan.required_models.push("LDR");
  }
  if (payload.mq135?.warmed_up) {
    const estimates = payload.mq135.estimates.filter(
      (estimate): estimate is { gas: GasName; ppm: number } =>
        estimate.ppm !== null &&
        Number.isFinite(estimate.ppm) &&
        estimate.ppm >= 0 &&
        estimate.ppm <= maxPpm,
    );
    plan.discarded_estimates = payload.mq135.estimates.length - estimates.length;
    plan.gas = {
      raw_value: payload.mq135.raw,
      output_voltage: payload.mq135.output_voltage,
      rs_kohm: payload.mq135.rs_kohm,
      alarm_triggered: payload.mq135.alarm,
      estimates,
    };
    plan.required_models.push("MQ135");
  }
  if (payload.audio) {
    const { valid, ...values } = payload.audio;
    plan.audio = { ...values, is_valid: valid };
    plan.required_models.push("MAX9814");
  }
  return plan;
}

function isApiKeyValid(apiKey: string | null, storedHash: string | null) {
  if (!apiKey || !storedHash || !/^[a-f0-9]{64}$/i.test(storedHash)) return false;
  const expected = Buffer.from(storedHash, "hex");
  const actual = createHash("sha256").update(apiKey).digest();
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

function validationDetails(issues: z.ZodIssue[]) {
  return issues.map((issue) => ({
    path: issue.path.join("."),
    message: issue.message,
  }));
}

function savedSections(plan: IngestPlan) {
  return (["temperature", "humidity", "light", "gas", "audio"] as const).filter(
    (section) => plan[section] !== undefined,
  );
}

function requiredSensorId(sensorIds: Partial<Record<SensorModel, number>>, model: SensorModel) {
  const sensorId = sensorIds[model];
  if (sensorId === undefined) throw new Error(`No se resolvió el sensor ${model} requerido.`);
  return sensorId;
}

async function insertDetails(
  connection: PoolConnection,
  readingId: number,
  sensorIds: Partial<Record<SensorModel, number>>,
  plan: IngestPlan,
) {
  if (plan.temperature) {
    await connection.execute(
      `INSERT INTO temperature_readings (reading_id, sensor_id, value_c, is_valid)
       VALUES (?, ?, ?, ?)`,
      [readingId, requiredSensorId(sensorIds, "DHT22"), plan.temperature.value_c, plan.temperature.is_valid],
    );
  }
  if (plan.humidity) {
    await connection.execute(
      `INSERT INTO humidity_readings (reading_id, sensor_id, value_pct, is_valid)
       VALUES (?, ?, ?, ?)`,
      [readingId, requiredSensorId(sensorIds, "DHT22"), plan.humidity.value_pct, plan.humidity.is_valid],
    );
  }
  if (plan.light) {
    await connection.execute(
      "INSERT INTO light_readings (reading_id, sensor_id, raw_value) VALUES (?, ?, ?)",
      [readingId, requiredSensorId(sensorIds, "LDR"), plan.light.raw_value],
    );
  }
  if (plan.gas) {
    await connection.execute(
      `INSERT INTO gas_readings
        (reading_id, sensor_id, raw_value, output_voltage, rs_kohm, alarm_triggered)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        readingId,
        requiredSensorId(sensorIds, "MQ135"),
        plan.gas.raw_value,
        plan.gas.output_voltage,
        plan.gas.rs_kohm,
        plan.gas.alarm_triggered,
      ],
    );
    for (const estimate of plan.gas.estimates) {
      await connection.execute(
        "INSERT INTO gas_estimates (reading_id, gas, ppm) VALUES (?, ?, ?)",
        [readingId, estimate.gas, estimate.ppm],
      );
    }
  }
  if (plan.audio) {
    await connection.execute(
      `INSERT INTO audio_readings
        (reading_id, sensor_id, rms_mv, peak_to_peak_mv, offset_mv, sample_rate_hz, is_valid)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        readingId,
        requiredSensorId(sensorIds, "MAX9814"),
        plan.audio.rms_mv,
        plan.audio.peak_to_peak_mv,
        plan.audio.offset_mv,
        plan.audio.sample_rate_hz,
        plan.audio.is_valid,
      ],
    );
  }
}

export async function ingestReading(request: Request) {
  const declaredLength = Number(request.headers.get("content-length") ?? 0);
  if (declaredLength > 32_768) {
    throw new IngestionError("El cuerpo de la solicitud supera el tamaño permitido.", 413, "PAYLOAD_TOO_LARGE");
  }
  const contentType = request.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase();
  if (contentType !== "application/json") {
    throw new IngestionError("El contenido debe enviarse como JSON.", 415, "UNSUPPORTED_MEDIA_TYPE");
  }

  let text: string;
  try {
    text = await request.text();
  } catch {
    throw new IngestionError("No se pudo leer el cuerpo de la solicitud.", 400, "INVALID_JSON");
  }
  if (Buffer.byteLength(text, "utf8") > 32_768) {
    throw new IngestionError("El cuerpo de la solicitud supera el tamaño permitido.", 413, "PAYLOAD_TOO_LARGE");
  }

  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    throw new IngestionError("El cuerpo de la solicitud no es JSON válido.", 400, "INVALID_JSON");
  }
  if (!isRecord(body) || typeof body.device_uid !== "string") {
    throw new IngestionError("El envio no trae device_uid.", 400, "VALIDATION_ERROR");
  }

  const uidResult = deviceUidSchema.safeParse(body.device_uid);
  if (!uidResult.success) {
    throw new IngestionError("device_uid invalido.", 400, "VALIDATION_ERROR", validationDetails(uidResult.error.issues));
  }
  const deviceUid = uidResult.data;
  const station = await queryOne<StationCredentials>(
    `SELECT id_estacion, id_modulo, device_api_key_hash
     FROM estaciones WHERE device_uid = ?`,
    [deviceUid],
  );
  if (!station) {
    throw new IngestionError(`Estacion no registrada: ${deviceUid}`, 422, "STATION_NOT_REGISTERED");
  }
  if (!isApiKeyValid(request.headers.get("x-api-key"), station.device_api_key_hash)) {
    throw new IngestionError("Clave de dispositivo inválida.", 401, "INVALID_API_KEY");
  }

  const parsed = ingestPayloadSchema.safeParse(body);
  if (!parsed.success) {
    throw new IngestionError(
      "El cuerpo de la solicitud no cumple el contrato de ingesta.",
      400,
      "VALIDATION_ERROR",
      validationDetails(parsed.error.issues),
    );
  }
  const plan = planIngestion(parsed.data);

  return withTransaction(async (connection) => {
    const lockedStation = await stationForUpdate(connection, station.id_estacion);
    if (!lockedStation) {
      throw new IngestionError("La estación ya no está registrada.", 422, "STATION_NOT_REGISTERED");
    }
    if (!isApiKeyValid(request.headers.get("x-api-key"), lockedStation.device_api_key_hash)) {
      throw new IngestionError("Clave de dispositivo inválida.", 401, "INVALID_API_KEY");
    }

    const sensorIds: Partial<Record<SensorModel, number>> = {};
    if (plan.required_models.length > 0) {
      const placeholders = plan.required_models.map(() => "?").join(", ");
      const [sensors] = await connection.execute<SensorRow[]>(
        `SELECT id_sensor, tipo FROM sensores
         WHERE id_modulo = ? AND tipo IN (${placeholders})
         ORDER BY id_sensor FOR UPDATE`,
        [lockedStation.id_modulo, ...plan.required_models],
      );
      for (const model of plan.required_models) {
        const matches = sensors.filter((sensor) => sensor.tipo === model);
        if (matches.length !== 1) {
          const reason = matches.length === 0 ? "No hay" : "Hay más de un";
          throw new IngestionError(
            `${reason} sensor ${model} registrado en la estación.`,
            422,
            "SENSOR_CONFIGURATION_INVALID",
          );
        }
        sensorIds[model] = matches[0]!.id_sensor;
      }
    }

    const [insertResult] = await connection.execute<ResultSetHeader>(
      `INSERT INTO readings (station_id, received_at, device_uptime_s, firmware_version)
       VALUES (?, UTC_TIMESTAMP(), ?, ?)`,
      [lockedStation.id_estacion, plan.reading.device_uptime_s, plan.reading.firmware_version],
    );
    await insertDetails(connection, insertResult.insertId, sensorIds, plan);
    const [timestampRows] = await connection.execute<
      (RowDataPacket & { received_at: string })[]
    >(
      `SELECT DATE_FORMAT(received_at, '%Y-%m-%dT%H:%i:%s.000Z') AS received_at
       FROM readings WHERE id = ?`,
      [insertResult.insertId],
    );
    const receivedAt = timestampRows[0]?.received_at;
    if (!receivedAt) throw new Error("No se pudo recuperar la fecha de la lectura recién guardada.");

    return {
      reading_id: insertResult.insertId,
      station_id: lockedStation.id_estacion,
      received_at: receivedAt,
      saved: savedSections(plan),
      discarded_estimates: plan.discarded_estimates,
    };
  });
}

async function stationForUpdate(connection: PoolConnection, stationId: number) {
  const [rows] = await connection.execute<StationCredentials[]>(
    `SELECT id_estacion, id_modulo, device_api_key_hash
     FROM estaciones WHERE id_estacion = ? FOR UPDATE`,
    [stationId],
  );
  return rows[0] ?? null;
}
