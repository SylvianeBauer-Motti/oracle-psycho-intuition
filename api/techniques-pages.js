// api/techniques-pages.js — pages vitrines des techniques psychologiques, une par technique.
//   /techniques/            → la liste des 216 techniques, par catégorie
//   /techniques/<slug>      → la page d'une technique
// Contenu PUBLIC : titre, sous-titre, famille, « Pour ces moments où… » et court texte de la
// carte (déjà gratuits dans l'Oracle). L'exercice du jour et le mantra restent réservés au
// jeu des abonnés ; la marche à suivre détaillée, les exemples et les précautions restent dans
// Psycho-Assistant : la page n'en montre que le sommaire.
// Visibilité pour Google : même réglage que les pages des biais (voir biais-pages.js).

const techniques = require('./_oracle_techniques.json');
const biaisPages = require('./biais-pages.js');

const { gabarit, esc, slugify, joliTitre, SITE, PA_URL, ORACLE_URL, FORMATION_URL } = biaisPages.outils;
const PUBLIC_POUR_GOOGLE = biaisPages.PUBLIC_POUR_GOOGLE;

const NOMS = ['Milton', 'Photolangage', 'Karpman', 'Feynman', 'Metta'];
const SIGLES = ['STOP', 'TIPP', 'PLEASE', 'RAIN', 'SUDS', 'EFT', 'ATT', 'IRT', 'ABC', 'OSBD', 'OARS', 'DEAR', 'MAN',
  'GIVE', 'FAST', 'WOOP', '6F'];

