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
const word = x => x.lv === 1 && x.part ? D.pname : D.names[x.lv];                 // "Partial data" where the only gap is a feed with no crashes
const pill = x => `<span class="bd-pill bd-v${x.lv}">${word(x)}</span>`;
const many = (n, one) => n + ' ' + one + (n === 1 ? '' : 's');
const states = a => a.map(s => D.states[s]).join(' and ');

/* ---------- one incident, one leg ---------- */
const inc = (n, l, k) => { const i = D.items[n];
  const facts = [D.names[i.lv], i.w ? `${esc(i.w)}, ${i.s}` : i.s, i.st ? 'started ' + ago(i.st) : '', l && k != null ? `about ${Math.max(10, Math.round(k / 10) * 10)} km from ${l.a}` : ''];
  return `<div class="bd-inc bd-v${i.lv}"><h5>${esc(i.t)}</h5><p class="bd-dim">${facts.filter(Boolean).join(' · ')}</p>${i.d ? `<p>${esc(i.d)}</p>` : ''}` +
    (safe(i.u) ? `<a class="bd-ln" href="${safe(i.u)}" target="_blank" rel="noopener">Official notice, ${esc(i.src)}</a>` : `<p class="bd-dim">Source: ${esc(i.src)}</p>`) + '</div>'; };
const strip = l => `<div class="bd-strip" aria-hidden="true">${l.runs.map(([a, b, v]) => `<i class="bd-v${v}" style="left:${a / l.len * 100}%;width:${(b - a) / l.len * 100 + .2}%"></i>`).join('')}` +
    [...l.it].reverse().filter(x => x[1] != null).map(([n, k]) => `<s class="bd-v${D.items[n].lv}" style="left:${k / l.len * 100}%">${sign(D.items[n].lv)}</s>`).join('') +
    `<em style="left:-8px">${esc(l.a)}</em><em style="right:-10px">${esc(l.b)}</em></div>`;
// A state whose own feed did not answer: say so, and say what we do have when its closures reached us another way
const part = D.partial || {}, blind = a => { const dark = a.filter(s => !part[s]);
  return (dark.length ? `<p class="bd-gap">The ${states(dark)} road authority feed did not answer at this update, so an incident there may be missing.</p>` : '') +
    a.filter(s => part[s]).map(s => `<p class="bd-gap">${D.states[s]}: ${esc(part[s])} are live. ${esc(D.notes[s])}</p>`).join(''); };
const works = l => l.works.length ? `<div class="bd-gap"><b>Roadworks slowing traffic</b>${l.works.map(t => `<p class="bd-dim" style="margin-top:6px">${esc(t)}</p>`).join('')}</div>` : '';
const detail = (l, n) => { const alt = l.alt && D.legs.find(x => x.ids[0] === l.alt[0] && x.ids.length === 1), rest = l.it.length - n;
  const extra = [rest > 0 ? `and ${rest} more, shown on the map` : '', l.more ? `${l.more} more on city or linked roads away from this route${l.shut ? `, ${l.shut} of them closed` : ''}` : '', l.plan ? `${many(l.plan, 'planned roadwork')} on this leg` : ''].filter(Boolean);
  const slow = works(l);
  return `<h4>${named(l.name)} ${pill(l)}</h4><p class="bd-dim">Via ${esc(l.via)}</p>${l.fr ? `<p class="bd-dim">${l.st} · Main freight: ${esc(l.fr)}</p>` : ''}${strip(l)}<div class="bd-two">` +
    (l.it.slice(0, n).map(([i, k]) => inc(i, l, k)).join('') || (l.blind.length ? '' : '<p>No unplanned incidents reported on this route at the last update.</p>')) + '</div>' + slow + blind(l.blind) +
    extra.map(t => `<p class="bd-dim bd-gap">${t}</p>`).join('') + (alt ? `<p class="bd-gap">Other way: ${esc(l.alt[1])} ${pill(alt)}</p>` : '') +
    `<p class="bd-gap"><a class="bd-ln" href="corridor/${l.ids[0]}">Everything on this leg, and email alerts</a></p><button type="button" class="bd-btn" data-map="${l.n}">Show on map</button>`; };
