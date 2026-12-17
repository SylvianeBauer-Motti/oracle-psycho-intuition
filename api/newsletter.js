// api/newsletter.js — formulaire « Abonnez-vous à la newsletter » du site WordPress.
// Le formulaire (bloc « HTML personnalisé », voir scripts/newsletter-form.html) envoie
// l'adresse ici ; on répond par un e-mail de confirmation (double opt-in), et ce n'est qu'au
// clic sur le lien que l'adresse entre dans la liste Brevo de la newsletter
// (BREVO_NEWSLETTER_LIST_ID). Personne ne peut donc inscrire l'adresse de quelqu'un d'autre.
//   POST /api/newsletter {email, website (piège à robots), js}
//        js=1 → réponse JSON (affichée sous le formulaire) ; sinon → petite page HTML.
//   GET  /api/newsletter?action=confirm&email=…&ts=…&token=… → confirme l'inscription.

const {
  normalizeEmail, addNewsletterOnly, underLimit,
  newsletterConfirmToken, verifyNewsletterConfirmToken,
} = require('./_db');
const { sendEmail, syncNewsletterContact, escapeHtml } = require('./_email');
const { achatRefuse, MESSAGE_INSCRIPTION_REFUSEE } = require('./_achatsRefuses');

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SITE_ORIGIN_RE = /^https:\/\/([a-z0-9-]+\.)*psycho-intuition\.fr$/i;
const SITE_HOME = 'https://psycho-intuition.fr/';

function page(title, body, back) {
  return `<!doctype html><html lang="fr"><head><meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><style>html{padding:env(safe-area-inset-top) env(safe-area-inset-right) 0 env(safe-area-inset-left)}</style>
    <title>${escapeHtml(title)} — Psycho-Intuition</title>
    <style>
      body{font-family:Montserrat,-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;background:#8BC9CF;color:#fff;
        display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;padding:24px;box-sizing:border-box;text-align:center;}
      .box{max-width:460px;}
      h1{font-size:24px;margin:0 0 14px;}
      p{font-size:16px;line-height:1.6;margin:0 0 22px;}
      a{display:inline-block;padding:14px 22px;border-radius:5px;background:#4A6CDE;color:#fff;text-decoration:none;}
    </style></head>
    <body><div class="box"><h1>${title}</h1><p>${body}</p><a href="${escapeHtml(back || SITE_HOME)}">Retour au site</a></div></body></html>`;
}

function confirmEmailHtml(link) {
  return `
    <div style="font-family:-apple-system,'Segoe UI',sans-serif;max-width:520px;margin:0 auto;color:#2c2c2c;text-align:center;">
      <h1 style="color:#2a7f7e;font-size:22px;margin:24px 0 16px;">Plus qu’un clic&#160;!</h1>
      <p style="font-size:16px;line-height:1.6;margin:0 0 24px;">
        Merci pour votre intérêt pour Psycho-Intuition&#160;💌<br>
        Pour confirmer votre inscription à la newsletter, cliquez sur le bouton ci-dessous.
      </p>
      <p style="margin:0 0 28px;">
        <a href="${link}" style="display:inline-block;padding:14px 26px;border-radius:5px;background:#4A6CDE;color:#ffffff;text-decoration:none;font-size:16px;">Je confirme mon inscription</a>
      </p>
      <p style="font-size:13px;line-height:1.6;color:#8892a8;margin:0 0 8px;">
        Le lien est valable 7 jours. Si vous n’avez rien demandé, ignorez simplement cet e-mail&#160;:
        vous ne serez pas inscrit·e.
      </p>
      <p style="font-size:14px;color:#8892a8;margin-top:28px;">Sylviane Bauer-Motti — Psycho-Intuition</p>
    </div>`;
}

module.exports = async function handler(req, res) {
  const origin = (req.headers || {}).origin || '';
  if (SITE_ORIGIN_RE.test(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
  }
  const referer = (req.headers || {}).referer || '';
  const back = (() => {
    try { const u = new URL(referer); return SITE_ORIGIN_RE.test(u.origin) ? u.href : SITE_HOME; } catch { return SITE_HOME; }
  })();

  if (req.method === 'GET') {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    const { action, email, ts, token } = req.query || {};
    const key = normalizeEmail(email);
    if (action !== 'confirm' || !verifyNewsletterConfirmToken(key, ts, token)) {
      return res.status(400).send(page('Lien expiré',
        'Ce lien de confirmation n’est plus valable. Inscrivez-vous à nouveau depuis le site&#160;: un nouvel e-mail vous sera envoyé.'));
    }
    if (achatRefuse(key)) return res.status(403).send(page('Inscription', MESSAGE_INSCRIPTION_REFUSEE));
    try {
      await addNewsletterOnly(key);
      await syncNewsletterContact(key, null, true);
    } catch (err) {
      console.log('[newsletter] confirmation:', err.message);
      return res.status(500).send(page('Oups', 'L’inscription n’a pas pu être enregistrée. Réessayez dans un moment.'));
    }
    return res.status(200).send(page('C’est confirmé&#160;! 💌',
      'Vous êtes inscrit·e à la newsletter Psycho-Intuition. À très bientôt dans votre boîte mail&#160;!'));
  }

  if (req.method !== 'POST') return res.status(405).json({ error: 'Méthode non autorisée' });

  const body = req.body || {};
  const asJson = body.js === '1' || body.js === true;
  const reply = (status, message) => {
    if (asJson) return res.status(status).json(status < 300 ? { message } : { error: message });
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    return res.status(status).send(page(status < 300 ? 'Merci&#160;! 💌' : 'Oups', message, back));
  };
  const okMessage = 'Merci&#160;! Un e-mail de confirmation vient de vous être envoyé&#160;: cliquez sur le lien qu’il contient pour valider votre inscription.';
  const okText = 'Merci ! Un e-mail de confirmation vient de vous être envoyé : cliquez sur le lien qu’il contient pour valider votre inscription.';

  // Champ invisible rempli : c'est un robot. On fait comme si tout allait bien.
  if (body.website) return reply(200, asJson ? okText : okMessage);

  const email = normalizeEmail(body.email);
  if (!email || email.length > 200 || !EMAIL_RE.test(email)) {
    return reply(400, 'Cette adresse e-mail ne semble pas valide.');
  }
  if (achatRefuse(email)) return reply(403, MESSAGE_INSCRIPTION_REFUSEE);

  try {
    const ip = (req.headers || {})['cf-connecting-ip'] || 'inconnue';
    if (!(await underLimit('nl_ip:' + ip, 10, 3600)) || !(await underLimit('nl_mail:' + email, 3, 3600))) {
      return reply(429, 'Trop de tentatives d’un coup. Réessayez dans une heure.');
    }
    const ts = Date.now();
    const host = (req.headers || {}).host || 'oracle.psycho-intuition.fr';
    const link = `https://${host}/api/newsletter?action=confirm&email=${encodeURIComponent(email)}&ts=${ts}&token=${newsletterConfirmToken(email, ts)}`;
    const sent = await sendEmail({
      to: email,
      subject: 'Confirmez votre inscription à la newsletter Psycho-Intuition',
      html: confirmEmailHtml(link),
      senderName: 'Psycho-Intuition',
    });
    if (!sent.ok) return reply(502, 'L’e-mail de confirmation n’a pas pu partir. Réessayez dans un moment.');
    return reply(200, asJson ? okText : okMessage);
  } catch (err) {
    console.log('[newsletter] inscription:', err.message);
    return reply(500, 'Inscription impossible pour l’instant. Réessayez dans un moment.');
  }
};
