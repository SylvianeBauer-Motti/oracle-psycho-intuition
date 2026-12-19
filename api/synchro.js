// Le générateur de synchronicités : psycho-intuition.fr/scarabee
//   GET  /scarabee                    → présentation et inscription
//   POST /scarabee/inscription        → { email, prenom, frequence } : e-mail de confirmation
//   GET  /scarabee/confirmer?e=&t=     → inscription confirmée, premier signe dans les heures qui suivent
//   GET  /scarabee/signe/<jeton>      → la page d'un signe reçu (image d'abord, puis le texte)
//   POST /scarabee/aime               → { jeton, aime, note } : « ça m'a parlé », à tout moment
//   GET  /scarabee/carnet?e=&t=        → tous les signes reçus, ceux qui ont parlé
//   GET|POST /scarabee/reglages?e=&t=  → changer de rythme, ou se désinscrire
//   tic()                                   → appelé chaque heure par la tâche planifiée : envoie les signes dus
// Les moments d'envoi sont tirés au hasard (entre 9 h et 21 h, heure de Paris), selon le rythme choisi.
// Quand tous les messages ont été reçus : e-mail « repartir pour un tour ? » (GET /scarabee/nouveau-tour) ; si oui, Sylviane est prévenue.
// Données gardées : adresse, prénom facultatif, rythme, signes reçus et ceux qui ont parlé.
const crypto = require('crypto');
const { Redis } = require('@upstash/redis');
const { sendEmail, escapeHtml: esc } = require('./_email');
const { unsubscribeToken, verifyUnsubscribeToken, normalizeEmail } = require('./_db');
const VIVIER = require('./_synchro.js');
// Images copiées sur notre site (assets/synchro/images/<id>.jpg) avec leur crédit : { id: { nom, credit, page } }.
// Tant qu’un message n’y figure pas, son image vient encore de Wikimedia Commons.
const IMAGES_LOCALES = require('./_synchro_images.json');
const { achatRefuse, MESSAGE_INSCRIPTION_REFUSEE } = require('./_achatsRefuses');
// Images téléchargées depuis Wikimedia Commons (assets/synchro/<id>.jpg) et leur crédit : { id: "Auteur, licence" }

const redis = new Redis({ url: process.env.KV_REST_API_URL, token: process.env.KV_REST_API_TOKEN });
const SITE = 'https://psycho-intuition.fr';
const BASE = SITE + '/scarabee';
const IMAGES = 'https://oracle.psycho-intuition.fr/assets/synchro/';
// Genre du message, annoncé sous le titre dans l’e-mail.
const GENRE = { texte: 'un texte', poeme: 'un poème', art: 'une œuvre', histoire: 'une histoire vraie', vivant: 'le vivant', livre: 'un livre', ecran: 'un film', musique: 'une musique', question: 'une question', science: 'une curiosité scientifique' };
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const JOUR = 86400000;
// Rythmes : durée moyenne entre deux signes. L'intervalle suit une loi exponentielle (on ne sait
// jamais quand le prochain arrive), bornée pour éviter deux signes trop rapprochés ou un trop long silence.
const RYTHMES = {
  // Un par jour, à une heure tirée au hasard (une anecdote quotidienne : la surprise est dans l’heure).
  quotidien: { nom: 'Chaque jour, à une heure surprise', quotidien: true }, // (« jour » était l’ancien rythme, retiré le 17 déc. 2026 : ne pas réutiliser)
  // Rare et irrégulier, pour que chaque message reste un petit événement.
  semaine: { nom: 'Environ une fois par semaine', moyenne: 7 * JOUR, min: 3 * JOUR, max: 12 * JOUR },
  quinzaine: { nom: 'Environ deux fois par mois', moyenne: 15 * JOUR, min: 7 * JOUR, max: 24 * JOUR },
  mois: { nom: 'Environ une fois par mois', moyenne: 30 * JOUR, min: 14 * JOUR, max: 42 * JOUR },
};
const PLAFOND_JOUR = 150;   // garde-fou : l'offre gratuite de Brevo est partagée avec l'oracle du jour
const PAR_TIC = 40;
const cleAb = (e) => 'synchro_ab:' + e;
const cleSigne = (j) => 'synchro_signe:' + j;
const cleCarnet = (e) => 'synchro_carnet:' + e;
const jetonPerso = (e) => unsubscribeToken('synchro:' + normalizeEmail(e));
const lienPerso = (chemin, e) => `${BASE}/${chemin}?e=${encodeURIComponent(e)}&t=${jetonPerso(e)}`;
const verifier = (q) => { const e = normalizeEmail(q && q.e); return e && verifyUnsubscribeToken('synchro:' + e, q.t) ? e : null; };
const parId = new Map(VIVIER.map((s) => [s.id, s]));

