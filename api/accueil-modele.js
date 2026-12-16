// Page d’accueil « nouvelle version » de psycho-intuition.fr, modifiable depuis WordPress.
//
// Le contenu vient d’une page WordPress ordinaire (éditeur de blocs, slug ci-dessous), organisée
// en « Groupes » qui portent chacun une classe : pi-heros, pi-methode, pi-offres, pi-plateforme,
// pi-gratuit, pi-avis, pi-chiffres, pi-apropos, pi-final. Dans chaque groupe, Sylviane modifie
// librement les titres, paragraphes, images, boutons et listes ; la mise en page vient d’ici.
// Si la page WordPress n’existe pas (ou ne répond pas), on affiche le contenu par défaut ci-dessous.
// Le menu et le logo sont lus sur la page d’accueil WordPress actuelle (menu modifiable dans WP).
const h = require('./_html.js');
const { enLigne, lirePage } = require('./vitrine.js');

const S = 'https://psycho-intuition.fr';
const SLUG = 'accueil-nouvelle-version';
const UA = 'Mozilla/5.0 (compatible; ImageFetcher/1.0)';
const U = S + '/wp-content/uploads/';
const e = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const propre = (s) => s.replace(/\s+/g, ' ').trim();

// ---------------------------------------------------------------------------------------------
// Contenu par défaut (sert aussi à fabriquer les blocs à coller dans WordPress).
// Les textes sont en HTML simple : <em>, <strong>, <a>.
const LOGO = U + '2026/01/IMG_0121-e1767381209197.png';
const DEFAUT = {
  heros: {
    kicker: 'Psycho-Intuition®',
    titre: 'Développer son intuition <em>avec la psychologie</em>',
    textes: ['Une méthode originale qui associe la psychologie, la connaissance des biais cognitifs, des exercices intuitifs et la créativité : pour apprendre à distinguer ce qui, en vous, relève de l’intuition, et ce qui relève de la peur, de l’habitude ou du désir.'],
    boutons: [['Découvrir les formations', S + '/formations/'], ['Essayer gratuitement', '#gratuit']],
    liste: ['Formations en ligne dans toute la francophonie', 'Accompagnement à distance ou à Paris'],
    image: { src: U + '2026/01/sysy75_cre_un_visuel_dessin_style_aquarelle__color_tons_chaud_5a8bbd8e-230f-43a3-bab7-0fe91e1e906f_2-1-768x768.png', alt: 'Aquarelle d’un visage de femme aux yeux clos, la tête traversée de fleurs et de couleurs' },
  },
  methode: {
    kicker: 'La méthode',
    titre: 'Écouter son intuition, avec discernement',
    textes: ['La psychologie décrit l’intuition comme une connaissance rapide, souvent sans mots, nourrie par l’expérience. Elle peut se révéler précieuse… et se tromper, quand un biais ou une émotion brouille le signal. Psycho-Intuition vous propose d’apprendre les deux gestes : accueillir ce qui se présente, puis l’examiner avec lucidité.'],
    cartes: [
      { image: { src: U + '2026/01/sysy75_cre_un_visuel_dessin_style_BD_color_agrable_doux_et_jo_4b662b9b-ba6a-4606-8be5-cb077a801812_2-768x768.png', alt: '' }, titre: 'Comprendre', textes: ['Repérer vos automatismes cognitifs et émotionnels, grâce à plus de 500 fiches sur les biais et les techniques psychopratiques.'] },
      { image: { src: U + '2026/01/pexels-1072824-768x512.jpeg', alt: '' }, titre: 'Apaiser', textes: ['Apprivoiser le bruit mental : régulation émotionnelle, visualisations guidées, outils concrets pour retrouver de l’espace intérieur.'] },
      { image: { src: U + '2026/06/63B94384-D1EC-4052-A7F1-765C6FBE04F2-768x768.webp', alt: 'Dessin d’une main tenant un bateau de papier avec un enfant dessus' }, titre: 'Percevoir', textes: ['Entraîner votre écoute intuitive par des exercices structurés et créatifs, puis analyser votre pratique pour progresser.'] },
    ],
    fin: ['<em>En apprenant à mieux se connaître et à apprivoiser son bruit mental, on parvient davantage à reconnaître et à écouter son intuition.</em>'],
  },
  offres: {
    kicker: 'Nos supports',
    titre: 'Quatre façons d’avancer',
    textes: ['Se former, jouer, être accompagné·e ou se faire aider au quotidien : choisissez la porte d’entrée qui vous ressemble.'],
    cartes: [
      { image: { src: U + '2026/01/u7127827685_cre_un_visuel_dessin_style_BD__color_tons_chauds__2271d114-9601-44ef-9d22-24821081245e_2-768x768.png', alt: '' }, titre: 'Formations Psycho-Intuition', textes: ['Quatre modules progressifs en ligne, à suivre à votre rythme : notions de psychologie, exercices intuitifs et audios de visualisation guidée.'], lien: ['Se former', S + '/formations/'] },
      { image: { src: U + '2026/06/9ED5C033-19A3-42BC-A007-DC381DA3CB72-768x768.webp', alt: '' }, titre: 'Intuition Master', textes: ['Une enquête intuitive, ludique et accessible : vous entraînez vos perceptions, puis vous analysez votre pratique, défi après défi.'], lien: ['Jouer', S + '/intuition-master/'] },
      { image: { src: U + '2026/01/sysy75_cre_un_visuel_dessin_style_BD_agrable_doux_et_joyeux_d_2be18fce-f4bf-4054-8d39-1089f15ca28f_0-768x768.png', alt: '' }, titre: 'Accompagnement psycho-intuitif', textes: ['Un suivi à la carte, à distance ou en présentiel à Paris, quels que soient votre niveau et votre rythme.'], lien: ['Être accompagné·e', S + '/developper-son-intuition-paris/'] },
      { image: { src: U + '2026/07/7977456B-8C23-4774-B01A-6439AD0E42B7-768x768.jpeg', alt: '' }, titre: 'Psycho-Assistant', textes: ['Vous décrivez une situation ; l’assistant vous aide à repérer les biais à l’œuvre et propose des techniques pour apaiser le mental.'], lien: ['Découvrir l’assistant', S + '/psycho-assistant/'] },
    ],
  },
  plateforme: {
    kicker: 'La plateforme en ligne',
    titre: 'Apprendre à votre rythme, pas à pas',
    textes: ['Chaque module associe des exercices d’entraînement intuitif à des outils issus de la psychologie, pour affiner vos perceptions et développer votre discernement.'],
    liste: ['<strong>Développement personnel</strong> — Techniques et outils de psychologie', '<strong>Développement intuitif</strong> — Une méthodologie structurée', '<strong>Autonomie</strong> — Des cours progressifs en ligne', '<strong>Hypnothérapie</strong> — Des audios de visualisation guidée'],
    boutons: [['Découvrir la méthode', S + '/psycho-intuition/']],
    image: { src: U + '2026/01/sysy75_cette_femme_est_assise_sur_une_chaise_derrire_son_bure_6f3b4ad0-bd43-4f6a-88e8-da77ee4b0175_3-1-768x768.png', alt: 'Illustration d’une femme qui suit un cours en ligne à son bureau' },
  },
  gratuit: {
    kicker: 'Ressources gratuites',
    titre: 'Commencer dès aujourd’hui',
    textes: ['Des oracles, des fiches et des jeux en accès libre, pour goûter à la méthode avant de vous engager.'],
    cartes: [
      { titre: 'L’oracle du jour', textes: ['Chaque jour, un biais cognitif et une technique psychopratique à méditer, aussi par e-mail.'], lien: ['', 'https://oracle.psycho-intuition.fr/'] },
      { titre: 'Le Scarabée', textes: ['Un clin d’œil qui arrive au hasard dans votre boîte mail. À vous d’y reconnaître, ou non, une synchronicité.'], lien: ['', S + '/scarabee'] },
      { titre: 'L’Oracle des Bateaux', textes: ['Un oracle illustré en accès libre, pour accueillir ce qui se présente.'], lien: ['', S + '/oracle-des-bateaux/'] },
      { titre: 'Biais cognitifs', textes: ['Les fiches pour repérer les raccourcis de la pensée qui brouillent le signal intuitif.'], lien: ['', S + '/biais/'] },
      { titre: 'Techniques psycho', textes: ['Des outils concrets pour apaiser, clarifier et retrouver de l’espace intérieur.'], lien: ['', S + '/techniques/'] },
      { titre: 'Mini-jeux Intuition Master', textes: ['Quelques défis pour mettre vos perceptions à l’épreuve, sans inscription.'], lien: ['', 'https://intuitionmaster.psycho-intuition.fr/Demo'] },
    ],
  },
  avis: {
    kicker: 'Témoignages',
    titre: 'Ce qu’en disent nos apprenant·es',
    textes: [],
    citations: [
      { texte: 'Je tiens à remercier Sylviane pour cet outil précieux ! J’ai découvert qu’on pouvait entraîner son intuition, c’est un potentiel énorme et insoupçonné. Et ça change une vie ! On n’imagine pas à quel point le mental est à la fois un frein et un levier… Le contenu de la formation est pointu mais accessible et maintenant je réfléchis différemment (mieux) !', nom: 'Margot D.', role: 'Créatrice' },
      { texte: 'Je doutais de mes capacités et manquais de confiance en moi, mais en suivant les conseils et les exercices proposés par Sylviane, je « m’ouvre » davantage tout en apprivoisant ce fameux « 6e sens ». Je me sens plus aligné et apaisé au quotidien. Les audios sont une vraie plus-value. Un grand merci encore !', nom: 'Noah M.', role: 'Intermittent du spectacle' },
      { texte: 'Au top ! J’ai découvert cette méthode en cherchant des ressources pour enrichir mon approche. La psycho croisée au sensitif est intéressante et donne un bon équilibre. Les outils sont pensés pour s’entraîner et l’aspect ludique est créatif. Par contre c’est fou tout ce qu’on a comme biais !!!', nom: 'Soraya B.', role: 'Élève en art-thérapie' },
    ],
  },
  chiffres: {
    cartes: [
      { titre: '20 ans', textes: ['d’expérience en psychologie, intuition et art-thérapie'] },
      { titre: '4', textes: ['modules de formation'] },
      { titre: '3', textes: ['supports de pratique'] },
      { titre: '500+', textes: ['fiches de biais et de techniques'] },
    ],
  },
  apropos: {
    kicker: 'À propos',
    titre: 'Une approche née de la psychologie et de l’art',
    textes: ['Psycho-Intuition est née du travail de Sylviane Bauer-Motti, qui relie depuis plus de vingt ans la psychologie, l’intuition et l’art-thérapie.', 'Formations, jeux, oracles, ateliers et consultations partagent la même intention : vous aider à mieux vous connaître, pour écouter votre intuition avec confiance… et avec discernement.'],
    signature: 'Sylviane Bauer-Motti',
    boutons: [['Faire connaissance', S + '/sylviane-bauer-motti/'], ['Les conférences', S + '/conferences/']],
    image: { src: U + '2026/01/sysy75_cre_un_visuel_dessin_style_BD__color_tons_chauds_agrab_b8fd26bf-9e45-47e8-8b29-b4603987db0f_2-768x768.png', alt: 'Illustration d’une femme qui peint à l’aquarelle' },
  },
  final: {
    titre: 'Rejoignez-nous',
    textes: ['Commencez dès maintenant votre parcours de développement personnel et intuitif. La plateforme vous attend.'],
    boutons: [['Voir la boutique', S + '/catalogue-boutique/'], ['Poser une question', S + '/contact/']],
    image: { src: U + '2026/01/pexels-photo-8654130.jpeg', alt: '' },
  },
};
const ORDRE = ['heros', 'methode', 'offres', 'plateforme', 'gratuit', 'avis', 'chiffres', 'apropos', 'final'];

