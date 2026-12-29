/* Fuel Updates board (20 Dec 2026). The page carries two lines of data and this file draws the board from them:
     F  terminal gate price (wholesale), each business day:  F.daily[city] = [[YYYY-MM-DD, c/L]...]
     R  pump price (retail):  R.weekly[city] = [[week ending YYYY-MM-DD, c/L]...]  AIP's weekly average
                              R.daily[city]  = [[YYYY-MM-DD, c/L]...]              a daily average, where a state feed is on
                              R.now[city]    = what the city leads with: kind 'weekly' or 'daily', and for the national
                                               figure method 'weighted' (our weighted average of the seven capitals) or 'aip'
   Every pump price is written with the week or the day it is for: a weekly average must never read as today's price.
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

  var NOW = RR ? (RR.now || RR.latest || {}) : {};
  function cities() { return S.mode === 'pump' ? RR.cities : F.cities; }
  /* Is this city's pump price a daily average (a state feed is on) or AIP's weekly average? */
  function isDaily(city) { return !!(RR && NOW[city] && NOW[city].kind === 'daily' && RR.daily && RR.daily[city] && RR.daily[city].length); }
  function weekly(city, mode) { return (mode || S.mode) === 'pump' && !isDaily(city); }
  /* Is the national figure our weighted average of the seven capitals? */
  function weighted(mode) { return (mode || S.mode) === 'pump' ? !!(NOW.National && NOW.National.method === 'weighted') : !!F.national_method; }
  function pumpSeries(city) {
    if (!RR) return [];
    if (isDaily(city)) return RR.daily[city];
    if (city === 'National' && weighted('pump') && RR.national_weekly) return RR.national_weekly;
    return (RR.weekly && RR.weekly[city]) || [];
  }
  function series(city, mode) { mode = mode || S.mode; return (mode === 'pump' ? pumpSeries(city) : F.daily[city]) || []; }
  /* The point that answers "what was the price on this day". A daily series (terminal gate, or a daily pump price): the
     last price on or before the day. A weekly pump average: the week that holds the day (weeks end on Sunday), or the
     newest week if it is not out yet. */
  function at(s, day, mode, city) {
    var i, n = s.length;
    if (!n) return -1;
    if (weekly(city || S.city, mode)) { for (i = 0; i < n; i++) if (s[i][0] >= day) return i; return n - 1; }
    for (i = n - 1; i >= 0; i--) if (s[i][0] <= day) return i;
    return 0;
  }
  /* The time a price is for, in words: 'week ending 20 Dec 2026' or 'Sun 27 Dec 2026'. */
  function when(pt, city, mode) { return weekly(city, mode) ? 'week ending ' + au(pt[0]) : au(pt[0], true); }
  function before(s, i, days) { var t = iso(ms(s[i][0]) - days * 864e5), k; for (k = i; k >= 0; k--) if (s[k][0] <= t) return k; return -1; }

  function chips() {
    var order = ['National', 'Sydney', 'Melbourne', 'Brisbane', 'Adelaide', 'Perth', 'Canberra', 'Darwin', 'Hobart'].filter(function (c) { return cities().indexOf(c) >= 0; });
    $('dpCities').innerHTML = order.map(function (c) {
      return '<button type="button" data-city="' + esc(c) + '" aria-pressed="' + (c === S.city) + '">' + esc(c) + '</button>';
    }).join('');
  }

  /* One colour for each price, whichever is picked: pump is blue, terminal gate is orange (checked for colour blind readers).
     The picked price is the heavy line with the tint under it; the other is the thin line, so the gap between them shows. */
  var INK = { pump: '#1D4ED8', tgp: '#C2410C' }, NAME = { pump: 'Pump price', tgp: 'Terminal gate price' };
  function other() { return S.mode === 'pump' ? 'tgp' : (pumpSeries(S.city).length ? 'pump' : null); }
  function cap(t) { return t.charAt(0).toUpperCase() + t.slice(1); }
  function short(i) { var d = new Date(ms(i)); return d.getUTCDate() + ' ' + MON[d.getUTCMonth()]; }

  var geom = null;
  function chart(s, sel) {
    var end = ms(s[s.length - 1][0]), from = end - S.range * 864e5, pts = s.filter(function (p) { return ms(p[0]) >= from; });
    if (pts.length < 2) pts = s.slice(-2);
    var W = Math.max($('dpChart').clientWidth, 280), H = W < 520 ? 250 : W < 700 ? 400 : 340, L = 40, Rt = 52, T = 14, B = 30, lo = Infinity, hi = -Infinity;
    var t0 = ms(pts[0][0]), t1 = ms(pts[pts.length - 1][0]) || t0 + 1, om = other();
    var two = om ? series(S.city, om).filter(function (p) { var t = ms(p[0]); return t >= t0 && t <= t1; }) : [];
    if (two.length < 2) two = [];
    pts.concat(two).forEach(function (p) { lo = Math.min(lo, p[1]); hi = Math.max(hi, p[1]); });
    var pad = Math.max((hi - lo) * 0.12, 4); lo = Math.floor((lo - pad) / 10) * 10; hi = Math.ceil((hi + pad) / 10) * 10;
    var X = function (t) { return L + (t - t0) / (t1 - t0 || 1) * (W - L - Rt); }, Y = function (v) { return T + (hi - v) / (hi - lo || 1) * (H - T - B); };
    var step = (hi - lo) <= 40 ? 10 : (hi - lo) <= 100 ? 20 : 50, g = '', v;
    for (v = Math.ceil(lo / step) * step; v <= hi; v += step) g += '<line class="g" x1="' + L + '" x2="' + (W - Rt) + '" y1="' + Y(v).toFixed(1) + '" y2="' + Y(v).toFixed(1) + '"/><text class="a" x="' + (L - 8) + '" y="' + (Y(v) + 5).toFixed(1) + '" text-anchor="end">' + v + '</text>';
    var n = W < 520 ? 2 : S.range <= 365 ? 4 : 3, k, xl = '';
    for (k = 0; k <= n; k++) {
      var tt = t0 + (t1 - t0) * k / n, d = new Date(tt);
      xl += '<text class="a" x="' + X(tt).toFixed(1) + '" y="' + (H - 8) + '" text-anchor="' + (k === 0 ? 'start' : k === n ? 'end' : 'middle') + '">' + (S.range <= 365 && W >= 520 ? d.getUTCDate() + ' ' : '') + MON[d.getUTCMonth()] + ' ' + d.getUTCFullYear() + '</text>';
    }
    var line = function (a) { return 'M' + a.map(function (p) { return X(ms(p[0])).toFixed(1) + ',' + Y(p[1]).toFixed(1); }).join('L'); };
    var path = line(pts), area = path + 'L' + X(t1).toFixed(1) + ',' + (H - B) + 'L' + X(t0).toFixed(1) + ',' + (H - B) + 'Z';
    /* the newest figure is written at the end of each line; two labels that would touch are moved apart */
    var e1 = pts[pts.length - 1], y1 = Y(e1[1]), e2 = two.length ? two[two.length - 1] : null, y2 = e2 ? Y(e2[1]) : 0, x2 = e2 ? X(ms(e2[0])) : 0;
    if (e2 && Math.abs(y1 - y2) < 16) { var mid = (y1 + y2) / 2, up = y1 <= y2 ? -8 : 8; y1 = mid + up; y2 = mid - up; }
    var ends = '<circle class="e" cx="' + X(t1).toFixed(1) + '" cy="' + Y(e1[1]).toFixed(1) + '" r="5" fill="' + INK[S.mode] + '"/><text class="v" x="' + (X(t1) + 9).toFixed(1) + '" y="' + (y1 + 5).toFixed(1) + '">' + e1[1].toFixed(1) + '</text>' +
      (e2 ? '<circle class="e" cx="' + x2.toFixed(1) + '" cy="' + Y(e2[1]).toFixed(1) + '" r="4" fill="' + INK[om] + '"/><text class="v2" x="' + (X(t1) + 9).toFixed(1) + '" y="' + (y2 + 5).toFixed(1) + '">' + e2[1].toFixed(1) + '</text>' : '');
    $('dpChart').innerHTML = '<svg viewBox="0 0 ' + W + ' ' + H + '" aria-hidden="true"><defs><linearGradient id="dpg" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="' + INK[S.mode] + '" stop-opacity=".16"/><stop offset="1" stop-color="' + INK[S.mode] + '" stop-opacity="0"/></linearGradient></defs>' +
      g + xl + '<path d="' + area + '" fill="url(#dpg)"/>' + (two.length ? '<path class="l2" stroke="' + INK[om] + '" d="' + line(two) + '"/>' : '') + '<path class="l" stroke="' + INK[S.mode] + '" d="' + path + '"/>' + ends +
      '<g id="dpCur" style="display:none"><line class="c" y1="' + T + '" y2="' + (H - B) + '"/><circle class="p" r="6" fill="' + INK[S.mode] + '"/></g></svg><div class="dp-tip" id="dpTip" hidden></div>';
    geom = { pts: pts, two: two, om: om, X: X, Y: Y, W: W, H: H, L: L, R: Rt };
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
    var o = geom.two.length ? geom.two[at(geom.two, p[0], geom.om)] : null;
    tip.hidden = false; tip.innerHTML = '<span>' + cap(when(p, S.city)) + '</span><b class="num">' + p[1].toFixed(1) + ' c/L</b>' +
      (o ? '<span>' + NAME[geom.om] + ' ' + o[1].toFixed(1) + '</span>' : '');
    var pc = x / geom.W * 100; tip.style.left = Math.min(Math.max(pc, 16), 84) + '%';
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
    var i = S.pick ? at(s, S.pick) : last, p = s[i], pump = S.mode === 'pump', nat = S.city === 'National', wk = weekly(S.city);
    root.setAttribute('data-mode', S.mode);
    root.querySelectorAll('.dp-seg button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-mode') === S.mode)); });
    root.querySelectorAll('#dpRange button').forEach(function (b) {
      var r = +b.getAttribute('data-r'); b.setAttribute('aria-pressed', String(r === S.range));
      b.hidden = r > 400 && ms(s[last][0]) - ms(s[0][0]) < 420 * 864e5;        /* no three year button when we hold a year */
    });
    chips();
    $('dpWhere').textContent = (nat ? 'National average' : S.city) + (pump ? ', pump price' : ', terminal gate price');
    $('dpPrice').textContent = p[1].toFixed(1);
    var late = S.pick && wk && S.pick > s[last][0];
    $('dpWhen').textContent = wk
      ? (S.pick ? 'On ' + au(S.pick, true) + ': ' + (late ? 'that week is not published yet. Showing the average' : 'average') + ' for the week ending ' + au(p[0]) : 'Average for the week ending ' + au(p[0]))
      : pump ? (S.pick && S.pick !== p[0] ? 'On ' + au(S.pick, true) + ': the last daily average we hold, ' + au(p[0], true) : 'Daily average, ' + au(p[0], true))
      : (S.pick && S.pick !== p[0] ? 'On ' + au(S.pick, true) + ': the last published price, ' + au(p[0], true) : (i === last ? 'Latest price, ' : 'Price on ') + au(p[0], true));
    /* under the big number: the unit, what sort of figure it is and how a national figure was worked out (the same words as diesel.py) */
    $('dpUnit').textContent = 'Cents a litre, inc GST. ' + (wk ? 'A weekly average, not a daily price.' : pump ? 'The average for that day.' : 'Published each business day.') +
      (nat && weighted() ? ' Weighted average of the seven capitals.' : '');
    var per = wk ? 'on the week before' : 'on the day before', d1 = i > 0 ? p[1] - s[i - 1][1] : null, im = before(s, i, 30), iy = before(s, i, 365),
      dm = im >= 0 ? p[1] - s[im][1] : null, dy = iy >= 0 ? p[1] - s[iy][1] : null;
    /* the heading is the move, in words; the sentence under it carries the other figures */
    $('dpHead').textContent = d1 === null ? 'First price we hold' : cap(move(d1)) + ' ' + (wk ? 'on the week' : per);
    $('dpStats').innerHTML = [[cap(per), d1], ['In a month', dm], ['In a year', dy]].map(function (x) {
      return x[1] === null ? '' : '<div><span>' + x[0] + '</span><b class="' + cls(x[1]) + '">' + cap(move(x[1])) + '</b></div>';
    }).join('');
    var who = nat ? 'The national average' : 'The ' + S.city + ' average', say;
    if (pump) say = who + ' pump price ' + (wk ? 'for the ' : 'on ') + when(p, S.city) + ' was <b>' + p[1].toFixed(1) + ' c/L</b>.';
    else say = (nat ? 'The national average terminal gate price' : 'The terminal gate price in ' + S.city) + ' on ' + au(p[0], true) + ' was <b>' + p[1].toFixed(1) + ' c/L</b>.';
    /* a city against the national average: only where the two are figures of the same sort (not a day against a week) */
    if (!nat && (!pump || isDaily(S.city) === isDaily('National'))) { var ns = series('National'), ni = ns.length ? at(ns, p[0], S.mode, 'National') : -1, nd = ni >= 0 ? p[1] - ns[ni][1] : 0;
      if (ni >= 0) say += ' That is ' + (Math.abs(nd) < 0.05 ? 'the same as' : '<b>' + Math.abs(nd).toFixed(1) + ' c/L ' + (nd > 0 ? 'above' : 'below') + '</b>') + ' the national average.'; }
    if (pumpSeries(S.city).length && F.daily[S.city]) {            /* the gap between the two prices, each with its own date */
      var a = pumpSeries(S.city), b = F.daily[S.city], ia = pump ? i : at(a, p[0], 'pump'), ib = pump ? at(b, a[ia][0], 'tgp') : i, gp = a[ia][1] - b[ib][1];
      say += pump ? ' The terminal gate price, the wholesale price behind it, was ' + b[ib][1].toFixed(1) + ' c/L on ' + au(b[ib][0], true) + ': <b>' + Math.abs(gp).toFixed(1) + ' c/L ' + (gp >= 0 ? 'below' : 'above') + '</b> the pump.'
        : ' The pump price ' + (weekly(S.city, 'pump') ? 'for the ' : 'on ') + when(a[ia], S.city, 'pump') + ' was ' + a[ia][1].toFixed(1) + ' c/L: <b>' + Math.abs(gp).toFixed(1) + ' c/L ' + (gp >= 0 ? 'above' : 'below') + '</b> the terminal gate.';
    }
    $('dpSay').innerHTML = say;
    /* the last seven prices, newest on the right; a press holds that day */
    var st = s.slice(Math.max(0, last - 6)), off = last - st.length + 1;
    $('dpStripH').textContent = (wk ? 'The last ' + st.length + ' weekly averages by week ending date' : pump ? 'The last ' + st.length + ' daily averages' : 'The last ' + st.length + ' published prices') + ', c/L, with the change on the one before';
    $('dpStrip').innerHTML = st.map(function (x, k) {
      var j = off + k, ch = j > 0 ? x[1] - s[j - 1][1] : null, on = j === i;
      return '<button type="button" data-day="' + x[0] + '" aria-pressed="' + on + '"' + (j === last ? ' class="new"' : '') + '><span>' + (wk ? '' : DAY[new Date(ms(x[0])).getUTCDay()] + ' ') + short(x[0]) + '</span><b class="num">' + x[1].toFixed(1) + '</b>' +
        '<i class="' + (ch === null ? 'flat' : cls(ch)) + '">' + (ch === null ? '' : move(ch).replace(' c/L', '').replace('no change', 'same')) + '</i></button>';
    }).join('');
    var sb = $('dpStrip'); sb.scrollLeft = sb.scrollWidth;
    var om = other(), os = om ? series(S.city, om) : [], oi = os.length ? at(os, p[0], om) : -1;
    var key = function (m, pt, heavy) { return '<span><i style="background:' + INK[m] + (heavy ? '' : ';height:2px') + '"></i>' + NAME[m] + ', ' + when(pt, S.city, m) + ': <b>' + pt[1].toFixed(1) + ' c/L</b></span>'; };
    $('dpLegend').innerHTML = key(S.mode, p, true) + (oi >= 0 ? key(om, os[oi], false) : '');
    chart(s, S.pick ? p : null);
    var day = $('dpDay'); day.min = s[0][0]; day.max = iso(Date.now() + 10 * 36e5); day.value = S.pick || '';
    $('dpNow').hidden = !S.pick;
    /* every city on the same day, lowest first */
    var rows = cities().filter(function (c) { return c !== 'National'; }).map(function (c) {
      var cs = series(c), k = cs.length ? (S.pick ? at(cs, S.pick, S.mode, c) : cs.length - 1) : -1;
      return k < 0 ? null : { c: c, v: cs[k][1], d: cs[k][0], ch: k > 0 ? cs[k][1] - cs[k - 1][1] : 0, w: weekly(c) };
    }).filter(Boolean).sort(function (a, b) { return a.v - b.v; });
    /* what the list's prices are for. One line when every city is the same sort of figure for the same time;
       otherwise each row carries its own, so a day's price never sits beside a week's unmarked. */
    var same = rows.every(function (r) { return r.w === rows[0].w && r.d === rows[0].d; });
    $('dpListNote').textContent = !rows.length ? '' : same ? (rows[0].w ? 'Averages for the week ending ' + au(rows[0].d) + '.' : pump ? 'Daily averages for ' + au(rows[0].d, true) + '.' : 'Prices published for ' + au(rows[0].d, true) + '.')
      : pump ? 'Not every city has a daily price yet. Each city shows the day or the week its price is for.' : 'Each city shows the day its price was published.';
    var min = rows.length ? rows[0].v : 0, max = rows.length ? rows[rows.length - 1].v : 1, base = min - Math.max((max - min) * 0.6, 4);
    $('dpListH').textContent = (pump ? 'Pump price' : 'Terminal gate price') + ' in every city, lowest first';
    $('dpList').innerHTML = rows.map(function (r, n) {
      return '<button type="button" class="dp-row' + (r.c === S.city ? ' on' : '') + '" data-city="' + esc(r.c) + '" aria-pressed="' + (r.c === S.city) + '"><span class="n">' + esc(r.c) +
        (n === 0 ? '<em>Lowest</em>' : n === rows.length - 1 && rows.length > 2 ? '<em class="hi">Highest</em>' : '') + (same ? '' : '<small>' + (r.w ? 'Week to ' + short(r.d) : short(r.d)) + '</small>') + '</span><span class="t"><i style="width:' + ((r.v - base) / (max - base) * 100).toFixed(1) + '%"></i></span>' +
        '<b class="num">' + r.v.toFixed(1) + '</b><span class="m ' + cls(r.ch) + '">' + move(r.ch).replace(' c/L', '') + '</span></button>';
    }).join('');
    /* the lowest capital, against the national average on the same day, and what that is on 1,000 litres */
    var low = '', nsr = series('National'), nk = nsr.length && rows.length ? at(nsr, rows[0].d, S.mode, 'National') : -1;
    if (nk >= 0 && rows[0].w === weekly('National')) {
      var df = nsr[nk][1] - rows[0].v;
      low = '<p class="k">Lowest capital, ' + (S.pick && !rows[0].w ? 'on ' : '') + when([rows[0].d], rows[0].c) + '</p><div><button type="button" data-city="' + esc(rows[0].c) + '">' + esc(rows[0].c) + '</button><b class="num">' + rows[0].v.toFixed(1) + '<small> c/L</small></b></div>' +
        (df >= 0.05 ? '<p class="d"><b>' + df.toFixed(1) + ' c/L under the national average</b>, which is $' + Math.round(df * 10) + ' on 1,000 litres.</p>' : '');
    }
    $('dpLow').innerHTML = low;
  }

  root.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b || !root.contains(b)) return;
    if (b.hasAttribute('data-mode')) { S.mode = b.getAttribute('data-mode'); draw(); }
    else if (b.hasAttribute('data-city')) { S.city = b.getAttribute('data-city'); draw(); }
    else if (b.hasAttribute('data-day')) { S.pick = b.getAttribute('aria-pressed') === 'true' && S.pick ? null : b.getAttribute('data-day'); draw(); }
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
