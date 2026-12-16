// Vitrine : une page du site WordPress (thème Kubio) présentée avec le design de Psycho-Intuition.
//
// WordPress reste les « coulisses » : Sylviane modifie ses pages dans l’éditeur comme avant.
// À chaque visite, on lit la page publiée par WordPress, on en extrait le contenu (menu, sections,
// titres, textes, images, boutons, pied de page, référencement d’All in One SEO) et on le présente
// avec notre propre mise en page. Si la lecture échoue, on renvoie simplement la page WordPress.
const h = require('./_html.js');

const SITE = 'https://psycho-intuition.fr';
const UA = 'Mozilla/5.0 (compatible; ImageFetcher/1.0)';
const kubio = (n) => (n && n.attrs && n.attrs['data-kubio']) || '';

const echap = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// Adresse sûre (pas de javascript:), absolue pour les liens internes relatifs.
function adresse(href) {
  const u = String(href || '').trim();
  if (!u || /^\s*javascript:/i.test(u)) return '';
  if (u.startsWith('/')) return SITE + u;
  return u;
}

// Texte enrichi : on garde les liens, le gras, l’italique et les retours à la ligne.
function enLigne(n) {
  let s = '';
  for (const c of n.children || []) {
    if (c.text != null) { if (!c.brut) s += echap(c.text); continue; }
    const tag = c.tag;
    const style = (c.attrs.style || '').replace(/\s/g, '');
    const dedans = enLigne(c);
    if (tag === 'br') s += '<br>';
    else if (tag === 'a') { const href = adresse(c.attrs.href); s += href ? `<a href="${echap(href)}">${dedans}</a>` : dedans; }
    else if (tag === 'strong' || tag === 'b' || /font-weight:(bold|[6-9]00)/.test(style)) s += dedans.trim() ? `<strong>${dedans}</strong>` : dedans;
    else if (tag === 'em' || tag === 'i' || /font-style:italic/.test(style)) s += dedans.trim() ? `<em>${dedans}</em>` : dedans;
    else if (tag === 'svg' || tag === 'script' || tag === 'style') continue;
    else s += dedans;
  }
  return s;
}
const propre = (s) => s.replace(/\s+/g, ' ').replace(/<strong>\s*<\/strong>/g, '').trim();