// ---------------------------------------------------------------------------------------------
// Lecture de la page WordPress (contenu des blocs, tel que WordPress le publie).
const cls = (n) => (n && n.attrs && n.attrs.class) || '';
const estGroupe = (n) => n.tag === 'div' && /\bwp-block-(group|column)\b/.test(cls(n)) && !/__inner-container/.test(cls(n));

function enfants(n) {
  const r = [];
  for (const c of n.children || []) {
    if (!c.tag) continue;
    if (/wp-block-group__inner-container|wp-block-columns\b/.test(cls(c))) { r.push(...enfants(c)); continue; }
    r.push(c);
  }
  return r;
}
function lireImage(n) {
  const img = n.tag === 'img' ? n : h.trouver(n, (x) => x.tag === 'img');
  return img && img.attrs.src ? { src: img.attrs.src, srcset: img.attrs.srcset || '', alt: img.attrs.alt || '' } : null;
}
const liens = (n) => h.tous(n, (x) => x.tag === 'a' && x.attrs.href).map((a) => [propre(h.texte(a)), a.attrs.href]);

// Lit un groupe : surtitre (paragraphe avant le titre), titre, textes, boutons, liste, image,
// citations, et sous-groupes (cartes).
function lireGroupe(g) {
  const r = { textes: [], boutons: [], liste: [], cartes: [], citations: [], fin: [] };
  let vuTitre = false, vuCartes = false;
  for (const c of enfants(g)) {
    const k = cls(c);
    if (/^h[1-6]$/.test(c.tag)) {
      const html = propre(enLigne(c));
      if (!vuTitre) { r.titre = html; r.niveau = Number(c.tag[1]); vuTitre = true; } else r.textes.push(html);
    } else if (c.tag === 'p') {
      const html = propre(enLigne(c));
      if (!html) continue;
      if (!vuTitre && !r.kicker) r.kicker = html.replace(/<[^>]+>/g, '');
      else if (/pi-signature/.test(k)) r.signature = html.replace(/<[^>]+>/g, '');
      else (vuCartes ? r.fin : r.textes).push(html);
    } else if (c.tag === 'figure' && /wp-block-image/.test(k)) { if (!r.image) r.image = lireImage(c); }
    else if (c.tag === 'img') { if (!r.image) r.image = lireImage(c); }
    else if (c.tag === 'div' && /wp-block-buttons/.test(k)) r.boutons.push(...liens(c));
    else if (c.tag === 'ul' || c.tag === 'ol') r.liste.push(...c.children.filter((li) => li.tag === 'li').map((li) => propre(enLigne(li))));
    else if (c.tag === 'blockquote' || (c.tag === 'figure' && /wp-block-(pullquote|quote)/.test(k))) {
      const cite = h.trouver(c, (x) => x.tag === 'cite');
      const ps = h.tous(c, (x) => x.tag === 'p').map((p) => propre(enLigne(p))).filter(Boolean);
      const auteur = cite ? propre(h.texte(cite)) : '';
      const i = auteur.indexOf(',');
      r.citations.push({ texte: ps.join('<br>'), nom: i < 0 ? auteur : auteur.slice(0, i).trim(), role: i < 0 ? '' : auteur.slice(i + 1).trim() });
    } else if (estGroupe(c)) {
      const sous = lireGroupe(c);
      sous.lien = liens(c).slice(-1)[0] || null;
      r.cartes.push(sous); vuCartes = true;
    }
  }
  return r;
}

