// Etagere : accueil (une case par rayon) et page de rayon (une case par annee). Meme scene : meuble, pupitre, deux niveaux en ecran large.
// Le dessin des livres, la fiche et le clavier sont dans books.js.
const wide = matchMedia('(min-width: 1024px)'); // scene sans defilement
const caseEl = document.getElementById('case');
const deskSec = document.querySelector('.desk');
const byYear = caseEl.dataset.group === 'year';
const newest = BOOKS[BOOKS.length - 1];
const newLimit = Date.parse(caseEl.dataset.newest || newest.date) - (+caseEl.dataset.newDays || 30) * 864e5;
let levels = [];

document.querySelectorAll('.pole, .leg, .xbar, .ledge').forEach(culm);

// Cases tirees des livres : une par rayon (accueil) ou par annee (page de rayon), tint.js.
const byShelf = bays(BOOKS, byYear);
const lastOf = id => byShelf[id][byShelf[id].length - 1];
// Ordre : annees de la plus recente a la plus ancienne ; rayons du plus recemment garni au plus ancien.
const order = Object.keys(byShelf).map(id => ({ id, material: byShelf[id][0].material, url: byYear ? null : byShelf[id][0].shelf_url }))
  .sort(byYear ? (a, b) => b.id.localeCompare(a.id) : (a, b) => lastOf(b.id).date.localeCompare(lastOf(a.id).date));
const aid = id => 's-' + String(id).toLowerCase().replace(/[^a-z0-9]+/g, '-');

// Le dernier article, sorti du rayon et pose debout sur le pupitre, couverture face a nous.
function deskBook(p, material, ci) {
  const a = makeBook(p, material, palOf(material), ci);
  a.classList.add('front', 'm-' + material);
  coverInner(a, p);
  if (new Date(p.date).getTime() >= newLimit) a.insertAdjacentHTML('beforeend', '<span class="cord" aria-hidden="true"></span>');
  document.getElementById('lectern').append(a);
  return a;
}

// Cases : une section par rayon ou par annee, groupes de series, trou a la place du livre sorti.
const secs = {}, booksOf = {};
let desk = null;
for (const sh of order) {
  const sec = document.createElement('section');
  sec.className = 'shelf m-' + sh.material;
  sec.setAttribute('aria-labelledby', aid(sh.id));
  sec.innerHTML = '<h2 id="' + aid(sh.id) + '"><a></a></h2><ul class="row"></ul>';
  const lab = sec.querySelector('h2 a');
  lab.textContent = sh.id;
  if (sh.url) lab.href = sh.url;
  const ul = sec.querySelector('ul');
  const sets = shelfSets(byShelf[sh.id], sh.material, newLimit, (p, ci) => {
    if (p !== newest) return null;
    desk = deskBook(p, sh.material, ci);
    const gap = document.createElement('span');
    gap.className = 'gap';
    gap.style.cssText = '--w:' + desk.style.getPropertyValue('--w');
    return gap;
  });
  for (const s of sets) ul.append(s.li);
  ul.insertAdjacentHTML('beforeend', '<li class="end" aria-hidden="true"></li>');
  sec.style.setProperty('--g', Math.round(sets.reduce((w, s) => w + s.w, 40)));
  secs[sh.id] = sec;
  booksOf[sh.id] = sets.flatMap(s => s.books);
}

// Largeurs en dixiemes de rem : une case, puis un niveau (cases, montants intermediaires, montants et debords).
const g = id => +secs[id].style.getPropertyValue('--g');
const width = ids => ids.reduce((w, id) => w + g(id), 0) + (ids.length - 1) * 22 + 68;
const rank = id => order.findIndex(s => s.id === id);

// Annees dans l'ordre, coupees en n niveaux contigus de largeur equilibree (essai de toutes les coupes).
// ponytail: recherche exhaustive, assez rapide jusqu'a une quinzaine d'annees ; programmation dynamique au-dela.
function cut(ids, n) {
  if (n <= 1 || ids.length <= 1) return [ids];
  let best = null, bw = Infinity;
  for (let i = 1; i < ids.length; i++) {
    const rows = [ids.slice(0, i), ...cut(ids.slice(i), n - 1)];
    const w = Math.max(...rows.map(width));
    if (w < bw) { bw = w; best = rows; }
  }
  return best;
}

// Repartition sur n niveaux (ecran large). Accueil : rayon du livre sorti en bas a droite, pres du pupitre ; les autres equilibrent la largeur.
function split(n) {
  if (byYear) return cut(order.map(s => s.id), n);
  const home = newest.shelf, rows = Array.from({ length: n }, () => []), tot = rows.map((r, i) => i === n - 1 ? g(home) : 0);
  for (const sh of order.filter(s => s.id !== home).sort((a, b) => g(b.id) - g(a.id))) {
    const r = tot.indexOf(Math.min(...tot));
    rows[r].push(sh.id);
    tot[r] += g(sh.id);
  }
  rows.forEach(r => r.sort((a, b) => rank(a) - rank(b)));
  rows[n - 1].push(home);
  return rows.filter(r => r.length);
}

