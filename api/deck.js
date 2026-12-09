// api/deck.js — « Mon jeu de l'Oracle » : choix libre des cartes, réservé aux abonné·es de
// Psycho-Assistant (accès par lien signé, voir _deck_token.js). Lit les mêmes fichiers que le
// tirage (/api/draw) : aucune copie des textes, une correction apparaît partout.
//   GET /api/deck?action=list                      → titres, numéros et catégories des 528 cartes
//   GET /api/deck?action=card&kind=biais&num=4     → contenu d'une carte (mêmes champs que /api/draw)
//   POST /api/deck?action=unlock {code}             → jeton du jeu, contre le code d'accès Psycho-Assistant
//     (vérifié par Psycho-Assistant lui-même ; sert surtout dans l'appli installée sur l'écran
//     d'accueil, qui ne partage pas la connexion du navigateur).

const biais = require('./_oracle_biais.json');
const techniques = require('./_oracle_techniques.json');
const { verifyDeckToken } = require('./_deck_token');
const familles = require('./_familles.json');

const MESSAGES = {
  disabled: 'Le jeu de l’Oracle n’est pas encore activé.',
  missing: 'Cet espace est réservé aux abonné·es de Psycho-Assistant.',
  invalid: 'Ton accès n’est pas valide. Ouvre de nouveau ton jeu avec ton compte Psycho-Assistant.',
  expired: 'Ton accès a expiré. Ouvre de nouveau ton jeu avec ton compte Psycho-Assistant.',
};

function cardEntry(kind, card) {
  const { num, title, oracle_version, mantra } = card;
  const entry = { num, title, oracle_version, mantra };
  if (kind === 'biais') {
    entry.type = card.type;
    if (card.sous_titre) entry.sous_titre = card.sous_titre;
    if (card.petite_voix) entry.petite_voix = card.petite_voix;
    if (card.mention) entry.mention = card.mention;
    if (!oracle_version) entry.definition = card.definition;
  } else {
    entry.category = card.category;
    entry.famille = card.famille || [];
    if (card.sous_titre) entry.sous_titre = card.sous_titre;
    if (card.situation) entry.situation = card.situation;
    if (!oracle_version) entry.principe = card.principe;
  }
  return entry;
}

const PSYCHO_ASSISTANT_API = 'https://assistant.psycho-intuition.fr';

async function unlock(req, res) {
  const code = req.body && typeof req.body.code === 'string' ? req.body.code.trim() : '';
  if (!code) return res.status(400).json({ error: 'Indique ton code d’accès Psycho-Assistant.' });
  const base = (process.env.PSYCHO_ASSISTANT_API_URL || PSYCHO_ASSISTANT_API).replace(/\/$/, '');
  let upstream;
  try {
    // En production, on passe par le lien interne entre les deux workers ; sinon (tests), par Internet.
    const service = globalThis.__PSYCHO_ASSISTANT_SERVICE;
    const send = service ? service.fetch.bind(service) : fetch;
    upstream = await send(base + '/api/oracle-link', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: code.slice(0, 200) }),
    });
  } catch (err) {
    console.error('[deck/unlock] Psycho-Assistant injoignable', err && err.message);
    return res.status(502).json({ error: 'Psycho-Assistant ne répond pas. Réessaie dans un instant.' });
  }
  const data = await upstream.json().catch(() => ({}));
  if (upstream.ok && data.token && verifyDeckToken(data.token).ok) {
    return res.status(200).json({ token: data.token });
  }
  if (upstream.status === 401) {
    return res.status(401).json({ error: data.error || 'Code d’accès invalide ou abonnement inactif.' });
  }
  return res.status(502).json({ error: data.error || 'Le déverrouillage est momentanément indisponible.' });
}

module.exports = async function handler(req, res) {
  if (req.method === 'POST' && req.query && req.query.action === 'unlock') return unlock(req, res);
  if (req.method !== 'GET') return res.status(405).json({ error: 'Méthode non autorisée' });

  const auth = (req.headers && req.headers.authorization) || '';
  const check = verifyDeckToken(auth.startsWith('Bearer ') ? auth.slice(7) : null);
  if (!check.ok) return res.status(401).json({ error: MESSAGES[check.reason], reason: check.reason });

  const { action, kind, num } = req.query || {};

  if (action === 'list') {
    return res.status(200).json({
      biais: biais.map((c) => ({ num: c.num, title: c.title, category: c.type })),
      techniques: techniques.map((c) => ({ num: c.num, title: c.title, category: c.category, famille: c.famille || [] })),
      familles,
    });
  }

  if (action === 'card') {
    const list = kind === 'biais' ? biais : kind === 'techniques' ? techniques : null;
    const n = parseInt(num, 10);
    const card = list && list.find((c) => c.num === n);
    if (!card) return res.status(404).json({ error: 'Carte introuvable' });
    return res.status(200).json({ entry: cardEntry(kind, card) });
  }

  return res.status(400).json({ error: "Action inconnue (attendu : 'list' ou 'card')" });
};
