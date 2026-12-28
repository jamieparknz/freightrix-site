/* The Linehaul Board, in the reader's browser (28 Dec 2026). LINEHAUL-BOARD.md explains it in plain English.
   lineboard.py has already worked out every status and written the page. This file only adds what happens on a tap, a
   hover or a search, and the live map. If it fails to load, the page still shows every leg, and each one is a real link. */
(() => {
'use strict';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const root = $('#bd'), raw = $('#bd-data');
if (!root || !raw) return;
const D = JSON.parse(raw.textContent), V = document.currentScript.dataset.v, BASE = new URL('.', document.currentScript.src).href;
const WEB = matchMedia('(min-width:900px)'), web = () => WEB.matches;
const REDUCED = matchMedia('(prefers-reduced-motion:reduce)').matches;
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const safe = u => /^https?:\/\//.test(u) ? esc(u) : '';                       // only ever a web address

/* ---------- words ---------- */
const ago = t => { const h = (Date.now() / 1000 - t) / 3600;
  return h < 1 ? Math.max(1, Math.round(h * 60)) + ' min ago' : h < 1.5 ? '1 hour ago' : h < 48 ? Math.round(h) + ' hours ago' : Math.round(h / 24).toLocaleString('en-AU') + ' days ago'; };
const named = t => esc(t).replace(/ to (?=[A-Z])/, '<span class="bd-to"> to </span>');
const sign = l => `<svg viewBox="0 0 24 24" aria-hidden="true">${D.signs[l]}</svg>`;
const pill = l => `<span class="bd-pill bd-v${l}">${D.names[l]}</span>`;
const many = (n, one) => n + ' ' + one + (n === 1 ? '' : 's');
const states = a => a.map(s => D.states[s]).join(' and ');

/* ---------- one incident, one leg ---------- */
const inc = (n, l, k) => { const i = D.items[n];
  const facts = [D.names[i.lv], i.w ? `${esc(i.w)}, ${i.s}` : i.s, i.st ? 'started ' + ago(i.st) : '', l && k != null ? `about ${Math.max(10, Math.round(k / 10) * 10)} km from ${l.a}` : ''];
  return `<div class="bd-inc bd-v${i.lv}"><h5>${esc(i.t)}</h5><p class="bd-dim">${facts.filter(Boolean).join(' · ')}</p>${i.d ? `<p>${esc(i.d)}</p>` : ''}` +
    (safe(i.u) ? `<a class="bd-ln" href="${safe(i.u)}" target="_blank" rel="noopener">Official notice, ${esc(i.src)}</a>` : `<p class="bd-dim">Source: ${esc(i.src)}</p>`) + '</div>'; };
const strip = l => { let run = 0; const km = segKm(l), len = km.reduce((a, b) => a + b, 0);
  return `<div class="bd-strip" aria-hidden="true">${l.seg.map((v, i) => { const h = `<i class="bd-v${v}" style="left:${run / len * 100}%;width:${km[i] / len * 100 + .2}%"></i>`; run += km[i]; return h; }).join('')}` +
    [...l.it].reverse().filter(x => x[1] != null).map(([n, k]) => `<s class="bd-v${D.items[n].lv}" style="left:${k / l.len * 100}%">${sign(D.items[n].lv)}</s>`).join('') +
    `<em style="left:-8px">${esc(l.a)}</em><em style="right:-10px">${esc(l.b)}</em></div>`; };
const segKm = l => l.p.slice(1).map((b, i) => { const a = l.p[i], r = Math.PI / 180; return Math.hypot((b[0] - a[0]) * r * Math.cos((a[1] + b[1]) / 2 * r), (b[1] - a[1]) * r) * 6371; });
const blind = a => a.length ? `<p class="bd-gap">The ${states(a)} road authority feed did not answer at this update, so an incident there may be missing.</p>` : '';
const detail = (l, n) => { const alt = l.alt && D.legs.find(x => x.ids[0] === l.alt[0] && x.ids.length === 1), rest = l.it.length - n;
  const extra = [rest > 0 ? `and ${rest} more, shown on the map` : '', l.more ? `${l.more} more on city or linked roads away from this route${l.shut ? `, ${l.shut} of them closed` : ''}` : '', l.plan ? `${many(l.plan, 'planned roadwork')} on this leg` : ''].filter(Boolean);
  return `<h4>${named(l.name)} ${pill(l.lv)}</h4><p class="bd-dim">Via ${esc(l.via)}</p>${strip(l)}<div class="bd-two">` +
    (l.it.slice(0, n).map(([i, k]) => inc(i, l, k)).join('') || (l.blind.length ? '' : '<p>No unplanned incidents reported on this route at the last update.</p>')) + '</div>' + blind(l.blind) +
    extra.map(t => `<p class="bd-dim bd-gap">${t}</p>`).join('') + (alt ? `<p class="bd-gap">Other way: ${esc(l.alt[1])} ${pill(alt.lv)}</p>` : '') +
    `<p class="bd-gap"><a class="bd-ln" href="corridor/${l.ids[0]}">Everything on this leg, and email alerts</a></p><button type="button" class="bd-btn" data-map="${l.n}">Show on map</button>`; };
const cityHtml = c => `<h4>${esc(c.name)} ${pill(c.lv)}</h4><div class="bd-two">${c.it.map(n => inc(n)).join('') || (c.blind ? '' : '<p>No unplanned incidents on major roads at the last update.</p>')}</div>` +
  (c.blind ? '<p class="bd-gap">The road authority feed for this city did not answer at this update, so an incident may be missing.</p>' : '');

/* ---------- the sheet (phone) and the preview (web) ---------- */
const sheet = $('#bd-sheet'), tip = $('#bd-tip'), body = $('.bd-sin', sheet), mw = $('#bd-mw'), card = $('#bd-card');
const open = (lv, h) => { sheet.className = 'bd-v' + lv; body.innerHTML = h; sheet.style.transform = ''; if (!sheet.open) sheet.showModal(); body.scrollTop = 0; };
const legSheet = l => { const g = D.groups.find(a => a.includes(l.n));
  open(l.lv, (g ? `<div class="bd-tabs">${g.map(n => D.legs[n]).map(x => `<button type="button" class="bd-v${x.lv}" data-tab="${x.n}" aria-pressed="${x === l}"><i></i>${esc(x.b)}</button>`).join('')}</div>` : '') + detail(l, 4)); };
const hint = (el, h) => { tip.innerHTML = h; tip.hidden = false; const b = el.getBoundingClientRect(), w = tip.offsetWidth, t = b.top - tip.offsetHeight - 8;
  tip.style.left = Math.max(8, Math.min(innerWidth - w - 8, b.left + b.width / 2 - w / 2)) + 'px'; tip.style.top = (t < 80 ? b.bottom + 8 : t) + 'px'; };
const unhint = () => { tip.hidden = true; };
const say = (lv, h) => { card.className = 'bd-v' + lv; card.innerHTML = `<button type="button" class="bd-x" aria-label="Close">×</button>${h}`; card.hidden = false; };

/* ---------- the live map ---------- */
const AU = [[113, -43.8], [155.2, -10.4]], CITY = { Brisbane: [153.03, -27.47], Sydney: [151.21, -33.87], Melbourne: [144.96, -37.81], Adelaide: [138.6, -34.93], Perth: [115.86, -31.95], Darwin: [130.84, -12.46], Hobart: [147.33, -42.88], Canberra: [149.13, -35.28] };
let map = null, live = false, sel = null, pins = [], home = 0;
const drawn = [...new Map(D.legs.filter(l => l.ids.length === 1).map(l => [l.ids[0], l])).values()];
const smooth = a => a.slice(1).map((p2, i) => { const p1 = a[i], p0 = a[i - 1] || p1, p3 = a[i + 2] || p2, g = [];      // a smooth curve through the towns
  for (let k = 0; k <= 8; k++) { const t = k / 8, u = t * t, w = u * t, h = j => (2 * w - 3 * u + 1) * p1[j] + (w - 2 * u + t) * (p2[j] - p0[j]) * .3 + (3 * u - 2 * w) * p2[j] + (w - u) * (p3[j] - p1[j]) * .3; g.push([h(0), h(1)]); }
  return g; });
const label = (cls, text, at, opt) => { const e = document.createElement('div'); e.className = cls; e.textContent = text; e.setAttribute('aria-hidden', 'true'); new maplibregl.Marker({ element: e, ...opt }).setLngLat(at).addTo(map); };
const place = () => { pins.forEach(p => p.remove()); pins = []; const groups = [], on = new Set(D.legs.filter(l => !sel || l === sel).flatMap(l => l.it.map(x => x[0])));
  [...on].filter(n => D.items[n].c).sort((a, b) => D.items[b].lv - D.items[a].lv).forEach(n => { const p = map.project(D.items[n].c), q = groups.find(q => Math.hypot(q.p.x - p.x, q.p.y - p.y) < (web() ? 25 : 31)); q ? q.n.push(n) : groups.push({ p, n: [n] }); });
  groups.reverse().forEach(({ n }) => { const i = D.items[n[0]], e = document.createElement('button'), more = n.length - 1; e.type = 'button'; e.className = 'bd-pin bd-v' + i.lv;
    e.innerHTML = sign(i.lv) + (more ? `<span>${n.length}</span>` : ''); 
    e.addEventListener('pointerenter', v => v.pointerType === 'mouse' && web() && hint(e, `<b>${esc(i.t)}</b>${esc(i.w)}${i.st ? '<br>Started ' + ago(i.st) : ''}${more ? `<br>${more} more here` : ''}`));
    e.addEventListener('pointerleave', unhint);
    e.addEventListener('click', v => { v.stopPropagation(); unhint();
      if (!web()) return open(i.lv, `<h4>${more ? n.length + ' incidents here' : 'Incident'}</h4>` + n.map(k => inc(k)).join(''));
      say(i.lv, n.slice(0, 6).map(k => inc(k)).join('') + (n.length > 6 ? `<p class="bd-dim">and ${n.length - 6} more nearby</p>` : ''));
      if (more && map.getZoom() < 8) { const b = new maplibregl.LngLatBounds(); n.forEach(k => b.extend(D.items[k].c)); map.fitBounds(b, { padding: 70, maxZoom: map.getZoom() + 2 }); } });
    pins.push(new maplibregl.Marker({ element: e }).setLngLat(i.c).addTo(map));
    e.setAttribute('aria-label', `${D.names[i.lv]}: ${i.t}${more ? ` and ${more} more here` : ''}`); }); };
const light = l => { if (!live) return; const v = l ? ['case', ['in', ['get', 'n'], ['literal', drawn.filter(d => l.ids.includes(d.ids[0])).map(d => d.n)]], 1, .25] : 1; map.setPaintProperty('road', 'line-opacity', v); map.setPaintProperty('dash', 'line-opacity', v); };
const focus = l => { sel = l; if (!live) return; light(l); place(); $('#bd-whole').hidden = !l;
  if (l) { const b = new maplibregl.LngLatBounds(); l.p.forEach(p => b.extend(p)); map.fitBounds(b, { padding: web() ? { top: 60, bottom: 50, left: 280, right: 440 } : { top: 60, bottom: mw.clientHeight * .32, left: 40, right: 50 } }); }
  else { map.fitBounds(AU, { padding: 8 }); card.hidden = true; } };
const showLeg = l => { focus(l); const i = l.it[0] && D.items[l.it[0][0]];
  say(l.lv, `<h4>${named(l.name)} ${pill(l.lv)}</h4><p>${i ? esc(i.t) + (i.w ? ', ' + esc(i.w) : '') : l.blind.length ? `No information from ${states(l.blind)}.` : 'No unplanned incidents reported.'}</p>`); };
const css = u => new Promise((ok, no) => { const e = document.createElement('link'); e.rel = 'stylesheet'; e.href = u; e.onload = ok; e.onerror = no; document.head.append(e); });
const js = u => new Promise((ok, no) => { const e = document.createElement('script'); e.src = u; e.onload = ok; e.onerror = no; document.head.append(e); });
const start = async () => {
  await Promise.all([css(BASE + 'maplibre-gl.css?v=' + V), js(BASE + 'maplibre-gl.js?v=' + V)]);
  const width = (a, b, c) => ['interpolate', ['linear'], ['zoom'], 2, a, 4, b, 8, c], round = { 'line-cap': 'round', 'line-join': 'round' };
  const feats = drawn.flatMap(l => { const runs = []; smooth(l.p).forEach((g, i) => { const r = runs[runs.length - 1]; r && r.v === l.seg[i] ? r.g.push(...g.slice(1)) : runs.push({ v: l.seg[i], g }); });   // one line per colour, so a faded route has no dots at its joins
    return runs.map(r => ({ type: 'Feature', properties: { n: l.n, v: r.v }, geometry: { type: 'LineString', coordinates: r.g } })); });
  map = new maplibregl.Map({ container: 'bd-map', bounds: AU, fitBoundsOptions: { padding: 8 }, minZoom: 1.5, maxZoom: 10, dragRotate: false, pitchWithRotate: false, cooperativeGestures: true, attributionControl: { compact: true }, fadeDuration: REDUCED ? 0 : 300,
    style: { version: 8, sources: {
      img: { type: 'image', url: BASE + 'land.webp', coordinates: [[112.5, -9.8], [154.2, -9.8], [154.2, -44.2], [112.5, -44.2]] },
      land: { type: 'geojson', data: BASE + 'states.json?v=' + V, attribution: '<a href="credits#data">Imagery NASA. Boundaries ABS. Incidents: state road authorities</a>' },
      road: { type: 'geojson', data: { type: 'FeatureCollection', features: feats } } },
    layers: [
      { id: 'sea', type: 'background', paint: { 'background-color': '#071224' } },
      { id: 'flat', type: 'fill', source: 'land', paint: { 'fill-color': '#2B2A22' } },
      { id: 'img', type: 'raster', source: 'img', paint: { 'raster-opacity': ['interpolate', ['linear'], ['zoom'], 5, 1, 8, .35] } },
      { id: 'edge', type: 'line', source: 'land', paint: { 'line-color': '#fff', 'line-width': 1.1, 'line-opacity': .7, 'line-dasharray': [3, 2.5] } },
      { id: 'case', type: 'line', source: 'road', layout: round, paint: { 'line-color': '#071224', 'line-width': width(5, 8, 12) } },
      { id: 'dash', type: 'line', source: 'road', filter: ['==', ['get', 'v'], 1], paint: { 'line-color': D.line[1], 'line-width': width(2, 3.2, 6), 'line-dasharray': [2, 1.4] } },
      { id: 'road', type: 'line', source: 'road', filter: ['!=', ['get', 'v'], 1], layout: { ...round, 'line-sort-key': ['get', 'v'] }, paint: { 'line-width': width(2.6, 4.6, 8), 'line-color': ['match', ['get', 'v'], 6, D.line[6], 5, D.line[5], 4, D.line[4], 3, D.line[3], D.line[0]] } },
      { id: 'hit', type: 'line', source: 'road', paint: { 'line-width': 26, 'line-opacity': 0 } }] } });
  map.touchZoomRotate.disableRotation(); map.getCanvas().setAttribute('aria-label', 'Map of Australia with every freight leg coloured by its status. The same information is in the lists below.');
  map.on('load', () => { live = true; mw.classList.add('bd-live'); const a = $('.maplibregl-ctrl-attrib', mw); if (a) { a.classList.remove('maplibregl-compact-show'); a.removeAttribute('open'); }
    [['WA', 121.5, -25.5], ['NT', 133.6, -17.2], ['SA', 134.6, -29.7], ['QLD', 143.6, -24.6], ['NSW', 145.2, -32.9], ['VIC', 150.6, -38.7], ['TAS', 146.7, -42.2]].forEach(([t, x, y]) => label('bd-st', t, [x, y]));
    Object.entries(CITY).forEach(([n, c]) => label('bd-ct', n, c, { anchor: 'top', offset: [0, 8] }));
    home = map.getZoom(); map.on('zoom', () => { const near = map.getZoom() > home + .6; mw.classList.toggle('bd-near', near); if (near) $('#bd-whole').hidden = false; });
    sel ? focus(sel) : place(); map.on('zoomend', place);
    map.on('click', 'hit', e => showLeg(D.legs[e.features.sort((a, b) => b.properties.v - a.properties.v)[0].properties.n]));
    map.on('mouseenter', 'hit', () => { map.getCanvas().style.cursor = 'pointer'; }); map.on('mouseleave', 'hit', () => { map.getCanvas().style.cursor = ''; }); });
  root.fxmap = map; };                                                            // for the browser tests
const big = on => { mw.classList.toggle('bd-big', on); document.documentElement.style.overflow = on ? 'hidden' : ''; $('#bd-full').setAttribute('aria-label', on ? 'Close full screen map' : 'Full screen map');
  if (!live) return; map.resize(); map.cooperativeGestures[on ? 'disable' : 'enable'](); sel = null; card.hidden = true; light(null); map.fitBounds(AU, { padding: 8, animate: false }); home = map.getZoom(); mw.classList.remove('bd-near'); $('#bd-whole').hidden = true; place(); };

/* ---------- opening and closing ---------- */
const legRow = (l, r = root) => $(`[data-leg="${l.n}"]`, r);
const shut = () => { $$('.bd-org .bd-det,.bd-rg .bd-det,#bd-cd', root).forEach(d => { d.hidden = true; }); $$('.bd-more,.bd-leg,.bd-city', root).forEach(b => { b.setAttribute('aria-expanded', 'false'); b.classList.remove('bd-on'); }); };
// Web: a row opens in place and lines up all three legs out of that city.
const rowOpen = (g, l) => { const d = $('.bd-det', g), m = $('.bd-more', g), was = !d.hidden && (!l || legRow(l, g).classList.contains('bd-on')); shut(); if (was) return;
  d.hidden = false; if (m) m.setAttribute('aria-expanded', 'true'); if (l) { const b = legRow(l, g); b.classList.add('bd-on'); b.setAttribute('aria-expanded', 'true'); }
  d.innerHTML = m ? `<div class="bd-cmp">${$$('.bd-leg', g).map(b => D.legs[b.dataset.leg]).map(x => `<section>${detail(x, 2)}</section>`).join('')}</div>` : detail(l, 4); };
const metro = $('[aria-controls=bd-b3]');
$('#bd-ml').innerHTML = D.cities.filter(c => c.it.length).map(c => `<h4>${esc(c.name)}</h4>${c.it.map(n => inc(n)).join('')}`).join('') +
  [['No incidents reported', c => !c.it.length && !c.blind], ['No data', c => !c.it.length && c.blind]].map(([t, f]) => [t, D.cities.filter(f)]).filter(x => x[1].length).map(([t, a]) => `<p class="bd-dim bd-gap">${t}: ${a.map(c => esc(c.name)).join(', ')}</p>`).join('');
const layout = () => { shut(); unhint(); if (sheet.open) sheet.close(); if (mw.classList.contains('bd-big')) big(false); $('#bd-mt').hidden = false; $('#bd-ml').hidden = true; metro.setAttribute('aria-expanded', web());
  $$('.bd-leg,.bd-city', root).forEach(b => web() ? b.removeAttribute('aria-haspopup') : b.setAttribute('aria-haspopup', 'dialog')); };
const search = q => { q = q.trim().toLowerCase(); $$('.bd-leg', root).forEach(b => { const l = D.legs[b.dataset.leg]; b.hidden = !!q && !(l.name + ' ' + l.via).toLowerCase().includes(q); }); shut();
  $$('.bd-org,.bd-rg', root).forEach(o => { o.hidden = !$$('.bd-leg', o).some(b => !b.hidden); }); if (q && $('#bd-b2').hidden) $('[aria-controls=bd-b2]').click(); };
WEB.addEventListener('change', layout); layout(); $('#bd-b2').hidden = true;

document.addEventListener('click', e => { const t = s => e.target.closest(s); let x; unhint();
  if (e.ctrlKey || e.metaKey || e.shiftKey || e.button) return;                    // open in a new tab still works
  if ((x = t('#bd-sb'))) { const f = $('#bd-find'); f.hidden = !f.hidden; x.setAttribute('aria-expanded', !f.hidden); if (f.hidden) { f.value = ''; search(''); } else { scrollTo({ top: 0 }); f.focus(); } return; }
  if (!root.contains(e.target)) return;
  if ((x = t('.bd-box>h2 button'))) { const o = x.getAttribute('aria-expanded') !== 'true'; x.setAttribute('aria-expanded', o); if (x !== metro) $('#' + x.getAttribute('aria-controls')).hidden = !o; else if (web()) { $('#bd-mt').hidden = !o; $('#bd-cd').hidden = true; } else $('#bd-ml').hidden = !o; }
  else if ((x = t('.bd-leg'))) { e.preventDefault(); const l = D.legs[x.dataset.leg]; web() ? rowOpen(x.closest('.bd-org,.bd-rg'), l) : legSheet(l); }
  else if ((x = t('.bd-more'))) rowOpen(x.closest('.bd-org'));
  else if ((x = t('[data-tab]'))) { legSheet(D.legs[x.dataset.tab]); $('[aria-pressed=true]', body).focus(); }
  else if ((x = t('[data-map]'))) { if (sheet.open) sheet.close(); showLeg(D.legs[x.dataset.map]); mw.scrollIntoView({ behavior: REDUCED ? 'auto' : 'smooth', block: 'center' }); }
  else if ((x = t('[data-leggo]'))) { e.preventDefault(); const l = D.legs[x.dataset.leggo]; web() ? showLeg(l) : legSheet(l); }
  else if ((x = t('.bd-city,[data-citygo]'))) { e.preventDefault(); const n = x.dataset.city ?? x.dataset.citygo, c = D.cities[n]; if (!web()) return open(c.lv, cityHtml(c));
    const tile = $(`[data-city="${n}"]`), o = !tile.classList.contains('bd-on'); shut(); if (o) { tile.classList.add('bd-on'); tile.setAttribute('aria-expanded', 'true'); $('#bd-cd').hidden = false; $('#bd-cd').innerHTML = cityHtml(c); if (x !== tile) tile.scrollIntoView({ block: 'center' }); } }
  else if (t('#bd-whole')) focus(null); else if (t('#bd-full')) big(!mw.classList.contains('bd-big'));
  else if (t('#bd-kb')) open(0, '<h4>What the colours mean</h4><div class="bd-key">' + $('#bd-key').innerHTML + '</div>');
  else if (t('#bd-card .bd-x')) card.hidden = true; else if (t('#bd-sheet .bd-x') || e.target === sheet) sheet.close(); });
$('#bd-find').addEventListener('input', e => search(e.target.value));

// Web only: a preview and the leg lit up on the map, from the mouse or the keyboard
const peek = b => { const l = D.legs[b.dataset.leg], i = l.it[0] && D.items[l.it[0][0]]; light(l); hint(b, `<b>${named(l.name)}</b>${i ? esc(i.t) + (i.w ? '<br>' + esc(i.w) : '') : l.blind.length ? 'No information from ' + states(l.blind) : 'No unplanned incidents reported'}`); };
const unpeek = () => { unhint(); light(sel); };
$$('.bd-leg', root).forEach(b => { b.addEventListener('pointerenter', e => e.pointerType === 'mouse' && web() && peek(b)); b.addEventListener('pointerleave', () => web() && unpeek());
  b.addEventListener('focus', () => web() && b.matches(':focus-visible') && peek(b)); b.addEventListener('blur', () => web() && unpeek()); });
addEventListener('scroll', unhint, { passive: true });
addEventListener('keydown', e => { if (e.key === 'Escape' && !sheet.open) { shut(); unhint(); card.hidden = true; if (mw.classList.contains('bd-big')) big(false); } });
{ // pull the sheet down to close it
  const g = $('.bd-grab', sheet); let y = null;
  g.addEventListener('pointerdown', e => { if (e.target.closest('.bd-x')) return; y = e.clientY; g.setPointerCapture(e.pointerId); });
  g.addEventListener('pointermove', e => { if (y !== null) sheet.style.transform = `translateY(${Math.max(0, e.clientY - y)}px)`; });
  const up = e => { if (y === null) return; const d = e.clientY - y; y = null; sheet.style.transform = ''; if (d > 70) sheet.close(); };
  g.addEventListener('pointerup', up); g.addEventListener('pointercancel', up); }

start().catch(() => { $$('#bd-full,#bd-kb,#bd-whole', root).forEach(b => { if (b.id !== 'bd-kb') b.style.display = 'none'; }); });   // no live map: the still one stays
})();
