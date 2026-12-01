// api/deck.js — « Mon jeu de l'Oracle » : choix libre des cartes, réservé aux abonné·es de
// Psycho-Assistant (accès par lien signé, voir _deck_token.js). Lit les mêmes fichiers que le
// tirage (/api/draw) : aucune copie des textes, une correction apparaît partout.
//   GET /api/deck?action=list                      → titres, numéros et catégories des 528 cartes
//   GET /api/deck?action=card&kind=biais&num=4     → contenu d'une carte (mêmes champs que /api/draw)

const biais = require('./_oracle_biais.json');
const techniques = require('./_oracle_techniques.json');
const { verifyDeckToken } = require('./_deck_token');

const MESSAGES = {
  disabled: 'Le jeu de l’Oracle n’est pas encore activé.',
  missing: 'Cet espace est réservé aux abonné·es de Psycho-Assistant.',
  invalid: 'Ce lien n’est pas valide. Ouvre ton jeu depuis Psycho-Assistant.',
  expired: 'Ce lien a expiré. Rouvre ton jeu depuis Psycho-Assistant.',
};

function cardEntry(kind, card) {
  const { num, title, oracle_version, mantra } = card;
  const entry = { num, title, oracle_version, mantra };
  if (kind === 'biais') {
    entry.type = card.type;
    if (!oracle_version) entry.definition = card.definition;
  } else {
    entry.category = card.category;
    if (!oracle_version) entry.principe = card.principe;
  }
  return entry;
}

module.exports = async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).json({ error: 'Méthode non autorisée' });

  const auth = (req.headers && req.headers.authorization) || '';
  const check = verifyDeckToken(auth.startsWith('Bearer ') ? auth.slice(7) : null);
  if (!check.ok) return res.status(401).json({ error: MESSAGES[check.reason], reason: check.reason });

  const { action, kind, num } = req.query || {};

  if (action === 'list') {
    return res.status(200).json({
      biais: biais.map((c) => ({ num: c.num, title: c.title, category: c.type })),
      techniques: techniques.map((c) => ({ num: c.num, title: c.title, category: c.category })),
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
