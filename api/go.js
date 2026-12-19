// api/go.js — la page de liens des réseaux sociaux et ses compteurs.
//   /tiktok, /insta, /youtube, /linkedin, /substack → compte une arrivée et affiche la page de liens à cette même adresse
//                                (psycho-intuition.fr/tiktok : l'adresse reste celle du site)
//   /liens?src=…               → la page de liens (un bouton par outil)
//   /go/<destination>?src=…    → compte le clic, puis redirige vers l'outil
//   /visites                   → les totaux des 31 derniers jours
// Seuls des totaux par jour sont enregistrés : ni adresse IP, ni identifiant.
const { countVisit, visitStats, countEnWaitlist, enWaitlistInterets } = require('./_db');

const SOURCES = {
  tiktok: 'TikTok',
  insta: 'Instagram',
  youtube: 'YouTube',
  linkedin: 'LinkedIn',
  substack: 'Substack',
};

const DESTINATIONS = {
  avent: { emoji: '🎄', titre: 'Le calendrier de l’avant-après', detail: 'Une case par jour, jusqu’à Noël', url: 'https://oracle.psycho-intuition.fr/avent' },
  oracle: { emoji: '🔮', titre: 'L’oracle du jour', detail: 'Un biais et un outil chaque matin, gratuit, aussi par e-mail', url: 'https://oracle.psycho-intuition.fr/' },
  jeu: { emoji: '🕵️', titre: 'Intuition Master', detail: 'L’enquête au Louvre – démo gratuite', url: 'https://psycho-intuition.fr/intuition-master/' },
  assistant: { emoji: '🧠', titre: 'Psycho-Assistant', detail: 'Plus de 300 biais et 200 techniques, à portée de main', url: 'https://psycho-intuition.fr/psycho-assistant/' },
  formations: { emoji: '🎓', titre: 'Les formations', detail: 'Se former à la psycho-intuition, à son rythme', url: 'https://psycho-intuition.fr/formations/' },
  site: { emoji: '🌐', titre: 'Le site Psycho-Intuition', detail: 'Séances, articles et newsletter', url: 'https://psycho-intuition.fr/' },
};

// Adresses courtes écrites sur les images (ex. psycho-intuition.fr/avent) : comptées puis
// redirigées vers la page. On ne sait pas de quel réseau vient la personne qui la tape.
const COURTES = {
  avent: { label: 'Le calendrier de l’avant-après', detail: 'adresse écrite sur les images', to: 'https://oracle.psycho-intuition.fr/avent' },
};

const cleanSource = (s) => (SOURCES[s] ? s : 'autre');

// Robots qui ouvrent les liens pour en faire un aperçu ou pour les indexer : on ne les compte
// pas. Le navigateur intégré de TikTok (« BytedanceWebview », « musical_ly ») est un vrai
// visiteur et reste compté ; seul son robot « Bytespider » est écarté.
const BOT_RE = /bot\b|bot\/|crawl|spider|slurp|preview|facebookexternalhit|facebookcatalog|meta-externalagent|whatsapp|telegram|discord|slack|skype|embedly|vkshare|pinterest|linkedin|google-|lighthouse|headless|phantom|curl|wget|python|node-fetch|axios|go-http|java\/|okhttp|http-client|monitor|uptime|scrapy|ahrefs|semrush|mj12|dotbot|petalbot|applebot|bingpreview|yandex|baidu|duckduck/i;
const isBot = (req) => req.method === 'HEAD' || !req.ua || BOT_RE.test(req.ua) || req.nc === true;

async function arrival(req, res) {
  const src = req.source;
  if (!isBot(req)) try { await countVisit(src); } catch (err) { console.log('[go] compteur:', err.message); }
  return links({ query: { src } }, res);
}

async function short(req, res) {
  const c = COURTES[req.court];
  if (!isBot(req)) try { await countVisit('court:' + req.court); } catch (err) { console.log('[go] compteur:', err.message); }
  res.setHeader('Location', c.to);
  return res.status(302).send('');
}

async function click(req, res) {
  const dest = DESTINATIONS[req.dest];
  if (!dest) { res.setHeader('Location', '/liens'); return res.status(302).send(''); }
  const src = cleanSource(req.query && req.query.src);
  if (!isBot(req)) try { await countVisit('clic:' + src + ':' + req.dest); } catch (err) { console.log('[go] compteur:', err.message); }
  res.setHeader('Location', dest.url);
  return res.status(302).send('');
}

