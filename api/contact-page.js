// Page Contact de psycho-intuition.fr, avec le design de la nouvelle page d’accueil.
// Le formulaire est traité ici : chaque message est gardé (12 mois au plus, voir _db.js) et
// envoyé à Sylviane par e-mail, avec l’adresse de la personne en « Répondre à ».
// Anti-spam : champ piège invisible, délai minimal de remplissage, limite par adresse IP.
const { coquille, habillage, e } = require('./accueil-modele.js');
const { addContactMessage, underLimit } = require('./_db');
const { sendEmail } = require('./_email');

const S = 'https://psycho-intuition.fr';
const NOTIFY_TO = process.env.BREVO_REPLY_TO_EMAIL;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const TEL = '33699119946';
const OBJETS = [
  'Une question sur les formations',
  'Un accompagnement ou une consultation',
  'Psycho-Assistant',
  'Intuition Master',
  'Une conférence ou un atelier',
  'Autre chose',
];
const RESEAUX = [
  ['Instagram', 'https://www.instagram.com/sylvianebauermotti'],
  ['YouTube', 'https://www.youtube.com/@sylvianebauer-motti'],
  ['TikTok', 'https://www.tiktok.com/@psycho_intuition'],
  ['Substack', 'https://open.substack.com/pub/sylvianebauermotti'],
  ['LinkedIn', 'https://www.linkedin.com/in/sylviane-bauer-motti/'],
  ['Facebook', 'https://www.facebook.com/share/1KiDV1c1C4/?mibextid=wwXIfr'],
];

const CSS = `
.contact-heros{text-align:center;padding-bottom:clamp(90px,10vw,130px)}
.contact-heros .lead{margin-left:auto;margin-right:auto}
.contact-heros .kicker{justify-content:center}
.contact-heros .note{justify-content:center}
.contact-grille{display:grid;grid-template-columns:1.25fr .9fr;gap:clamp(20px,3vw,32px);margin-top:calc(-1 * clamp(60px,8vw,90px));position:relative;z-index:2;align-items:start}
.carte{background:#fff;border:1px solid var(--ligne);border-radius:24px;padding:clamp(24px,3.4vw,38px);box-shadow:0 30px 60px -40px rgba(31,101,119,.55)}
.carte h2{font-size:clamp(1.8rem,3.4vw,2.3rem)}
.carte h3{font-size:1.45rem;margin-bottom:.3em}
.carte p{color:var(--doux)}
.cote{display:grid;gap:clamp(16px,2.4vw,22px)}
.cote .carte{padding:24px 26px}
form.contact{display:grid;gap:16px;margin-top:20px}
form.contact label{display:block;font-weight:600;font-size:.92rem;color:var(--t);margin-bottom:6px}
form.contact input[type=text],form.contact input[type=email],form.contact select,form.contact textarea{width:100%;font:inherit;font-size:16px;color:var(--encre);background:var(--papier);border:1.5px solid #e3dccb;border-radius:14px;padding:13px 15px;transition:border-color .15s,box-shadow .15s}
form.contact textarea{min-height:170px;resize:vertical}
form.contact input:focus,form.contact select:focus,form.contact textarea:focus{outline:none;border-color:var(--t3);box-shadow:0 0 0 4px rgba(64,170,190,.15)}
form.contact .duo-champs{display:grid;grid-template-columns:1fr 1fr;gap:16px}
form.contact .accord{display:flex;gap:10px;align-items:flex-start;font-size:.9rem;color:var(--doux);font-weight:400}
form.contact .accord input{margin-top:4px;width:18px;height:18px;accent-color:var(--t);flex:none}
form.contact .piege{position:absolute;left:-9999px;width:1px;height:1px;overflow:hidden}
form.contact button{justify-self:start;border:0;cursor:pointer;font:600 1rem Inter,sans-serif}
.alerte{border-radius:16px;padding:16px 18px;margin:18px 0 0;font-size:.96rem}
.alerte.ok{background:#e8f5ef;color:#1d5b44;border:1px solid #bfe3d2}
.alerte.ko{background:#fdeeee;color:#8a2f2f;border:1px solid #f3c9c9}
.contact-btns{display:flex;flex-wrap:wrap;gap:10px;margin-top:14px}
.contact-btns .btn{padding:11px 20px;font-size:.92rem}
.reseaux{display:flex;flex-wrap:wrap;gap:8px;margin-top:14px}
.reseaux a{display:inline-block;text-decoration:none;font-size:.88rem;font-weight:600;color:var(--t);background:rgba(64,170,190,.10);border:1px solid rgba(64,170,190,.28);border-radius:999px;padding:8px 14px}
.reseaux a:hover{background:rgba(64,170,190,.18)}
.contact-fin{padding:clamp(48px,7vw,80px) 0 clamp(56px,8vw,96px)}
@media (max-width:860px){.contact-grille{grid-template-columns:1fr}form.contact .duo-champs{grid-template-columns:1fr}form.contact button{justify-self:stretch}}
`;

