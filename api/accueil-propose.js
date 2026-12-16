// Deuxième essai de page d’accueil (psycho-intuition.fr/essai-accueil-2) : « carte blanche »,
// même contenu de fond et mêmes illustrations que la page WordPress, mais une composition,
// une hiérarchie et des textes repensés. Page statique (non reliée à l’éditeur WordPress).
const U = 'https://psycho-intuition.fr/wp-content/uploads/';
const S = 'https://psycho-intuition.fr';
const IMG = {
  visage: U + '2026/01/sysy75_cre_un_visuel_dessin_style_aquarelle__color_tons_chaud_5a8bbd8e-230f-43a3-bab7-0fe91e1e906f_2-1-768x768.png',
  bureau: U + '2026/01/sysy75_cette_femme_est_assise_sur_une_chaise_derrire_son_bure_6f3b4ad0-bd43-4f6a-88e8-da77ee4b0175_3-1-768x768.png',
  peintre: U + '2026/01/sysy75_cre_un_visuel_dessin_style_BD__color_tons_chauds_agrab_b8fd26bf-9e45-47e8-8b29-b4603987db0f_2-768x768.png',
  formations: U + '2026/01/u7127827685_cre_un_visuel_dessin_style_BD__color_tons_chauds__2271d114-9601-44ef-9d22-24821081245e_2-768x768.png',
  im: U + '2026/06/9ED5C033-19A3-42BC-A007-DC381DA3CB72-768x768.webp',
  suivi: U + '2026/01/sysy75_cre_un_visuel_dessin_style_BD_agrable_doux_et_joyeux_d_2be18fce-f4bf-4054-8d39-1089f15ca28f_0-768x768.png',
  pa: U + '2026/07/7977456B-8C23-4774-B01A-6439AD0E42B7-768x768.jpeg',
  bateau: U + '2026/06/63B94384-D1EC-4052-A7F1-765C6FBE04F2-768x768.webp',
  rires: U + '2026/01/sysy75_cre_un_visuel_dessin_style_BD_color_agrable_doux_et_jo_4b662b9b-ba6a-4606-8be5-cb077a801812_2-768x768.png',
  pousse: U + '2026/01/pexels-1072824-768x512.jpeg',
  mains: U + '2026/01/pexels-photo-8654130.jpeg',
  logo: U + '2026/01/IMG_0121-e1767381209197.png',
};

const MENU = [
  ['Accueil', S + '/'],
  ['Psycho-Intuition', S + '/psycho-intuition/'],
  ['Formation', null, [
    ['Formations Psycho-Intuition', S + '/formations/'],
    ['Intuition Master, le jeu', S + '/intuition-master/'],
    ['Psycho-Assistant', S + '/psycho-assistant/'],
    ['Accompagnement psycho-intuitif', S + '/developper-son-intuition-paris/'],
  ]],
  ['Ressources gratuites', null, [
    ['L’oracle du jour (biais & techniques)', 'https://oracle.psycho-intuition.fr/'],
    ['L’Oracle des Bateaux', S + '/oracle-des-bateaux/'],
    ['Le Scarabée – Générateur de synchronicités', S + '/scarabee'],
    ['Biais cognitifs', S + '/biais/'],
    ['Techniques psycho', S + '/techniques/'],
    ['Mini-jeux Intuition Master', 'https://intuitionmaster.psycho-intuition.fr/Demo'],
    ['Intuition ou peur ? (article)', S + '/intuition-ou-peur/'],
    ['Bibliographie intuitive', S + '/bibliographie-intuitive/'],
    ['Calendrier de l’Avant-Après', S + '/avent'],
  ]],
  ['Boutique', null, [
    ['Boutique & catalogue', S + '/catalogue-boutique/'],
    ['Modalités tarifaires & lieux', S + '/tarifs-lieux-presentiel/'],
  ]],
  ['Prestations', null, [
    ['Ateliers Art’uition', 'https://sylvianebauermotti.art/danse-art-therapie-ecriture-therapeutique/'],
    ['Consultation', S + '/consultations-intuition-paris/'],
  ]],
  ['À propos', null, [
    ['Sylviane Bauer-Motti', S + '/sylviane-bauer-motti/'],
    ['Conférences', S + '/conferences/'],
    ['Contact', S + '/contact/'],
  ]],
];

