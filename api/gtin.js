// Consulta server-side ao Open Food Facts para evitar bloqueios CORS no navegador.
export default async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'Método não permitido.' });
  }
  const code = String(req.query.code || '').replace(/\\D/g, '');
  if (![8, 12, 13, 14].includes(code.length)) {
    return res.status(400).json({ error: 'Informe um GTIN/EAN com 8, 12, 13 ou 14 dígitos.' });
  }
  try {
    const upstream = await fetch('https://world.openfoodfacts.org/api/v2/product/' + encodeURIComponent(code) + '.json?fields=code,product_name,product_name_pt,product_name_en,brands,categories,quantity', {
      headers: {
        Accept: 'application/json',
        'User-Agent': '14BIS-ERP/1.0 (product barcode lookup)'
      },
      signal: AbortSignal.timeout(12000)
    });
    if (!upstream.ok) {
      return res.status(502).json({ error: 'A base externa respondeu HTTP ' + upstream.status + '.' });
    }
    const data = await upstream.json();
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=86400');
    return res.status(200).json(data);
  } catch (error) {
    return res.status(502).json({ error: 'A base externa de códigos de barras está indisponível no momento.' });
  }
}