const cityHtml = c => `<h4>${esc(c.name)} ${pill(c)}</h4><div class="bd-two">${c.it.map(n => inc(n)).join('') || (c.blind ? '' : '<p>No unplanned incidents on major roads at the last update.</p>')}</div>` +
  (c.blind ? blind([c.st]) : '');

/* ---------- the sheet (phone) and the preview (web) ---------- */
const sheet = $('#bd-sheet'), tip = $('#bd-tip'), body = $('.bd-sin', sheet), mw = $('#bd-mw');
const open = (lv, h) => { sheet.className = 'bd-v' + lv; body.innerHTML = h; sheet.style.transform = ''; if (!sheet.open) sheet.showModal(); body.scrollTop = 0; };
const legSheet = l => { const g = D.groups.find(a => a.includes(l.n));
  open(l.lv, (g ? `<div class="bd-tabs">${g.map(n => D.legs[n]).map(x => `<button type="button" class="bd-v${x.lv}" data-tab="${x.n}" aria-pressed="${x === l}"><i></i>${esc(x.b)}</button>`).join('')}</div>` : '') + detail(l, 4)); };
const hint = (el, h) => { tip.innerHTML = h; tip.hidden = false; const b = el.getBoundingClientRect(), w = tip.offsetWidth, t = b.top - tip.offsetHeight - 8;
  tip.style.left = Math.max(8, Math.min(innerWidth - w - 8, b.left + b.width / 2 - w / 2)) + 'px'; tip.style.top = (t < 80 ? b.bottom + 8 : t) + 'px'; };
const unhint = () => { tip.hidden = true; };

/* ---------- the list beside the map: worst first with long closures (level 4) last, one leg, or one place ---------- */
const list = $('#bd-list'), from = $('#bd-from'), dest = $('#bd-dest');
let sel = null, only = null, spot = null, all = false;                           // the leg picked, the level picked, the sign picked, and "show all" on a phone
const onLegs = l => [...new Set((l ? [l] : D.legs).flatMap(x => x.it.map(y => y[0])))].sort((a, b) => (D.items[a].lv === 4) - (D.items[b].lv === 4) || D.items[b].lv - D.items[a].lv || (D.items[b].st || 0) - (D.items[a].st || 0) || a - b);
const shown = () => onLegs(sel).filter(n => only === null || D.items[n].lv === only);
const row = n => { const i = D.items[n]; return `<li><button type="button" class="bd-row bd-v${i.lv}" data-inc="${n}">${sign(i.lv)}<span><b>${esc(i.t)}</b><small>${esc([i.w, i.s].filter(Boolean).join(', '))}${i.st ? ' · ' + ago(i.st) : ''}</small></span></button></li>`; };
const rows = a => `<ul>${a.map(row).join('')}</ul>`;
const back = t => `<button type="button" class="bd-back" id="bd-back">${t}</button>`;
const draw = () => { const a = shown(), kind = only === null ? '' : D.names[only] + ' ';
  list.innerHTML = spot === 'key' ? back('Back') + '<h2 tabindex="-1">What the colours mean</h2><div class="bd-key">' + $('#bd-key').innerHTML + '</div>'
    : spot ? back('Back') + `<h2 tabindex="-1">${spot.length > 1 ? spot.length + ' incidents here' : 'Incident'}</h2>` + spot.map(n => inc(n)).join('')
    : sel ? back('All legs') + `<h2 tabindex="-1">${named(sel.name)} ${pill(sel)}</h2><p class="bd-dim">Via ${esc(sel.via)}</p>${sel.fr ? `<p class="bd-dim">${sel.st} · Main freight: ${esc(sel.fr)}</p>` : ''}${strip(sel)}` +
      (a.length ? rows(a) : `<p>${only !== null ? `No ${D.names[only]} incidents on this leg.` : sel.blind.length ? '' : 'No unplanned incidents reported on this leg at the last update.'}</p>`) + works(sel) + blind(sel.blind) +
      `<p class="bd-gap"><a class="bd-ln" href="corridor/${sel.ids[0]}">Everything on this leg, and email alerts</a></p>`
    : `<h2 tabindex="-1">Worst first</h2><p class="bd-dim">${many(a.length, kind + 'incident')} on the freight legs</p>${rows(a)}`;
  const more = !web() && !spot && a.length > 3; list.classList.toggle('bd-short', more && !all); $('#bd-all').hidden = !more; $('#bd-all').textContent = all ? 'Show fewer' : `Show all ${a.length}`; list.scrollTop = 0;
  $$('#bd-chips [data-only]').forEach(b => { const v = +b.dataset.only; b.setAttribute('aria-pressed', only === v); $('b', b).textContent = onLegs(sel).filter(n => D.items[n].lv === v).length; }); };
