// api/preferences.js — « Gérer mes abonnements » : lien envoyé dans chaque e-mail de l'Oracle.
// Pas de mot de passe : le lien porte le même jeton signé que la désinscription (HMAC de
// l'adresse, voir _db.js), ce qui empêche un tiers de modifier les abonnements de quelqu'un
// d'autre.
//   GET  /api/preferences?email=…&token=…  → page avec les deux cases (oracle, newsletter)
//   POST /api/preferences {email, token, oracle, newsletter} → enregistre ; si les deux sont
//        décochés, l'adresse est entièrement effacée.

const { getSubscriber, updatePreferences, verifyUnsubscribeToken, normalizeEmail } = require('./_db');
const { syncNewsletterContact, escapeHtml } = require('./_email');

function page(body) {
  return `<!doctype html><html lang="fr"><head><meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><style>html{padding:env(safe-area-inset-top) env(safe-area-inset-right) 0 env(safe-area-inset-left)}</style>
    <title>Mes abonnements — Les Oracles Psycho-Intuition</title>
    <style>
      body{font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;background:#0d1220;color:#eef0f5;
        display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;padding:24px;box-sizing:border-box;}
      .box{max-width:440px;width:100%;}
      h1{font-size:22px;margin:0 0 6px;font-weight:600;}
      .who{color:#8fb9c2;font-size:14px;margin:0 0 22px;word-break:break-all;}
      label{display:flex;gap:12px;align-items:flex-start;padding:14px 16px;border:1px solid rgba(255,255,255,.14);
        border-radius:14px;margin-bottom:12px;cursor:pointer;background:rgba(255,255,255,.03);}
      input[type=checkbox]{width:20px;height:20px;margin-top:2px;accent-color:#40AABE;flex:none;}
      label strong{display:block;margin-bottom:3px;}
      label span{color:#c3cadd;font-size:14px;line-height:1.45;}
      label.name{flex-direction:column;gap:10px;cursor:default;}
      input[type=text]{width:100%;box-sizing:border-box;padding:11px 14px;border-radius:10px;border:1px solid rgba(255,255,255,.2);
        background:rgba(255,255,255,.06);color:#eef0f5;font-size:15px;font-family:inherit;}
      button{margin-top:8px;width:100%;padding:13px;border:0;border-radius:999px;background:#F09B91;color:#0d1220;
        font-weight:700;font-size:15px;cursor:pointer;}
      button:disabled{opacity:.6;cursor:wait;}
      .status{min-height:1.4em;margin-top:14px;font-size:14px;color:#8fe0c0;text-align:center;}
      .status.err{color:#f2b3a8;}
      .note{color:#8892a8;font-size:12.5px;margin-top:18px;line-height:1.5;}
      a{color:#40AABE;}
    </style></head>
    <body><div class="box">${body}<p class="note"><a href="/">Retour aux Oracles</a></p></div></body></html>`;
}

function form(rec, token) {
  return page(`
    <h1>Mes abonnements</h1>
    <p class="who">${escapeHtml(rec.email)}</p>
    <form id="prefs">
      <label class="name"><span><strong>Ton prénom</strong>Pour que l’oracle te salue par ton prénom (facultatif).</span>
        <input type="text" name="firstName" maxlength="60" autocomplete="given-name" placeholder="Prénom" value="${escapeHtml(rec.firstName || '').replace(/"/g, '&quot;')}"></label>
      <label><input type="checkbox" name="oracle" ${rec.oracle ? 'checked' : ''}>
        <span><strong>L’oracle du jour</strong>Une carte de biais et une carte d’outil, chaque matin.</span></label>
      <label><input type="checkbox" name="newsletter" ${rec.newsletter ? 'checked' : ''}>
        <span><strong>La newsletter Psycho-Intuition</strong>Des nouvelles, de temps en temps : formations, outils, rendez-vous.</span></label>
      <button type="submit">Enregistrer mes choix</button>
      <p class="status" id="status" role="status"></p>
    </form>
    <p class="note">Si tu décoches les deux, ton adresse est entièrement effacée de nos listes.</p>
    <script>
      document.getElementById('prefs').addEventListener('submit', async function (e) {
        e.preventDefault();
        var btn = this.querySelector('button'), status = document.getElementById('status');
        btn.disabled = true; status.className = 'status'; status.textContent = '';
        try {
          var res = await fetch('/api/preferences', { method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email: ${JSON.stringify(rec.email)}, token: ${JSON.stringify(token)},
              firstName: this.firstName.value, oracle: this.oracle.checked, newsletter: this.newsletter.checked }) });
          var data = await res.json();
          if (!res.ok) throw new Error(data.error || 'Enregistrement impossible');
          status.textContent = data.message;
        } catch (err) { status.className = 'status err'; status.textContent = err.message; }
        btn.disabled = false;
      });
    </script>`);
}

module.exports = async function handler(req, res) {
  if (req.method === 'GET') {
    const { email, token } = req.query || {};
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    if (!email || !token || !verifyUnsubscribeToken(email, token)) {
      return res.status(400).send(page('<p>Ce lien n’est pas valide. Utilise le lien « Gérer mes abonnements » d’un e-mail récent de l’Oracle.</p>'));
    }
    const rec = await getSubscriber(email);
    if (!rec) return res.status(200).send(page('<h1>Mes abonnements</h1><p>Cette adresse ne reçoit plus rien de notre part. Pour te réinscrire, rends-toi sur la page des Oracles.</p>'));
    return res.status(200).send(form(rec, token));
  }

  if (req.method === 'POST') {
    const { email, token, oracle, newsletter, firstName } = req.body || {};
    const key = normalizeEmail(email);
    if (!key || !token || !verifyUnsubscribeToken(key, token)) return res.status(400).json({ error: 'Lien non valide.' });
    const before = await getSubscriber(key);
    if (!before) return res.status(404).json({ error: 'Cette adresse n’est plus inscrite.' });
    const after = await updatePreferences(key, { oracle: oracle === true, newsletter: newsletter === true,
      firstName: typeof firstName === 'string' ? firstName : undefined });
    const nameChanged = after.firstName !== before.firstName;
    if (after.newsletter !== before.newsletter || (after.newsletter && nameChanged)) {
      await syncNewsletterContact(key, after.firstName, after.newsletter);
    }
    const message = !after.oracle && !after.newsletter
      ? 'C’est noté : tu ne recevras plus rien, et ton adresse a été effacée.'
      : 'C’est enregistré : ' + [after.oracle && 'l’oracle du jour', after.newsletter && 'la newsletter'].filter(Boolean).join(' et ') + '.';
    return res.status(200).json({ message });
  }

  return res.status(405).json({ error: 'Méthode non autorisée' });
};
