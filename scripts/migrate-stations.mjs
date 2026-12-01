import { readFile } from "node:fs/promises";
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

async function ensureColumn(connection, table, column, definition) {
  const [rows] = await connection.execute(
    `SELECT COUNT(*) AS found
     FROM information_schema.columns
     WHERE table_schema = DATABASE() AND table_name = ? AND column_name = ?`,
    [table, column],
  );
  if (Number(rows[0]?.found) === 0) {
    await connection.query(`ALTER TABLE \`${table}\` ADD COLUMN \`${column}\` ${definition}`);
  }
}

async function main() {
  const connection = await mysql.createConnection(mysqlConfig());
  try {
    await ensureColumn(connection, "modulos", "nombre", "VARCHAR(100) NOT NULL DEFAULT 'Módulo sin nombre'");
    await ensureColumn(connection, "modulos", "descripcion", "TEXT NULL");
    await ensureColumn(connection, "sensores", "alias", "VARCHAR(100) NULL");
    const schema = await readFile(new URL("../database/migrations/002-create-estaciones.sql", import.meta.url), "utf8");
    await connection.query(schema);
    console.log("Migración de estaciones aplicada correctamente.");
  } finally {
    await connection.end();
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
