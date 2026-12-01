import { readFile } from "node:fs/promises";
import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";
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
  if (process.env.MYSQL_SSL && !["true", "false"].includes(process.env.MYSQL_SSL)) {
    throw new Error("MYSQL_SSL solo acepta true o false.");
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

async function loadSqlFile(name, url) {
  const contents = await readFile(url, "utf8");
  const statements = contents
    .split(/;\s*(?:\r?\n|$)/)
    .map((statement) => statement.trim())
    .filter(Boolean);
  if (statements.length === 0) {
    throw new Error(`${name} no contiene instrucciones SQL.`);
  }
  return { name, statements };
}

async function main() {
  if (!stdin.isTTY) {
    throw new Error("Ejecuta este comando desde una terminal interactiva.");
  }

  const config = mysqlConfig();
  if (["mysql", "information_schema", "performance_schema", "sys"].includes(config.database.toLowerCase())) {
    throw new Error("No se permite reiniciar una base de datos del sistema.");
  }

  const files = await Promise.all([
    loadSqlFile("schema.sql", new URL("../database/schema.sql", import.meta.url)),
    loadSqlFile("views-events.sql", new URL("../database/views-events.sql", import.meta.url)),
  ]);
  const connection = await mysql.createConnection(config);
  const prompt = createInterface({ input: stdin, output: stdout });

  try {
    const [rows] = await connection.query(
      "SELECT DATABASE() AS database_name, VERSION() AS server_version",
    );
    const databaseName = rows[0]?.database_name;
    if (databaseName !== config.database) {
      throw new Error("La base seleccionada no coincide con MYSQL_DATABASE.");
    }

    const [objectRows] = await connection.execute(
      `SELECT
         SUM(TABLE_TYPE = 'BASE TABLE') AS table_count,
         SUM(TABLE_TYPE = 'VIEW') AS view_count
       FROM information_schema.tables
       WHERE table_schema = DATABASE()`,
    );

    stdout.write(`Base destino: ${databaseName}\n`);
    stdout.write(`Servidor MySQL: ${rows[0].server_version}\n`);
    stdout.write(
      `Objetos actuales: ${Number(objectRows[0]?.table_count ?? 0)} tablas, ` +
      `${Number(objectRows[0]?.view_count ?? 0)} vistas.\n`,
    );
    stdout.write("ATENCIÓN: el esquema.sql borra los datos y vuelve a crear las tablas de BioRed.\n");

    const databaseConfirmation = (
      await prompt.question("Escribe el nombre exacto de la base destino: ")
    ).trim();
    if (databaseConfirmation !== databaseName) {
      throw new Error("La confirmación de la base no coincide. No se aplicaron cambios.");
    }

    const resetConfirmation = (
      await prompt.question(`Para borrar todo y continuar, escribe BORRAR ${databaseName}: `)
    ).trim();
    if (resetConfirmation !== `BORRAR ${databaseName}`) {
      throw new Error("La confirmación de borrado no coincide. No se aplicaron cambios.");
    }

    for (const file of files) {
      stdout.write(`Aplicando ${file.name} (${file.statements.length} instrucciones)...\n`);
      for (const [index, statement] of file.statements.entries()) {
        try {
          await connection.query(statement);
        } catch (error) {
          const detail = error instanceof Error ? error.message : String(error);
          throw new Error(
            `Falló ${file.name}, instrucción ${index + 1}: ${detail}. ` +
            "El reinicio puede haber quedado incompleto.",
          );
        }
      }
      stdout.write(`Aplicado ${file.name}.\n`);
    }

    const [schedulerRows] = await connection.query(
      "SELECT @@GLOBAL.event_scheduler AS event_scheduler",
    );
    if (schedulerRows[0]?.event_scheduler !== "ON") {
      stdout.write(
        "Aviso: el evento de caducidad está creado, pero event_scheduler no está activo en MySQL.\n",
      );
    }
    stdout.write("Esquema de BioRed creado correctamente.\n");
  } finally {
    prompt.close();
    await connection.end();
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