const e = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const menu = () => MENU.map(([t, href, sous]) => sous
  ? `<li class="a-sous"><details><summary>${e(t)}</summary><ul>${sous.map(([st, sh]) => `<li><a href="${e(sh)}">${e(st)}</a></li>`).join('')}</ul></details></li>`
  : `<li><a href="${e(href)}">${e(t)}</a></li>`).join('');

const OFFRES = [
  ['Formations Psycho-Intuition', 'Quatre modules progressifs en ligne, à suivre à votre rythme : notions de psychologie, exercices intuitifs et audios de visualisation guidée.', S + '/formations/', IMG.formations, 'Se former'],
  ['Intuition Master', 'Une enquête intuitive, ludique et accessible : vous entraînez vos perceptions, puis vous analysez votre pratique, défi après défi.', S + '/intuition-master/', IMG.im, 'Jouer'],
  ['Accompagnement psycho-intuitif', 'Un suivi à la carte, à distance ou en présentiel à Paris, quels que soient votre niveau et votre rythme.', S + '/developper-son-intuition-paris/', IMG.suivi, 'Être accompagné·e'],
  ['Psycho-Assistant', 'Vous décrivez une situation ; l’assistant vous aide à repérer les biais à l’œuvre et propose des techniques pour apaiser le mental.', S + '/psycho-assistant/', IMG.pa, 'Découvrir l’assistant'],
];

const GRATUIT = [
  ['L’oracle du jour', 'Chaque jour, un biais cognitif et une technique psychopratique à méditer, aussi par e-mail.', 'https://oracle.psycho-intuition.fr/', '☾'],
  ['Le Scarabée', 'Un clin d’œil qui arrive au hasard dans votre boîte mail. À vous d’y reconnaître, ou non, une synchronicité.', S + '/scarabee', '✦'],
  ['L’Oracle des Bateaux', 'Un oracle illustré en accès libre, pour accueillir ce qui se présente.', S + '/oracle-des-bateaux/', '⛵'],
  ['Biais cognitifs', 'Les fiches pour repérer les raccourcis de la pensée qui brouillent le signal intuitif.', S + '/biais/', '◎'],
  ['Techniques psycho', 'Des outils concrets pour apaiser, clarifier et retrouver de l’espace intérieur.', S + '/techniques/', '❋'],
  ['Mini-jeux Intuition Master', 'Quelques défis pour mettre vos perceptions à l’épreuve, sans inscription.', 'https://intuitionmaster.psycho-intuition.fr/Demo', '◇'],
];

const AVIS = [
  ['Je tiens à remercier Sylviane pour cet outil précieux ! J’ai découvert qu’on pouvait entraîner son intuition, c’est un potentiel énorme et insoupçonné. Et ça change une vie ! On n’imagine pas à quel point le mental est à la fois un frein et un levier… Le contenu de la formation est pointu mais accessible et maintenant je réfléchis différemment (mieux) !', 'Margot D.', 'Créatrice'],
  ['Je doutais de mes capacités et manquais de confiance en moi, mais en suivant les conseils et les exercices proposés par Sylviane, je « m’ouvre » davantage tout en apprivoisant ce fameux « 6e sens ». Je me sens plus aligné et apaisé au quotidien. Les audios sont une vraie plus-value. Un grand merci encore !', 'Noah M.', 'Intermittent du spectacle'],
  ['Au top ! J’ai découvert cette méthode en cherchant des ressources pour enrichir mon approche. La psycho croisée au sensitif est intéressante et donne un bon équilibre. Les outils sont pensés pour s’entraîner et l’aspect ludique est créatif. Par contre c’est fou tout ce qu’on a comme biais !!!', 'Soraya B.', 'Élève en art-thérapie'],
];

