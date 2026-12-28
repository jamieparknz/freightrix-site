/* Diesel Fuel Updates board (20 Dec 2026). The page carries two lines of data and this file draws the board from them:
     F  terminal gate price (wholesale), each business day:  F.daily[city] = [[YYYY-MM-DD, c/L]...]
     R  pump price (retail), AIP weekly average:             R.weekly[city] = [[week ending YYYY-MM-DD, c/L]...]
   The reader picks a price, a city, a period and, if they want, one day. Nothing is fetched and nothing is stored.
   Dates are always written the Australian way: day, month, year. */
(function () {
  'use strict';
  var root = document.getElementById('dp');
  if (!root || typeof F === 'undefined') return;
  var RR = (typeof R !== 'undefined' && R && R.cities && R.cities.length) ? R : null;
  var $ = function (id) { return document.getElementById(id); };
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], DAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  function ms(iso) { var p = iso.split('-'); return Date.UTC(+p[0], +p[1] - 1, +p[2]); }
  function iso(t) { return new Date(t).toISOString().slice(0, 10); }
  function au(i, day) { var d = new Date(ms(i)); return (day ? DAY[d.getUTCDay()] + ' ' : '') + d.getUTCDate() + ' ' + MON[d.getUTCMonth()] + ' ' + d.getUTCFullYear(); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function move(v) { return Math.abs(v) < 0.05 ? 'no change' : (v > 0 ? 'up ' : 'down ') + Math.abs(v).toFixed(1) + ' c/L'; }
  function cls(v) { return Math.abs(v) < 0.05 ? 'flat' : v > 0 ? 'up' : 'down'; }

  var S = { mode: RR ? 'pump' : 'tgp', city: 'National', range: 365, pick: null };
  try {
    var q = new URLSearchParams(location.search);
    if (q.get('price') === 'tgp' || q.get('price') === 'pump' && RR) S.mode = q.get('price');
    if (q.get('city')) S.city = q.get('city');
  } catch (e) {}

  function cities() { return S.mode === 'pump' ? RR.cities : F.cities; }
  function series(city, mode) { mode = mode || S.mode; return (mode === 'pump' ? (RR && RR.weekly[city]) : F.daily[city]) || []; }
  /* The point that answers "what was the price on this day". Terminal gate: the last price published on or before the day.
     Pump: the weekly average for the week that holds the day (weeks end on Sunday), or the newest week if it is not out yet. */
  function at(s, day, mode) {
    var i, n = s.length;
    if (!n) return -1;
    if ((mode || S.mode) === 'pump') { for (i = 0; i < n; i++) if (s[i][0] >= day) return i; return n - 1; }
    for (i = n - 1; i >= 0; i--) if (s[i][0] <= day) return i;
    return 0;
  }
  function before(s, i, days) { var t = iso(ms(s[i][0]) - days * 864e5), k; for (k = i; k >= 0; k--) if (s[k][0] <= t) return k; return -1; }

  function chips() {
    var order = ['National', 'Sydney', 'Melbourne', 'Brisbane', 'Adelaide', 'Perth', 'Canberra', 'Darwin', 'Hobart'].filter(function (c) { return cities().indexOf(c) >= 0; });
    $('dpCities').innerHTML = order.map(function (c) {
      return '<button type="button" data-city="' + esc(c) + '" aria-pressed="' + (c === S.city) + '">' + esc(c) + '</button>';
    }).join('');
  }

  var geom = null;
  function chart(s, sel) {
    var end = ms(s[s.length - 1][0]), from = end - S.range * 864e5, pts = s.filter(function (p) { return ms(p[0]) >= from; });
    if (pts.length < 2) pts = s.slice(-2);
    var W = Math.max($('dpChart').clientWidth, 280), H = W < 520 ? 240 : W < 760 ? 260 : 300,   /* kept close to the price card's height, so the two cards line up with no empty band */ L = 44, Rt = 12, T = 18, B = 30, lo = Infinity, hi = -Infinity;
    pts.forEach(function (p) { lo = Math.min(lo, p[1]); hi = Math.max(hi, p[1]); });
    var pad = Math.max((hi - lo) * 0.12, 4); lo = Math.floor((lo - pad) / 10) * 10; hi = Math.ceil((hi + pad) / 10) * 10;
    var t0 = ms(pts[0][0]), t1 = ms(pts[pts.length - 1][0]) || t0 + 1;
    var X = function (t) { return L + (t - t0) / (t1 - t0 || 1) * (W - L - Rt); }, Y = function (v) { return T + (hi - v) / (hi - lo || 1) * (H - T - B); };
    var step = (hi - lo) <= 40 ? 10 : (hi - lo) <= 100 ? 20 : 50, g = '', v;
    for (v = Math.ceil(lo / step) * step; v <= hi; v += step) g += '<line class="g" x1="' + L + '" x2="' + (W - Rt) + '" y1="' + Y(v).toFixed(1) + '" y2="' + Y(v).toFixed(1) + '"/><text class="a" x="' + (L - 8) + '" y="' + (Y(v) + 5).toFixed(1) + '" text-anchor="end">' + v + '</text>';
    var n = W < 520 ? 2 : S.range <= 365 ? 4 : 3, k, xl = '';
    for (k = 0; k <= n; k++) {
      var tt = t0 + (t1 - t0) * k / n, d = new Date(tt);
      xl += '<text class="a" x="' + X(tt).toFixed(1) + '" y="' + (H - 10) + '" text-anchor="' + (k === 0 ? 'start' : k === n ? 'end' : 'middle') + '">' + (S.range <= 365 ? d.getUTCDate() + ' ' : '') + MON[d.getUTCMonth()] + ' ' + d.getUTCFullYear() + '</text>';
    }
    var path = 'M' + pts.map(function (p) { return X(ms(p[0])).toFixed(1) + ',' + Y(p[1]).toFixed(1); }).join('L');
    var area = path + 'L' + X(t1).toFixed(1) + ',' + (H - B) + 'L' + X(t0).toFixed(1) + ',' + (H - B) + 'Z';
    var dots = S.mode === 'pump' && pts.length <= 60 ? pts.map(function (p) { return '<circle class="d" cx="' + X(ms(p[0])).toFixed(1) + '" cy="' + Y(p[1]).toFixed(1) + '" r="3"/>'; }).join('') : '';
    $('dpChart').innerHTML = '<svg viewBox="0 0 ' + W + ' ' + H + '" aria-hidden="true"><defs><linearGradient id="dpg" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#00E5F0" stop-opacity=".32"/><stop offset="1" stop-color="#00E5F0" stop-opacity="0"/></linearGradient></defs>' +
      g + xl + '<path d="' + area + '" fill="url(#dpg)"/><path class="l" d="' + path + '"/>' + dots +
      '<g id="dpCur" style="display:none"><line class="c" y1="' + T + '" y2="' + (H - B) + '"/><circle class="p" r="7"/></g></svg><div class="dp-tip" id="dpTip" hidden></div>';
    geom = { pts: pts, X: X, Y: Y, W: W, H: H, L: L, R: Rt };
    cursor(sel);
  }
  function cursor(p) {
    var cur = document.getElementById('dpCur'), tip = $('dpTip');
    if (!geom || !cur) return;
    var i = -1, k;
    if (p) for (k = 0; k < geom.pts.length; k++) if (geom.pts[k][0] === p[0]) i = k;
    if (i < 0) { cur.style.display = 'none'; tip.hidden = true; return; }
    var x = geom.X(ms(p[0])), y = geom.Y(p[1]);
    cur.style.display = ''; cur.querySelector('line').setAttribute('x1', x); cur.querySelector('line').setAttribute('x2', x);
    cur.querySelector('circle').setAttribute('cx', x); cur.querySelector('circle').setAttribute('cy', y);
    tip.hidden = false; tip.innerHTML = '<b class="num">' + p[1].toFixed(1) + '</b> c/L<span>' + (S.mode === 'pump' ? 'Week ending ' : '') + au(p[0], S.mode !== 'pump') + '</span>';
    var pc = x / geom.W * 100; tip.style.left = Math.min(Math.max(pc, 14), 86) + '%';
  }
  function nearest(clientX) {
    var box = $('dpChart').getBoundingClientRect(), x = (clientX - box.left) / box.width * geom.W, best = 0, bd = Infinity;
    geom.pts.forEach(function (p, k) { var d = Math.abs(geom.X(ms(p[0])) - x); if (d < bd) { bd = d; best = k; } });
    return geom.pts[best];
  }

  function draw() {
    if (cities().indexOf(S.city) < 0) S.city = 'National';
    var s = series(S.city), last = s.length - 1;
    if (last < 0) return;
    var i = S.pick ? at(s, S.pick) : last, p = s[i], pump = S.mode === 'pump';
    root.setAttribute('data-mode', S.mode);
    root.querySelectorAll('.dp-seg button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-mode') === S.mode)); });
    root.querySelectorAll('#dpRange button').forEach(function (b) {
      var r = +b.getAttribute('data-r'); b.setAttribute('aria-pressed', String(r === S.range));
      b.hidden = r > 400 && ms(s[last][0]) - ms(s[0][0]) < 420 * 864e5;        /* no three year button when we hold a year */
    });
    chips();
    $('dpWhere').textContent = (S.city === 'National' ? 'National average' : S.city) + (pump ? ', pump price' : ', terminal gate price');
    $('dpPrice').textContent = p[1].toFixed(1);
    var late = S.pick && pump && S.pick > s[last][0];
    $('dpWhen').textContent = pump
      ? (S.pick ? 'On ' + au(S.pick, true) + ': ' + (late ? 'that week is not published yet. Showing the average' : 'average') + ' for the week ending ' + au(p[0]) : 'Average for the week ending ' + au(p[0]))
      : (S.pick && S.pick !== p[0] ? 'On ' + au(S.pick, true) + ': the last published price, ' + au(p[0], true) : (i === last ? 'Latest price, ' : 'Price on ') + au(p[0], true));
    var st = [[pump ? 'On the week before' : 'On the day before', i > 0 ? p[1] - s[i - 1][1] : null], ['In a month', before(s, i, 30)], ['In a year', before(s, i, 365)]];
    $('dpStats').innerHTML = st.map(function (x, n) {
      var v = n === 0 ? x[1] : (x[1] >= 0 ? p[1] - s[x[1]][1] : null);
      return v === null ? '' : '<div><span>' + x[0] + '</span><b class="' + cls(v) + '">' + move(v) + '</b></div>';
    }).join('');
    chart(s, S.pick ? p : null);
    var day = $('dpDay'); day.min = s[0][0]; day.max = iso(Date.now() + 10 * 36e5); day.value = S.pick || '';
    $('dpNow').hidden = !S.pick;
    /* every city on the same day, lowest first */
    var rows = cities().filter(function (c) { return c !== 'National'; }).map(function (c) {
      var cs = series(c), k = cs.length ? (S.pick ? at(cs, S.pick) : cs.length - 1) : -1;
      return k < 0 ? null : { c: c, v: cs[k][1], d: cs[k][0], ch: k > 0 ? cs[k][1] - cs[k - 1][1] : 0 };
    }).filter(Boolean).sort(function (a, b) { return a.v - b.v; });
    var min = rows.length ? rows[0].v : 0, max = rows.length ? rows[rows.length - 1].v : 1, base = min - Math.max((max - min) * 0.6, 4);
    $('dpListH').textContent = (pump ? 'Pump price' : 'Terminal gate price') + ' in every city, lowest first';
    $('dpList').innerHTML = rows.map(function (r, n) {
      return '<button type="button" class="dp-row' + (r.c === S.city ? ' on' : '') + '" data-city="' + esc(r.c) + '" aria-pressed="' + (r.c === S.city) + '"><span class="n">' + esc(r.c) +
        (n === 0 ? '<em>Lowest</em>' : n === rows.length - 1 && rows.length > 2 ? '<em class="hi">Highest</em>' : '') + '</span><span class="t"><i style="width:' + ((r.v - base) / (max - base) * 100).toFixed(1) + '%"></i></span>' +
        '<b class="num">' + r.v.toFixed(1) + '</b><span class="m ' + cls(r.ch) + '">' + move(r.ch).replace(' c/L', '') + '</span></button>';
    }).join('');
    var gap = '';
    if (RR && RR.weekly[S.city] && F.daily[S.city]) {
      var a = RR.weekly[S.city], b = F.daily[S.city], ia = S.pick ? at(a, S.pick, 'pump') : a.length - 1, ib = at(b, a[ia][0], 'tgp');
      var g = a[ia][1] - b[ib][1];
      gap = (S.city === 'National' ? 'Across Australia' : 'In ' + S.city) + ', the pump price for the week ending ' + au(a[ia][0]) + ' was <b>' + Math.abs(g).toFixed(1) + ' c/L ' + (g >= 0 ? 'above' : 'below') +
        '</b> the terminal gate price on ' + au(b[ib][0]) + ' (' + a[ia][1].toFixed(1) + ' against ' + b[ib][1].toFixed(1) + ').';
    }
    $('dpGap').innerHTML = gap;
  }

  root.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b || !root.contains(b)) return;
    if (b.hasAttribute('data-mode')) { S.mode = b.getAttribute('data-mode'); draw(); }
    else if (b.hasAttribute('data-city')) { S.city = b.getAttribute('data-city'); draw(); }
    else if (b.hasAttribute('data-r')) { S.range = +b.getAttribute('data-r'); draw(); }
    else if (b.id === 'dpNow') { S.pick = null; draw(); }
  });
  $('dpDay').addEventListener('change', function () { S.pick = this.value || null; if (S.pick) { var s = series(S.city), span = (ms(s[s.length - 1][0]) - ms(S.pick)) / 864e5; if (span > S.range) S.range = span > 365 ? 1095 : 365; } draw(); });
  var ch = $('dpChart');
  ch.addEventListener('pointermove', function (e) { if (geom) cursor(nearest(e.clientX)); });
  ch.addEventListener('pointerleave', function () { var s = series(S.city); cursor(S.pick ? s[at(s, S.pick)] : null); });
  ch.addEventListener('click', function (e) { if (!geom) return; S.pick = nearest(e.clientX)[0]; draw(); });
  ch.addEventListener('keydown', function (e) {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight' && e.key !== 'Escape') return;
    e.preventDefault();
    if (e.key === 'Escape') { S.pick = null; draw(); return; }
    var s = series(S.city), i = S.pick ? at(s, S.pick) : s.length - 1;
    i = Math.max(0, Math.min(s.length - 1, i + (e.key === 'ArrowLeft' ? -1 : 1)));
    S.pick = s[i][0]; draw();
  });
  var rz; window.addEventListener('resize', function () { clearTimeout(rz); rz = setTimeout(draw, 150); });
  draw();
})();
