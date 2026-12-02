import { copyFile, cp, mkdir, rm } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const dist = new URL('dist/', root);

await rm(dist, { recursive: true, force: true });
await mkdir(dist, { recursive: true });
await copyFile(new URL('index.html', root), new URL('index.html', dist));
// Même page en mode « Mon jeu de l'Oracle » (choix libre des cartes) : le script de la page
// détecte le chemin /jeu et bascule d'interface.
await copyFile(new URL('index.html', root), new URL('jeu.html', dist));
await copyFile(new URL('manifest.json', root), new URL('manifest.json', dist));
// « Le calendrier de l'avant-après » (page /avent).
await copyFile(new URL('avent.html', root), new URL('avent.html', dist));
await cp(new URL('assets/', root), new URL('assets/', dist), { recursive: true });
