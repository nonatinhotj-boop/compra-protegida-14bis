const crypto = require("node:crypto");
const { db, ensureSchema, getUser, sendJson, readBody, assertSameOrigin } = require("../lib/server");

function xmlText(value) {
  return String(value || "").replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/<[^>]*>/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n))).replace(/\s+/g, " ").trim();
}
function tag(source, name) {
  const match = source.match(new RegExp("<" + name + "(?:\\s[^>]*)?>([\\s\\S]*?)</" + name + ">", "i"));
  return match ? xmlText(match[1]) : "";
}
function severity(value) {
  return /risco|incêndio|incendio|explos|choque|intoxica|ferimento|morte|recolhimento imediato/i.test(value)
    ? "high" : /recall|recolhimento|defeito|anvisa|inmetro/i.test(value) ? "attention" : "info";
}
async function records(owner, table) {
  const result = await db().query("SELECT id,data,created_at,updated_at FROM app_records WHERE owner_id=$1 AND table_name=$2 ORDER BY created_at DESC", [owner, table]);
  return result.rows.map(row => ({ ...row.data, id: row.id, created_at: row.created_at, updated_at: row.updated_at, user_id: owner }));
}
async function save(owner, table, data, key) {
  const result = await db().query(
    "INSERT INTO app_records(owner_id,table_name,record_key,data) VALUES($1,$2,$3,$4::jsonb) ON CONFLICT(owner_id,table_name,record_key) DO UPDATE SET data=EXCLUDED.data,updated_at=now() RETURNING id",
    [owner, table, key, JSON.stringify({ ...data, user_id: owner })]
  );
  return result.rows[0].id;
}
module.exports = async function handler(req, res) {
  try {
    await ensureSchema();
    if (req.method !== "POST") return sendJson(res, 405, { error: "Método não permitido." });
    const internalToken = req.headers.authorization || "";
    const isCronRequest = Boolean(process.env.CRON_SECRET && internalToken === "Bearer " + process.env.CRON_SECRET);
    if (!isCronRequest && !assertSameOrigin(req)) return sendJson(res, 403, { error: "Origem da solicitação não autorizada." });
    const body = await readBody(req);
    let user = await getUser(req);
    const internalToken = req.headers.authorization || "";
    if (!user && process.env.CRON_SECRET && internalToken === "Bearer " + process.env.CRON_SECRET && body.userId) {
      const account = await db().query("SELECT id,email,full_name,user_metadata FROM app_users WHERE id=$1", [body.userId]);
      if (account.rows[0]) user = { id: account.rows[0].id, email: account.rows[0].email, user_metadata: account.rows[0].user_metadata || {} };
    }
    if (!user) return sendJson(res, 401, { error: "Entre na sua conta para executar o Radar." });
    const started = new Date().toISOString();
    const runId = await save(user.id, "radar_scan_runs", { started_at: started, status: "running", terms_checked: 0, alerts_found: 0 }, crypto.randomUUID());
    const [watchRows, purchaseRows] = await Promise.all([records(user.id, "watch_terms"), records(user.id, "purchases")]);
    const terms = new Map();
    for (const row of watchRows) if (row.term && String(row.term).trim()) terms.set(String(row.term).trim().toLocaleLowerCase("pt-BR"), String(row.term).trim());
    for (const row of purchaseRows) if (row.product && String(row.product).trim()) terms.set(String(row.product).trim().toLocaleLowerCase("pt-BR"), String(row.product).trim());
    const selected = [...terms.values()].slice(0, 12);
    let found = 0, checked = 0, failures = 0;
    const errors = [];
    for (const term of selected) {
      checked++;
      try {
        const query = encodeURIComponent('"' + term + '" (recall OR recolhimento OR defeito OR risco OR segurança) (site:gov.br OR site:gov.br/anvisa OR site:gov.br/inmetro)');
        const feedUrl = "https://news.google.com/rss/search?q=" + query + "&hl=pt-BR&gl=BR&ceid=BR:pt-419";
        const response = await fetch(feedUrl, { headers: { "User-Agent": "CompraProtegida14bis/1.0 (public recall monitoring)" }, signal: AbortSignal.timeout(12000) });
        if (!response.ok) throw new Error("Fonte agregadora respondeu HTTP " + response.status);
        const body = await response.text();
        const items = [...body.matchAll(/<item>([\s\S]*?)<\/item>/gi)].slice(0, 8);
        for (const match of items) {
          const block = match[1], title = tag(block, "title"), link = tag(block, "link");
          const description = tag(block, "description"), pubDate = tag(block, "pubDate");
          const source = tag(block, "source") || "Google Notícias · resultado de fonte pública";
          if (!title || !link) continue;
          if (!/(recall|recolh|defeit|risco|seguran|anvisa|inmetro)/i.test((title + " " + description).toLocaleLowerCase("pt-BR"))) continue;
          const fingerprint = crypto.createHash("sha256").update(user.id + "|" + link).digest("hex");
          const existing = await db().query("SELECT id FROM app_records WHERE owner_id=$1 AND table_name='radar_alerts' AND record_key=$2", [user.id, fingerprint]);
          const detected = new Date().toISOString();
          await save(user.id, "radar_alerts", {
            fingerprint, title, summary: description.slice(0, 1400), source_name: source, source_url: link,
            matched_term: term, severity: severity(title + " " + description),
            published_at: pubDate && !Number.isNaN(Date.parse(pubDate)) ? new Date(pubDate).toISOString() : null,
            detected_at: detected, raw_data: { aggregator: "Google News RSS", query: term }
          }, fingerprint);
          if (!existing.rows.length) found++;
        }
      } catch (error) {
        failures++;
        errors.push(term + ": " + (error.message || "falha na consulta"));
      }
    }
    const finished = new Date().toISOString();
    const status = failures === 0 ? "completed" : checked > failures ? "partial" : "failed";
    await db().query("UPDATE app_records SET data=data || $2::jsonb,updated_at=now() WHERE id=$1 AND owner_id=$3", [
      runId, JSON.stringify({ finished_at: finished, status, terms_checked: checked, alerts_found: found, error_message: errors.join(" | ").slice(0, 1800) }), user.id
    ]);
    const prefs = (await records(user.id, "radar_preferences"))[0] || {};
    await save(user.id, "radar_preferences", { ...prefs, enabled: prefs.enabled !== false, interval_hours: prefs.interval_hours || 12, last_scan_at: finished, next_scan_at: new Date(Date.now() + (prefs.interval_hours || 12) * 3600000).toISOString() }, user.id);
    return sendJson(res, 200, { ok: true, termsChecked: checked, alertsFound: found, failures, status, source: "Google Notícias RSS — resultados preliminares; confirme sempre na fonte original." });
  } catch (error) {
    console.error("14BIS radar:", error);
    return sendJson(res, 500, { error: error.message || "Falha inesperada no Radar." });
  }
};
