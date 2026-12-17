// api/_email.js
// Envoi d'emails transactionnels via l'API Brevo — même mécanisme que Psycho-Assistant
// (voir biais-cognitifs-db/psycho-assistant/api/_email.js), adapté ici pour l'oracle
// quotidien. Projet Vercel séparé : ses propres variables d'environnement à configurer
// (BREVO_API_KEY notamment — ne réutilise pas celle de Psycho-Assistant, chaque projet a
// les siennes).
// Ce fichier commence par "_" : Vercel ne le traite donc pas comme une route/API publique.

const BREVO_API_KEY = process.env.BREVO_API_KEY;
const SENDER_EMAIL = process.env.BREVO_SENDER_EMAIL || 'contact@psycho-intuition.fr';
const SENDER_NAME = process.env.BREVO_SENDER_NAME || 'Les Oracles Psycho-Intuition';
const REPLY_TO_EMAIL = process.env.BREVO_REPLY_TO_EMAIL || 'sylvianebm@gmail.com';

// Renvoie systématiquement { ok, reason? } — jamais juste "on log et on continue" : l'appelant
// (send-daily-oracle.js) a besoin de savoir si l'email est vraiment parti pour ne marquer un
// abonné comme "notifié aujourd'hui" qu'en cas de succès réel.
// Une panne passagère de Brevo (code 5xx, coupure réseau) est retentée une fois, trois secondes
// plus tard, avant d'être comptée comme un échec.
async function sendEmail(args) {
  const first = await sendEmailOnce(args);
  if (first.ok || !/^brevo_status_5|^exception/.test(first.reason || '')) return first;
  await new Promise((r) => setTimeout(r, 3000));
  return sendEmailOnce(args);
}

// Avec « fond », le message devient une page complète sans marges, de cette couleur d'un bord à
// l'autre de l'écran (sinon, l'app Mail de l'iPhone l'entoure d'une bande blanche).
function pagePleine(html, fond) {
  return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="color-scheme" content="light only"><meta name="supported-color-schemes" content="light">
<style>html,body{margin:0!important;padding:0!important;background:${fond}!important;width:100%!important}</style></head>
<body style="margin:0;padding:0;background:${fond}"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${fond}" style="background:${fond};width:100%"><tr><td style="padding:0">${html}</td></tr></table></body></html>`;
}

async function sendEmailOnce({ to, subject, html, senderName, fond, replyTo }) {
  if (!BREVO_API_KEY) {
    console.log('[email] BREVO_API_KEY manquante, envoi ignoré');
    return { ok: false, reason: 'missing_api_key' };
  }
  if (!to) {
    console.log('[email] destinataire manquant, envoi ignoré');
    return { ok: false, reason: 'missing_recipient' };
  }

  try {
    const res = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        'api-key': BREVO_API_KEY,
        'Content-Type': 'application/json',
        'accept': 'application/json',
      },
      body: JSON.stringify({
        sender: { name: senderName || SENDER_NAME, email: SENDER_EMAIL },
        to: [{ email: to }],
        replyTo: { email: replyTo || REPLY_TO_EMAIL },
        subject,
        htmlContent: fond ? pagePleine(html, fond) : html,
      }),
    });
    if (!res.ok) {
      const text = await res.text();
      console.log('[email] échec envoi Brevo:', res.status, text);
      return { ok: false, reason: 'brevo_status_' + res.status };
    }
    return { ok: true };
  } catch (err) {
    console.log('[email] erreur envoi Brevo:', err.message);
    return { ok: false, reason: 'exception: ' + err.message };
  }
}

