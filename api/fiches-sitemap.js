// api/fiches-sitemap.js — plan du site des pages hors WordPress (fiches /biais/… et /techniques/…,
// calendrier de l'avant-après, accueil de l'Oracle), pour les
// moteurs de recherche. À déclarer dans Google Search Console et Bing Webmaster Tools :
// https://psycho-intuition.fr/fiches-sitemap.xml (le sitemap de WordPress ne connaît pas ces pages).
// Les adresses se calculent à partir des cartes : une fiche ajoutée ou retirée y apparaît seule.

const biaisPages = require('./biais-pages.js');
const techniquesPages = require('./techniques-pages.js');

const SITE = 'https://psycho-intuition.fr';

module.exports = function handler(req, res) {
  if (req.method !== 'GET' && req.method !== 'HEAD') return res.status(405).send('');
  // Le calendrier et la page d'accueil de l'Oracle (sous-domaine : autorisé par le robots.txt
  // d'oracle.psycho-intuition.fr, qui renvoie vers ce plan du site).
  const urls = [`${SITE}/synchronicites`, `${SITE}/en`, `${SITE}/avent`, 'https://oracle.psycho-intuition.fr/', `${SITE}/biais/`, `${SITE}/techniques/`]
    .concat(biaisPages.PAGES.map((p) => `${SITE}/biais/${p.slug}`))
    .concat(techniquesPages.PAGES.map((p) => `${SITE}/techniques/${p.slug}`));
  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=3600');
  return res.status(200).send('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
    + urls.map((u) => `<url><loc>${u}</loc></url>`).join('\n') + '\n</urlset>\n');
};
