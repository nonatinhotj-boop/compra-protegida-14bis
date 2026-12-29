'use strict';
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const authHandler = require('./api/auth');
const erpHandler = require('./api/erp');
const PORT = Number(process.env.PORT || 10000);

function send(res, status, body, type = 'text/plain; charset=utf-8') {
  res.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
  res.end(body);
}

const server = http.createServer(async (req, res) => {
  const host = req.headers.host || 'localhost';
  let url;
  try { url = new URL(req.url || '/', 'http://' + host); }
  catch { return send(res, 400, 'Solicitação inválida.'); }

  if (url.pathname === '/healthz') return send(res, 200, 'ok');

  if (url.pathname === '/readyz') {
    try {
      const { db, ensureSchema } = require('./lib/server');
      await ensureSchema();
      await db().query('SELECT 1');
      return send(res, 200, JSON.stringify({ status: 'ready', database: 'connected', schema: 'ready' }), 'application/json; charset=utf-8');
    } catch (error) {
      console.error('14BIS readiness check failed:', error.message);
      return send(res, 503, JSON.stringify({ status: 'not_ready', database: 'unavailable_or_schema_incomplete' }), 'application/json; charset=utf-8');
    }
  }

  if (url.pathname === '/api/auth' || url.pathname === '/api/erp') {
    req.query = Object.fromEntries(url.searchParams.entries());
    try {
      return await (url.pathname === '/api/auth' ? authHandler : erpHandler)(req, res);
    } catch (error) {
      console.error('14BIS request error:', error);
      if (!res.headersSent) return send(res, 500, JSON.stringify({ error: 'Falha interna do servidor.' }), 'application/json; charset=utf-8');
      return res.end();
    }
  }

  if (url.pathname.startsWith('/api/')) return send(res, 404, 'Rota de API não encontrada.');

  if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, 'Método não permitido.');

  // O aplicativo atual é uma página única; não exponha arquivos internos do repositório.
  const html = path.join(__dirname, 'index.html');
  fs.readFile(html, (error, data) => {
    if (error) return send(res, 500, 'Não foi possível carregar a tela do 14BIS ERP.');
    res.writeHead(200, {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-cache',
      'X-Content-Type-Options': 'nosniff'
    });
    res.end(req.method === 'HEAD' ? undefined : data);
  });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log('14BIS ERP disponível na porta ' + PORT);
});