const read = () => { const h = $('h2', list); if (h) h.focus({ preventScroll: true }); };                              // after a click in the list, the keyboard carries on from the new heading
const opt = (v, t, on) => `<option value="${esc(v)}"${on ? ' selected' : ''}>${esc(t)}</option>`;
const ends = l => l.fr ? l.name.split(' to ') : [l.a, l.b];                       // a regional lane goes by its name: Melbourne to Bendigo/Ballarat
const cities = [...new Set(D.legs.map(l => ends(l)[0]))];
const picker = a => { from.innerHTML = opt('', 'Any city') + cities.map(c => opt(c, c, c === a)).join(''); dest.disabled = !a; const out = D.legs.filter(l => ends(l)[0] === a);
  dest.innerHTML = opt('', a ? 'Choose' : 'Any city') + out.map(l => opt(l.n, ends(l)[1] + (out.filter(x => ends(x)[1] === ends(l)[1]).length > 1 ? ', ' + l.via : ''), l === sel)).join(''); };

/* ---------- the live map ---------- */
const AU = [[112.9, -43.8], [153.9, -10.6]], CITY = { Brisbane: [153.03, -27.47], Sydney: [151.21, -33.87], Melbourne: [144.96, -37.81], Adelaide: [138.6, -34.93], Perth: [115.86, -31.95], Darwin: [130.84, -12.46], Hobart: [147.33, -42.88], Canberra: [149.13, -35.28] };
let map = null, live = false, pins = [], towns = [], home = 0, R = null, runner = 0, dot = null;
const drawn = [...new Map(D.legs.filter(l => l.ids.length === 1).map(l => [l.ids[0], l])).values()];
const km = (a, b) => { const r = Math.PI / 180; return Math.hypot((b[0] - a[0]) * r * Math.cos((a[1] + b[1]) / 2 * r), (b[1] - a[1]) * r) * 6371; };
// The real road under a leg: its points, and how far along each one is. lineboard.py says which roads, in which order.
const way = l => { if (l.way) return l.way; const p = [], at = []; let run = 0;
  l.parts.forEach(([id, a, b]) => { const q = R.legs[id].p, c = [0]; q.slice(1).forEach((x, i) => c.push(c[i] + km(q[i], x))); const lo = Math.min(a, b) - .1, hi = Math.max(a, b) + .1;
    let m = q.map((x, i) => [x, Math.abs(c[i] - a), c[i]]).filter(x => x[2] >= lo && x[2] <= hi); if (a > b) m.reverse(); m.forEach(x => { p.push(x[0]); at.push(run + x[1]); }); run += Math.abs(b - a); });
  return l.way = { p, at, len: run }; };
