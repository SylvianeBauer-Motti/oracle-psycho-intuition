import { parse } from 'node:querystring';
import draw from '../api/draw.js';
import deck from '../api/deck.js';
import subscribe from '../api/subscribe.js';
import unsubscribe from '../api/unsubscribe.js';
import preferences from '../api/preferences.js';
import newsletter from '../api/newsletter.js';
import avent from '../api/avent.js';
import go from '../api/go.js';
import biaisPages from '../api/biais-pages.js';
import techniquesPages from '../api/techniques-pages.js';
import fichesSitemap from '../api/fiches-sitemap.js';
import enPage from '../api/en-page.js';
import synchro from '../api/synchro.js';
import vitrineMod from '../api/vitrine.js';
import accueilModele from '../api/accueil-modele.js';
import contactMod from '../api/contact-page.js';
import vitrinePages from '../api/vitrine-pages.js';
import sendDailyOracle from '../api/send-daily-oracle.js';
import qrng from '../api/qrng.js';
import atelierAdmin from '../api/atelier-admin.js';
import atelierJournal from '../api/atelier-journal.js';
import atelierStats from '../api/atelier-stats.js';

const routes = new Map([
  ['/api/draw', draw],
  ['/api/deck', deck],
  ['/api/subscribe', subscribe],
  ['/api/unsubscribe', unsubscribe],
  ['/api/preferences', preferences],
  ['/api/newsletter', newsletter],
  ['/api/avent', avent],
  ['/api/send-daily-oracle', sendDailyOracle],
  ['/api/qrng', qrng],
  ['/api/atelier-admin', atelierAdmin],
  ['/atelier-admin/api', atelierAdmin],
  ['/intention-admin/api', atelierAdmin],
  ['/intention-journal', atelierJournal],
  ['/intention-stats', atelierStats],
]);

function adaptResponse() {
  const headers = new Headers({ 'Cache-Control': 'no-store' });
  let status = 200;

  return {
    status(code) {
      status = code;
      return this;
    },
    setHeader(name, value) {
      headers.set(name, value);
    },
    json(value) {
      return Response.json(value, { status, headers });
    },
    send(value) {
      return new Response(value, { status, headers });
    },
  };
}

async function parseBody(request) {
  if (!request.body) return;

  const type = request.headers.get('content-type')?.split(';')[0].trim().toLowerCase();
  if (type === 'application/json') return request.json();
  if (type === 'application/x-www-form-urlencoded') return parse(await request.text());
}

