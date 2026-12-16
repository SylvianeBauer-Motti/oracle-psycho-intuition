// Statistiques anonymes de l'Atelier d'intention.
//   POST /intention-stats  { appareil, acces, univers, mode, duree, essais: [...] }
//     → enregistre le résumé d'une séance terminée, sans nom, sans code, sans adresse IP.
//   agreger(...) → les totaux affichés à Sylviane sur /intention-admin (action « stats »).
// « appareil » est un identifiant tiré au hasard et gardé dans le navigateur : il sert seulement
// à compter les personnes (appareils) et la moyenne de séances par personne. Il n'est relié à
// aucun code ni à aucune identité. Les séances de plus de 13 mois sont écartées.
const atelier = require('./_atelier.js');
const { Redis } = require('@upstash/redis');

const redis = new Redis({ url: process.env.KV_REST_API_URL, token: process.env.KV_REST_API_TOKEN });
const CLE = 'atelier_stats';
const MAX = 20000;
const GARDE_JOURS = 396; // environ 13 mois
const SEUIL_Z = 1.96;
const UNIVERS = ['herisson', 'jardin', 'mandala'];
const ACCES = ['perso', 'code', 'libre'];
const SOURCES = ['anu', 'ordi', 'mixte'];
const entier = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;

// Ne garde que des valeurs attendues : rien de libre ne peut être stocké.
function nettoyer(b) {
  if (!b || !/^[a-z0-9]{16}$/.test(b.appareil || '')) return null;
  if (!ACCES.includes(b.acces) || !UNIVERS.includes(b.univers) || !['solo', 'groupe'].includes(b.mode)) return null;
  if (!entier(b.duree, 10, 600) || !Array.isArray(b.essais) || !b.essais.length || b.essais.length > 12) return null;
  const essais = [];
  for (const e of b.essais) {
    if (!e || !SOURCES.includes(e.source) || !entier(e.n, 1, 600 * 200) || !entier(e.coups, 0, e.n)) return null;
    const secondes = Math.ceil(e.n / 200);
    if (!entier(e.sHit, 0, secondes) || !entier(e.sMiss, 0, secondes)) return null;
    essais.push({ t: !!e.temoin, s: e.source, n: e.n, k: e.coups, h: e.sHit, m: e.sMiss, b: !!e.bonus });
  }
  if (!essais.some((e) => !e.t)) return null;
  const paris = new Intl.DateTimeFormat('fr-CA', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' }).formatToParts(new Date());
  const p = (t) => paris.find((x) => x.type === t).value;
  return { j: `${p('year')}-${p('month')}-${p('day')}`, hr: Number(p('hour')), a: b.appareil, ac: b.acces, u: b.univers, mo: b.mode, d: b.duree, e: essais };
}

async function lire() {
  const liste = await redis.lrange(CLE, 0, MAX - 1);
  const limite = new Date(Date.now() - GARDE_JOURS * 86400000).toISOString().slice(0, 10);
  return liste.map((x) => (typeof x === 'string' ? JSON.parse(x) : x)).filter((s) => s && s.j >= limite);
}

// Un groupe d'essais → les chiffres d'une ligne de tableau.
function bloc(essais) {
  const N = essais.reduce((s, e) => s + e.n, 0), K = essais.reduce((s, e) => s + e.k, 0);
  const z = (e) => (e.k - e.n / 2) / Math.sqrt(e.n / 4);
  const sec = essais.reduce((s, e) => s + Math.ceil(e.n / 200), 0);
  return {
    essais: essais.length,
    bits: N,
    taux: N ? K / N : null,                                     // part des bits vers la cible (hasard : 50 %)
    zGlobal: N ? (K - N / 2) / Math.sqrt(N / 4) : null,        // tous les bits réunis
    zMoyen: essais.length ? essais.reduce((s, e) => s + z(e), 0) / essais.length : null,
    audela: essais.filter((e) => z(e) >= SEUIL_Z).length,        // hasard : ~2,5 %
    missing: essais.filter((e) => z(e) <= -SEUIL_Z).length,      // hasard : ~2,5 %
    bonus: essais.filter((e) => e.b).length,                      // passés au moins un moment au-delà du seuil
    pctHit: sec ? essais.reduce((s, e) => s + e.h, 0) / sec : null,   // part du temps au-delà du seuil
    pctMiss: sec ? essais.reduce((s, e) => s + e.m, 0) / sec : null,  // part du temps en psi-missing
  };
}

// Probabilité unilatérale et seuil corrigé quand on compare k combinaisons (correction de Bonferroni) :
// avec beaucoup de combinaisons, la meilleure dépasse souvent 1,96 par hasard seul.
function phi(z) { const t = 1 / (1 + .2316419 * Math.abs(z)), d = .3989423 * Math.exp(-z * z / 2), p = d * t * (.3193815 + t * (-.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274)))); return z > 0 ? 1 - p : p; }
function seuilCorrige(k) { const cible = .025 / Math.max(1, k); let lo = 0, hi = 8; for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; if (1 - phi(m) > cible) lo = m; else hi = m; } return (lo + hi) / 2; }
const NOMS_U = { herisson: 'Harry', jardin: 'Jardin', mandala: 'Mandala' };
const NOMS_S = { anu: 'ANU', ordi: 'ordinateur', mixte: 'ANU puis ordinateur' };
// Combinaisons de réglages (univers · source · durée · nombre d'essais · seul·e ou en groupe), classées
// par z global ; seules celles qui comptent assez d'essais sont retenues.
function combinaisons(S, minEssais) {
  const groupes = new Map();
  for (const s of S) {
    const nb = s.e.filter((e) => !e.t).length;
    for (const e of s.e) {
      if (e.t) continue;
      const cle = [s.u, e.s, s.d, nb, s.mo].join('|');
      if (!groupes.has(cle)) groupes.set(cle, { nom: `${NOMS_U[s.u]} · ${NOMS_S[e.s]} · ${s.d % 60 ? s.d + ' s' : s.d / 60 + ' min'} · ${nb} essai${nb > 1 ? 's' : ''}${s.mo === 'groupe' ? ' · en groupe' : ''}`, essais: [] });
      groupes.get(cle).essais.push(e);
    }
  }
  const retenues = [...groupes.values()].filter((g) => g.essais.length >= minEssais).map((g) => ({ nom: g.nom, ...bloc(g.essais) }));
  const k = retenues.length, seuil = seuilCorrige(k);
  retenues.sort((a, b) => b.zGlobal - a.zGlobal);
  return { minEssais, nombre: k, seuil, meilleures: retenues.slice(0, 5), plusBasses: retenues.length > 5 ? retenues.slice(-3).reverse() : [] };
}