const spotAt = (w, k) => { let i = 0; while (i < w.at.length - 2 && w.at[i + 1] < k) i++; const u = Math.max(0, Math.min(1, (k - w.at[i]) / (w.at[i + 1] - w.at[i] || 1))); return [0, 1].map(j => w.p[i][j] + (w.p[i + 1][j] - w.p[i][j]) * u); };
const stretches = l => { const w = way(l); return l.runs.map(([a, b, v]) => ({ type: 'Feature', properties: { n: l.n, v }, geometry: { type: 'LineString', coordinates: [spotAt(w, a), ...w.p.filter((_, i) => w.at[i] > a && w.at[i] < b), spotAt(w, b)] } })); };
const group = f => ({ type: 'FeatureCollection', features: f });
const lines = a => ({ type: 'Feature', properties: {}, geometry: { type: 'MultiLineString', coordinates: a } });
const label = (cls, text, at, opt) => { const e = document.createElement('div'); e.className = cls; e.textContent = text; e.setAttribute('aria-hidden', 'true'); return new maplibregl.Marker({ element: e, ...opt }).setLngLat(at).addTo(map); };
const room = () => web() ? { top: 72, bottom: sel ? 92 : 22, left: sel ? 60 : 24, right: $('#bd-dock').offsetWidth + (sel ? 80 : 78) } : { top: 66, bottom: sel ? 74 : 40, left: sel ? 50 : 14, right: sel ? 64 : 76 };
const go = (b, o) => map.fitBounds(b, { padding: room(), maxZoom: 8, duration: REDUCED ? 0 : 900, ...o });
const bounds = a => a.reduce((b, p) => b.extend(p), new maplibregl.LngLatBounds());
const place = () => { if (!live) return; pins.forEach(p => p.remove()); pins = []; const groups = [];
  shown().filter(n => D.items[n].c).forEach(n => { const p = map.project(D.items[n].c), q = groups.find(q => Math.hypot(q.p.x - p.x, q.p.y - p.y) < (web() ? D.items[q.n[0]].lv > 4 ? 33 : 26 : 33)); q ? q.n.push(n) : groups.push({ p, n: [n] }); });
  const said = groups.filter(g => D.items[g.n[0]].lv > 4).slice(0, web() ? 2 : 0), wide = $('#bd-stage').clientWidth;
  groups.reverse().forEach(g => { const { p, n } = g, i = D.items[n[0]], e = document.createElement('button'), more = n.length - 1; e.type = 'button'; e.className = `bd-pin bd-v${i.lv}${p.x < wide * .4 ? ' bd-east' : ''}`;
    let road = said.includes(g) && (i.t.match(/ on (.+)$/) || [])[1];
    if (road) { road = road.split(',')[0]; const w = road.length * 7.6 + 24, free = x => !cityBoxes().some(b => x < b[2] && x + w > b[0] && p.y - 14 < b[3] && p.y + 14 > b[1]), [l, r] = [p.x - 24 - w, p.x + 24];     // the road's name goes on the side with no city name under it, or nowhere
      const side = [p.x < wide * .4 ? r : l, p.x < wide * .4 ? l : r].find(x => x > 0 && free(x)); if (side === undefined) road = ''; else e.classList.toggle('bd-east', side === r); }
    e.innerHTML = sign(i.lv) + (more ? `<span>${n.length}</span>` : '') + (road ? `<em>${esc(road)}</em>` : '');
    e.addEventListener('pointerenter', v => v.pointerType === 'mouse' && web() && hint(e, `<b>${esc(i.t)}</b>${esc(i.w)}${i.st ? '<br>Started ' + ago(i.st) : ''}${more ? `<br>${more} more here` : ''}`));
    e.addEventListener('pointerleave', unhint);
    e.addEventListener('click', v => { v.stopPropagation(); unhint(); pick(n); if (web() && more && map.getZoom() < 7) go(bounds(n.map(k => D.items[k].c)), { maxZoom: map.getZoom() + 2.2 }); });
    pins.push(new maplibregl.Marker({ element: e }).setLngLat(i.c).addTo(map));
    e.setAttribute('aria-label', `${D.names[i.lv]}: ${i.t}${more ? ` and ${more} more here` : ''}`); }); };
