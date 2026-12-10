// Herbier : une plante par poste, une fleur par projet. Les données viennent de window.CV, les libellés de window.UI.
(() => {
  const C = window.CV, UI = window.UI;
  const $ = s => document.querySelector(s);
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // Un logo remplace le nom en texte : la marque, puis le nom dessiné à côté.
  const isDark = () => document.documentElement.classList.contains('dark');
  const brand = p => p.lockup ? `<span class="lockup"><img src="${p.lockup}${isDark() ? '-dark' : ''}.svg" alt="${p.name}" /></span>`
    : p.wordmark ? `<span class="lockup duo"><img src="${p.logo}" alt="" /><img src="${p.wordmark}" alt="${p.name}" /></span>` : '';
  const perso = Object.assign({ id: 'perso' }, UI.perso);
  const role = id => id === 'perso' ? perso : C.roles.find(r => r.id === id);
  const proj = id => C.projects.find(p => p.id === id);
  const f = n => n.toFixed(1), rad = d => d * Math.PI / 180;
  let current = 'accueil', blocks = [];

  // Géométrie : courbe quadratique, tige effilée, feuille, fleur.
  const quad = (a, b, c) => t => [(1 - t) * (1 - t) * a[0] + 2 * (1 - t) * t * b[0] + t * t * c[0], (1 - t) * (1 - t) * a[1] + 2 * (1 - t) * t * b[1] + t * t * c[1]];
  const dir = (B, t) => { const [x1, y1] = B(Math.max(0, t - .02)), [x2, y2] = B(Math.min(1, t + .02)); return Math.atan2(y2 - y1, x2 - x1); };
  function taper(B, w0, w1) {
    const L = [], R = [];
    for (let i = 0; i <= 14; i++) {
      const t = i / 14, [x, y] = B(t), a = dir(B, t), w = (w0 + (w1 - w0) * Math.pow(t, .7)) / 2;
      L.push(`${f(x - Math.sin(a) * w)},${f(y + Math.cos(a) * w)}`); R.unshift(`${f(x + Math.sin(a) * w)},${f(y - Math.cos(a) * w)}`);
      if (i % 2 === 0) blocks.push({ x, y, w: 1 });
    }
    return `M${L.join('L')}L${R.join('L')}Z`;
  }
  const line = B => { const [a, b, c] = [B(0), B(.5), B(1)]; return `M${f(a[0])},${f(a[1])}Q${f(2 * b[0] - (a[0] + c[0]) / 2)},${f(2 * b[1] - (a[1] + c[1]) / 2)} ${f(c[0])},${f(c[1])}`; };
  function leaf(x, y, L, a) {
    const cx = x + Math.cos(a) * L, cy = y + Math.sin(a) * L;
    return `<ellipse class="leaf" cx="${f(cx)}" cy="${f(cy)}" rx="${f(L)}" ry="${f(L * .32)}" transform="rotate(${f(a * 180 / Math.PI)} ${f(cx)} ${f(cy)})"/>`;
  }
  const pair = (B, t, L) => { const [x, y] = B(t), a = dir(B, t); return leaf(x, y, L, a - 1) + leaf(x, y, L, a + 1); };
  function flower(p, x, y, R, turn) {
    const m = p.stack.length;
    blocks.push({ x, y, w: 40 });
    return `<g class="flower" data-id="${p.id}" tabindex="0" role="button" aria-label="${p.name}, ${p.metric}" transform="translate(${f(x)},${f(y)})">
      <circle class="area" r="${f(Math.max(R, 15))}"/><g class="head">${Array.from({ length: m }, (_, j) =>
        `<ellipse class="petal" fill="${p.color}" cy="${f(-R * .56)}" rx="${f(R * .34)}" ry="${f(R * .56)}" transform="rotate(${f(j * 360 / m + turn)})"/>`).join('')}<circle class="heart" r="${f(R * .17)}"/></g></g>`;
  }
  // Une branche a son propre point d'attache : elle oscille autour de lui.
  const branch = (ax, ay, inner) => `<g class="branch" style="--ax:${f(ax)}px;--ay:${f(ay)}px">${inner}</g>`;

  function draw() {
    const el = $('#plants'), W = el.clientWidth, H = el.clientHeight;
    if (!W || !H) return;
    const u = Math.min(1, W / 700), ground = H - 22, max = ground - 44 * u;
    const slots = [1, 1, 1, 1.05, 1.6, 1.6], total = slots.reduce((a, b) => a + b);
    const plants = [...C.roles.map(r => r.id), 'perso'];
    blocks = [];
    let s = '', acc = 0;
    plants.forEach((id, i) => {
      const x = 12 * u + (W - 120 * u) * (acc + slots[i] / 2) / total; acc += slots[i];
      const r = role(id), dur = id === 'perso' ? 1 : r.to - r.from, h = max * (.26 + .74 * Math.min(dur, 5) / 5);
      const thick = (2.6 + dur * 1.7) * u, sway = (i % 2 ? 1 : -1) * 20 * u;
      const mine = C.projects.filter(p => p.role === id && p.kind === 'pro');
      let g = '', trunkB;

      if (id === 'perso') {
        // Bouquet : une tige par projet personnel, liées près du pied.
        const list = C.projects.filter(p => p.kind === 'perso'), n = list.length;
        trunkB = quad([x, ground], [x, ground - max * .12], [x, ground - max * .22]);
        list.forEach((p, k) => {
          // Éventail régulier : les tiges du centre sont plus hautes, une sur deux est un peu plus courte.
          const q = n > 1 ? k / (n - 1) : .5, L = max * (.3 + .17 * Math.sin(Math.PI * q) - (k % 2) * .045), a = rad(-28 + 58 * q), tip = [x + Math.sin(a) * L, ground - Math.cos(a) * L];
          const B = quad([x + (k - (n - 1) / 2) * 1.8 * u, ground], [x + Math.sin(a) * L * .18, ground - L * .55], tip);
          g += branch(x, ground - max * .1, `<path class="trunk" d="${taper(B, 2.6 * u, 1.2 * u)}"/>${pair(B, .62, 8 * u)}${flower(p, tip[0], tip[1], 14 * u, k * 23)}`);
        });
        g += `<path class="tie" d="M${f(x - 7 * u)},${f(ground - max * .075)}L${f(x + 7 * u)},${f(ground - max * .085)}M${f(x - 6 * u)},${f(ground - max * .095)}L${f(x + 6 * u)},${f(ground - max * .1)}"/>`;
      } else if (id === 'lead') {
        // Tronc commun, plus gros en bas. Une mission fleurit au sommet, les autres sur des branches étagées.
        const top = [x + sway * .3, ground - h * .8];
        trunkB = quad([x, ground], [x + sway * .7, ground - h * .4], top);
        g += `<path class="trunk" d="${taper(trunkB, thick * 1.35, 1.5 * u)}"/>${pair(trunkB, .1, 12 * u)}${pair(trunkB, .62, 10 * u)}${pair(trunkB, .8, 9 * u)}`;
        g += branch(top[0], top[1], flower(proj('docmed'), top[0], top[1], 23 * u, 19));
        [['hm', .24, -30, .34], ['sirh', .42, -18, .3], ['gac', .5, 24, .26]].forEach(([pid, t, deg, len], k) => {
          const from = trunkB(t), L = h * len, a = rad(deg), tip = [from[0] + Math.sin(a) * L, from[1] - Math.cos(a) * L];
          const B = quad(from, [from[0] + Math.sin(a) * L * .55, from[1] - L * .38], tip);
          g += branch(from[0], from[1], `<path class="trunk" d="${taper(B, 4.2 * u, 1.3 * u)}"/>${pair(B, .4, 10 * u)}${pair(B, .7, 9 * u)}${flower(proj(pid), tip[0], tip[1], 23 * u, k * 23)}`);
        });
      } else {
        trunkB = quad([x, ground], [x + sway, ground - h / 2], [x + sway * .3, ground - h]);
        g += `<path class="trunk" d="${taper(trunkB, thick, 1.5 * u)}"/>`;
        if (id === 'pmo') {
          // 6 rameaux de 5 feuilles : 30 feuilles, une par projet du portefeuille.
          for (let k = 0; k < 6; k++) {
            const t = .3 + k * .12, [px, py] = trunkB(t), sd = k % 2 ? 1 : -1, L = (52 - k * 4) * u;
            const B = quad([px, py], [px + sd * L * .6, py - L * .25], [px + sd * L * .92, py - L * .62]), end = B(1);
            g += branch(px, py, `<path class="trunk" d="${taper(B, 2.4 * u, 1 * u)}"/>${pair(B, .38, 8 * u)}${pair(B, .72, 7.5 * u)}${leaf(end[0], end[1], 7.5 * u, dir(B, 1))}`);
          }
        } else {
          const leafTop = mine.length ? .55 : .96, pairs = Math.max(2, Math.round(dur * 2.2 * leafTop));
          for (let k = 1; k <= pairs; k++) g += pair(trunkB, leafTop * k / pairs, (15 - 6 * leafTop * k / pairs) * u);
          mine.forEach((p, k) => {
            const tip = k === mine.length - 1, t = tip ? 1 : .68, [px, py] = trunkB(t), sd = k % 2 ? 1 : -1, len = tip ? 0 : 36 * u;
            const end = [px + sd * len * .82, py - len * .55], B = quad([px, py], [px + sd * len * .3, py - len * .5], end);
            g += branch(px, py, `${tip ? '' : `<path class="trunk" d="${taper(B, 2 * u, 1.1 * u)}"/>`}${flower(p, end[0], end[1], 23 * u, k * 17)}`);
          });
        }
      }
      s += `<g class="plant" data-plant="${id}" style="--x:${f(x)}px;--g:${f(ground)}px;--d:${f(5.4 + (i * 1.9) % 3.3)}s;--o:${f(-i * 1.7)}s;--r:${f(i * .12)}s"><g class="lean">
        <path class="hit" data-id="${id}" tabindex="0" role="button" aria-label="${r.role}, ${r.org}, ${r.period}" d="${line(trunkB)}"/>${g}</g></g>
        ${id === 'perso' ? '' : `<text class="yr" x="${f(x)}" y="${H - 4}">${Math.floor(r.from)}</text>`}`;
    });
    el.setAttribute('viewBox', `0 0 ${W} ${H}`);
    $('#wire').setAttribute('viewBox', `0 0 ${W} ${H}`);
    el.innerHTML = s;
    mark();
  }

  // Étoffe derrière le texte : [largeur relative, teinture, couleur des liserés].
  const bands = [[1, 'silk', 'madder'], [1, 'madder', 'silk'], [1, 'green', 'silk']];
  function cloth() {
    const el = $('#cloth'), W = el.clientWidth, H = el.clientHeight;
    if (!W || !H) return;
    const fr = 13, top = fr + 6, bot = H - fr - 6, total = bands.reduce((n, b) => n + b[0], 0);
    let x = 8, s = '';
    bands.forEach(([share, dye, edge], i) => {
      const w = (W - 16) * share / total;
      let fringe = '';
      for (let t = x + 2, n = 0; t < x + w - 1; t += 5, n++) { const j = Math.sin(n * 12.9 + i) * 2; fringe += `M${f(t)},${top}L${f(t + j)},${top - fr}M${f(t)},${bot}L${f(t - j)},${bot + fr}`; }
      s += `<path d="${fringe}" stroke="var(--${dye})" stroke-width="2"/><rect x="${f(x)}" y="${top}" width="${f(w + .5)}" height="${bot - top}" fill="var(--${dye})"/>` +
        [5.75, 10.75, w - 10.75, w - 5.75].map(d => `<path d="M${f(x + d)},${top}V${bot}" stroke="var(--${edge})" stroke-width="1.5"/>`).join('');
      x += w;
    });
    el.setAttribute('viewBox', `0 0 ${W} ${H}`);
    el.innerHTML = `<defs>
        <pattern id="weave" width="6" height="6" patternUnits="userSpaceOnUse"><rect width="6" height="3" fill="#000" opacity=".13"/><rect width="3" height="6" fill="#fff" opacity=".09"/></pattern>
        <filter id="hand" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".02" numOctaves="2" seed="4"/><feDisplacementMap in="SourceGraphic" scale="5"/></filter>
      </defs><g filter="url(#hand)">${s}<rect x="8" y="${top}" width="${W - 16}" height="${bot - top}" fill="url(#weave)"/></g>`;
  }

  function mark() {
    document.querySelectorAll('#plants .on').forEach(e => e.classList.remove('on'));
    document.querySelectorAll(`#plants .flower[data-id="${current}"], #plants .plant[data-plant="${current}"]`).forEach(e => e.classList.add('on'));
  }
  function pane(id) {
    const p = proj(id), r = role(id);
    if (p) return `<p class="kick">${p.kind === 'pro' ? p.org : UI.personal}, ${p.sector.length > 3 ? p.sector.toLowerCase() : p.sector}</p><h2>${brand(p) || p.name}</h2><p>${p.desc}</p><p class="dim">${p.metric}. ${p.stack.join(', ')}.</p>${p.url ? `<p><a href="${p.url}">${p.url.replace('https://', '')}</a></p>` : ''}`;
    if (r) return `<p class="kick">${r.org}, ${r.period}</p><h2>${r.role}</h2><p>${r.note}</p><p class="dim">${C.projects.filter(x => id === 'perso' ? x.kind === 'perso' : x.role === id && x.kind === 'pro').map(x => x.name).join(', ')}</p>`;
    if (id === 'stack') return `<dl>${C.stack.map(g => `<dt>${g.group}</dt><dd>${g.items.join(', ')}</dd>`).join('')}</dl>`;
    if (id === 'contact') return `<p>${C.offer}</p><p>${C.contact.slice(0, 3).map(c => `<a href="${c.href}">${c.text}</a>`).join('<br>')}</p>`;
    return `<p>${C.pitch}</p><p>${C.quote}</p><p><button class="link" data-tab="contact">${UI.cta}</button></p>`;
  }
  function show(id) {
    current = id;
    $('#pane').innerHTML = pane(id);
    document.querySelectorAll('nav button').forEach(b => b.classList.toggle('on', b.dataset.tab === id));
    mark();
  }

  // Légende de survol. La boîte cherche la place libre la plus proche : elle évite les plantes et les bords.
  let tracked = null, fixed = null, box = null, muted = null, bounceEnd = 0;
  const target = t => { const fl = t.closest('.flower'), pl = t.closest('.plant'); return fl ? { el: fl, id: fl.dataset.id } : pl ? { el: pl, id: pl.dataset.plant } : null; };
  const middle = el => { const s = $('.stage').getBoundingClientRect(), b = el.getBoundingClientRect(); return [b.left + b.width / 2 - s.left, b.top + b.height / 2 - s.top]; };
  const anchor = () => fixed || middle(tracked.el);
  function wire() {
    if (!tracked) return;
    const [ax, ay] = anchor(), { x, y, w, h } = box;
    const tx = ax < x ? x : ax > x + w ? x + w : ax, ty = tx === ax ? (ay < y ? y : y + h) : Math.max(y + 14, Math.min(y + h - 14, ay));
    const kx = tx === ax ? ax : ax + Math.sign(tx - ax) * Math.min(Math.abs(ty - ay), Math.abs(tx - ax));
    $('#wire path').setAttribute('d', `M${f(ax)},${f(ay)}L${f(kx)},${f(ty)}L${f(tx)},${f(ty)}`);
    $('#wire rect').setAttribute('x', f(tx - 3)); $('#wire rect').setAttribute('y', f(ty - 3));
    requestAnimationFrame(wire);
  }
  // Une fleur garde son fil attaché pendant qu'elle bouge. Pour une tige, le fil part du point survolé.
  function tipOn(hit, at) {
    const p = proj(hit.id), r = role(hit.id), tip = $('#tip'), st = $('.stage'), start = !tracked;
    tracked = hit; fixed = at || null;
    // La boîte prend une teinte légère : la couleur de la fleur, ou celle de la tige.
    tip.style.setProperty('--tint', p ? p.color : 'var(--stem)');
    tip.innerHTML = p ? `<i>${p.kind === 'pro' ? p.org : UI.personal}</i>${brand(p) || `<b>${p.name}</b>`}${p.desc}<span>${p.metric}</span>`
      : `<i>${r.org}, ${r.period}</i><b>${r.role}</b>${r.note}`;
    const W = st.clientWidth, H = st.clientHeight, w = tip.offsetWidth, h = tip.offsetHeight, [ax, ay] = anchor();
    let best = null;
    for (let x = 6; x <= W - w - 6; x += 24) for (let y = 6; y <= H - h - 26; y += 24) {
      const hits = blocks.reduce((n, b) => n + (b.x > x - 26 && b.x < x + w + 26 && b.y > y - 26 && b.y < y + h + 26 ? b.w : 0), 0);
      const gap = Math.hypot(Math.max(x - ax, 0, ax - x - w), Math.max(y - ay, 0, ay - y - h));
      const score = hits * 6 + (gap < 30 ? 400 : 0) + gap * .25;
      if (!best || score < best.score) best = { x, y, w, h, score };
    }
    box = best;
    tip.style.left = best.x + 'px'; tip.style.top = best.y + 'px';
    $('#wire').classList.remove('show'); tip.classList.remove('show');
    void tip.offsetWidth;
    $('#wire').classList.add('show'); tip.classList.add('show');
    if (start) wire();
  }
  function tipOff() { tracked = null; $('#wire').classList.remove('show'); $('#tip').classList.remove('show'); }

  const stage = $('#plants');
  const isFlower = hit => hit.el.classList.contains('flower');
  stage.addEventListener('pointerover', e => {
    const hit = e.pointerType === 'mouse' && target(e.target), s = stage.getBoundingClientRect();
    if (hit && hit.id !== muted && (!tracked || hit.id !== tracked.id)) tipOn(hit, isFlower(hit) ? null : [e.clientX - s.left, e.clientY - s.top]);
  });
  stage.addEventListener('pointerout', e => { if (!(e.relatedTarget && e.relatedTarget.closest && target(e.relatedTarget))) { tipOff(); if (performance.now() > bounceEnd) muted = null; } });
  stage.addEventListener('focusin', e => { const hit = e.target.matches(':focus-visible') && target(e.target); if (hit) tipOn(hit, isFlower(hit) ? null : middle(hit.el.querySelector('.trunk'))); });
  stage.addEventListener('focusout', tipOff);
  // Thème : le bouton bascule, enregistre le choix et recharge le détail (logos clairs ou sombres).
  function theme(dark) {
    document.documentElement.classList.toggle('dark', dark);
    $('#theme').setAttribute('aria-label', $('#theme').dataset[dark ? 'dark' : 'light']);
  }
  $('#theme').addEventListener('click', () => {
    theme(!isDark());
    try { localStorage.setItem('dr-theme', isDark() ? 'dark' : 'light'); } catch (e) {}
    $('#pane').innerHTML = pane(current);
  });
  theme(isDark());

  document.addEventListener('click', e => {
    const tab = e.target.closest('[data-tab]'), hit = !tab && target(e.target);
    if (!tab && !hit) return;
    show(tab ? tab.dataset.tab : hit.id);
    tipOff();
    // Le détail est à droite : la légende reste fermée tant que la souris ne quitte pas l'élément.
    // Le rebond déplace la plante sous la souris : ces sorties ne comptent pas.
    muted = hit ? hit.id : null;
    bounceEnd = performance.now() + 1300;
    // Au clic, la plante plie puis se redresse, la fleur s'ouvre.
    if (calm || !hit) return;
    const way = Math.random() < .5 ? -1 : 1;
    hit.el.closest('.plant').querySelector('.lean').animate([0, 1.6, -.9, .35, 0].map(a => ({ transform: `rotate(${a * way}deg)` })), { duration: 1100, easing: 'ease-out' });
    if (isFlower(hit)) hit.el.querySelector('.head').animate([{ transform: 'scale(1)' }, { transform: 'scale(1.42) rotate(8deg)' }, { transform: 'scale(1.32)' }], { duration: 600, easing: 'cubic-bezier(.34, 1.56, .64, 1)' });
  });
  const order = [...C.roles.map(r => r.id), 'perso', ...C.projects.map(p => p.id)];
  document.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key], t = e.target.closest && e.target.closest('#plants [data-id]');
    if (step) { show(order[(order.indexOf(current) + step + order.length) % order.length]); e.preventDefault(); }
    else if ((e.key === 'Enter' || e.key === ' ') && t) { t.dispatchEvent(new MouseEvent('click', { bubbles: true })); e.preventDefault(); }
    else if (e.key === 'Escape') { show('accueil'); tipOff(); }
  });
  new ResizeObserver(() => { tipOff(); draw(); }).observe(stage);
  new ResizeObserver(cloth).observe($('#cloth'));

  const hash = location.hash.slice(1);
  show(order.includes(hash) || hash === 'stack' || hash === 'contact' ? hash : 'accueil');
})();
