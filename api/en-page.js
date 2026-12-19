// api/en-page.js — page de test en anglais pour la formation (psycho-intuition.fr/en).
// But : mesurer s'il existe un public anglophone avant de traduire quoi que ce soit.
//   GET  /en          → la page (visite comptée, hors robots et appareils exclus)
//   POST /en/notify   → inscription à la liste d'attente + e-mail de confirmation
//   GET  /en/remove   → retrait de la liste (lien de l'e-mail de confirmation)
//   POST /en/lu       → « vraie lecture » : la personne est restée 8 s et a fait défiler la page
// Les totaux (visites, inscrit·es) s'affichent sur psycho-intuition.fr/visites.

const { countVisit, addEnWaitlist, removeEnWaitlist, normalizeEmail, underLimit, unsubscribeToken, verifyUnsubscribeToken } = require('./_db');
const { sendEmail, escapeHtml: esc } = require('./_email');
const { BOT_RE } = require('./go');

const SITE = 'https://psycho-intuition.fr';
const PAGE_URL = SITE + '/en';
const NOTIFY_TO = process.env.BREVO_REPLY_TO_EMAIL;
const jeton = (email) => unsubscribeToken('en-waitlist:' + normalizeEmail(email));
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
// Ce qui pourrait intéresser un public anglophone (cases du formulaire ; totaux sur /visites).
const INTERETS = {
  formation: 'The intuition course',
  jeu: 'Intuition Master, the game',
  assistant: 'Psycho-Assistant',
  oracle: 'The daily oracle by email',
};

const MODULES = [
  ['1', 'ACTIVATION', 'Intention, attention & discernment', 'Lay the foundations of your practice: clarify your intention, direct your attention and recognise the filters that shape what you perceive.', 'About 2 weeks'],
  ['2', 'CONNECTION', 'Body & emotions', 'Develop your body awareness: explore sensations, emotions and movement, and learn to describe what you feel with precision.', 'About 2 weeks'],
  ['3', 'SYMBOLISM', 'Nature, dreams & synchronicities', 'Work with dreams, cards, nature and creative expression to enrich your intuitive language – without over-interpreting.', 'About 2 weeks'],
  ['4', 'IMMERSION', 'Remote perception, practice & ethics', 'Sketching, explorations of time, complete sessions and card readings: organise your impressions, examine your interpretations and practise responsibly.', 'At your own pace'],
];