const SIDE = { Adelaide: 'top', Darwin: 'bottom' };                             // where each city's name sits: under it, over it, or to the right
const cityBoxes = () => Object.entries(CITY).filter(([t]) => t !== 'Canberra').map(([t, c]) => { const p = map.project(c), w = t.length * 9, x = p.x + (SIDE[t] ? -w / 2 : (t === 'Sydney' || t === 'Brisbane') && web() ? 25 : 13), y = p.y + (SIDE[t] === 'top' ? 9 : SIDE[t] ? -31 : t === 'Melbourne' ? 3 : -11); return [x, y, x + w, y + 22]; });
// Town names, biggest first: one that would run into a name already there is left out.
const names = () => { const took = cityBoxes(), box = (c, t) => { const p = map.project(c), w = t.length * 7.6 / 2 + 4; return [p.x - w, p.y + 1, p.x + w, p.y + 21]; };
  towns.forEach(({ t, c, m }) => { const b = box(c, t), clash = took.some(q => b[0] < q[2] && b[2] > q[0] && b[1] < q[3] && b[3] > q[1]); m.getElement().classList.toggle('bd-off', clash); if (!clash) took.push(b); }); };
const pick = n => { if (!web()) return open(D.items[n[0]].lv, `<h4>${n.length > 1 ? n.length + ' incidents here' : 'Incident'}</h4>` + n.map(k => inc(k)).join('')); spot = n; draw(); read(); };
// One leg stands out: white edge, full colour, and the rest fades. No data stays dashed, never green.
const light = l => { if (!live) return; map.getSource('one').setData(group(l ? stretches(l) : [])); [['ok', .8, .25], ['none', 1, .35], ['case', .85, .35]].forEach(([k, a, b]) => map.setPaintProperty(k, 'line-opacity', l ? b : a));
  map.setPaintProperty('hot', 'line-opacity', l ? ['case', ['in', ['get', 'n'], ['literal', drawn.filter(d => l.ids.includes(d.ids[0])).map(d => d.n)]], 1, .3] : 1); };
// A dot drives the leg once, from its start, so the direction is clear. It does not loop.
const drive = l => { cancelAnimationFrame(runner); if (dot) dot.remove(); dot = null; if (!l || !live || REDUCED) return; const w = way(l), t0 = performance.now(); dot = label('bd-run', '', w.p[0]);
  const step = t => { const u = Math.max(0, Math.min(1, (t - t0 - 900) / 4000)); dot.setLngLat(spotAt(w, u * w.len)); if (u < 1) runner = requestAnimationFrame(step); else { dot.remove(); dot = null; } }; runner = requestAnimationFrame(step); };
