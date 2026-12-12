// Générateur quantique de l'Université nationale australienne (ANU), pour l'Atelier d'intention
// (page /intention). La clé reste côté serveur : variable secrète ANU_QRNG_KEY dans Cloudflare.
// Le générateur est réservé aux codes d'accès (voir api/_atelier.js) ; sans code, la page
// utilise le hasard de l'ordinateur.
//   GET /api/qrng?check=1&code=X → { ready, plafond, code: { ok, raison, label, reste, expire } } sans requête ANU
//   GET /api/qrng?code=X         → { source: 'anu', hex: 'chiffres hexadécimaux', bits, reste }
// Une seule requête fournit 163 840 bits (1024 blocs de 10 × 16 bits), assez pour toute une
// séance ; si l'ANU refuse ce format, repli sur 1024 nombres de 16 bits (16 384 bits).
// Plafond mensuel (variable ATELIER_PLAFOND, 100 par défaut, le quota de l'offre gratuite) :
// au-delà, ou si l'ANU répond que le quota est épuisé, la page passe d'elle-même au hasard de l'ordinateur.
const atelier = require('./_atelier.js');
const ANU_URL = 'https://api.quantumnumbers.anu.edu.au';

module.exports = async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).json({ error: 'Méthode non autorisée.' });
  const key = process.env.ANU_QRNG_KEY;
  const code = req.query.code;
  if (req.query.check) {
    const rec = code ? await atelier.lireCode(code) : null;
    const etat = code ? atelier.etat(rec, await atelier.reserve()) : null;
    const univers = await atelier.universOuverts(rec);
    const mois = await atelier.requetesDuMois(), plafond = mois >= atelier.plafond();
    // le décompte du mois n'est donné qu'aux codes personnels
    return res.status(200).json({ ready: Boolean(key) && !plafond, plafond, code: etat, univers, resteMois: etat && etat.perso ? Math.max(0, atelier.plafond() - mois) : undefined, quotaMois: etat && etat.perso ? atelier.plafond() : undefined });
  }
  if (!key) return res.status(503).json({ error: 'no_key' });
  const rec = await atelier.lireCode(code);
  const etat = atelier.etat(rec, await atelier.reserve());
  if (!etat.ok) return res.status(403).json({ error: 'code', raison: etat.raison });
  if ((await atelier.requetesDuMois()) >= atelier.plafond()) return res.status(429).json({ error: 'plafond' });
  const demander = async (params) => {
    const r = await fetch(`${ANU_URL}?${params}`, { headers: { 'x-api-key': key } });
    await atelier.compterMois(); // toute requête envoyée compte dans le quota de l'ANU
    if (!r.ok) return { erreur: 'anu_' + r.status, statut: r.status };
    const j = await r.json().catch(() => ({}));
    if (!j.success || !Array.isArray(j.data) || !j.data.length) return { erreur: 'anu_format' };
    return { data: j.data };
  };
  try {
    let rep = await demander('length=1024&type=hex16&size=10'), hex = '';
    if (rep.data && rep.data.every((x) => typeof x === 'string' && /^[0-9a-f]+$/i.test(x) && x.length % 4 === 0)) hex = rep.data.join('');
    else if (!rep.statut || rep.statut === 400) { // format refusé : repli sur des nombres de 16 bits
      rep = await demander('length=1024&type=uint16');
      if (rep.data) hex = rep.data.map((v) => (Number(v) & 0xffff).toString(16).padStart(4, '0')).join('');
    }
    // quota de l'ANU épuisé (réponse 429) : on le note pour le mois, et la page passe en douceur
    // au hasard de l'ordinateur, comme au plafond
    if (!hex && rep.statut === 429) { await atelier.marquerMoisPlein(); return res.status(429).json({ error: 'plafond' }); }
    if (!hex) return res.status(502).json({ error: rep.erreur || 'anu_format' });
    await atelier.compterRequete(rec);
    const resteMois = rec.perso ? Math.max(0, atelier.plafond() - (await atelier.requetesDuMois())) : undefined;
    return res.status(200).json({ source: 'anu', hex, bits: hex.length * 4, reste: rec.max ? rec.max - rec.utilises : null, resteMois, quotaMois: rec.perso ? atelier.plafond() : undefined });
  } catch {
    return res.status(502).json({ error: 'anu_injoignable' });
  }
};
