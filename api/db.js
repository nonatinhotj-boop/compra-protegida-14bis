const crypto = require("node:crypto");
const { db, ensureSchema, getUser, sendJson, readBody, TABLES, GLOBAL_READ_ONLY, assertSameOrigin } = require("../lib/server");
function matches(row, filters) {
  return (filters || []).every(f => {
    const value = row[f.column];
    if (f.op === "in") return Array.isArray(f.value) && f.value.map(String).includes(String(value));
    if (f.op === "neq") return String(value) !== String(f.value);
    if (f.op === "is") return f.value === null ? value == null : value === f.value;
    return String(value ?? "") === String(f.value ?? "");
  });
}
module.exports = async function handler(req, res) {
  try {
    await ensureSchema();
    if (req.method !== "POST") return sendJson(res, 405, { error: "Método não permitido." });
    if (!assertSameOrigin(req)) return sendJson(res, 403, { error: "Origem da solicitação não autorizada." });
    const user = await getUser(req);
    if (!user) return sendJson(res, 401, { error: "Sua sessão expirou. Entre novamente." });
    const body = await readBody(req);
    const table = String(body.table || "");
    const action = String(body.action || "");
    if (!TABLES.has(table)) return sendJson(res, 400, { error: "Tabela não autorizada." });
    if (GLOBAL_READ_ONLY.has(table)) {
      if (action !== "select") return sendJson(res, 403, { error: "Esta tabela é somente para consulta." });
      return sendJson(res, 200, { data: [], error: null });
    }
    const ownerColumn = table === "client_companies" ? "owner_user_id" : "user_id";
    const base = (await db().query("SELECT id, data, created_at, updated_at FROM app_records WHERE owner_id=$1 AND table_name=$2 ORDER BY created_at DESC", [user.id, table])).rows;
    let rows = base.map(r => ({ ...r.data, id: r.id, created_at: r.data.created_at || r.created_at, updated_at: r.data.updated_at || r.updated_at, [ownerColumn]: user.id }));
    const filters = (body.filters || []).filter(f => f.column !== "user_id" && f.column !== "owner_user_id");
    if (action === "select") {
      rows = rows.filter(r => matches(r, filters));
      for (const order of (body.orders || []).slice().reverse()) rows.sort((a,b)=>{const av=a[order.column],bv=b[order.column];const cmp=av==null?(bv==null?0:-1):bv==null?1:String(av).localeCompare(String(bv), "pt-BR", {numeric:true});return order.ascending===false?-cmp:cmp;});
      if (Number.isInteger(body.offset) && body.offset > 0) rows = rows.slice(body.offset);
      if (Number.isInteger(body.limit) && body.limit >= 0) rows = rows.slice(0, body.limit);
      if (Array.isArray(body.columns) && !body.columns.includes("*")) rows = rows.map(r => Object.fromEntries(body.columns.map(k=>[k,r[k]]).filter(([k])=>k in r)));
      if (body.single === "one") {
        if (!rows.length) return sendJson(res, 200, { data: null, error: null });
        if (rows.length > 1) return sendJson(res, 200, { data: null, error: { message: "A consulta retornou mais de um registro." } });
        return sendJson(res, 200, { data: rows[0], error: null });
      }
      return sendJson(res, 200, { data: rows, error: null });
    }
    if (action === "insert" || action === "upsert") {
      const input = Array.isArray(body.rows) ? body.rows : [body.rows || {}];
      const saved = [];
      for (const item of input) {
        const data = { ...item, [ownerColumn]: user.id };
        delete data.id;
        let recordKey = table === "sync_tombstones" ? (String(data.table_name || "") + "|" + String(data.client_id || "")) : table === "radar_alerts" ? String(data.fingerprint || crypto.randomUUID()) : String(data.client_id ?? data.term ?? data.record_key ?? (table === "user_profiles" || table === "radar_preferences" ? user.id : ""));
        if (!recordKey) recordKey = crypto.randomUUID();
        const existing = (await db().query("SELECT id,data,created_at,updated_at FROM app_records WHERE owner_id=$1 AND table_name=$2 AND record_key=$3",[user.id,table,recordKey])).rows[0];
        if (existing) {
          if (action === "insert") return sendJson(res, 409, { error: { message: "Registro já existe." } });
          const merged = { ...existing.data, ...data };
          const result = await db().query("UPDATE app_records SET data=$4::jsonb,updated_at=now() WHERE owner_id=$1 AND table_name=$2 AND record_key=$3 RETURNING id,data,created_at,updated_at",[user.id,table,recordKey,JSON.stringify(merged)]);
          saved.push({ ...result.rows[0].data, id: result.rows[0].id, created_at: result.rows[0].created_at, updated_at: result.rows[0].updated_at, [ownerColumn]: user.id });
        } else {
          const result = await db().query("INSERT INTO app_records(owner_id,table_name,record_key,data) VALUES($1,$2,$3,$4::jsonb) RETURNING id,data,created_at,updated_at",[user.id,table,recordKey,JSON.stringify(data)]);
          saved.push({ ...result.rows[0].data, id: result.rows[0].id, created_at: result.rows[0].created_at, updated_at: result.rows[0].updated_at, [ownerColumn]: user.id });
        }
      }
      return sendJson(res, 200, { data: body.returning ? (body.single === "one" ? saved[0] || null : saved) : null, error: null });
    }
    const targets = rows.filter(r => matches(r, filters));
    if (action === "delete") {
      for (const row of targets) await db().query("DELETE FROM app_records WHERE id=$1 AND owner_id=$2 AND table_name=$3",[row.id,user.id,table]);
      return sendJson(res, 200, { data: body.returning ? targets : null, error: null });
    }
    if (action === "update") {
      const patch = body.rows || {};
      const saved = [];
      for (const row of targets) {
        const merged = { ...row, ...patch, [ownerColumn]: user.id };
        delete merged.id; delete merged.created_at; delete merged.updated_at;
        const result = await db().query("UPDATE app_records SET data=$2::jsonb,updated_at=now() WHERE id=$1 AND owner_id=$3 RETURNING id,data,created_at,updated_at",[row.id,JSON.stringify(merged),user.id]);
        if (result.rows[0]) saved.push({ ...result.rows[0].data, id: result.rows[0].id, created_at: result.rows[0].created_at, updated_at: result.rows[0].updated_at, [ownerColumn]: user.id });
      }
      return sendJson(res, 200, { data: body.returning ? (body.single === "one" ? saved[0] || null : saved) : null, error: null });
    }
    return sendJson(res, 400, { error: "Operação não autorizada." });
  } catch (err) {
    console.error("14BIS database:", err);
    return sendJson(res, 500, { error: err.message || "Falha ao acessar o banco Neon." });
  }
};