function agreger(seances, { jours = 0, sansPerso = false } = {}) {
  const depuis = jours ? new Date(Date.now() - jours * 86400000).toISOString().slice(0, 10) : '';
  const S = seances.filter((s) => s.j >= depuis && !(sansPerso && s.ac === 'perso'));
  const intentions = (filtre) => S.filter(filtre).flatMap((s) => s.e.filter((e) => !e.t));
  const appareils = new Map();
  for (const s of S) appareils.set(s.a, (appareils.get(s.a) || 0) + 1);
  const parAppareil = [...appareils.values()].sort((a, b) => a - b);
  const nbIntention = (s) => s.e.filter((e) => !e.t).length;
  const lignes = (cle, valeurs, nom) => valeurs.map((v) => ({ nom: nom(v), seances: S.filter((s) => cle(s) === v).length, ...bloc(intentions((s) => cle(s) === v)) })).filter((l) => l.seances);
  const parSource = ['anu', 'ordi', 'mixte'].map((v) => ({ nom: { anu: 'Générateur quantique (ANU)', ordi: 'Ordinateur', mixte: 'Passage de l’ANU à l’ordinateur en cours d’essai' }[v], ...bloc(S.flatMap((s) => s.e.filter((e) => !e.t && e.s === v))) })).filter((l) => l.essais);
  const mois = [...new Set(S.map((s) => s.j.slice(0, 7)))].sort().reverse().map((m) => {
    const sm = S.filter((s) => s.j.startsWith(m));
    return { nom: m, seances: sm.length, personnes: new Set(sm.map((s) => s.a)).size, ...bloc(sm.flatMap((s) => s.e.filter((e) => !e.t))) };
  });
  return {
    seances: S.length,
    personnes: appareils.size,
    seancesParPersonne: appareils.size ? S.length / appareils.size : 0,
    medianeParPersonne: parAppareil.length ? parAppareil[Math.floor(parAppareil.length / 2)] : 0,
    maxParPersonne: parAppareil.length ? parAppareil[parAppareil.length - 1] : 0,
    revenus: parAppareil.filter((n) => n > 1).length, // personnes venues au moins deux fois
    essaisParPersonne: appareils.size ? S.reduce((s, x) => s + nbIntention(x), 0) / appareils.size : 0,
    intention: bloc(S.flatMap((s) => s.e.filter((e) => !e.t))),
    temoin: bloc(S.flatMap((s) => s.e.filter((e) => e.t))),
    parSource,
    parDuree: lignes((s) => s.d, [...new Set(S.map((s) => s.d))].sort((a, b) => a - b), (d) => d % 60 ? `${d} secondes` : `${d / 60} minute${d > 60 ? 's' : ''}`),
    parNombre: lignes(nbIntention, [...new Set(S.map(nbIntention))].sort((a, b) => a - b), (n) => `${n} essai${n > 1 ? 's' : ''} d’intention`),
    parTemoin: lignes((s) => s.e.some((e) => e.t), [true, false], (v) => (v ? 'Avec essai témoin' : 'Sans essai témoin')),
    parUnivers: lignes((s) => s.u, UNIVERS, (u) => ({ herisson: 'Harry', jardin: 'Jardin', mandala: 'Mandala' }[u])),
    parMode: lignes((s) => s.mo, ['solo', 'groupe'], (m) => (m === 'solo' ? 'Seul·e' : 'En groupe')),
    parAcces: lignes((s) => s.ac, ACCES, (a) => ({ perso: 'Tes codes personnels', code: 'Codes stagiaires et autres', libre: 'Sans code' }[a])),
    parMoment: lignes((s) => (s.hr < 7 ? 0 : s.hr < 12 ? 1 : s.hr < 19 ? 2 : 3), [1, 2, 3, 0], (m) => ['Nuit (0 h – 7 h)', 'Matin (7 h – 12 h)', 'Après-midi (12 h – 19 h)', 'Soir (19 h – minuit)'][m]),
    combinaisons: combinaisons(S, 20),
    mois,
    premiere: S.length ? S.reduce((m, s) => (s.j < m ? s.j : m), S[0].j) : null,
  };
}

async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'Méthode non autorisée.' });
  const ip = req.headers['cf-connecting-ip'] || 'inconnue';
  if (!(await atelier.sousLimite('stats:' + ip, 60, 3600))) return res.status(429).json({ error: 'trop' });
  const s = nettoyer(req.body);
  if (!s) return res.status(400).json({ error: 'donnees' });
  await redis.lpush(CLE, JSON.stringify(s));
  await redis.ltrim(CLE, 0, MAX - 1);
  return res.status(200).json({ ok: true });
}

module.exports = handler;
module.exports.lire = lire;
module.exports.agreger = agreger;
module.exports.nettoyer = nettoyer;
