// api/send-daily-oracle.js
// Envoie à chaque abonné·e la carte de biais ET la carte de technique "du jour" — LA MÊME
// pour tout le monde le jour donné (c'est le sens usuel d'un "oracle du jour" ; choix fait
// faute de précision de Sylviane sur ce point, facile à changer si elle préfère un tirage
// différent par abonné·e : il suffirait d'ajouter l'email dans le seed ci-dessous).
//
// Pas de Vercel Cron natif ici (même raison que _renewal_reminder_logic.js côté
// Psycho-Assistant : limite de fonctions du plan Hobby, et éviter la dépendance à Vercel
// Cron) : ce endpoint est protégé par CRON_SECRET et doit être appelé une fois par jour par
// un service de cron externe (ex. cron-job.org, gratuit) — voir le README pour la marche à
// suivre.
//
// Déclenchement : tâche planifiée Cloudflare (voir cloudflare/worker.mjs et wrangler.jsonc),
// qui appelle cet endpoint chaque heure ; l'envoi ne part qu'à l'heure de Paris choisie
// (ORACLE_SEND_HOUR, 9 h par défaut), heure d'été comme d'hiver.
// Idempotence : claimDailySend() garantit un seul envoi par jour, même si l'endpoint est appelé
// plusieurs fois (ancien cron externe encore actif, nouvelle tentative…).

const biais = require('./_oracle_biais.json');
const techniques = require('./_oracle_techniques.json');
const { listAllSubscribers, unsubscribeToken, dailySendDone, markDailySendDone, lockDailySend, claimDailyRecipient, releaseDailyRecipient } = require('./_db');
const { sendEmail, dailyOracleEmailHtml, dailySubject } = require('./_email');

function parisHour(date = new Date()) {
  const part = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', hour: 'numeric', hourCycle: 'h23' }).formatToParts(date).find(p => p.type === 'hour');
  return Number(part && part.value);
}

function todayUtcString() {
  return new Date().toISOString().slice(0, 10); // YYYY-MM-DD
}

// Hash simple et stable (pas cryptographique, pas besoin ici) pour transformer la date du
// jour en index de tableau — la même date donne toujours le même index.
// Tirage du jour « comme un paquet de cartes » : chaque liste est mélangée une fois pour toutes
// (ordre fixe, mais d'apparence aléatoire), puis parcourue jour après jour à partir du
// 6 décembre 2026. Aucun biais ne revient avant que tous soient sortis, aucune technique avant
// que les 218 soient sorties ; et comme les deux paquets n'ont pas la même taille, un même duo
// biais + technique ne revient pas avant ppcm(319, 218) = 69 542 jours (plus de 190 ans).
const DEPART = Date.UTC(2026, 11, 6);
function melange(n, graine) {
  let a = graine >>> 0;
  const alea = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const ordre = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) { const j = Math.floor(alea() * (i + 1)); [ordre[i], ordre[j]] = [ordre[j], ordre[i]]; }
  return ordre;
}
// Le paquet des biais a démarré le 6 décembre 2026 avec 311 fiches. Les fiches ajoutées le
// 9 décembre (207, 313, 314, 315, 316) puis le 11 décembre (317, 318, 319) sont glissées plus loin
// dans le paquet, sans changer l'ordre des cartes déjà sorties ; le paquet compte ensuite toutes
// les fiches.
const AJOUTS_BIAIS = [[207, 20], [313, 90], [314, 170], [315, 250], [316, 290], [317, 130], [318, 210], [319, 305]];
const ORDRE_BIAIS = (() => {
  const ajouts = new Set(AJOUTS_BIAIS.map(([num]) => num));
  const anciens = biais.map((b) => b.num).filter((num) => !ajouts.has(num));
  const suite = melange(anciens.length, 312).map((i) => anciens[i]);
  for (const [num, pos] of AJOUTS_BIAIS) if (biais.some((b) => b.num === num)) suite.splice(pos, 0, num);
  const index = new Map(biais.map((b, i) => [b.num, i]));
  return suite.map((num) => index.get(num));
})();
// Même principe pour les techniques : 216 au départ, OPP217 et OPP218 ajoutées le 9 décembre.
const AJOUTS_TECHNIQUES = [[217, 60], [218, 150]];
const ORDRE_TECHNIQUES = (() => {
  const ajouts = new Set(AJOUTS_TECHNIQUES.map(([num]) => num));
  const anciens = techniques.map((t) => t.num).filter((num) => !ajouts.has(num));
  const suite = melange(anciens.length, 216).map((i) => anciens[i]);
  for (const [num, pos] of AJOUTS_TECHNIQUES) if (techniques.some((t) => t.num === num)) suite.splice(pos, 0, num);
  const index = new Map(techniques.map((t, i) => [t.num, i]));
  return suite.map((num) => index.get(num));
})();
function jourParis(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', year: 'numeric', month: 'numeric', day: 'numeric' }).formatToParts(date);
  const get = (t) => Number(parts.find((p) => p.type === t).value);
  return Math.round((Date.UTC(get('year'), get('month') - 1, get('day')) - DEPART) / 86400000);
}
function cartesDuJour(date = new Date()) {
  const n = jourParis(date);
  const i = ((n % biais.length) + biais.length) % biais.length;
  const j = ((n % techniques.length) + techniques.length) % techniques.length;
  return { biaisEntry: biais[ORDRE_BIAIS[i]], techEntry: techniques[ORDRE_TECHNIQUES[j]] };
}