const view = o => { if (!live) return; sel ? go(bounds(way(sel).p), o) : go(AU, o); };
const focus = l => { sel = l; spot = null; all = false; if (l && only !== null && !shown().length) only = null; picker(l ? ends(l)[0] : ''); draw(); $('#bd-whole').hidden = !l; if (!live) return; light(l); place(); view(); drive(l); };
const showLeg = l => focus(l);
const css = u => new Promise((ok, no) => { const e = document.createElement('link'); e.rel = 'stylesheet'; e.href = u; e.onload = ok; e.onerror = no; document.head.append(e); });
const js = u => new Promise((ok, no) => { const e = document.createElement('script'); e.src = u; e.onload = ok; e.onerror = no; document.head.append(e); });
const start = async () => {
  [R] = await Promise.all([fetch(BASE + 'roads.json?v=' + V).then(r => { if (!r.ok) throw 0; return r.json(); }), css(BASE + 'maplibre-gl.css?v=' + V), js(BASE + 'maplibre-gl.js?v=' + V)]);
  const width = (a, b, c) => ['interpolate', ['linear'], ['zoom'], 2.5, a, 4, b, 8, c], round = { 'line-cap': 'round', 'line-join': 'round' }, V_ = ['get', 'v'], L = D.line, C = '#58C983', geo = data => ({ type: 'geojson', data });
  const hot = ['match', V_, 6, L[6], 5, L[5], 4, L[4], L[3]];
  const line = (id, source, paint, more) => ({ id, type: 'line', source, paint, ...more });
  map = new maplibregl.Map({ container: 'bd-map', bounds: AU, fitBoundsOptions: { padding: room() }, minZoom: 1.5, maxZoom: 9, dragRotate: false, pitchWithRotate: false, cooperativeGestures: true, attributionControl: { compact: true }, fadeDuration: REDUCED ? 0 : 300,
    style: { version: 8, sources: {
      img: { type: 'image', url: BASE + 'relief.webp?v=' + V, coordinates: [[112.5, -8.9936], [154.8, -8.9936], [154.8, -44.4], [112.5, -44.4]] },
      net: geo(lines(R.net)), edge: geo(lines(R.borders)), one: geo(group([])),
      road: { ...geo(group(drawn.flatMap(stretches))), attribution: '<a href="credits#data">Roads: Natural Earth. Relief: Terrain Tiles on AWS. Incidents: state road authorities</a>' } },
    layers: [
      { id: 'sea', type: 'background', paint: { 'background-color': '#081120' } },
      { id: 'img', type: 'raster', source: 'img', paint: { 'raster-fade-duration': 0 } },
      line('net', 'net', { 'line-color': '#7F97C0', 'line-opacity': .3, 'line-width': width(.4, .7, 2) }),
      line('edge', 'edge', { 'line-color': '#9DB2D6', 'line-opacity': .55, 'line-width': 1, 'line-dasharray': [4, 3] }),
      line('case', 'road', { 'line-color': '#081120', 'line-opacity': .85, 'line-width': width(3.4, 5.4, 10) }, { layout: round }),
      line('none', 'road', { 'line-color': '#C9D5E8', 'line-width': width(1.6, 2.4, 5), 'line-dasharray': [2, 1.6] }, { filter: ['==', V_, 1] }),
      line('ok', 'road', { 'line-color': C, 'line-opacity': .8, 'line-width': width(1.5, 2.3, 5) }, { filter: ['==', V_, 0], layout: round }),
      line('one-edge', 'one', { 'line-color': '#fff', 'line-width': width(5, 8, 13) }, { layout: round }),
      line('one-fill', 'one', { 'line-color': ['match', V_, 1, '#22324F', 0, C, hot], 'line-width': width(3, 5, 9) }, { layout: round }),
      line('one-none', 'one', { 'line-color': '#C9D5E8', 'line-width': width(1.6, 2.6, 5), 'line-dasharray': [2, 1.6] }, { filter: ['==', V_, 1] }),
      line('hot', 'road', { 'line-color': hot, 'line-width': width(4, 6.5, 10) }, { filter: ['>', V_, 2], layout: { ...round, 'line-sort-key': V_ } }),
      line('hit', 'road', { 'line-width': 24, 'line-opacity': 0 })] } });
  map.touchZoomRotate.disableRotation(); map.getCanvas().setAttribute('aria-label', 'Map of Australia with every freight leg coloured by its status. The same information is in the lists beside and below it.');
  map.on('load', () => { live = true; mw.classList.add('bd-live'); const a = $('.maplibregl-ctrl-attrib', mw); if (a) { a.classList.remove('maplibregl-compact-show'); a.removeAttribute('open'); }
    [['WA', 121.5, -26.5], ['NT', 131.6, -19.6], ['SA', 135.4, -28.6], ['QLD', 144.8, -24.6], ['NSW', 145.6, -31.4], ['VIC', 143.3, -36.6]].forEach(([t, x, y]) => label('bd-st', t, [x, y]));
    towns = R.towns.map(([t, c]) => ({ t, c, m: label('bd-tn', t, c, { anchor: 'top', offset: [0, 3] }) }));
    Object.entries(CITY).forEach(([n, c]) => { label('bd-dot', '', c); if (n !== 'Canberra') label('bd-ct', n, c, { anchor: SIDE[n] || 'left', offset: SIDE[n] === 'top' ? [0, 9] : SIDE[n] ? [0, -9] : [(n === 'Sydney' || n === 'Brisbane') && web() ? 25 : 13, n === 'Melbourne' ? 14 : 0] }); });
    const near = () => { const on = map.getZoom() > home + .8; mw.classList.toggle('bd-near', on); $('#bd-whole').hidden = !sel && !on; };
    home = map.getZoom(); map.on('zoom', near); map.on('zoomend', () => { place(); names(); }); sel ? focus(sel) : place();
    let wide = $('#bd-stage').clientWidth, wait; new ResizeObserver(() => { const w = $('#bd-stage').clientWidth; if (w === wide || mw.classList.contains('bd-big')) return; wide = w; clearTimeout(wait);
      wait = setTimeout(() => { map.resize(); view({ duration: 0 }); if (!sel) { home = map.getZoom(); near(); } place(); }, 150); }).observe($('#bd-stage'));
    map.on('click', 'hit', e => showLeg(D.legs[e.features.sort((a, b) => b.properties.v - a.properties.v)[0].properties.n]));
    map.on('mouseenter', 'hit', () => { map.getCanvas().style.cursor = 'pointer'; }); map.on('mouseleave', 'hit', () => { map.getCanvas().style.cursor = ''; }); });
  root.fxmap = map; };                                                            // for the browser tests
