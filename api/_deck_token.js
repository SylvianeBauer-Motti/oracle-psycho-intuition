// api/_deck_token.js — vérifie le lien signé envoyé par Psycho-Assistant (voir
// biais-cognitifs-db/psycho-assistant/api/oracle-link.js) pour ouvrir « Mon jeu de l'Oracle ».
// Jeton = base64url(JSON {v, exp}) + "." + base64url(HMAC-SHA256(payload, ORACLE_DECK_SECRET)).

const crypto = require('node:crypto');

function b64url(buf) {
  return Buffer.from(buf).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

// Renvoie { ok: true } ou { ok: false, reason: 'missing' | 'invalid' | 'expired' | 'disabled' }.
function verifyDeckToken(token, secret = process.env.ORACLE_DECK_SECRET, nowSec = Math.floor(Date.now() / 1000)) {
  if (!secret) return { ok: false, reason: 'disabled' };
  if (!token || typeof token !== 'string') return { ok: false, reason: 'missing' };
  const parts = token.split('.');
  if (parts.length !== 2) return { ok: false, reason: 'invalid' };
  const [payload, sig] = parts;
  const expected = b64url(crypto.createHmac('sha256', secret).update(payload).digest());
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return { ok: false, reason: 'invalid' };
  let data;
  try {
    data = JSON.parse(Buffer.from(payload.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8'));
  } catch {
    return { ok: false, reason: 'invalid' };
  }
  if (!data || typeof data.exp !== 'number') return { ok: false, reason: 'invalid' };
  if (data.exp < nowSec) return { ok: false, reason: 'expired' };
  return { ok: true };
}

module.exports = { verifyDeckToken };