// Ecran large : la scene garde les proportions de l'accueil (SW rem x 67,2rem entre l'en-tete et le plancher, objets du haut compris).
// Trop de livres : le meuble s'elargit et la scene retrecit jusqu'a des dos lisibles (1rem >= 9,2 px, soit environ 11 px de texte),
// puis le meuble ajoute un niveau (27rem de haut). Si aucun nombre de niveaux ne tient, celui qui garde le plus grand texte.
const SW = 135.6; // largeur de la scene en rem (shelf.css, --sw) : valiha, meuble de 94,2rem, pupitre et marges
function fit() {
  const vw = innerWidth, vh = caseEl.parentNode.clientHeight;
  const floor = Math.min(vw / SW, vh / 67.2, 9.2);
  let best = null;
  for (let n = 2; n <= Math.max(2, order.length); n++) {
    const rows = split(n), w = Math.max(942, ...rows.map(width)), h = 67.2 + Math.max(0, rows.length - 2) * 27;
    const r = Math.min(vw / (SW + (w - 942) / 10), vh / h);
    if (!best || r > best.r) best = { rows, w, h, r };
    if (r >= floor - .01) break;
  }
  document.documentElement.style.setProperty('--sw', SW + (best.w - 942) / 10);
  document.documentElement.style.setProperty('--sh', best.h);
  caseEl.style.width = best.w / 10 + 'rem';
  return best.rows;
}

// Construit le meuble : niveaux de plusieurs cases (ecran large), sinon une case par niveau. Rien ne bouge si la repartition est la meme.
let shape = '';
function layout() {
  const rows = wide.matches ? fit() : order.map(s => [s.id]);
  if (!wide.matches) caseEl.style.width = '';
  if (shape === wide.matches + rows.join('|')) return;
  shape = wide.matches + rows.join('|');
  caseEl.querySelectorAll('.level, .rail').forEach(n => n.remove());
  culmN = 7;
  caseEl.append(rail('top'));
  rows.forEach((ids, i) => {
    const lv = document.createElement('div');
    lv.className = 'level';
    ids.forEach((id, j) => {
      if (j) {
        const post = culm(document.createElement('span'));
        post.className = 'post';
        post.setAttribute('aria-hidden', 'true');
        lv.append(post);
      }
      lv.append(secs[id]);
    });
    caseEl.append(lv, rail(i === rows.length - 1 ? 'bottom' : ''));
  });
  levels = rows.map(ids => ids.flatMap(id => booksOf[id]));
  if (wide.matches) levels[levels.length - 1].push(desk); else levels.unshift([desk]);
}
layout();

// Le livre debout sur le pupitre presente le dernier article ; il porte la selection au chargement.
const shelf = bookcase({ levels: () => levels, desk, deskSec, first: desk });

// Scene vivante (alive.css). Position horizontale (0 a 1) des signets, du ruban, de la frange et de l'aiguille : la brise les atteint de gauche a droite.
// Ecran large : centre de la flamme de la lampe = centre de la lumiere du soir (--lx, --ly). Calcule a la mise en page, jamais par image.
const flame = document.querySelector('.flame');
function marks() {
  for (const el of document.querySelectorAll('.rib, .cord, .tsihy, .flame, .needle')) el.style.setProperty('--bx', (el.getBoundingClientRect().left / innerWidth).toFixed(2));
  const f = flame.getBoundingClientRect(), s = document.documentElement.style;
  if (wide.matches) { s.setProperty('--lx', Math.round(f.left + f.width / 2) + 'px'); s.setProperty('--ly', Math.round(f.top + f.height / 2) + 'px'); }
  else { s.removeProperty('--lx'); s.removeProperty('--ly'); }
}
marks();
addEventListener('resize', () => { layout(); shelf.place(); marks(); });

// Brise : toutes les 8 a 15 s, une rafale de 2,4 a 4,4 s entre par la fenetre (gauche). La classe gust lance les animations CSS.
const room = document.querySelector('.room');
if (motionOK) (function gust() {
  setTimeout(() => {
    if (!document.hidden) {
      const d = 2.4 + Math.random() * 2;
      room.style.setProperty('--gd', d.toFixed(1) + 's');
      room.classList.add('gust');
      setTimeout(() => room.classList.remove('gust'), (d + 1.4) * 1000); // + decalage de la vague (1,2 s au plus)
    }
    gust();
  }, 8000 + Math.random() * 7000);
})();

