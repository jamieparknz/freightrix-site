/* Freight charts (20 Dec 2026). The page hands this file C: the incident library counted by day, state, lane and kind.
   Nothing is fetched. Pick a period, a state and a kind of incident; the three charts and the table redraw.
   C = {days:[YYYY-MM-DD...], states:[...], lanes:[{id,name,main}], rows:[[day, state, lane, kind, n]...], updated}
   kind: 0 unplanned incident (road open), 1 unplanned closure, 2 planned works, 3 rail. lane -1 = off the main lanes. */
(function () {
  'use strict';
  if (typeof C === 'undefined') return;
  var $ = function (id) { return document.getElementById(id); };
  var MONTH = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var DAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  function auDate(iso, withDay) {            // "Sat 19 Dec 2026"
    var p = iso.split('-'), d = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2]));
    return (withDay ? DAY[d.getUTCDay()] + ' ' : '') + (+p[2]) + ' ' + MONTH[+p[1] - 1] + ' ' + p[0];
  }
  var KIND = { all: [0, 1], closed: [1], planned: [2], rail: [3] };
  var KIND_WORD = { all: 'unplanned road incidents', closed: 'unplanned road closures', planned: 'planned road works', rail: 'rail notices' };
  var st = { days: 7, state: 'ALL', kind: 'all' };
  try {
    var q = new URLSearchParams(location.search);
    if (q.get('days') && [7, 30, 90].indexOf(+q.get('days')) >= 0) st.days = +q.get('days');
    if (q.get('state') && C.states.indexOf(q.get('state')) >= 0) st.state = q.get('state');
    if (q.get('kind') && KIND[q.get('kind')]) st.kind = q.get('kind');
  } catch (e) {}
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  function pick() {
    var from = Math.max(0, C.days.length - st.days), kinds = KIND[st.kind], sIdx = st.state === 'ALL' ? -1 : C.states.indexOf(st.state);
    var byLane = {}, byState = {}, byDay = {}, total = 0;
    C.rows.forEach(function (r) {
      if (r[0] < from || kinds.indexOf(r[3]) < 0) return;
      if (r[2] >= 0 || st.kind === 'rail') {      // the state chart counts every state, so the reader can compare before picking one
        byState[r[1]] = (byState[r[1]] || 0) + r[4];
      }
      if (sIdx >= 0 && r[1] !== sIdx) return;
      if (r[2] >= 0) byLane[r[2]] = (byLane[r[2]] || 0) + r[4];
      byDay[r[0]] = (byDay[r[0]] || 0) + r[4]; total += r[4];
    });
    return { from: from, byLane: byLane, byState: byState, byDay: byDay, total: total };
  }

  function bars(el, rows, opt) {
    var max = rows.reduce(function (m, r) { return Math.max(m, r.n); }, 0) || 1;
    el.innerHTML = rows.map(function (r) {
      var inner = '<span>' + esc(r.name) + '</span><b class="num">' + r.n.toLocaleString('en-AU') + '</b><i style="width:' + (r.n ? Math.max(r.n / max * 100, 1.2) : 0).toFixed(1) + '%"></i>';
      return opt.href ? '<a class="bar" href="' + opt.href(r) + '">' + inner + '</a>' : '<button type="button" class="bar" data-v="' + esc(r.key) + '" aria-pressed="' + (r.on ? 'true' : 'false') + '">' + inner + '</button>';
    }).join('') || '<p class="q">Nothing in the library for this choice.</p>';
  }

  /* one bar for each day, drawn at the size of the page so its words never shrink. The last bar is read until another is touched */
  function days(el, p) {
    var n = C.days.length - p.from, W = Math.max(el.clientWidth, 280), H = W < 600 ? 230 : 280, R = 46, B = 30, T = 10, vals = C.days.slice(p.from).map(function (d, i) { return p.byDay[p.from + i] || 0; }), max = Math.max.apply(0, vals) || 1;
    var raw = max / 3.2, mag = Math.pow(10, Math.floor(Math.log10(Math.max(raw, 1)))), step = Math.max(1, [1, 2, 5, 10].map(function (x) { return x * mag; }).find(function (x) { return x >= raw; })), hi = Math.ceil(max / step) * step, bw = (W - R) / n, g = '', r = '', v;
    for (v = 0; v <= hi; v += step) { var y = T + (1 - v / hi) * (H - T - B); g += '<line class="g" x1="0" x2="' + (W - R) + '" y1="' + y.toFixed(1) + '" y2="' + y.toFixed(1) + '"/><text x="' + W + '" y="' + (y + 5).toFixed(1) + '" text-anchor="end">' + v.toLocaleString('en-AU') + '</text>'; }
    vals.forEach(function (val, k) { var h = val / hi * (H - T - B); r += '<rect class="b" data-k="' + k + '" x="' + (k * bw + bw * .12).toFixed(1) + '" y="' + (H - B - h).toFixed(1) + '" width="' + (bw * .76).toFixed(1) + '" height="' + Math.max(h, val ? 2 : 0).toFixed(1) + '" rx="2"/>'; });
    el.innerHTML = '<svg viewBox="0 0 ' + W + ' ' + H + '" width="' + W + '" height="' + H + '" role="img" aria-label="New ' + KIND_WORD[st.kind] + ' each day">' + g + r + '<text x="0" y="' + (H - 6) + '">' + auDate(C.days[p.from]) + '</text><text x="' + (W - R) + '" y="' + (H - 6) + '" text-anchor="end">' + auDate(C.days[C.days.length - 1]) + '</text></svg>';
    var tip = $('cday'), svg = el.firstChild, bs = svg.querySelectorAll('.b'), cur = n - 1;
    function say(k) { cur = Math.max(0, Math.min(n - 1, k)); bs.forEach(function (b, i) { b.classList.toggle('on', i === cur); }); tip.textContent = vals[cur].toLocaleString('en-AU') + ' on ' + auDate(C.days[p.from + cur], true); }
    function at(e) { var b = svg.getBoundingClientRect(); say(Math.floor((e.clientX - b.left) * W / b.width / bw)); }
    svg.addEventListener('pointermove', at); svg.addEventListener('pointerdown', at); svg.addEventListener('pointerleave', function () { say(n - 1); });
    el.tabIndex = 0; el.setAttribute('role', 'group'); el.setAttribute('aria-label', 'New incidents each day. The left and right arrow keys move day by day.');
    el.onkeydown = function (e) { var m = { ArrowLeft: cur - 1, ArrowRight: cur + 1, Home: 0, End: n - 1 }[e.key]; if (m !== undefined) { e.preventDefault(); say(m); } };
    say(n - 1);
  }

  function draw() {
    var p = pick(), where = st.state === 'ALL' ? 'Australia' : st.state;
    var lanes = C.lanes.map(function (l, i) { return { id: l.id, name: l.name, main: l.main, n: p.byLane[i] || 0 }; })
      .filter(function (l) { return l.main || l.n; }).sort(function (a, b) { return b.n - a.n; });
    var states = C.states.map(function (s, i) { return { key: s, name: s, n: p.byState[i] || 0, on: st.state === s }; }).sort(function (a, b) { return b.n - a.n; });
    var top = lanes[0], per = 'the last ' + st.days + ' days';
    $('chead').textContent = st.kind === 'rail' ? (p.total.toLocaleString('en-AU') + ' rail notices in ' + per + (st.state === 'ALL' ? '.' : ' in ' + where + '.'))
      : top && top.n ? top.name + ' had the most new ' + KIND_WORD[st.kind] + ' in ' + per + (st.state === 'ALL' ? '' : ' in ' + where) + ': ' + top.n.toLocaleString('en-AU') + '.'
        : 'No new ' + KIND_WORD[st.kind] + ' on the main lanes in ' + per + (st.state === 'ALL' ? '.' : ' in ' + where + '.');
    $('cperiod').textContent = auDate(C.days[p.from]) + ' to ' + auDate(C.days[C.days.length - 1]) + ', ' + where;
    $('ctotal').textContent = p.total.toLocaleString('en-AU');
    $('ctotalw').textContent = 'new ' + KIND_WORD[st.kind] + (st.state === 'ALL' ? '' : ' in ' + where);
    // the busiest ten: a row of zeros tells a reader nothing, and the table under the charts lists every lane
    bars($('clanes'), st.kind === 'rail' ? [] : lanes.filter(function (l) { return l.n; }).slice(0, 10), { href: function (r) { return 'corridor/' + r.id; }, title: function (r) { return r.name + ': ' + r.n + '. Open this lane.'; } });
    $('clanewrap').hidden = st.kind === 'rail';
    bars($('cstates'), states, { title: function (r) { return r.name + ': ' + r.n + '. Show only ' + r.name + '.'; } });
    $('cstates').querySelectorAll('button.bar').forEach(function (b) {
      b.addEventListener('click', function () { st.state = st.state === b.getAttribute('data-v') ? 'ALL' : b.getAttribute('data-v'); sync(); var again = document.querySelector('#cstates [data-v="' + b.getAttribute('data-v') + '"]'); if (again) again.focus(); });
    });
    days($('cdays'), p);
    var tb = lanes.map(function (l) { return '<tr><td><a href="corridor/' + l.id + '">' + esc(l.name) + '</a></td><td class="e">' + l.n.toLocaleString('en-AU') + '</td></tr>'; }).join('');
    $('ctable').innerHTML = '<table class="tbl"><thead><tr><th scope="col">Lane</th><th scope="col" class="e">New ' + esc(KIND_WORD[st.kind]) + '</th></tr></thead><tbody>' + tb + '</tbody></table>';
  }

  function sync() {
    document.querySelectorAll('[data-f]').forEach(function (b) {
      var on = String(st[b.getAttribute('data-f')]) === b.getAttribute('data-v');
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    try {
      var u = new URLSearchParams(); if (st.days !== 7) u.set('days', st.days); if (st.state !== 'ALL') u.set('state', st.state); if (st.kind !== 'all') u.set('kind', st.kind);
      history.replaceState(history.state, '', location.pathname + (u.toString() ? '?' + u : ''));
    } catch (e) {}
    draw();
  }
  document.querySelectorAll('[data-f]').forEach(function (b) {
    b.addEventListener('click', function () { var f = b.getAttribute('data-f'), v = b.getAttribute('data-v'); st[f] = f === 'days' ? +v : v; sync(); });
  });
  sync(); onWidth($('cdays'), function () { days($('cdays'), pick()); });
})();