function lireAccueilWP(html) {
  const doc = h.analyser(html);
  const out = {};
  for (const g of h.tous(doc, (n) => n.tag === 'div' && /\bpi-[a-z]+\b/.test(cls(n)))) {
    const nom = cls(g).match(/\bpi-([a-z]+)\b/)[1];
    if (ORDRE.includes(nom) && !out[nom]) out[nom] = lireGroupe(g);
  }
  return out;
}

// ---------------------------------------------------------------------------------------------
// Présentation
const img = (i, opts = {}) => i ? `<img src="${e(i.src)}"${i.srcset ? ` srcset="${e(i.srcset)}" sizes="${opts.sizes || '(max-width: 760px) 90vw, 560px'}"` : ''} alt="${e(i.alt)}"${opts.prio ? ' fetchpriority="high"' : ' loading="lazy"'} decoding="async">` : '';
const bouton = ([t, href], style) => `<a class="btn ${style}" href="${e(href)}">${e(t)}</a>`;
const boutons = (bs, styles) => bs.length ? `<div class="btns">${bs.map((b, i) => bouton(b, styles[Math.min(i, styles.length - 1)])).join('')}</div>` : '';
const entete = (s, centre = true) => `<div class="${centre ? 'centre ' : ''}revele">${s.kicker ? `<p class="kicker">${e(s.kicker)}</p>` : ''}${s.titre ? `<h2>${s.titre}</h2>` : ''}${(s.textes || []).map((t) => `<p class="lead">${t}</p>`).join('')}</div>`;
const ICONES = ['☾', '✦', '⛵', '◎', '❋', '◇', '✧', '☼'];

const RENDUS = {
  heros: (s) => `<section class="heros"><div class="wrap grille">
    <div class="revele">${s.kicker ? `<p class="kicker">${e(s.kicker)}</p>` : ''}<h1>${s.titre || ''}</h1>${s.textes.map((t) => `<p class="lead">${t}</p>`).join('')}
    ${boutons(s.boutons, ['btn-plein', 'btn-ligne'])}
    ${s.liste.length ? `<p class="note">${s.liste.map((l) => `<span>${l}</span>`).join('')}</p>` : ''}</div>
    ${s.image ? `<div class="visuel revele"><div class="arche-cadre"><div class="arche">${img(s.image, { prio: true })}</div></div></div>` : ''}
  </div></section>`,
  methode: (s) => `<section class="sec"><div class="wrap">${entete(s)}
    <div class="piliers">${s.cartes.map((c, i) => `<article class="pilier revele">${img(c.image)}<div class="corps"><span class="num">${String(i + 1).padStart(2, '0')}</span>${c.titre ? `<h3>${c.titre}</h3>` : ''}${c.textes.map((t) => `<p>${t}</p>`).join('')}</div></article>`).join('')}</div>
    ${s.fin.map((t) => `<p class="science revele">${t.replace(/<\/?em>/g, '')}</p>`).join('')}
  </div></section>`,
  offres: (s) => `<section class="sec creme"><div class="wrap">${entete(s)}
    <div class="offres">${s.cartes.map((c) => { const l = c.lien || ['', '#']; const href = l[1]; const txt = c.textes.filter((t) => !/<a\b/.test(t)); return `<a class="offre revele" href="${e(href)}"><div class="arche">${img(c.image)}</div>${c.titre ? `<h3>${c.titre.replace(/<\/?a[^>]*>/g, '')}</h3>` : ''}${txt.map((t) => `<p>${t.replace(/<\/?a[^>]*>/g, '')}</p>`).join('')}${l[0] ? `<span class="fleche">${e(l[0])} <span aria-hidden="true">→</span></span>` : ''}</a>`; }).join('')}</div>
  </div></section>`,
  plateforme: (s) => `<section class="sec"><div class="wrap duo">
    ${s.image ? `<div class="photo-douce revele">${img(s.image)}</div>` : ''}
    <div class="revele">${s.kicker ? `<p class="kicker">${e(s.kicker)}</p>` : ''}${s.titre ? `<h2>${s.titre}</h2>` : ''}${s.textes.map((t) => `<p class="lead">${t}</p>`).join('')}
    ${s.liste.length ? `<ul class="coches">${s.liste.map((l) => { const m = l.match(/^<strong>([^]*?)<\/strong>\s*[—–:-]?\s*([^]*)$/); return m ? `<li><strong>${m[1]}</strong><span>${m[2]}</span></li>` : `<li><span>${l}</span></li>`; }).join('')}</ul>` : ''}
    ${boutons(s.boutons, ['btn-plein', 'btn-ligne'])}</div>
  </div></section>`,
  gratuit: (s) => `<section class="sec nuit" id="gratuit"><div class="wrap">${entete(s)}
    <div class="tuiles">${s.cartes.map((c, i) => { const l = c.lien || ['', '#']; return `<a class="tuile revele" href="${e(l[1])}"><span class="ic" aria-hidden="true">${ICONES[i % ICONES.length]}</span>${c.titre ? `<h3>${c.titre.replace(/<\/?a[^>]*>/g, '')}</h3>` : ''}${c.textes.map((t) => `<p>${t.replace(/<\/?a[^>]*>/g, '')}</p>`).join('')}</a>`; }).join('')}</div>
  </div></section>`,
  // sans aucun témoignage dans le groupe WordPress, la section disparaît (les chiffres restent)
  avis: (s, tout) => !s.citations.length ? '' : `<section class="sec"><div class="wrap">${entete(s)}
    <div class="avis">${s.citations.map((c) => `<figure class="citation revele"><blockquote>${c.texte}</blockquote><figcaption><strong>${e(c.nom)}</strong>${e(c.role)}</figcaption></figure>`).join('')}</div>
    ${tout.chiffres && tout.chiffres.cartes.length ? `<div class="chiffres revele" style="margin-top:64px">${tout.chiffres.cartes.map((c) => `<div class="chiffre"><b>${(c.titre || '').replace(/<[^>]+>/g, '')}</b><span>${c.textes.join(' ')}</span></div>`).join('')}</div>` : ''}
  </div></section>`,
  // affichés sous les témoignages ; seuls s’il n’y a pas (encore) de témoignages
  chiffres: (s, tout) => (tout.avis && tout.avis.citations.length) || !s.cartes.length ? '' : `<section class="sec"><div class="wrap"><div class="chiffres revele">${s.cartes.map((c) => `<div class="chiffre"><b>${(c.titre || '').replace(/<[^>]+>/g, '')}</b><span>${c.textes.join(' ')}</span></div>`).join('')}</div></div></section>`,
  apropos: (s) => `<section class="sec creme apropos"><div class="wrap duo">
    <div class="revele">${s.kicker ? `<p class="kicker">${e(s.kicker)}</p>` : ''}${s.titre ? `<h2>${s.titre}</h2>` : ''}${s.textes.map((t, i) => `<p${i ? '' : ' class="lead"'}>${t}</p>`).join('')}
    ${s.signature ? `<p class="signature">${e(s.signature)}</p>` : ''}${boutons(s.boutons, ['btn-ligne'])}</div>
    ${s.image ? `<div class="photo-douce revele">${img(s.image)}</div>` : ''}
  </div></section>`,
  final: (s) => `<section class="final"${s.image ? ` style="--fond-final:url('${e(s.image.src)}')"` : ''}><div class="wrap revele">
    ${s.titre ? `<h2>${s.titre}</h2>` : ''}${s.textes.map((t) => `<p>${t}</p>`).join('')}
    ${s.boutons.length ? `<div class="btns" style="justify-content:center">${s.boutons.map((b, i) => bouton(b, i ? 'btn-clair' : 'btn-saumon')).join('')}</div>` : ''}
  </div></section>`,
};

