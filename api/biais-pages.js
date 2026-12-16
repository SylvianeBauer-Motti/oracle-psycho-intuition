// api/biais-pages.js — pages vitrines des biais cognitifs, une par biais, pour Google.
//   /biais/            → la liste des biais, par catégorie
//   /biais/<slug>      → la page d'un biais
// Contenu PUBLIC : titre, sous-titre, petite voix et court texte de la carte (déjà gratuits
// dans l'Oracle). La question du jour et le mantra restent réservés au jeu des abonnés, et la
// fiche complète (définition détaillée, études, exemples, clé, renvois) à Psycho-Assistant :
// la page n'en montre que le sommaire.
// Si PUBLIC_POUR_GOOGLE vaut false, les pages sont marquées « noindex » (invisibles dans les
// moteurs de recherche). Ouvertes à Google le 15 décembre 2026 ; plan du site : /fiches-sitemap.xml.

const biais = require('./_oracle_biais.json');

const PUBLIC_POUR_GOOGLE = true;
const SITE = 'https://psycho-intuition.fr';
const PA_URL = 'https://psycho-intuition.fr/psycho-assistant/';
const ORACLE_URL = 'https://oracle.psycho-intuition.fr/';
const FORMATION_URL = 'https://psycho-intuition.fr/formations/';

// Noms propres et sigles à rétablir après la mise en minuscules des titres.
const NOMS_PROPRES = ['Baader-Meinhof', 'Stroop', 'Restorff', 'Google', 'Zeigarnik', 'Ebbinghaus', 'Maslow',
  'Einstellung', 'IKEA', 'Peltzman', 'Streisand', 'Semmelweis', 'Dunning-Kruger', 'Barnum', 'Forer',
  'Pygmalion', 'Benjamin Franklin', 'Abilene', 'Colavita', 'Sapir-Whorf', 'DARVO'];

// sigles : mots à garder en majuscules (comparés mot à mot, ex. « STOP », « EFT »).
function joliTitre(t, noms = NOMS_PROPRES, sigles = []) {
  const garder = new Set(sigles);
  let s = String(t).split(/(\s+)/).map((w) => (garder.has(w.replace(/[^A-Z0-9]/g, '')) && /[A-Z]/.test(w) ? w : w.toLowerCase())).join('');
  for (const nom of noms) s = s.replace(new RegExp(nom.toLowerCase().replace(/[-]/g, '\\-'), 'g'), nom);
  s = s.replace(/'/g, '’');
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function slugify(t) {
  return String(t)
    .replace(/\([^)]*\)/g, ' ')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/œ/g, 'oe').replace(/æ/g, 'ae')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80).replace(/-+$/, '');
}

