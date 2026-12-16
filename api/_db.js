// api/_db.js
// Petite couche d'accès à la base (Upstash Redis, via l'intégration "Storage" de Vercel) —
// même mécanisme que Psycho-Assistant (voir biais-cognitifs-db/psycho-assistant/api/_db.js),
// adapté ici pour la seule liste d'inscrit·es à l'oracle quotidien par email. Projet Vercel
// séparé : sa propre intégration Upstash à connecter (KV_REST_API_URL, KV_REST_API_TOKEN),
// ne réutilise pas celle de Psycho-Assistant.
// Ce fichier commence par "_" : Vercel ne le traite donc pas comme une route/API publique.
//
// RGPD a minima : on ne stocke que l'email, un prénom facultatif et la date d'inscription,
// rien d'autre.

const crypto = require('crypto');
const { Redis } = require('@upstash/redis');

const redis = new Redis({
  url: process.env.KV_REST_API_URL,
  token: process.env.KV_REST_API_TOKEN,
});

const SUBSCRIBER_PREFIX = 'oracle_subscriber:'; // oracle_subscriber:<email en minuscules> -> { email, firstName, subscribedAt }
const ALL_SUBSCRIBERS_SET = 'oracle_all_subscribers'; // set listant tous les emails inscrits

function normalizeEmail(email) {
  return String(email || '').trim().toLowerCase();
}

// Un enregistrement par adresse : { email, firstName, subscribedAt, oracle, newsletter,
// newsletterConsentAt }. « oracle » absent = true (inscriptions antérieures à la newsletter).
// L'adresse reste dans ALL_SUBSCRIBERS_SET tant qu'elle reçoit au moins l'un des deux ;
// quand les deux sont désactivés, tout est effacé (RGPD : on ne garde rien d'inutile).
async function getSubscriber(email) {
  const key = normalizeEmail(email);
  if (!key) return null;
  const rec = await redis.get(SUBSCRIBER_PREFIX + key);
  if (!rec) return null;
  return { ...rec, oracle: rec.oracle !== false, newsletter: !!rec.newsletter };
}

async function saveSubscriber(rec) {
  if (!rec.oracle && !rec.newsletter) return removeSubscriber(rec.email);
  await redis.set(SUBSCRIBER_PREFIX + rec.email, rec);
  await redis.sadd(ALL_SUBSCRIBERS_SET, rec.email);
  return rec;
}

// Inscription depuis la page de l'Oracle : active l'oracle quotidien ; la newsletter n'est
// activée que si la case a été cochée (jamais désactivée par une nouvelle inscription).
async function addSubscriber(email, firstName, { newsletter = false } = {}) {
  const key = normalizeEmail(email);
  if (!key) throw new Error('email manquant');
  const name = String(firstName || '').trim().slice(0, 60) || null;
  const existing = await getSubscriber(key);
  const rec = {
    ...(existing || {}),
    email: key,
    firstName: name || (existing && existing.firstName) || null,
    subscribedAt: (existing && existing.subscribedAt) || Date.now(),
    oracle: true,
    newsletter: !!(newsletter || (existing && existing.newsletter)),
  };
  if (newsletter && !(existing && existing.newsletter)) rec.newsletterConsentAt = Date.now();
  return saveSubscriber(rec);
}

async function updatePreferences(email, { oracle, newsletter, firstName }) {
  const existing = await getSubscriber(email);
  if (!existing) return null;
  const rec = { ...existing, oracle: !!oracle, newsletter: !!newsletter };
  if (typeof firstName === 'string') rec.firstName = firstName.trim().slice(0, 60) || null;
  if (rec.newsletter && !existing.newsletter) rec.newsletterConsentAt = Date.now();
  if (!rec.newsletter) delete rec.newsletterConsentAt;
  await saveSubscriber(rec);
  return rec;
}

// Inscription à la seule newsletter (formulaire du site WordPress, après clic sur le lien de
// confirmation) : n'active jamais l'oracle quotidien pour une nouvelle adresse, et ne touche
// pas à celui d'une adresse déjà inscrite.
async function addNewsletterOnly(email) {
  const key = normalizeEmail(email);
  if (!key) throw new Error('email manquant');
  const existing = await getSubscriber(key);
  const rec = {
    ...(existing || {}),
    email: key,
    firstName: (existing && existing.firstName) || null,
    subscribedAt: (existing && existing.subscribedAt) || Date.now(),
    oracle: existing ? existing.oracle : false,
    newsletter: true,
  };
  if (!(existing && existing.newsletter)) rec.newsletterConsentAt = Date.now();
  return saveSubscriber(rec);
}

// Limite simple : renvoie false au-delà de `max` appels par `seconds` pour une même clé.
async function underLimit(key, max, seconds) {
  const n = await redis.incr('oracle_rl:' + key);
  if (n === 1) await redis.expire('oracle_rl:' + key, seconds);
  return n <= max;
}

