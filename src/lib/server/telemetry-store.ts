import type { RowDataPacket } from "mysql2/promise";
import { queryRows } from "@/lib/server/mysql";

export const SENSOR_MODELS = ["DHT22", "LDR", "MQ135", "MAX9814"] as const;
export type SensorModel = (typeof SENSOR_MODELS)[number];

export type TelemetryPoint = {
  readingId: number;
  receivedAt: string;
  moduleId: number;
  sensorId: number;
  sensorType: SensorModel;
  metric: string;
  value: number | null;
  unit: string;
  isValid: boolean;
};

type TelemetryRow = RowDataPacket & {
  reading_id: number;
  received_at: string;
  module_id: number;
  sensor_id: number;
  sensor_type: SensorModel;
  metric: string;
  value: number | string | null;
  unit: string;
  is_valid: number;
};

type QueryOptions = {
  moduleId?: number;
  sensorType?: SensorModel;
  readingLimit?: number | null;
  publicOnly?: boolean;
  days?: 1 | 7 | 30;
};

const telemetryUnion = `
  SELECT r.reading_id, r.received_at, r.module_id,
         s.id_sensor AS sensor_id, s.tipo AS sensor_type,
         'Temperatura' AS metric, t.value_c AS value, '°C' AS unit, t.is_valid
  FROM recent_readings r
  JOIN temperature_readings t ON t.reading_id = r.reading_id
  JOIN sensores s ON s.id_sensor = t.sensor_id AND s.tipo = 'DHT22'
  UNION ALL
  SELECT r.reading_id, r.received_at, r.module_id,
         s.id_sensor, s.tipo, 'Humedad', h.value_pct, '%', h.is_valid
  FROM recent_readings r
  JOIN humidity_readings h ON h.reading_id = r.reading_id
  JOIN sensores s ON s.id_sensor = h.sensor_id AND s.tipo = 'DHT22'
  UNION ALL
  SELECT r.reading_id, r.received_at, r.module_id,
         s.id_sensor, s.tipo, 'Luz', l.percentage, '%', 1
  FROM recent_readings r
  JOIN light_readings l ON l.reading_id = r.reading_id
  JOIN sensores s ON s.id_sensor = l.sensor_id AND s.tipo = 'LDR'
  UNION ALL
  SELECT r.reading_id, r.received_at, r.module_id,
         s.id_sensor, s.tipo, 'Señal ADC', g.raw_value, 'ADC', 1
  FROM recent_readings r
  JOIN gas_readings g ON g.reading_id = r.reading_id
  JOIN sensores s ON s.id_sensor = g.sensor_id AND s.tipo = 'MQ135'
  UNION ALL
  SELECT r.reading_id, r.received_at, r.module_id,
         s.id_sensor, s.tipo, CONCAT(ge.gas, ' estimado'), ge.ppm, 'ppm', 1
  FROM recent_readings r
  JOIN gas_estimates ge ON ge.reading_id = r.reading_id
  JOIN gas_readings g ON g.reading_id = ge.reading_id
  JOIN sensores s ON s.id_sensor = g.sensor_id AND s.tipo = 'MQ135'
  UNION ALL
  SELECT r.reading_id, r.received_at, r.module_id,
         s.id_sensor, s.tipo, 'RMS', a.rms_mv, 'mV', a.is_valid
  FROM recent_readings r
  JOIN audio_readings a ON a.reading_id = r.reading_id
  JOIN sensores s ON s.id_sensor = a.sensor_id AND s.tipo = 'MAX9814'
  UNION ALL
  SELECT r.reading_id, r.received_at, r.module_id,
         s.id_sensor, s.tipo, 'Pico a pico', a.peak_to_peak_mv, 'mV', a.is_valid
  FROM recent_readings r
  JOIN audio_readings a ON a.reading_id = r.reading_id
  JOIN sensores s ON s.id_sensor = a.sensor_id AND s.tipo = 'MAX9814'
  UNION ALL
  SELECT r.reading_id, r.received_at, r.module_id,
         s.id_sensor, s.tipo, 'Offset', a.offset_mv, 'mV', a.is_valid
  FROM recent_readings r
  JOIN audio_readings a ON a.reading_id = r.reading_id
  JOIN sensores s ON s.id_sensor = a.sensor_id AND s.tipo = 'MAX9814'
`;