// --- Lecture de la structure Kubio : section → rangées → colonnes → blocs ---
function lireBloc(n) {
  const k = kubio(n);
  if (k === 'kubio/heading') {
    const html = propre(enLigne(n));
    return html ? { t: 'titre', niveau: Number(n.tag.slice(1)) || 2, html } : null;
  }
  if (k === 'kubio/text') { const html = propre(enLigne(n)); return html ? { t: 'texte', html } : null; }
  if (k === 'kubio/image') {
    const img = h.trouver(n, (x) => x.tag === 'img');
    if (!img || !img.attrs.src) return null;
    return { t: 'image', src: adresse(img.attrs.src), srcset: img.attrs.srcset || '', alt: img.attrs.alt || '', l: Number(img.attrs.width) || 0, ht: Number(img.attrs.height) || 0 };
  }
  if (k === 'kubio/button' || k === 'kubio/link') {
    const a = n.tag === 'a' ? n : h.trouver(n, (x) => x.tag === 'a');
    const texte = propre(h.texte(n));
    if (!texte) return null;
    return { t: k === 'kubio/button' ? 'bouton' : 'lien', href: adresse(a && a.attrs.href), texte: echap(texte) };
  }
  if (k === 'kubio/icon') return { t: 'icone' };
  // galeries d’images
  if (k === 'kubio/image-gallery' || k === 'kubio/multipleimages') {
    const images = h.tous(n, (x) => x.tag === 'img' && x.attrs.src).map((img) => ({ src: adresse(img.attrs.src), srcset: img.attrs.srcset || '', alt: img.attrs.alt || '' }));
    return images.length ? { t: 'galerie', images } : null;
  }
  // compteur animé : on affiche directement la valeur finale
  if (k === 'kubio/counter') {
    const comp = h.trouver(n, (x) => x.attrs && x.attrs['data-kubio-settings']);
    // titre : tout le texte du bloc, sauf le nombre animé (qui vaut 0 avant l’animation)
    const sauf = (x) => (x === comp ? '' : x.text != null ? (x.brut ? '' : x.text) : (x.children || []).map(sauf).join(' '));
    const titre = propre(echap(sauf(n)));
    let nombre = '', barre = false;
    try { const r = JSON.parse(comp.attrs['data-kubio-settings']); barre = r.type === 'bar'; nombre = `${r.prefix || ''}${r.max != null ? r.max : ''}${r.suffix || ''}`; } catch (err) { /* sans nombre */ }
    return barre ? { t: 'barre', titre } : { t: 'compteur', nombre: echap(nombre), titre };
  }
  // accordéon : titre cliquable + contenu
  if (k === 'kubio/accordionitem') {
    const titre = h.trouver(n, (x) => /accordionitem__titleText/.test(x.attrs && x.attrs.class || ''));
    const contenu = h.trouver(n, (x) => /accordionitem__content/.test(x.attrs && x.attrs.class || ''));
    return { t: 'accordeon', titre: titre ? propre(enLigne(titre)) : '', items: contenu ? contenus(contenu) : [] };
  }
  // liste à puces Kubio
  if (k === 'kubio/iconlist') {
    const items = h.tous(n, (x) => /iconlistitem__text\b/.test(x.attrs && x.attrs.class || '') && x.tag === 'span').map((x) => propre(enLigne(x))).filter(Boolean);
    return items.length ? { t: 'liste', items } : null;
  }
  // prix (tableaux de prix)
  if (k === 'kubio/pricing') {
    const prix = ['currentSymbol', 'currentPrice', 'currentDecimal'].map((c) => { const x = h.trouver(n, (y) => (y.attrs && y.attrs.class || '').includes('pricing__' + c)); return x ? propre(h.texte(x)) : ''; }).join('');
    const a = h.trouver(n, (x) => x.tag === 'a' && x.attrs.href);
    return { t: 'prix', prix: echap(prix), lien: a ? { href: adresse(a.attrs.href), texte: echap(propre(h.texte(a))) } : null };
  }
  if (k === 'kubio/video') {
    const v = h.trouver(n, (x) => x.tag === 'video');
    const src = h.trouver(n, (x) => x.tag === 'source' && x.attrs.src);
    const ifr = h.trouver(n, (x) => x.tag === 'iframe' && x.attrs.src);
    if (src) return { t: 'video', src: adresse(src.attrs.src), poster: v && v.attrs.poster ? adresse(v.attrs.poster) : '' };
    if (ifr) return { t: 'iframe', src: adresse(ifr.attrs.src) };
    return null;
  }
  if (k === 'kubio/divider') return { t: 'separateur' };
  return null;
}

// Parcourt un nœud et rend la liste ordonnée de ce qu’il contient : blocs et rangées.
// Images de fond posées par Kubio sur une colonne (dans ses feuilles de style, pas en <img>).
let FONDS = new Map();
function lireFonds(doc) {
  const fonds = new Map();
  const css = h.tous(doc, (n) => n.tag === 'style').map((n) => (n.children[0] && n.children[0].text) || '').join('\n');
  const re = /\.(style-[\w-]+?-inner)\{[^}]*?background-image:\s*url\(["']?([^"')]+\/wp-content\/uploads\/[^"')]+)["']?\)/g;
  let m;
  while ((m = re.exec(css))) if (!fonds.has(m[1])) fonds.set(m[1], adresse(m[2]));
  return fonds;
}
function imageDeFond(n) {
  for (const c of classes(n)) if (FONDS.has(c)) return FONDS.get(c);
  return '';
}
const classes = (n) => h.classes(n);