// Messages du formulaire de contact (psycho-intuition.fr/contact) : gardés 12 mois au plus,
// 1000 au maximum, du plus récent au plus ancien.
const CONTACT_KEY = 'pi_contact_messages';
async function addContactMessage(msg) {
  await redis.lpush(CONTACT_KEY, JSON.stringify(msg));
  const tous = (await redis.lrange(CONTACT_KEY, 0, 999)) || [];
  const limite = Date.now() - 365 * 24 * 3600 * 1000;
  const garder = tous.filter((m) => { const o = typeof m === 'string' ? JSON.parse(m) : m; return o && o.t >= limite; });
  if (garder.length !== tous.length || tous.length >= 1000) {
    await redis.del(CONTACT_KEY);
    if (garder.length) await redis.rpush(CONTACT_KEY, ...garder.map((m) => (typeof m === 'string' ? m : JSON.stringify(m))));
  }
}
async function listContactMessages(n = 200) {
  return ((await redis.lrange(CONTACT_KEY, 0, n - 1)) || []).map((m) => (typeof m === 'string' ? JSON.parse(m) : m));
}

async function removeSubscriber(email) {
  const key = normalizeEmail(email);
  if (!key) return;
  await redis.del(SUBSCRIBER_PREFIX + key);
  await redis.srem(ALL_SUBSCRIBERS_SET, key);
}

async function isSubscribed(email) {
  const key = normalizeEmail(email);
  if (!key) return false;
  const existing = await redis.get(SUBSCRIBER_PREFIX + key);
  return !!existing;
}

// Renvoie [{ email, firstName }] pour chaque inscrit·e (firstName peut être null — champ
// facultatif, et les inscriptions faites avant son ajout n'en ont pas).
async function listAllSubscribers() {
  const emails = await redis.smembers(ALL_SUBSCRIBERS_SET);
  if (!emails || !emails.length) return [];
  const records = await redis.mget(...emails.map((e) => SUBSCRIBER_PREFIX + e));
  // Seulement les personnes qui reçoivent l'oracle quotidien (pas celles inscrites à la seule newsletter).
  return emails
    .map((email, i) => ({ email, firstName: (records[i] && records[i].firstName) || null, oracle: !(records[i] && records[i].oracle === false), exists: !!records[i] }))
    .filter((r) => r.exists && r.oracle)
    .map(({ email, firstName }) => ({ email, firstName }));
}

