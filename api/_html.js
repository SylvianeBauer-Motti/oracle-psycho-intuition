// Petit analyseur HTML (sans dépendance) : transforme une page en arbre de nœuds
// { tag, attrs, children } / { text }. Suffisant pour lire les pages WordPress (Kubio).
const VIDES = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);
const BRUTS = new Set(['script', 'style', 'textarea', 'title']);

function attributs(s) {
  const a = {};
  const re = /([^\s=\/>"']+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g;
  let m;
  while ((m = re.exec(s))) a[m[1].toLowerCase()] = decode(m[2] ?? m[3] ?? m[4] ?? '');
  return a;
}

const ENTITES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', hellip: '…', rsquo: '’', lsquo: '‘', laquo: '«', raquo: '»', ldquo: '“', rdquo: '”', ndash: '–', mdash: '—', eacute: 'é', egrave: 'è', agrave: 'à', ccedil: 'ç', copy: '©', reg: '®' };
function decode(s) {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (t, e) => {
    if (e[0] === '#') { const n = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10); return Number.isFinite(n) ? String.fromCodePoint(n) : t; }
    return ENTITES[e.toLowerCase()] ?? t;
  });
}

function analyser(html) {
  const racine = { tag: '#racine', attrs: {}, children: [] };
  const pile = [racine];
  const re = /<!--[\s\S]*?-->|<!\[CDATA\[[\s\S]*?\]\]>|<![^>]*>|<\/\s*([a-zA-Z][\w:-]*)\s*>|<([a-zA-Z][\w:-]*)((?:[^>"']|"[^"]*"|'[^']*')*)>|[^<]+|</g;
  let m;
  while ((m = re.exec(html))) {
    const t = m[0];
    const haut = pile[pile.length - 1];
    if (m[2]) {
      const tag = m[2].toLowerCase();
      const n = { tag, attrs: attributs(m[3] || ''), children: [], parent: haut };
      haut.children.push(n);
      if (BRUTS.has(tag)) {
        const fin = html.toLowerCase().indexOf('</' + tag, re.lastIndex);
        const contenu = html.slice(re.lastIndex, fin < 0 ? html.length : fin);
        n.children.push({ text: contenu, brut: true });
        re.lastIndex = fin < 0 ? html.length : html.indexOf('>', fin) + 1;
      } else if (!VIDES.has(tag) && !/\/\s*$/.test(m[3] || '')) pile.push(n);
    } else if (m[1]) {
      const tag = m[1].toLowerCase();
      for (let i = pile.length - 1; i > 0; i--) if (pile[i].tag === tag) { pile.length = i; break; }
    } else if (t[0] !== '<' || t === '<') {
      haut.children.push({ text: decode(t), parent: haut });
    }
  }
  return racine;
}

function* parcourir(n) {
  yield n;
  if (n.children) for (const c of n.children) yield* parcourir(c);
}
const classes = (n) => (n.attrs && n.attrs.class ? n.attrs.class.split(/\s+/) : []);
const aClasse = (n, c) => classes(n).includes(c);
const trouver = (n, f) => { for (const x of parcourir(n)) if (x.tag && f(x)) return x; return null; };
const tous = (n, f) => { const r = []; for (const x of parcourir(n)) if (x.tag && f(x)) r.push(x); return r; };
const texte = (n) => { let s = ''; for (const x of parcourir(n)) if (x.text != null && !x.brut) s += x.text; return s; };

module.exports = { analyser, parcourir, classes, aClasse, trouver, tous, texte, decode };