function contenus(n) {
  const r = [];
  for (const c of n.children || []) {
    if (!c.tag) continue;
    if (h.aClasse(c, 'background-wrapper') || h.aClasse(c, 'h-separator')) continue;
    const k = kubio(c);
    if (k === 'kubio/row') { const cols = colonnes(c); if (cols.length) r.push({ t: 'rangee', cols }); continue; }
    // tableau de prix : chaque formule devient une carte, côte à côte
    if (k === 'kubio/pricing-table') {
      const cols = h.tous(c, (x) => kubio(x) === 'kubio/pricing-table-item').map((it) => contenus(it)).filter((x) => x.length);
      if (cols.length) r.push({ t: 'rangee', cols, cartes: true });
      continue;
    }
    if (k === 'kubio/spacer') continue;
    const b = lireBloc(c);
    if (b) { r.push(b); continue; }
    if (k && /^kubio\/(heading|text|image|button|link|icon|image-gallery|multipleimages|counter|accordionitem|iconlist|pricing|video|divider)$/.test(k)) continue;
    // contenu inséré tel quel (lecteur intégré, etc.)
    if (c.tag === 'iframe' && c.attrs.src) { r.push({ t: 'iframe', src: adresse(c.attrs.src) }); continue; }
    r.push(...contenus(c));
  }
  return r;
}
function colonnes(rangee) {
  const cols = [];
  const chercher = (n) => {
    for (const c of n.children || []) {
      if (!c.tag) continue;
      if (kubio(c) === 'kubio/column') {
        const items = contenus(c);
        const interieur = c.children.find((x) => x.tag && h.aClasse(x, 'wp-block-kubio-column__inner'));
        const fond = interieur && imageDeFond(interieur);
        if (fond) items.unshift({ t: 'image', src: fond, srcset: '', alt: '', l: 0, ht: 0, fond: true });
        if (items.some((i) => i.t !== 'icone')) cols.push(items);
      }
      else if (kubio(c) && kubio(c) !== 'kubio/row') {
        // bloc posé directement dans une rangée, sans colonne (vidéo, tableau de prix…)
        const items = contenus({ children: [c] });
        if (items.length) cols.push(items);
      } else if (kubio(c) !== 'kubio/row') chercher(c);
    }
  };
  chercher(rangee);
  return cols;
}

function lirePage(html) {
  const doc = h.analyser(html);
  const tete = h.trouver(doc, (n) => n.tag === 'head') || doc;
  const meta = (nom) => { const m = h.trouver(tete, (n) => n.tag === 'meta' && (n.attrs.name === nom || n.attrs.property === nom)); return m ? m.attrs.content || '' : ''; };
  const titreNoeud = h.trouver(tete, (n) => n.tag === 'title');
  const ldjson = h.tous(tete, (n) => n.tag === 'script' && n.attrs.type === 'application/ld+json').map((n) => h.texte({ children: n.children.map((c) => ({ text: c.text })) }));

  // Menu principal : le premier menu de la navigation Kubio.
  const nav = h.trouver(doc, (n) => kubio(n) === 'kubio/navigation') || doc;
  const ulMenu = h.trouver(nav, (n) => n.tag === 'ul' && (h.aClasse(n, 'menu') || /menu/.test(n.attrs.class || '')));
  const lireMenu = (ul) => (ul ? ul.children.filter((li) => li.tag === 'li').map((li) => {
    const a = li.children.find((x) => x.tag === 'a') || h.trouver(li, (x) => x.tag === 'a');
    const sous = li.children.find((x) => x.tag === 'ul');
    return { texte: echap(propre(h.texte(a || { children: [] }))), href: adresse(a && a.attrs.href), sous: lireMenu(sous) };
  }).filter((x) => x.texte) : []);
  const menu = lireMenu(ulMenu);
  const logoImg = h.trouver(doc, (n) => kubio(n) === 'kubio/logo');
  const logo = logoImg && h.trouver(logoImg, (x) => x.tag === 'img');

  FONDS = lireFonds(doc);
  const corps = h.trouver(doc, (n) => h.aClasse(n, 'wp-block-post-content'));
  const dansSection = (n) => { for (let x = n.parent; x && x !== corps; x = x.parent) if (kubio(x) === 'kubio/section') return true; return false; };
  const sections = corps ? h.tous(corps, (n) => kubio(n) === 'kubio/section' && !dansSection(n)).map((s) => ({ id: s.attrs.id || '', items: contenus(s) })).filter((s) => s.items.length) : [];

  const piedDePage = h.trouver(doc, (n) => kubio(n) === 'kubio/footer') || doc;
  const pied = h.trouver(piedDePage, (n) => kubio(n) === 'kubio/copyright');
  return {
    titre: titreNoeud ? h.texte({ children: titreNoeud.children.map((c) => ({ text: c.text })) }).trim() : '',
    description: meta('description'),
    // l’ancienne adresse du site (sous-domaine de sylvianebauermotti.art) sert les mêmes images
    ogImage: meta('og:image').replace(/^https?:\/\/psycho-intuition\.sylvianebauermotti\.art/, SITE),
    ldjson,
    menu,
    logo: logo ? adresse(logo.attrs.src) : '',
    sections,
    pied: pied ? propre(enLigne(h.trouver(pied, (n) => n.tag === 'p') || pied)) : '',
  };
}