// Lien de confirmation de la newsletter : HMAC de l'adresse et de l'heure d'envoi, valable
// 7 jours (personne ne peut inscrire quelqu'un d'autre sans accès à sa boîte mail).
const NEWSLETTER_LINK_DAYS = 7;
function newsletterConfirmToken(email, ts) {
  return crypto.createHmac('sha256', process.env.UNSUB_SECRET || 'change-moi')
    .update('newsletter-confirm:' + normalizeEmail(email) + ':' + ts).digest('hex');
}
function verifyNewsletterConfirmToken(email, ts, token) {
  const t = Number(ts);
  if (!email || !token || !Number.isFinite(t)) return false;
  if (Date.now() - t > NEWSLETTER_LINK_DAYS * 24 * 60 * 60 * 1000 || t > Date.now() + 60000) return false;
  const a = Buffer.from(newsletterConfirmToken(email, t));
  const b = Buffer.from(String(token));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

// Jeton de désinscription : un simple HMAC de l'email, pour qu'un lien de désinscription
// dans un email ne demande aucun mot de passe tout en empêchant qu'un tiers désinscrive
// quelqu'un d'autre au hasard (il faudrait déjà connaître l'email ET ce secret serveur).
const UNSUB_SECRET = process.env.UNSUB_SECRET || 'change-moi';

function unsubscribeToken(email) {
  return crypto.createHmac('sha256', UNSUB_SECRET).update(normalizeEmail(email)).digest('hex');
}

function verifyUnsubscribeToken(email, token) {
  if (!email || !token) return false;
  const expected = unsubscribeToken(email);
  // Comparaison à temps constant : évite qu'un tiers devine le jeton par les micro-différences
  // de temps de réponse d'une comparaison naïve (===) caractère par caractère.
  const a = Buffer.from(expected);
  const b = Buffer.from(String(token));
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

// Envoi quotidien : une seule fois par jour, même si la tâche planifiée se déclenche deux fois
// (passage de cron-job.org à Cloudflare, nouvelle tentative…). Renvoie true pour le premier
// appel du jour seulement.
async function claimDailySend(date) {
  const result = await redis.set('oracle_daily_sent:' + date, Date.now(), { nx: true, ex: 3 * 24 * 60 * 60 });
  return result === 'OK';
}

// Depuis le 10 décembre 2026 : l'envoi du jour se fait en deux temps, pour pouvoir reprendre
// une tournée interrompue (coupure réseau, délai dépassé…) à la tâche planifiée suivante.
// - dailySendDone / markDailySendDone : la tournée du jour est terminée (posée à la fin).
// - lockDailySend : verrou court (20 min) pendant qu'une tournée est en cours.
// - claimDailyRecipient : chaque adresse ne reçoit l'oracle qu'une fois par jour, même si la
//   tournée reprend après une interruption.
// Clé « tournée terminée » distincte de l'ancienne clé oracle_daily_sent, que l'ancienne
// version posait dès le début de la tournée : le 10 décembre 2026, elle a bloqué la journée
// alors que rien n'était parti (journal Brevo vide).
async function dailySendDone(date) {
  return Boolean(await redis.get('oracle_daily_done:' + date));
}
async function markDailySendDone(date) {
  await redis.set('oracle_daily_done:' + date, Date.now(), { ex: 3 * 24 * 60 * 60 });
}
async function lockDailySend(date) {
  const result = await redis.set('oracle_daily_lock:' + date, Date.now(), { nx: true, ex: 20 * 60 });
  return result === 'OK';
}
async function releaseDailyRecipient(date, email) {
  await redis.del('oracle_daily_to:' + date + ':' + String(email).toLowerCase());
}
async function claimDailyRecipient(date, email) {
  const result = await redis.set('oracle_daily_to:' + date + ':' + String(email).toLowerCase(), 1, { nx: true, ex: 3 * 24 * 60 * 60 });
  return result === 'OK';
}

// Compteur de visites par source (ex. /tiktok) : un simple total par jour, aucune donnée
// personnelle (ni adresse IP, ni identifiant). Gardé 400 jours.
// Préfixe versionné : le changer remet tous les compteurs à zéro (les anciens expirent seuls).
// v2 depuis le 3 décembre 2026 : tests effacés, robots plus comptés.
const VISITS_PREFIX = 'oracle_visits_v2:';
async function countVisit(source) {
  const day = new Date().toISOString().slice(0, 10);
  const key = VISITS_PREFIX + source + ':' + day;
  const n = await redis.incr(key);
  if (n === 1) await redis.expire(key, 400 * 24 * 60 * 60);
  return n;
}
async function visitStats(source, days) {
  const keys = [];
  for (let i = 0; i < days; i++) {
    const d = new Date(Date.now() - i * 86400000).toISOString().slice(0, 10);
    keys.push([VISITS_PREFIX + source + ':' + d, d]);
  }
  const values = await redis.mget(...keys.map((k) => k[0]));
  return keys.map((k, i) => ({ jour: k[1], visites: Number(values[i] || 0) }));
}

// Liste d'attente de la version anglaise de la formation (page psycho-intuition.fr/en).
// On ne garde que l'adresse et la date ; l'adresse se retire par le lien de l'e-mail de
// confirmation (même jeton que le désabonnement de l'oracle).
const EN_WAITLIST_PREFIX = 'en_waitlist:';
const EN_WAITLIST_SET = 'en_waitlist_all';
// interets : ce qui intéresse la personne en anglais (formation, jeu, assistant, oracle).
async function addEnWaitlist(email, interets = []) {
  const key = normalizeEmail(email);
  const avant = await redis.get(EN_WAITLIST_PREFIX + key);
  const tous = Array.from(new Set([...(avant && avant.interets) || [], ...interets]));
  await redis.set(EN_WAITLIST_PREFIX + key, { email: key, at: (avant && avant.at) || new Date().toISOString(), interets: tous });
  await redis.sadd(EN_WAITLIST_SET, key);
  return !avant;
}
// Nombre d'inscrit·es par centre d'intérêt (la liste reste petite : une lecture groupée suffit).
async function enWaitlistInterets() {
  const emails = await redis.smembers(EN_WAITLIST_SET);
  const total = {};
  if (!emails.length) return total;
  const recs = await redis.mget(...emails.map((e) => EN_WAITLIST_PREFIX + e));
  for (const r of recs) for (const i of (r && r.interets) || []) total[i] = (total[i] || 0) + 1;
  return total;
}
async function removeEnWaitlist(email) {
  const key = normalizeEmail(email);
  await redis.del(EN_WAITLIST_PREFIX + key);
  await redis.srem(EN_WAITLIST_SET, key);
}
async function countEnWaitlist() {
  return Number(await redis.scard(EN_WAITLIST_SET)) || 0;
}

module.exports = {
  countVisit, visitStats, addEnWaitlist, removeEnWaitlist, countEnWaitlist, enWaitlistInterets,
  addSubscriber, removeSubscriber, isSubscribed, listAllSubscribers, normalizeEmail,
  getSubscriber, updatePreferences, addNewsletterOnly, underLimit, addContactMessage, listContactMessages,
  newsletterConfirmToken, verifyNewsletterConfirmToken,
  unsubscribeToken, verifyUnsubscribeToken, claimDailySend,
  dailySendDone, markDailySendDone, lockDailySend, claimDailyRecipient, releaseDailyRecipient,
};
