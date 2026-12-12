// Générateur quantique de l'Université nationale australienne (ANU), pour l'Atelier d'intention
// (page /intention). La clé reste côté serveur : variable secrète ANU_QRNG_KEY dans Cloudflare.
// Le générateur est réservé aux codes d'accès (voir api/_atelier.js) ; sans code, la page
// utilise le hasard de l'ordinateur.
//   GET /api/qrng?check=1&code=X  → { ready, code: { ok, raison, label, reste, expire } } sans requête ANU
//   GET /api/qrng?n=1024&code=X   → { source: 'anu', data: [nombres de 16 bits], reste }
const atelier = require('./_atelier.js');
const ANU_URL = 'https://api.quantumnumbers.anu.edu.au';

module.exports = async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).json({ error: 'Méthode non autorisée.' });
  const key = process.env.ANU_QRNG_KEY;
  const code = req.query.code;
  if (req.query.check) {
    const etat = code ? atelier.etat(await atelier.lireCode(code)) : null;
    return res.status(200).json({ ready: Boolean(key), code: etat });
  }
  if (!key) return res.status(503).json({ error: 'no_key' });
  const rec = await atelier.lireCode(code);
  const etat = atelier.etat(rec);
  if (!etat.ok) return res.status(403).json({ error: 'code', raison: etat.raison });
  const n = Math.max(1, Math.min(1024, parseInt(req.query.n, 10) || 1024));
  try {
    const r = await fetch(`${ANU_URL}?length=${n}&type=uint16`, { headers: { 'x-api-key': key } });
    if (!r.ok) return res.status(502).json({ error: 'anu_' + r.status });
    const j = await r.json();
    if (!j.success || !Array.isArray(j.data)) return res.status(502).json({ error: 'anu_format' });
    await atelier.compterRequete(rec);
    return res.status(200).json({ source: 'anu', data: j.data, reste: rec.max ? rec.max - rec.utilises : null });
  } catch {
    return res.status(502).json({ error: 'anu_injoignable' });
  }
};
