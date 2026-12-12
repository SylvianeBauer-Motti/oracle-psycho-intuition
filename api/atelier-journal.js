// Journal de l'Atelier d'intention, sauvegardé avec le code d'accès : la personne retrouve ses
// séances et son hypothèse sur tous ses appareils (navigateur, appli installée, ordinateur).
//   GET  /intention-journal?code=X           → { journal: [séances], hypothese }
//   POST /intention-journal { code, journal, hypothese } → fusionne et renvoie le tout
// Les séances sont fusionnées par date (jamais d'effacement depuis un appareil) ; l'hypothèse la
// plus récente l'emporte. Sans code valable, rien n'est stocké : le journal reste sur l'appareil.
const atelier = require('./_atelier.js');
const { Redis } = require('@upstash/redis');

const redis = new Redis({ url: process.env.KV_REST_API_URL, token: process.env.KV_REST_API_TOKEN });
const MAX = 1000;
const cle = (code) => 'atelier_journal:' + code;

function fusionner(a, b) {
  const parDate = new Map();
  for (const s of [...(a || []), ...(b || [])]) if (s && typeof s.date === 'string' && !parDate.has(s.date)) parDate.set(s.date, s);
  return [...parDate.values()].sort((x, y) => x.date.localeCompare(y.date)).slice(-MAX);
}
const plusRecente = (x, y) => (!x ? y : !y ? x : String(y.depuis || '') > String(x.depuis || '') ? y : x);

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const ip = req.headers['cf-connecting-ip'] || 'inconnue';
  if (!(await atelier.sousLimite('journal:' + ip, 240, 3600))) return res.status(429).json({ error: 'trop' });
  const code = atelier.normaliser(req.method === 'POST' ? (req.body || {}).code : req.query.code);
  const rec = code ? await atelier.lireCode(code) : null;
  if (!rec || !rec.actif) return res.status(404).json({ error: 'code' });
  const stocke = (await redis.get(cle(rec.code))) || { journal: [], hypothese: null };
  if (req.method === 'GET') return res.status(200).json(stocke);
  if (req.method !== 'POST') return res.status(405).json({ error: 'Méthode non autorisée.' });
  const b = req.body || {};
  if (b.journal != null && !Array.isArray(b.journal)) return res.status(400).json({ error: 'journal' });
  const suivant = { journal: fusionner(stocke.journal, b.journal), hypothese: b.hypothese === undefined ? stocke.hypothese : plusRecente(stocke.hypothese, b.hypothese) };
  if (JSON.stringify(suivant).length > 900000) return res.status(413).json({ error: 'trop_gros' });
  await redis.set(cle(rec.code), suivant);
  return res.status(200).json(suivant);
};
