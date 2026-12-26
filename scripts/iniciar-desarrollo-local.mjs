import { spawn, spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { connect } from "node:net";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { setTimeout as wait } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { LOCAL_API_ORIGIN, LOCAL_APP_ORIGIN, LOCAL_FIELD_ORIGIN } from "../src/utils/irrigationAvailability.js";
import { build, createServer, preview } from "vite";

const frontend = fileURLToPath(new URL("../", import.meta.url));
const legacyBackend = resolve(frontend, "../backend-owners");
const backend = existsSync(join(legacyBackend, "package.json")) ? legacyBackend : resolve(frontend, "../backend");
const requireBackend = createRequire(join(backend, "package.json"));
const mysql = requireBackend("mysql2/promise");
const emailTrial = process.argv.includes("--prueba-correo");
const emailEnabled = emailTrial || process.argv.includes("--correo");
const trial = process.argv.includes("--prueba");
const restart = process.argv.includes("--reiniciar");
const fieldPwa = !emailTrial && !trial && process.argv.includes("--pwa");
const stateRoot = backend === legacyBackend ? "../../../../Labs/riegar-desarrollo-local" : ".riegar-local";
const state = resolve(frontend, stateRoot,
  emailTrial ? "verificacion-correo" : trial ? "verificacion" : "datos");
const datadir = join(state, "mysql");
const settingsPath = join(state, "acceso.json");
const initSql = join(state, "inicio.sql");
const mysqlLog = join(state, "mysql.log");
const mysqld = process.env.RIEGAR_MYSQLD || join(homedir(), "AppData", "Local", "RiegAR", "Restore",
  "MASTER-FINAL-oQhN1W", "mysql-8.4.11-winx64", "bin", "mysqld.exe");
const host = "127.0.0.1";
const port = emailTrial ? 33318 : trial ? 33317 : 33316;
const appOrigin = emailTrial ? "http://127.0.0.1:5284" : fieldPwa ? LOCAL_FIELD_ORIGIN : LOCAL_APP_ORIGIN;
const apiOrigin = emailTrial ? "http://127.0.0.1:4380" : LOCAL_API_ORIGIN;
const database = "riegar_desarrollo";
const user = "riegar_local";
const engineArgs = ["--no-defaults", "--basedir=" + dirname(dirname(mysqld)), "--datadir=" + datadir];
let engine, vite, previewServer, pool, api, settings, verifiedDatabase = false;

async function portInUse(port) {
  const socket = connect({ host, port });
  try {
    await once(socket, "connect");
    return true;
  } catch (error) {
    if (error.code !== "ECONNREFUSED") throw error;
    return false;
  } finally {
    socket.destroy();
  }
}

async function assertFreePort(port) {
  if (await portInUse(port)) {
    throw new Error(`El puerto ${port} ya está en uso. Cerrá la sesión local anterior.`);
  }
}

async function verifyDatabaseIdentity(connection) {
  const [[identity]] = await connection.query("SELECT @@datadir AS directory, DATABASE() AS schemaName");
  if (resolve(identity.directory) !== datadir || identity.schemaName !== database) {
    throw new Error("MySQL no corresponde a la base local de RiegAR.");
  }
}

async function shutdownLocalDatabase() {
  const connection = await mysql.createConnection({
    host, port, database, user: "root", password: settings.rootPassword, connectTimeout: 1500,
  });
  try {
    await verifyDatabaseIdentity(connection);
    await connection.query("SHUTDOWN");
  } finally {
    await connection.end();
  }
}

async function waitForDatabase() {
  for (let i = 0; i < 60; i++) {
    if (engine.exitCode !== null) break;
    let connection;
    try {
      connection = await mysql.createConnection({
        host, port, database, user, password: settings.password, connectTimeout: 1500,
      });
    } catch (error) {
      if (!["ECONNREFUSED", "ETIMEDOUT", "ER_ACCESS_DENIED_ERROR", "ER_BAD_DB_ERROR"].includes(error.code)) throw error;
      await wait(500);
      continue;
    }
    try {
      await verifyDatabaseIdentity(connection);
      return;
    } finally {
      await connection.end();
    }
  }
  throw new Error(`MySQL local no pudo arrancar. Revisá ${mysqlLog}.`);
}

async function start() {
  process.env.RIEGAR_VERIFY_REGISTRATION_EMAIL = String(emailEnabled);
  if (emailEnabled) {
    Object.assign(process.env, {
      RIEGAR_AUTH_FRONTEND_ORIGIN: appOrigin,
    });
    const { readRegistrationEmailConfig } = requireBackend("./src/services/registration-email.service");
    readRegistrationEmailConfig(process.env);
  }
  await Promise.all([Number(new URL(apiOrigin).port), Number(new URL(appOrigin).port)].map(assertFreePort));
  const databaseRunning = await portInUse(port);
  if (databaseRunning && !restart) {
    throw new Error(`El puerto ${port} ya está en uso. Cerrá la sesión anterior o ejecutá el lanzador con -Reiniciar.`);
  }
  if (!existsSync(mysqld)) throw new Error("No se encontró MySQL 8.4.11 del ensayo local.");
  const mysqlEnv = { ...process.env };
  delete mysqlEnv.BREVO_API_KEY;
  if (!existsSync(settingsPath)) {
    if (databaseRunning) throw new Error("No se pudo identificar el MySQL que ocupa el puerto con la configuración local de RiegAR.");
    mkdirSync(state, { recursive: true });
    const secret = () => randomBytes(32).toString("hex");
    writeFileSync(settingsPath, JSON.stringify({ password: secret(), rootPassword: secret(), jwt: secret() }), { flag: "wx", mode: 0o600 });
  }
  settings = JSON.parse(readFileSync(settingsPath, "utf8"));
  if (![settings.password, settings.rootPassword, settings.jwt].every(value => typeof value === "string" && /^[0-9a-f]{64}$/.test(value))) {
    throw new Error("El archivo de acceso de la base local es inválido.");
  }
  if (databaseRunning) {
    await shutdownLocalDatabase();
    for (let i = 0; i < 60 && await portInUse(port); i++) await wait(500);
    await assertFreePort(port);
    console.log("Se cerró la instancia de MySQL anterior de RiegAR.");
  }
  if (!existsSync(join(datadir, "mysql.ibd"))) {
    const result = spawnSync(mysqld, [...engineArgs, "--initialize-insecure", "--log-error=" + mysqlLog], { windowsHide: true, stdio: "ignore", env: mysqlEnv });
    if (result.status !== 0) throw new Error(`No se pudo inicializar MySQL local. Revisá ${mysqlLog}.`);
  }

  // La inicialización sin contraseña se ejecuta fuera de red. Antes de servir, configuramos las cuentas locales.
  writeFileSync(initSql, [
    `ALTER USER 'root'@'localhost' IDENTIFIED BY '${settings.rootPassword}';`,
    `CREATE DATABASE IF NOT EXISTS \`${database}\` CHARACTER SET utf8mb4;`,
    `CREATE USER IF NOT EXISTS '${user}'@'${host}' IDENTIFIED BY '${settings.password}';`,
    `GRANT ALL PRIVILEGES ON \`${database}\`.* TO '${user}'@'${host}';`,
    "",
  ].join("\n"), { mode: 0o600 });
  engine = spawn(mysqld, [...engineArgs, "--standalone", "--bind-address=" + host, "--port=" + port,
    "--mysqlx=OFF", "--skip-named-pipe", "--skip-shared-memory", "--skip-log-bin",
    "--log-error=" + mysqlLog, "--init-file=" + initSql], { windowsHide: true, stdio: "ignore", env: mysqlEnv });
  await once(engine, "spawn");
  await waitForDatabase();
  verifiedDatabase = true;
  rmSync(initSql, { force: true });

  Object.assign(process.env, {
    NODE_ENV: "development",
    DB_HOST: host, DB_PORT: String(port), DB_NAME: database, DB_USER: user, DB_PASSWORD: settings.password,
    DB_SSL: "false", JWT_SECRET: settings.jwt, CORS_ORIGIN: appOrigin,
    VITE_API_URL: apiOrigin, VITE_RIEGAR_LOCAL_V2: String(!emailTrial),
    VITE_RIEGAR_REAL_V2: "false", VITE_RIEGAR_V2_MOCK: "false", VITE_RIEGAR_LOCAL_PWA: String(fieldPwa),
  });
  pool = requireBackend("./src/config/knex");
  await pool.migrate.latest();
  const { createApp } = requireBackend("./src/app");
  api = createApp({
    staging: {
      origin: appOrigin, ready: () => pool.raw("SELECT 1"),
      log: () => {}, creationEnabled: !emailTrial, creationScope: "owners", fieldSync: !emailTrial, farmManagement: !emailTrial,
      weatherEnabled: !emailTrial,
    },
  }).listen(Number(new URL(apiOrigin).port), host);
  await once(api, "listening");
  delete process.env.BREVO_API_KEY;
  const webOptions = { host, port: Number(new URL(appOrigin).port), strictPort: true };
  if (fieldPwa) {
    const buildOptions = { root: frontend, mode: "campo-local",
      build: { outDir: "node_modules/.cache/riegar-campo", emptyOutDir: true } };
    process.env.NODE_ENV = "production";
    await build(buildOptions);
    previewServer = await preview({ ...buildOptions, preview: webOptions });
  } else {
    vite = await createServer({
      root: frontend, mode: "development",
      plugins: emailTrial ? [] : [{
        name: "riegar-localhost",
        configureServer(server) {
          const alias = `${host}:${new URL(appOrigin).port}`;
          server.middlewares.use((req, res, next) => {
            if (req.headers.host !== alias) return next();
            const { pathname, search } = new URL(req.url, appOrigin);
            res.writeHead(307, { Location: `${appOrigin}${pathname}${search}` }).end();
          });
        },
      }],
      server: webOptions,
    });
    await vite.listen();
  }
  console.log(`RiegAR local listo. Abrí ${appOrigin}${emailTrial ? "/registro" : ""}`);
  if (emailEnabled) console.log("Confirmación de correo y recuperación de contraseña disponibles en este arranque.");
  console.log(`El historial se conserva en la base MySQL de ${state}.`);
}

let closing;
function stop() {
  closing ??= (async () => {
    await vite?.close();
    if (previewServer?.httpServer.listening) await new Promise(resolveClose => previewServer.httpServer.close(resolveClose));
    if (api?.listening) await new Promise(resolveClose => api.close(resolveClose));
    await pool?.destroy();
    if (engine?.pid && engine.exitCode === null) {
      const exited = once(engine, "exit");
      try {
        if (verifiedDatabase) {
          await shutdownLocalDatabase();
        } else {
          engine.kill();
        }
      } catch {
        engine.kill();
      }
      await exited;
    }
    if (engine) rmSync(initSql, { force: true });
  })();
  return closing;
}

try {
  await start();
  process.once("SIGINT", stop);
  process.once("SIGTERM", stop);
} catch (error) {
  console.error(error.code || error.message);
  process.exitCode = 1;
  await stop();
}