function corps({ etat = '', valeurs = {} } = {}) {
  const v = (k) => e(valeurs[k] || '');
  const t = Date.now().toString(36);
  const alerte = etat === 'envoye'
    ? '<div class="alerte ok" role="status"><strong>Merci, votre message est bien arrivé.</strong> Je vous réponds sous 48 h ouvrées. Pensez à jeter un œil à vos courriers indésirables si ma réponse tarde.</div>'
    : etat ? `<div class="alerte ko" role="alert">${e(etat)}</div>` : '';
  return `<section class="heros contact-heros"><div class="wrap revele">
  <p class="kicker">Contact</p>
  <h1>Discutons <em>ensemble</em></h1>
  <p class="lead">Au plaisir de vous connaître et de vous accompagner dans votre parcours de développement personnel et intuitif.</p>
  <p class="note"><span>Psycho-Intuition® est basée à Paris</span><span>Réponse sous 48 h ouvrées</span></p>
</div></section>
<section class="contact-fin"><div class="wrap contact-grille">
  <div class="carte revele" id="formulaire">
    <h2>Écrivez-moi</h2>
    <p>Pour une information, une question sur la méthode ou pour fixer un rendez-vous.</p>
    ${alerte}
    ${etat === 'envoye' ? '' : `<form class="contact" method="post" action="#formulaire">
      <div class="duo-champs">
        <div><label for="nom">Votre nom</label><input type="text" id="nom" name="nom" autocomplete="name" maxlength="100" required value="${v('nom')}"></div>
        <div><label for="email">Votre adresse e-mail</label><input type="email" id="email" name="email" autocomplete="email" inputmode="email" maxlength="200" required value="${v('email')}"></div>
      </div>
      <div><label for="objet">Votre demande concerne</label><select id="objet" name="objet">${OBJETS.map((o) => `<option${valeurs.objet === o ? ' selected' : ''}>${e(o)}</option>`).join('')}</select></div>
      <div><label for="message">Votre message</label><textarea id="message" name="message" maxlength="5000" required>${v('message')}</textarea></div>
      <div class="piege" aria-hidden="true"><label for="site">Ne pas remplir</label><input type="text" id="site" name="site" tabindex="-1" autocomplete="off"></div>
      <input type="hidden" name="t" value="${t}">
      <label class="accord"><input type="checkbox" name="accord" value="1" required${valeurs.accord ? ' checked' : ''}><span>J’accepte que ces informations servent uniquement à répondre à ma demande. Elles sont conservées 12 mois au plus (<a href="${S}/mentions-legales-confidentialite">mentions légales et confidentialité</a>).</span></label>
      <button class="btn btn-plein" type="submit">Envoyer mon message</button>
    </form>`}
  </div>
  <div class="cote">
    <div class="carte revele">
      <h3>WhatsApp ou SMS</h3>
      <p>Merci de préciser explicitement votre démarche dans votre premier message.</p>
      <div class="contact-btns"><a class="btn btn-plein" href="https://wa.me/${TEL}">WhatsApp</a><a class="btn btn-ligne" href="sms:+${TEL}">SMS</a></div>
    </div>
    <div class="carte revele">
      <h3>Pas de réponse sous 48 h ?</h3>
      <p>Il arrive qu’un e-mail se perde dans les courriers indésirables, d’un côté ou de l’autre. Vérifiez les vôtres, ou écrivez-moi par WhatsApp ou SMS.</p>
    </div>
    <div class="carte revele">
      <h3>Suivre Psycho-Intuition</h3>
      <p>Retrouvez-moi sur les réseaux, et participez à faire grandir cette communauté 🙏🏻</p>
      <div class="reseaux">${RESEAUX.map(([n, u]) => `<a href="${u}" rel="noopener">${n}</a>`).join('')}</div>
    </div>
  </div>
</div></section>`;
}

