const { db, ensureSchema, sendJson } = require("../lib/server");

module.exports = async function handler(req, res) {
  if (req.method !== "GET") return sendJson(res, 405, { ok: false, error: "Método não permitido." });
  try {
    await ensureSchema();
    const result = await db().query("SELECT current_database() AS database, now() AS checked_at, (SELECT version FROM app_schema_migrations WHERE version = $1) AS erp_schema_version, (SELECT count(*)::int FROM information_schema.tables WHERE table_schema = $2 AND table_name LIKE $3) AS erp_tables", ["2026-12-28-erp-core-v1", "public", "erp_%"]);
    const row = result.rows[0];
    return sendJson(res, 200, { ok: true, database: "Neon PostgreSQL", checkedAt: row.checked_at, erpSchemaVersion: row.erp_schema_version, erpTables: row.erp_tables, migrationApplied: Boolean(row.erp_schema_version) && row.erp_tables >= 12 });
  } catch (error) {
    console.error("14BIS health:", error);
    return sendJson(res, 503, { ok: false, error: "Banco Neon indisponível ou migração ERP não concluída." });
  }
};
