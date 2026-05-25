import fs from "fs";
import path from "path";
import mysql from "mysql2/promise";

require("../config/loadEnv");

async function main() {
  const serverDir = path.join(__dirname, "..");
  const envFile = path.join(serverDir, ".env");
  if (!fs.existsSync(envFile) && !fs.existsSync(exampleFile)) {
    console.error("Missing server/.env.");
    console.error("Create server/.env.");
    process.exit(1);
  }

  const host = process.env.DB_HOST || "127.0.0.1";
  const port = Number(process.env.DB_PORT);
  const user = process.env.DB_USER;
  const password = process.env.DB_PASSWORD ?? "";
  const dbName = process.env.DB_NAME;

  const conn = await mysql.createConnection({
    host,
    port,
    user,
    password,
    multipleStatements: true,
  });

  await conn.query(`CREATE DATABASE IF NOT EXISTS \`${dbName}\``);
  await conn.query(`USE \`${dbName}\``);

  const schemaPath = path.join(__dirname, "..", "db", "schema.sql");
  const schema = fs.readFileSync(schemaPath, "utf8");
  const statements = schema
    .split(/;\s*\n/g)
    .map((s) => s.trim())
    .filter(Boolean);

  for (const stmt of statements) {
    try {
      await conn.query(stmt);
    } catch (e) {
      if (e && e.code === "ER_DUP_KEYNAME") continue;
      throw e;
    }
  }

  console.log(`Database "${dbName}" ready (tables created).`);
  await conn.end();
}

main().catch((e) => {
  if (e.code === "ER_ACCESS_DENIED_ERROR") {
    console.error("\nMySQL access denied (wrong user/password or host).\n");
  } else {
    console.error(e.message || e);
  }
  process.exit(1);
});