// complète une section lue dans WordPress avec des listes vides (jamais avec le contenu par défaut)
const normal = (s) => ({ textes: [], boutons: [], liste: [], cartes: [], citations: [], fin: [], ...s });

function menuHtml(menu) {
  const lien = (x) => `<a href="${e(x.href || '#')}">${x.texte}</a>`;
  return menu.map((x) => x.sous.length
    ? `<li class="a-sous"><details><summary>${x.texte}</summary><ul>${x.sous.map((s) => `<li>${lien(s)}</li>`).join('')}</ul></details></li>`
    : `<li>${lien(x)}</li>`).join('');
}

function page(contenu, opts = {}) {
  const c = {};
  for (const k of ORDRE) if (contenu[k]) c[k] = normal(contenu[k]);
  const sections = ORDRE.filter((k) => c[k]).map((k) => RENDUS[k](c[k], c)).join('\n');
  const source = opts.source || 'défaut';
  return coquille({ ...opts, corps: sections, bandeau: `Deuxième essai : ${source === 'wordpress' ? 'contenu lu en direct dans la page WordPress « Accueil (nouvelle version) »' : 'contenu par défaut (la page WordPress « Accueil (nouvelle version) » n’est pas encore créée)'}. Le site en ligne n’est pas modifié.` });
}

