// Article : vue Scroll (bande du titre épinglée, sommaire actif) ou vue Book (livre ouvert sur écran large), choix de la vue,
// signet de retour et fermeture du livre. La vue de départ et la teinte de la reliure sont posées avant le premier rendu (post.ejs).
(() => {
  const d = document.documentElement, main = document.querySelector('body > main');
  const sheet = document.querySelector('.sheet'), leaf = sheet && sheet.querySelector('.leaf');
  const setup = document.getElementById('read-setup');
  if (!leaf || !setup) return;
  const mq = matchMedia(setup.dataset.mq); // écran assez grand pour le livre
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const isBook = () => d.classList.contains('book') && mq.matches;
  const typing = (t) => t.closest && t.closest('input, textarea, select, [contenteditable]');
  const headEls = [...leaf.querySelectorAll('.prose :is(h1, h2, h3)[id]')];

  // ---------------------------------------------------------------------------------------------
  // Vue Scroll : bande du titre épinglée quand le grand titre passe sous elle, section en cours dans la bande et dans le sommaire.
  // Tout est relu dans la mise en page à chaque défilement : la zone qui défile (main sur écran large, la page en mobile)
  // et la hauteur de l'en-tête peuvent changer sans rechargement (rotation, fenêtre redimensionnée).
  const pin = sheet.querySelector('.pin'), title = sheet.querySelector('.opening h1');
  const band = pin.firstElementChild, sec = pin.querySelector('.pin-s');
  const links = [...document.querySelectorAll('.contents a')];
  let now, queued = false;
  const update = () => {
    queued = false;
    if (isBook()) return;
    // Bas de la bande : .pin (hauteur nulle) est collé à la ligne d'épinglage dès que la bande est utile.
    const edge = pin.getBoundingClientRect().top + band.offsetHeight;
    pin.classList.toggle('on', title.getBoundingClientRect().bottom < edge);
    // Section en cours : dernier titre passé au-dessus de la ligne de lecture (40 % de l'écran, et au moins sous la bande).
    const line = Math.max(edge + 48, innerHeight * .4);
    const h = headEls.filter((x) => x.getBoundingClientRect().top < line).pop();
    if (h === now) return;
    now = h;
    pin.classList.toggle('sec', !!h);
    if (h) {
      sec.textContent = h.textContent.trim();
      if (!calm.matches) sec.animate({ opacity: [0, 1] }, 250);
    }
    links.forEach((a) => {
      if (h && decodeURIComponent(a.hash.slice(1)) === h.id) a.setAttribute('aria-current', 'location');
      else a.removeAttribute('aria-current');
    });
  };
  const ask = () => { if (!queued) { queued = true; requestAnimationFrame(update); } };
  // Capture : reçoit le défilement de main comme celui de la page (pas celui du livre : update s'arrête en vue Book).
  addEventListener('scroll', ask, { capture: true, passive: true });
  addEventListener('resize', ask);

  // ---------------------------------------------------------------------------------------------
  // Signet de retour. Lecteur venu de l'étagère ou d'un rayon du site : le signet ramène à cette page,
  // par history.back() si elle est l'entrée précédente de l'historique (elle garde son état), sinon par un lien normal.
  const mark = document.getElementById('mark');
  const backs = [...sheet.querySelectorAll('.mark, .pin-back')]; // signet et étiquette de la bande épinglée : même lien
  const bare = (u) => { try { const x = new URL(u, location.href); return x.origin + x.pathname + x.search; } catch (e) { return ''; } };
  if (mark) {
    let ref = null;
    try { ref = new URL(document.referrer); } catch (e) {}
    const shelf = setup.dataset.shelf, cats = setup.dataset.cats;
    const cat = ref && ref.pathname.startsWith(cats) && /^([^/]+)\/$/.exec(ref.pathname.slice(cats.length));
    if (ref && ref.origin === location.origin && (ref.pathname === setup.dataset.blog || cat)) {
      const name = ref.pathname === setup.dataset.blog ? mark.dataset.blog : ref.pathname === shelf ? mark.querySelector('.mname').textContent : decodeURIComponent(cat[1]);
      backs.forEach((a) => {
        a.href = bare(ref.href);
        a.querySelector('.mname').textContent = name;
        a.setAttribute('aria-label', mark.dataset.back.replace('%s', name));
      });
    }
    backs.forEach((a) => a.addEventListener('click', (e) => {
      if (e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || !backIsPrev()) return;
      e.preventDefault();
      history.back();
    }));
  }
  // L'entrée précédente de l'historique est-elle la page du signet ? API Navigation si elle existe, sinon le référent d'une navigation simple.
  function backIsPrev() {
    const want = bare(mark.href);
    if (window.navigation && navigation.currentEntry) {
      const e = navigation.entries()[navigation.currentEntry.index - 1];
      return !!e && bare(e.url) === want;
    }
    const nav = performance.getEntriesByType('navigation')[0];
    return history.length > 1 && !!nav && nav.type === 'navigate' && bare(document.referrer) === want;
  }
  // Fermer le livre : même effet que le signet.
  function close() {
    if (!mark) return;
    if (backIsPrev()) history.back();
    else location.assign(mark.href);
  }

  // ---------------------------------------------------------------------------------------------
  // Vue Book : une colonne CSS = une page, deux par vue ; .leaf défile horizontalement d'une double page à la fois.
  // Mesures relues au chargement, au redimensionnement, au chargement des polices et des images (jamais par image d'animation).
  const work = sheet.querySelector('.bookwork'), end = leaf.querySelector('.colophon');
  const rhR = work.querySelector('.rh.r'), foL = work.querySelector('.fo.l'), foR = work.querySelector('.fo.r'), foN = work.querySelector('.fo.n');
  const turnP = work.querySelector('.turn.p'), turnN = work.querySelector('.turn.n');
  const where = document.getElementById('where'), tabsEl = sheet.querySelector('.tabs'), tip = sheet.querySelector('.tabtip');
  const sweepEl = sheet.querySelector('.sweep i');
  const snaps = document.createElement('span'); // repères d'arrêt, un par double page
  snaps.className = 'snaps';
  snaps.setAttribute('aria-hidden', 'true');
  leaf.prepend(snaps);
  let spreadW = 1, pageW = 1, pages = 1, spreads = 1, at = -1, heads = [], anchor = null, told = false;

  // Onglets : sections du premier niveau, et du second si la place le permet (layoutTabs).
  const top = Math.min(...headEls.map((h) => +h.tagName[1]));
  const tabs = headEls.filter((h) => +h.tagName[1] <= top + 1).map((h) => {
    const a = document.createElement('a');
    a.className = 'tab' + (+h.tagName[1] > top ? ' sub' : '');
    a.href = '#' + h.id;
    a.innerHTML = '<span></span>';
    a.firstChild.textContent = h.textContent.trim();
    a.head = h;
    a.addEventListener('click', (e) => {
      e.preventDefault();
      goTo(spreadOf(h));
      history.replaceState(history.state, '', '#' + h.id);
    });
    const show = () => {
      if (tabsEl.classList.contains('wide')) return;
      tip.textContent = a.textContent;
      tip.classList.add('on');
      tip.style.top = a.offsetTop + (a.offsetHeight - tip.offsetHeight) / 2 + 'px';
    };
    const hide = () => tip.classList.remove('on');
    a.addEventListener('pointerenter', show);
    a.addEventListener('focus', show);
    a.addEventListener('pointerleave', hide);
    a.addEventListener('blur', hide);
    tabsEl.append(a);
    return a;
  });

  // Colonne (page, à partir de 0) d'un point x de l'écran ; double page d'un élément ou d'une position (Range).
  const origin = () => leaf.getBoundingClientRect().left - leaf.scrollLeft;
  const colAt = (x, o = origin()) => Math.max(0, Math.floor((x - o + 2) / pageW));
  function rectOf(a) {
    let r = a.getClientRects()[0];
    if (!r && a.startContainer) {
      const n = a.startContainer;
      // Position dans un élément (ex. début d'un <code>) : rectangle de l'enfant visé, ou de l'élément si cet enfant est du texte.
      let el = n.nodeType === 1 ? n.childNodes[a.startOffset] || n : n.parentElement;
      if (el && el.nodeType !== 1) el = el.parentElement;
      r = el && el.getBoundingClientRect();
    }
    return r || a.getBoundingClientRect();
  }
  const spreadOf = (a) => Math.floor(colAt(rectOf(a).left) / 2);

  // Position du texte sous un point de l'écran (repère pour garder le passage).
  function pointAt(x, y) {
    let r = null;
    if (document.caretPositionFromPoint) {
      const p = document.caretPositionFromPoint(x, y);
      if (p && p.offsetNode) { r = document.createRange(); r.setStart(p.offsetNode, p.offset); }
    } else if (document.caretRangeFromPoint) r = document.caretRangeFromPoint(x, y);
    return r && leaf.contains(r.startContainer) && r.startContainer !== leaf ? r : null;
  }
  // Haut de la zone qui défile en vue Scroll : main sur écran large, sinon la page sous l'en-tête collant (--stick).
  const mainScrolls = () => getComputedStyle(main).overflowY !== 'visible';
  const scrollTop0 = () => mainScrolls() ? main.getBoundingClientRect().top : parseFloat(getComputedStyle(d).getPropertyValue('--stick')) || 0;
  // Repère du passage en cours : début de la page de gauche (vue Book) ou première ligne sous la bande (vue Scroll).
  function here() {
    const r = leaf.getBoundingClientRect(), cs = getComputedStyle(leaf);
    if (isBook()) return pointAt(r.left + 6, r.top + parseFloat(cs.paddingTop) + 8);
    return pointAt(r.left + parseFloat(cs.paddingLeft) + 6, Math.max(scrollTop0() + band.offsetHeight + 12, r.top + parseFloat(cs.paddingTop) + 8));
  }

  function measure() {
    const G = parseFloat(getComputedStyle(leaf).columnGap) || 0, o0 = leaf.getBoundingClientRect().left;
    spreadW = leaf.clientWidth + G;
    pageW = spreadW / 2;
    const o = o0 - leaf.scrollLeft, rs = end.getClientRects(), last = rs[rs.length - 1];
    pages = last ? colAt(last.left, o) + 1 : 1;
    spreads = Math.ceil(pages / 2);
    heads = headEls.map((h) => ({ el: h, lv: +h.tagName[1], col: colAt(h.getBoundingClientRect().left, o) }));
    // Écritures après les lectures.
    if (snaps.children.length !== spreads) snaps.innerHTML = '<i></i>'.repeat(spreads);
    // Repère aussi large que la vue : plus large, toute position où il couvre la vue serait un arrêt valide.
    snaps.style.setProperty('--w', spreadW - G + 'px');
    snaps.style.setProperty('--g', G + 'px');
    layoutTabs();
  }

  // Onglets répartis sur la hauteur de la tranche ; le second niveau seulement si chaque onglet garde un pas de 26 px.
  // Place à droite du livre : libellé en entier (.wide), sinon au survol (.tabtip).
  function layoutTabs() {
    if (!tabs.length) return;
    const h0 = sheet.clientHeight, room = innerWidth - sheet.getBoundingClientRect().right - 24, pad = 26;
    let shown = tabs, step = (h0 - 2 * pad) / tabs.length;
    if (step < 26) { shown = tabs.filter((a) => !a.classList.contains('sub')); step = (h0 - 2 * pad) / shown.length; }
    const h = Math.max(14, Math.min(40, step - 4));
    tabsEl.classList.toggle('wide', room >= 150);
    tabsEl.style.setProperty('--tabw', Math.min(room - 12, 220) + 'px');
    tabs.forEach((a) => { a.hidden = !shown.includes(a); });
    shown.forEach((a, i) => { a.style.top = Math.round(pad + i * step + (step - 4 - h) / 2) + 'px'; a.style.height = Math.round(h) + 'px'; });
  }

  // Double page en cours : folios, total, en-tête courant de droite, onglet en cours, tranches, marges cliquables, annonce.
  function show() {
    const l = 2 * at + 1, r = l + 1 <= pages ? l + 1 : 0;
    sheet.dataset.at = at;
    work.style.setProperty('--done', spreads > 1 ? (at / (spreads - 1)).toFixed(3) : '1');
    foL.textContent = l;
    foR.textContent = r || '';
    foN.textContent = (r ? l + '-' + r : l) + ' / ' + pages;
    const cur = heads.filter((h) => h.lv <= top + 1 && h.col <= 2 * at + 1).pop();
    rhR.textContent = cur ? cur.el.textContent.trim() : '';
    const vis = tabs.filter((a) => !a.hidden && heads.find((h) => h.el === a.head).col <= 2 * at + 1).pop();
    tabs.forEach((a) => { if (a === vis) a.setAttribute('aria-current', 'location'); else a.removeAttribute('aria-current'); });
    turnP.classList.toggle('off', at === 0);
    turnN.classList.toggle('off', at === spreads - 1);
    if (told) where.textContent = where.dataset.text.replace('%s', r ? l + '-' + r : l).replace('%s', pages);
  }

  // Effet de page : une ombre douce balaie le papier dans le sens de la lecture.
  function sweep(dir) {
    if (calm.matches) return;
    const w = sweepEl.parentNode.clientWidth, bw = sweepEl.offsetWidth;
    sweepEl.animate([
      { transform: `translateX(${dir > 0 ? w : -bw}px)`, opacity: 0 },
      { opacity: 1, offset: .35 },
      { transform: `translateX(${dir > 0 ? -bw : w}px)`, opacity: 0 }
    ], { duration: 520, easing: 'cubic-bezier(.3, .1, .3, 1)' });
  }

  // Aller à la double page k. scrollTo instantané, puis rien (pas de boucle par image).
  function goTo(k, fx = true) {
    k = Math.max(0, Math.min(spreads - 1, k));
    leaf.scrollTo({ left: k * spreadW, behavior: 'instant' });
    if (k === at) return;
    const dir = Math.sign(k - at);
    at = k;
    show();
    anchor = here();
    if (fx && dir) sweep(dir);
  }

  // Défilement natif du livre (balayage tactile, recherche du navigateur, focus) : la double page suit.
  let syncQ = false;
  leaf.addEventListener('scroll', () => {
    if (syncQ || !isBook()) return;
    syncQ = true;
    requestAnimationFrame(() => {
      syncQ = false;
      const k = Math.round(leaf.scrollLeft / spreadW);
      if (k !== at && k < spreads) { at = k; told = true; show(); anchor = here(); }
    });
  }, { passive: true });
  // Focus clavier dans le livre (Tab, lien suivant) : la double page qui le contient.
  leaf.addEventListener('focusin', (e) => { if (isBook()) requestAnimationFrame(() => goTo(spreadOf(e.target))); });
  // main ne défile jamais en vue Book (un scrollIntoView pourrait le décaler).
  main.addEventListener('scroll', () => { if (isBook() && (main.scrollTop || main.scrollLeft)) main.scrollTo(0, 0); }, { passive: true });

  // Tourner la page : clavier, molette (un cran = une double page), marges extérieures.
  const turn = (k) => { told = true; goTo(k); };
  addEventListener('keydown', (e) => {
    // Visionneuse ou fenêtre de recherche ouverte : leurs touches (Échap, flèches, z) ne touchent pas au livre.
    if (document.querySelector('dialog[open]') || e.defaultPrevented || e.ctrlKey || e.altKey || e.metaKey || typing(e.target)) return;
    const k = e.key;
    if (k === 'Escape' || k === 'u') { close(); return; }
    if (k === 'v') { if (mq.matches) { e.preventDefault(); setView(isBook() ? 'scroll' : 'book'); } return; }
    if (!isBook()) return;
    let to;
    if (k === 'ArrowRight' || k === 'PageDown' || (k === ' ' && !e.shiftKey)) to = at + 1;
    else if (k === 'ArrowLeft' || k === 'PageUp' || (k === ' ' && e.shiftKey)) to = at - 1;
    else if (k === 'Home') to = 0;
    else if (k === 'End') to = spreads - 1;
    else return;
    if (k === ' ' && e.target.closest && e.target.closest('button, summary')) return;
    e.preventDefault();
    turn(to);
  });
  // Molette et pavé tactile : seuil (40 px) puis verrou tant que la rafale continue (160 ms de calme) : un cran ou un geste = une double page.
  // Axe dominant (vertical ou horizontal). Bloc de code ou tableau qui peut encore défiler dans ce sens : il défile.
  let acc = 0, locked = false, lockT = 0;
  main.addEventListener('wheel', (e) => {
    if (!isBook() || e.ctrlKey) return;
    const u = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? innerHeight : 1, x = Math.abs(e.deltaX) > Math.abs(e.deltaY), dv = (x ? e.deltaX : e.deltaY) * u;
    const box = e.target.closest && e.target.closest('.prose figure.highlight, .prose > table');
    if (box) {
      const pos = x ? box.scrollLeft : box.scrollTop, max = x ? box.scrollWidth - box.clientWidth : box.scrollHeight - box.clientHeight;
      if (dv < 0 ? pos > 0 : pos < max - 1) return;
    }
    e.preventDefault();
    clearTimeout(lockT);
    lockT = setTimeout(() => { locked = false; acc = 0; }, 160);
    if (locked) return;
    acc += dv;
    if (Math.abs(acc) >= 40) { locked = true; turn(at + Math.sign(acc)); acc = 0; }
  }, { passive: false });
  // Texte sélectionné hors de la double page (recherche window.find, sélection étendue au clavier) : la page qui le contient.
  document.addEventListener('selectionchange', () => {
    const s = getSelection();
    if (!isBook() || !s.rangeCount || s.isCollapsed || !leaf.contains(s.focusNode)) return;
    const r = document.createRange();
    r.setStart(s.focusNode, s.focusOffset);
    const k = spreadOf(r);
    if (k !== at) turn(k);
  });
  turnP.addEventListener('click', () => turn(at - 1));
  turnN.addEventListener('click', () => turn(at + 1));
  // Clic sur le mur autour du livre : le livre se ferme. Appui et relâché sur le mur lui-même, sans texte sélectionné.
  let onWall = false;
  main.addEventListener('pointerdown', (e) => { onWall = e.button === 0 && e.target === main; });
  main.addEventListener('click', (e) => {
    if (isBook() && onWall && e.target === main && getSelection().isCollapsed) close();
    onWall = false;
  });

  // Ancre dans l'adresse (#section) : la page qui la contient.
  const target = () => { try { return location.hash && document.getElementById(decodeURIComponent(location.hash.slice(1))); } catch (e) { return null; } };
  addEventListener('hashchange', () => { const t = target(); if (t && isBook() && leaf.contains(t)) turn(spreadOf(t)); });

  // Mise en page du livre (chargement, redimensionnement, polices, images) : le lecteur reste sur le même passage.
  let layQ = false;
  function relayout() {
    if (layQ) return;
    layQ = true;
    requestAnimationFrame(() => {
      layQ = false;
      if (!isBook()) return;
      measure();
      // Le repère reste celui du lecteur : sans cela, chaque redimensionnement reculerait au début de la page.
      const a = anchor, k = a ? spreadOf(a) : at < 0 ? 0 : at;
      at = -1;
      goTo(k, false);
      anchor = a;
    });
  }
  new ResizeObserver(relayout).observe(leaf);
  document.fonts.ready.then(relayout);
  leaf.querySelectorAll('img').forEach((im) => { if (!im.complete) im.addEventListener('load', relayout, { once: true }); });

  // Retour vers l'étagère ou un rayon en vue Book : le livre ouvert porte le nom « book » et se referme vers sa place (shelf.js, base.css).
  addEventListener('pageswap', (e) => {
    if (!e.viewTransition || !e.activation || !e.activation.entry || !isBook()) return;
    const u = new URL(e.activation.entry.url), c = setup.dataset.cats;
    if (u.origin !== location.origin || !(u.pathname === setup.dataset.blog || (u.pathname.startsWith(c) && /^[^/]+\/$/.test(u.pathname.slice(c.length))))) return;
    sheet.style.viewTransitionName = 'book';
    e.viewTransition.ready.catch(() => {}); // rejet sans effet si la page part dans le cache de l'historique (shelf.js)
    try { sessionStorage.setItem('dr-vt', setup.dataset.url); } catch (x) {}
  });

  // ---------------------------------------------------------------------------------------------
  // Choix de la vue : Book ou Scroll (localStorage dr-read), bouton v. Le passage en cours est gardé.
  const buttons = [...sheet.querySelectorAll('.views button')];
  const pressed = () => buttons.forEach((b) => b.setAttribute('aria-pressed', String((b.dataset.v === 'book') === isBook())));
  // Aller-retour Book, Scroll, Book sans défilement entre-temps : même repère (les lignes ne coupent pas au même mot dans les deux vues).
  let scrollMark = -1;
  function setView(v) {
    const a = (!isBook() && main.scrollTop === scrollMark && anchor) || here() || anchor;
    try { localStorage.setItem('dr-read', v); } catch (e) {}
    apply(v === 'book', a);
  }
  function apply(book, a) {
    d.classList.toggle('book', book);
    pressed();
    if (isBook()) {
      measure();
      at = -1;
      goTo(a ? spreadOf(a) : 0, false);
      anchor = a;
    } else if (a) {
      // La ligne du repère juste sous la bande épinglée (même point que here()).
      const dy = rectOf(a).top - scrollTop0() - band.offsetHeight - 8;
      if (mainScrolls()) main.scrollTop += dy; else scrollBy(0, dy);
      anchor = a;
      scrollMark = main.scrollTop;
    }
    update();
  }
  buttons.forEach((b) => b.addEventListener('click', () => setView(b.dataset.v)));
  // Écran agrandi ou réduit sous le seuil : vue par défaut (livre si l'écran le permet), sauf choix « scroll » retenu.
  mq.addEventListener('change', () => {
    let v = null;
    try { v = localStorage.getItem('dr-read'); } catch (e) {}
    apply(mq.matches && v !== 'scroll', anchor);
  });

  // ---------------------------------------------------------------------------------------------
  // Images agrandissables (toutes vues) : clic, Entrée ou Espace ouvre la visionneuse (dialog modal, hors de main).
  // Pas les images minuscules (moins de 48 px), ni celles déjà dans un lien vers une autre page.
  const viewer = document.getElementById('viewer');
  const vImg = viewer.querySelector('.vw-img'), vCap = viewer.querySelector('.vw-cap'), vN = viewer.querySelector('.vw-n');
  const vPrev = viewer.querySelector('.vw-prev'), vNext = viewer.querySelector('.vw-next');
  const capOf = (im) => im.title || im.alt || '';
  const zoomable = () => [...leaf.querySelectorAll('.prose img[data-zoom]')];
  let vList = [], vAt = 0, vFrom = null;
  function arm(im) {
    if (im.naturalWidth && im.naturalWidth < 48 && im.naturalHeight < 48) return;
    const a = im.closest('a[href]');
    if (a && a.href !== im.currentSrc && a.href !== im.src) return;
    im.dataset.zoom = '';
    im.tabIndex = 0;
    im.setAttribute('role', 'button');
    im.setAttribute('aria-label', viewer.dataset.enlarge.replace('%s', capOf(im)));
  }
  leaf.querySelectorAll('.prose img').forEach((im) => {
    if (im.complete) arm(im); else im.addEventListener('load', () => arm(im), { once: true });
  });
  leaf.addEventListener('click', (e) => {
    const im = e.target.closest && e.target.closest('img[data-zoom]');
    if (!im) return;
    e.preventDefault();
    openViewer(im);
  });
  leaf.addEventListener('keydown', (e) => {
    const im = e.target.matches && e.target.matches('img[data-zoom]') && e.target;
    if (!im || (e.key !== 'Enter' && e.key !== ' ')) return;
    e.preventDefault(); // Espace ne tourne pas la page
    openViewer(im);
  });
  // Taille réelle utile seulement si l'image naturelle dépasse nettement la place à l'écran.
  const canGrow = () => vImg.naturalWidth > vImg.clientWidth * 1.25 || vImg.naturalHeight > vImg.clientHeight * 1.25;
  function showImage(i) {
    vAt = Math.max(0, Math.min(vList.length - 1, i));
    const im = vList[vAt];
    viewer.classList.remove('real');
    vImg.classList.remove('can');
    vImg.src = im.currentSrc || im.src;
    vImg.alt = im.alt || '';
    vCap.textContent = capOf(im);
    const many = vList.length > 1;
    vPrev.hidden = vNext.hidden = !many;
    vPrev.disabled = vAt === 0;
    vNext.disabled = vAt === vList.length - 1;
    vN.textContent = many ? vAt + 1 + ' / ' + vList.length : '';
    viewer.scrollTo(0, 0);
  }
  vImg.addEventListener('load', () => vImg.classList.toggle('can', canGrow()));
  function openViewer(im) {
    vList = zoomable();
    vFrom = im;
    viewer.classList.remove('closing');
    showImage(vList.indexOf(im));
    viewer.showModal();
    viewer.querySelector('.vw-x').focus({ preventScroll: true });
  }
  // Fermeture : fondu (sauf mouvement réduit), puis le focus revient sur l'image d'origine (sans défiler).
  let closeT = 0;
  function closeViewer() {
    if (!viewer.open || viewer.classList.contains('closing')) return;
    viewer.classList.add('closing');
    closeT = setTimeout(() => viewer.close(), calm.matches ? 0 : 200);
  }
  viewer.addEventListener('close', () => {
    clearTimeout(closeT);
    viewer.classList.remove('closing', 'real');
    if (vFrom) vFrom.focus({ preventScroll: true });
  });
  viewer.addEventListener('cancel', (e) => { e.preventDefault(); closeViewer(); }); // Échap
  // Ajustée ou taille réelle : clic sur l'image ou z. Au passage en taille réelle, le point cliqué reste sous le pointeur.
  function toggleReal(x, y) {
    if (!viewer.classList.contains('real') && !vImg.classList.contains('can')) return;
    const r = vImg.getBoundingClientRect(), fx = x === undefined ? .5 : (x - r.left) / r.width, fy = y === undefined ? 0 : (y - r.top) / r.height;
    viewer.classList.toggle('real');
    if (viewer.classList.contains('real')) {
      const m = vImg.getBoundingClientRect();
      viewer.scrollBy(m.left + fx * m.width - (x === undefined ? innerWidth / 2 : x), m.top + fy * m.height - (y === undefined ? 24 : y));
    }
  }
  viewer.addEventListener('click', (e) => {
    if (e.target === viewer) closeViewer(); // clic sur le fond
    else if (e.target === vImg) toggleReal(e.clientX, e.clientY);
  });
  viewer.querySelector('.vw-x').addEventListener('click', closeViewer);
  vPrev.addEventListener('click', () => showImage(vAt - 1));
  vNext.addEventListener('click', () => showImage(vAt + 1));
  // Sur la fenêtre : un bouton désactivé au bout de la liste rend le focus au document, les touches doivent encore marcher.
  addEventListener('keydown', (e) => {
    if (!viewer.open || e.ctrlKey || e.altKey || e.metaKey) return;
    if (e.key === 'ArrowLeft' && vList.length > 1) showImage(vAt - 1);
    else if (e.key === 'ArrowRight' && vList.length > 1) showImage(vAt + 1);
    else if (e.key === 'z') toggleReal();
    else return;
    e.preventDefault();
  });

  // Départ.
  pressed();
  if (isBook()) {
    measure();
    const t = target();
    goTo(t && leaf.contains(t) ? spreadOf(t) : 0, false);
    anchor = t && leaf.contains(t) ? t : here();
  }
  update();
})();
