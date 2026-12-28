const { Pool } = require("pg");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");

const TABLES = new Set([
  "purchases","complaint_cases","watch_terms","intelligence_signals","occurrences",
  "sync_tombstones","account_backups","user_profiles","companies","radar_preferences",
  "radar_alerts","radar_scan_runs","credit_wallets","credit_ledger","user_subscriptions",
  "subscription_events","subscription_plans","client_companies"
]);
const GLOBAL_READ_ONLY = new Set(["subscription_plans"]);
let pool;
let schemaReady;

function db() {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL não está configurada no serviço de hospedagem.");
  if (!pool) {
    const connectionString = process.env.DATABASE_URL.replace(/([?&])sslmode=require(?=(&|$))/i, "$1sslmode=verify-full");
    pool = new Pool({
    connectionString,
    max: 5,
    idleTimeoutMillis: 10000,
    connectionTimeoutMillis: 10000
    });
  }
  return pool;
}
async function ensureSchema() {
  if (!schemaReady) schemaReady = (async () => {
    await db().query(`
      CREATE TABLE IF NOT EXISTS app_users (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        email text NOT NULL UNIQUE,
        password_hash text NOT NULL,
        full_name text,
        user_metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE TABLE IF NOT EXISTS app_sessions (
        token_hash text PRIMARY KEY,
        user_id uuid NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,
        expires_at timestamptz NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE INDEX IF NOT EXISTS app_sessions_user_idx ON app_sessions(user_id);
      CREATE TABLE IF NOT EXISTS app_password_resets (
        token_hash text PRIMARY KEY,
        user_id uuid NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,
        expires_at timestamptz NOT NULL,
        used_at timestamptz,
        created_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE INDEX IF NOT EXISTS app_password_resets_user_idx ON app_password_resets(user_id);
      CREATE TABLE IF NOT EXISTS app_records (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        owner_id uuid NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,
        table_name text NOT NULL,
        record_key text NOT NULL,
        data jsonb NOT NULL DEFAULT '{}'::jsonb,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),
        UNIQUE(owner_id, table_name, record_key)
      );
      CREATE INDEX IF NOT EXISTS app_records_lookup_idx ON app_records(owner_id, table_name);
      CREATE TABLE IF NOT EXISTS app_files (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        owner_id uuid NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,
        bucket text NOT NULL,
        path text NOT NULL,
        content_type text NOT NULL,
        file_data bytea NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now(),
        UNIQUE(owner_id, bucket, path)
      );
    `);
    // Migração aditiva do núcleo ERP, versionada no repositório.
    // Usa CREATE TABLE/INDEX IF NOT EXISTS e preserva os dados legados.
    const migrationPath = path.join(process.cwd(), "database/migrations/2026-12-28-erp-core.sql");
    const migrationSql = fs.readFileSync(migrationPath, "utf8");
    await db().query(migrationSql);
  })().catch(err => { schemaReady = null; throw err; });
  return schemaReady;
}
function hash(value) { return crypto.createHash("sha256").update(value).digest("hex"); }
function passwordHash(password, salt = crypto.randomBytes(16).toString("hex")) {
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return { salt, derived, encoded: salt + ":" + derived };
}
function verifyPassword(password, encoded) {
  const [salt, expected] = String(encoded || "").split(":");
  if (!salt || !expected) return false;
  const actual = crypto.scryptSync(password, salt, 64);
  const wanted = Buffer.from(expected, "hex");
  return actual.length === wanted.length && crypto.timingSafeEqual(actual, wanted);
}
function cookieOptions() {
  return { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "Lax", path: "/", maxAge: 60 * 60 * 24 * 30 };
}
function setSessionCookie(res, token) {
  const value = "14bis_session=" + encodeURIComponent(token) + "; Path=/; HttpOnly; SameSite=Lax; Max-Age=2592000" + (process.env.NODE_ENV === "production" ? "; Secure" : "");
  res.setHeader("Set-Cookie", value);
}
function clearSessionCookie(res) {
  res.setHeader("Set-Cookie", "14bis_session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0" + (process.env.NODE_ENV === "production" ? "; Secure" : ""));
}
function readCookie(req, name) {
  const raw = req.headers.cookie || "";
  const item = raw.split(";").map(x => x.trim()).find(x => x.startsWith(name + "="));
  return item ? decodeURIComponent(item.slice(name.length + 1)) : "";
}
async function getUser(req) {
  await ensureSchema();
  const token = readCookie(req, "14bis_session");
  if (!token) return null;
  const result = await db().query(
    "SELECT u.id, u.email, u.full_name, u.user_metadata FROM app_sessions s JOIN app_users u ON u.id=s.user_id WHERE s.token_hash=$1 AND s.expires_at>now()",
    [hash(token)]
  );
  if (!result.rows[0]) return null;
  const row = result.rows[0];
  return { id: row.id, email: row.email, user_metadata: row.user_metadata || { full_name: row.full_name } };
}
function assertSameOrigin(req) {
  const origin = req.headers.origin;
  const host = req.headers.host;
  if (!origin || !host) return false;
  try { return new URL(origin).host.toLowerCase() === String(host).toLowerCase(); }
  catch { return false; }
}
function sendJson(res, status, body) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.end(JSON.stringify(body));
}
function readBody(req) {
  return new Promise((resolve, reject) => {
    let raw = "";
    req.on("data", chunk => { raw += chunk; if (raw.length > 8_000_000) reject(new Error("Requisição muito grande.")); });
    req.on("end", () => { try { resolve(raw ? JSON.parse(raw) : {}); } catch { reject(new Error("JSON inválido.")); } });
    req.on("error", reject);
  });
}
function cleanUser(row) {
  return { id: row.id, email: row.email, user_metadata: row.user_metadata || { full_name: row.full_name } };
}
module.exports = { db, ensureSchema, hash, passwordHash, verifyPassword, cookieOptions, setSessionCookie, clearSessionCookie, readCookie, getUser, sendJson, readBody, cleanUser, TABLES, GLOBAL_READ_ONLY, assertSameOrigin };