async function rendre(opts, { essai }) {
  const hab = await habillage(676);
  return coquille({
    corps: corps(opts), css: CSS, menu: hab.menu, logo: hab.logo, pied: hab.pied,
    titre: 'Contact | Psycho-Intuition', description: 'Une question, un rendez-vous ? Écrivez à Psycho-Intuition, basée à Paris : réponse sous 48 h ouvrées, aussi par WhatsApp ou SMS.',
    canonique: S + '/contact/', ogImage: hab.ogImage, stats: essai ? '' : hab.stats, essai,
    bandeau: 'Essai : nouvelle page Contact. Le site en ligne n’est pas modifié.',
  });
}

const html = (code, contenu) => new Response(contenu, { status: code, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } });
const redirection = (url) => new Response(null, { status: 303, headers: { Location: url, 'Cache-Control': 'no-store' } });

// req : { method, query, body, ip, chemin } ; chemin = adresse de la page (pour la redirection après envoi).
// Renvoie directement une Response (worker Cloudflare).
async function contactPage(req, { essai = false } = {}) {
  if (req.method !== 'POST') {
    const etat = req.query && req.query.envoye ? 'envoye' : '';
    return html(200, await rendre({ etat }, { essai }));
  }
  const b = req.body || {};
  const valeurs = {
    nom: String(b.nom || '').trim().slice(0, 100),
    email: String(b.email || '').trim().slice(0, 200),
    objet: OBJETS.includes(b.objet) ? b.objet : OBJETS[OBJETS.length - 1],
    message: String(b.message || '').trim().slice(0, 5000),
    accord: b.accord === '1',
  };
  const ko = (msg) => rendre({ etat: msg, valeurs }, { essai }).then((h) => html(400, h));
  // robots : champ piège rempli, ou formulaire envoyé en moins de 3 secondes → on fait comme si tout allait bien
  const ouvert = parseInt(String(b.t || ''), 36);
  const robot = String(b.site || '') !== '' || !ouvert || Date.now() - ouvert < 3000;
  if (robot) return redirection(req.chemin + '?envoye=1#formulaire');
  if (!valeurs.nom) return ko('Merci d’indiquer votre nom.');
  if (!EMAIL_RE.test(valeurs.email)) return ko('Cette adresse e-mail ne semble pas valide.');
  if (valeurs.message.length < 5) return ko('Votre message est vide.');
  if (!valeurs.accord) return ko('Merci de cocher la case d’accord pour que je puisse vous répondre.');
  if (!(await underLimit('contact:' + (req.ip || 'inconnu'), 5, 3600))) return ko('Trop de messages envoyés depuis cette connexion : merci de réessayer dans une heure, ou de m’écrire par WhatsApp.');

  const msg = { t: Date.now(), nom: valeurs.nom, email: valeurs.email, objet: valeurs.objet, message: valeurs.message, page: req.chemin };
  try { await addContactMessage(msg); } catch (err) { console.log('[contact] stockage impossible', err.message); }
  const date = new Date(msg.t).toLocaleString('fr-FR', { timeZone: 'Europe/Paris', dateStyle: 'full', timeStyle: 'short' });
  const envoi = await sendEmail({
    to: NOTIFY_TO,
    replyTo: valeurs.email,
    senderName: 'Psycho-Intuition – Contact',
    subject: `✉️ ${valeurs.objet} — ${valeurs.nom}`,
    html: `<div style="font-family:system-ui,-apple-system,sans-serif;max-width:620px;margin:0 auto;padding:24px;color:#22282a">
      <p style="margin:0 0 4px;color:#2E8798;font-size:13px;letter-spacing:.12em;text-transform:uppercase">Nouveau message depuis psycho-intuition.fr</p>
      <h1 style="font-size:22px;margin:0 0 16px;color:#1F6577">${e(valeurs.objet)}</h1>
      <p style="margin:0 0 4px"><strong>${e(valeurs.nom)}</strong> &lt;${e(valeurs.email)}&gt;</p>
      <p style="margin:0 0 18px;color:#6b7677;font-size:14px">${e(date)}</p>
      <div style="white-space:pre-wrap;background:#FBF8F1;border:1px solid #e8e0cc;border-radius:12px;padding:16px;line-height:1.6">${e(valeurs.message)}</div>
      <p style="margin:18px 0 0;color:#6b7677;font-size:13px">Répondez simplement à cet e-mail : la réponse partira vers ${e(valeurs.email)}.</p>
    </div>`,
  });
  if (!envoi.ok) console.log('[contact] e-mail non envoyé', envoi.reason);
  return redirection(req.chemin + '?envoye=1#formulaire');
}

module.exports = { contactPage };
