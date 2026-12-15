// Recherche plein texte. Partie commune (archives et fenêtre) : texte comparable, index search.xml, teinte du bout de dos.
// Puis la fenêtre de recherche (loupe de l'en-tête, Ctrl+K ou Cmd+K) : rien n'est chargé avant la première ouverture.
// Chargé en defer sur toutes les pages (layout.ejs) ; archive.js l'utilise après DOMContentLoaded.

// Texte comparable : sans casse ni accents.
const norm = s => String(s || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
// Même chose, à longueur égale (texte NFC) : une position dans le texte comparable est la même dans l'original (extraits, surlignage).
const fold = s => {
  const n = norm(s);
  return n.length === s.length ? n : [...s].map(c => { const x = norm(c); return x.length === c.length ? x : c; }).join('');
};

// Texte des articles (search.xml, hexo-generator-searchdb), chargé une seule fois pour toute la page.
// Promesse d'une Map url -> { text : texte brut, low : fold(text) }. Échec : Map vide, nouvel essai au prochain appel.
let fullText = null;
function searchIndex(src) {
  return fullText ||= fetch(src).then(r => r.ok ? r.text() : Promise.reject(r.status)).then(xml => {
    const map = new Map(), dp = new DOMParser();
    for (const en of dp.parseFromString(xml, 'application/xml').querySelectorAll('entry')) {
      const url = en.querySelector('url'), content = en.querySelector('content');
      if (!url || !content) continue;
      // Fin de bloc = espace, autres balises retirées (pas d'espace avant une virgule après un lien), puis entités décodées par le parseur HTML.
      const html = content.textContent.replace(/<br\s*\/?>|<\/(p|li|h\d|div|blockquote|pre|td|th|tr|figcaption)>/gi, ' ').replace(/<[^>]+>/g, '');
      const text = dp.parseFromString(html, 'text/html').body.textContent.replace(/\s+/g, ' ').trim().normalize('NFC');
      map.set(url.textContent.trim(), { text, low: fold(text) });
    }
    return map;
  }).catch(() => { fullText = null; return new Map(); });
}

// Teinte du bout de dos : couleur de la palette de sa matière (tint.js), choisie par la série ou l'adresse. Même calcul pour le registre.
const bitStyle = b => {
  const pal = palOf(b.material), ci = hash(b.series || b.url) % pal.length;
  return '--c:' + pal[ci] + (b.material === 'cloth' ? ';--s1:' + pal[(ci + 2) % pal.length] + ';--s2:' + pal[(ci + 3) % pal.length] : '');
};

// ---------------------------------------------------------------------------------------------
// Fenêtre de recherche (_partial/search.ejs).
(() => {
  const dlg = document.getElementById('finder');
  if (!dlg) return;
  const q = document.getElementById('fd-q'), list = document.getElementById('fd-list'), count = document.getElementById('fd-n');
  const T = dlg.dataset;
  let books = null, ready = null, from = null, hits = [], active = -1, typeT = 0;

  // Date d'un seul tenant (espaces insécables) : la méta ne coupe pas au milieu.
  const dateText = b => new Date(b.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).replace(/ /g, '\u00a0');
  const script = src => new Promise(ok => { const s = document.createElement('script'); s.src = src; s.onload = s.onerror = ok; document.head.append(s); });

  // Première ouverture : fiches des livres (books.json), texte (search.xml) et palettes (tint.js, absent des pages simples), en parallèle.
  function load() {
    return ready ||= Promise.all([
      fetch(T.books).then(r => r.ok ? r.json() : Promise.reject(r.status)),
      searchIndex(T.index),
      typeof palOf === 'function' || script(T.tint)
    ]).then(([list, full]) => {
      books = list.map(b => {
        const title = b.title.normalize('NFC'), f = full.get(b.url) || { text: '', low: '' };
        return { ...b, title, tLow: fold(title), text: f.text, low: f.low, style: bitStyle(b) };
      });
      run();
    }).catch(() => { ready = null; });
  }

  function open() {
    if (dlg.open) { q.focus(); q.select(); return; }
    if (document.querySelector('dialog[open]')) return; // visionneuse d'images ouverte
    from = document.activeElement;
    dlg.showModal();
    q.focus();
    q.select();
    load();
  }
  const close = () => dlg.close();

  // Occurrences de t dans s.
  const hitsIn = (s, t) => { let n = 0; for (let i = s.indexOf(t); i >= 0; i = s.indexOf(t, i + t.length)) n++; return n; };

  // Texte avec les mots trouvés dans <mark> (nœuds texte : rien n'est interprété comme HTML).
  function marked(el, text, low, terms) {
    const r = [];
    for (const t of terms) for (let i = low.indexOf(t); i >= 0; i = low.indexOf(t, i + t.length)) r.push([i, i + t.length]);
    r.sort((a, b) => a[0] - b[0]);
    let at = 0;
    for (const [s, e] of r) {
      if (e <= at) continue;
      el.append(text.slice(at, Math.max(s, at)));
      el.appendChild(document.createElement('mark')).textContent = text.slice(Math.max(s, at), e);
      at = e;
    }
    el.append(text.slice(at));
    return el;
  }

  // Un ou deux extraits autour des premières occurrences (deux par mot au plus), sans chevauchement, coupés entre deux mots.
  function snippets(b, terms) {
    const len = b.text.length, out = [];
    const at = terms.flatMap(t => { const i = b.low.indexOf(t); return i < 0 ? [] : [i, b.low.indexOf(t, i + t.length)]; }).filter(i => i >= 0).sort((x, y) => x - y);
    for (const i of at) {
      if (out.length === 2) break;
      const prev = out.length ? out[out.length - 1][1] : 0;
      if (i < prev) continue;
      let s = Math.max(prev, i - 60), e = Math.min(len, i + 140);
      const sp = b.text.indexOf(' ', s), ep = b.text.lastIndexOf(' ', e);
      if (s && sp >= 0 && sp < i) s = sp + 1;
      if (e < len && ep > i) e = ep;
      out.push([s, e]);
    }
    return out.map(([s, e]) => [(s ? '…' : '') + b.text.slice(s, e) + (e < len ? '…' : ''), (s ? '…' : '') + b.low.slice(s, e) + (e < len ? '…' : '')]);
  }

  // Tous les mots requis (titre ou texte). Ordre : mots trouvés dans le titre, puis nombre d'occurrences, puis date (récent d'abord).
  function run() {
    const terms = norm(q.value).split(/\s+/).filter(Boolean);
    if (!books) return; // pas encore chargé : load() relance la recherche
    hits = !terms.length ? [] : books
      .filter(b => terms.every(t => b.tLow.includes(t) || b.low.includes(t)))
      .map(b => ({ b, inTitle: terms.filter(t => b.tLow.includes(t)).length, n: terms.reduce((n, t) => n + hitsIn(b.tLow, t) + hitsIn(b.low, t), 0) }))
      .sort((x, y) => y.inTitle - x.inTitle || y.n - x.n || y.b.date.localeCompare(x.b.date))
      .map(h => h.b);
    list.textContent = '';
    hits.forEach((b, i) => {
      const li = list.appendChild(document.createElement('li'));
      li.setAttribute('role', 'none');
      li.innerHTML = '<a role="option" tabindex="-1" aria-selected="false"><span class="bit" aria-hidden="true"></span><span class="fd-t"></span><span class="fd-m"></span></a>';
      const a = li.firstChild;
      a.id = 'fd-' + i;
      a.href = b.url;
      a.firstChild.className = 'bit m-' + b.material;
      a.firstChild.setAttribute('style', b.style);
      marked(a.querySelector('.fd-t'), b.title, b.tLow, terms);
      a.querySelector('.fd-m').textContent = [b.shelf, b.series && b.series + ', ' + T.vol + ' ' + b.volume, dateText(b)].filter(Boolean).join(' · ');
      for (const [text, low] of snippets(b, terms)) {
        const x = a.appendChild(document.createElement('span'));
        x.className = 'fd-x';
        marked(x, text, low, terms);
      }
    });
    list.hidden = !hits.length;
    q.setAttribute('aria-expanded', String(hits.length > 0));
    count.textContent = !terms.length ? '' : hits.length ? (hits.length > 1 ? T.other : T.one).replace(/\d+/, hits.length) : T.none;
    pick(hits.length ? 0 : -1);
  }

  // Ligne active (aria-activedescendant : le focus reste dans le champ), rendue visible dans la liste.
  function pick(i) {
    const opts = list.querySelectorAll('[role=option]');
    if (opts[active]) opts[active].setAttribute('aria-selected', 'false');
    active = i;
    if (opts[i]) {
      opts[i].setAttribute('aria-selected', 'true');
      q.setAttribute('aria-activedescendant', opts[i].id);
      opts[i].scrollIntoView({ block: 'nearest' });
    } else q.removeAttribute('aria-activedescendant');
  }

  q.addEventListener('input', () => { clearTimeout(typeT); typeT = setTimeout(() => { typeT = 0; run(); }, 80); });
  // Touches du champ. stopPropagation : le livre, l'étagère et les archives ne voient pas ces touches.
  q.addEventListener('keydown', e => {
    const k = e.key;
    if (k === 'ArrowDown' || k === 'ArrowUp') {
      if (hits.length) pick(Math.min(hits.length - 1, Math.max(0, active + (k === 'ArrowDown' ? 1 : -1))));
    } else if (k === 'Enter') {
      if (e.isComposing) return;
      if (typeT) { clearTimeout(typeT); typeT = 0; run(); } // frappe récente pas encore cherchée
      if (hits[active]) location.assign(hits[active].url);
    } else if (k === 'Escape') close(); // le champ search viderait le texte au lieu de fermer
    else return;
    e.preventDefault();
    e.stopPropagation();
  });
  // Clic sur le fond (hors de la feuille) : fermeture. Clic sur la feuille hors d'un lien : le focus revient au champ.
  dlg.addEventListener('click', e => {
    if (e.target === dlg) close();
    else if (!e.target.closest('a')) q.focus();
  });
  // Fermeture (Échap, fond, navigation) : le focus revient à l'élément d'origine.
  dlg.addEventListener('close', () => { if (from && from.isConnected) from.focus({ preventScroll: true }); });

  document.getElementById('find').addEventListener('click', open);
  addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'k') { e.preventDefault(); open(); }
  });
})();