function links(req, res) {
  const src = cleanSource(req.query && req.query.src);
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  const buttons = Object.entries(DESTINATIONS).map(([key, d]) =>
    `<a class="lien" href="/go/${key}?src=${src}"><span class="em" aria-hidden="true">${d.emoji}</span><span><b>${d.titre}</b><small>${d.detail}</small></span></a>`).join('');
  return res.status(200).send(`<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><style>html{padding:env(safe-area-inset-top) env(safe-area-inset-right) 0 env(safe-area-inset-left)}</style>
<title>Psycho-Intuition – tous les liens</title><meta name="description" content="Le calendrier de l’avant-après, l’oracle du jour, Intuition Master, Psycho-Assistant et les formations Psycho-Intuition.">
<link rel="apple-touch-icon" href="https://oracle.psycho-intuition.fr/assets/icon-180.png"><meta name="theme-color" content="#0d1220">
<style>@import url('https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,700;1,600&family=Manrope:wght@400;600;700&display=swap');
*{box-sizing:border-box}body{margin:0;min-height:100vh;font-family:Manrope,-apple-system,sans-serif;color:#eef0f5;
background:radial-gradient(ellipse at 20% -10%,rgba(64,170,190,.22),transparent 55%),radial-gradient(ellipse at 100% 35%,rgba(240,155,145,.14),transparent 55%),#0d1220}
main{max-width:480px;margin:0 auto;padding:40px 16px 36px;text-align:center}
.logo{width:76px;height:76px;border-radius:20px;display:block;margin:0 auto 14px;box-shadow:0 10px 30px -12px rgba(0,0,0,.7)}
h1{font-family:'Cormorant Garamond',serif;font-size:36px;margin:0}h1 em{color:#F09B91;font-style:italic}
.intro{color:#c3cadd;font-size:14.5px;line-height:1.55;margin:8px auto 24px;max-width:380px}
.lien{display:flex;align-items:center;gap:14px;text-align:left;text-decoration:none;color:#eef0f5;background:rgba(255,255,255,.05);
border:1px solid rgba(255,255,255,.12);border-radius:16px;padding:14px 16px;margin:0 0 12px;min-height:64px;transition:transform .15s,border-color .15s,background .15s}
.lien:hover,.lien:focus-visible{transform:translateY(-1px);border-color:#e8c977;background:rgba(255,255,255,.08)}
.lien:focus-visible{outline:2px solid #e8c977;outline-offset:3px}
.em{font-size:28px;flex:none;width:36px;text-align:center}.lien b{display:block;font-size:16px}.lien small{display:block;color:#a9b2c6;font-size:13px;margin-top:2px;line-height:1.4}
footer{margin-top:4px;color:#6d7489;font-size:12.5px}.sig{font-family:'Cormorant Garamond',serif;color:#c9a24b;font-size:18px;letter-spacing:.08em;margin-top:18px}</style></head>
<body><main><img class="logo" src="https://oracle.psycho-intuition.fr/assets/icon-180.png" alt="" width="76" height="76">
<h1>Psycho-<em>Intuition</em></h1>
<p class="intro">Psychologie, biais cognitifs et intuition : des outils pour mieux te comprendre et affûter ton sixième sens.</p>
${buttons}
<p class="sig">· Psycho-Intuition ·</p><footer>Sylviane Bauer-Motti</footer></main></body></html>`);
}

// Réglage « Ne plus compter cet appareil » : un cookie pi_nc=1, valable deux ans, partagé par
// oracle.psycho-intuition.fr et psycho-intuition.fr. Il ne contient rien d'autre.
const NC_COOKIE = (on) => `pi_nc=${on ? 1 : 0}; Domain=psycho-intuition.fr; Path=/; Max-Age=${on ? 2 * 365 * 24 * 3600 : 0}; Secure; SameSite=Lax`;