function page() {
  return `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Développer son intuition – Formation en ligne | Psycho-Intuition</title>
<meta name="description" content="Apprenez à développer votre intuition grâce à la psychologie, aux biais cognitifs, aux exercices intuitifs et à la créativité : formations en ligne, outils interactifs et accompagnement.">
<meta name="robots" content="noindex, nofollow">
<link rel="canonical" href="${S}/">
<meta name="theme-color" content="#FBF8F1">
<link rel="icon" href="${IMG.logo}">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,500;0,600;1,500;1,600&family=Inter:wght@400;500;600&display=swap" rel="stylesheet">
<style>
:root{--t:#1F6577;--t2:#2E8798;--t3:#40AABE;--s:#F09B91;--s2:#C77B6F;--or:#C9A24B;--creme:#F7F1E4;--papier:#FBF8F1;--nuit:#0f2f3a;--encre:#22282a;--doux:#5b6566;--ligne:#e8e0cc}
*{box-sizing:border-box}
html{background:var(--papier);scroll-behavior:smooth}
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
.essai{background:#fff7e0;color:#6b5414;text-align:center;font-size:.85rem;padding:8px 16px;border-bottom:1px solid #eadcae}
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
header.tete{position:sticky;top:0;z-index:50;background:rgba(251,248,241,.94);-webkit-backdrop-filter:saturate(1.4) blur(10px);backdrop-filter:saturate(1.4) blur(10px);border-bottom:1px solid var(--ligne);padding-top:env(safe-area-inset-top)}
.tete-in{display:flex;align-items:center;justify-content:space-between;gap:16px;min-height:72px}
.marque img{height:58px;width:auto}
nav.menu ul{list-style:none;margin:0;padding:0}
nav.menu>ul{display:flex;gap:2px;align-items:center}
nav.menu a,nav.menu summary{color:var(--t);text-decoration:none;font-size:.92rem;font-weight:500;padding:10px 12px;border-radius:10px;display:block;cursor:pointer}
nav.menu summary{list-style:none}nav.menu summary::-webkit-details-marker{display:none}
nav.menu summary::after{content:' ▾';font-size:.72em;opacity:.7}
nav.menu a:hover,nav.menu summary:hover{background:rgba(64,170,190,.12)}
nav.menu .a-sous{position:relative}
nav.menu .a-sous ul{position:absolute;top:100%;left:0;min-width:270px;background:#fff;border:1px solid var(--ligne);border-radius:16px;padding:8px;box-shadow:0 22px 44px -20px rgba(0,0,0,.25)}
nav.menu .a-sous ul a{color:var(--encre)}
.tete .btn{padding:10px 18px;font-size:.88rem}
#ouvrir-menu{display:none;background:none;border:0;color:var(--t);font-size:1.7rem;padding:8px;cursor:pointer}
@media (max-width:1080px){
  .tete .btn{display:none}
  #ouvrir-menu{display:block}
  nav.menu{display:none;position:absolute;left:0;right:0;top:100%;background:var(--papier);border-bottom:1px solid var(--ligne);max-height:calc(100vh - 90px);overflow:auto;padding:8px 20px 22px;box-shadow:0 20px 30px -20px rgba(0,0,0,.25)}
  header.tete.ouvert nav.menu{display:block}
  nav.menu>ul{flex-direction:column;align-items:stretch}
  nav.menu .a-sous ul{position:static;box-shadow:none;margin:2px 0 8px}
}
/* héros */
.heros{position:relative;padding:clamp(40px,7vw,96px) 0 clamp(56px,8vw,110px);background:
 radial-gradient(ellipse 700px 520px at 92% 8%,rgba(240,155,145,.26),transparent 62%),
 radial-gradient(ellipse 760px 560px at 4% 96%,rgba(64,170,190,.18),transparent 64%),
 radial-gradient(ellipse 520px 420px at 55% 40%,rgba(201,162,75,.10),transparent 70%),var(--papier)}
.heros .grille{display:grid;grid-template-columns:1.05fr .95fr;gap:clamp(32px,6vw,80px);align-items:center}
.heros h1 em{font-style:italic;color:var(--t2)}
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
.pilier{background:#fff;border-radius:24px;overflow:hidden;border:1px solid var(--ligne);display:flex;flex-direction:column}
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
.nuit{background:radial-gradient(ellipse 900px 500px at 80% 0%,rgba(64,170,190,.28),transparent 60%),radial-gradient(ellipse 700px 500px at 10% 100%,rgba(201,162,75,.16),transparent 60%),var(--nuit);color:#e9f1f1;position:relative;overflow:hidden}
.nuit::before{content:'';position:absolute;inset:0;background-image:radial-gradient(1px 1px at 12% 22%,#fff8,transparent),radial-gradient(1px 1px at 32% 72%,#fff6,transparent),radial-gradient(1.5px 1.5px at 58% 18%,#fff9,transparent),radial-gradient(1px 1px at 78% 62%,#fff7,transparent),radial-gradient(1.5px 1.5px at 90% 30%,#fff8,transparent),radial-gradient(1px 1px at 46% 90%,#fff5,transparent),radial-gradient(1px 1px at 6% 80%,#fff6,transparent);pointer-events:none}
.nuit h2{color:#fff}.nuit .kicker{color:#f2d79e}.nuit .lead{color:rgba(233,241,241,.82)}
.tuiles{display:grid;grid-template-columns:repeat(3,1fr);gap:16px;margin-top:44px;position:relative}
.tuile{display:block;text-decoration:none;color:inherit;padding:24px 24px 22px;border-radius:20px;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.14);transition:background .2s,transform .2s}
.tuile:hover{background:rgba(255,255,255,.11);transform:translateY(-2px)}
.tuile .ic{font-size:1.4rem;color:#f2d79e;display:block;margin-bottom:10px}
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
.final{position:relative;color:#fff;text-align:center;padding:clamp(80px,11vw,140px) 0;background:linear-gradient(rgba(15,47,58,.72),rgba(31,101,119,.80)),url("${IMG.mains}") center/cover no-repeat}
.final h2{color:#fff}.final p{color:rgba(255,255,255,.88);max-width:580px;margin:0 auto}
/* pied */
footer.pied{background:var(--nuit);color:rgba(233,241,241,.78);font-size:.92rem;padding:64px 0 calc(30px + env(safe-area-inset-bottom))}
.pied-grille{display:grid;grid-template-columns:1.3fr 1fr 1fr 1fr;gap:32px}
.pied h4{font:600 .74rem/1 Inter,sans-serif;letter-spacing:.2em;text-transform:uppercase;color:#f2d79e;margin:6px 0 16px}
.pied ul{list-style:none;margin:0;padding:0}.pied li{margin:0 0 9px}
.pied a{color:#e9f1f1;text-decoration:none}.pied a:hover{text-decoration:underline}
.pied .logo-pied{background:var(--papier);border-radius:18px;padding:10px 14px;display:inline-block;margin-bottom:14px}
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
</style>
</head>
<body>
<div class="essai">Deuxième essai : la page d’accueil que je proposerais, avec tes illustrations. Le site en ligne n’est pas modifié.</div>
<header class="tete" id="tete">
  <div class="wrap tete-in">
    <a class="marque" href="${S}/" aria-label="Psycho-Intuition, accueil"><img src="${IMG.logo}" alt="Psycho-Intuition" width="67" height="58"></a>
    <nav class="menu" aria-label="Menu principal"><ul>${menu()}</ul></nav>
    <a class="btn btn-saumon" href="${S}/catalogue-boutique/">Commencer</a>
    <button id="ouvrir-menu" type="button" aria-label="Menu" aria-expanded="false">☰</button>
  </div>
</header>

<main>
<section class="heros">
  <div class="wrap grille">
    <div class="revele">
      <p class="kicker">Psycho-Intuition®</p>
      <h1>Développer son intuition <em>avec la psychologie</em></h1>
      <p class="lead">Une méthode originale qui associe la psychologie, la connaissance des biais cognitifs, des exercices intuitifs et la créativité : pour apprendre à distinguer ce qui, en vous, relève de l’intuition, et ce qui relève de la peur, de l’habitude ou du désir.</p>
      <div class="btns">
        <a class="btn btn-plein" href="${S}/formations/">Découvrir les formations</a>
        <a class="btn btn-ligne" href="#gratuit">Essayer gratuitement</a>
      </div>
      <p class="note"><span>Formations en ligne dans toute la francophonie</span><span>Accompagnement à distance ou à Paris</span></p>
    </div>
    <div class="visuel revele">
      <div class="arche-cadre"><div class="arche"><img src="${IMG.visage}" alt="Aquarelle d’un visage de femme aux yeux clos, la tête traversée de fleurs et de couleurs" width="768" height="768" fetchpriority="high"></div></div>
    </div>
  </div>
</section>

<section class="sec">
  <div class="wrap">
    <div class="centre revele">
      <p class="kicker">La méthode</p>
      <h2>Et si l’intuition s’apprenait ?</h2>
      <p class="lead">La psychologie décrit l’intuition comme une connaissance rapide, souvent sans mots, nourrie par l’expérience. Elle peut se révéler précieuse… et se tromper, quand un biais ou une émotion brouille le signal. Psycho-Intuition vous propose d’apprendre les deux gestes : écouter ce qui se présente, puis l’examiner avec discernement.</p>
    </div>
    <div class="piliers">
      <article class="pilier revele"><img src="${IMG.rires}" alt="" loading="lazy" width="768" height="768"><div class="corps"><span class="num">01</span><h3>Comprendre</h3><p>Repérer vos automatismes cognitifs et émotionnels, grâce à plus de 500 fiches sur les biais et les techniques psychopratiques.</p></div></article>
      <article class="pilier revele"><img src="${IMG.pousse}" alt="" loading="lazy" width="768" height="512"><div class="corps"><span class="num">02</span><h3>Apaiser</h3><p>Apprivoiser le bruit mental : régulation émotionnelle, visualisations guidées, outils concrets pour retrouver de l’espace intérieur.</p></div></article>
      <article class="pilier revele"><img src="${IMG.bateau}" alt="Dessin d’une main tenant un bateau de papier avec un enfant dessus" loading="lazy" width="768" height="768"><div class="corps"><span class="num">03</span><h3>Percevoir</h3><p>Entraîner votre écoute intuitive par des exercices structurés et créatifs, puis analyser votre pratique pour progresser.</p></div></article>
    </div>
    <p class="science revele">En apprenant à mieux se connaître et à apprivoiser son bruit mental, on parvient davantage à reconnaître et à écouter son intuition.</p>
  </div>
</section>

<section class="sec creme">
  <div class="wrap">
    <div class="centre revele">
      <p class="kicker">Nos supports</p>
      <h2>Quatre façons d’avancer</h2>
      <p class="lead">Se former, jouer, être accompagné·e ou se faire aider au quotidien : choisissez la porte d’entrée qui vous ressemble.</p>
    </div>
    <div class="offres">
      ${OFFRES.map(([t, d, href, img, lien]) => `<a class="offre revele" href="${e(href)}"><div class="arche"><img src="${img}" alt="" loading="lazy" width="768" height="768"></div><h3>${e(t)}</h3><p>${e(d)}</p><span class="fleche">${e(lien)} <span aria-hidden="true">→</span></span></a>`).join('\n      ')}
    </div>
  </div>
</section>

<section class="sec">
  <div class="wrap duo">
    <div class="photo-douce revele"><img src="${IMG.bureau}" alt="Illustration d’une femme qui suit un cours en ligne à son bureau" loading="lazy" width="768" height="768"></div>
    <div class="revele">
      <p class="kicker">La plateforme en ligne</p>
      <h2>Apprendre à votre rythme, pas à pas</h2>
      <p class="lead">Chaque module associe des exercices d’entraînement intuitif à des outils issus de la psychologie, pour affiner vos perceptions et développer votre discernement.</p>
      <ul class="coches">
        <li><strong>Développement personnel</strong><span>Techniques et outils de psychologie</span></li>
        <li><strong>Développement intuitif</strong><span>Une méthodologie structurée</span></li>
        <li><strong>Autonomie</strong><span>Des cours progressifs en ligne</span></li>
        <li><strong>Hypnothérapie</strong><span>Des audios de visualisation guidée</span></li>
      </ul>
      <div class="btns"><a class="btn btn-plein" href="${S}/psycho-intuition/">Découvrir la méthode</a></div>
    </div>
  </div>
</section>

<section class="sec nuit" id="gratuit">
  <div class="wrap">
    <div class="centre revele">
      <p class="kicker">Ressources gratuites</p>
      <h2>Commencer dès aujourd’hui</h2>
      <p class="lead">Des oracles, des fiches et des jeux en accès libre, pour goûter à la méthode avant de vous engager.</p>
    </div>
    <div class="tuiles">
      ${GRATUIT.map(([t, d, href, ic]) => `<a class="tuile revele" href="${e(href)}"><span class="ic" aria-hidden="true">${ic}</span><h3>${e(t)}</h3><p>${e(d)}</p></a>`).join('\n      ')}
    </div>
  </div>
</section>

<section class="sec">
  <div class="wrap">
    <div class="centre revele">
      <p class="kicker">Témoignages</p>
      <h2>Ce qu’en disent nos apprenant·es</h2>
    </div>
    <div class="avis">
      ${AVIS.map(([q, n, r]) => `<figure class="citation revele"><blockquote>${e(q)}</blockquote><figcaption><strong>${e(n)}</strong>${e(r)}</figcaption></figure>`).join('\n      ')}
    </div>
    <div class="chiffres revele" style="margin-top:64px">
      <div class="chiffre"><b>20 ans</b><span>d’expérience en psychologie, intuition et art-thérapie</span></div>
      <div class="chiffre"><b>4</b><span>modules de formation</span></div>
      <div class="chiffre"><b>3</b><span>supports de pratique</span></div>
      <div class="chiffre"><b>500+</b><span>fiches de biais et de techniques</span></div>
    </div>
  </div>
</section>

<section class="sec creme apropos">
  <div class="wrap duo">
    <div class="revele">
      <p class="kicker">À propos</p>
      <h2>Une approche née de la psychologie et de l’art</h2>
      <p class="lead">Psycho-Intuition est née du travail de Sylviane Bauer-Motti, qui relie depuis plus de vingt ans la psychologie, l’intuition et l’art-thérapie.</p>
      <p>Formations, jeux, oracles, ateliers et consultations partagent la même intention : vous aider à mieux vous connaître, pour écouter votre intuition avec confiance… et avec discernement.</p>
      <p class="signature">Sylviane Bauer-Motti</p>
      <div class="btns"><a class="btn btn-ligne" href="${S}/sylviane-bauer-motti/">Faire connaissance</a><a class="btn btn-ligne" href="${S}/conferences/">Les conférences</a></div>
    </div>
    <div class="photo-douce revele"><img src="${IMG.peintre}" alt="Illustration d’une femme qui peint à l’aquarelle" loading="lazy" width="768" height="768"></div>
  </div>
</section>

<section class="final">
  <div class="wrap revele">
    <h2>Rejoignez-nous</h2>
    <p>Commencez dès maintenant votre parcours de développement personnel et intuitif. La plateforme vous attend.</p>
    <div class="btns" style="justify-content:center"><a class="btn btn-saumon" href="${S}/catalogue-boutique/">Voir la boutique</a><a class="btn btn-clair" href="${S}/contact/">Poser une question</a></div>
  </div>
</section>
</main>

<footer class="pied">
  <div class="wrap">
    <div class="pied-grille">
      <div><a class="logo-pied" href="${S}/"><img src="${IMG.logo}" alt="Psycho-Intuition" width="74" height="64" loading="lazy"></a><p>Développer son intuition avec la psychologie : formations en ligne, outils interactifs et accompagnement.</p></div>
      <div><h4>Se former</h4><ul><li><a href="${S}/formations/">Formations</a></li><li><a href="${S}/intuition-master/">Intuition Master</a></li><li><a href="${S}/psycho-assistant/">Psycho-Assistant</a></li><li><a href="${S}/developper-son-intuition-paris/">Accompagnement</a></li><li><a href="${S}/catalogue-boutique/">Boutique</a></li></ul></div>
      <div><h4>En accès libre</h4><ul><li><a href="https://oracle.psycho-intuition.fr/">L’oracle du jour</a></li><li><a href="${S}/scarabee">Le Scarabée</a></li><li><a href="${S}/biais/">Biais cognitifs</a></li><li><a href="${S}/techniques/">Techniques psycho</a></li><li><a href="${S}/bibliographie-intuitive/">Bibliographie</a></li></ul></div>
      <div><h4>Psycho-Intuition</h4><ul><li><a href="${S}/sylviane-bauer-motti/">Sylviane Bauer-Motti</a></li><li><a href="${S}/conferences/">Conférences</a></li><li><a href="${S}/consultations-intuition-paris/">Consultation</a></li><li><a href="${S}/contact/">Contact</a></li><li><a href="${S}/en">English version</a></li></ul></div>
    </div>
    <div class="pied-bas"><span>© ${new Date().getFullYear()} Psycho-Intuition. Créé avec ❤ et recherche par Sylviane Bauer-Motti</span><span><a href="${S}/mentions-legales-confidentialite">Mentions légales et confidentialité</a> · <a href="${S}/cgv">CGV</a></span></div>
  </div>
</footer>
<script>
(function(){
  var t=document.getElementById('tete'),b=document.getElementById('ouvrir-menu');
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

module.exports = { page };