function seededIndex(seed, length) {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return hash % length;
}

module.exports = async function handler(req, res) {
  const expectedSecret = process.env.CRON_SECRET;
  const authHeader = req.headers['authorization'] || '';
  // Comparaison insensible à la casse sur "Bearer" et tolérante aux espaces/retours à la ligne
  // parasites qu'un copier-coller depuis Vercel peut introduire en fin de valeur.
  const match = /^bearer\s+(.+?)\s*$/i.exec(authHeader);
  if (!expectedSecret || !match || match[1].trim() !== expectedSecret.trim()) {
    return res.status(401).json({ error: 'Non autorisé' });
  }

  // Appel horaire de la tâche planifiée (?scheduled=1) : l'envoi part à l'heure prévue, et si
  // la tournée a échoué ou a été interrompue, elle reprend à chaque passage horaire suivant,
  // jusqu'à 21 h (heure de Paris) : l'oracle finit toujours par arriver dans la journée.
  const sendHour = Number.isFinite(Number(process.env.ORACLE_SEND_HOUR)) && process.env.ORACLE_SEND_HOUR !== '' ? Number(process.env.ORACLE_SEND_HOUR) : 9;
  const DERNIERE_HEURE = 21;
  const hour = parisHour();
  if (req.query && req.query.scheduled === '1' && (hour < sendHour || hour > Math.max(sendHour, DERNIERE_HEURE))) {
    return res.status(200).json({ ok: true, skipped: 'hors de la plage d’envoi', parisHour: hour, sendHour });
  }

  const today = todayUtcString();
  if (await dailySendDone(today)) {
    return res.status(200).json({ ok: true, skipped: 'déjà envoyé aujourd’hui', date: today });
  }
  if (!(await lockDailySend(today))) {
    return res.status(200).json({ ok: true, skipped: 'envoi déjà en cours', date: today });
  }
  const { biaisEntry, techEntry } = cartesDuJour();

  const subscribers = await listAllSubscribers();
  let sent = 0;
  let failed = 0;

  let already = 0;
  for (const { email, firstName } of subscribers) {
    if (!(await claimDailyRecipient(today, email))) { already++; continue; }
    const unsubscribeUrl = `https://${req.headers.host}/api/unsubscribe?email=${encodeURIComponent(email)}&token=${unsubscribeToken(email)}`;
    const preferencesUrl = `https://${req.headers.host}/api/preferences?email=${encodeURIComponent(email)}&token=${unsubscribeToken(email)}`;
    const result = await sendEmail({
      to: email,
      subject: dailySubject(biaisEntry, techEntry),
      html: dailyOracleEmailHtml({ biaisEntry, techEntry, unsubscribeUrl, preferencesUrl, firstName }),
      fond: '#fbf6ec',
    });
    if (result.ok) sent++; else { failed++; await releaseDailyRecipient(today, email); }
  }

  // La journée n'est close que si tout le monde a été servi : une adresse refusée par Brevo
  // (panne passagère, code 5xx comme le 10 décembre 2026) est retentée au passage suivant.
  if (failed === 0) await markDailySendDone(today);
  return res.status(200).json({ ok: true, date: today, subscribers: subscribers.length, sent, failed, already });
};
module.exports.cartesDuJour = cartesDuJour;
