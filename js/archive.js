// Registre (/archives/, /tags/<tag>/). Code commun des livres : books.js ; recherche plein texte : search.js (defer, d'où DOMContentLoaded).
addEventListener('DOMContentLoaded', registerPage);

// ---------------------------------------------------------------- Registre
// Recherche, filtres, tri et vue dans l'URL. Vue Register (tableau par annee) ou Covers (couvertures de face).
function registerPage() {
  const wide = matchMedia('(min-width: 1024px)'); // fiche dans le panneau de droite (sinon sous l'element choisi)
  const q = document.getElementById('q');
  const fShelf = document.getElementById('f-shelf'), fSeries = document.getElementById('f-series'), fYear = document.getElementById('f-year');
  const sortSel = document.getElementById('sort');
  const reg = document.getElementById('reg'), covers = document.getElementById('covers'), none = document.getElementById('none');
  const panel = document.querySelector('.panel');
  const viewBtns = [...document.querySelectorAll('.views button')];
  const ORDERS = {
    new: (a, b) => b.date.localeCompare(a.date),
    old: (a, b) => a.date.localeCompare(b.date),
    title: (a, b) => a.title.localeCompare(b.title, 'en', { sensitivity: 'base' }),
    length: (a, b) => a.minutes - b.minutes || a.title.localeCompare(b.title),
    // Series : par nom de serie puis par tome ; les livres sans serie a la fin, par date.
    series: (a, b) => (!a.series - !b.series) || (a.series || '').localeCompare(b.series || '') || a.date.localeCompare(b.date)
  };
  const ARIA = { new: ['date', 'descending'], old: ['date', 'ascending'], title: ['title', 'ascending'], length: ['length', 'ascending'], series: ['series', 'ascending'] };
  let full = null; // texte complet des articles (Map de search.js), charge a la premiere recherche
  let view = 'register', results = [], sel = null, touch = false, hoverT = 0;
  const elOf = new Map(); // livre -> ligne ou couverture rendue
  const slotRow = document.createElement('tr'), slotLi = document.createElement('li'); // receptacles de la fiche en ecran etroit
  slotRow.className = slotLi.className = 'slot';
  slotRow.innerHTML = '<td colspan="5"></td>';

  // Teinte du livre dans la palette de sa matiere ; meme dessin que les dos de l'etagere.
  for (const b of BOOKS) {
    b.style = bitStyle(b);
    b.year = b.date.slice(0, 4);
    b.hay = norm([b.title, b.excerpt, b.tags.join(' '), b.series].join(' '));
  }

  // Listes des filtres, tirees des livres de la page.
  const options = (sel, values) => { for (const v of values) sel.add(new Option(v, v)); };
  const uniq = f => [...new Set(BOOKS.map(f).filter(Boolean))];
  options(fShelf, uniq(b => b.shelf).sort());
  options(fSeries, uniq(b => b.series).sort());
  options(fYear, uniq(b => b.year).sort().reverse());

  // En-tetes triables : bouton dans la cellule.
  for (const th of reg.querySelectorAll('th[data-sort]')) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = th.textContent;
    th.textContent = '';
    th.append(btn);
    btn.addEventListener('click', () => {
      const k = th.dataset.sort;
      sortSel.value = k === 'date' ? (sortSel.value === 'new' ? 'old' : 'new') : k;
      update();
    });
  }

  // Etat initial lu dans l'URL ; une valeur inconnue retombe sur le defaut (la liste native la refuse).
  const params = new URLSearchParams(location.search);
  q.value = params.get('q') || '';
  fShelf.value = params.get('shelf') || '';
  fSeries.value = params.get('series') || '';
  fYear.value = params.get('year') || '';
  sortSel.value = params.get('sort') || 'new';
  if (!sortSel.value) sortSel.value = 'new';
  view = params.get('view') === 'covers' ? 'covers' : 'register';

  function writeURL() {
    const p = new URLSearchParams();
    if (q.value.trim()) p.set('q', q.value.trim());
    if (fShelf.value) p.set('shelf', fShelf.value);
    if (fSeries.value) p.set('series', fSeries.value);
    if (fYear.value) p.set('year', fYear.value);
    if (sortSel.value !== 'new') p.set('sort', sortSel.value);
    if (view !== 'register') p.set('view', view);
    const s = p.toString();
    history.replaceState(null, '', location.pathname + (s ? '?' + s : '') + location.hash);
  }

  // Texte complet : search.xml, chargé une seule fois et partagé avec la fenêtre de recherche (search.js).
  function loadFull() {
    full = new Map();
    searchIndex(TXT.search).then(m => { full = m; if (q.value.trim()) update(); });
  }

  function matches(b, terms) {
    if (fShelf.value && b.shelf !== fShelf.value) return false;
    if (fSeries.value && b.series !== fSeries.value) return false;
    if (fYear.value && b.year !== fYear.value) return false;
    return terms.every(t => b.hay.includes(t) || (full && full.has(b.url) && full.get(b.url).low.includes(t)));
  }

  function row(b) {
    const tr = document.createElement('tr');
    tr.innerHTML = '<td class="ti"><span class="bit" aria-hidden="true"></span><a></a></td><td class="sh"></td><td class="se"></td><td class="da"><time></time></td><td class="le"></td>';
    const bit = tr.querySelector('.bit'), a = tr.querySelector('a'), time = tr.querySelector('time');
    bit.className = 'bit m-' + b.material;
    bit.setAttribute('style', b.style);
    a.href = b.url;
    a.textContent = b.title;
    tr.querySelector('.sh').textContent = b.shelf || '';
    tr.querySelector('.se').textContent = serText(b);
    time.dateTime = b.date;
    time.textContent = dateText(b);
    tr.querySelector('.le').textContent = b.minutes + ' ' + TXT.min;
    return tr;
  }

  function cover(b) {
    const li = document.createElement('li');
    li.innerHTML = '<a></a>';
    const a = li.firstChild;
    a.className = 'cov m-' + b.material;
    a.setAttribute('style', b.style);
    a.href = b.url;
    coverInner(a, b);
    return li;
  }

  // Rendu complet de la vue courante. Tri par date : groupes par annee avec le nombre de livres.
  function render() {
    elOf.clear();
    reg.querySelectorAll('tbody').forEach(t => t.remove());
    covers.textContent = '';
    const [col, dir] = ARIA[sortSel.value];
    for (const th of reg.querySelectorAll('th[data-sort]')) {
      if (th.dataset.sort === col) th.setAttribute('aria-sort', dir); else th.removeAttribute('aria-sort');
    }
    const byYear = sortSel.value === 'new' || sortSel.value === 'old';
    if (view === 'register') {
      let tb = null, year = null;
      for (const b of results) {
        if (!tb || (byYear && b.year !== year)) {
          tb = reg.appendChild(document.createElement('tbody'));
          if (byYear) {
            year = b.year;
            const n = results.filter(x => x.year === year).length;
            tb.innerHTML = '<tr class="yr"><th colspan="5" scope="rowgroup">' + year + ' <span>' + (n > 1 ? TXT.other : TXT.one).replace(/\d+/, n) + '</span></th></tr>';
          }
        }
        const tr = tb.appendChild(row(b));
        elOf.set(b, tr);
      }
    } else {
      for (const b of results) elOf.set(b, covers.appendChild(cover(b)).firstChild);
    }
    reg.hidden = view !== 'register' || !results.length;
    covers.hidden = view !== 'covers' || !results.length;
    none.hidden = results.length > 0;
    for (const btn of viewBtns) btn.setAttribute('aria-pressed', String(btn.dataset.view === view));
    for (const [b, el] of elOf) bind(b, el);
  }

  function update() {
    const terms = norm(q.value).split(/\s+/).filter(Boolean);
    if (terms.length && !full) loadFull();
    results = BOOKS.filter(b => matches(b, terms)).sort(ORDERS[sortSel.value]);
    writeURL();
    render();
    // La selection survit si le livre est encore dans les resultats ; sinon le premier en ecran large.
    if (sel && elOf.has(sel)) select(sel, false);
    else if (wide.matches && results.length) select(results[0], false);
    else { sel = null; card.classList.remove('show'); }
  }

  // Element cliquable d'un livre : le lien du titre (registre) ou la couverture.
  const linkOf = b => { const el = elOf.get(b); return el && (el.matches('a') ? el : el.querySelector('a')); };

  // Selection : element marque, fiche remplie dans le panneau (large) ou sous l'element (etroit).
  function select(b, focus) {
    if (sel && elOf.get(sel)) elOf.get(sel).classList.remove('on');
    sel = b;
    const el = elOf.get(b);
    el.classList.add('on');
    fill(b);
    if (wide.matches) {
      if (card.parentNode !== panel) { panel.append(card); slotRow.remove(); slotLi.remove(); }
      card.className = 'card show';
    } else {
      // Etroit : la fiche s'ouvre sous la ligne (ligne de tableau) ou sous la couverture (case pleine largeur de la grille).
      const box = view === 'register' ? slotRow : slotLi;
      (view === 'register' ? el : el.parentNode).after(box);
      (view === 'register' ? box.firstChild : box).append(card);
      card.className = 'card show at-bottom';
      arrow.style.top = '';
      const r = el.getBoundingClientRect(), rb = box.getBoundingClientRect();
      arrow.style.left = (view === 'register' ? 24 : r.left - rb.left + r.width / 2 - 7) + 'px';
    }
    if (focus) {
      linkOf(b).focus({ preventScroll: true });
      el.scrollIntoView({ block: 'nearest', behavior: motionOK ? 'smooth' : 'auto' });
      if (!wide.matches) card.scrollIntoView({ block: 'nearest', behavior: motionOK ? 'smooth' : 'auto' });
    }
  }

  function bind(b, el) {
    const link = linkOf(b);
    // Souris (ecran large) : survol apres un court arret = selection.
    el.addEventListener('pointerenter', e => {
      if (e.pointerType !== 'mouse' || !wide.matches) return;
      clearTimeout(hoverT);
      hoverT = setTimeout(() => { if (sel !== b) select(b, false); }, HOVER);
    });
    el.addEventListener('pointerleave', () => clearTimeout(hoverT));
    // Clic hors du lien (ligne du registre) : selection.
    el.addEventListener('click', e => { if (!e.target.closest('a')) select(b, false); });
    // Tactile : premier appui = selection, second = ouverture.
    link.addEventListener('pointerdown', e => { touch = e.pointerType !== 'mouse'; });
    link.addEventListener('click', e => {
      if (touch && sel !== b) { e.preventDefault(); select(b, false); }
      touch = false;
    });
    link.addEventListener('focus', () => { if (sel !== b) select(b, false); });
  }

  // Les controles mettent a jour la liste au fil de la frappe.
  q.addEventListener('input', update);
  for (const s of [fShelf, fSeries, fYear, sortSel]) s.addEventListener('change', update);
  for (const btn of viewBtns) btn.addEventListener('click', () => { view = btn.dataset.view; update(); });
  wide.addEventListener('change', () => { if (sel) select(sel, false); else update(); });

  // Clavier : / va a la recherche, j/k ou fleches parcourent, Entree ouvre, Echap vide ou quitte le champ.
  document.addEventListener('keydown', e => {
    if (document.querySelector('dialog[open]')) return; // fenêtre de recherche ouverte
    const t = e.target;
    if (t === q) {
      if (e.key === 'Escape') {
        if (q.value) { q.value = ''; update(); } else q.blur();
      } else if (e.key === 'ArrowDown' && results.length) {
        e.preventDefault();
        select(results[0], true);
      }
      return;
    }
    if (e.ctrlKey || e.altKey || e.metaKey || (t.closest && t.closest('input, textarea, select'))) return;
    const k = e.key;
    if (k === '/') { e.preventDefault(); q.focus(); q.select(); return; }
    if (k === 'Enter' && sel && t === document.body) { e.preventDefault(); location.assign(sel.url); return; }
    if (t.closest && t.closest('.bar, .foot, #card, .tools, thead')) return;
    const i = results.indexOf(sel);
    let n;
    if (k === 'j' || k === 'ArrowDown' || (view === 'covers' && k === 'ArrowRight')) n = i + 1;
    else if (k === 'k' || k === 'ArrowUp' || (view === 'covers' && k === 'ArrowLeft')) n = i < 0 ? 0 : i - 1;
    else return;
    e.preventDefault();
    if (results[clamp(n, 0, results.length - 1)]) select(results[clamp(n, 0, results.length - 1)], true);
  });

  update();
}
