// Toutes les pages Kubio de psycho-intuition.fr avec le design de la nouvelle page d’accueil.
// Le contenu reste édité dans WordPress (Kubio) : on lit la page publiée, on en extrait les
// sections (titres, textes, images, boutons, galeries, compteurs, accordéons, listes, prix,
// vidéos) et on les présente dans l’habillage commun (api/accueil-modele.js).
// Essai : psycho-intuition.fr/essai/<page>/ ; les liens entre pages restent dans l’essai.
const h = require('./_html.js');
const { lirePage, rendreItems } = require('./vitrine.js');
const { coquille, e } = require('./accueil-modele.js');

const S = 'https://psycho-intuition.fr';
const UA = 'Mozilla/5.0 (compatible; ImageFetcher/1.0)';
// premières parties d’adresse qui ne sont pas des pages WordPress (ou déjà refaites ailleurs)
const HORS_PAGES = new Set(['', 'wp-content', 'wp-admin', 'wp-json', 'wp-includes', 'biais', 'techniques', 'scarabee', 'synchronicites', 'avent', 'en', 'go', 'liens', 'visites', 'contact', 'intention', 'intention-admin', 'tci', 'essai', 'essai-accueil', 'essai-accueil-2', 'essai-contact', 'feed', 'cdn-cgi']);
// pages laissées à WordPress : formulaires Ninja Forms (questionnaire), page vide
const LAISSER = new Set(['questionnaire-prealable', 'generateur-dimages-aleatoires', 'accueil-nouvelle-version', 'front_page']);