const big = on => { mw.classList.toggle('bd-big', on); document.documentElement.style.overflow = on ? 'hidden' : ''; $('#bd-full').setAttribute('aria-label', on ? 'Close full screen map' : 'Full screen map');
  if (!live) return; map.resize(); map.cooperativeGestures[on ? 'disable' : 'enable'](); focus(null); map.fitBounds(AU, { padding: room(), animate: false }); home = map.getZoom(); mw.classList.remove('bd-near'); $('#bd-whole').hidden = true; place(); };

/* ---------- opening and closing ---------- */
const legRow = (l, r = root) => $(`[data-leg="${l.n}"]`, r);
const shut = () => { $$('.bd-org .bd-det,.bd-rg .bd-det,#bd-cd', root).forEach(d => { d.hidden = true; }); $$('.bd-more,.bd-leg,.bd-city', root).forEach(b => { b.setAttribute('aria-expanded', 'false'); b.classList.remove('bd-on'); }); };
// Web: a row opens in place and lines up all three legs out of that city.
const rowOpen = (g, l) => { const d = $('.bd-det', g), m = $('.bd-more', g), was = !d.hidden && (!l || legRow(l, g).classList.contains('bd-on')); shut(); if (was) return;
  d.hidden = false; if (m) m.setAttribute('aria-expanded', 'true'); if (l) { const b = legRow(l, g); b.classList.add('bd-on'); b.setAttribute('aria-expanded', 'true'); }
  d.innerHTML = m ? `<div class="bd-cmp">${$$('.bd-leg', g).map(b => D.legs[b.dataset.leg]).map(x => `<section>${detail(x, 2)}</section>`).join('')}</div>` : detail(l, 4); };
const metro = $('[aria-controls=bd-b3]');
$('#bd-ml').innerHTML = D.cities.filter(c => c.it.length).map(c => `<h4>${esc(c.name)}</h4>${c.it.map(n => inc(n)).join('')}`).join('') +
  [['No incidents reported', c => !c.it.length && !c.blind], ['No data', c => !c.it.length && c.blind && !c.part], [D.pname, c => !c.it.length && c.part]].map(([t, f]) => [t, D.cities.filter(f)]).filter(x => x[1].length).map(([t, a]) => `<p class="bd-dim bd-gap">${t}: ${a.map(c => esc(c.name)).join(', ')}</p>`).join('');
const layout = () => { shut(); unhint(); if (sheet.open) sheet.close(); if (mw.classList.contains('bd-big')) big(false); $('#bd-mt').hidden = false; $('#bd-ml').hidden = true; spot = null; draw(); metro.setAttribute('aria-expanded', web());
  $$('.bd-leg,.bd-city', root).forEach(b => web() ? b.removeAttribute('aria-haspopup') : b.setAttribute('aria-haspopup', 'dialog')); };
