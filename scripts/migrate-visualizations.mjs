import mysql from "mysql2/promise";

function mysqlConfig() {
  const host = process.env.MYSQL_HOST?.trim();
  const user = process.env.MYSQL_USER?.trim();
  const database = process.env.MYSQL_DATABASE?.trim();
  const password = process.env.MYSQL_PASSWORD;
  const port = Number(process.env.MYSQL_PORT ?? 3306);
  if (!host || !user || !database || password === undefined) {
    throw new Error("Configura MYSQL_HOST, MYSQL_USER, MYSQL_PASSWORD y MYSQL_DATABASE en .env.local.");
  }
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("MYSQL_PORT debe ser un puerto válido.");
  }
  return {
    host,
    port,
    user,
    password,
    database,
    charset: "utf8mb4",
    timezone: "Z",
    ssl: process.env.MYSQL_SSL === "true" ? { rejectUnauthorized: true } : undefined,
  };
}

async function main() {
  const connection = await mysql.createConnection(mysqlConfig());
  try {
    const [tableRows] = await connection.execute(
      `SELECT COUNT(*) AS found
       FROM information_schema.tables
       WHERE table_schema = DATABASE() AND table_name = 'visualizacion'`,
    );
    if (Number(tableRows[0]?.found) === 0) {
      throw new Error("No existe la tabla visualizacion; crea primero el esquema de BioRed.");
    }

    const [dedupeResult] = await connection.execute(
      `DELETE older
       FROM visualizacion AS older
       JOIN visualizacion AS newer
         ON newer.id_usuario = older.id_usuario
        AND newer.id_sensor = older.id_sensor
        AND (
          COALESCE(newer.fecha_modificacion, newer.fecha_creacion) >
            COALESCE(older.fecha_modificacion, older.fecha_creacion)
          OR (
            COALESCE(newer.fecha_modificacion, newer.fecha_creacion) =
              COALESCE(older.fecha_modificacion, older.fecha_creacion)
            AND newer.id_visualizacion > older.id_visualizacion
          )
        )`,
    );
    const [indexRows] = await connection.execute(
      `SELECT COUNT(*) AS found
       FROM information_schema.statistics
       WHERE table_schema = DATABASE()
         AND table_name = 'visualizacion'
         AND index_name = 'uq_visualizacion_usuario_sensor'`,
    );
    if (Number(indexRows[0]?.found) === 0) {
      await connection.query(
        `ALTER TABLE visualizacion
         ADD UNIQUE KEY uq_visualizacion_usuario_sensor (id_usuario, id_sensor)`,
      );
    }
    console.log(
      `Configuraciones duplicadas eliminadas: ${Number(dedupeResult.affectedRows ?? 0)}. ` +
      "Se garantiza una configuración por usuario y sensor.",
    );
  } finally {
    await connection.end();
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
