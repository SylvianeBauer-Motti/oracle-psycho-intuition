// Gestion des codes d'accès de l'Atelier d'intention (page /atelier-admin).
// Protégé par le mot de passe choisi par Sylviane : variable secrète ATELIER_ADMIN dans Cloudflare.
//   POST /api/atelier-admin  { action: 'lister' | 'creer' | 'basculer' | 'supprimer', ... }
//   en-tête x-atelier-admin : le mot de passe
const crypto = require('crypto');
const atelier = require('./_atelier.js');
const stats = require('./atelier-stats.js');
const synchro = require('./synchro.js');

function egal(a, b) {
  const x = Buffer.from(String(a)), y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

module.exports = async function handler(req, res) {
  res.setHeader('X-Robots-Tag', 'noindex');
  if (req.method !== 'POST') return res.status(405).json({ error: 'Méthode non autorisée.' });
  const secret = process.env.ATELIER_ADMIN;
  if (!secret) return res.status(503).json({ error: 'Le mot de passe ATELIER_ADMIN n’est pas encore installé dans Cloudflare.' });
  const ip = req.headers['cf-connecting-ip'] || 'inconnue';
  const mdp = req.headers['x-atelier-admin'] || '';
  if (!egal(mdp, secret)) {
    if (!(await atelier.sousLimite('mdp:' + ip, 10, 3600))) return res.status(429).json({ error: 'Trop d’essais : réessaie dans une heure.' });
    return res.status(401).json({ error: 'Mot de passe incorrect.' });
  }
  const b = req.body || {};
  // Statistiques anonymes des séances (voir api/atelier-stats.js)
  if (b.action === 'synchro') return res.status(200).json({ synchro: await synchro.statistiques() });
  if (b.action === 'stats') {
    const jours = [0, 7, 30, 90, 365].includes(Number(b.jours)) ? Number(b.jours) : 0;
    return res.status(200).json({ stats: stats.agreger(await stats.lire(), { jours, sansPerso: !!b.sansPerso }) });
  }
  try {
    if (b.action === 'creer') await atelier.creer(b);
    else if (b.action === 'basculer') await atelier.basculer(b.code, b.actif);
    else if (b.action === 'supprimer') await atelier.supprimer(b.code);
    else if (b.action === 'perso') await atelier.changerPerso(b.code, b.perso);
    else if (b.action === 'reserve') await atelier.changerReserve(b.valeur);
    else if (b.action === 'univers') await atelier.changerUnivers(b.code, b.univers);
    else if (b.action === 'univers-sans-code') await atelier.changerUniversSansCode(b.univers);
    else if (b.action !== 'lister') return res.status(400).json({ error: 'Action inconnue.' });
  } catch (e) {
    if (e.message === 'existe') return res.status(409).json({ error: 'Ce code existe déjà.' });
    throw e;
  }
  return res.status(200).json({ codes: await atelier.lister(), mois: await atelier.requetesDuMois(), plafond: atelier.plafond(), reserve: await atelier.reserve(), universSansCode: await atelier.universSansCode(), cleAnu: Boolean(process.env.ANU_QRNG_KEY) });
};