const CSS = `
.vit .sec{padding:clamp(52px,8vw,100px) 0}
.vit .sec.papier{background:var(--papier)}
.vit .sec.creme{background:var(--creme)}
.vit .sec.accent{background:radial-gradient(circle at 88% 6%,rgba(255,220,150,.45) 0,rgba(246,214,171,.18) 18%,transparent 44%),linear-gradient(160deg,#2E8798,#1F6577);color:#fff;text-align:center}
.vit .heros .wrap>.rangee:first-child,.vit .sec .wrap>.rangee:first-child{margin-top:0}
.vit .heros h1,.vit .heros h2,.vit .heros h3,.vit .heros h4,.vit .heros h5,.vit .heros h6,.vit .accent h1,.vit .accent h2,.vit .accent h3,.vit .accent h4,.vit .accent h5{color:#fff}
.vit .heros p,.vit .accent p{color:rgba(255,255,255,.92)}
.vit .heros a:not(.bouton),.vit .accent a:not(.bouton){color:#fff}
.vit .surtitre{font:600 .74rem/1.3 Inter,sans-serif;letter-spacing:.2em;text-transform:uppercase;color:var(--t2);margin:0 0 1em}
.vit .heros .surtitre,.vit .accent .surtitre{color:#F6D6AB}
.vit h1{font-size:clamp(2.3rem,5.6vw,3.9rem)}
.vit h4{font-size:1.4rem}.vit h5,.vit h6{font-size:1.25rem}
.vit .rangee{display:grid;gap:clamp(18px,3vw,32px);margin:22px 0}
.vit .rangee.duo,.vit .rangee.deux{grid-template-columns:repeat(2,minmax(0,1fr));align-items:center;gap:clamp(24px,5vw,64px)}
.vit .rangee.cartes{grid-template-columns:repeat(auto-fit,minmax(min(100%,240px),1fr))}
.vit .rangee.pile{display:block}.vit .rangee.pile>.col{margin-bottom:24px}
.vit .rangee.cartes>.col{background:#fff;border:1px solid var(--ligne);border-radius:22px;padding:24px 22px;box-shadow:0 16px 36px -26px rgba(31,101,119,.5)}
.vit .sec.papier .rangee.cartes>.col{background:var(--creme);border-color:#ece5d4}
.vit .heros .rangee.cartes>.col,.vit .accent .rangee.cartes>.col{background:rgba(255,255,255,.10);border-color:rgba(255,255,255,.22);box-shadow:none}
.vit .heros h1+h2,.vit .heros h1+h3{font-size:clamp(1.25rem,2.4vw,1.7rem);letter-spacing:.02em}
.vit .barre{margin:10px 0 16px}.vit .barre span{display:block;font-weight:600;color:var(--t);margin-bottom:6px}.vit .barre i{display:block;height:8px;border-radius:99px;background:linear-gradient(90deg,var(--t3),#F2B872)}
.vit .heros .barre span,.vit .accent .barre span{color:#fff}
.vit .col>*:first-child{margin-top:0}.vit .col>p:last-child{margin-bottom:0}
.vit figure.image{margin:18px auto;text-align:center}
.vit figure.image img{display:inline-block;width:auto;max-width:100%;max-height:480px;object-fit:contain}
.vit figure.image.petite img{max-width:160px;max-height:160px}
/* colonne de lecture : textes, titres, listes et images hors cartes */
.vit .sec .wrap>*:not(.rangee):not(.galerie),.vit .heros .wrap>*:not(.rangee):not(.galerie){max-width:820px;margin-left:auto;margin-right:auto}
.vit .rangee.duo{max-width:1040px;margin-left:auto;margin-right:auto}
.vit .rangee.duo figure.image img,.vit .col-image figure.image img{width:100%;max-height:520px;object-fit:cover}
.vit .rangee.cartes figure.image{margin:0 0 14px}
.vit figure.image img{border-radius:18px}
.vit .col-image figure.image img{border-radius:26px;box-shadow:0 30px 60px -36px rgba(0,0,0,.5)}
.vit .rangee.cartes figure.image img{width:100%;max-height:none;aspect-ratio:4/3;object-fit:cover}
.vit .rangee.cartes figure.image.petite img{width:auto;aspect-ratio:auto;max-width:120px}
.vit .ornement{display:block;color:var(--or);font-size:1.3rem;margin-bottom:6px}
.vit .actions{margin-top:1.1em}
.vit .bouton{display:inline-block;background:var(--s);color:#fff;text-decoration:none;font-weight:600;padding:14px 26px;border-radius:999px;box-shadow:0 12px 26px -14px rgba(199,123,111,.95);transition:transform .15s}
.vit .bouton:hover{transform:translateY(-1px)}
.vit .heros .bouton{background:linear-gradient(135deg,#F9D89A,#F2B872);color:#1F4F5C;box-shadow:0 14px 30px -14px rgba(242,184,114,.9)}
.vit .lien-fleche{font-weight:600;text-decoration:none;color:var(--t2)}
.vit .accent .lien-fleche{display:inline-block;font:600 clamp(1.8rem,4vw,2.5rem)/1.2 'Cormorant Garamond',Georgia,serif;color:#fff}
.vit .galerie{display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:12px;margin:22px auto;max-width:1040px}
.vit .galerie img{width:100%;aspect-ratio:1/1;object-fit:cover;border-radius:16px}
.vit .compteur{text-align:center;margin:8px 0}
.vit .compteur b{display:block;font:600 clamp(2.3rem,4.6vw,3.2rem)/1 'Cormorant Garamond',serif;color:var(--t)}
.vit .heros .compteur b,.vit .accent .compteur b{color:#F6D6AB}
.vit .compteur span{font-size:.94rem;color:var(--doux)}
.vit .accordeon{border:1px solid var(--ligne);border-radius:16px;background:rgba(255,255,255,.6);margin:12px 0;overflow:hidden}
.vit .accordeon summary{cursor:pointer;font-weight:600;color:var(--t);padding:14px 18px;list-style:none}
.vit .accordeon summary::-webkit-details-marker{display:none}
.vit .accordeon summary::after{content:'+';float:right;font-weight:400}
.vit .accordeon[open] summary::after{content:'–'}
.vit .accordeon-corps{padding:0 18px 14px}
.vit .liste-coches{list-style:none;padding:0;margin:12px 0}
.vit .liste-coches li{position:relative;padding-left:28px;margin:0 0 8px}
.vit .liste-coches li::before{content:'✓';position:absolute;left:4px;top:0;color:var(--t2);font-weight:700}
.vit .prix{font:600 clamp(2.2rem,4vw,2.8rem)/1 'Cormorant Garamond',serif;color:var(--t);margin:14px 0 6px}
.vit .video{margin:18px 0}
.vit .video video,.vit .video iframe{display:block;width:100%;aspect-ratio:16/9;border:0;border-radius:18px;background:#0f2f3a}
.vit .prose{max-width:760px;margin:0 auto;font-size:1.05rem}
.vit .prose h2{margin-top:1.4em}.vit .prose h3{margin-top:1.2em}
.vit .prose img{border-radius:16px;margin:18px auto}
.vit .prose blockquote{margin:22px 0;padding:6px 0 6px 20px;border-left:3px solid var(--or);font:italic 500 1.25rem/1.5 'Cormorant Garamond',serif;color:var(--t)}
.vit .prose table{width:100%;border-collapse:collapse;margin:18px 0;font-size:.95rem}
.vit .prose th,.vit .prose td{border:1px solid var(--ligne);padding:8px 10px;text-align:left}
.vit hr.separateur{border:0;height:1px;background:var(--ligne);margin:28px auto;max-width:200px}
.vit .accent hr.separateur{background:rgba(255,255,255,.3)}
.vit .sec>.wrap>h1:first-child,.vit .sec>.wrap>h2:first-child{text-align:center}
@media (max-width:760px){
  .vit .rangee.duo,.vit .rangee.deux{grid-template-columns:1fr}
  .vit .rangee.duo>.col-image{order:-1}
}
`;