// --- Présentation ---
function rendreBloc(b, i, items, etat) {
  if (b.t === 'titre') {
    // Petit titre placé juste au-dessus d’un titre plus important : rendu en surtitre.
    const suivant = items[i + 1];
    if (suivant && suivant.t === 'titre' && suivant.niveau < b.niveau) return `<p class="surtitre">${b.html}</p>`;
    let niv = b.niveau;
    if (niv === 1) { if (etat.h1) niv = 2; etat.h1 = true; }
    return `<h${niv}>${b.html}</h${niv}>`;
  }
  if (b.t === 'texte') return `<p>${b.html}</p>`;
  if (b.t === 'image') {
    const premier = !etat.image; etat.image = true;
    const taille = b.l && b.ht ? ` width="${b.l}" height="${b.ht}"` : '';
    const petite = b.l && b.l < 220;
    const srcset = b.srcset ? ` srcset="${echap(b.srcset)}" sizes="(max-width: 700px) 92vw, 520px"` : '';
    return `<figure class="image${petite ? ' petite' : ''}"><img src="${echap(b.src)}"${srcset} alt="${echap(b.alt)}"${taille}${premier ? ' fetchpriority="high"' : ' loading="lazy"'} decoding="async"></figure>`;
  }
  if (b.t === 'bouton') return b.href ? `<p class="actions"><a class="bouton" href="${echap(b.href)}">${b.texte}</a></p>` : '';
  if (b.t === 'lien') return b.href ? `<p class="actions"><a class="lien-fleche" href="${echap(b.href)}">${b.texte} <span aria-hidden="true">→</span></a></p>` : '';
  if (b.t === 'icone') return '<span class="ornement" aria-hidden="true">✦</span>';
  if (b.t === 'rangee') return rendreRangee(b, etat);
  if (b.t === 'galerie') return `<div class="galerie">${b.images.map((i) => `<figure><img src="${echap(i.src)}"${i.srcset ? ` srcset="${echap(i.srcset)}" sizes="(max-width: 700px) 46vw, 300px"` : ''} alt="${echap(i.alt)}" loading="lazy" decoding="async"></figure>`).join('')}</div>`;
  if (b.t === 'barre') return `<div class="barre"><span>${b.titre}</span><i></i></div>`;
  if (b.t === 'compteur') return `<div class="compteur"><b>${b.nombre}</b>${b.titre ? `<span>${b.titre}</span>` : ''}</div>`;
  if (b.t === 'accordeon') return `<details class="accordeon"><summary>${b.titre || 'En savoir plus'}</summary><div class="accordeon-corps">${rendreItems(b.items, etat)}</div></details>`;
  if (b.t === 'liste') return `<ul class="liste-coches">${b.items.map((x) => `<li>${x}</li>`).join('')}</ul>`;
  if (b.t === 'prix') return `<p class="prix">${b.prix}</p>${b.lien && b.lien.href ? `<p class="actions"><a class="bouton" href="${echap(b.lien.href)}">${b.lien.texte || 'En savoir plus'}</a></p>` : ''}`;
  if (b.t === 'video') return `<div class="video"><video controls playsinline preload="none"${b.poster ? ` poster="${echap(b.poster)}"` : ''}><source src="${echap(b.src)}" type="video/mp4"></video></div>`;
  if (b.t === 'iframe') return `<div class="video"><iframe src="${echap(b.src)}" loading="lazy" allowfullscreen title="Contenu intégré"></iframe></div>`;
  if (b.t === 'separateur') return '<hr class="separateur">';
  return '';
}
function rendreItems(items, etat) {
  // une icône seule en tête de colonne devient un petit ornement ; ailleurs, on l’ignore
  return items.map((b, i) => (b.t === 'icone' && i > 0 ? '' : rendreBloc(b, i, items, etat))).join('\n');
}
// Mise en page volontairement simple et régulière (on n’imite pas les colonnes de Kubio) :
// - côte à côte seulement pour une image + un texte, ou deux à quatre cartes courtes et semblables ;
// - tout le reste est empilé sur une colonne de lecture.
const longueur = (items) => items.reduce((t, b) => t + (b.html || b.texte || b.titre || '').replace(/<[^>]+>/g, '').length + (b.cols ? b.cols.reduce((u, c) => u + longueur(c), 0) : 0) + (b.items ? longueur(b.items) : 0), 0);
const seuleImage = (c) => c.length === 1 && c[0].t === 'image';
const courte = (c, max) => !c.some((b) => b.t === 'rangee') && c.length <= 8 && longueur(c) <= max;
function rendreRangee(r, etat) {
  const cols = r.cols.filter((c) => c.length);
  const n = cols.length;
  let type = 'pile';
  if (n === 1) type = 'pile';
  else if (n === 2 && cols.filter(seuleImage).length === 1 && cols.some((c) => !seuleImage(c) && longueur(c) > 0)) type = 'duo';
  else if (r.cartes && cols.length > 1) type = 'cartes';
  else if (n >= 2 && n <= 6 && cols.every((c) => courte(c, 420)) && cols.filter((c) => c.some((b) => b.t === 'titre' || b.t === 'image' || b.t === 'compteur')).length >= Math.ceil(n / 2)) type = 'cartes';
  if (type === 'pile') return cols.map((c) => rendreItems(c, etat)).join('\n');
  const html = cols.map((c) => `<div class="col${seuleImage(c) ? ' col-image' : ''}">${rendreItems(c, etat)}</div>`).join('\n');
  return `<div class="rangee ${type}" style="--n:${n}">${html}</div>`;
}