// Habillage commun des pages (en-tête, menu, pied de page, référencement, styles).
function coquille({ corps = '', menu = [], logo = LOGO, pied = '', titre, description, canonique = S + '/', ogImage = '', ldjson = [], stats = '', essai = true, bandeau = '', css = '' } = {}) {
  return `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${e(titre || 'Développer son intuition – Formation en ligne | Psycho-Intuition')}</title>
<meta name="description" content="${e(description || 'Apprenez à développer votre intuition grâce à la psychologie, aux biais cognitifs, aux exercices intuitifs et à la créativité : formations en ligne, outils interactifs et accompagnement.')}">
${essai ? '<meta name="robots" content="noindex, nofollow">' : ''}
<link rel="canonical" href="${e(canonique)}">
<meta name="theme-color" content="#2E8798">
<meta property="og:locale" content="fr_FR"><meta property="og:type" content="website"><meta property="og:url" content="${e(canonique)}">
<meta property="og:site_name" content="Psycho-Intuition">
<meta property="og:title" content="${e(titre || 'Psycho-Intuition')}">
<meta property="og:description" content="${e(description || '')}">
${ogImage ? `<meta property="og:image" content="${e(ogImage)}"><meta name="twitter:image" content="${e(ogImage)}">` : ''}
<meta name="twitter:card" content="summary_large_image">
${ldjson.map((j) => `<script type="application/ld+json">${j.replace(/<\/script/gi, '<\\/script')}</script>`).join('\n')}
<link rel="icon" href="${e(logo)}">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,500;0,600;1,500;1,600&family=Inter:wght@400;500;600&display=swap" rel="stylesheet">
<style>
:root{--t:#1F6577;--t2:#2E8798;--t3:#40AABE;--s:#F09B91;--s2:#C77B6F;--or:#C9A24B;--creme:#F7F1E4;--papier:#FBF8F1;--nuit:#0f2f3a;--encre:#22282a;--doux:#5b6566;--ligne:#e8e0cc}
*{box-sizing:border-box}
html{background:#1F6577;scroll-behavior:smooth}
body{margin:0;background:var(--papier);color:var(--encre);font:17px/1.65 Inter,system-ui,-apple-system,sans-serif;-webkit-text-size-adjust:100%;overflow-x:hidden}
img{max-width:100%;height:auto;display:block}
a{color:var(--t)}
h1,h2,h3{font-family:'Cormorant Garamond',Georgia,serif;font-weight:600;line-height:1.08;color:var(--t);margin:0 0 .4em}
h1{font-size:clamp(2.6rem,6.4vw,4.6rem);letter-spacing:-.01em}
h2{font-size:clamp(2rem,4.4vw,3.1rem)}
h3{font-size:1.55rem;line-height:1.15}
p{margin:0 0 1em}
em.or{font-style:italic;color:var(--s2)}
.wrap{max-width:1180px;margin:0 auto;padding:0 max(20px,env(safe-area-inset-right)) 0 max(20px,env(safe-area-inset-left))}
.kicker{font:600 .74rem/1.3 Inter,sans-serif;letter-spacing:.22em;text-transform:uppercase;color:var(--t2);margin:0 0 1.1em;display:flex;align-items:center;gap:12px}
.kicker::before{content:'';width:28px;height:1px;background:var(--or)}
.centre{text-align:center}.centre .kicker{justify-content:center}
.centre .kicker::after{content:'';width:28px;height:1px;background:var(--or)}
.lead{font-size:1.12rem;color:var(--doux);max-width:620px}
.centre .lead{margin-left:auto;margin-right:auto}
.essai{position:fixed;bottom:0;left:0;right:0;z-index:60;background:#fff7e0;color:#6b5414;text-align:center;font-size:.85rem;padding:8px 16px;border-bottom:1px solid #eadcae}
/* boutons */
.btns{display:flex;flex-wrap:wrap;gap:12px;margin-top:28px}
.centre .btns{justify-content:center}
.btn{display:inline-flex;align-items:center;gap:8px;text-decoration:none;font-weight:600;font-size:.98rem;padding:15px 28px;border-radius:999px;transition:transform .15s,box-shadow .15s}
.btn:hover{transform:translateY(-1px)}
.btn-plein{background:var(--t);color:#fff;box-shadow:0 12px 26px -14px rgba(31,101,119,.9)}
.btn-saumon{background:var(--s);color:#fff;box-shadow:0 12px 26px -14px rgba(199,123,111,.95)}
.btn-ligne{border:1.5px solid var(--t);color:var(--t)}
.btn-clair{border:1.5px solid rgba(255,255,255,.7);color:#fff}
.fleche{font-weight:600;text-decoration:none;color:var(--t2);display:inline-flex;gap:6px;align-items:center}
.fleche:hover{text-decoration:underline}
/* en-tête */
/* en-tête : transparent sur le turquoise du haut de page, turquoise uni dès qu’on fait défiler */
header.tete{position:fixed;top:0;left:0;right:0;z-index:50;background:transparent;padding-top:env(safe-area-inset-top);transition:background .3s,box-shadow .3s}
header.tete.defile,header.tete.ouvert{background:rgba(31,101,119,.94);-webkit-backdrop-filter:saturate(1.3) blur(10px);backdrop-filter:saturate(1.3) blur(10px);box-shadow:0 6px 24px -12px rgba(0,0,0,.35)}
.tete-in{display:flex;align-items:center;justify-content:space-between;gap:16px;min-height:72px}
/* logo : léger halo doré derrière (le bleu et le vert du nom se lisent sur le turquoise) */
.marque{display:flex;align-items:center;border-radius:50%;padding:4px 8px;background:radial-gradient(ellipse at 50% 55%,rgba(255,244,214,.92) 0,rgba(255,236,190,.6) 45%,rgba(255,236,190,0) 72%)}
.marque img{height:58px;width:auto}
nav.menu ul{list-style:none;margin:0;padding:0}
nav.menu>ul{display:flex;gap:2px;align-items:center}
nav.menu a,nav.menu summary{color:#fff;text-decoration:none;font-size:.92rem;font-weight:500;padding:10px 12px;border-radius:10px;display:block;cursor:pointer}
nav.menu summary{list-style:none}nav.menu summary::-webkit-details-marker{display:none}
nav.menu summary::after{content:' ▾';font-size:.72em;opacity:.7}
nav.menu a:hover,nav.menu summary:hover{background:rgba(255,255,255,.14)}
nav.menu .a-sous{position:relative}
nav.menu .a-sous ul{position:absolute;top:100%;left:0;min-width:270px;background:#fff;border:1px solid var(--ligne);border-radius:16px;padding:8px;box-shadow:0 22px 44px -20px rgba(0,0,0,.25)}
nav.menu .a-sous ul a{color:var(--encre)}
.tete .btn{padding:10px 18px;font-size:.88rem}
#ouvrir-menu{display:none;background:none;border:0;color:#fff;font-size:1.7rem;padding:8px;cursor:pointer}
@media (max-width:1080px){
  .tete .btn{display:none}
  #ouvrir-menu{display:block}
  nav.menu{display:none;position:absolute;left:0;right:0;top:100%;background:rgba(31,101,119,.97);max-height:calc(100vh - 90px);overflow:auto;padding:8px 20px 22px;box-shadow:0 20px 30px -20px rgba(0,0,0,.35)}
  header.tete.ouvert nav.menu{display:block}
  nav.menu>ul{flex-direction:column;align-items:stretch}
  nav.menu .a-sous ul{position:static;box-shadow:none;margin:2px 0 8px;background:rgba(255,255,255,.08);border:0}
  nav.menu .a-sous ul a{color:#fff}
}
/* héros */
.heros{position:relative;padding:calc(84px + env(safe-area-inset-top) + clamp(24px,5vw,72px)) 0 clamp(56px,8vw,110px);color:#fff;background:
 radial-gradient(circle at 88% 6%,rgba(255,220,150,.62) 0,rgba(246,214,171,.30) 16%,rgba(246,214,171,0) 42%),
 radial-gradient(ellipse 760px 520px at 0% 100%,rgba(240,155,145,.24),transparent 62%),
 linear-gradient(160deg,#2E8798 0%,#1F6577 70%,#1a5868 100%)}
.heros h1{color:#fff}.heros .kicker{color:#F6D6AB}.heros .kicker::before{background:#F6D6AB}
.heros .lead{color:rgba(255,255,255,.92)}
.heros .note{color:rgba(255,255,255,.85)!important}.heros .note span::before{color:#F6D6AB!important}
.heros .btn-plein{background:linear-gradient(135deg,#F9D89A,#F2B872);color:#1F4F5C;box-shadow:0 14px 30px -14px rgba(242,184,114,.9)}
.heros .btn-ligne{border-color:rgba(255,255,255,.75);color:#fff}
.heros .arche{background:#f6efe2;box-shadow:0 40px 70px -36px rgba(0,0,0,.55)}
.heros .grille{display:grid;grid-template-columns:1.05fr .95fr;gap:clamp(32px,6vw,80px);align-items:center}
.heros h1 em{font-style:italic;color:#F6D6AB}
.arche{position:relative;border-radius:999px 999px 28px 28px;overflow:hidden;box-shadow:0 40px 70px -40px rgba(31,101,119,.55);background:#f1ebe0}
.arche img{width:100%;aspect-ratio:4/5;object-fit:cover}
.arche-cadre{position:relative}
.arche-cadre::before{content:'';position:absolute;inset:-14px -14px 22px 22px;border:1px solid var(--or);border-radius:999px 999px 30px 30px;opacity:.7}
.heros .note{margin-top:22px;font-size:.88rem;color:var(--doux);display:flex;flex-wrap:wrap;gap:6px 18px}
.heros .note span::before{content:'✦ ';color:var(--or)}
/* sections */
.sec{padding:clamp(64px,9vw,120px) 0}
.sec.creme{background:var(--creme)}
/* piliers */
.piliers{display:grid;grid-template-columns:repeat(3,1fr);gap:clamp(20px,3vw,36px);margin-top:48px}
.pilier{background:var(--creme);border-radius:24px;box-shadow:0 14px 34px -24px rgba(31,101,119,.45);overflow:hidden;border:1px solid var(--ligne);display:flex;flex-direction:column}
.pilier img{aspect-ratio:4/3;object-fit:cover;width:100%}
.pilier .corps{padding:24px 26px 28px}
.pilier .num{font:italic 600 2.4rem/1 'Cormorant Garamond',serif;color:var(--or);display:block;margin-bottom:6px}
.pilier p{color:var(--doux);margin:0;font-size:.98rem}
.science{max-width:760px;margin:44px auto 0;text-align:center;font:italic 500 1.35rem/1.5 'Cormorant Garamond',serif;color:var(--t)}
/* offres */
.offres{display:grid;grid-template-columns:repeat(4,1fr);gap:clamp(18px,2.4vw,28px);margin-top:48px}
.offre{display:flex;flex-direction:column;text-decoration:none;color:inherit}
.offre .arche{margin-bottom:20px;transition:transform .25s}
.offre .arche img{aspect-ratio:3/4}
.offre:hover .arche{transform:translateY(-4px)}
.offre h3{margin-bottom:.35em}
.offre p{color:var(--doux);font-size:.96rem;flex:1}
.offre .fleche{margin-top:6px}
/* plateforme */
.duo{display:grid;grid-template-columns:.9fr 1.1fr;gap:clamp(32px,6vw,80px);align-items:center}
.photo-douce{border-radius:28px;overflow:hidden;box-shadow:0 40px 70px -42px rgba(0,0,0,.5)}
.photo-douce img{width:100%;aspect-ratio:1/1;object-fit:cover}
.coches{list-style:none;padding:0;margin:26px 0 0;display:grid;grid-template-columns:1fr 1fr;gap:18px 26px}
.coches li{padding-left:34px;position:relative}
.coches li::before{content:'';position:absolute;left:0;top:5px;width:20px;height:20px;border-radius:50%;background:rgba(64,170,190,.16);box-shadow:inset 0 0 0 1.5px var(--t3)}
.coches li::after{content:'';position:absolute;left:6px;top:10px;width:8px;height:5px;border-left:2px solid var(--t);border-bottom:2px solid var(--t);transform:rotate(-45deg)}
.coches strong{display:block;font-weight:600;color:var(--t)}
.coches span{font-size:.94rem;color:var(--doux)}
/* gratuit : bande de nuit */
.nuit{background:radial-gradient(circle at 92% 0%,rgba(255,220,150,.40) 0,rgba(246,214,171,.16) 20%,transparent 46%),radial-gradient(ellipse 700px 500px at 6% 100%,rgba(240,155,145,.18),transparent 60%),linear-gradient(160deg,#21707f,#1a5868);color:#eef6f6;position:relative;overflow:hidden}
.nuit h2{color:#fff}.nuit .kicker{color:#F6D6AB}.nuit .kicker::before,.nuit .kicker::after{background:#F6D6AB}.nuit .lead{color:rgba(233,241,241,.82)}
.tuiles{display:grid;grid-template-columns:repeat(3,1fr);gap:16px;margin-top:44px;position:relative}
.tuile{display:block;text-decoration:none;color:inherit;padding:24px 24px 22px;border-radius:20px;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.14);transition:background .2s,transform .2s}
.tuile:hover{background:rgba(255,255,255,.11);transform:translateY(-2px)}
.tuile .ic{font-size:1.4rem;color:#F6D6AB;display:block;margin-bottom:10px}
.tuile h3{color:#fff;font-size:1.45rem;margin-bottom:.3em}
.tuile p{margin:0;font-size:.94rem;color:rgba(233,241,241,.78)}
/* avis */
.avis{display:grid;grid-template-columns:repeat(3,1fr);gap:clamp(18px,2.6vw,30px);margin-top:48px}
.citation{background:#fff;border:1px solid var(--ligne);border-radius:24px;padding:34px 28px 26px;position:relative;margin:0;display:flex;flex-direction:column}
.citation::before{content:'«';position:absolute;top:-6px;left:22px;font:600 4.4rem/1 'Cormorant Garamond',serif;color:var(--s)}
.citation blockquote{margin:12px 0 20px;font:italic 500 1.18rem/1.5 'Cormorant Garamond',serif;color:#3a4344;flex:1}
.citation figcaption{font-size:.9rem;color:var(--doux)}
.citation figcaption strong{display:block;color:var(--t);font-weight:600}
/* chiffres */
.chiffres{display:grid;grid-template-columns:repeat(4,1fr);gap:20px;border-top:1px solid var(--ligne);border-bottom:1px solid var(--ligne);padding:38px 0}
.chiffre{text-align:center}
.chiffre b{display:block;font:600 clamp(2.4rem,4.6vw,3.4rem)/1 'Cormorant Garamond',serif;color:var(--t)}
.chiffre span{font-size:.92rem;color:var(--doux)}
/* à propos */
.apropos .photo-douce img{aspect-ratio:4/5}
.signature{font:italic 600 1.7rem/1 'Cormorant Garamond',serif;color:var(--s2);margin-top:10px}
/* appel final */
.final{position:relative;color:#fff;text-align:center;padding:clamp(80px,11vw,140px) 0;background:radial-gradient(circle at 85% 10%,rgba(255,220,150,.35),transparent 45%),linear-gradient(rgba(31,101,119,.80),rgba(26,88,104,.86)),var(--fond-final) center/cover no-repeat}
.final h2{color:#fff}.final p{color:rgba(255,255,255,.88);max-width:580px;margin:0 auto}
/* pied */
footer.pied{background:#1a5868;color:rgba(233,241,241,.78);font-size:.92rem;padding:64px 0 calc(30px + env(safe-area-inset-bottom))}
.pied-grille{display:grid;grid-template-columns:1.3fr 1fr 1fr 1fr;gap:32px}
.pied h4{font:600 .74rem/1 Inter,sans-serif;letter-spacing:.2em;text-transform:uppercase;color:#F6D6AB;margin:6px 0 16px}
.pied ul{list-style:none;margin:0;padding:0}.pied li{margin:0 0 9px}
.pied a{color:#e9f1f1;text-decoration:none}.pied a:hover{text-decoration:underline}
.pied .logo-pied{display:inline-block;margin-bottom:14px;border-radius:50%;padding:6px 10px;background:radial-gradient(ellipse at 50% 55%,rgba(255,244,214,.85) 0,rgba(255,236,190,.5) 45%,rgba(255,236,190,0) 72%)}
.pied .logo-pied img{height:64px;width:auto}
.pied-bas{border-top:1px solid rgba(255,255,255,.12);margin-top:44px;padding-top:22px;display:flex;flex-wrap:wrap;gap:8px 20px;justify-content:space-between;font-size:.84rem}
/* apparition douce */
.revele{opacity:0;transform:translateY(18px);transition:opacity .7s ease,transform .7s ease}
.revele.vu{opacity:1;transform:none}
@media (prefers-reduced-motion:reduce){.revele{opacity:1;transform:none;transition:none}html{scroll-behavior:auto}}
/* téléphone et tablette */
@media (max-width:980px){
  .offres{grid-template-columns:repeat(2,1fr)}
  .tuiles{grid-template-columns:repeat(2,1fr)}
  .pied-grille{grid-template-columns:1fr 1fr}
}
@media (max-width:760px){
  body{font-size:16.5px}
  .heros .grille,.duo{grid-template-columns:1fr}
  .heros .visuel{order:-1;max-width:230px;margin:0 auto 10px;width:100%}
  .heros .arche img{aspect-ratio:1/1}
  .piliers,.avis{grid-template-columns:1fr}
  .offres{grid-template-columns:1fr 1fr;gap:22px 14px}
  .offre h3{font-size:1.3rem}
  .offre p{font-size:.9rem}
  .tuiles{grid-template-columns:1fr}
  .chiffres{grid-template-columns:1fr 1fr;row-gap:30px}
  .coches{grid-template-columns:1fr}
  .duo .photo-douce{max-width:420px}
  .apropos .photo-douce{order:-1}
  .btn{width:100%;justify-content:center}
  .pied-grille{grid-template-columns:1fr}
}
${css}</style>
</head>
<body>
${essai && bandeau ? `<div class="essai">${bandeau}</div>` : ''}
<header class="tete" id="tete">
  <div class="wrap tete-in">
    <a class="marque" href="${S}/" aria-label="Psycho-Intuition, accueil"><img src="${e(logo)}" alt="Psycho-Intuition" width="67" height="58"></a>
    <nav class="menu" aria-label="Menu principal"><ul>${menuHtml(menu)}</ul></nav>
    <a class="btn btn-saumon" href="${S}/catalogue-boutique/">Commencer</a>
    <button id="ouvrir-menu" type="button" aria-label="Menu" aria-expanded="false">☰</button>
  </div>
</header>
<main>
${corps}
</main>
<footer class="pied">
  <div class="wrap">
    <div class="pied-grille">
      <div><a class="logo-pied" href="${S}/"><img src="${e(logo)}" alt="Psycho-Intuition" width="74" height="64" loading="lazy"></a><p>Développer son intuition avec la psychologie : formations en ligne, outils interactifs et accompagnement.</p></div>
      ${menu.filter((m) => m.sous.length).slice(0, 3).map((m) => `<div><h4>${m.texte}</h4><ul>${m.sous.slice(0, 6).map((s) => `<li><a href="${e(s.href)}">${s.texte}</a></li>`).join('')}</ul></div>`).join('')}
    </div>
    <div class="pied-bas"><span>${pied || '© Psycho-Intuition'}</span></div>
  </div>
</footer>
${stats}
<script>
(function(){
  var t=document.getElementById('tete'),b=document.getElementById('ouvrir-menu');
  var maj=function(){t.classList.toggle('defile',window.scrollY>24);};maj();window.addEventListener('scroll',maj,{passive:true});
  b.addEventListener('click',function(){var o=t.classList.toggle('ouvert');b.setAttribute('aria-expanded',o);b.textContent=o?'✕':'☰';});
  var ds=document.querySelectorAll('nav.menu details');
  ds.forEach(function(d){d.addEventListener('toggle',function(){if(d.open)ds.forEach(function(x){if(x!==d)x.open=false;});});});
  document.addEventListener('click',function(e){if(!e.target.closest('nav.menu'))ds.forEach(function(x){x.open=false;});});
  var els=document.querySelectorAll('.revele');
  if(!('IntersectionObserver' in window)){els.forEach(function(x){x.classList.add('vu')});return;}
  var io=new IntersectionObserver(function(es){es.forEach(function(en){if(en.isIntersecting){en.target.classList.add('vu');io.unobserve(en.target);}});},{rootMargin:'0px 0px -8% 0px'});
  els.forEach(function(x){io.observe(x)});
})();
</script>
</body>
</html>`;
}