// liens internes vers les pages → restent dans l’essai
function liensEssai(html) {
  return html.replace(/href="https:\/\/(?:www\.)?psycho-intuition\.fr\/([^"#?]*)([^"]*)"/g, (m, chemin, suite) => {
    const premier = chemin.split('/')[0];
    if (HORS_PAGES.has(premier) || /\.[a-z0-9]{2,4}$/i.test(chemin)) return m;
    return `href="/essai/${chemin}${suite}"`;
  });
}

// Pages écrites avec l’éditeur de blocs ordinaire (sans sections Kubio) : on garde le texte mis
// en forme (titres, paragraphes, listes, citations, images, tableaux, liens), sans les styles.
const GARDER = new Set(['p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'ul', 'ol', 'li', 'blockquote', 'figure', 'figcaption', 'img', 'a', 'strong', 'b', 'em', 'i', 'br', 'hr', 'table', 'thead', 'tbody', 'tr', 'th', 'td', 'sup', 'sub']);
const ATTRS = { a: ['href'], img: ['src', 'srcset', 'alt', 'width', 'height'], td: ['colspan', 'rowspan'], th: ['colspan', 'rowspan'] };
function prose(n) {
  let out = '';
  for (const c of n.children || []) {
    if (c.text != null) { if (!c.brut) out += e(c.text); continue; }
    if (['script', 'style', 'svg', 'noscript', 'form', 'button', 'input', 'select', 'textarea', 'iframe'].includes(c.tag)) continue;
    if (!GARDER.has(c.tag)) { out += prose(c); continue; }
    const attrs = (ATTRS[c.tag] || []).filter((k) => c.attrs[k]).map((k) => ` ${k}="${e(c.attrs[k])}"`).join('') + (c.tag === 'img' ? ' loading="lazy" decoding="async"' : '');
    out += ['img', 'br', 'hr'].includes(c.tag) ? `<${c.tag}${attrs}>` : `<${c.tag}${attrs}>${prose(c)}</${c.tag}>`;
  }
  return out;
}

async function lireWP(chemin) {
  try {
    const r = await fetch(S + chemin, { headers: { 'User-Agent': UA, Accept: 'text/html' }, cf: { cacheEverything: true, cacheTtl: 60 } });
    return r.ok ? await r.text() : null;
  } catch (err) { return null; }
}

// Rend la page WordPress `slug` ; null si elle doit rester à WordPress.
async function pageVitrine(slug, { essai = false } = {}) {
  if (LAISSER.has(slug.split('/')[0])) return null;
  const chemin = '/' + slug.replace(/^\/|\/$/g, '') + '/';
  const brut = await lireWP(chemin);
  if (!brut || /nf-form-cont/.test(brut)) return null;
  const p = lirePage(brut);
  let sections;
  if (!p.sections.length) {
    const doc = h.analyser(brut);
    const corps = h.trouver(doc, (n) => h.aClasse(n, 'wp-block-post-content'));
    const texte = corps ? prose(corps).replace(/<p>\s*<\/p>/g, '').trim() : '';
    if (texte.length < 200) return null;
    const titre = h.decode(p.titre.split('|')[0].split(' – ')[0].trim());
    sections = `<section class="heros vit-heros"><div class="wrap"><h1>${e(titre)}</h1>${p.description ? `<p class="lead">${e(p.description)}</p>` : ''}</div></section>
<section class="sec papier"><div class="wrap prose">${texte}</div></section>`;
  }
  const etat = {};
  let paire = false;
  // bandeau du haut : la première section si elle est courte ; sinon seulement son début (titres et
  // textes avant la première rangée, ou la première rangée), le reste devient une section normale
  const blocs = (items) => items.reduce((t, b) => t + 1 + (b.cols ? b.cols.reduce((u, c) => u + blocs(c), 0) : 0) + (b.items ? blocs(b.items) : 0), 0);
  const secs = p.sections.slice();
  if (secs.length && blocs(secs[0].items) > 14) {
    const it = secs[0].items;
    let k = it.findIndex((b) => b.t === 'rangee');
    if (k === 0) k = 1;
    if (k < 0) k = Math.min(3, it.length);
    secs.splice(0, 1, { id: secs[0].id, items: it.slice(0, k) }, { id: '', items: it.slice(k) });
  }
  if (!sections) sections = secs.filter((s) => s.items.length).map((s, i) => {
    if (i === 0) return `<section class="heros vit-heros"${s.id ? ` id="${e(s.id)}"` : ''}><div class="wrap">${rendreItems(s.items, etat)}</div></section>`;
    const accent = /call-to-action|cta/.test(s.id);
    if (!accent) paire = !paire;
    const ton = accent ? 'accent' : paire ? 'papier' : 'creme';
    return `<section class="sec ${ton}"${s.id ? ` id="${e(s.id)}"` : ''}><div class="wrap">${rendreItems(s.items, etat)}</div></section>`;
  }).join('\n');
  // compteur de visites Jetpack de cette page
  let stats = '';
  const vue = brut.match(/_stq\.push\(\[\s*"view",\s*(\{[^}]*\})\s*\]\)/);
  const src = brut.match(/src="(https:\/\/stats\.wp\.com\/e-\d+\.js)"/);
  if (vue && src) {
    try {
      const v = JSON.parse(vue[1]);
      stats = `<script>window._stq=window._stq||[];_stq.push(["view",${JSON.stringify(v)}]);_stq.push(["clickTrackerInit",${JSON.stringify(String(v.blog))},${JSON.stringify(String(v.post))}]);</script><script defer src="${src[1]}"></script>`;
    } catch (err) { /* sans compteur */ }
  }
  let html = coquille({
    corps: `<div class="vit">${sections}</div>`, css: CSS, menu: p.menu, logo: p.logo || undefined, pied: p.pied,
    titre: p.titre, description: p.description, canonique: S + chemin, ogImage: p.ogImage,
    ldjson: essai ? [] : p.ldjson, stats: essai ? '' : stats, essai,
    bandeau: `Essai : la page « ${e(p.titre.split('|')[0].split(' – ')[0].trim())} » avec le nouveau design. Le site en ligne n’est pas modifié. <a href="/essai/">Toutes les pages</a>`,
  });
  if (essai) html = liensEssai(html);
  return html;
}

// Sommaire de l’essai : toutes les pages publiées.
async function sommaire() {
  let pages = [];
  try {
    const r = await fetch(S + '/wp-json/wp/v2/pages?per_page=100&_fields=slug,title,link', { headers: { 'User-Agent': UA }, cf: { cacheEverything: true, cacheTtl: 300 } });
    pages = r.ok ? await r.json() : [];
  } catch (err) { /* liste vide */ }
  const liste = pages
    .filter((p) => !LAISSER.has(p.slug) && p.slug !== 'contact')
    .map((p) => ({ titre: h.decode((p.title && p.title.rendered) || p.slug), chemin: new URL(p.link).pathname }))
    .sort((a, b) => a.titre.localeCompare(b.titre, 'fr'));
  liste.push({ titre: 'Intuition ou peur ? (article)', chemin: '/intuition-ou-peur/' });
  const corps = `<section class="heros"><div class="wrap"><p class="kicker">Essai</p><h1>Toutes les pages, <em>nouveau design</em></h1><p class="lead">Chaque page est lue en direct dans WordPress (Kubio) et présentée avec le design de l’accueil. Le site en ligne n’est pas modifié.</p></div></section>
<section class="sec"><div class="wrap"><ul class="coches" style="grid-template-columns:repeat(auto-fill,minmax(260px,1fr))">${liste.map((p) => `<li><strong><a href="/essai${e(p.chemin)}">${e(p.titre)}</a></strong><span>${e(p.chemin)}</span></li>`).join('')}
<li><strong><a href="/">Accueil</a></strong><span>déjà en ligne</span></li><li><strong><a href="/contact/">Contact</a></strong><span>déjà en ligne</span></li></ul>
<p style="margin-top:28px;color:var(--doux)">Laissées à WordPress pour l’instant : le questionnaire préalable (formulaire Ninja Forms) et le générateur d’images aléatoires.</p></div></section>`;
  return coquille({ corps, titre: 'Essai : toutes les pages | Psycho-Intuition', essai: true, bandeau: 'Essai : sommaire des pages avec le nouveau design.' });
}

module.exports = { pageVitrine, sommaire, HORS_PAGES };
