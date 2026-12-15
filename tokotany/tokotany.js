// Tokotany: script of the home page (/ and /en/). No library.
// It inlines the SVG assets, shows the bubble, opens the card for each object, sends the egrets, switches the theme and handles the keys.
// The page gives its data and its interface strings in window.CV and window.UI; the career and the stack come from the sheet HTML.
(() => {
  const CV = window.CV, UI = window.UI;
  const root = document.documentElement;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const small = matchMedia('not all and (min-width: 1024px) and (orientation: landscape)'); // same query as the page layout
  const touch = matchMedia('(hover: none)');
  const $ = s => document.querySelector(s);
  const board = $('#board'), pitch = $('#pitch'), card = $('#card'), body = $('#card-body'), back = $('#back');
  const stage = $('.stage'), yard = $('.yard'), bubble = $('#bubble');
  const byId = Object.fromEntries(CV.projects.map(p => [p.id, p]));
  const MORE = ['dwh', 'gac', 'controle', 'expense', 'muse', 'assistant', 'image', 'openclaw'];
  const CTRL = '.obj, .box, .door';
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const rnd = (a, b) => a + Math.random() * (b - a);

  // Theme button: label tells the next mode; the choice is saved.
  const themeBtn = $('#theme');
  const label = () => {
    const t = root.classList.contains('dark') ? UI.light : UI.dark;
    themeBtn.setAttribute('aria-label', t);
    themeBtn.title = t;
  };
  themeBtn.addEventListener('click', () => {
    const dark = root.classList.toggle('dark');
    try { localStorage.setItem('dr-theme', dark ? 'dark' : 'light'); } catch (e) {}
    label();
  });
  label();

  // Pitch: shown in the card area while no object is open.
  pitch.insertAdjacentHTML('beforeend', `<p>${esc(CV.pitch)}</p><p class="quote">${esc(CV.quote)}</p>` +
    `<button class="link" type="button" data-open="contact">${esc(UI.cta)}</button><p class="place">${esc(CV.place)}</p>`);

  // Contact icons (lucide paths; X from tabler brand-x), found from the address.
  const ICON = {
    mail: '<rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>',
    linkedin: '<path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z"/><rect width="4" height="12" x="2" y="9"/><circle cx="4" cy="4" r="2"/>',
    github: '<path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.4 5.4 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4"/><path d="M9 18c-4.51 2-5-2-7-2"/>',
    x: '<path d="M4 4l11.7 16H20L8.3 4z"/><path d="M4 20l6.8-6.8m2.4-2.4L20 4"/>'
  };
  const icon = c => ICON[c.href.startsWith('mailto:') ? 'mail' : (c.href.match(/\/\/(?:www\.)?(linkedin|github|x)\.com\//) || [])[1]];
  const links = CV.contact.filter(c => c.href); // a contact without address is not shown

  // Card views.
  const logo = p => p.lockup ? `<img src="${esc(p.lockup)}.svg" alt="${esc(p.name)}">`
    : p.logo ? `<img src="${esc(p.logo)}" alt=""><img src="${esc(p.wordmark)}" alt="${esc(p.name)}">` : '';
  const project = p => `<div class="part">
      <p class="kicker">${esc(p.kind === 'perso' ? UI.personal : p.sector + ' · ' + p.org)}</p>
      ${logo(p) ? `<h2 class="lockup" data-name="${esc(p.name)}">${logo(p)}</h2>` : `<h2>${esc(p.name)}</h2>`}
      <p class="metric">${esc(p.metric)}</p>
      ${p.url || p.code ? `<p class="links">${p.url ? `<a class="more" href="${esc(p.url)}">${esc(UI.see)}</a>` : ''}${(p.code || []).map(c =>
        `<a class="more code" href="${esc(c.href)}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON.github}</svg>${esc(c.text)}</a>`).join('')}</p>` : ''}
      <p class="desc">${esc(p.desc)}</p>
      <p class="tech">${p.stack.map(esc).join(' · ')}</p>
    </div>`;
  const views = {
    more: () => `<h2>${esc(UI.more)}</h2><ul class="rows">${MORE.map(id =>
      `<li><button type="button" data-sub="${id}"><b>${esc(byId[id].name)}</b><i>${esc(byId[id].metric)}</i></button></li>`).join('')}</ul>`,
    contact: () => `<h2>${esc(UI.contact)}</h2><p class="desc">${esc(CV.offer)}</p><ul class="contact">${links.map(c =>
      `<li><span class="group">${esc(c.label)}</span><a href="${esc(c.href)}">${esc(c.text)}</a></li>`).join('')}</ul>` +
      `<p class="group">${esc(UI.latest)}</p><a class="desc" href="${esc(CV.latest.href)}">${esc(CV.latest.title)}</a>`,
    avatar: () => `<h2>${esc(UI.cta)}</h2><ul class="contact icons">${links.filter(icon).map(c =>
      `<li><a href="${esc(c.href)}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icon(c)}</svg>${esc(c.text)}</a></li>`).join('')}</ul>`,
    door: () => `<h2>${esc($('.door').dataset.name)}</h2><a class="more" href="${esc($('.door').href)}">${esc(UI.enter)}</a>`,
    // Career and stack: the same content as the sheet under the yard (one source, in the page HTML).
    parcours: () => `<h2>${esc(UI.parcours)}</h2>` + $('#career-body').innerHTML,
    stack: () => `<h2>${esc(UI.stack)}</h2>` + $('#stack-body').innerHTML
  };

  // Name and metric of a control: data-name / data-metric, else the project.
  const info = el => {
    const ids = el.dataset.open.split(' '), p = byId[ids[0]];
    return [el.dataset.name || p.name, el.dataset.metric || (ids.length > 1 ? `${ids.length} ${UI.projects}` : p ? p.metric : `${MORE.length} ${UI.projects}`)];
  };
  document.querySelectorAll(CTRL).forEach(el => {
    if (el.hasAttribute('aria-label')) return;
    const t = info(el).join(', ');
    el.setAttribute('aria-label', t);
    el.title = t;
  });

  // Bubble: one paper tip, moved next to the hovered or focused control. It never covers the drawing.
  // data-tip: empty top band of the drawing (smoke), in stage units; the bubble may cover it.
  // data-at="x y": a stage point; the bubble goes to its right (for a drawing with no free room above).
  // The avatar bubble says hello and tells how to use the yard.
  let tip = null, current = null; // current: element whose drawing is "on"
  const isOpen = () => board.classList.contains('open');
  const hide = () => { tip = null; bubble.classList.remove('on'); };
  const tipOn = el => {
    if (el === current && isOpen()) return hide();
    tip = el;
    const hello = el.dataset.open === 'avatar';
    const [name, metric] = hello ? [UI.hello, touch.matches ? UI.helloTouch : UI.helloHover] : info(el);
    bubble.innerHTML = `<b>${esc(name)}</b><p>${esc(metric).replace(/\([^)]*\)/g, '<span>$&</span>')}</p><i class="tail"></i>`; // a licence in brackets stays on one line
    bubble.classList.toggle('wide', hello);
    const s = stage.getBoundingClientRect(), r = (el.querySelector('.art > svg') || el).getBoundingClientRect();
    const u = s.width / 1280, bw = bubble.offsetWidth, bh = bubble.offsetHeight, gap = 12 * u, pad = 10 * u;
    const top = r.top - s.top + (+el.dataset.tip || 0) * u, cx = r.left + r.width / 2 - s.left;
    let cy = (top + r.bottom - s.top) / 2, side = 'b', x = cx - bw / 2, y = top - bh - gap;
    if (el.dataset.at) {
      const [ax, ay] = el.dataset.at.split(' ').map(v => v * u);
      side = 'l'; x = ax + gap; cy = ay; y = cy - bh / 2;
    } else if (y < 80 * u) { // no room above (header): beside the drawing, right first
      side = 'l'; y = cy - bh / 2; x = r.right - s.left + gap;
      if (x + bw > s.width - pad) { side = 'r'; x = r.left - s.left - gap - bw; }
    }
    x = Math.min(Math.max(x, pad), s.width - bw - pad);
    y = Math.min(Math.max(y, pad), s.height - bh - pad);
    const t = side === 'b' ? cx - x : cy - y, len = side === 'b' ? bw : bh;
    bubble.dataset.side = side;
    bubble.style.left = x + 'px';
    bubble.style.top = y + 'px';
    bubble.style.setProperty('--tail', Math.min(Math.max(t, 14 * u), len - 14 * u) + 'px');
    bubble.classList.add('on');
  };
  stage.addEventListener('pointerover', e => {
    if (e.pointerType !== 'mouse' || small.matches) return;
    const el = e.target.closest(CTRL);
    if (el !== tip) el ? tipOn(el) : hide();
  });
  stage.addEventListener('pointerleave', hide);
  stage.addEventListener('focusin', e => {
    const el = e.target.closest(CTRL);
    if (el && el.matches(':focus-visible') && !small.matches) tipOn(el);
  });
  stage.addEventListener('focusout', hide);

  // Card.
  const target = el => el && (el.querySelector('.art > svg') || (el.dataset.on && $(`svg.asset[data-asset="${el.dataset.on}"]`)));
  const setOn = el => {
    target(current)?.classList.remove('is-on');
    current = el;
    target(el)?.classList.add('is-on');
  };
  const show = (html, sub) => {
    body.innerHTML = html;
    body.scrollTop = 0;
    back.hidden = !sub;
    body.querySelectorAll('h2.lockup img').forEach(img => img.addEventListener('error', () => {
      const h = img.closest('h2');
      h.className = '';
      h.textContent = h.dataset.name;
    }));
    board.classList.add('open');
    pitch.inert = true;
    card.inert = false;
  };
  const close = () => {
    board.classList.remove('open');
    pitch.inert = false;
    card.inert = true;
    setOn(null);
  };
  const open = (key, el) => {
    setOn(el);
    hide();
    show(views[key] ? views[key]() : key.split(' ').map(id => project(byId[id])).join(''));
  };

  document.addEventListener('click', e => {
    const sub = e.target.closest('[data-sub]');
    if (sub) return show(project(byId[sub.dataset.sub]), true);
    const t = e.target.closest('[data-open]');
    if (!t) return;
    const own = t.matches(CTRL);
    if (t.matches('.door')) {
      if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      // Touch or small screen: the first tap shows the door card, the second tap enters.
      if ((small.matches || touch.matches) && !(t === current && isOpen())) return open('door', t);
      setOn(t);
      hide();
      setTimeout(() => { location.href = t.href; }, still ? 0 : 650);
      return;
    }
    if (own && t === current && isOpen()) return close();
    open(t.dataset.open, own ? t : null);
  });
  back.addEventListener('click', () => show(views.more()));
  $('#close').addEventListener('click', close);
  addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    hide();
    if (isOpen()) close();
  });

  // Screen readers: every project without the scene.
  $('#all').innerHTML = CV.projects.map(p => `<li><button type="button" tabindex="-1" data-open="${p.id}">${esc(p.name)}, ${esc(p.metric)}</button></li>`).join('');

  // Assets: fetch each file once, then inline it in every slot that uses it.
  const files = {};
  const get = name => (files[name] ||= fetch(`/tokotany/assets/${name}.svg`).then(r => r.ok ? r.text() : Promise.reject(new Error(name + '.svg: ' + r.status))));
  const jobs = [...document.querySelectorAll('[data-asset]')].map(el => {
    const name = el.dataset.asset;
    return get(name).then(t => {
      (el.querySelector('.art') || el).insertAdjacentHTML('afterbegin', t.repeat(+el.dataset.n || 1));
      if (el.dataset.crop) el.querySelectorAll('svg').forEach(svg => { // data-crop="x y w h": show only this part of the drawing
        const [, , w, h] = el.dataset.crop.split(' ');
        svg.setAttribute('viewBox', el.dataset.crop);
        svg.setAttribute('width', w);
        svg.setAttribute('height', h);
      });
      if (name !== 'herbes') return;
      // Tufts: random size and sway phase.
      el.style.transform = `scale(${rnd(0.7, 1.2).toFixed(2)})`;
      const d = `${(-Math.random() * 6).toFixed(2)}s`;
      el.querySelectorAll('svg *').forEach(n => { n.style.animationDelay = d; });
    }, err => console.warn(err.message));
  });

  // Clouds: random phase, so that they are spread at load.
  document.querySelectorAll('.cloud').forEach(el => { el.style.animationDelay = `${(-Math.random() * parseFloat(el.style.getPropertyValue('--d'))).toFixed(1)}s`; });

  // Birds: every 7 to 18 s, 3 to 5 egrets fly over. At most 2 groups at once. None at night or with reduced motion.
  let flocks = 0;
  const fly = () => {
    setTimeout(fly, rnd(7000, 18000));
    if (flocks >= 2 || document.hidden || root.classList.contains('dark')) return;
    const n = 3 + Math.floor(Math.random() * 3), ltr = Math.random() < .5;
    const lead = ltr ? n - 1 : 0; // the first bird flies in front, the others trail behind and lower
    flocks++;
    get('vorompotsy').then(svg => {
      const f = document.createElement('div');
      f.className = 'flock' + (ltr ? '' : ' rtl');
      f.setAttribute('aria-hidden', 'true');
      const s = stage.getBoundingClientRect(), y = yard.getBoundingClientRect(), u = s.width / 1280;
      f.style.top = `${rnd(4, 25 - n * 1.2).toFixed(1)}rem`;
      f.innerHTML = Array.from({ length: n }, (_, i) => `<span class="bird" style="--w:40;margin-top:${(Math.abs(i - lead) * 1.2 + rnd(0, .8)).toFixed(2)}rem;animation-delay:${(-rnd(0, 3)).toFixed(2)}s">${svg}</span>`).join('');
      stage.append(f);
      const a = y.left - s.left - f.offsetWidth - 150 * u, b = y.right - s.left + 150 * u;
      return f.animate([{ transform: `translateX(${ltr ? a : b}px)` }, { transform: `translateX(${ltr ? b : a}px)` }], { duration: rnd(14000, 26000) }).finished.then(() => f.remove());
    }).catch(() => {}).finally(() => { flocks--; });
  };
  if (!still) setTimeout(fly, rnd(2000, 6000));

  // The avatar says hello once after load, for 7 s, while he waves (on touch screens it is the only way to see it).
  const avatar = $('[data-open="avatar"]');
  const hello = () => {
    if (isOpen()) return;
    tipOn(avatar);
    setTimeout(() => { if (tip === avatar) hide(); }, 7000);
  };

  // Checks only: ?open=<id> opens a card, ?hover=<id> shows the bubble of a control, after load.
  Promise.all([...jobs, document.fonts.ready]).then(() => {
    const q = new URLSearchParams(location.search);
    const o = q.get('open'), h = q.get('hover');
    if (o) {
      const el = $(`[data-open="${CSS.escape(o)}"]`);
      if (el) el.click();
      else if (byId[o]) show(project(byId[o]));
    }
    const el = h && [...document.querySelectorAll(CTRL)].find(c => c.dataset.open === h);
    if (el) { bubble.style.transition = 'none'; tipOn(el); } // no fade, so that the screenshot shows the final state
    else hello();
  });
})();
