// Code commun des livres (accueil, rayons, archives) : palettes, dos de livre, rayon, fiche (etiquette nouee), meuble (selection, placement, clavier).
// Charge avant shelf.js ou archive.js. Donnees : #books (helper books_json), textes dans ses attributs data-*.

// Palettes, hash, cases et choix de teinte : tint.js (charge dans <head>).
// Bambou : paille, miel, ambre, vert-gris.
const BAMBOO = ['#d2b276', '#c39454', '#dcc38c', '#b9ae80', '#b98b4c', '#cdb07a'];
const HOVER = 70; // arret du pointeur avant selection (ms)
const motionOK = !matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (v, lo, hi) => Math.min(Math.max(v, lo), hi);
const rem = () => parseFloat(getComputedStyle(document.documentElement).fontSize) / 10;

const BOOKS = JSON.parse(document.getElementById('books').textContent);
const TXT = document.getElementById('books').dataset;
const dateText = p => new Date(p.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const serText = p => p.series ? p.series + ', ' + TXT.vol + ' ' + p.volume : '';

// Chaque chaume a sa teinte et ses noeuds.
let culmN = 0;
function culm(el) {
  const k = culmN++;
  el.style.cssText += ';--bc:' + BAMBOO[(k * 4 + 1) % BAMBOO.length] + ';--p:' + (15 + (k * 7) % 6) + 'rem;--o:' + ((k * 5) % 11) + 'rem';
  return el;
}
// Traverse du meuble.
function rail(cls) {
  const r = culm(document.createElement('div'));
  r.className = 'rail' + (cls ? ' ' + cls : '');
  r.setAttribute('aria-hidden', 'true');
  r.innerHTML = '<span class="lash l"></span><span class="lash r"></span>';
  return r;
}

// Image chargee : logo et illustration en contain sur papier, photo en cover centre, image tres haute en cover ancree en haut.
function kind(im) {
  const r = im.naturalWidth / im.naturalHeight;
  return /logo|wordmark/i.test(im.src) ? 'logo' : r < .5 ? 'tall' : /\.jpe?g$/i.test(im.src) ? 'photo' : 'wide';
}
// Titre de couverture : partie principale et sous-titre (parentheses finales, sinon apres « : », sinon apres « - » entoure d'espaces).
function splitTitle(t) {
  const m = /^(.+?)\s*\(([^()]+)\)$/.exec(t) || /^(.+?):\s+(.+)$/.exec(t) || /^(.+?)\s+[-\u2013]\s+(.+)$/.exec(t);
  return m ? [m[1], m[2]] : [t, ''];
}
// Le titre tient sur la couverture sans coupe : sa taille baisse par pas (jusqu'a 55 %, jamais sous 12 px), puis l'image (jusqu'a la moitie).
// Appele a l'affichage et au redimensionnement de la couverture (ResizeObserver), au chargement de l'image et des polices.
function fitCover(c) {
  const ct = c.querySelector('.ct'), cp = c.querySelector('.cpic:not([hidden])'), im = cp && cp.firstChild;
  ct.style.fontSize = '';
  if (im) im.style.height = '';
  if (!c.clientHeight) return;
  const cs = getComputedStyle(c), room = c.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
  const fs = parseFloat(getComputedStyle(ct).fontSize), min = Math.max(fs * .55, 12), ih = im ? im.offsetHeight : 0;
  const fits = () => ct.scrollWidth <= ct.clientWidth + 1 && ct.offsetHeight + (cp ? cp.offsetHeight + parseFloat(cs.rowGap) : 0) <= room;
  for (let f = fs; !fits() && f > min; ) { f = Math.max(min, f * .94); ct.style.fontSize = f + 'px'; }
  for (let s = 1; im && !fits() && s > .5; ) { s -= .1; im.style.height = ih * s + 'px'; }
}
const fitObs = new ResizeObserver(es => { for (const e of es) fitCover(e.target); });
document.fonts.ready.then(() => document.querySelectorAll('.cover').forEach(fitCover));

// Couverture de face (pupitre, vue Covers) : image sur papier si l'article en a une, puis le titre.
function coverInner(a, p) {
  a.innerHTML = '<span class="cover"><span class="cpic" hidden><img alt="" /></span><span class="ct"></span></span>';
  const c = a.firstChild, ct = c.lastChild, [main, sub] = splitTitle(p.title);
  ct.textContent = main;
  if (sub) ct.appendChild(document.createElement('small')).textContent = sub;
  fitObs.observe(c);
  if (p.image) {
    const cp = a.querySelector('.cpic'), im = cp.firstChild;
    // Le genre d'image depend de ses proportions : connues au chargement.
    im.addEventListener('load', () => { cp.className = 'cpic ' + kind(im); cp.hidden = false; fitCover(c); }, { once: true });
    a.dataset.cover = p.image.src;
    near.observe(a);
  }
}
// Image de couverture chargée seulement quand la couverture approche de l'écran (vue Covers : 18 images, plus de 3 Mo).
const near = new IntersectionObserver(es => {
  for (const e of es) if (e.isIntersecting) { near.unobserve(e.target); e.target.querySelector('.cpic img').src = e.target.dataset.cover; }
}, { rootMargin: '600px' });

// Un livre. Teinte et hauteur viennent de la serie si elle existe, sinon du slug. Tailles en dixiemes de rem.
function makeBook(p, material, pal, ci) {
  const hk = hash(p.series || p.url);
  const w = Math.round((22 + p.minutes * 4.2) * .85);
  const h = 182 + hk % 40;
  const a = document.createElement('a');
  a.className = 'book';
  a.href = p.url;
  a.setAttribute('aria-label', p.title);
  a.tabIndex = -1;
  let vars = '--w:' + w + ';--h:' + h + ';--c:' + pal[ci] +
    ';--len:' + Math.round(70 + (h - 182) / 39 * 24) + ';--mh:' + Math.round(14 + w * .43) + ';--ml:' + (hk % 12);
  if (material === 'cloth') vars += ';--s1:' + pal[(ci + 2) % pal.length] + ';--s2:' + pal[(ci + 3) % pal.length];
  a.setAttribute('style', vars);
  a.post = p;
  return a;
}

// Dos sur le rayon : tome, titre court, signet pour les articles recents.
function shelfBook(p, material, pal, ci, newLimit) {
  const a = makeBook(p, material, pal, ci);
  a.innerHTML = '<span class="lift"><span class="v"><span class="pages"></span><span class="spine"></span></span></span>';
  const spine = a.querySelector('.spine');
  if (p.volume) {
    const v = document.createElement('span');
    v.className = 'vol';
    v.innerHTML = '<b></b>';
    v.firstChild.textContent = p.volume;
    spine.append(v);
  }
  const t = document.createElement('span');
  t.className = 't';
  t.textContent = p.spine;
  spine.append(t);
  if (Date.parse(p.date) >= newLimit) a.querySelector('.v').insertAdjacentHTML('beforeend', '<span class="rib"></span>');
  return a;
}

// Livres d'un rayon groupes par serie (une serie prend la place de son premier tome), un <li> par groupe.
// swap(p, ci) peut remplacer un dos par un autre element (le trou du livre sorti sur le pupitre).
// Renvoie [{ li, books, w }] : w = largeur du groupe en dixiemes de rem.
function shelfSets(list, material, newLimit, swap) {
  const pal = palOf(material);
  return tintGroups(list, pal).map(({ g, ci }) => {
    const li = document.createElement('li');
    if (g[0].series) li.className = 'set';
    const books = [];
    let w = 0;
    for (const p of g) {
      const a = (swap && swap(p, ci)) || shelfBook(p, material, pal, ci, newLimit);
      if (a.classList.contains('book')) books.push(a);
      w += parseFloat(a.style.getPropertyValue('--w')) + 2;
      li.append(a);
    }
    return { li, books, w };
  });
}

// Fiche (_partial/card.ejs) : etiquette en papier Antemoro, oeillet et fil de raphia.
const card = document.getElementById('card');
const pic = card.querySelector('.pic');
const img = pic.querySelector('img');
// Oeillet de l'etiquette. archive.js le place aussi (nom garde) : style.left = centre de l'oeillet.
const arrow = card.querySelector('.eye');
// L'image de la fiche apparait une fois chargee (proportions connues).
function fitImage(im) {
  pic.hidden = true;
  if (!im) { img.removeAttribute('src'); return; }
  if (img.getAttribute('src') !== im.src) img.src = im.src;
  else if (img.complete && img.naturalWidth) showPic();
}
function showPic() {
  pic.className = 'pic ' + kind(img);
  pic.hidden = false;
}
img.addEventListener('load', showPic);
// c : couleur de la reliure (teinte du papier). Sans c, celle des archives (p.style, archive.js).
function fill(p, c) {
  card.style.setProperty('--bk', c || (/--c:([^;]+)/.exec(p.style || '') || [])[1] || '');
  fitImage(p.image);
  card.querySelector('h3').textContent = p.title;
  card.querySelector('.when').textContent = p.minutes + ' ' + TXT.min + ' · ' + dateText(p);
  card.querySelector('.ser').textContent = serText(p);
  card.querySelector('.ex').textContent = p.excerpt;
  card.querySelector('.read').href = p.url;
}

// Meuble : selection d'un livre, fiche flottante (ou dans la pile en mobile), survol, tactile, clavier.
// o.levels() : livres par niveau, dans l'ordre de lecture ; o.desk / o.deskSec : livre du pupitre et sa section (accueil) ;
// o.first : livre qui porte la selection au chargement.
function bookcase(o) {
  const LIFT = 10, GAP = 20, GRACE = 250; // montee du livre, ecart fiche-livre, delai avant masquage (ms)
  const EYE = 15, EDGE = 26, KNOT = 6; // oeillet : distance au bord, au coin ; le fil entre de KNOT dans le livre (memes unites)
  const mq = matchMedia('(min-width: 720px)'); // fiche flottante (sinon dans la pile)
  const head = document.getElementById('head');
  // Ecran large : la page ne defile pas, main defile (cadre commun). La fiche vit dans main : elle defile avec les livres.
  const main = document.querySelector('body > main');
  const slot = document.createElement('div'); // receptacle de la fiche en mobile
  slot.className = 'slot';
  let sel = null, shown = false, touch = false, hideT = 0, hoverT = 0;

  // Selection : classe on, roving tabindex, fiche remplie, placee et montree.
  function select(book, focus) {
    clearTimeout(hideT);
    if (sel) { sel.classList.remove('on'); sel.tabIndex = -1; }
    sel = book;
    book.classList.add('on');
    book.tabIndex = 0;
    shown = true;
    fill(book.post, book.style.getPropertyValue('--c'));
    if (focus) book.focus({ preventScroll: true });
    if (mq.matches) {
      if (card.parentNode !== main) { slot.remove(); main.append(card); }
      const s = focus ? targetScroll() : main.scrollTop;
      place(s);
      if (s !== main.scrollTop) main.scrollTo({ top: s, behavior: motionOK ? 'smooth' : 'auto' });
    } else {
      (book === o.desk ? o.deskSec : book).after(slot);
      slot.append(card);
      card.className = 'card at-top';
      card.style.left = card.style.top = '';
      // Fil court, vertical (longueur et angle par defaut du CSS), au-dessus du livre.
      arrow.style.cssText = 'left:' + (book === o.desk ? card.offsetWidth / 2 : book.offsetLeft + 24) + 'px';
      if (focus) {
        const top = card.getBoundingClientRect().top - 12, bottom = book.getBoundingClientRect().bottom + 12;
        const d = top < 0 ? top : bottom > innerHeight ? bottom - innerHeight : 0;
        if (d) scrollBy({ top: d, behavior: motionOK ? 'smooth' : 'auto' });
      }
    }
    card.classList.add('show');
  }

  // Fiche cachee ; la selection (tabindex) reste.
  function hide() {
    clearTimeout(hideT);
    clearTimeout(hoverT);
    if (!shown) return;
    shown = false;
    card.classList.remove('show');
    if (sel) sel.classList.remove('on');
    if (!mq.matches) slot.remove();
  }
  const armHide = () => { clearTimeout(hideT); hideT = setTimeout(hide, GRACE); };

  // Defilement minimal de main pour voir le livre et la fiche au-dessus (rien si main ne defile pas : accueil en ecran large).
  function targetScroll() {
    const st = main.scrollTop;
    if (getComputedStyle(main).overflowY === 'visible') return st;
    const r = sel.getBoundingClientRect(), m = main.getBoundingClientRect(), u = rem();
    const bt = r.top - m.top + st - LIFT * u, bb = r.bottom - m.top + st;
    let s = st;
    if (bt - GAP * u - card.offsetHeight - 12 < s) s = bt - GAP * u - card.offsetHeight - 12;
    if (bb + 24 > s + main.clientHeight) s = bb + 24 - main.clientHeight;
    return clamp(Math.round(s), 0, main.scrollHeight - main.clientHeight);
  }

  // Placement pour un defilement s de main : au-dessus du livre, sinon a cote, sinon dessous ; toujours entre l'en-tete et le plancher.
  // Calcul dans la fenetre, puis coordonnees dans main (position: relative).
  function place(s = main.scrollTop) {
    if (!mq.matches || !sel || !shown) return;
    const u = rem(), gap = GAP * u;
    const r = sel.getBoundingClientRect(), m = main.getBoundingClientRect(), dy = s - main.scrollTop;
    const top = r.top - dy - (sel === o.desk ? 0 : LIFT * u), bottom = r.bottom - dy, cx = r.left + r.width / 2;
    const cw = card.offsetWidth, ch = card.offsetHeight;
    const vw = document.documentElement.clientWidth, vh = Math.min(innerHeight, m.bottom); // bas : le plancher
    const minTop = Math.max(12, head.getBoundingClientRect().bottom + 8);
    let x, y, side, ex, ey, ax, ay;
    if (top - gap - ch >= minTop) side = 'top';
    else if (r.right + gap + cw <= vw - 16) side = 'right';
    else if (r.left - gap - cw >= 16) side = 'left';
    else side = 'bottom';
    if (side === 'top' || side === 'bottom') {
      y = side === 'top' ? top - gap - ch : Math.min(bottom + gap, vh - ch - 16);
      x = clamp(cx - cw / 2, 16, vw - cw - 16);
      ax = cx;
      ay = side === 'top' ? top + KNOT * u : bottom - (sel === o.desk ? 0 : LIFT * u) - KNOT * u;
      ex = clamp(ax - x, EDGE * u, cw - EDGE * u);
      ey = side === 'top' ? ch - EYE * u : EYE * u;
    } else {
      x = side === 'right' ? r.right + gap : r.left - gap - cw;
      ay = top + Math.min(r.height / 2, 60);
      y = clamp(ay - ch / 2, minTop, Math.max(minTop, vh - ch - 16));
      ax = side === 'right' ? r.right - KNOT * u : r.left + KNOT * u;
      ey = clamp(ay - y, EDGE * u, ch - EDGE * u);
      ex = side === 'right' ? EYE * u : cw - EYE * u;
    }
    // Oeillet a (ex, ey) dans la fiche ; le fil va jusqu'au point (ax, ay) du livre.
    const tx = ax - x - ex, ty = ay - y - ey;
    arrow.style.cssText = 'left:' + ex + 'px;top:' + ey + 'px;--len:' + Math.hypot(tx, ty) + 'px;--ang:' + Math.atan2(ty, tx) + 'rad';
    card.className = 'card show at-' + side;
    card.style.left = Math.round(x - m.left + main.scrollLeft) + 'px';
    card.style.top = Math.round(y - m.top + s) + 'px';
  }

  addEventListener('resize', () => place());
  mq.addEventListener('change', () => { if (sel && shown) select(sel, false); else slot.remove(); });
  document.fonts.ready.then(() => place());
  img.addEventListener('load', () => place());

  // Souris : survol (apres un court arret) = selection ; quitter le livre et la fiche = fiche cachee apres un delai.
  // Tactile : premier appui = selection, second = ouverture.
  for (const a of o.levels().flat()) {
    a.addEventListener('pointerenter', e => {
      if (e.pointerType !== 'mouse') return;
      clearTimeout(hideT);
      clearTimeout(hoverT);
      hoverT = setTimeout(() => { if (sel !== a || !shown) select(a, false); }, sel === a ? 0 : HOVER);
    });
    a.addEventListener('pointerleave', e => {
      if (e.pointerType !== 'mouse') return;
      clearTimeout(hoverT);
      armHide();
    });
    a.addEventListener('pointerdown', e => { touch = e.pointerType !== 'mouse'; });
    a.addEventListener('click', e => {
      if (touch && (sel !== a || !shown)) { e.preventDefault(); select(a, false); }
      touch = false;
    });
    // Focus clavier (Tab) sur le livre : la fiche apparait.
    a.addEventListener('focusin', () => { if (sel !== a || !shown) select(a, false); });
  }
  card.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') { clearTimeout(hideT); clearTimeout(hoverT); } });
  card.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') armHide(); });

  // Livre ouvert (clic sur le livre ou sur « Read », Enter) : sa teinte part avec lui, car elle depend de ses voisins sur ce meuble.
  // L'article la reprend pour son signet et sa couverture s'il vient de cette page (post.ejs).
  function keep(b) {
    try { sessionStorage.setItem('dr-tint', JSON.stringify({ u: b.getAttribute('href'), c: b.style.getPropertyValue('--c') })); } catch (e) {}
  }
  document.addEventListener('click', e => {
    const a = !e.defaultPrevented && e.target.closest && e.target.closest('.book, #card .read');
    if (a) keep(a.classList.contains('book') ? a : sel);
  });

  // Appui ou clic hors des livres et de la fiche : fiche cachee.
  document.addEventListener('pointerdown', e => { if (!e.target.closest('.book, #card')) hide(); });
  // Focus sorti des livres et de la fiche : fiche cachee (pas quand la fenetre perd le focus).
  document.addEventListener('focusout', e => {
    if (!e.target.closest || !e.target.closest('.book, #card')) return;
    if (e.relatedTarget && e.relatedTarget.closest('.book, #card')) return;
    setTimeout(() => {
      const act = document.activeElement;
      if (document.hasFocus() && !(act && act.closest && act.closest('.book, #card'))) hide();
    });
  });

  // Livre du niveau voisin dont le centre horizontal est le plus proche.
  function nearest(row) {
    if (!row) return null;
    const r = sel.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    let best = null, bd = Infinity;
    for (const b of row) {
      const rb = b.getBoundingClientRect();
      const d = Math.abs(rb.left + rb.width / 2 - cx);
      if (d < bd) { bd = d; best = b; }
    }
    return best;
  }

  // Clavier : h/l ou fleches gauche/droite le long du niveau, j/k ou haut/bas entre niveaux, Enter/o ouvre, Escape cache la fiche.
  document.addEventListener('keydown', e => {
    if (document.querySelector('dialog[open]')) return; // fenêtre de recherche ouverte : ses touches seulement
    if (e.key === 'Escape') { hide(); return; }
    if (e.ctrlKey || e.altKey || e.metaKey) return;
    const t = e.target;
    if (t.closest && t.closest('input, textarea, select, button, .bar, .foot, .shelf h2, .props, .crumb')) return;
    if (!sel) return;
    const k = e.key;
    if (k === 'Enter' || k === 'o') {
      if ((t.closest && t.closest('#card')) || (!shown && t !== sel)) return;
      e.preventDefault();
      keep(sel);
      location.assign(sel.href);
      return;
    }
    const levels = o.levels();
    const li = levels.findIndex(l => l.includes(sel));
    const row = levels[li], bi = row.indexOf(sel);
    let next;
    if (k === 'ArrowLeft' || k === 'h') next = row[bi - 1];
    else if (k === 'ArrowRight' || k === 'l') next = row[bi + 1];
    else if (k === 'ArrowUp' || k === 'k') next = nearest(levels[li - 1]);
    else if (k === 'ArrowDown' || k === 'j') next = nearest(levels[li + 1]);
    else return;
    e.preventDefault();
    // Fiche cachee : la premiere touche la remontre sur le livre deja choisi.
    if (!shown) next = sel;
    if (next) select(next, true);
  });

  // Au chargement : pas de fiche ; o.first porte la selection.
  sel = o.first;
  sel.tabIndex = 0;
  return { place };
}