async function stats(req, res) {
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('X-Robots-Tag', 'noindex');
  const moi = req.query && req.query.moi;
  let nc = req.nc === true;
  if (moi === '1' || moi === '0') { nc = moi === '1'; res.setHeader('Set-Cookie', NC_COOKIE(nc)); }
  const sum = (list) => list.reduce((a, r) => a + r.visites, 0);
  let blocs = '';
  for (const [src, label] of Object.entries(SOURCES)) {
    const arrivees = await visitStats(src, 31);
    const parDest = [];
    for (const [key, d] of Object.entries(DESTINATIONS)) parDest.push([d, sum(await visitStats('clic:' + src + ':' + key, 31))]);
    const parJour = arrivees.filter((r) => r.visites > 0).map((r) => `<tr><td>${r.jour.split('-').reverse().join('/')}</td><td>${r.visites}</td></tr>`).join('');
    blocs += `<section><h2>${label} <span>psycho-intuition.fr/${src}</span></h2>
<div class="big"><b>${sum(arrivees)}</b> arrivée${sum(arrivees) > 1 ? 's' : ''} sur la page de liens</div>
<table>${parDest.map(([d, n]) => `<tr><td>${d.emoji} ${d.titre}</td><td>${n} clic${n > 1 ? 's' : ''}</td></tr>`).join('')}</table>
${parJour ? `<details><summary>Arrivées jour par jour</summary><table>${parJour}</table></details>` : ''}</section>`;
  }
  // Le calendrier compte lui-même ses visites (voir api/avent.js), par adresse et provenance.
  const cal = {};
  for (const adr of ['oracle', 'courte']) for (const prov of ['direct', 'site', 'autre']) cal[adr + ':' + prov] = sum(await visitStats('cal:' + adr + ':' + prov, 31));
  const tot = Object.values(cal).reduce((a, n) => a + n, 0);
  const ligne = (label, n) => `<tr><td>${label}</td><td>${n} visite${n > 1 ? 's' : ''}</td></tr>`;
  blocs += `<section><h2>🎄 Le calendrier de l’avant-après <span>toutes adresses confondues</span></h2>
<div class="big"><b>${tot}</b> visite${tot > 1 ? 's' : ''}</div><table>
${ligne('Adresse oracle.psycho-intuition.fr/avent (images 1-2, menu)', cal['oracle:direct'] + cal['oracle:site'] + cal['oracle:autre'])}
${ligne('Adresse courte psycho-intuition.fr/avent (nouvelles images)', cal['courte:direct'] + cal['courte:site'] + cal['courte:autre'])}
${ligne('↳ adresse tapée ou ouverte depuis une appli', cal['oracle:direct'] + cal['courte:direct'])}
${ligne('↳ depuis ton site (menu, liens)', cal['oracle:site'] + cal['courte:site'])}
${ligne('↳ depuis un autre site ou une appli qui le signale', cal['oracle:autre'] + cal['courte:autre'])}
</table></section>`;
  // Test d'un public anglophone : page psycho-intuition.fr/en et sa liste d'attente.
  const enVisites = await visitStats('en:visite', 31);
  const enLectures = await visitStats('en:lecture', 31);
  let enInscrits = 0;
  let enInterets = {};
  try { enInscrits = await countEnWaitlist(); enInterets = await enWaitlistInterets(); } catch (err) { console.log('[go] liste anglaise:', err.message); }
  const EN_LIBELLES = { formation: '↳ la formation', jeu: '↳ Intuition Master', assistant: '↳ Psycho-Assistant', oracle: '↳ l’oracle du jour' };
  const enLignes = Object.entries(EN_LIBELLES).map(([k, l]) => `<tr><td>${l}</td><td>${enInterets[k] || 0}</td></tr>`).join('');
  blocs += `<section><h2>🇬🇧 Page anglaise de la formation <span>psycho-intuition.fr/en</span></h2>
<div class="big"><b>${sum(enVisites)}</b> visite${sum(enVisites) > 1 ? 's' : ''} sur 31 jours</div><table>
<tr><td>Vraies lectures : restées au moins 8 secondes et ont fait défiler la page (compté depuis le 19 décembre)</td><td>${sum(enLectures)}</td></tr>
<tr><td>Inscrit·es sur la liste d’attente (depuis le début)</td><td>${enInscrits} personne${enInscrits > 1 ? 's' : ''}</td></tr>
${enLignes}
</table></section>`;
  return res.status(200).send(`<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><style>html{padding:env(safe-area-inset-top) env(safe-area-inset-right) 0 env(safe-area-inset-left)}</style><meta name="robots" content="noindex"><title>Visites par réseau</title>
<style>body{font-family:-apple-system,'Segoe UI',sans-serif;background:#0d1220;color:#eef0f5;margin:0;padding:24px 16px}main{max-width:560px;margin:0 auto}h1{font-size:21px}
section{background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);border-radius:14px;padding:14px 16px;margin:0 0 16px}h2{font-size:17px;margin:0 0 8px}h2 span{display:block;font-size:12.5px;color:#8fb9c2;font-weight:400}
.big{margin:0 0 10px;color:#c3cadd}.big b{font-size:26px;color:#e8c977;margin-right:6px}table{width:100%;border-collapse:collapse;font-size:14px}td{padding:7px 4px;border-bottom:1px solid rgba(255,255,255,.07)}td:last-child{text-align:right;white-space:nowrap}
summary{cursor:pointer;color:#8fb9c2;margin-top:10px;font-size:13.5px}p{color:#8892a8;font-size:13px;line-height:1.5}</style></head>
<body><main><h1>Visites venues des réseaux</h1><p>Sur les 31 derniers jours : les arrivées sur la page de liens, puis les clics sur chaque bouton.</p>${blocs}
<section><h2>Tes propres visites</h2><p>${nc ? '✅ Cet appareil n’est plus compté (navigateur actuel).' : 'Cet appareil est compté comme un visiteur.'}</p><p><a href="?moi=${nc ? 0 : 1}" style="color:#e8c977">${nc ? 'Compter de nouveau cet appareil' : 'Ne plus compter cet appareil'}</a></p><p>À faire une fois sur chaque appareil et chaque navigateur que tu utilises, y compris dans TikTok et Instagram, qui ont leur propre navigateur.</p></section>
<p>Seul un total par jour est enregistré : ni adresse IP, ni identifiant. Les robots (aperçus de liens, moteurs de recherche) ne sont pas comptés. Compteurs remis à zéro le 3 décembre 2026.</p></main></body></html>`);
}

module.exports = { SOURCES, DESTINATIONS, COURTES, BOT_RE, arrival, click, short, links, stats };