// Newsletter : la liste des personnes qui ont coché la case est tenue à jour dans Brevo
// (liste dont l'identifiant est dans BREVO_NEWSLETTER_LIST_ID), pour que Sylviane y envoie ses
// campagnes. Sans cette variable, rien n'est envoyé à Brevo : les préférences restent
// enregistrées ici et pourront être importées plus tard.
async function syncNewsletterContact(email, firstName, subscribed) {
  const listId = Number(process.env.BREVO_NEWSLETTER_LIST_ID);
  if (subscribed && require('./_achatsRefuses').achatRefuse(email)) return { ok: false, reason: 'refuse' };
  if (!BREVO_API_KEY || !Number.isInteger(listId) || listId <= 0) return { ok: false, reason: 'not_configured' };
  const headers = { 'api-key': BREVO_API_KEY, 'Content-Type': 'application/json', accept: 'application/json' };
  try {
    const res = subscribed
      ? await fetch('https://api.brevo.com/v3/contacts', { method: 'POST', headers,
          body: JSON.stringify({ email, listIds: [listId], updateEnabled: true, ...(firstName ? { attributes: { PRENOM: firstName } } : {}) }) })
      : await fetch(`https://api.brevo.com/v3/contacts/lists/${listId}/contacts/remove`, { method: 'POST', headers,
          body: JSON.stringify({ emails: [email] }) });
    if (!res.ok && res.status !== 400) console.log('[newsletter] Brevo', res.status, (await res.text()).slice(0, 200));
    return { ok: res.ok };
  } catch (err) {
    console.log('[newsletter] erreur Brevo:', err.message);
    return { ok: false, reason: err.message };
  }
}

