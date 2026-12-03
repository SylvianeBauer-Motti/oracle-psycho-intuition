// api/go.js — adresses courtes à partager sur les réseaux, qui comptent les passages avant
// de rediriger (ex. oracle.psycho-intuition.fr/tiktok → le calendrier de l'avant-après).
// Les totaux par jour se lisent sur /visites. Aucune donnée personnelle n'est enregistrée.
const { countVisit, visitStats } = require('./_db');

const SOURCES = {
  tiktok: { label: 'TikTok', to: '/avent' },
  insta: { label: 'Instagram', to: '/avent' },
};

async function redirect(req, res) {
  const src = req.source;
  try { await countVisit(src); } catch (err) { console.log('[go] compteur:', err.message); }
  res.setHeader('Location', SOURCES[src].to + '?src=' + src);
  return res.status(302).send('');
}

async function stats(req, res) {
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('X-Robots-Tag', 'noindex');
  const rows = {};
  let total = {};
  for (const src of Object.keys(SOURCES)) {
    const list = await visitStats(src, 31);
    total[src] = list.reduce((a, r) => a + r.visites, 0);
    for (const r of list) (rows[r.jour] = rows[r.jour] || {})[src] = r.visites;
  }
  const days = Object.keys(rows).sort().reverse();
  const head = Object.values(SOURCES).map((s) => `<th>${s.label}</th>`).join('');
  const body = days.map((d) => `<tr><td>${d.split('-').reverse().join('/')}</td>${Object.keys(SOURCES).map((s) => `<td>${rows[d][s] || 0}</td>`).join('')}</tr>`).join('');
  return res.status(200).send(`<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>Visites par réseau</title>
<style>body{font-family:-apple-system,'Segoe UI',sans-serif;background:#0d1220;color:#eef0f5;margin:0;padding:24px 16px;}main{max-width:520px;margin:0 auto;}h1{font-size:20px;}
.tot{display:flex;gap:12px;margin:12px 0 20px;}.tot div{flex:1;background:rgba(255,255,255,.06);border-radius:12px;padding:12px;text-align:center;}.tot b{display:block;font-size:26px;color:#e8c977;}
table{width:100%;border-collapse:collapse;font-size:14px;}th,td{padding:7px 8px;border-bottom:1px solid rgba(255,255,255,.08);text-align:right;}th:first-child,td:first-child{text-align:left;}th{color:#8fb9c2;font-weight:600;}p{color:#8892a8;font-size:13px;line-height:1.5;}</style></head>
<body><main><h1>Visites venues des réseaux</h1><p>Passages par les adresses courtes, sur les 31 derniers jours.</p>
<div class="tot">${Object.entries(SOURCES).map(([k, s]) => `<div>${s.label}<b>${total[k]}</b>oracle.psycho-intuition.fr/${k}</div>`).join('')}</div>
<table><tr><th>Jour</th>${head}</tr>${body}</table><p>Seul un total par jour est enregistré : ni adresse IP, ni identifiant.</p></main></body></html>`);
}

module.exports = { SOURCES, redirect, stats };