const esc = (s) => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const courtTexte = (b) => String(b.oracle_version || b.definition || '').split(/À\s*observer\s*aujourd['’]hui\s*:/)[0].trim();
const categorie = (b) => String(b.type || '').replace(/^\d+\.\s*/, '');

// Index des pages : slug unique pour chaque biais (le numéro départage d'éventuels doublons).
const PAGES = [];
const PAR_SLUG = new Map();
for (const b of biais) {
  let slug = slugify(b.title);
  if (PAR_SLUG.has(slug)) slug += '-' + b.num;
  const page = { b, slug, titre: joliTitre(b.title), categorie: categorie(b) };
  PAGES.push(page);
  PAR_SLUG.set(slug, page);
}

function gabarit({ title, description, canonical, body, jsonld, theme = 'biais', image = 'filtre-biais.png' }) {
  const robots = PUBLIC_POUR_GOOGLE ? 'index, follow' : 'noindex, nofollow';
  return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><style>html{padding:env(safe-area-inset-top) env(safe-area-inset-right) 0 env(safe-area-inset-left)}</style>
<title>${esc(title)}</title><meta name="description" content="${esc(description)}"><meta name="robots" content="${robots}">
<link rel="canonical" href="${canonical}"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(description)}">
<meta property="og:type" content="article"><meta property="og:url" content="${canonical}"><meta property="og:image" content="${ORACLE_URL}assets/${image}">
<link rel="apple-touch-icon" href="${ORACLE_URL}assets/icon-180.png"><meta name="theme-color" content="#0d1220">
${jsonld ? `<script type="application/ld+json">${JSON.stringify(jsonld).replace(/</g, '\\u003c')}</script>` : ''}
<style>@import url('https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,600;0,700;1,500;1,600&family=Manrope:wght@400;500;600;700&display=swap');
*{box-sizing:border-box}body{margin:0;font-family:Manrope,-apple-system,sans-serif;color:#eef0f5;min-height:100vh;
background:radial-gradient(ellipse at 20% -10%,rgba(64,170,190,.2),transparent 55%),radial-gradient(ellipse at 100% 30%,rgba(240,155,145,.12),transparent 55%),#0d1220}
a{color:#8fd3e0}main{max-width:720px;margin:0 auto;padding:72px 16px 48px}
.maison{position:absolute;top:calc(12px + env(safe-area-inset-top));left:16px;display:grid;place-items:center;width:44px;height:44px;color:#c3cadd;border:1px solid rgba(255,255,255,.14);border-radius:50%;background:rgba(255,255,255,.04)}
.maison:hover,.maison:focus-visible{color:#eef0f5;border-color:#40AABE}
.fil{font-size:13px;color:#8892a8;margin:0 0 14px}.fil a{color:#8fb9c2;text-decoration:none}.fil a:hover{text-decoration:underline}
.carte{background:#f6f3ec;color:#1a1a1a;border-radius:20px;padding:26px 24px 22px;box-shadow:0 25px 60px -25px rgba(0,0,0,.7)}
.tag{display:inline-block;font-size:11px;letter-spacing:.1em;text-transform:uppercase;color:#7a7a7a;background:#eee7d8;padding:4px 10px;border-radius:99px}
h1{font-family:'Cormorant Garamond',serif;font-weight:700;font-size:clamp(28px,6vw,38px);line-height:1.1;color:#0057a3;margin:12px 0 4px}
.sous{font-family:'Cormorant Garamond',serif;font-style:italic;font-size:22px;color:#2a7f7e;margin:0 0 18px}
.voix{font-size:15.5px;line-height:1.5;margin:0 0 14px}.voix span{font-family:'Cormorant Garamond',serif;font-style:italic;font-size:21px;color:#0057a3}
.texte{font-size:16px;line-height:1.7;color:#333;margin:0}.mention{font-size:13px;color:#8a8a8a;font-style:italic;margin:12px 0 0}
.fiche{margin-top:22px;border-top:1px solid #e4ddcb;padding-top:18px}
.fiche h2{font-size:15px;letter-spacing:.04em;color:#2a7f7e;margin:0 0 10px}.fiche ul{margin:0 0 16px;padding:0;list-style:none;columns:2;column-gap:20px}
.fiche li{font-size:14px;color:#555;padding:3px 0 3px 22px;position:relative;break-inside:avoid}.fiche li::before{content:'🔒';position:absolute;left:0;font-size:12px;top:4px}
@media (max-width:560px){.fiche ul{columns:1}}
.btns{display:flex;flex-wrap:wrap;gap:10px}.btn{flex:1 1 220px;min-height:46px;display:inline-flex;align-items:center;justify-content:center;text-align:center;border-radius:999px;padding:10px 16px;font-weight:700;font-size:14.5px;text-decoration:none}
.btn.pa{background:#0057a3;color:#fff}.btn.oracle{background:#fff;color:#1a1a1a;border:1px solid #d9d0bc}
.formation{margin:16px 0 0;font-size:14.5px;line-height:1.5;text-align:center}.formation a{color:#0057a3;text-decoration:none}.formation a:hover{text-decoration:underline}.formation span{color:#6b6458}.techniques .formation a{color:#8a3b32}
.voisins{margin-top:30px}.voisins h2,.liste h2{font-family:'Cormorant Garamond',serif;font-size:24px;margin:0 0 10px;color:#eef0f5}
.voisins ul,.liste ul{list-style:none;padding:0;margin:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:8px}
.voisins a,.liste a{display:block;padding:10px 12px;border-radius:12px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1);color:#eef0f5;text-decoration:none;font-size:14px;line-height:1.35}
.voisins a small,.liste a small{display:block;color:#a9b2c6;font-style:italic;margin-top:2px}
.voisins a:hover,.liste a:hover{border-color:#e8c977}
.liste section{margin:0 0 28px}.intro{color:#c3cadd;line-height:1.6;margin:0 0 26px}
h1.titre-liste{color:#eef0f5;font-size:clamp(30px,7vw,44px)}h1.titre-liste em{color:#F09B91}
.techniques h1:not(.titre-liste){color:#b5574a}.techniques .sous{color:#8a3b32}.techniques .voix span{color:#8a3b32}.techniques .fiche h2{color:#b5574a}.techniques .btn.pa{background:#b5574a}
.techniques .tag.fam{background:#fbe9e6;color:#8a3b32;margin-left:6px}
footer{margin-top:36px;text-align:center;color:#6d7489;font-size:13px;line-height:1.7}.sig{font-family:'Cormorant Garamond',serif;color:#c9a24b;letter-spacing:.08em;font-size:18px}</style></head>
<body><a class="maison" href="${SITE}/" aria-label="Accueil de Psycho-Intuition" title="Accueil de Psycho-Intuition"><svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 10.5 12 3l9 7.5M5.5 9v11h4.25v-6h4.5v6h4.25V9"/></svg></a>
<main class="${theme}">${body}<footer><div class="sig">· Psycho-Intuition ·</div><a href="${SITE}/biais/">Les biais cognitifs</a> · <a href="${SITE}/techniques/">Les techniques psychologiques</a> · <a href="${SITE}/">psycho-intuition.fr</a><br>Fiches conçues par Sylviane Bauer-Motti</footer></main><script>
// Images protégées : pas de menu « Enregistrer l'image », pas d'appui long ni de glisser-déposer.
(function () {
  var guard = function (e) { var t = e.target; if (t && t.closest && t.closest('img, svg, picture, canvas, .no-save')) e.preventDefault(); };
  document.addEventListener('contextmenu', guard, true);
  document.addEventListener('dragstart', guard, true);
})();
</script>
<style>img, svg, picture, canvas { -webkit-touch-callout: none; -webkit-user-drag: none; user-select: none; -webkit-user-select: none; }</style>
</body></html>`;
}

function pageBiais(p) {
  const b = p.b;
  const texte = courtTexte(b);
  const sommaire = [
    b.definition && 'La définition détaillée',
    (b.etude || b.reference) && 'Les études et références scientifiques',
    b.a_quoi_ca_sert && 'À quoi sert ce mécanisme',
    b.exemple_psycho && 'Un exemple au quotidien',
    b.exemple_intuition && 'Un exemple en pratique intuitive',
    b.cle && 'La clé pour s’en dégager',
    (b.renvoi_outil || b.renvois) && 'Les techniques et les biais associés',
    'La question du jour et le mantra',
  ].filter(Boolean);
  const voisins = PAGES.filter((q) => q.categorie === p.categorie && q !== p)
    .sort((x, y) => Math.abs(x.b.num - b.num) - Math.abs(y.b.num - b.num)).slice(0, 6);
  const canonical = `${SITE}/biais/${p.slug}`;
  const description = (b.sous_titre ? b.sous_titre + ' : ' + String(texte).replace(/^\p{Lu}(?=\p{Ll})/u, (c) => c.toLowerCase()) : texte);
  return gabarit({
    title: `${p.titre} : définition et exemple | Psycho-Intuition`,
    description: description.length > 158 ? description.slice(0, 155).replace(/\s+\S*$/, '') + '…' : description,
    canonical,
    jsonld: { '@context': 'https://schema.org', '@type': 'DefinedTerm', name: p.titre, description: texte, url: canonical,
      inDefinedTermSet: { '@type': 'DefinedTermSet', name: 'Biais cognitifs – Psycho-Intuition', url: `${SITE}/biais/` } },
    body: `<p class="fil"><a href="${SITE}/">Psycho-Intuition</a> › <a href="${SITE}/biais/">Biais cognitifs</a> › ${esc(p.categorie)}</p>
<article class="carte"><span class="tag">${esc(p.categorie)}</span>
<h1>${esc(p.titre)}</h1>${b.sous_titre ? `<p class="sous">${esc(b.sous_titre)}</p>` : ''}
${b.petite_voix ? `<p class="voix">Tu t’es peut-être dit&#160;: <span>«&#8239;${esc(b.petite_voix)}&#8239;»</span></p>` : ''}
<p class="texte">${esc(texte)}</p>${b.mention ? `<p class="mention">✦ ${esc(b.mention)}</p>` : ''}
<div class="fiche"><h2>Dans la fiche complète de Psycho-Assistant</h2><ul>${sommaire.map((s) => `<li>${s}</li>`).join('')}</ul>
<div class="btns"><a class="btn pa" href="${PA_URL}">Voir la fiche complète dans Psycho-Assistant</a><a class="btn oracle" href="${ORACLE_URL}">Recevoir un biais chaque matin, gratuitement</a></div>
<p class="formation"><a href="${FORMATION_URL}"><b>Apprendre à repérer ces biais dans ta propre pratique intuitive</b> <span>– Formation en ligne, à ton rythme ›</span></a></p></div></article>
${voisins.length ? `<section class="voisins"><h2>Dans la même famille</h2><ul>${voisins.map((q) => `<li><a href="${SITE}/biais/${q.slug}">${esc(q.titre)}${q.b.sous_titre ? `<small>${esc(q.b.sous_titre)}</small>` : ''}</a></li>`).join('')}</ul></section>` : ''}`,
  });
}

function pageListe() {
  const cats = [];
  for (const p of PAGES) { let c = cats.find((x) => x.nom === p.categorie); if (!c) cats.push(c = { nom: p.categorie, pages: [] }); c.pages.push(p); }
  return gabarit({
    title: `Les biais cognitifs : ${PAGES.length} fiches avec exemples | Psycho-Intuition`,
    description: `${PAGES.length} biais cognitifs expliqués simplement, avec ce que l’on se dit quand on y tombe : attention, mémoire, jugement, décision, rapport aux autres et pratique intuitive.`,
    canonical: `${SITE}/biais/`,
    body: `<p class="fil"><a href="${SITE}/">Psycho-Intuition</a> › Biais cognitifs</p>
<h1 class="titre-liste">Les biais <em>cognitifs</em></h1>
<p class="intro">${PAGES.length} raccourcis de pensée qui nous jouent des tours, au quotidien comme dans la pratique intuitive. Pour chacun, ce qu’on se dit sur le moment et ce qui se passe vraiment.</p>
<div class="liste">${cats.map((c) => `<section><h2>${esc(c.nom)}</h2><ul>${c.pages.map((p) => `<li><a href="${SITE}/biais/${p.slug}">${esc(p.titre)}${p.b.sous_titre ? `<small>${esc(p.b.sous_titre)}</small>` : ''}</a></li>`).join('')}</ul></section>`).join('')}</div>`,
  });
}

module.exports = function handler(req, res) {
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  if (!PUBLIC_POUR_GOOGLE) res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  const slug = String(req.slug || '').replace(/^\/+|\/+$/g, '').toLowerCase();
  if (!slug) return res.status(200).send(pageListe());
  const p = PAR_SLUG.get(slug);
  if (!p) { res.setHeader('Location', `${SITE}/biais/`); return res.status(302).send(''); }
  return res.status(200).send(pageBiais(p));
};
module.exports.PAGES = PAGES;
module.exports.outils = { gabarit, esc, slugify, joliTitre, SITE, PA_URL, ORACLE_URL, FORMATION_URL };
module.exports.PUBLIC_POUR_GOOGLE = PUBLIC_POUR_GOOGLE;