// ---------------------------------------------------------------------------------------------
// Blocs WordPress à coller dans l’éditeur de code de la page « Accueil (nouvelle version) ».
const bP = (html, classe) => `<!-- wp:paragraph${classe ? ` {"className":"${classe}"}` : ''} -->\n<p${classe ? ` class="${classe}"` : ''}>${html}</p>\n<!-- /wp:paragraph -->`;
const bH = (html, niveau = 2) => `<!-- wp:heading${niveau === 2 ? '' : ` {"level":${niveau}}`} -->\n<h${niveau} class="wp-block-heading">${html}</h${niveau}>\n<!-- /wp:heading -->`;
const bImg = (i) => `<!-- wp:image {"sizeSlug":"large"} -->\n<figure class="wp-block-image size-large"><img src="${e(i.src)}" alt="${e(i.alt)}"/></figure>\n<!-- /wp:image -->`;
const bBoutons = (bs) => `<!-- wp:buttons -->\n<div class="wp-block-buttons">${bs.map(([t, href]) => `<!-- wp:button -->\n<div class="wp-block-button"><a class="wp-block-button__link wp-element-button" href="${e(href)}">${t}</a></div>\n<!-- /wp:button -->`).join('\n')}</div>\n<!-- /wp:buttons -->`;
const bListe = (items) => `<!-- wp:list -->\n<ul class="wp-block-list">${items.map((l) => `<!-- wp:list-item -->\n<li>${l}</li>\n<!-- /wp:list-item -->`).join('\n')}</ul>\n<!-- /wp:list -->`;
const bGroupe = (inner, classe) => `<!-- wp:group {${classe ? `"className":"${classe}",` : ''}"layout":{"type":"constrained"}} -->\n<div class="wp-block-group${classe ? ' ' + classe : ''}">${inner.filter(Boolean).join('\n\n')}</div>\n<!-- /wp:group -->`;
const bCitation = (c) => `<!-- wp:quote -->\n<blockquote class="wp-block-quote">${bP(e(c.texte))}<cite>${e(c.nom)}${c.role ? ', ' + e(c.role) : ''}</cite></blockquote>\n<!-- /wp:quote -->`;