// Copie d’une page gardée en mémoire Cloudflare : servie aussitôt ; au-delà d’une minute, servie
// quand même et refaite en arrière-plan (personne n’attend WordPress). `fabriquer` peut renvoyer
// null (page à laisser à WordPress) : rien n’est gardé.
async function enCache(nom, fabriquer, ctx) {
  const cle = new Request('https://psycho-intuition.fr/__cache/' + encodeURIComponent(nom));
  const cache = caches.default;
  const refaire = async () => {
    const html = await fabriquer();
    if (html) await cache.put(cle, new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=86400', 'x-fabrique': String(Date.now()) } }));
    return html;
  };
  const copie = await cache.match(cle);
  if (copie) {
    if (Date.now() - Number(copie.headers.get('x-fabrique') || 0) > 60000) ctx.waitUntil(refaire().catch(() => {}));
    return copie.text();
  }
  return refaire();
}

const MIGRATION_HTML = `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Psycho-Intuition</title><script>
(function(){var u=new URL(location.href);u.protocol='https:';var d={};try{for(var i=0;i<localStorage.length;i++){var k=localStorage.key(i);if(k&&k.indexOf('pi_')===0)d[k]=localStorage.getItem(k);}}catch(e){}
if(Object.keys(d).length){u.hash='migrer='+encodeURIComponent(JSON.stringify(d));}location.replace(u.toString());})();
</script>`;

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const handler = routes.get(url.pathname.replace(/\/$/, ''));
    // Identifiant du déploiement en cours : la page le compare pour proposer de rafraîchir.
    if (url.pathname === '/api/version') {
      return Response.json({ version: env.CF_VERSION?.id || null }, { headers: { 'Cache-Control': 'no-store' } });
    }
    // Page de liens des réseaux sociaux (/tiktok, /insta → /liens) et ses compteurs (voir api/go.js).
    const short = url.pathname.replace(/^\/|\/$/g, '').toLowerCase();
    // Appareil exclu des compteurs (réglage « Ne plus compter cet appareil » sur /visites).
    const nc = /(?:^|;\s*)pi_nc=1(?:;|$)/.test(request.headers.get('cookie') || '');
    // L'Atelier d'intention et sa page de gestion, servis directement sur psycho-intuition.fr
    // (psycho-intuition.fr/intention et /atelier-admin), avec leurs images et leurs appels.
    const principal = url.hostname !== 'oracle.psycho-intuition.fr' && url.hostname.endsWith('psycho-intuition.fr');
    // toujours en https (sinon le navigateur affiche « non sécurisé », le triangle avant l'adresse)
    if (url.protocol === 'http:' && url.hostname.endsWith('psycho-intuition.fr')) {
      // Atelier et studio : la version http avait sa propre mémoire (code, journal, séances) ;
      // une petite page la transporte vers la version https, qui la fusionne avec la sienne.
      if (['intention', 'tci'].includes(short)) return new Response(MIGRATION_HTML, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } });
      url.protocol = 'https:'; return Response.redirect(url.toString(), 301);
    }
    // robots.txt de l'Oracle : tout est ouvert, et le plan du site (hébergé sur psycho-intuition.fr)
    // liste aussi la page d'accueil de l'Oracle.
    if (url.hostname === 'oracle.psycho-intuition.fr' && short === 'robots.txt') {
      return new Response('User-agent: *\nAllow: /\n\nSitemap: https://psycho-intuition.fr/fiches-sitemap.xml\n', { headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'public, max-age=3600' } });
    }
    // robots.txt de WordPress (réglable dans All in One SEO), complété par le plan du site des
    // fiches /biais/ et /techniques/, que WordPress ne connaît pas.
    if (principal && short === 'robots.txt') {
      const origine = await fetch(request);
      if (!origine.ok) return origine;
      let texte = await origine.text();
      const ligne = 'Sitemap: https://psycho-intuition.fr/fiches-sitemap.xml';
      if (!texte.includes('fiches-sitemap.xml')) texte = texte.replace(/\s*$/, '\n') + ligne + '\n';
      return new Response(texte, { headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'public, max-age=3600' } });
    }
    // la page de gestion s'appelle désormais /intention-admin ; l'ancienne adresse y renvoie
    if (principal && short === 'atelier-admin') return Response.redirect(new URL('/intention-admin', request.url).toString(), 301);
    if (principal && (short === 'intention' || short === 'intention-admin' || short === 'tci')) {
      return env.ASSETS.fetch(new Request(new URL('/' + (short === 'intention-admin' ? 'atelier-admin' : short), request.url), request));
    }
    if (principal && url.pathname.startsWith('/assets/intention/')) return env.ASSETS.fetch(request);
    // Les routes /intention* et /tci* (nécessaires pour les liens avec ?univers=…) attrapent aussi
    // d'éventuelles pages WordPress commençant pareil : elles repartent telles quelles vers le site.
    if (principal && !handler && /^\/(intention|tci)/i.test(url.pathname)) return fetch(request);
    // Essai « WordPress en coulisses » : la page d’accueil WordPress, lue en direct et présentée
    // avec le design de Psycho-Intuition (api/vitrine.js). Le site en ligne n’est pas modifié.
    // Page d’accueil de psycho-intuition.fr : nouveau design, contenu de la page WordPress
    // « Accueil (nouvelle version) » (api/accueil-modele.js). Route exacte « / » sans paramètres :
    // avec paramètres (?s=…, ?p=…, aperçus), WordPress répond comme avant. En cas d’échec, WordPress aussi.
    if (principal && url.pathname === '/' && !url.search && (request.method === 'GET' || request.method === 'HEAD')) {
      // Copie gardée en mémoire Cloudflare : servie aussitôt ; au-delà d’une minute, on la sert
      // quand même et on la refait en arrière-plan (personne n’attend WordPress).
      const entetes = { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=0, must-revalidate' };
      const cle = new Request('https://psycho-intuition.fr/__accueil-cache');
      const cache = caches.default;
      const fabriquer = async () => {
        const html = await accueilModele.accueil({ essai: false });
        await cache.put(cle, new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=86400', 'x-fabrique': String(Date.now()) } }));
        return html;
      };
      try {
        const copie = await cache.match(cle);
        let html;
        if (copie) {
          html = await copie.text();
          if (Date.now() - Number(copie.headers.get('x-fabrique') || 0) > 60000) ctx.waitUntil(fabriquer().catch(() => {}));
        } else html = await fabriquer();
        return new Response(request.method === 'HEAD' ? null : html, { headers: entetes });
      } catch (err) {
        return fetch(request);
      }
    }
    // « / » sur le site principal avec paramètres ou en POST : WordPress, comme avant.
    if (principal && url.pathname === '/') return fetch(request);
    // Deuxième essai : la nouvelle page d’accueil, modifiable dans la page WordPress
    // « Accueil (nouvelle version) » (api/accueil-modele.js). /blocs : les blocs à coller dans WordPress.
    // Essai : toutes les pages Kubio avec le nouveau design (api/vitrine-pages.js), sous /essai/<page>/.
    if (principal && (short === 'essai' || short.startsWith('essai/'))) {
      const enTetes = { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex' };
      const slug = short.slice(6);
      if (!slug) return new Response(await vitrinePages.sommaire(), { headers: enTetes });
      const html = await enCache('essai:' + slug, () => vitrinePages.pageVitrine(slug, { essai: true }), ctx);
      if (!html) return Response.redirect('https://psycho-intuition.fr/' + slug + '/', 302);
      return new Response(html, { headers: enTetes });
    }
    // Page Contact (api/contact-page.js) : /contact et /contact/ ; les autres adresses commençant
    // par « contact » (route contact*) repartent vers WordPress.
    if (principal && short === 'contact') {
      return contactMod.contactPage({ method: request.method, query: parse(url.search.slice(1)), body: request.method === 'POST' ? await parseBody(request) : undefined, ip: request.headers.get('cf-connecting-ip') || '', chemin: '/contact/' }, { essai: false });
    }
    if (principal && short.startsWith('contact')) return fetch(request);
    // Essai de la nouvelle page Contact (api/contact-page.js), avant de remplacer /contact/.
    if (principal && short === 'essai-contact') {
      return contactMod.contactPage({ method: request.method, query: parse(url.search.slice(1)), body: request.method === 'POST' ? await parseBody(request) : undefined, ip: request.headers.get('cf-connecting-ip') || '', chemin: '/essai-contact' }, { essai: true });
    }
    if (principal && short === 'essai-accueil-2/blocs') {
      return new Response(accueilModele.pageBlocs(), { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex' } });
    }
    if (principal && short === 'essai-accueil-2') {
      return new Response(await accueilModele.accueil({ essai: true }), { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex' } });
    }
    if (principal && short === 'essai-accueil') {
      const html = await vitrineMod.vitrine('/', { essai: true });
      if (!html) return Response.redirect('https://psycho-intuition.fr/', 302);
      return new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex' } });
    }
    const atelier = short === 'api/qrng' || short === 'atelier-admin/api' || short === 'intention-admin/api' || short === 'intention-journal' || short === 'intention-stats';
    // Sur psycho-intuition.fr, seules /tiktok et /insta arrivent ici : tout autre chemin
    // renvoie vers la page de liens plutôt que vers une page de l'Oracle.
    if (url.hostname !== 'oracle.psycho-intuition.fr' && url.hostname.endsWith('psycho-intuition.fr') && !atelier && !go.SOURCES[short] && !short.startsWith('go/') && short !== 'visites' && short !== 'biais' && !short.startsWith('biais/') && short !== 'techniques' && !short.startsWith('techniques/') && short !== 'fiches-sitemap.xml' && short !== 'en' && !short.startsWith('en/') && short !== 'synchronicites' && !short.startsWith('synchronicites/') && short !== 'scarabee' && !short.startsWith('scarabee/') && !go.COURTES[short]) {
      return Response.redirect('https://oracle.psycho-intuition.fr/liens', 302);
    }
    // Pages vitrines des biais cognitifs : /biais/ et /biais/<nom-du-biais>.
    // Adresses courtes des images (psycho-intuition.fr/avent) : seulement sur le site principal ;
    // sur oracle.psycho-intuition.fr, /avent reste la page du calendrier elle-même.
    if (go.COURTES[short] && url.hostname !== 'oracle.psycho-intuition.fr' && url.hostname.endsWith('psycho-intuition.fr')) {
      return go.short({ method: request.method, ua: request.headers.get('user-agent') || '', court: short, nc }, adaptResponse());
    }
    if (short === 'fiches-sitemap.xml') return fichesSitemap({ method: request.method }, adaptResponse());
    // Le Scarabée, générateur de synchronicités (api/synchro.js). L’ancienne adresse redirige.
    if (principal && (short === 'synchronicites' || short.startsWith('synchronicites/'))) {
      return Response.redirect('https://psycho-intuition.fr/scarabee' + url.pathname.replace(/^\/synchronicites/i, '').replace(/\/$/, '') + url.search, 301);
    }
    if (principal && (short === 'scarabee' || short.startsWith('scarabee/'))) {
      const chemin = url.pathname.replace(/^\/scarabee\/?/i, '').replace(/\/$/, '');
      const icone = /^icone-(180|192|512)\.png$/.exec(chemin);
      if (icone) return env.ASSETS.fetch(new Request(new URL('/assets/synchro/' + chemin, request.url)));
      // Images des messages : vignette Wikimedia Commons servie depuis notre adresse (cache 30 jours).
      const image = /^image\/([a-z0-9-]+)$/.exec(chemin);
      if (image) {
        const im = await synchro.imageDe(image[1]);
        if (!im) return new Response('', { status: 404, headers: { 'Cache-Control': 'no-store' } });
        if (im.local) {
          const f = await env.ASSETS.fetch(new Request(new URL('/assets/synchro/images/' + image[1] + '.jpg', request.url)));
          if (f.ok) return new Response(f.body, { headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'public, max-age=2592000' } });
          return new Response('', { status: 404, headers: { 'Cache-Control': 'no-store' } });
        }
        const r = await fetch(im.url, { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; ImageFetcher/1.0)' }, cf: { cacheEverything: true, cacheTtl: 2592000 } });
        if (!r.ok) return new Response('', { status: 502, headers: { 'Cache-Control': 'no-store' } });
        return new Response(r.body, { headers: { 'Content-Type': r.headers.get('content-type') || 'image/jpeg', 'Cache-Control': 'public, max-age=2592000' } });
      }
      return synchro({ method: request.method, chemin, query: parse(url.search.slice(1)), body: request.method === 'POST' ? await parseBody(request) : undefined }, adaptResponse());
    }
    // Page de test en anglais pour la formation, et sa liste d'attente (api/en-page.js).
    if (principal && (short === 'en' || short.startsWith('en/'))) {
      return enPage({ method: request.method, action: short.slice(2), query: parse(url.search.slice(1)), body: request.method === 'POST' ? await parseBody(request) : undefined, ua: request.headers.get('user-agent') || '', nc }, adaptResponse());
    }
    if (short === 'techniques' || short.startsWith('techniques/')) {
      return techniquesPages({ method: request.method, slug: short.slice(10) }, adaptResponse());
    }
    if (short === 'biais' || short.startsWith('biais/')) {
      return biaisPages({ method: request.method, slug: short.slice(5) }, adaptResponse());
    }
    if (go.SOURCES[short] || short === 'visites' || short === 'liens' || short.startsWith('go/')) {
      const response = adaptResponse();
      const query = parse(url.search.slice(1));
      if (short === 'visites') return go.stats({ method: request.method, query, nc }, response);
      if (short === 'liens') return go.links({ method: request.method, query }, response);
      if (short.startsWith('go/')) return go.click({ method: request.method, ua: request.headers.get('user-agent') || '', dest: short.slice(3), query, nc }, response);
      return go.arrival({ method: request.method, ua: request.headers.get('user-agent') || '', source: short, nc }, response);
    }
    if (!handler) return env.ASSETS.fetch(request);

    // Lien interne vers Psycho-Assistant (voir wrangler.jsonc), utilisé par /api/deck?action=unlock.
    if (env.PSYCHO_ASSISTANT) globalThis.__PSYCHO_ASSISTANT_SERVICE = env.PSYCHO_ASSISTANT;
    const response = adaptResponse();
    let body;
    if ((handler === subscribe || handler === deck || handler === preferences || handler === newsletter || handler === atelierAdmin || handler === atelierJournal || handler === atelierStats) && request.method === 'POST') {
      try {
        body = await parseBody(request);
      } catch {
        return response.status(400).json({ error: 'Corps JSON invalide.' });
      }
    }

    return handler({
      method: request.method,
      headers: { ...Object.fromEntries(request.headers), host: url.host },
      query: parse(url.search.slice(1)),
      body,
    }, response);
  },

  // Tâches planifiées (voir wrangler.jsonc) : remplace cron-job.org. Chaque heure, on appelle
  // l'envoi de l'oracle quotidien, qui ne part qu'à l'heure de Paris prévue et une seule fois
  // par jour.
  async scheduled(controller, env, ctx) {
    ctx.waitUntil((async () => {
      const response = adaptResponse();
      const result = await sendDailyOracle({
        method: 'GET',
        headers: { authorization: 'Bearer ' + (env.CRON_SECRET || process.env.CRON_SECRET || ''), host: 'oracle.psycho-intuition.fr' },
        query: { scheduled: '1' },
      }, response);
      console.log('[tâche planifiée] oracle quotidien', result.status, await result.text());
      try { console.log('[tâche planifiée] synchronicités', JSON.stringify(await synchro.tic())); } catch (err) { console.log('[tâche planifiée] synchronicités : erreur', err.message); }
    })());
  },
};
