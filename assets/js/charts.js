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
      var w = r.n ? Math.max(r.n / max * 100, 1.2) : 0;
      var inner = '<span class="cl">' + esc(r.name) + '</span><span class="ct"><i style="width:' + w.toFixed(1) + '%"></i></span><span class="cv num">' + r.n.toLocaleString('en-AU') + '</span>';
      if (opt.href) return '<a class="crow" href="' + opt.href(r) + '" title="' + esc(opt.title(r)) + '">' + inner + '</a>';
      return '<button type="button" class="crow' + (r.on ? ' on' : '') + '" data-v="' + esc(r.key) + '" aria-pressed="' + (r.on ? 'true' : 'false') + '" title="' + esc(opt.title(r)) + '">' + inner + '</button>';
    }).join('') || '<p class="cnone">Nothing in the library for this choice.</p>';
  }

  function days(el, p) {
    var n = C.days.length - p.from, W = 1000, H = 260, L = 44, B = 30, T = 14, vals = [], max = 0, i;
    for (i = p.from; i < C.days.length; i++) { vals.push(p.byDay[i] || 0); max = Math.max(max, p.byDay[i] || 0); }
    max = max || 1;
    var step = max <= 10 ? 2 : max <= 50 ? 10 : max <= 200 ? 50 : max <= 500 ? 100 : 250, bw = (W - L - 8) / n, g = '', v;
    for (v = 0; v <= max; v += step) {
      var y = T + (1 - v / max) * (H - T - B);
      g += '<line x1="' + L + '" x2="' + (W - 8) + '" y1="' + y.toFixed(1) + '" y2="' + y.toFixed(1) + '" class="cg"/><text x="' + (L - 8) + '" y="' + (y + 5).toFixed(1) + '" text-anchor="end" class="cx">' + v + '</text>';
    }
    var every = n <= 7 ? 1 : n <= 31 ? 5 : 14, r = '';
    vals.forEach(function (val, k) {
      var h = val / max * (H - T - B), x = L + k * bw, iso = C.days[p.from + k];
      r += '<rect class="cb" tabindex="0" data-d="' + iso + '" data-n="' + val + '" x="' + (x + bw * .12).toFixed(1) + '" y="' + (H - B - h).toFixed(1) + '" width="' + (bw * .76).toFixed(1) + '" height="' + Math.max(h, val ? 2 : 0).toFixed(1) + '" rx="2"><title>' + auDate(iso, true) + ': ' + val + '</title></rect>';
      if (k % every === 0 || k === n - 1) r += '<text x="' + (x + bw / 2).toFixed(1) + '" y="' + (H - 9) + '" text-anchor="middle" class="cx">' + (+iso.slice(8)) + ' ' + MONTH[+iso.slice(5, 7) - 1] + '</text>';
    });
    el.innerHTML = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="New ' + KIND_WORD[st.kind] + ' each day">' + g + r + '</svg>';
    var tip = $('cday');
    function say(t) { tip.textContent = t.getAttribute('data-n') + ' on ' + auDate(t.getAttribute('data-d'), true); }
    el.querySelectorAll('rect.cb').forEach(function (t) {
      t.addEventListener('mouseenter', function () { say(t); }); t.addEventListener('focus', function () { say(t); }); t.addEventListener('click', function () { say(t); });
    });
    tip.textContent = 'Touch or hover a bar to read that day.';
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
    $('cperiod').textContent = auDate(C.days[p.from]) + ' to ' + auDate(C.days[C.days.length - 1]) + ' · ' + where;
    $('ctotal').textContent = p.total.toLocaleString('en-AU');
    $('ctotalw').textContent = 'new ' + KIND_WORD[st.kind] + (st.state === 'ALL' ? '' : ' in ' + where);
    // the busiest ten: a row of zeros tells a reader nothing, and the table under the charts lists every lane
    bars($('clanes'), st.kind === 'rail' ? [] : lanes.filter(function (l) { return l.n; }).slice(0, 10), { href: function (r) { return 'corridor/' + r.id; }, title: function (r) { return r.name + ': ' + r.n + '. Open this lane.'; } });
    $('clanewrap').hidden = st.kind === 'rail';
    bars($('cstates'), states, { title: function (r) { return r.name + ': ' + r.n + '. Show only ' + r.name + '.'; } });
    $('cstates').querySelectorAll('button.crow').forEach(function (b) {
      b.addEventListener('click', function () { st.state = st.state === b.getAttribute('data-v') ? 'ALL' : b.getAttribute('data-v'); sync(); });
    });
    days($('cdays'), p);
    var tb = lanes.map(function (l) { return '<tr><td><a href="corridor/' + l.id + '">' + esc(l.name) + '</a></td><td class="num">' + l.n.toLocaleString('en-AU') + '</td></tr>'; }).join('');
    $('ctable').innerHTML = '<table><thead><tr><th>Lane</th><th>New ' + esc(KIND_WORD[st.kind]) + '</th></tr></thead><tbody>' + tb + '</tbody></table>';
  }

  function sync() {
    document.querySelectorAll('[data-f]').forEach(function (b) {
      var on = String(st[b.getAttribute('data-f')]) === b.getAttribute('data-v');
      b.setAttribute('aria-pressed', on ? 'true' : 'false'); b.classList.toggle('on', on);
    });
    try {
      var u = new URLSearchParams(); if (st.days !== 7) u.set('days', st.days); if (st.state !== 'ALL') u.set('state', st.state); if (st.kind !== 'all') u.set('kind', st.kind);
      history.replaceState(null, '', location.pathname + (u.toString() ? '?' + u : ''));
    } catch (e) {}
    draw();
  }
  document.querySelectorAll('[data-f]').forEach(function (b) {
    b.addEventListener('click', function () { var f = b.getAttribute('data-f'), v = b.getAttribute('data-v'); st[f] = f === 'days' ? +v : v; sync(); });
  });
  sync();
})();