function escapeHtml(s) {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

// Même format que formatDate() côté page web (index.html) : jour de la semaine avec
// majuscule initiale (toLocaleDateString le rend en minuscule par défaut en fr-FR).
// Jour de la semaine, jour et mois à l'heure de Paris (l'envoi part de serveurs en UTC).
function parisParts(date = new Date()) {
  const parts = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', weekday: 'long', day: 'numeric', month: 'numeric', year: 'numeric' }).formatToParts(date);
  const get = (t) => (parts.find((p) => p.type === t) || {}).value;
  return { weekday: get('weekday'), day: Number(get('day')), month: Number(get('month')), year: Number(get('year')) };
}

// Dimanche de Pâques (calendrier grégorien), renvoyé en numéro de jour de l'année comparable.
function paques(year) {
  const a = year % 19, b = Math.floor(year / 100), c = year % 100, d = Math.floor(b / 4), e = b % 4;
  const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1;
  return Date.UTC(year, month - 1, day);
}

// Guirlande du jour : les fêtes d'abord, sinon la saison.
function guirlandeDuJour({ day, month, year }) {
  const jour = Date.UTC(year, month - 1, day), p = paques(year), J = 86400000;
  if (month === 12) return 'noel';
  if (month === 10 && day >= 20) return 'halloween';
  if (month === 2 && day >= 10 && day <= 14) return 'saint-valentin';
  if (jour >= p - 7 * J && jour <= p + J) return 'paques';
  if (month === 9 && day <= 15) return 'rentree';
  return month <= 2 ? 'hiver' : month <= 5 ? 'printemps' : month <= 8 ? 'ete' : 'automne';
}

// Le clin d'œil du jour : une petite phrase d'humour, qui tourne chaque jour.
const CLINS_DOEIL = [
  'Le biais du jour a été tiré au hasard. Promis, ce n’est pas un biais de confirmation.',
  'Si ce biais ne te concerne pas du tout, c’est peut-être justement lui.',
  'Ton cerveau fait de son mieux. Parfois, son mieux est un raccourci.',
  'Aucun neurone n’a été maltraité pendant la préparation de cet e-mail.',
  'Les biais cognitifs, c’est comme les clés : on les cherche partout, sauf là où ils sont.',
  'Deux cartes par jour, c’est moins que cinq fruits et légumes, et presque aussi bon pour la santé.',
  'Lire un biais le matin ne t’en protège pas de la journée. Mais tu le reconnaîtras peut-être quand il passera dire bonjour.',
  'Si tu ne te souviens plus de la carte d’hier, c’est normal : ta mémoire a, elle aussi, ses petits arrangements.',
  'Aujourd’hui, ton méli-mélo a le droit de rester un peu emmêlé.',
  'Ce message t’arrive à la même heure chaque jour. Ton cerveau appelle ça une habitude. Toi, tu peux appeler ça un rituel.',
  'Les biais ne sont pas des défauts de fabrication. Ce sont des raccourcis qui ont oublié de demander leur chemin.',
  'La bonne nouvelle : tu n’as pas à tout changer aujourd’hui. La meilleure : personne ne le fait.',
  'Si une carte te paraît évidente, relis-la demain. Si elle te paraît absurde, relis-la après-demain.',
  'Ton cerveau est un excellent conteur. Aujourd’hui, tu as le droit de lui demander ses sources.',
  'Douter un peu, c’est déjà penser beaucoup.',
  'Tu n’es pas obligé·e d’être d’accord avec la carte du jour. Mais regarde quand même pourquoi.',
  'Si tu as lu ce message en diagonale, pas de souci : ton attention fait le tri, c’est son métier.',
  'Ce matin, ton cerveau a déjà pris des centaines de petites décisions sans toi. Lire cette carte, au moins, c’est toi qui l’as choisi.',
  'Reconnaître ses biais, c’est un premier pas vers la sagesse. Les reconnaître avec humour, c’en est un deuxième.',
  'Ton cerveau n’est pas mal fichu : il est économe. Les biais, ce sont ses petites économies.',
  'Hasard ou synchronicité ? Le tirage du jour te laisse choisir.',
  'Le biais du jour n’a rien de personnel. Il dit bonjour à tout le monde.',
  'Si tu as l’impression d’avoir déjà croisé ce biais quelque part, c’est normal : il est partout.',
  'Ton cerveau, c’est 2 % de ton poids et 20 % de ton énergie. Pas étonnant qu’il cherche des raccourcis.',
  'Les certitudes, c’est comme les mots de passe : mieux vaut les changer de temps en temps.',
  'Si ce biais te fait penser à quelqu’un, c’est intéressant. S’il te fait penser à toi : touché, mais pas coulé.',
  'Chaque jour, un biais tombe le masque. Les plus de 300 autres font semblant de n’avoir rien vu.',
  'Ton petit vélo dans la tête a le droit de faire une pause aujourd’hui.',
  'Cette carte ne te demande pas d’être parfait·e. Ton petit juge intérieur s’en charge déjà très bien.',
  'Une technique par jour : à la fin de l’année, ta boîte à outils intérieure sera mieux rangée que ton tiroir à bazar.',
];
function clinDoeil(date = new Date()) {
  const jour = Math.floor(date.getTime() / 86400000);
  return CLINS_DOEIL[jour % CLINS_DOEIL.length];
}

// Un bonjour différent selon le jour de la semaine.
const SALUTS = { lundi: 'Bon lundi', mardi: 'Joli mardi', mercredi: 'Doux mercredi', jeudi: 'Beau jeudi', vendredi: 'Joyeux vendredi', samedi: 'Paisible samedi', dimanche: 'Doux dimanche' };

// Objet de l'e-mail : le jour et les sous-titres des deux cartes du jour.
function dailySubject(biaisEntry, techEntry) {
  const { weekday } = parisParts();
  const st = [biaisEntry && biaisEntry.sous_titre, techEntry && techEntry.sous_titre].filter(Boolean).join(' · ');
  return `☀️ Ton oracle de ce ${weekday}${st ? ' : ' + st : ''}`;
}

function formatDate() {
  const s = new Date().toLocaleDateString('fr-FR', { timeZone: 'Europe/Paris', weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
  return s.charAt(0).toUpperCase() + s.slice(1);
}

// Carte HTML simple (pas de JS, pas de flip — ce n'est qu'un email) pour une fiche biais ou
// technique du jour. Les couleurs reprennent exactement celles de la page web (index.html,
// règles #oracle-biais/#oracle-techniques sur .oracle-prompt et .mantra) : bleu pour les
// biais, saumon pour les techniques — jamais le fond jaune/brun générique d'avant.
const KIND_STYLE = {
  biais: {
    accent: '#0057a3',
    tagColor: '#8a8a8a',
    promptColor: '#0d3a5c',
    promptBg: '#eaf2fa',
    promptBorder: '#0070C0',
    mantraColor: '#0057a3',
  },
  techniques: {
    accent: '#C77B6F',
    tagColor: '#8a8a8a',
    promptColor: '#6b2b24',
    promptBg: '#fbe9e6',
    promptBorder: '#c4574a',
    mantraColor: '#8a3b32',
  },
};

function ficheEmailBlock({ e, kind, sansTitre = false }) {
  const style = KIND_STYLE[kind];
  const title = escapeHtml(e.title || '');
  const tag = escapeHtml(kind === 'biais' ? (e.type || '') : (e.category || ''));
  const short = escapeHtml((e.oracle_version || e.definition || e.principe || '').split(/À\s*(?:observer|essayer)\s*aujourd['’]hui\s*:/)[0].trim());
  const promptMatch = (e.oracle_version || '').match(/À\s*(?:observer|essayer)\s*aujourd['’]hui\s*:\s*([\s\S]*)$/);
  const prompt = promptMatch ? escapeHtml(promptMatch[1].trim()) : '';
  const mantra = escapeHtml(e.mantra || '');
  const sousTitre = escapeHtml(e.sous_titre || '');
  const situation = kind === 'techniques' ? escapeHtml(e.situation || '') : '';
  const voix = kind === 'biais' ? escapeHtml(e.petite_voix || '') : '';
  const mention = kind === 'biais' ? escapeHtml(e.mention || '') : '';
  return `
    <div style="background:#ffffff; border:1px solid #e4ddcb; border-radius:14px; padding:20px 22px; margin:0 0 20px;">
      ${tag && !sansTitre ? `<div style="font-size:10px; letter-spacing:.1em; text-transform:uppercase; color:${style.tagColor}; background:#eee7d8; display:inline-block; padding:3px 9px; border-radius:100px; margin-bottom:8px;">${tag}</div>` : ''}
      ${sansTitre ? '' : `<h2 style="font-family:Georgia,'Times New Roman',serif; font-size:19px; font-weight:700; color:${style.accent}; margin:6px 0 2px;">${title}</h2>`}
      ${sousTitre ? `<div style="font-family:Georgia,'Times New Roman',serif; font-style:italic; font-size:${sansTitre ? 19 : 16}px; color:${kind === 'biais' ? '#2a7f7e' : '#8a3b32'}; margin:${sansTitre ? '0 0 8px' : '2px 0 4px'};">${sousTitre}</div>` : ''}
      ${tag && sansTitre ? `<div style="font-size:10px; letter-spacing:.1em; text-transform:uppercase; color:${style.tagColor}; background:#eee7d8; display:inline-block; padding:3px 9px; border-radius:100px; margin-bottom:10px;">${tag}</div>` : ''}
      ${situation ? `<p style="font-size:15px; line-height:1.5; color:#2c2c2c; margin:0 0 12px;">Pour ces moments où <span style="font-family:Georgia,'Times New Roman',serif; font-style:italic; color:${style.mantraColor};">${situation}</span></p>` : ''}
      ${voix ? `<p style="font-size:15px; line-height:1.5; color:#2c2c2c; margin:0 0 12px;">Tu t’es peut-être dit&#160;: <span style="font-family:Georgia,'Times New Roman',serif; font-style:italic; color:${style.accent};">«&#8239;${voix}&#8239;»</span></p>` : ''}
      <p style="font-size:14px; line-height:1.6; color:#333; font-style:italic; margin:0 0 12px;">${short}</p>
      ${prompt ? `<div style="font-size:14px; line-height:1.6; color:${style.promptColor}; background:${style.promptBg}; border-left:3px solid ${style.promptBorder}; border-radius:6px; padding:12px 14px;">${prompt}</div>` : ''}
      ${mantra ? `<div style="margin-top:16px; text-align:center; font-family:Georgia,'Times New Roman',serif; font-style:italic; font-size:19px; color:${style.mantraColor}; padding:12px 8px; border-top:1px solid #e4ddcb; border-bottom:1px solid #e4ddcb;">«&#8239;${mantra}&#8239;»</div>` : ''}
      ${mention ? `<p style="margin:10px 0 0; text-align:center; font-size:11px; line-height:1.4; color:#8a8a8a; font-style:italic;">✦ ${mention}</p>` : ''}
    </div>
  `;
}

function titreCarte(e, kind) {
  if (kind === 'biais') return require('./biais-pages.js').outils.joliTitre(e.title || '');
  const tp = require('./techniques-pages.js');
  return require('./biais-pages.js').outils.joliTitre(e.title || '', tp.NOMS, tp.SIGLES);
}

function dailyOracleEmailHtml({ biaisEntry, techEntry, unsubscribeUrl, preferencesUrl, firstName, titresCartes = true }) {
  const today = formatDate();
  const { weekday, day, month, year } = parisParts();
  const estPaques = Date.UTC(year, month - 1, day) === paques(year);
  const salut = month === 1 && day <= 7 ? 'Bonne année' : month === 10 && day === 31 ? 'Joyeux Halloween'
    : estPaques ? 'Joyeuses Pâques' : month === 9 && day === 1 ? 'Bonne rentrée' : (SALUTS[weekday] || 'Bonjour');
  const decembre = month === 12;
  const greeting = `<span style="font-family:Georgia,'Times New Roman',serif; font-style:italic; font-size:22px; color:#2a7f7e; line-height:1.3;">${salut}${firstName ? ', ' + escapeHtml(firstName) : ' à toi'}&#160;!</span><br><br>☕ Café, thé, ou juste un moment pour toi&#160;: voici tes deux cartes du jour 😊`;
  const st1 = escapeHtml(biaisEntry.sous_titre || '');
  const st2 = escapeHtml(techEntry.sous_titre || '');
  // Une guirlande par saison, celle de Noël en décembre.
  const theme = guirlandeDuJour({ day, month, year });
  const guirlande = 'email-guirlande-' + theme + '.png';
  const EMOJI = { noel: '🎄', hiver: '❄️', printemps: '🌸', ete: '☀️', automne: '🍂', halloween: '🎃', 'saint-valentin': '💕', paques: '🐣', rentree: '✏️' };
  const emoji = EMOJI[theme] || '☀️';
  const motif = (n) => `<img src="https://oracle.psycho-intuition.fr/assets/email-motif-${theme}-${n}.png" width="56" alt="" style="display:block; width:56px; height:auto; margin:0 auto;">`;
  const ps = !decembre ? '' : day <= 24
    ? `P.-S. 🎄 La case du ${day} décembre du <a href="https://psycho-intuition.fr/avent" style="color:#2a7f7e; font-weight:700;">calendrier de l’avant-après</a> t’attend&#160;!`
    : `P.-S. 🎄 Toutes les cases du <a href="https://psycho-intuition.fr/avent" style="color:#2a7f7e; font-weight:700;">calendrier de l’avant-après</a> sont ouvertes, jusqu’à la fin de l’année.`;
  return `
    <div style="background:#fbf6ec; padding:16px 16px 24px; border-radius:18px; max-width:560px; margin:0 auto;">
    <img src="https://oracle.psycho-intuition.fr/assets/${guirlande}" width="520" alt="" style="display:block; width:100%; max-width:520px; height:auto; margin:0 auto 14px;">
    <div style="font-family: -apple-system, sans-serif; max-width: 520px; margin: 0 auto; color: #2c2c2c;">
      <p style="font-size: 16px; text-align:left; margin:0 0 24px;">
        ${greeting}<br><br>
        Un filtre qui colore parfois ton regard, et un outil pour y voir plus clair, dans ta vie, tes émotions ou ta pratique intuitive.<br><br>
        🌺 Alors, quel méli-mélo pointe son nez ce matin&#160;?<br>Et quel outil nous aide à le démêler&#160;? 🌺
      </p>
      ${titresCartes ? `<p style="font-size:12.5px; color:#8892a8; text-align:center; margin:-8px 0 18px;">${today}</p>` : ''}
      <table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 auto; width:100%;">
        <tr>
          <td style="width:70px; vertical-align:middle;">
            <img src="https://oracle.psycho-intuition.fr/assets/personnage-pensif.png" width="60" alt="" style="display:block; width:60px; height:auto;">
          </td>
          <td style="vertical-align:middle; text-align:center;">
            ${titresCartes ? `<div style="font-size:11px; letter-spacing:.12em; text-transform:uppercase; color:#8892a8; margin-bottom:4px;">Le filtre cognitif du jour</div><h1 style="font-family:Georgia,'Times New Roman',serif; color:#0057a3; font-size:22px; line-height:1.25; margin:0;">${escapeHtml(titreCarte(biaisEntry, 'biais'))}</h1>` : `<h1 style="color: #2a7f7e; font-size: 22px; margin:0;">Le filtre cognitif d'aujourd'hui</h1>`}
          </td>
          <td style="width:70px; vertical-align:middle;">${motif(1)}</td>
        </tr>
      </table>
      ${titresCartes ? '<div style="height:14px;"></div>' : `<p style="font-size:12.5px; color:#8892a8; text-align:center; margin:2px 0 18px;">${today}</p>`}
      ${ficheEmailBlock({ e: biaisEntry, kind: 'biais', sansTitre: titresCartes })}
      <img src="https://oracle.psycho-intuition.fr/assets/email-separateur.png" width="160" alt="" style="display:block; width:160px; height:auto; margin:6px auto 20px;">
      <table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 auto; width:100%;">
        <tr>
          <td style="width:70px; vertical-align:middle;">${motif(2)}</td>
          <td style="vertical-align:middle; text-align:center;">
            ${titresCartes ? `<div style="font-size:11px; letter-spacing:.12em; text-transform:uppercase; color:#8892a8; margin-bottom:4px;">La technique du jour</div><h1 style="font-family:Georgia,'Times New Roman',serif; color:#C77B6F; font-size:22px; line-height:1.25; margin:0;">${escapeHtml(titreCarte(techEntry, 'techniques'))}</h1>` : `<h1 style="color: #2a7f7e; font-size: 22px; margin:0;">La technique psychopratique d'aujourd'hui</h1>`}
          </td>
          <td style="width:70px; vertical-align:middle;">
            <img src="https://oracle.psycho-intuition.fr/assets/personnage-serein.png" width="60" alt="" style="display:block; width:60px; height:auto;">
          </td>
        </tr>
      </table>
      ${titresCartes ? '<div style="height:14px;"></div>' : `<p style="font-size:12.5px; color:#8892a8; text-align:center; margin:2px 0 18px;">${today}</p>`}
      ${ficheEmailBlock({ e: techEntry, kind: 'techniques', sansTitre: titresCartes })}
      <table role="presentation" cellpadding="0" cellspacing="0" style="margin:28px auto 0; max-width:480px;">
        <tr>
          <td style="vertical-align:top; font-size:14px; line-height:1.6; color:#2c2c2c; padding-right:16px;">
            Prends le temps de relier les deux cartes${st1 && st2 ? `, «&#8239;<i>${st1}</i>&#8239;» et «&#8239;<i>${st2}</i>&#8239;»` : ''}&#160;: qu'est-ce que ce <b style="color:#2a9ba8;">biais</b> et cet <b style="color:#b5574a;">outil</b>, mis ensemble, te disent de ce que tu vis en ce moment&#160;? Laisse-toi un instant pour méditer là-dessus.
          </td>
          <td style="width:110px; vertical-align:top;">
            <img src="https://oracle.psycho-intuition.fr/assets/personnage-clin-doeil.png" width="94" alt="" style="display:block; width:94px; height:auto;">
          </td>
        </tr>
      </table>
      <p style="font-size: 13px; color: #c9a24b; text-align:center; margin-top:28px;">
        Envie d'aller plus loin&#160;? Retrouve les fiches complètes dans Psycho-Assistant.<br>
        <a href="https://psycho-intuition.fr/psycho-assistant/" style="display:inline-block; margin-top:10px; background:#e8c977; color:#5a4314; font-weight:700; font-size:14px; text-decoration:none; padding:10px 22px; border-radius:100px;">Ouvrir Psycho-Assistant</a>
      </p>
      <p style="font-size:14px; color:#7a6a4a; text-align:center; font-style:italic; margin:30px auto 0; max-width:420px; line-height:1.55;">😉 ${escapeHtml(clinDoeil())}</p>
      <p style="font-size: 16px; color: #2c2c2c; text-align:center; margin-top:24px; line-height:1.6;">
        Que ta journée soit à la fois inspirée et éclairée&#160;! ${emoji}<br>
        <span style="font-family:Georgia,'Times New Roman',serif; font-style:italic; font-size:18px; color:#2a7f7e;">Sylviane</span><br>
        <span style="color:#8892a8; font-size:13px; letter-spacing:.06em;">Psycho-Intuition</span>
      </p>
      <img src="https://oracle.psycho-intuition.fr/assets/email-etoiles.png" width="120" alt="" style="display:block; width:120px; height:auto; margin:14px auto 0;">
      ${ps ? `<p style="font-size:14px; color:#2c2c2c; text-align:center; margin:22px auto 0; max-width:440px; line-height:1.6; background:#fff; border:1px dashed #e8c977; border-radius:12px; padding:10px 14px;">${ps}</p>` : ''}
      <p style="font-size: 11px; color: #999; text-align:center; margin-top:30px;">
        Tu reçois cet email car tu t'es inscrit·e à l'oracle du jour.<br>
        ${preferencesUrl ? `<a href="${preferencesUrl}" style="color:#999;">Gérer mes abonnements</a> · ` : ''}<a href="${unsubscribeUrl}" style="color:#999;">Ne plus recevoir l’oracle du jour</a>
      </p>
    </div>
    </div>
  `;
}

module.exports = { sendEmail, dailyOracleEmailHtml, dailySubject, escapeHtml, syncNewsletterContact };