function blocs(c = DEFAUT) {
  const tete = (s) => [s.kicker && bP(e(s.kicker)), s.titre && bH(s.titre), ...(s.textes || []).map((t) => bP(t))];
  const carte = (k) => bGroupe([k.image && bImg(k.image), k.titre && bH(k.titre, 3), ...k.textes.map((t) => bP(t)), k.lien && k.lien[0] && bP(`<a href="${e(k.lien[1])}">${k.lien[0]}</a>`)]);
  const tuile = (k) => bGroupe([bH(`<a href="${e(k.lien[1])}">${k.titre}</a>`, 3), ...k.textes.map((t) => bP(t))]);
  const g = [];
  g.push(bGroupe([bP(e(c.heros.kicker)), bH(c.heros.titre, 1), ...c.heros.textes.map((t) => bP(t)), bBoutons(c.heros.boutons), bListe(c.heros.liste), bImg(c.heros.image)], 'pi-heros'));
  g.push(bGroupe([...tete(c.methode), ...c.methode.cartes.map(carte), ...c.methode.fin.map((t) => bP(t))], 'pi-methode'));
  g.push(bGroupe([...tete(c.offres), ...c.offres.cartes.map(carte)], 'pi-offres'));
  g.push(bGroupe([...tete(c.plateforme), bListe(c.plateforme.liste), bBoutons(c.plateforme.boutons), bImg(c.plateforme.image)], 'pi-plateforme'));
  g.push(bGroupe([...tete(c.gratuit), ...c.gratuit.cartes.map(tuile)], 'pi-gratuit'));
  g.push(bGroupe([...tete(c.avis), ...c.avis.citations.map(bCitation)], 'pi-avis'));
  g.push(bGroupe(c.chiffres.cartes.map((k) => bGroupe([bH(k.titre, 3), ...k.textes.map((t) => bP(t))])), 'pi-chiffres'));
  g.push(bGroupe([...tete(c.apropos), bP(e(c.apropos.signature), 'pi-signature'), bBoutons(c.apropos.boutons), bImg(c.apropos.image)], 'pi-apropos'));
  g.push(bGroupe([bH(c.final.titre), ...c.final.textes.map((t) => bP(t)), bBoutons(c.final.boutons), bImg(c.final.image)], 'pi-final'));
  return g.join('\n\n');
}