function gabarit({ title, description, body, index = true }) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><style>html{padding:env(safe-area-inset-top) env(safe-area-inset-right) 0 env(safe-area-inset-left)}</style>
<title>${esc(title)}</title><meta name="description" content="${esc(description)}"><meta name="robots" content="${index ? 'index, follow' : 'noindex, nofollow'}">
<link rel="canonical" href="${PAGE_URL}"><link rel="alternate" hreflang="en" href="${PAGE_URL}"><link rel="alternate" hreflang="fr" href="${SITE}/formations/">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(description)}"><meta property="og:type" content="website"><meta property="og:url" content="${PAGE_URL}">
<link rel="apple-touch-icon" href="https://oracle.psycho-intuition.fr/assets/icon-180.png"><meta name="theme-color" content="#0d1220">
<style>@import url('https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,600;0,700;1,500;1,600&family=Manrope:wght@400;500;600;700&display=swap');
*{box-sizing:border-box}body{margin:0;font-family:Manrope,-apple-system,sans-serif;color:#eef0f5;min-height:100vh;
background:radial-gradient(ellipse at 20% -10%,rgba(64,170,190,.2),transparent 55%),radial-gradient(ellipse at 100% 30%,rgba(240,155,145,.12),transparent 55%),#0d1220}
main{max-width:760px;margin:0 auto;padding:48px 16px 48px}a{color:#8fd3e0}
.kicker{font-size:12px;letter-spacing:.16em;text-transform:uppercase;color:#e8c977;font-weight:700;margin:0 0 10px}
h1{font-family:'Cormorant Garamond',serif;font-weight:700;font-size:clamp(32px,7vw,48px);line-height:1.08;margin:0 0 16px}h1 em{color:#F09B91;font-style:italic}
.intro{color:#c3cadd;font-size:17px;line-height:1.65;margin:0 0 28px}
h2{font-family:'Cormorant Garamond',serif;font-size:28px;margin:36px 0 14px}
.atouts{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:12px}
.atout{background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);border-radius:16px;padding:16px}
.atout b{display:block;color:#e8c977;margin-bottom:6px}.atout p{margin:0;color:#c3cadd;font-size:14.5px;line-height:1.55}
.modules{display:grid;gap:12px}.module{background:#f6f3ec;color:#1a1a1a;border-radius:18px;padding:18px 20px}
.module .num{font-size:11px;letter-spacing:.12em;text-transform:uppercase;color:#7a7a7a}.module h3{font-family:'Cormorant Garamond',serif;font-size:24px;color:#0057a3;margin:2px 0 2px}
.module .sous{font-style:italic;color:#2a7f7e;margin:0 0 8px}.module p{margin:0;line-height:1.6;color:#333;font-size:15px}.module small{display:block;margin-top:8px;color:#8a8a8a}
.formulaire{margin-top:36px;background:#f6f3ec;color:#1a1a1a;border-radius:20px;padding:24px 22px;box-shadow:0 25px 60px -25px rgba(0,0,0,.7)}
.formulaire h2{color:#0057a3;margin:0 0 8px}.formulaire p{line-height:1.6;color:#333;margin:0 0 14px}
.champ{display:flex;flex-wrap:wrap;gap:10px}.champ input[type=email]{flex:1 1 240px;min-height:48px;border:1px solid #d9d0bc;border-radius:999px;padding:0 18px;font:inherit;font-size:16px}
button{min-height:48px;border:0;border-radius:999px;padding:0 24px;background:#0057a3;color:#fff;font:inherit;font-weight:700;font-size:15.5px;cursor:pointer}
.accord{display:flex;gap:10px;align-items:flex-start;margin:14px 0 16px;font-size:14px;color:#555;line-height:1.5}.accord input{margin-top:3px;width:18px;height:18px;flex:none}
.interets{border:0;padding:0;margin:0 0 14px}.interets legend{font-weight:700;color:#1a1a1a;margin-bottom:8px;font-size:15px}.interets label{display:flex;gap:10px;align-items:center;font-size:15px;color:#333;padding:5px 0}.interets input{width:18px;height:18px;flex:none}
.piege{position:absolute;left:-9999px;width:1px;height:1px;overflow:hidden}.petit{font-size:13px;color:#8a8a8a;margin:12px 0 0}
.apropos{color:#c3cadd;line-height:1.65}
.lienfr{margin:14px 0 0;text-align:right}.lienfr a,.produit a{color:#8fd3e0;font-weight:600;text-decoration:none}.lienfr a:hover,.produit a:hover{text-decoration:underline}
.produits{display:grid;gap:14px}.produit{background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);border-radius:16px;overflow:hidden}
.produit video,.produit img{display:block;width:100%;height:auto;background:#000}.produit img{max-height:420px;object-fit:cover;object-position:top}
.produit .corps{padding:16px}.produit b{display:block;color:#e8c977;margin-bottom:6px;font-size:17px}.produit p{margin:0 0 10px;color:#c3cadd;font-size:14.5px;line-height:1.55}
footer{margin-top:40px;text-align:center;color:#6d7489;font-size:13px;line-height:1.7}.sig{font-family:'Cormorant Garamond',serif;color:#c9a24b;letter-spacing:.08em;font-size:18px}</style></head>
<body><main>${body}<footer><div class="sig">· Psycho-Intuition ·</div>Paris, France · <a href="${SITE}/formations/" hreflang="fr" lang="fr">Version française</a></footer></main></body></html>`;
}

function page() {
  return gabarit({
    title: 'Online Intuition Training Grounded in Psychology | Psycho-Intuition',
    description: 'Develop your intuition with a structured online course combining intuitive practice, body awareness, symbolism and cognitive psychology. English version in preparation – join the waiting list.',
    body: `<p class="kicker">Online course · English version in preparation</p>
<h1>Develop your intuition, <em>with your critical mind switched on</em></h1>
<p class="intro">Psycho-Intuition is an online training that brings together intuitive practice, body awareness, hypnosis-based exercises and what psychology has learned about perception and cognitive biases. It is currently taught in French, and an English version is being considered. If you would like to take it, leave your email below: you will be the first to know.</p>
<div class="atouts">
<div class="atout"><b>Practice and discernment</b><p>Exercises to explore your impressions, and tools to examine them: telling an intuition from a hope, a fear or a cognitive bias.</p></div>
<div class="atout"><b>A clear path</b><p>Four modules, step by step, online and at your own pace – a common thread instead of scattered exercises.</p></div>
<div class="atout"><b>Honest about what is known</b><p>Research is cited, open questions are flagged, and no miracle is promised.</p></div>
</div>
<h2>The four modules</h2>
<div class="modules">${MODULES.map(([n, nom, sous, texte, duree]) => `<section class="module"><div class="num">Module ${n}</div><h3>${nom}</h3><p class="sous">${sous}</p><p>${texte}</p><small>${duree}</small></section>`).join('')}</div>
<p class="lienfr"><a href="${SITE}/formations/" hreflang="fr">See the full course page (in French) ›</a></p>
<h2>Also from Psycho-Intuition</h2>
<p class="apropos">Currently available in French only – have a look, and tell us below what you would like in English.</p>
<div class="produits">
<section class="produit"><video controls playsinline preload="none" poster="https://psycho-intuition.fr/wp-content/uploads/2026/10/Capture-decran-2026-10-10-a-13.40.40.png"><source src="https://psycho-intuition.fr/wp-content/uploads/2026/11/Intuition-Master-Trailer-2.mp4" type="video/mp4"></video>
<div class="corps"><b>Intuition Master, the game</b><p>An investigation game set around a burglary at the Louvre: 20 mini-games and 25 suspects to train your intuition and discernment, with personal statistics to see whether your hunches beat chance.</p><a href="https://psycho-intuition.fr/intuition-master/">Watch and play the free demo (in French) ›</a></div></section>
<section class="produit"><img src="https://psycho-intuition.fr/wp-content/uploads/2026/07/Capture-decran-2026-07-25-a-19.58.27.png" alt="Psycho-Assistant: describe a situation and get an analysis" loading="lazy">
<div class="corps"><b>Psycho-Assistant</b><p>Describe a situation and get help spotting the cognitive biases that may be at play, along with psychological techniques suited to it: 319 biases and 218 techniques, with their sources.</p><a href="https://psycho-intuition.fr/psycho-assistant/">Discover Psycho-Assistant (in French) ›</a></div></section>
<section class="produit"><div class="corps"><b>The daily oracle</b><p>Every morning, for free: one cognitive bias card and one psychological technique card, to observe your inner world and take care of it.</p><a href="https://oracle.psycho-intuition.fr/">Draw today’s cards (in French) ›</a></div></section>
</div>
<form class="formulaire" method="post" action="/en/notify">
<h2>Be the first to know</h2>
<p>English versions will only be produced if enough people are interested. Tick what you would like, leave your email, and you will hear from us when it opens.</p>
<fieldset class="interets"><legend>What would you like in English?</legend>${Object.entries(INTERETS).map(([k, v]) => `<label><input type="checkbox" name="interet" value="${k}"${k === 'formation' ? ' checked' : ''}>${v}</label>`).join('')}</fieldset>
<div class="champ"><input type="email" name="email" required autocomplete="email" placeholder="Your email address" aria-label="Your email address"></div>
<div class="piege" aria-hidden="true"><label>Website <input type="text" name="website" tabindex="-1" autocomplete="off"></label></div>
<label class="accord"><input type="checkbox" name="accord" value="1" required>I agree to receive an email when an English version I selected opens. Nothing else.</label>
<button type="submit">Notify me</button>
<p class="petit">Your address is used for this purpose only. You can remove it at any time with the link in the confirmation email.</p>
</form>
<h2>About</h2>
<p class="apropos">The course was created by Sylviane Bauer-Motti, founder of Psycho-Intuition, based in Paris. Her approach combines intuitive practice with a careful look at how the mind works: attention, memory, emotions and the cognitive biases that can make us see what we expect to see.</p>
<script>(function(){var t0=Date.now(),bouge=false,fait=false;function lu(){if(fait||!bouge||Date.now()-t0<8000)return;fait=true;try{navigator.sendBeacon('/en/lu')}catch(e){}}addEventListener('scroll',function(){if(window.scrollY>150)bouge=true;lu()},{passive:true});setInterval(lu,2000)})()</script>`,
  });
}

function message(titre, texte) {
  return gabarit({ title: titre + ' | Psycho-Intuition', description: titre, index: false,
    body: `<p class="kicker">Psycho-Intuition</p><h1>${esc(titre)}</h1><p class="intro">${texte}</p><p><a href="${PAGE_URL}">← Back to the course page</a></p>` });
}

async function notify(req, res) {
  const body = req.body || {};
  if (body.website) return res.status(200).send(message('Thank you!', 'You are on the list.')); // robot
  const email = normalizeEmail(body.email);
  if (!EMAIL_RE.test(email) || email.length > 200) return res.status(400).send(message('Please check your email address', 'It does not look valid. Please go back and try again.'));
  if (require('./_achatsRefuses').achatRefuse(email)) return res.status(403).send(message('Sorry', 'This sign-up is not available.'));
  if (!body.accord) return res.status(400).send(message('One more step', 'Please tick the box to agree to receive an email when an English version you selected opens, then try again.'));
  if (!(await underLimit('en_waitlist', 60, 3600))) return res.status(429).send(message('Please try again later', 'Too many requests right now.'));
  const choisis = [].concat(body.interet || []).filter((k) => INTERETS[k]);
  if (!choisis.length) return res.status(400).send(message('One more step', 'Please tick at least one thing you would like in English, then try again.'));
  const nouveau = await addEnWaitlist(email, choisis);
  if (nouveau) {
    const retrait = `${PAGE_URL}/remove?e=${encodeURIComponent(email)}&t=${jeton(email)}`;
    await sendEmail({ to: email, senderName: 'Psycho-Intuition', subject: 'You are on the list – Psycho-Intuition in English',
      html: `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.6;color:#222;max-width:560px">
<p>Hello,</p><p>Thank you for your interest in Psycho-Intuition in English. You selected: ${choisis.map((k) => INTERETS[k]).join(', ')}. You will receive an email when one of them opens in English.</p>
<p>Warm regards,<br>Sylviane Bauer-Motti<br>Psycho-Intuition</p>
<p style="font-size:12px;color:#888;margin-top:28px">You received this email because this address was entered on ${PAGE_URL}. <a href="${retrait}">Remove my address</a></p></div>` });
    if (NOTIFY_TO) await sendEmail({ to: NOTIFY_TO, senderName: 'Psycho-Intuition', subject: 'Nouvelle inscription – page anglaise de la formation',
      html: `<p>Nouvelle inscription sur la liste d’attente de la version anglaise :</p><p><b>${esc(email)}</b></p><p>Intéressé·e par : ${choisis.map((k) => esc(INTERETS[k])).join(', ')}</p><p>Le total est visible sur ${SITE}/visites.</p>` });
  }
  return res.status(200).send(message('Thank you!', 'You are on the list. A confirmation email is on its way – check your spam folder if you cannot find it.'));
}

async function remove(req, res) {
  const q = req.query || {};
  const email = normalizeEmail(q.e);
  if (!email || !verifyUnsubscribeToken('en-waitlist:' + email, q.t)) return res.status(400).send(message('Invalid link', 'This removal link is not valid.'));
  await removeEnWaitlist(email);
  return res.status(200).send(message('Your address has been removed', 'You will not receive any more emails about the English version.'));
}

module.exports = async function handler(req, res) {
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  const action = String(req.action || '').replace(/^\/+|\/+$/g, '');
  try {
    if (action === 'notify') {
      if (req.method !== 'POST') { res.setHeader('Location', PAGE_URL); return res.status(302).send(''); }
      return await notify(req, res);
    }
    if (action === 'remove') return await remove(req, res);
    // Vraie lecture : envoyée par la page quand la personne reste 8 s et fait défiler (voir page()).
    if (action === 'lu') {
      if (req.method === 'POST' && req.ua && !BOT_RE.test(req.ua) && !req.nc) {
        try { await countVisit('en:lecture'); } catch (err) { console.log('[en] lecture:', err.message); }
      }
      return res.status(204).send('');
    }
    if (action) { res.setHeader('Location', PAGE_URL); return res.status(302).send(''); }
    if (req.method !== 'GET' && req.method !== 'HEAD') return res.status(405).send('');
    if (req.method === 'GET' && req.ua && !BOT_RE.test(req.ua) && !req.nc) {
      try { await countVisit('en:visite'); } catch (err) { console.log('[en] compteur:', err.message); }
    }
    return res.status(200).send(page());
  } catch (err) {
    console.log('[en] erreur:', err.message);
    return res.status(500).send(message('Something went wrong', 'Please try again in a moment.'));
  }
};