export async function listTelemetryPoints({
  moduleId,
  sensorType,
  readingLimit = 100,
  publicOnly = false,
  days = 30,
}: QueryOptions = {}): Promise<TelemetryPoint[]> {
  const clauses = [`r.received_at >= UTC_TIMESTAMP() - INTERVAL ${days} DAY`];
  const values: Array<number | string | null> = [];
  if (publicOnly) {
    clauses.push("m.visibilidad = 'publico'");
    clauses.push("(m.id_grupo IS NULL OR g.visibilidad = 'publico')");
  }
  if (moduleId !== undefined) {
    clauses.push("m.id_modulo = ?");
    values.push(moduleId);
  }
  if (sensorType) {
    clauses.push(
      "EXISTS (SELECT 1 FROM sensores filter_sensor WHERE filter_sensor.id_modulo = m.id_modulo AND filter_sensor.tipo = ?)",
    );
    values.push(sensorType);
  }
  const limit = readingLimit === null
    ? null
    : Math.max(1, Math.min(Math.trunc(readingLimit), 200));
  const readingsLimitClause = limit === null ? "" : "LIMIT ?";
  const pointsLimitClause = limit === null ? "" : "LIMIT 1500";

  const rows = await queryRows<TelemetryRow>(
    `WITH recent_readings AS (
       SELECT r.id AS reading_id,
              DATE_FORMAT(r.received_at, '%Y-%m-%dT%H:%i:%s.000Z') AS received_at,
              e.id_modulo AS module_id
       FROM readings r
       JOIN estaciones e ON e.id_estacion = r.station_id
       JOIN modulos m ON m.id_modulo = e.id_modulo
       LEFT JOIN grupos g ON g.id_grupo = m.id_grupo
       WHERE ${clauses.join(" AND ")}
       ORDER BY r.received_at DESC, r.id DESC
       ${readingsLimitClause}
     )
     SELECT * FROM (${telemetryUnion}) AS telemetry_points
     WHERE (? IS NULL OR sensor_type = ?)
     ORDER BY received_at DESC, reading_id DESC
     ${pointsLimitClause}`,
    [
      ...values,
      ...(limit === null ? [] : [limit]),
      sensorType ?? null,
      sensorType ?? null,
    ],
  );

  return rows.map((row) => ({
    readingId: row.reading_id,
    receivedAt: row.received_at,
    moduleId: row.module_id,
    sensorId: row.sensor_id,
    sensorType: row.sensor_type,
    metric: row.metric,
    value: row.value === null ? null : Number(row.value),
    unit: row.unit,
    isValid: Boolean(row.is_valid),
  }));
}

export async function getPublicTelemetrySummary() {
  const rows = await queryRows<
    RowDataPacket & {
      module_id: number;
      latest_received_at: string;
      reading_count: number;
    }
  >(
    `SELECT e.id_modulo AS module_id,
            DATE_FORMAT(MAX(r.received_at), '%Y-%m-%dT%H:%i:%s.000Z') AS latest_received_at,
            COUNT(*) AS reading_count
     FROM readings r
     JOIN estaciones e ON e.id_estacion = r.station_id
     JOIN modulos m ON m.id_modulo = e.id_modulo
     LEFT JOIN grupos g ON g.id_grupo = m.id_grupo
     WHERE m.visibilidad = 'publico'
       AND (m.id_grupo IS NULL OR g.visibilidad = 'publico')
       AND r.received_at >= UTC_TIMESTAMP() - INTERVAL 30 DAY
     GROUP BY e.id_modulo`,
  );
  return {
    totalReadings: rows.reduce((total, row) => total + Number(row.reading_count), 0),
    latestByModule: rows.map((row) => ({
      moduleId: row.module_id,
      receivedAt: row.latest_received_at,
      readingCount: Number(row.reading_count),
    })),
  };
}