function rendreMenu(menu) {
  const lien = (x) => `<a href="${echap(x.href || '#')}">${x.texte}</a>`;
  return menu.map((x) => x.sous.length
    ? `<li class="a-sous"><details><summary>${x.texte}</summary><ul>${x.href && x.href !== '#' && !/#$/.test(x.href) ? `<li>${lien(x)}</li>` : ''}${x.sous.map((s) => `<li>${lien(s)}</li>`).join('')}</ul></details></li>`
    : `<li>${lien(x)}</li>`).join('');
}

function rendre(p, adresseCanonique, essai) {
  const etat = {};
  const sections = p.sections.map((s, i) => {
    const ton = i === 0 ? 'hero' : /call-to-action|cta/.test(s.id) ? 'accent' : i % 2 ? 'clair' : 'creme';
    return `<section class="sec ${ton}"${s.id ? ` id="${echap(s.id)}"` : ''}><div class="sec-in">${rendreItems(s.items, etat)}</div></section>`;
  }).join('\n');
  const ld = p.ldjson.map((j) => `<script type="application/ld+json">${j.replace(/<\/script/gi, '<\\/script')}</script>`).join('\n');
  return `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${echap(p.titre || 'Psycho-Intuition')}</title>
${p.description ? `<meta name="description" content="${echap(p.description)}">` : ''}
<link rel="canonical" href="${echap(adresseCanonique)}">
${essai ? '<meta name="robots" content="noindex, nofollow">' : ''}
<meta property="og:title" content="${echap(p.titre)}">
${p.description ? `<meta property="og:description" content="${echap(p.description)}">` : ''}
${p.ogImage ? `<meta property="og:image" content="${echap(p.ogImage)}">` : ''}
<meta name="theme-color" content="#1F6577">
<link rel="icon" href="${echap(p.logo || '/favicon.ico')}">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,500;0,600;1,500&family=Inter:wght@400;500;600&display=swap" rel="stylesheet">
${ld}
<style>
:root{--turquoise:#40AABE;--turquoise-fonce:#1F6577;--turquoise-moyen:#2E8798;--saumon:#F09B91;--or:#C9A24B;--creme:#F7F1E4;--encre:#22282a;--doux:#5d6868;--ligne:#e3e0d6}
*{box-sizing:border-box}
html{background:var(--creme);scroll-behavior:smooth}
body{margin:0;background:var(--creme);color:var(--encre);font:17px/1.65 Inter,system-ui,-apple-system,sans-serif;-webkit-text-size-adjust:100%}
a{color:var(--turquoise-fonce)}
img{max-width:100%;height:auto;display:block}
figure{margin:0}
h1,h2,h3,h4,h5,h6{font-family:'Cormorant Garamond',Georgia,serif;font-weight:600;line-height:1.15;margin:.2em 0 .45em;color:var(--turquoise-fonce)}
h1{font-size:clamp(2.2rem,5.5vw,3.4rem)}h2{font-size:clamp(1.8rem,4vw,2.5rem)}h3{font-size:1.6rem}h4{font-size:1.4rem}h5,h6{font-size:1.25rem}
p{margin:0 0 1em}
.surtitre{font:600 .78rem/1.3 Inter,sans-serif;letter-spacing:.18em;text-transform:uppercase;color:var(--turquoise-moyen);margin:0 0 .6em}
/* bandeau d’essai */
.essai{background:#fff7e0;color:#6b5414;text-align:center;font-size:.85rem;padding:8px 16px;border-bottom:1px solid #eadcae}
/* en-tête */
header.tete{position:sticky;top:0;z-index:50;background:rgba(251,248,241,.97);color:var(--turquoise-fonce);border-bottom:1px solid #ebe4d2;padding:env(safe-area-inset-top) max(16px,env(safe-area-inset-right)) 0 max(16px,env(safe-area-inset-left));box-shadow:0 2px 18px rgba(31,101,119,.08)}
.tete-in{max-width:1160px;margin:0 auto;display:flex;align-items:center;justify-content:space-between;gap:16px;min-height:64px}
.marque{display:flex;align-items:center;text-decoration:none;padding:6px 0}
.marque img{height:60px;width:auto;object-fit:contain}
nav.menu ul{list-style:none;margin:0;padding:0}
nav.menu>ul{display:flex;gap:4px;align-items:center}
nav.menu a,nav.menu summary{color:var(--turquoise-fonce);text-decoration:none;font-size:.93rem;font-weight:500;padding:10px 12px;border-radius:10px;display:block;cursor:pointer}
nav.menu summary{list-style:none}nav.menu summary::-webkit-details-marker{display:none}
nav.menu summary::after{content:' ▾';font-size:.75em;opacity:.8}
nav.menu a:hover,nav.menu summary:hover{background:rgba(64,170,190,.12)}
nav.menu .a-sous{position:relative}
nav.menu .a-sous ul{position:absolute;top:100%;left:0;min-width:260px;background:#fff;border-radius:14px;padding:8px;box-shadow:0 18px 40px rgba(0,0,0,.18)}
nav.menu .a-sous ul a{color:var(--encre);font-size:.92rem}
nav.menu .a-sous ul a:hover{background:#eef6f7}
#ouvrir-menu{display:none;background:none;border:0;color:var(--turquoise-fonce);font-size:1.6rem;padding:8px;cursor:pointer}
@media (max-width:960px){
  #ouvrir-menu{display:block}
  nav.menu{display:none;position:absolute;left:0;right:0;top:100%;background:#fbf8f1;border-bottom:1px solid #ebe4d2;box-shadow:0 18px 30px -18px rgba(0,0,0,.25);max-height:calc(100vh - 80px);overflow:auto;padding:8px 16px 20px}
  header.tete.ouvert nav.menu{display:block}
  nav.menu>ul{flex-direction:column;align-items:stretch}
  nav.menu .a-sous ul{position:static;box-shadow:none;background:#fff;border:1px solid #ebe4d2;margin:2px 0 8px}
}
/* sections */
.sec{padding:clamp(48px,8vw,96px) max(18px,env(safe-area-inset-right)) clamp(48px,8vw,96px) max(18px,env(safe-area-inset-left))}
.sec-in{max-width:1100px;margin:0 auto}
.sec.creme{background:var(--creme)}
.sec.clair{background:#fff}
.sec.hero{background:radial-gradient(ellipse 900px 600px at 85% 0%,rgba(240,155,145,.30),transparent 60%),radial-gradient(ellipse 800px 600px at 0% 100%,rgba(201,162,75,.20),transparent 65%),linear-gradient(160deg,#2E8798,#1F6577);color:#fff}
.sec.accent{background:linear-gradient(150deg,#2E8798,#1F6577);color:#fff;text-align:center}
.sec.hero h1,.sec.hero h2,.sec.hero h3,.sec.accent h1,.sec.accent h2,.sec.accent h3{color:#fff}
.sec.hero .surtitre,.sec.accent .surtitre{color:#f6d9a0}
.sec.hero a:not(.bouton),.sec.accent a:not(.bouton){color:#fff}
.sec.hero p{font-size:1.08rem;color:rgba(255,255,255,.92)}
.sec>.sec-in>h2:first-child,.sec>.sec-in>.surtitre:first-child{text-align:center}
.sec>.sec-in>h2:first-child+p{text-align:center;max-width:720px;margin-left:auto;margin-right:auto}
/* rangées */
.rangee{display:grid;gap:clamp(18px,3vw,32px);margin:18px 0}
.rangee.duo,.rangee.deux{grid-template-columns:repeat(2,minmax(0,1fr));align-items:center;gap:clamp(24px,5vw,64px)}
.rangee.cartes{grid-template-columns:repeat(auto-fit,minmax(min(100%,230px),1fr))}
.rangee.cartes>.col{background:#fff;border:1px solid var(--ligne);border-radius:20px;padding:24px 22px;box-shadow:0 14px 34px -24px rgba(31,101,119,.45)}
.sec.clair .rangee.cartes>.col{background:var(--creme);border-color:#ece5d4}
.sec.hero .rangee.cartes>.col,.sec.accent .rangee.cartes>.col{background:rgba(255,255,255,.10);border-color:rgba(255,255,255,.22);box-shadow:none}
.rangee.cartes>.col>h3:first-child,.rangee.cartes>.col>h4:first-child,.rangee.cartes>.col>h5:first-child,.rangee.cartes>.col>h6:first-child{margin-top:0}
.rangee.cartes .image img{border-radius:14px;margin-bottom:14px;aspect-ratio:1/1;object-fit:cover;width:100%}
.rangee .rangee.deux{grid-template-columns:auto 1fr;gap:12px;margin:0 0 6px}
.col>p:last-child{margin-bottom:0}
.col-image .image img{border-radius:26px;box-shadow:0 24px 50px -28px rgba(0,0,0,.45)}
.ornement{display:block;color:var(--or);font-size:1.3rem;margin-bottom:6px}
/* boutons */
.actions{margin-top:1.2em}
.bouton{display:inline-block;background:var(--saumon);color:#fff;text-decoration:none;font-weight:600;padding:14px 28px;border-radius:999px;box-shadow:0 10px 24px -12px rgba(199,123,111,.9);transition:transform .15s}
.bouton:hover{transform:translateY(-1px)}
.sec.accent .lien-fleche{display:inline-block;font:600 clamp(1.8rem,4vw,2.5rem)/1.2 'Cormorant Garamond',Georgia,serif;color:#fff;text-decoration:none}
.lien-fleche{font-weight:600;text-decoration:none;color:var(--turquoise-moyen)}
.lien-fleche:hover{text-decoration:underline}
/* témoignages : guillemets */
#testimonials .rangee.cartes>.col>p:last-child{font-style:italic;color:var(--doux)}
/* pied de page */
footer.pied{background:var(--turquoise-fonce);color:rgba(255,255,255,.85);font-size:.88rem;text-align:center;padding:32px max(18px,env(safe-area-inset-right)) calc(32px + env(safe-area-inset-bottom)) max(18px,env(safe-area-inset-left))}
footer.pied a{color:#fff}
@media (max-width:760px){
  .rangee.duo,.rangee.deux{grid-template-columns:1fr}
  .rangee.duo>.col-image{order:-1}
  .sec.hero{text-align:left}
}
</style>
</head>
<body>
${essai ? '<div class="essai">Page d’essai : contenu lu en direct dans WordPress, nouvelle présentation. Le site en ligne n’est pas modifié.</div>' : ''}
<header class="tete" id="tete">
  <div class="tete-in">
    <a class="marque" href="${SITE}/" aria-label="Psycho-Intuition, accueil">${p.logo ? `<img src="${echap(p.logo)}" alt="Psycho-Intuition" width="69" height="60">` : '<span style="font:600 1.45rem \'Cormorant Garamond\',serif;color:var(--turquoise-fonce)">Psycho-Intuition</span>'}</a>
    <button id="ouvrir-menu" type="button" aria-label="Menu" aria-expanded="false">☰</button>
    <nav class="menu" aria-label="Menu principal"><ul>${rendreMenu(p.menu)}</ul></nav>
  </div>
</header>
<main>
${sections}
</main>
<footer class="pied"><p>${p.pied}</p></footer>
<script>
(function(){
  var t=document.getElementById('tete'),b=document.getElementById('ouvrir-menu');
  b.addEventListener('click',function(){var o=t.classList.toggle('ouvert');b.setAttribute('aria-expanded',o);b.textContent=o?'✕':'☰';});
  // un seul sous-menu ouvert à la fois ; un clic ailleurs les referme
  var ds=document.querySelectorAll('nav.menu details');
  ds.forEach(function(d){d.addEventListener('toggle',function(){if(d.open)ds.forEach(function(x){if(x!==d)x.open=false;});});});
  document.addEventListener('click',function(e){if(!e.target.closest('nav.menu'))ds.forEach(function(x){x.open=false;});});
})();
</script>
</body>
</html>`;
}

// Point d’entrée : cheminWP = adresse de la page sur WordPress (ex. '/').
async function vitrine(cheminWP, { essai = false } = {}) {
  const source = SITE + cheminWP;
  let reponse;
  try {
    reponse = await fetch(source, { headers: { 'User-Agent': UA, Accept: 'text/html' }, redirect: 'follow' });
  } catch (e) { return null; }
  if (!reponse.ok) return null;
  const page = lirePage(await reponse.text());
  if (!page.sections.length) return null;
  return rendre(page, source, essai);
}

module.exports = { vitrine, lirePage, rendre, enLigne, rendreItems };