const courtTexte = (t) => String(t.oracle_version || t.principe || '').split(/À\s*essayer\s*aujourd['’]hui\s*:/)[0].trim();
const categorie = (t) => String(t.category || '').replace(/^[IVX]+\.\s*/, '');

// Adresses choisies à la main quand le nom courant est entre parenthèses dans le titre.
const SLUGS_MANUELS = { 2: 'coherence-cardiaque' };

const PAGES = [];
const PAR_SLUG = new Map();
for (const t of techniques) {
  let slug = SLUGS_MANUELS[t.num] || slugify(t.title);
  if (!slug || PAR_SLUG.has(slug)) slug = (slug ? slug + '-' : 'technique-') + t.num;
  const page = { t, slug, titre: joliTitre(t.title, NOMS, SIGLES), categorie: categorie(t), familles: t.famille || [] };
  PAGES.push(page);
  PAR_SLUG.set(slug, page);
}

function pageTechnique(p) {
  const t = p.t;
  const texte = courtTexte(t);
  const sommaire = [
    t.principe && 'Le principe en détail',
    t.pourquoi && 'Pourquoi ça marche',
    t.quand && 'Quand l’utiliser (et quand s’abstenir)',
    t.comment && 'Comment faire, étape par étape',
    t.exemple_psycho && 'Un exemple au quotidien',
    t.exemple_intuition && 'Un exemple en pratique intuitive',
    t.approche_alternative && 'Une approche alternative',
    (t.biais_associes || t.renvois) && 'Les biais qu’elle aide à déjouer',
    'L’exercice du jour et le mantra',
  ].filter(Boolean);
  const voisins = PAGES.filter((q) => q !== p)
    .map((q) => ({ q, score: (q.familles.some((f) => p.familles.includes(f)) ? 0 : 1000) + (q.categorie === p.categorie ? 0 : 500) + Math.abs(q.t.num - t.num) }))
    .sort((a, b) => a.score - b.score).slice(0, 6).map((x) => x.q);
  const canonical = `${SITE}/techniques/${p.slug}`;
  const accroche = t.situation ? 'Pour ces moments où ' + t.situation : texte;
  const description = (t.sous_titre ? t.sous_titre + ' : ' + String(accroche).replace(/^\p{Lu}(?=\p{Ll})/u, (c) => c.toLowerCase()) : accroche);
  return gabarit({
    theme: 'techniques', image: 'ampoule-techniques.png',
    title: `${p.titre} : à quoi ça sert, quand l’utiliser | Psycho-Intuition`,
    description: description.length > 158 ? description.slice(0, 155).replace(/\s+\S*$/, '') + '…' : description,
    canonical,
    jsonld: { '@context': 'https://schema.org', '@type': 'DefinedTerm', name: p.titre, description: texte, url: canonical,
      inDefinedTermSet: { '@type': 'DefinedTermSet', name: 'Techniques psychologiques – Psycho-Intuition', url: `${SITE}/techniques/` } },
    body: `<p class="fil"><a href="${SITE}/">Psycho-Intuition</a> › <a href="${SITE}/techniques/">Techniques psychologiques</a> › ${esc(p.categorie)}</p>
<article class="carte"><span class="tag">${esc(p.categorie)}</span>${p.familles.map((f) => `<span class="tag fam">${esc(f)}</span>`).join('')}
<h1>${esc(p.titre)}</h1>${t.sous_titre ? `<p class="sous">${esc(t.sous_titre)}</p>` : ''}
${t.situation ? `<p class="voix">Pour ces moments où <span>${esc(t.situation)}</span></p>` : ''}
<p class="texte">${esc(texte)}</p>
<div class="fiche"><h2>Dans la fiche complète de Psycho-Assistant</h2><ul>${sommaire.map((s) => `<li>${s}</li>`).join('')}</ul>
<div class="btns"><a class="btn pa" href="${PA_URL}">Voir la fiche complète dans Psycho-Assistant</a><a class="btn oracle" href="${ORACLE_URL}">Recevoir une technique chaque matin, gratuitement</a></div>
<p class="formation"><a href="${FORMATION_URL}"><b>Intégrer ces outils à ton travail intuitif</b> <span>– Formation en ligne, à ton rythme ›</span></a></p></div></article>
${voisins.length ? `<section class="voisins"><h2>Dans la même famille</h2><ul>${voisins.map((q) => `<li><a href="${SITE}/techniques/${q.slug}">${esc(q.titre)}${q.t.sous_titre ? `<small>${esc(q.t.sous_titre)}</small>` : ''}</a></li>`).join('')}</ul></section>` : ''}`,
  });
}

function pageListe() {
  const cats = [];
  for (const p of PAGES) { let c = cats.find((x) => x.nom === p.categorie); if (!c) cats.push(c = { nom: p.categorie, pages: [] }); c.pages.push(p); }
  return gabarit({
    theme: 'techniques', image: 'ampoule-techniques.png',
    title: `Techniques psychologiques : ${PAGES.length} outils pour aller mieux | Psycho-Intuition`,
    description: `${PAGES.length} techniques psychologiques expliquées simplement, avec les situations où elles aident : respiration, ancrage, pleine conscience, TCC, communication, décision, pratique intuitive.`,
    canonical: `${SITE}/techniques/`,
    body: `<p class="fil"><a href="${SITE}/">Psycho-Intuition</a> › Techniques psychologiques</p>
<h1 class="titre-liste">Les techniques <em>psychologiques</em></h1>
<p class="intro">${PAGES.length} outils issus de la psychologie, de la respiration à la relation aux autres, pour les moments où l’on en a besoin. Pour chacun, la situation où il aide et son principe.</p>
<div class="liste">${cats.map((c) => `<section><h2>${esc(c.nom)}</h2><ul>${c.pages.map((p) => `<li><a href="${SITE}/techniques/${p.slug}">${esc(p.titre)}${p.t.sous_titre ? `<small>${esc(p.t.sous_titre)}</small>` : ''}</a></li>`).join('')}</ul></section>`).join('')}</div>`,
  });
}

module.exports = function handler(req, res) {
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  if (!PUBLIC_POUR_GOOGLE) res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  const slug = String(req.slug || '').replace(/^\/+|\/+$/g, '').toLowerCase();
  if (!slug) return res.status(200).send(pageListe());
  const p = PAR_SLUG.get(slug);
  if (!p) { res.setHeader('Location', `${SITE}/techniques/`); return res.status(302).send(''); }
  return res.status(200).send(pageTechnique(p));
};
module.exports.PAGES = PAGES;
module.exports.NOMS = NOMS;
module.exports.SIGLES = SIGLES;