const FOLDED = ['bd-b4', 'bd-b2'];                                              // the two boxes that start closed: northern and Tasmanian legs, regional lanes
const search = q => { q = q.trim().toLowerCase(); $$('.bd-leg', root).forEach(b => { const l = D.legs[b.dataset.leg]; b.hidden = !!q && !(l.name + ' ' + l.via + ' ' + (l.st || '') + ' ' + (l.fr || '')).toLowerCase().includes(q); }); shut();
  $$('.bd-org,.bd-rg', root).forEach(o => { o.hidden = !$$('.bd-leg', o).some(b => !b.hidden); }); if (q) FOLDED.forEach(id => { if ($('#' + id).hidden) $(`[aria-controls=${id}]`).click(); }); };
root.classList.add('bd-js'); picker(''); WEB.addEventListener('change', layout); layout(); FOLDED.forEach(id => { $('#' + id).hidden = true; });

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
  else if ((x = t('[data-only]'))) { const v = +x.dataset.only; only = only === v ? null : v; spot = null; all = false; draw(); place(); }
  else if ((x = t('[data-inc]'))) { e.preventDefault(); const n = +x.dataset.inc, c = D.items[n].c; pick([n]); if (web() && live && c) map.flyTo({ center: c, zoom: 7, padding: room(), duration: REDUCED ? 0 : 1100 }); }
  else if (t('#bd-back')) { if (spot) { const m = spot !== 'key'; spot = null; draw(); if (m && live) view(); } else focus(null); read(); }
  else if (t('#bd-all')) { all = !all; draw(); } else if (t('#bd-in')) map.zoomIn(); else if (t('#bd-out')) map.zoomOut();
  else if (t('#bd-whole')) focus(null); else if (t('#bd-full')) big(!mw.classList.contains('bd-big'));
  else if (t('#bd-kb')) { if (web()) { spot = 'key'; draw(); read(); } else open(0, '<h4>What the colours mean</h4><div class="bd-key">' + $('#bd-key').innerHTML + '</div>'); }
  else if (t('#bd-sheet .bd-x') || e.target === sheet) sheet.close(); });
from.addEventListener('change', () => { const a = from.value; if (sel || !a) focus(null); picker(a); });
dest.addEventListener('change', () => { if (dest.value) focus(D.legs[+dest.value]); else if (sel) { const a = ends(sel)[0]; focus(null); picker(a); } });
$('#bd-find').addEventListener('input', e => search(e.target.value));

// Web only: a preview and the leg lit up on the map, from the mouse or the keyboard
const peek = b => { const l = D.legs[b.dataset.leg], i = l.it[0] && D.items[l.it[0][0]]; light(l); hint(b, `<b>${named(l.name)}</b>${i ? esc(i.t) + (i.w ? '<br>' + esc(i.w) : '') : l.blind.length ? (l.blind.every(s => part[s]) ? 'No crash information from ' : 'No information from ') + states(l.blind) : 'No unplanned incidents reported'}`); };
const unpeek = () => { unhint(); light(sel); };
$$('.bd-leg', root).forEach(b => { b.addEventListener('pointerenter', e => e.pointerType === 'mouse' && web() && peek(b)); b.addEventListener('pointerleave', () => web() && unpeek());
  b.addEventListener('focus', () => web() && b.matches(':focus-visible') && peek(b)); b.addEventListener('blur', () => web() && unpeek()); });
addEventListener('scroll', unhint, { passive: true });
addEventListener('keydown', e => { if (e.key === 'Escape' && !sheet.open) { shut(); unhint(); if (spot) { spot = null; draw(); } if (mw.classList.contains('bd-big')) big(false); } });
{ // pull the sheet down to close it
  const g = $('.bd-grab', sheet); let y = null;
  g.addEventListener('pointerdown', e => { if (e.target.closest('.bd-x')) return; y = e.clientY; g.setPointerCapture(e.pointerId); });
  g.addEventListener('pointermove', e => { if (y !== null) sheet.style.transform = `translateY(${Math.max(0, e.clientY - y)}px)`; });
  const up = e => { if (y === null) return; const d = e.clientY - y; y = null; sheet.style.transform = ''; if (d > 70) sheet.close(); };
  g.addEventListener('pointerup', up); g.addEventListener('pointercancel', up); }

start().catch(() => {});   // no live map: the still one stays, and the list, the filter and the picker still work
})();