// Page d’aide : les blocs à copier, avec un bouton « Copier » et le mode d’emploi.
function pageBlocs() {
  return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex">
<title>Blocs de la nouvelle page d’accueil</title>
<style>body{margin:0;background:#FBF8F1;color:#22282a;font:16px/1.6 system-ui,-apple-system,sans-serif}main{max-width:860px;margin:0 auto;padding:32px 20px 60px}h1{font:600 2rem Georgia,serif;color:#1F6577}ol li{margin:.4em 0}textarea{width:100%;height:340px;font:12px/1.4 ui-monospace,monospace;border:1px solid #e3dccb;border-radius:12px;padding:12px;background:#fff}button{background:#1F6577;color:#fff;border:0;border-radius:999px;padding:12px 26px;font-weight:600;font-size:1rem;cursor:pointer;margin:12px 0}code{background:#efe9da;padding:1px 6px;border-radius:6px}</style></head>
<body><main><h1>Nouvelle page d’accueil : mise en place dans WordPress</h1>
<ol>
<li>Dans WordPress : <b>Pages → Ajouter</b>. Titre : <b>Accueil (nouvelle version)</b>.</li>
<li>Menu <b>⋮</b> en haut à droite → <b>Éditeur de code</b>.</li>
<li>Clique sur <b>Copier les blocs</b> ci-dessous, puis colle dans la zone de contenu.</li>
<li>Menu <b>⋮</b> → <b>Éditeur visuel</b> pour revenir à l’affichage normal.</li>
<li>Dans le panneau de droite (onglet Page) : <b>Slug</b> (ou « Lien ») = <code>${SLUG}</code>.</li>
<li>Dans All in One SEO, en bas de la page : onglet <b>Avancé</b> → <b>Ne pas indexer</b> (pour que Google ne la voie pas en double).</li>
<li><b>Publier</b>. Puis ouvre <code>psycho-intuition.fr/essai-accueil-2</code> : le bandeau jaune doit indiquer « contenu lu en direct dans la page WordPress ».</li>
</ol>
<p>Ensuite, modifie librement les textes, images, boutons et listes. Garde seulement les <b>Groupes</b> (chaque section en est un) : ce sont eux qui indiquent où va chaque partie. Si WordPress affiche « Ce bloc contient du contenu inattendu », clique sur <b>Tenter la récupération du bloc</b>.</p>
<button type="button" id="copier">Copier les blocs</button>
<textarea id="blocs" readonly>${e(blocs())}</textarea>
<script>document.getElementById('copier').onclick=function(){var t=document.getElementById('blocs');t.select();(navigator.clipboard?navigator.clipboard.writeText(t.value):Promise.reject()).catch(function(){document.execCommand('copy')});this.textContent='Copié ✓';};</script>
</main></body></html>`;
}

// ---------------------------------------------------------------------------------------------
async function lire(url, ttl) {
  try {
    const r = await fetch(url, { headers: { 'User-Agent': UA }, cf: { cacheEverything: true, cacheTtl: ttl } });
    return r.ok ? r : null;
  } catch (err) { return null; }
}

// Menu, logo, pied de page, référencement et compteur Jetpack, lus sur la page d’accueil WordPress
// (adresse avec paramètre : jamais routée vers ce worker), gardés 10 minutes chez Cloudflare.
async function habillage(postId) {
  const r = await lire(S + '/?pi-habillage=1', 600);
  let hab = { menu: [], pied: '', ldjson: [] };
  let stats = '';
  if (r) {
    try {
      const brut = await r.text();
      hab = lirePage(brut);
      const vue = brut.match(/_stq\.push\(\[\s*"view",\s*(\{[^}]*\})\s*\]\)/);
      const src = brut.match(/src="(https:\/\/stats\.wp\.com\/e-\d+\.js)"/);
      if (vue && src) {
        const v = JSON.parse(vue[1]);
        if (postId) v.post = String(postId);
        stats = `<script>window._stq=window._stq||[];_stq.push(["view",${JSON.stringify(v)}]);_stq.push(["clickTrackerInit",${JSON.stringify(String(v.blog))},${JSON.stringify(String(v.post))}]);</script><script defer src="${src[1]}"></script>`;
      }
    } catch (err) { /* menu vide, pas de compteur */ }
  }
  return { ...hab, logo: hab.logo || LOGO, stats };
}

async function accueil({ essai = true } = {}) {
  const [rPage, hab] = await Promise.all([
    lire(`${S}/wp-json/wp/v2/pages?slug=${SLUG}&_fields=content,modified`, 30),
    habillage(),
  ]);
  let contenu = DEFAUT, source = 'défaut';
  if (rPage) {
    try {
      const pages = await rPage.json();
      if (Array.isArray(pages) && pages[0] && pages[0].content) {
        const lu = lireAccueilWP(pages[0].content.rendered || '');
        if (Object.keys(lu).length) { contenu = lu; source = 'wordpress'; }
      }
    } catch (err) { /* contenu par défaut */ }
  }
  return page(contenu, { menu: hab.menu, logo: hab.logo, pied: hab.pied, titre: hab.titre, description: hab.description, ogImage: hab.ogImage, ldjson: essai ? [] : hab.ldjson, stats: essai ? '' : hab.stats, source, essai });
}

module.exports = { accueil, page, coquille, habillage, blocs, pageBlocs, lireAccueilWP, DEFAUT, SLUG, e };
