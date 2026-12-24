const crypto = require("node:crypto");
const { db, ensureSchema, hash, passwordHash, verifyPassword, setSessionCookie, clearSessionCookie, getUser, sendJson, readBody, cleanUser, assertSameOrigin } = require("../lib/server");

module.exports = async function handler(req, res) {
  try {
    await ensureSchema();
    const action = String(req.query.action || "");
    if (req.method === "GET" && action === "session") {
      const user = await getUser(req);
      return sendJson(res, 200, { user });
    }
    if (req.method !== "POST") return sendJson(res, 405, { error: "Método não permitido." });
    if (!assertSameOrigin(req)) return sendJson(res, 403, { error: "Origem da solicitação não autorizada." });
    const body = await readBody(req);
    if (action === "signup") {
      const email = String(body.email || "").trim().toLowerCase();
      const password = String(body.password || "");
      const fullName = String(body.fullName || "").trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return sendJson(res, 400, { error: "Informe um e-mail válido." });
      if (password.length < 8) return sendJson(res, 400, { error: "A senha precisa ter pelo menos 8 caracteres." });
      if (!fullName) return sendJson(res, 400, { error: "Informe seu nome completo." });
      const secret = passwordHash(password);
      const result = await db().query(
        "INSERT INTO app_users(email,password_hash,full_name,user_metadata) VALUES($1,$2,$3,$4::jsonb) RETURNING id,email,full_name,user_metadata",
        [email, secret.encoded, fullName, JSON.stringify({ full_name: fullName })]
      ).catch(err => { if (err.code === "23505") throw new Error("Este e-mail já possui cadastro. Entre na sua conta."); throw err; });
      const token = crypto.randomBytes(32).toString("base64url");
      await db().query("INSERT INTO app_sessions(token_hash,user_id,expires_at) VALUES($1,$2,now()+interval '30 days')", [hash(token), result.rows[0].id]);
      setSessionCookie(res, token);
      return sendJson(res, 201, { user: cleanUser(result.rows[0]) });
    }
    if (action === "login") {
      const email = String(body.email || "").trim().toLowerCase();
      const result = await db().query("SELECT id,email,password_hash,full_name,user_metadata FROM app_users WHERE email=$1", [email]);
      const user = result.rows[0];
      if (!user || !verifyPassword(String(body.password || ""), user.password_hash)) return sendJson(res, 401, { error: "E-mail ou senha incorretos." });
      const token = crypto.randomBytes(32).toString("base64url");
      await db().query("INSERT INTO app_sessions(token_hash,user_id,expires_at) VALUES($1,$2,now()+interval '30 days')", [hash(token), user.id]);
      setSessionCookie(res, token);
      return sendJson(res, 200, { user: cleanUser(user) });
    }
    if (action === "logout") {
      const token = req.headers.cookie?.split(";").map(x=>x.trim()).find(x=>x.startsWith("14bis_session="))?.slice("14bis_session=".length);
      if (token) await db().query("DELETE FROM app_sessions WHERE token_hash=$1", [hash(decodeURIComponent(token))]);
      clearSessionCookie(res);
      return sendJson(res, 200, { ok: true });
    }
    if (action === "update") {
      const user = await getUser(req);
      if (!user) return sendJson(res, 401, { error: "Sua sessão expirou. Entre novamente." });
      const fields = body.fields || {};
      if (fields.password && String(fields.password).length < 8) return sendJson(res, 400, { error: "A senha precisa ter pelo menos 8 caracteres." });
      const current = (await db().query("SELECT password_hash,full_name,user_metadata FROM app_users WHERE id=$1",[user.id])).rows[0];
      const nextHash = fields.password ? passwordHash(String(fields.password)).encoded : current.password_hash;
      const metadata = { ...(current.user_metadata || {}), ...(fields.data || {}) };
      const fullName = String(metadata.full_name || current.full_name || "");
      const updated = await db().query("UPDATE app_users SET password_hash=$2,full_name=$3,user_metadata=$4::jsonb,updated_at=now() WHERE id=$1 RETURNING id,email,full_name,user_metadata",[user.id,nextHash,fullName,JSON.stringify(metadata)]);
      return sendJson(res, 200, { user: cleanUser(updated.rows[0]) });
    }
    if (action === "recover") return sendJson(res, 501, { error: "A recuperação por e-mail ainda depende da configuração de um serviço de envio de mensagens. Entre em contato com o administrador para redefinir a senha." });
    return sendJson(res, 400, { error: "Ação de autenticação desconhecida." });
  } catch (err) {
    console.error("14BIS auth:", err);
    return sendJson(res, 500, { error: err.message || "Falha no serviço de autenticação." });
  }
};
