// api/avent.js — « Le calendrier de l'avant-après » (page /avent).
// Chaque case associe une pensée « avant » (piégée par un biais) et une pensée « après »
// (plus libre), avec la carte de biais correspondante. En décembre, la case du jour N ne
// s'ouvre qu'à partir du N décembre, heure de Paris ; le reste de l'année, tout est ouvert.
// On ne renvoie jamais le contenu d'une case encore fermée.

const days = require('./_avent.json');
const biais = require('./_oracle_biais.json');
const { countVisit } = require('./_db');

// La page s'ouvre aussi depuis psycho-intuition.fr/avent (l'adresse écrite sur les images) :
// on autorise cette origine et on y compte les visites (pas les robots).
const SITE_RE = /^https:\/\/(www\.)?psycho-intuition\.fr$/;
const BOT_RE = /bot\b|bot\/|crawl|spider|preview|facebookexternalhit|whatsapp|telegram|headless|curl|wget|python/i;

const byNum = new Map(biais.map((b) => [b.num, b]));

function parisToday() {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Paris', year: 'numeric', month: 'numeric', day: 'numeric',
  }).formatToParts(new Date());
  const get = (t) => Number(parts.find((p) => p.type === t).value);
  return { month: get('month'), day: get('day') };
}

module.exports = async function handler(req, res) {
  const origin = (req.headers || {}).origin || '';
  if (SITE_RE.test(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
  }
  // Une visite = un chargement de la page du calendrier (pas les robots). On note l'adresse
  // utilisée et la provenance : « direct » (adresse tapée, appli TikTok/Instagram…), « site »
  // (un lien de psycho-intuition.fr, comme le menu) ou « autre » (un autre site).
  const q = req.query || {};
  const ua = (req.headers || {})['user-agent'] || '';
  if (q.compter === '1' && ua && !BOT_RE.test(ua)) {
    const adresse = q.adresse === 'courte' ? 'courte' : 'oracle';
    const ref = String(q.ref || '').toLowerCase();
    const provenance = !ref ? 'direct' : /(^|\.)psycho-intuition\.fr$/.test(ref) ? 'site' : 'autre';
    try { await countVisit('cal:' + adresse + ':' + provenance); } catch (err) { console.log('[avent] compteur:', err.message); }
  }
  if (req.method !== 'GET') return res.status(405).json({ error: 'Méthode non autorisée' });
  const { month, day } = parisToday();
  const openUntil = month === 12 ? day : 24;
  const cases = days.map((d) => {
    if (d.jour > openUntil) return { jour: d.jour, ouvert: false };
    const b = byNum.get(d.num) || {};
    const short = String(b.oracle_version || '').split(/À\s*observer\s*aujourd['’]hui\s*:/)[0].trim();
    return {
      jour: d.jour, ouvert: true, avant: d.avant, apres: d.apres,
      num: d.num, titre: b.title, sous_titre: b.sous_titre, texte: short, mantra: b.mantra,
    };
  });
  return res.status(200).json({ aujourdhui: month === 12 ? day : null, cases });
};
