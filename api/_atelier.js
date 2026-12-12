// api/_atelier.js — codes d'accès au générateur quantique de l'Atelier d'intention.
// La version découverte (hasard de l'ordinateur) est libre ; le générateur de l'ANU, limité à
// 100 requêtes par mois dans l'offre gratuite, demande un code créé par Sylviane (stages,
// formations, cadeaux) depuis la page /atelier-admin.
//   atelier_code:<CODE> -> { code, label, expire (AAAA-MM-JJ ou null), max (séances ou null),
//                           utilises, actif, cree }
//   atelier_codes       -> ensemble des codes
//   atelier_mois:<AAAA-MM> -> requêtes envoyées à l'ANU ce mois-là (tous codes confondus)
const crypto = require('crypto');
const { Redis } = require('@upstash/redis');

const redis = new Redis({ url: process.env.KV_REST_API_URL, token: process.env.KV_REST_API_TOKEN });
const PREFIX = 'atelier_code:';
const SET = 'atelier_codes';

const normaliser = (code) => String(code || '').trim().toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 32);
const aujourdhui = () => new Intl.DateTimeFormat('fr-CA', { timeZone: 'Europe/Paris' }).format(new Date()); // AAAA-MM-JJ
const moisCle = () => 'atelier_mois:' + aujourdhui().slice(0, 7);

async function lireCode(code) {
  const c = normaliser(code);
  return c ? await redis.get(PREFIX + c) : null;
}

// Réserve du générateur quantique aux codes personnels (ceux de Sylviane) : activée par défaut,
// réglable depuis /intention-admin (clé atelier_reserve : '1' activée, '0' ouverte à tous les codes).
// Univers ouverts : chaque code peut limiter les univers (ex. module 1 : Harry seul) ; sans code,
// ce sont ceux du réglage « sans code » (Harry seul par défaut). null sur un code = tous ouverts.
const UNIVERS = ['herisson', 'jardin', 'mandala'];
const nettoyerUnivers = (u) => { const l = Array.isArray(u) ? UNIVERS.filter((x) => u.includes(x)) : null; return l && l.length && l.length < UNIVERS.length ? l : null; };
async function universSansCode() { const v = await redis.get('atelier_univers_defaut'); return Array.isArray(v) && v.length ? v : ['herisson']; }
async function changerUniversSansCode(u) { const l = Array.isArray(u) ? UNIVERS.filter((x) => u.includes(x)) : []; await redis.set('atelier_univers_defaut', l.length ? l : ['herisson']); }
async function changerUnivers(code, u) { const rec = await lireCode(code); if (!rec) return null; rec.univers = nettoyerUnivers(u); await redis.set(PREFIX + rec.code, rec); return rec; }
// univers ouverts pour une personne : ceux de son code s'il est actif et valable, sinon ceux « sans code »
async function universOuverts(rec) {
  const valable = rec && rec.actif && !(rec.expire && aujourdhui() > rec.expire);
  return valable ? (rec.univers || UNIVERS) : universSansCode();
}

async function reserve() { return (await redis.get('atelier_reserve')) !== '0'; }
async function changerReserve(v) { await redis.set('atelier_reserve', v ? '1' : '0'); }

// Indique si le code permet encore un essai quantique, et pourquoi sinon.
function etat(rec, reserveActive = false) {
  if (!rec) return { ok: false, raison: 'inconnu' };
  if (reserveActive && !rec.perso) return { ok: false, raison: 'reserve' };
  if (!rec.actif) return { ok: false, raison: 'desactive' };
  if (rec.expire && aujourdhui() > rec.expire) return { ok: false, raison: 'expire' };
  if (rec.max && rec.utilises >= rec.max) return { ok: false, raison: 'epuise' };
  return { ok: true, label: rec.label, expire: rec.expire || null, reste: rec.max ? rec.max - rec.utilises : null, perso: Boolean(rec.perso) };
}

// Une séance réussie compte pour le code ; chaque requête envoyée compte pour le mois.
async function compterRequete(rec) {
  rec.utilises = (rec.utilises || 0) + 1;
  await redis.set(PREFIX + rec.code, rec);
}
async function compterMois() {
  const n = await redis.incr(moisCle());
  if (n === 1) await redis.expire(moisCle(), 400 * 24 * 60 * 60);
}
// Plafond mensuel de requêtes, sous le quota de l'ANU (100 dans l'offre gratuite).
const plafond = () => Math.max(1, parseInt(process.env.ATELIER_PLAFOND, 10) || 100);
// L'ANU a refusé faute de quota : le mois est considéré comme plein jusqu'au mois suivant.
async function marquerMoisPlein() {
  const n = Number(await redis.get(moisCle())) || 0;
  if (n < plafond()) await redis.set(moisCle(), plafond(), { ex: 400 * 24 * 60 * 60 });
}

async function lister() {
  const codes = await redis.smembers(SET);
  if (!codes.length) return [];
  const recs = await redis.mget(...codes.map((c) => PREFIX + c));
  return recs.filter(Boolean).sort((a, b) => (b.cree || '').localeCompare(a.cree || ''));
}

async function creer({ code, label, expire, max, perso, univers }) {
  let c = normaliser(code);
  if (!c) {
    const base = String(label || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 12).replace(/-$/, '');
    c = (base || 'ATELIER') + '-' + crypto.randomBytes(2).toString('hex').toUpperCase();
  }
  if (await redis.get(PREFIX + c)) throw new Error('existe');
  const rec = {
    code: c, label: String(label || '').slice(0, 80), expire: /^\d{4}-\d{2}-\d{2}$/.test(expire || '') ? expire : null,
    max: Number.isInteger(+max) && +max > 0 ? +max : null, utilises: 0, actif: true, perso: Boolean(perso), univers: nettoyerUnivers(univers), cree: new Date().toISOString(),
  };
  await redis.set(PREFIX + c, rec);
  await redis.sadd(SET, c);
  return rec;
}

async function basculer(code, actif) {
  const rec = await lireCode(code);
  if (!rec) return null;
  rec.actif = Boolean(actif);
  await redis.set(PREFIX + rec.code, rec);
  return rec;
}

async function changerPerso(code, perso) {
  const rec = await lireCode(code);
  if (!rec) return null;
  rec.perso = Boolean(perso);
  await redis.set(PREFIX + rec.code, rec);
  return rec;
}

async function supprimer(code) {
  const c = normaliser(code);
  await redis.del(PREFIX + c);
  await redis.srem(SET, c);
}

async function requetesDuMois() { return Number(await redis.get(moisCle())) || 0; }

// Limite les essais de mot de passe (10 par heure et par adresse).
async function sousLimite(cle, max, secondes) {
  const n = await redis.incr('atelier_rl:' + cle);
  if (n === 1) await redis.expire('atelier_rl:' + cle, secondes);
  return n <= max;
}

module.exports = { lireCode, etat, compterRequete, compterMois, plafond, marquerMoisPlein, reserve, changerReserve, changerPerso, universOuverts, universSansCode, changerUniversSansCode, changerUnivers, lister, creer, basculer, supprimer, requetesDuMois, sousLimite, normaliser };
