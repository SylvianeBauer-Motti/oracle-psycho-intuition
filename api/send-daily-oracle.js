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
const { listAllSubscribers, unsubscribeToken, claimDailySend } = require('./_db');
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

  // Appel horaire de la tâche planifiée (?scheduled=1) : on n'envoie qu'à l'heure prévue.
  const sendHour = Number.isFinite(Number(process.env.ORACLE_SEND_HOUR)) && process.env.ORACLE_SEND_HOUR !== '' ? Number(process.env.ORACLE_SEND_HOUR) : 9;
  if (req.query && req.query.scheduled === '1' && parisHour() !== sendHour) {
    return res.status(200).json({ ok: true, skipped: 'pas encore l’heure', parisHour: parisHour(), sendHour });
  }

  const today = todayUtcString();
  if (!(await claimDailySend(today))) {
    return res.status(200).json({ ok: true, skipped: 'déjà envoyé aujourd’hui', date: today });
  }
  const biaisEntry = biais[seededIndex(today + '|biais', biais.length)];
  const techEntry = techniques[seededIndex(today + '|techniques', techniques.length)];

  const subscribers = await listAllSubscribers();
  let sent = 0;
  let failed = 0;

  for (const { email, firstName } of subscribers) {
    const unsubscribeUrl = `https://${req.headers.host}/api/unsubscribe?email=${encodeURIComponent(email)}&token=${unsubscribeToken(email)}`;
    const preferencesUrl = `https://${req.headers.host}/api/preferences?email=${encodeURIComponent(email)}&token=${unsubscribeToken(email)}`;
    const result = await sendEmail({
      to: email,
      subject: dailySubject(biaisEntry, techEntry),
      html: dailyOracleEmailHtml({ biaisEntry, techEntry, unsubscribeUrl, preferencesUrl, firstName }),
    });
    if (result.ok) sent++; else failed++;
  }

  return res.status(200).json({ ok: true, date: today, subscribers: subscribers.length, sent, failed });
};
