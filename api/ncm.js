// Proxy server-side da tabela oficial NCM do Classif/Siscomex.
// Mantém a consulta na mesma origem do 14BIS e evita bloqueio CORS no navegador.
export default async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'Método não permitido.' });
  }

  try {
    const upstream = await fetch(
      'https://portalunico.siscomex.gov.br/classif/api/publico/nomenclatura/download/json',
      { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(20000) }
    );
    if (!upstream.ok) {
      return res.status(502).json({ error: 'O serviço oficial Siscomex respondeu HTTP ' + upstream.status + '.' });
    }
    const data = await upstream.json();
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'public, s-maxage=21600, stale-while-revalidate=86400');
    return res.status(200).json(data);
  } catch (error) {
    return res.status(502).json({ error: 'Não foi possível consultar a tabela oficial do Siscomex neste momento.' });
  }
}