// Images : le serveur demande à Wikimedia Commons l’adresse de la vignette et le crédit (auteur, licence),
// les garde dans Redis, et sert l’image sous psycho-intuition.fr/scarabee/image/<id> (cache de 30 jours).
const cleImg = (id) => 'synchro_img:' + id;
const UA_IMAGES = 'Mozilla/5.0 (compatible; ImageFetcher/1.0)';
const sansBalises = (h) => String(h || '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
async function imageDe(s, chercher = true) {
  if (!s || !s.image || s.imageEcartee) return null; // imageEcartee : image refusée, la carte part sans image
  const loc = IMAGES_LOCALES[s.id];
  if (loc && loc.nom === s.image) return { url: adresseImage(s), credit: loc.credit, page: loc.page, legende: loc.legende, nom: s.image, local: true };
  const x = await redis.get(cleImg(s.id));
  const memeNom = x && x.nom === s.image;
  if (memeNom && x.url) return x;
  if (memeNom && Date.now() - x.t < 7 * JOUR) return null; // fichier introuvable : on ne redemande qu’au bout d’une semaine
  if (!chercher) return null;
  try {
    const r = await fetch('https://commons.wikimedia.org/w/api.php?action=query&format=json&prop=imageinfo&iiprop=url%7Cextmetadata%7Cmime&iiurlwidth=960&titles=' + encodeURIComponent('File:' + s.image), { headers: { 'User-Agent': UA_IMAGES } });
    if (!r.ok) return null; // refus passager (429…) : on réessaiera
    const d = await r.json();
    const page = Object.values((d.query && d.query.pages) || {})[0];
    const ii = page && page.imageinfo && page.imageinfo[0];
    if (!ii || !/^image\//.test(ii.mime || '')) { await redis.set(cleImg(s.id), { nom: s.image, t: Date.now() }); return null; }
    const m = ii.extmetadata || {};
    const auteur = sansBalises(m.Artist && m.Artist.value).slice(0, 80);
    const licence = sansBalises(m.LicenseShortName && m.LicenseShortName.value);
    const im = { url: ii.thumburl || ii.url, credit: [auteur || 'Wikimedia Commons', licence].filter(Boolean).join(', '), page: ii.descriptionurl, nom: s.image, t: Date.now() };
    await redis.set(cleImg(s.id), im);
    return im;
  } catch (e) { return null; }
}
const adresseImage = (s) => BASE + '/image/' + s.id;

// ---------- Heure de Paris et prochain envoi ----------
function heureParis(ms) {
  const p = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', hour: 'numeric', hourCycle: 'h23' }).formatToParts(new Date(ms));
  return Number(p.find((x) => x.type === 'hour').value);
}
const hasard = () => crypto.randomInt(0, 1e9) / 1e9;
function prochainEnvoi(rythme, depuis = Date.now()) {
  const r = RYTHMES[rythme] || RYTHMES.semaine;
  if (r.quotidien) { // le lendemain, entre 9 h et 21 h (heure de Paris), à un moment tiré au hasard
    let t = depuis + JOUR; t -= t % 3600000;
    for (let i = 0; i < 30 && heureParis(t) !== 9; i++) t -= 3600000;
    return Math.max(t + crypto.randomInt(0, 12 * 60) * 60000, depuis + 6 * 3600000);
  }
  let delai = -Math.log(1 - hasard()) * r.moyenne;
  delai = Math.min(r.max, Math.max(r.min, delai));
  return dansLaJournee(depuis + delai);
}
// Seulement entre 9 h et 21 h (heure de Paris) : un moment tombé la nuit est remplacé par un
// moment tiré au hasard dans la journée suivante, pour ne pas tout regrouper à 9 h.
function dansLaJournee(t) {
  const h = heureParis(t);
  if (h >= 9 && h < 21) return t;
  t -= t % 3600000;
  for (let i = 0; i < 30 && heureParis(t) !== 9; i++) t += 3600000;
  return t + crypto.randomInt(0, 12 * 60) * 60000;
}

// ---------- Choix d'un signe ----------
const pioche = (l) => l[crypto.randomInt(0, l.length)];
const ORDINAUX = ['premier', 'deuxième', 'troisième', 'quatrième', 'cinquième', 'septième'];
function consignesLivre() {
  const n = pioche(ORDINAUX);
  return {
    livre: pioche([
      `Prends le ${n} livre en partant de la gauche, sur l’étagère la plus proche.`,
      `Prends le ${n} livre en partant de la droite, sur l’étagère la plus proche.`,
      'Prends le livre le plus proche de toi, quel qu’il soit.',
      'Prends un livre que tu n’as pas ouvert depuis longtemps.',
      'Prends le livre posé le plus haut chez toi.',
      'Sans réfléchir, prends le livre dont la tranche attire ton regard en premier.',
      `Prends le ${n} livre de la pile la plus proche, en partant du haut.`,
      'Prends un livre que quelqu’un t’a offert ou prêté.',
    ]),
    partie: pioche(['vers le début', 'vers le milieu', 'vers les deux tiers', 'parmi les dernières pages', `à la page ${crypto.randomInt(7, 180)}`, 'là où il s’ouvre de lui-même']),
    phrase: pioche(['la première phrase que ton regard rencontre', `la ${pioche(['troisième', 'cinquième', 'septième', 'dixième'])} ligne de la page de gauche`, 'le dernier paragraphe de la page de droite', 'la phrase la plus courte de la double page', 'la première phrase du premier paragraphe complet']),
  };
}
// Proportions visées par tonalité (direction où l’ouverture et la question emmènent la personne),
// quel que soit le nombre de messages disponibles dans chaque tonalité.
const PROPORTIONS = { joie: 0.30, curiosite: 0.30, introspection: 0.25, epreuve: 0.15 };
function choisir(ab) {
  const recus = new Set(ab.envoyes || []);
  let candidats = VIVIER.filter((s) => !s.off && !recus.has(s.id));
  if (!candidats.length) { ab.envoyes = []; candidats = VIVIER.filter((s) => !s.off); }
  // un peu de variété : pas deux fois de suite la même famille
  const autres = candidats.filter((s) => s.famille !== ab.derniereFamille);
  if (autres.length) candidats = autres;
  // tirage de la tonalité selon les proportions (parmi celles qui ont encore des messages), puis d’un message
  const groupes = {}; for (const s of candidats) (groupes[s.tonalite] || (groupes[s.tonalite] = [])).push(s);
  const tons = Object.keys(groupes); const poids = tons.map((k) => PROPORTIONS[k] || 0.1);
  let r = crypto.randomInt(1e9) / 1e9 * poids.reduce((a, b) => a + b, 0);
  for (let i = 0; i < tons.length; i++) { r -= poids[i]; if (r < 0) return pioche(groupes[tons[i]]); }
  return pioche(candidats);
}
const remplir = (texte, p) => texte.replace(/\{(\w+)\}/g, (_, k) => (p && p[k]) || '');

// ---------- Envoi ----------
async function envoyerSigne(ab) {
  const s = choisir(ab), jeton = crypto.randomBytes(12).toString('hex');
  const params = s.variable === 'livre' ? consignesLivre() : null;
  await redis.set(cleSigne(jeton), { email: ab.email, id: s.id, envoye: Date.now(), params, aime: null, note: '' });
  const lien = `${BASE}/signe/${jeton}`;
  const im = await imageDe(s);
  const html = `<div style="background:#0c2c3a;padding:0 0 30px;font-family:Georgia,'Times New Roman',serif">
<div style="max-width:520px;margin:0 auto">
<img src="${IMAGES}bandeau.jpg" width="520" alt="" style="display:block;width:100%;max-width:520px;height:auto;border:0">
<div style="text-align:center;font-family:Arial,sans-serif;font-size:11px;letter-spacing:.24em;text-transform:uppercase;color:#f0c04e;margin:2px 0 16px">✦ &nbsp;Le Scarabée&nbsp; ✦</div>
<div style="margin:0 12px;background:#fbf6ea;border:1px solid #d9b45a;border-radius:20px;padding:6px">
<div style="border:1px solid #ecd9a6;border-radius:15px;overflow:hidden;text-align:center">
${im ? `<a href="${lien}" style="text-decoration:none"><img src="${adresseImage(s)}" width="506" alt="" style="display:block;width:100%;height:auto;border:0"></a>
<div style="font-family:Arial,sans-serif;font-size:10.5px;color:#9a917c;text-align:right;padding:5px 12px 0">${esc(im.credit)}</div>` : ''}
<div style="padding:${im ? 18 : 28}px 24px 26px">
<div style="font-family:Arial,sans-serif;font-size:11px;letter-spacing:.16em;text-transform:uppercase;color:#b07c1c">Un clin d’œil pour toi${ab.prenom ? ', ' + esc(ab.prenom) : ''}</div>
<div style="font-size:28px;line-height:1.2;color:#12384a;margin:10px 0 6px">${esc(s.titre)}</div>
${GENRE[s.famille] ? `<div style="font-style:italic;font-size:14px;color:#17806b;margin:0 0 4px">— ${GENRE[s.famille]} —</div>` : ''}
<div style="color:#d9a43a;font-size:13px;letter-spacing:.5em;margin:14px 0 12px">✦ · ✦</div>
<div style="font-style:italic;font-size:14.5px;line-height:1.55;color:#4c5f63;margin:0 auto 20px;max-width:400px">Ces messages peuvent surprendre, instruire, émouvoir, séduire, faire sourire ou émerveiller. Et parfois, par-dessus tout cela, faire synchronicité.</div>
<a href="${lien}" style="display:inline-block;background:#17806b;color:#fffaf0;text-decoration:none;font-family:Arial,sans-serif;font-weight:bold;font-size:15px;padding:14px 30px;border-radius:999px">Découvrir ce message</a>
<div style="margin-top:12px"><a href="${lien}#parle" style="display:inline-block;background:#fffdf7;color:#b07c1c;border:1.5px solid #f0c04e;text-decoration:none;font-family:Arial,sans-serif;font-weight:bold;font-size:14px;padding:10px 22px;border-radius:999px">✦ Ça m’a parlé</a></div>
<div style="font-family:Arial,sans-serif;font-size:12.5px;color:#6f6a5c;margin:20px auto 0;max-width:400px;line-height:1.55;background:#fff;border:1px dashed #e3c271;border-radius:12px;padding:10px 14px">Garde cet e-mail : le jour où ce message devient pour toi synchronicité, même dans plusieurs semaines, clique sur « ✦ Ça m’a parlé ». La date sera consignée dans ton carnet.</div>
</div></div></div>
<p style="margin:18px auto 0;font-family:Arial,sans-serif;font-size:11.5px;color:#8fa8ae;text-align:center;line-height:1.6;padding:0 12px">Tu reçois ces messages parce que tu t’es inscrit·e au Scarabée, le générateur de synchronicités de Psycho-Intuition.<br>
<a href="${lienPerso('carnet', ab.email)}" style="color:#cfe3e4">Mon carnet</a> · <a href="${lienPerso('reglages', ab.email)}" style="color:#cfe3e4">Changer de rythme ou me désinscrire</a></p>
</div></div>`;
  const r = await sendEmail({ to: ab.email, senderName: 'Psycho-Intuition', subject: '✦ Le Scarabée t’apporte un clin d’œil', html, fond: '#0c2c3a' });
  if (!r.ok) { await redis.del(cleSigne(jeton)); return false; }
  await redis.lpush(cleCarnet(ab.email), jeton);
  await redis.incr('synchro_envois:' + s.id);
  ab.envoyes = [...(ab.envoyes || []), s.id]; ab.derniereFamille = s.famille; ab.nbEnvois = (ab.nbEnvois || 0) + 1; ab.dernier = Date.now();
  return true;
}

// ---------- Fin d’un tour ----------
// Quand une personne a reçu tous les messages, on ne recommence pas en silence : on lui demande si elle
// veut repartir pour un tour. Si elle dit oui, Sylviane est prévenue (pour préparer un nouveau lot).
const NOTIFIER = process.env.BREVO_REPLY_TO_EMAIL;
const nbActifs = () => VIVIER.filter((x) => !x.off).length;
async function annoncerFinTour(ab) {
  const lien = lienPerso('nouveau-tour', ab.email);
  const r = await sendEmail({ to: ab.email, senderName: 'Psycho-Intuition', subject: '✦ Tu as reçu tous les messages du Scarabée', fond: '#0c2c3a',
    html: `<div style="background:#0c2c3a;padding:0 0 30px;font-family:Georgia,'Times New Roman',serif"><div style="max-width:520px;margin:0 auto">
<img src="${IMAGES}bandeau.jpg" width="520" alt="" style="display:block;width:100%;max-width:520px;height:auto;border:0">
<div style="margin:16px 12px 0;background:#fbf6ea;border:1px solid #d9b45a;border-radius:20px;padding:26px 24px;text-align:center;color:#12384a">
<div style="font-size:26px;line-height:1.25;margin:0 0 12px">Un tour complet${ab.prenom ? ', ' + esc(ab.prenom) : ''} !</div>
<p style="font-size:16px;line-height:1.6;margin:0 0 18px">Le Scarabée t’a apporté ses ${nbActifs()} messages : poèmes, œuvres, histoires vraies, curiosités… Ils restent tous dans ton carnet.</p>
<p style="font-size:16px;line-height:1.6;margin:0 0 20px">Veux-tu repartir pour un tour ? Les messages reviendront dans un autre ordre, au même rythme.</p>
<a href="${lien}" style="display:inline-block;background:#17806b;color:#fffaf0;text-decoration:none;font-family:Arial,sans-serif;font-weight:bold;font-size:15px;padding:14px 30px;border-radius:999px">Oui, je repars pour un tour</a>
<p style="font-family:Arial,sans-serif;font-size:13px;color:#6f6a5c;margin:18px 0 0">Sinon, tu n’as rien à faire : le Scarabée se met en pause.</p></div>
<p style="margin:18px auto 0;font-family:Arial,sans-serif;font-size:11.5px;color:#8fa8ae;text-align:center;line-height:1.6;padding:0 12px"><a href="${lienPerso('carnet', ab.email)}" style="color:#cfe3e4">Mon carnet</a> · <a href="${lienPerso('reglages', ab.email)}" style="color:#cfe3e4">Mes réglages</a></p>
</div></div>` });
  return r.ok;
}
async function nouveauTour(email) {
  const ab = await redis.get(cleAb(email));
  if (!ab || ab.statut !== 'actif') return pageReglages(email, ab || { statut: 'aucun' }, 'Tu n’es pas inscrit·e (ou plus).');
  if (!ab.finTour) return pageReglages(email, ab, 'C’est noté : le Scarabée continue de t’apporter ses messages.');
  ab.envoyes = []; ab.tours = (ab.tours || 1) + 1; delete ab.finTour;
  ab.prochain = prochainEnvoi(ab.rythme); await redis.set(cleAb(email), ab); await redis.sadd('synchro_actifs', email);
  if (NOTIFIER) {
    try {
      await sendEmail({ to: NOTIFIER, senderName: 'Le Scarabée', subject: 'Le Scarabée : un·e abonné·e repart pour un tour',
        html: `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.6;color:#222;max-width:520px"><p>${esc(ab.prenom || 'Un·e abonné·e')} (${esc(email)}) a reçu les ${nbActifs()} messages du Scarabée et a choisi de repartir pour un tour (tour n° ${ab.tours}, rythme : ${esc((RYTHMES[ab.rythme] || RYTHMES.semaine).nom.toLowerCase())}).</p><p>C’est peut-être le moment de préparer un nouveau lot de messages.</p></div>` });
    } catch (err) { console.log('[synchro] notification nouveau tour:', err.message); }
  }
  return pageReglages(email, ab, 'C’est reparti ! Le Scarabée t’apportera de nouveau ses messages, dans un autre ordre.');
}

// Appelé chaque heure : envoie les signes arrivés à échéance (dans la limite du plafond quotidien).
async function tic(maintenant = Date.now()) {
  const h = heureParis(maintenant);
  if (h < 9 || h >= 21) return { envoyes: 0, raison: 'nuit' };
  const jour = new Intl.DateTimeFormat('fr-CA', { timeZone: 'Europe/Paris' }).format(new Date(maintenant));
  const emails = await redis.smembers('synchro_actifs');
  let envoyes = 0;
  for (const email of emails) {
    if (envoyes >= PAR_TIC) break;
    const ab = await redis.get(cleAb(email));
    if (!ab || ab.statut !== 'actif') { await redis.srem('synchro_actifs', email); continue; }
    if (ab.prochain > maintenant || ab.finTour) continue;
    if (!VIVIER.some((x) => !x.off && !(ab.envoyes || []).includes(x.id))) { // tous les messages reçus
      if (await annoncerFinTour(ab)) { ab.finTour = Date.now(); await redis.set(cleAb(email), ab); }
      continue;
    }
    const deja = Number(await redis.get('synchro_jour:' + jour)) || 0;
    if (deja >= PLAFOND_JOUR) { ab.prochain = maintenant + crypto.randomInt(3, 9) * 3600000; await redis.set(cleAb(email), ab); continue; }
    if (await envoyerSigne(ab)) {
      envoyes++;
      await redis.incr('synchro_jour:' + jour); await redis.expire('synchro_jour:' + jour, 3 * 86400);
      ab.prochain = prochainEnvoi(ab.rythme, maintenant);
    } else ab.prochain = maintenant + 3 * 3600000; // envoi raté : nouvel essai plus tard
    await redis.set(cleAb(email), ab);
  }
  return { envoyes };
}

// ---------- Pages ----------
// Empreinte de version (calculée au démarrage) : la page la compare au serveur et propose de rafraîchir si elle a changé.
let VERSION = '';
function gabarit(titre, corps, { description = '', index = false, manifeste = BASE + '/manifest.webmanifest' } = {}) {
  return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(titre)}</title>${description ? `<meta name="description" content="${esc(description)}">` : ''}<meta name="robots" content="${index ? 'index, follow' : 'noindex'}">
${index ? `<link rel="canonical" href="${BASE}"><meta property="og:title" content="${esc(titre)}"><meta property="og:description" content="${esc(description)}">` : ''}
<link rel="manifest" href="${manifeste}"><link rel="apple-touch-icon" href="${BASE}/icone-180.png"><meta name="theme-color" content="#0c2c3a">
<meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="Le Scarabée"><meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<style>@import url('https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,600;0,700;1,500;1,600&family=Manrope:wght@400;500;600;700&display=swap');
*{box-sizing:border-box}body{margin:0;font-family:Manrope,-apple-system,sans-serif;color:#eef3f1;min-height:100vh;line-height:1.6;
background:linear-gradient(180deg,#0c2c3a 0,rgba(12,44,58,0) 130px),radial-gradient(circle at 50% 150px,rgba(47,183,196,.20),transparent 150px),radial-gradient(ellipse 90% 340px at 50% 160px,rgba(47,183,196,.10),transparent),radial-gradient(ellipse at 100% 80%,rgba(240,138,106,.10),transparent 50%),radial-gradient(ellipse at 0% 60%,rgba(43,95,174,.22),transparent 55%),#0c2c3a;background-attachment:scroll,fixed,fixed,fixed,fixed}
html{background:#0c2c3a}
body::before{content:'';position:fixed;inset:0;pointer-events:none;opacity:.8;
background-image:radial-gradient(1.2px 1.2px at 12% 18%,#fff6d6,transparent),radial-gradient(1px 1px at 28% 72%,#bff3ea,transparent),radial-gradient(1.5px 1.5px at 44% 34%,#fff6d6,transparent),radial-gradient(1px 1px at 63% 12%,#fff,transparent),radial-gradient(1.3px 1.3px at 78% 56%,#f4c64f,transparent),radial-gradient(1px 1px at 88% 28%,#bff3ea,transparent),radial-gradient(1.2px 1.2px at 8% 84%,#f4c64f,transparent),radial-gradient(1px 1px at 52% 90%,#fff,transparent),radial-gradient(1.4px 1.4px at 93% 86%,#fff6d6,transparent),radial-gradient(1px 1px at 36% 50%,#fff,transparent);
background-size:420px 420px}
main{position:relative}
main{max-width:640px;margin:0 auto;padding:calc(40px + env(safe-area-inset-top)) calc(16px + env(safe-area-inset-right)) calc(48px + env(safe-area-inset-bottom)) calc(16px + env(safe-area-inset-left))}a{color:#f0c04e}
.kicker{font-size:12px;letter-spacing:.18em;text-transform:uppercase;color:#f0c04e;font-weight:700;margin:0 0 10px;text-align:center}
h1{font-family:'Cormorant Garamond',serif;font-weight:700;font-size:clamp(32px,7vw,46px);line-height:1.1;margin:0 0 18px;text-align:center}
.carte{position:relative;background:linear-gradient(180deg,#fffaf0,#f7efdc);color:#12384a;border-radius:22px;border:1px solid rgba(240,192,78,.75);box-shadow:0 0 0 6px rgba(240,192,78,.08),0 0 40px -6px rgba(47,183,196,.35),0 30px 70px -30px rgba(0,0,0,.85);margin-top:44px}
.carte::after{content:'';position:absolute;inset:8px;border:1px solid rgba(201,147,47,.35);border-radius:16px;pointer-events:none}
.medaillon{position:absolute;left:50%;top:0;transform:translate(-50%,-50%);width:76px;height:76px;border-radius:50%;border:3px solid #f0c04e;box-shadow:0 8px 24px -6px rgba(0,0,0,.6),0 0 0 6px rgba(12,44,58,.9);overflow:hidden;z-index:2;background:#0c2c3a}
.medaillon img{width:100%;height:100%;display:block}
.visuel{position:relative;border-radius:22px 22px 0 0;overflow:hidden}
.visuel .credit{position:absolute;right:0;bottom:0;max-width:70%;background:rgba(7,29,39,.62);color:#dfe9ea;border-radius:10px 0 0 0;padding:3px 9px;font-size:10.5px;text-align:right}
.ornement{display:flex;align-items:center;gap:10px;margin:18px 0;color:#c9932f;font-size:13px;letter-spacing:.4em}
.ornement::before,.ornement::after{content:'';flex:1;height:1px;background:linear-gradient(90deg,transparent,rgba(201,147,47,.6),transparent)}
.legende{margin:20px 0 0;font-size:13.5px;line-height:1.55;color:#5f7379;text-align:center}.legende span{display:block;font-size:10.5px;letter-spacing:.18em;text-transform:uppercase;color:#b07c1c;margin-bottom:4px}
.echo{margin:16px 0 0;font-size:14px;color:#6b7f86;font-style:italic;text-align:center}
.visuel img{display:block;width:100%;height:auto;max-height:70vh;object-fit:contain;background:#0a2230}
.carte .corps{padding:46px 24px 26px;position:relative}.regard{font-style:italic;color:#4f7480;text-align:center;margin:0 0 16px}
.texte p{font-family:'Cormorant Garamond',serif;font-size:21px;line-height:1.5;margin:0 0 14px}
.source{font-size:13px;color:#8a8270;margin:0 0 18px}.ouverture{font-size:16px;line-height:1.6;margin:0 0 14px}
.question{font-family:'Cormorant Garamond',serif;font-style:italic;font-size:23px;line-height:1.4;color:#17806b;text-align:center;margin:0}
.meditation{text-align:center;margin:0}.meditation small{display:block;font-size:11px;letter-spacing:.18em;text-transform:uppercase;color:#b07c1c;margin-bottom:8px}.meditation blockquote{margin:0;font-family:'Cormorant Garamond',serif;font-style:italic;font-size:22px;line-height:1.45;color:#17806b}.meditation cite{display:block;font-style:normal;font-size:13px;color:#8a8270;margin-top:10px}
.credit{font-size:11px;color:#8a9aa0;padding:6px 12px;text-align:right}
button,.bouton{display:inline-block;border:0;border-radius:999px;padding:13px 26px;font:inherit;font-weight:700;font-size:15.5px;cursor:pointer;text-decoration:none;background:#17806b;color:#fffaf0}
.centre{text-align:center}.cache{display:none}
.parle{margin-top:22px;padding-top:18px;border-top:1px solid #e6dfcc;text-align:center}
.parle button{background:#fff;color:#17806b;border:1.5px solid #9fd8c7}.parle button.on{background:#d99a2b;color:#fff;border-color:#d99a2b}
.parle textarea{width:100%;margin-top:12px;border:1px solid #d8d2c0;border-radius:12px;padding:10px 12px;font:inherit;font-size:15px;min-height:80px;color:#12384a}
.petit{font-size:13px;color:#7d8a8f}.clair{color:#cfe0e0}
form .champ{width:100%;min-height:48px;border:1px solid rgba(255,255,255,.2);border-radius:12px;padding:0 14px;font:inherit;font-size:16px;background:rgba(255,255,255,.07);color:#eef3f1;margin:6px 0 12px}
form label{font-weight:600;font-size:14px}.choix label{display:flex;gap:10px;align-items:center;padding:6px 0;font-weight:500}.choix input{width:18px;height:18px}
.bloc{background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);border-radius:16px;padding:18px;margin:18px 0}
.liste a{display:flex;gap:12px;align-items:center;padding:10px;border-radius:12px;text-decoration:none;color:#eef3f1;border:1px solid rgba(255,255,255,.08);margin:0 0 8px;background:rgba(255,255,255,.04)}
.liste img{width:56px;height:56px;object-fit:cover;border-radius:10px;flex:none;background:#0a2230}.liste small{display:block;color:#a9c4c8}
.installer{margin-top:22px}.installer button{background:transparent;color:#a9c4c8;border:1px solid rgba(255,255,255,.15);padding:8px 16px;font-size:13px;font-weight:600}
.installer div{margin:10px auto 0;max-width:460px;text-align:left;font-size:13px;line-height:1.6;color:#cfe0e0;background:rgba(255,255,255,.05);border-radius:12px;padding:12px 14px}
footer{margin-top:36px;text-align:center;color:#7f9aa2;font-size:13px}.sig{font-family:'Cormorant Garamond',serif;color:#f0c04e;letter-spacing:.08em;font-size:18px}</style></head>
<body><main>${corps}<footer><div class="sig">· Psycho-Intuition ·</div><a href="${SITE}/">psycho-intuition.fr</a>
<div class="installer" id="installer"><button type="button" aria-expanded="false" onclick="var d=this.nextElementSibling;d.hidden=!d.hidden;this.setAttribute('aria-expanded',String(!d.hidden))">📲 Ajouter les synchronicités à ton écran d’accueil</button>
<div hidden>Ouvre de préférence cette page depuis <b>ton carnet</b> (lien en bas de chaque message) : l’icône t’y ramènera directement.<br><br>
iPhone : <b>menu de la barre d’adresse (icône ≡ ou •••) → Partager → « Sur l’écran d’accueil »</b> ou « Ajouter à l’écran d’accueil ».<br>
Android : <b>Menu ⋮ → « Ajouter à l’écran d’accueil »</b>.<br>
Ordinateur : <b>icône d’installation dans la barre d’adresse</b> (Chrome, Edge) ou <b>Fichier → Ajouter au Dock</b> (Safari).</div></div>
<script>if(window.matchMedia('(display-mode: standalone)').matches||navigator.standalone)document.getElementById('installer').hidden=true;</script></footer></main><div id="maj" hidden style="position:fixed;left:50%;bottom:calc(18px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:50;background:#fbf6ea;color:#12384a;border:1px solid #d9b45a;border-radius:999px;padding:8px 8px 8px 18px;box-shadow:0 8px 28px rgba(0,0,0,.35);font-size:14px;width:max-content;max-width:calc(100vw - 24px)">✦ Une nouvelle version est disponible <button type="button" onclick="location.reload()" style="margin-left:8px;background:#17806b;color:#fffaf0;border:0;border-radius:999px;padding:7px 14px;font:inherit;font-weight:700;cursor:pointer">Rafraîchir</button></div>
<script>(function(){var v='${VERSION}',b=document.getElementById('maj');function verif(){fetch('${BASE}/version',{cache:'no-store'}).then(function(r){return r.json()}).then(function(x){if(x&&x.v&&x.v!==v)b.hidden=false}).catch(function(){})}document.addEventListener('visibilitychange',function(){if(!document.hidden)verif()});window.addEventListener('pageshow',function(e){if(e.persisted)verif()});setInterval(verif,600000)})();</script></body></html>`;
}

function pageAccueil(message = '') {
  const options = Object.entries(RYTHMES).map(([k, r]) => `<label><input type="radio" name="frequence" value="${k}"${k === 'semaine' ? ' checked' : ''}> ${r.nom}</label>`).join('');
  return gabarit('Le Scarabée, générateur de synchronicités | Psycho-Intuition', `<p class="centre" style="margin:0 0 10px"><img src="${BASE}/icone-180.png" alt="" width="84" height="84" style="border-radius:22px;box-shadow:0 10px 30px -10px rgba(0,0,0,.6)"></p><p class="kicker">Psycho-Intuition</p>
<h1>Le Scarabée</h1>
<p class="centre" style="margin:-6px 0 18px;font-family:'Cormorant Garamond',Georgia,serif;font-style:italic;font-size:1.25em;color:#f0c04e">un générateur de synchronicités</p>
<p class="centre petit" style="margin:-8px 0 18px"><a href="${BASE}/carnet-acces" id="lien-carnet">📖 Déjà inscrit·e ? Ouvrir mon carnet</a></p>
<script>try{var c=localStorage.getItem('scarabee_carnet');if(c)document.getElementById('lien-carnet').href=c}catch(e){}</script>
<p class="clair">À un moment que tu ne connais pas d’avance, le Scarabée t’apporte un clin d’œil dans ta boîte mail : un fragment de poème, une pensée d’un philosophe, une œuvre d’art à regarder, une histoire vraie étonnante, une invitation à sortir dans la nature, un livre à ouvrir au hasard…</p>
<p class="clair">Le psychiatre Carl Gustav Jung appelait <i>synchronicités</i> ces coïncidences qui prennent du sens pour la personne qui les vit. Personne ne sait si ce sens vient du monde ou de notre regard. Le Scarabée ne prétend pas trancher : il t’offre, au hasard d’un moment, une occasion de prêter attention.</p>
<p class="clair centre" style="font-family:Georgia,serif;font-style:italic;font-size:1.08em;color:#9fdccf">Ces messages peuvent surprendre, instruire, émouvoir, séduire, faire sourire ou émerveiller. Et parfois, par-dessus tout cela, faire synchronicité.</p>
<p class="clair">Les Grecs avaient deux mots pour dire le temps. <i>Chronos</i>, celui des horloges, qui se compte et se mesure. Et <i>kairos</i>, le moment opportun : un temps qui ne se compte pas mais se vit, l’instant où quelque chose prend sens pour toi. Le Scarabée arrive au hasard du chronos. Le kairos, c’est toi qui le reconnais.</p>
<div class="bloc"><b>Quand un message te parle</b><p class="clair" style="margin:6px 0 0">Lorsqu’un message devient pour toi synchronicité (sur le moment ou plus tard), reviens cliquer sur « ✦ Ça m’a parlé » : ce clic est horodaté et consigné dans ton carnet. Tu peux aussi y noter en une phrase ce qui s’est passé, pour garder la trace de ce qui a résonné, et du temps qu’il a fallu.</p></div>
${message ? `<div class="bloc">${message}</div>` : `<div id="deja-inscrit" class="bloc centre" hidden><p class="clair" style="margin-top:0">Tu es inscrit·e : le Scarabée t’apporte ses clins d’œil au rythme que tu as choisi.</p><p style="margin:0"><a id="deja-carnet" href="#">📖 Mon carnet</a> · <a id="deja-reglages" href="#">Mes réglages</a></p></div>
<form id="form-inscription" method="post" action="${BASE}/inscription" class="bloc">
<label for="email">Ton adresse e-mail</label><input class="champ" type="email" id="email" name="email" required autocomplete="email">
<label for="prenom">Ton prénom (facultatif)</label><input class="champ" type="text" id="prenom" name="prenom" maxlength="40" autocomplete="given-name">
<div class="choix"><b style="font-size:14px">À quel rythme ?</b>${options}</div>
<p class="petit clair" style="margin:10px 0 14px">Les messages arrivent entre 9 h et 21 h, à des moments tirés au hasard. Tu recevras d’abord un e-mail pour confirmer ton inscription. Tu peux changer de rythme ou te désinscrire à tout moment, en un clic.</p>
<div class="centre"><button type="submit">Recevoir des messages</button></div></form>
<script>try{var c=localStorage.getItem('scarabee_carnet');if(c){document.getElementById('form-inscription').hidden=true;var d=document.getElementById('deja-inscrit');d.hidden=false;document.getElementById('deja-carnet').href=c;document.getElementById('deja-reglages').href=c.replace('/carnet?','/reglages?');var l=document.getElementById('lien-carnet');if(l)l.parentNode.hidden=true}}catch(e){}</script>`}`,
  { description: 'Le Scarabée : à des moments imprévisibles, recevez un clin d’œil par e-mail – poème, pensée, œuvre d’art, histoire vraie, curiosité de la nature. Un générateur de synchronicités gratuit.', index: !message });
}

async function pageSigne(jeton) {
  const rec = /^[a-f0-9]{24}$/.test(jeton) ? await redis.get(cleSigne(jeton)) : null;
  const s = rec && parId.get(rec.id);
  if (!s) return gabarit('Message introuvable | Psycho-Intuition', `<h1>Ce message n’existe plus</h1><p class="centre"><a href="${BASE}">Le Scarabée, générateur de synchronicités</a></p>`);
  const date = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', dateStyle: 'long' }).format(new Date(rec.envoye));
  const im = await imageDe(s);
  // les vers séparés par « / » passent à la ligne, comme dans le poème
  const texte = s.texte.map((p) => `<p>${esc(remplir(p, rec.params)).replace(/ \/ /g, '<br>')}</p>`).join('');
  return gabarit(s.titre + ' | Le Scarabée', `<p class="kicker">Un clin d’œil pour toi · ${esc(date)}</p>
<h1>${esc(s.titre)}</h1>
<div class="carte">${im ? `<div class="visuel"><img src="${adresseImage(s)}" alt=""><div class="credit">${im.page ? `<a href="${esc(im.page)}" style="color:inherit">${esc(im.credit)}</a>` : esc(im.credit)}</div></div>` : ''}
<div class="corps"><div class="medaillon"><img src="${BASE}/icone-180.png" alt=""></div><p class="regard">${esc(s.regard || 'Prends un instant pour accueillir ce message avant de le découvrir.')}</p>
<div class="centre" id="ouvrir"><button type="button" onclick="document.getElementById('ouvrir').classList.add('cache');document.getElementById('revele').classList.remove('cache')">Découvrir</button></div>
<div id="revele" class="cache"><div class="texte">${texte}</div>
${s.source && s.source !== 'Invitation' && s.source !== 'Question' && s.source !== 'Observation' ? `<p class="source">${esc(s.source)}</p>` : ''}
<div class="ornement">✦</div>
<p class="ouverture">${esc(s.ouverture)}</p><div class="ornement">✦ ✦ ✦</div>${s.citation ? `<div class="meditation"><small>À méditer</small><blockquote>${esc(s.citation.texte).replace(/ \/ /g, '<br>')}</blockquote><cite>${esc(s.citation.auteur)}${s.citation.source ? ', ' + esc(s.citation.source) : ''}</cite></div>` : `<p class="question">${esc(s.question)}</p>`}
${im && im.legende ? `<p class="legende"><span>L’image</span>${esc(im.legende).replace(/\*([^*]+)\*/g, '<i>$1</i>')}</p>` : ''}
<p class="echo">Dans les jours qui viennent, remarque si ce message trouve spontanément un écho autour de toi : une rencontre, un mot, une image, une situation. Il peut aussi n’en trouver aucun, et rester simplement une découverte à savourer pour elle-même.</p>
<div class="parle"><button type="button" id="aime" class="${rec.aime ? 'on' : ''}">${rec.aime ? '✦ Ce message m’a parlé' : '✦ Ça m’a parlé'}</button>
<p class="petit" id="aime-info">${rec.aime ? 'Noté le ' + esc(new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', dateStyle: 'long' }).format(new Date(rec.aime))) + '.' : 'Lorsque ce message devient pour toi synchronicité, sur le moment ou plus tard, clique sur ce bouton : ce clic est horodaté et consigné dans ton carnet.'}</p>
<textarea id="note" maxlength="600" placeholder="Ce qui s’est passé, en une phrase (facultatif)">${esc(rec.note || '')}</textarea>
<p class="petit" id="note-info"></p></div></div></div></div>
<p class="centre" style="margin-top:18px"><a href="${lienPerso('carnet', rec.email)}">📖 Mon carnet</a></p>
<script>try{localStorage.setItem('scarabee_carnet','${lienPerso('carnet', rec.email)}')}catch(e){}</script>
<script>(function(){var aime=${rec.aime ? 'true' : 'false'},b=document.getElementById('aime'),n=document.getElementById('note'),t;
function envoyer(){return fetch('${BASE}/aime',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({jeton:'${jeton}',aime:aime,note:n.value})}).then(function(r){return r.json()})}
b.onclick=function(){aime=!aime;b.classList.toggle('on',aime);b.textContent=aime?'✦ Ce message m’a parlé':'✦ Ça m’a parlé';envoyer().then(function(j){document.getElementById('aime-info').textContent=aime?'Consigné aujourd’hui.':'Retiré.'})};
n.oninput=function(){clearTimeout(t);t=setTimeout(function(){envoyer().then(function(){document.getElementById('note-info').textContent='Enregistré.'})},900)};
if(location.hash==='#ouvert'||location.hash==='#parle'){document.getElementById('ouvrir').classList.add('cache');document.getElementById('revele').classList.remove('cache')}
if(location.hash==='#parle'){if(!aime)b.click();setTimeout(function(){n.scrollIntoView({behavior:'smooth',block:'center'})},300)}})();</script>`, { manifeste: lienPerso('manifest.webmanifest', rec.email) });
}

async function pageCarnet(email) {
  const jetons = await redis.lrange(cleCarnet(email), 0, 499);
  const recs = jetons.length ? await redis.mget(...jetons.map(cleSigne)) : [];
  const fmt = (ms) => new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(ms));
  const delai = (a, b) => { const j = Math.round((b - a) / JOUR); return j <= 0 ? 'le jour même' : j === 1 ? 'le lendemain' : `${j} jours après`; };
  const lignes = jetons.map((j, i) => [j, recs[i]]).filter(([, r]) => r && parId.get(r.id));
  const aimes = lignes.filter(([, r]) => r.aime);
  const imgs = lignes.length ? await redis.mget(...lignes.map(([, r]) => cleImg(r.id))) : [];
  const avecImage = new Set(lignes.filter((l, i) => imgs[i] && imgs[i].url).map(([, r]) => r.id));
  return gabarit('Mon carnet | Psycho-Intuition', `<p class="centre petit" style="margin:0 0 14px"><a href="${BASE}">← Le Scarabée</a></p><p class="kicker">Le Scarabée</p><h1>Mon carnet</h1>
<p class="clair centre">${lignes.length} message${lignes.length > 1 ? 's' : ''} reçu${lignes.length > 1 ? 's' : ''}${lignes.length ? ` · ${aimes.length} ${aimes.length > 1 ? 'ont' : 'a'} parlé` : ''}</p>
<div class="liste">${lignes.map(([j, r]) => { const s = parId.get(r.id); return `<a href="${BASE}/signe/${j}#ouvert">${avecImage.has(s.id) ? `<img src="${adresseImage(s)}" alt="" loading="lazy">` : '<img alt="">'}<span><b>${r.aime ? '✦ ' : ''}${esc(s.titre)}</b><small>Reçu le ${fmt(r.envoye)}${r.aime ? ` · a parlé ${delai(r.envoye, r.aime)}` : ''}${r.note ? ` · « ${esc(r.note.slice(0, 80))}${r.note.length > 80 ? '…' : ''} »` : ''}</small></span></a>`; }).join('') || '<p class="clair centre">Ton premier message arrivera bientôt.</p>'}</div>
<p class="centre petit"><a href="${lienPerso('reglages', email)}">Changer de rythme ou me désinscrire</a></p>
<script>try{localStorage.setItem('scarabee_carnet','${lienPerso('carnet', email)}')}catch(e){}</script>`, { manifeste: lienPerso('manifest.webmanifest', email) });
}

function pageReglages(email, ab, message = '') {
  const options = Object.entries(RYTHMES).map(([k, r]) => `<label><input type="radio" name="frequence" value="${k}"${(RYTHMES[ab.rythme] ? ab.rythme : 'semaine') === k ? ' checked' : ''}> ${r.nom}</label>`).join('');
  return gabarit('Mes réglages | Psycho-Intuition', `<p class="centre petit" style="margin:0 0 14px"><a href="${BASE}">← Le Scarabée</a></p><p class="kicker">Le Scarabée</p><h1>Mes réglages</h1>${ab.statut === 'aucun' ? `<script>try{localStorage.removeItem('scarabee_carnet')}catch(e){}</script>` : ''}
${message ? `<div class="bloc centre">${message}</div>` : ''}
${ab.statut === 'actif' && ab.finTour ? `<div class="bloc centre"><p class="clair" style="margin:0 0 12px">Tu as reçu tous les messages : le Scarabée est en pause.</p><a href="${lienPerso('nouveau-tour', email)}">Repartir pour un tour</a></div>` : ''}
${ab.statut === 'actif' ? `<form method="post" class="bloc"><div class="choix"><b style="font-size:14px">Rythme des messages</b>${options}</div>
<div class="centre" style="margin-top:12px"><button type="submit" name="action" value="rythme">Enregistrer</button></div></form>
<form method="post" class="bloc centre"><p class="clair" style="margin:0 0 12px">Ne plus recevoir de messages. Ton carnet sera effacé.</p><button type="submit" name="action" value="desinscrire" style="background:transparent;border:1px solid rgba(255,255,255,.3);color:#efe9f7">Me désinscrire</button></form>
<p class="centre"><a href="${lienPerso('carnet', email)}">Mon carnet</a></p>` : `<p class="centre"><a href="${BASE}">Se réinscrire</a></p>`}`);
}

// ---------- Actions ----------
async function inscrire(b) {
  const email = normalizeEmail(b.email);
  if (!EMAIL_RE.test(email) || email.length > 200) return 'invalide';
  if (achatRefuse(email)) return 'refuse';
  const rythme = RYTHMES[b.frequence] ? b.frequence : 'semaine';
  const prenom = String(b.prenom || '').replace(/[<>]/g, '').trim().slice(0, 40);
  const ab = (await redis.get(cleAb(email))) || { email, cree: Date.now(), statut: 'attente', envoyes: [] };
  ab.rythme = rythme; if (prenom) ab.prenom = prenom;
  if (ab.statut === 'actif') { await redis.set(cleAb(email), ab); return 'deja'; }
  // pas plus d'un e-mail de confirmation toutes les 15 minutes pour une même adresse
  if (ab.confirmationEnvoyee && Date.now() - ab.confirmationEnvoyee < 15 * 60 * 1000) { await redis.set(cleAb(email), ab); return 'envoye'; }
  ab.statut = 'attente'; ab.confirmationEnvoyee = Date.now(); await redis.set(cleAb(email), ab);
  await sendEmail({ to: email, senderName: 'Psycho-Intuition', subject: 'Confirme ton inscription au Scarabée',
    html: `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.6;color:#222;max-width:520px"><p>Bonjour${prenom ? ' ' + esc(prenom) : ''},</p>
<p>Pour que le Scarabée t’apporte ses messages, confirme ton inscription :</p>
<p><a href="${lienPerso('confirmer', email)}" style="display:inline-block;background:#17806b;color:#fffaf0;text-decoration:none;font-weight:bold;padding:12px 22px;border-radius:999px">Je confirme</a></p>
<p style="font-size:13px;color:#777">Si tu n’es pas à l’origine de cette demande, ignore simplement cet e-mail : rien ne te sera envoyé.</p></div>` });
  return 'envoye';
}
const MESSAGES_INSCRIPTION = {
  envoye: 'Presque fini : un e-mail de confirmation vient de partir. Clique sur le lien qu’il contient (pense à regarder dans les indésirables).',
  deja: 'Tu es déjà inscrit·e : ton rythme est mis à jour. Le prochain message arrivera quand il voudra.',
  invalide: 'Cette adresse e-mail ne semble pas valide. <a href="' + BASE + '">Réessayer</a>',
  refuse: MESSAGE_INSCRIPTION_REFUSEE,
};

// Ouvrir son carnet sans le lien de l’e-mail (par exemple dans l’appli installée) : un code à 6 chiffres par e-mail.
const cleCode = (e) => 'synchro_code:' + e;
function pageAcces(message = '', email = '') {
  const etapeCode = !!email;
  return gabarit('Mon carnet | Le Scarabée', `<p class="kicker">Le Scarabée</p><h1>Ouvrir mon carnet</h1>
${message ? `<div class="bloc">${message}</div>` : ''}
${etapeCode ? `<form method="post" action="${BASE}/carnet-code" class="bloc"><input type="hidden" name="email" value="${esc(email)}">
<label for="code">Le code reçu par e-mail</label><input class="champ" id="code" name="code" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" maxlength="6" required>
<div class="centre"><button type="submit">Ouvrir mon carnet</button></div></form>
<p class="centre petit"><a href="${BASE}/carnet-acces">Recommencer avec une autre adresse</a></p>`
  : `<form method="post" action="${BASE}/carnet-acces" class="bloc"><p class="clair" style="margin-top:0">Indique l’adresse avec laquelle tu t’es inscrit·e : tu recevras un code pour ouvrir ton carnet ici, y compris dans l’appli installée.</p>
<label for="email">Ton adresse e-mail</label><input class="champ" type="email" id="email" name="email" required autocomplete="email">
<div class="centre"><button type="submit">Recevoir un code</button></div></form>`}
<p class="centre petit"><a href="${BASE}">Retour à l’accueil</a></p>`);
}
async function envoyerCode(b) {
  const email = normalizeEmail(b.email);
  if (!EMAIL_RE.test(email)) return null;
  const ab = await redis.get(cleAb(email));
  const deja = await redis.get(cleCode(email));
  if (ab && ab.statut === 'actif' && !(deja && Date.now() - deja.cree < 2 * 60 * 1000)) {
    const code = String(crypto.randomInt(100000, 1000000));
    await redis.set(cleCode(email), { code, cree: Date.now(), essais: 0 }, { ex: 15 * 60 });
    await sendEmail({ to: email, senderName: 'Psycho-Intuition', subject: 'Ton code pour ouvrir ton carnet du Scarabée',
      html: `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.6;color:#222;max-width:520px"><p>Voici ton code pour ouvrir ton carnet du Scarabée :</p>
<p style="font-size:30px;letter-spacing:.3em;font-weight:bold;color:#12384a">${code}</p>
<p style="font-size:13px;color:#777">Il reste valable 15 minutes. Si tu n’as rien demandé, ignore simplement cet e-mail.</p></div>` });
  }
  return email; // même réponse dans tous les cas : on ne révèle pas qui est inscrit·e
}
async function verifierCode(b) {
  const email = normalizeEmail(b.email);
  const x = await redis.get(cleCode(email));
  if (!x) return null;
  if (x.essais >= 5) { await redis.del(cleCode(email)); return null; }
  if (String(b.code || '').trim() !== x.code) { x.essais++; await redis.set(cleCode(email), x, { ex: 15 * 60 }); return null; }
  await redis.del(cleCode(email));
  return email;
}

async function confirmer(email) {
  const ab = await redis.get(cleAb(email));
  if (!ab) return pageAccueil('Cette inscription n’existe plus. <a href="' + BASE + '">S’inscrire</a>');
  if (achatRefuse(email)) return pageAccueil(MESSAGE_INSCRIPTION_REFUSEE);
  if (ab.statut !== 'actif') {
    ab.statut = 'actif'; ab.confirme = Date.now();
    // premier signe dans les heures qui suivent, à un moment imprévisible
    ab.prochain = dansLaJournee(Date.now() + crypto.randomInt(60, 6 * 60) * 60000); await redis.set(cleAb(email), ab); await redis.sadd('synchro_actifs', email);
  }
  return pageAccueil(`C’est confirmé${ab.prenom ? ', ' + esc(ab.prenom) : ''}. Ton premier message arrivera dans les heures qui viennent, à un moment que tu ne connais pas. <br><br><a href="${lienPerso('carnet', email)}">Mon carnet</a>`);
}

async function aimer(b) {
  const jeton = String(b.jeton || '');
  if (!/^[a-f0-9]{24}$/.test(jeton)) return { status: 400, json: { error: 'jeton' } };
  const rec = await redis.get(cleSigne(jeton));
  if (!rec) return { status: 404, json: { error: 'introuvable' } };
  const avant = !!rec.aime, maintenant = b.aime === true;
  if (maintenant && !avant) { rec.aime = Date.now(); await redis.incr('synchro_aimes:' + rec.id); await redis.lpush('synchro_delais', JSON.stringify({ id: rec.id, j: Math.round((rec.aime - rec.envoye) / 3600000) })); await redis.ltrim('synchro_delais', 0, 4999); }
  if (!maintenant && avant) { rec.aime = null; await redis.decr('synchro_aimes:' + rec.id); }
  if (typeof b.note === 'string') rec.note = b.note.slice(0, 600);
  await redis.set(cleSigne(jeton), rec);
  return { status: 200, json: { ok: true } };
}

async function desinscrire(email) {
  const jetons = await redis.lrange(cleCarnet(email), 0, 999);
  for (const j of jetons) await redis.del(cleSigne(j));
  await redis.del(cleCarnet(email)); await redis.del(cleAb(email)); await redis.srem('synchro_actifs', email);
}

// Statistiques pour la page d'administration (totaux, sans adresses).
async function statistiques() {
  const emails = await redis.smembers('synchro_actifs');
  const abs = emails.length ? await redis.mget(...emails.map(cleAb)) : [];
  const parRythme = {}; for (const a of abs) if (a) parRythme[a.rythme] = (parRythme[a.rythme] || 0) + 1;
  const ids = VIVIER.map((s) => s.id);
  const envois = await redis.mget(...ids.map((i) => 'synchro_envois:' + i)), aimes = await redis.mget(...ids.map((i) => 'synchro_aimes:' + i));
  const signes = VIVIER.map((s, i) => ({ id: s.id, titre: s.titre, famille: s.famille, tonalite: s.tonalite, envois: Number(envois[i]) || 0, aimes: Number(aimes[i]) || 0 }));
  const tonalites = {}; for (const s of signes) { const f = tonalites[s.tonalite] || (tonalites[s.tonalite] = { envois: 0, aimes: 0, signes: 0 }); f.envois += s.envois; f.aimes += s.aimes; f.signes++; }
  const familles = {}; for (const s of signes) { const f = familles[s.famille] || (familles[s.famille] = { envois: 0, aimes: 0, signes: 0 }); f.envois += s.envois; f.aimes += s.aimes; f.signes++; }
  const delais = (await redis.lrange('synchro_delais', 0, 4999)).map((x) => (typeof x === 'string' ? JSON.parse(x) : x)).map((x) => x.j).sort((a, b) => a - b);
  return { abonnes: abs.filter(Boolean).length, parRythme, envois: signes.reduce((a, s) => a + s.envois, 0), aimes: signes.reduce((a, s) => a + s.aimes, 0),
    delaiMedianHeures: delais.length ? delais[Math.floor(delais.length / 2)] : null, familles, tonalites, meilleurs: signes.filter((s) => s.envois).sort((a, b) => b.aimes / b.envois - a.aimes / a.envois || b.aimes - a.aimes).slice(0, 10), vivier: VIVIER.filter((s) => !s.off).length };
}

async function handler(req, res) {
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  const chemin = String(req.chemin || '').replace(/^\/+|\/+$/g, '');
  const q = req.query || {}, b = req.body || {};
  try {
    if (!chemin) return res.status(200).send(pageAccueil(MESSAGES_INSCRIPTION[q.inscription] || ''));
    if (chemin === 'version') { res.setHeader('Content-Type', 'application/json'); res.setHeader('Cache-Control', 'no-store'); return res.status(200).send(JSON.stringify({ v: VERSION })); }
    // Manifeste de l'appli : depuis le carnet ou un message (lien personnel), l'icône ouvre le carnet.
    if (chemin === 'manifest.webmanifest') {
      const e = verifier(q);
      res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
      return res.status(200).send(JSON.stringify({ name: 'Le Scarabée – Psycho-Intuition', short_name: 'Le Scarabée', start_url: e ? lienPerso('carnet', e).replace(SITE, '') : '/scarabee', scope: '/scarabee', display: 'standalone', background_color: '#0c2c3a', theme_color: '#0c2c3a',
        icons: [{ src: '/scarabee/icone-192.png', sizes: '192x192', type: 'image/png' }, { src: '/scarabee/icone-512.png', sizes: '512x512', type: 'image/png' }] }));
    }
    if (chemin === 'carnet-acces') {
      if (req.method === 'POST') { const e = await envoyerCode(b); if (!e) return res.status(200).send(pageAcces('Cette adresse ne semble pas valide.')); res.setHeader('Location', BASE + '/carnet-acces?e=' + encodeURIComponent(e)); return res.status(303).send(''); }
      return res.status(200).send(q.e ? pageAcces('Si cette adresse est inscrite, un code vient de partir (pense aux indésirables).', String(q.e)) : pageAcces());
    }
    if (chemin === 'carnet-code' && req.method === 'POST') {
      const e = await verifierCode(b);
      if (!e) return res.status(200).send(pageAcces('Ce code n’est pas le bon, ou il a expiré.', normalizeEmail(b.email)));
      res.setHeader('Location', lienPerso('carnet', e)); return res.status(303).send('');
    }
    if (chemin === 'images-recherche') {
      res.setHeader('Content-Type', 'application/json');
      const n = await redis.incr('synchro_recherche:' + new Date().toISOString().slice(0, 10)); if (n === 1) await redis.expire('synchro_recherche:' + new Date().toISOString().slice(0, 10), 2 * 86400);
      if (n > 400 || !q.q) return res.status(429).send('[]');
      const r = await fetch('https://commons.wikimedia.org/w/api.php?action=query&format=json&list=search&srnamespace=6&srlimit=12&srsearch=' + encodeURIComponent(String(q.q).slice(0, 120)), { headers: { 'User-Agent': UA_IMAGES } });
      if (!r.ok) return res.status(502).send(JSON.stringify({ erreur: r.status, texte: (await r.text()).slice(0, 200) }));
      const d = await r.json();
      return res.status(200).send(JSON.stringify(((d.query && d.query.search) || []).map((x) => x.title.replace(/^File:/, '')).concat(d.error ? [JSON.stringify(d.error).slice(0, 200)] : [])));
    }
    if (chemin === 'images-etat') {
      const v = await redis.mget(...VIVIER.map((s) => cleImg(s.id)));
      const etat = { total: VIVIER.length, avecImage: 0, introuvables: [], aVerifier: [] };
      VIVIER.forEach((s, i) => { const x = v[i]; if (x && x.url && x.nom === s.image) etat.avecImage++; else if (x && x.nom === s.image) etat.introuvables.push(s.id + ' | ' + s.image); else etat.aVerifier.push(s.id); });
      res.setHeader('Content-Type', 'application/json'); return res.status(200).send(JSON.stringify(etat, null, 1));
    }
    if (chemin === 'inscription') { const etat = req.method === 'POST' ? await inscrire(b) : ''; res.setHeader('Location', BASE + (etat ? '?inscription=' + etat : '')); return res.status(303).send(''); }
    if (chemin === 'confirmer') { const e = verifier(q); return e ? res.status(200).send(await confirmer(e)) : res.status(400).send(pageAccueil('Ce lien n’est pas valide.')); }
    if (chemin.startsWith('signe/')) return res.status(200).send(await pageSigne(chemin.slice(6)));
    if (chemin === 'aime') { if (req.method !== 'POST') return res.status(405).send(''); const r = await aimer(b); res.setHeader('Content-Type', 'application/json'); return res.status(r.status).send(JSON.stringify(r.json)); }
    if (chemin === 'carnet') { const e = verifier(q); return e ? res.status(200).send(await pageCarnet(e)) : res.status(400).send(pageAccueil('Ce lien n’est pas valide.')); }
    if (chemin === 'nouveau-tour') { const e = verifier(q); return e ? res.status(200).send(await nouveauTour(e)) : res.status(400).send(pageAccueil('Ce lien n’est pas valide.')); }
    if (chemin === 'reglages') {
      const e = verifier(q); if (!e) return res.status(400).send(pageAccueil('Ce lien n’est pas valide.'));
      const ab = await redis.get(cleAb(e));
      if (!ab) return res.status(200).send(pageReglages(e, { statut: 'aucun' }, 'Tu n’es pas inscrit·e (ou plus).'));
      if (req.method === 'POST' && b.action === 'desinscrire') { await desinscrire(e); return res.status(200).send(pageReglages(e, { statut: 'aucun' }, 'C’est fait : tu ne recevras plus de messages, et ton carnet est effacé.')); }
      if (req.method === 'POST' && RYTHMES[b.frequence]) { ab.rythme = b.frequence; ab.prochain = prochainEnvoi(ab.rythme); await redis.set(cleAb(e), ab); return res.status(200).send(pageReglages(e, ab, 'Ton nouveau rythme est enregistré.')); }
      return res.status(200).send(pageReglages(e, ab));
    }
    res.setHeader('Location', BASE); return res.status(302).send('');
  } catch (err) {
    console.log('[synchro] erreur:', err.message);
    return res.status(500).send(gabarit('Erreur | Psycho-Intuition', '<h1>Un souci technique</h1><p class="centre">Réessaie dans un instant.</p>'));
  }
}

module.exports = handler;
module.exports.tic = tic;
module.exports.statistiques = statistiques;
module.exports.prochainEnvoi = prochainEnvoi;
module.exports.consignesLivre = consignesLivre;
module.exports.RYTHMES = RYTHMES;
module.exports.choisir = choisir;
module.exports.imageDe = (id) => imageDe(parId.get(id));
VERSION = crypto.createHash('sha1').update([gabarit, pageAccueil, pageSigne, pageCarnet, pageReglages, envoyerSigne].map(String).join('') + JSON.stringify(VIVIER)).digest('hex').slice(0, 12);