// Pendulette : heure d'Antananarivo (pas celle du visiteur). Les aiguilles tournent en CSS ; ici, au chargement, au retour sur l'onglet
// et a chaque minute : leur retard (--t, secondes depuis minuit, negatif), leurs angles fixes (mouvement reduit) et le nom accessible.
const clock = document.getElementById('clock');
const tana = new Intl.DateTimeFormat('en-GB', { timeZone: 'Indian/Antananarivo', hourCycle: 'h23', hour: 'numeric', minute: 'numeric', second: 'numeric' });
const spoken = new Intl.DateTimeFormat('en-US', { timeZone: 'Indian/Antananarivo', hour: 'numeric', minute: '2-digit' });
let tickT = 0, secT = 0;
const secHand = clock && clock.querySelector('.hand.s');
// Trotteuse : un battement par seconde. Angle cumulé (jamais de retour de 354 à 0 degrés).
function tick() {
  const now = new Date(), [h, m, s] = tana.formatToParts(now).filter(x => x.type !== 'literal').map(x => +x.value);
  secHand.style.transform = 'rotate(' + (h * 3600 + m * 60 + s) * 6 + 'deg)';
  secT = setTimeout(tick, 1000 - now.getMilliseconds() + 5);
}
function setClock() {
  const now = new Date(), [h, m, s] = tana.formatToParts(now).filter(x => x.type !== 'literal').map(x => +x.value);
  const t = h * 3600 + m * 60 + s + now.getMilliseconds() / 1000;
  clock.style.cssText = '--t:' + (-t).toFixed(2) + 's;--hd:' + (t / 120).toFixed(2) + 'deg;--md:' + (t / 10 % 360).toFixed(2) + 'deg';
  clock.setAttribute('aria-label', clock.dataset.label.replace('{time}', spoken.format(now)));
  clearTimeout(tickT);
  tickT = setTimeout(setClock, (60 - s) * 1000 - now.getMilliseconds() + 50);
}
setClock();
const moving = secHand && !matchMedia('(prefers-reduced-motion: reduce)').matches;
if (moving) tick();
document.addEventListener('visibilitychange', () => {
  clearTimeout(secT);
  if (document.hidden) return;
  setClock();
  if (moving) { secHand.style.transition = 'none'; tick(); secHand.offsetWidth; secHand.style.transition = ''; }
});

// Page de rayon : Backspace ou u ramene a l'etagere (hors champ de saisie).
const up = document.getElementById('up');
if (up) addEventListener('keydown', e => {
  if (document.querySelector('dialog[open]')) return; // fenêtre de recherche ouverte
  if ((e.key === 'Backspace' || e.key === 'u') && !e.ctrlKey && !e.altKey && !e.metaKey && !(e.target.closest && e.target.closest('input, textarea, select, [contenteditable]'))) location.assign(up.href);
});

// Le livre s'ouvre depuis l'etagere (transitions entre documents ; navigateurs sans prise en charge : rien ne se passe). Styles : base.css.
// Aller : le livre clique (dos ou pupitre) porte le nom de transition « book » ; l'article donne ce nom a son livre ouvert (post.ejs).
// Retour : l'article quitte en vue Book (sessionStorage dr-vt, pose par post.js) reprend sa place : son livre ici porte le nom.
const bookOf = path => document.querySelector('.book[href="' + CSS.escape(path) + '"]');
let vtBook = null;
function vtName(el, vt, cls) {
  vtBook = el;
  el.style.viewTransitionName = 'book';
  if (cls) document.documentElement.classList.add(cls);
  const done = () => { el.style.viewTransitionName = ''; if (cls) document.documentElement.classList.remove(cls); };
  vt.finished.then(done, done);
}
addEventListener('pageswap', e => {
  if (!e.viewTransition || !e.activation || !e.activation.entry) return;
  const u = new URL(e.activation.entry.url);
  const b = u.origin === location.origin && bookOf(u.pathname);
  if (!b) return;
  vtName(b, e.viewTransition);
  // Page mise en cache de l'historique pendant la transition : Chrome rejette ready (InvalidStateError), sans effet sur la page d'arrivee.
  e.viewTransition.ready.catch(() => {});
});
addEventListener('pagereveal', e => {
  // Page rendue par le cache de l'historique : le nom donne au depart ne doit pas rester.
  if (vtBook) vtBook.style.viewTransitionName = '';
  let from = null;
  try { from = sessionStorage.getItem('dr-vt'); sessionStorage.removeItem('dr-vt'); } catch (x) {}
  const b = e.viewTransition && from && bookOf(from);
  if (b) vtName(b, e.viewTransition, 'vt-close');
});
