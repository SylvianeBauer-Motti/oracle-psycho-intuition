// Générateur quantique de l'Université nationale australienne (ANU), pour l'Atelier d'intention
// (page /intention). La clé reste côté serveur : variable secrète ANU_QRNG_KEY dans Cloudflare.
//   GET /api/qrng?check=1  → { ready } sans consommer de requête
//   GET /api/qrng?n=128    → { source: 'anu', data: [nombres de 16 bits] }
const ANU_URL = 'https://api.quantumnumbers.anu.edu.au';

module.exports = async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).json({ error: 'Méthode non autorisée.' });
  const key = process.env.ANU_QRNG_KEY;
  if (req.query.check) return res.status(200).json({ ready: Boolean(key) });
  if (!key) return res.status(503).json({ error: 'no_key' });
  // Réservé aux pages du site, pour ne pas épuiser le quota gratuit depuis ailleurs.
  const origine = req.headers.origin || req.headers.referer || '';
  if (origine && !/^https:\/\/([a-z0-9-]+\.)*psycho-intuition\.fr(\/|$)/.test(origine)) return res.status(403).json({ error: 'origine' });
  const n = Math.max(1, Math.min(1024, parseInt(req.query.n, 10) || 128));
  try {
    const r = await fetch(`${ANU_URL}?length=${n}&type=uint16`, { headers: { 'x-api-key': key } });
    if (!r.ok) return res.status(502).json({ error: 'anu_' + r.status });
    const j = await r.json();
    if (!j.success || !Array.isArray(j.data)) return res.status(502).json({ error: 'anu_format' });
    return res.status(200).json({ source: 'anu', data: j.data });
  } catch {
    return res.status(502).json({ error: 'anu_injoignable' });
  }
};
