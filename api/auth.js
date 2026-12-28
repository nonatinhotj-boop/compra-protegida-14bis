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
    if (action === "recover") {
      const email = String(body.email || "").trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return sendJson(res, 400, { error: "Informe um e-mail válido." });
      const generic = { ok: true, message: "Se o e-mail estiver cadastrado, enviaremos as instruções de recuperação." };
      const account = (await db().query("SELECT id,email FROM app_users WHERE email=$1", [email])).rows[0];
      if (!account) return sendJson(res, 200, generic);
      if (!process.env.RESEND_API_KEY || !process.env.EMAIL_FROM) return sendJson(res, 503, { error: "A recuperação está pronta, mas falta configurar o serviço de envio de e-mail (RESEND_API_KEY e EMAIL_FROM) na hospedagem." });
      const rawToken = crypto.randomBytes(32).toString("base64url");
      await db().query("DELETE FROM app_password_resets WHERE user_id=$1 OR expires_at<now()", [account.id]);
      await db().query("INSERT INTO app_password_resets(token_hash,user_id,expires_at) VALUES($1,$2,now()+interval '30 minutes')", [hash(rawToken), account.id]);
      const base = String(process.env.APP_URL || req.headers.origin || "").replace(/\/$/, "");
      const resetUrl = base + "/?resetToken=" + encodeURIComponent(rawToken);
      const sent = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { "Authorization": "Bearer " + process.env.RESEND_API_KEY, "Content-Type": "application/json" },
        body: JSON.stringify({ from: process.env.EMAIL_FROM, to: [account.email], subject: "Recuperação de senha — 14BIS ERP", html: '<p>Recebemos uma solicitação para redefinir sua senha.</p><p><a href="' + resetUrl + '">Criar nova senha</a></p><p>O link expira em 30 minutos. Se não solicitou, ignore esta mensagem.</p>' })
      });
      if (!sent.ok) { await db().query("DELETE FROM app_password_resets WHERE token_hash=$1", [hash(rawToken)]); console.error("14BIS email provider:", await sent.text()); return sendJson(res, 502, { error: "Não foi possível enviar o e-mail de recuperação." }); }
      return sendJson(res, 200, generic);
    }
    if (action === "reset") {
      const token = String(body.token || ""), password = String(body.password || "");
      if (token.length < 30 || password.length < 8) return sendJson(res, 400, { error: "Link inválido ou senha com menos de 8 caracteres." });
      const reset = (await db().query("SELECT user_id FROM app_password_resets WHERE token_hash=$1 AND expires_at>now() AND used_at IS NULL", [hash(token)])).rows[0];
      if (!reset) return sendJson(res, 400, { error: "Link de recuperação inválido ou expirado. Solicite outro." });
      const encoded = passwordHash(password).encoded;
      const resetClient = await db().connect();
      try {
        await resetClient.query("BEGIN");
        await resetClient.query("UPDATE app_users SET password_hash=$2,updated_at=now() WHERE id=$1", [reset.user_id, encoded]);
        await resetClient.query("UPDATE app_password_resets SET used_at=now() WHERE token_hash=$1", [hash(token)]);
        await resetClient.query("DELETE FROM app_sessions WHERE user_id=$1", [reset.user_id]);
        await resetClient.query("COMMIT");
      } catch (error) {
        await resetClient.query("ROLLBACK");
        throw error;
      } finally { resetClient.release(); }
      return sendJson(res, 200, { ok: true, message: "Senha redefinida. Entre novamente." });
    }
    return sendJson(res, 400, { error: "Ação de autenticação desconhecida." });
  } catch (err) {
    console.error("14BIS auth:", err);
    return sendJson(res, 500, { error: err.message || "Falha no serviço de autenticação." });
  }
};
