/* FREIGHTIX trip fuel check.
   Pick a lane and a truck, see the fuel bill for the run at today's diesel fuel price and at last year's.
   Uses the same price data as the levy calculator (global F, wholesale terminal gate prices, cents a litre inc GST). */
(function () {
  if (typeof F === 'undefined' || !F.daily) return;
  var $ = function (id) { return document.getElementById(id); };
  if (!$('trip')) return;

  var km = $('tr-km'), slider = $('tr-r'), lp = $('tr-lp'), city = $('tr-city'), back = $('tr-back');

  function num(v) { var n = parseFloat(String(v).replace(/[^0-9.]/g, '')); return isFinite(n) ? n : 0; }
  function fmt(n, dp) { return n.toLocaleString('en-AU', { minimumFractionDigits: dp, maximumFractionDigits: dp }); }
  function money(n) { return '$' + fmt(n, n < 100 ? 2 : 0); }

  // Price on or before a date.
  function priceAt(series, date) {
    var p = series[0];
    for (var i = 0; i < series.length; i++) { if (series[i][0] <= date) p = series[i]; else break; }
    return p;
  }

  F.cities.forEach(function (c) {
    var o = document.createElement('option');
    o.value = c; o.textContent = c === 'National' ? 'Australia-wide average' : c;
    if (c === 'National') o.selected = true;
    city.appendChild(o);
  });
  try { // follow the city already chosen in the levy calculator (fuel-app.js keeps its answers under this name)
    var saved = JSON.parse(localStorage.getItem('fx_levy_v3') || '{}');
    if (saved.city && F.daily[saved.city]) city.value = saved.city;
  } catch (e) {}

  function calc() {
    var series = F.daily[city.value] || F.daily.National;
    var now = series[series.length - 1];
    var d = new Date(now[0] + 'T00:00:00Z');
    d.setUTCFullYear(d.getUTCFullYear() - 1);
    var then = priceAt(series, d.toISOString().slice(0, 10));

    var dist = num(km.value) * (back.checked ? 2 : 1);
    var litres = dist * num(lp.value) / 100;
    var costNow = litres * now[1] / 100;
    var costThen = litres * then[1] / 100;
    var diff = costNow - costThen;

    $('tr-cost').textContent = money(costNow);
    $('tr-sub').textContent = fmt(dist, 0) + ' km' + (back.checked ? ' there and back' : ' one way') + ' at ' + fmt(now[1], 1) + ' cents a litre.';
    $('tr-l').textContent = fmt(litres, 0) + ' L';
    $('tr-km-cost').textContent = (dist ? fmt(costNow / dist * 100, 1) : '0') + 'c';
    $('tr-then').textContent = money(costThen);
    $('tr-then-l').textContent = 'Same run a year ago, at ' + fmt(then[1], 1) + 'c';
    $('tr-diff').textContent = (diff >= 0 ? '▲ ' : '▼ ') + money(Math.abs(diff)); $('tr-diff').className = 'num ' + (diff >= 0 ? 'up' : 'dn');
    $('tr-diff-l').textContent = diff >= 0 ? 'More than a year ago' : 'Less than a year ago';
    $('tr-date').textContent = window.Levy ? window.Levy.fmtDate(now[0]) : now[0].split('-').reverse().join('/');      // 25 Dec 2026, like the rest of the page
  }

  var lane = $('tr-lane'), trucks = $('tr-trucks');
  function truck() { trucks.querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed', +b.dataset.lp === num(lp.value) ? 'true' : 'false'); }); }
  function go() { truck(); calc(); keep('trip', [lane.selectedIndex, km.value, back.checked, lp.value, city.value]); }      /* Back brings the same trip up again */
  var was = kept('trip');
  if (was) { lane.selectedIndex = was[0]; km.value = was[1]; slider.value = num(was[1]); back.checked = was[2]; lp.value = was[3]; city.value = was[4]; }
  lane.addEventListener('change', function () { if (!lane.value) { km.focus(); km.select(); return; } km.value = fmt(+lane.value, 0); slider.value = lane.value; go(); });
  trucks.addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) { lp.value = b.dataset.lp; go(); } });
  km.addEventListener('input', function () { lane.value = ''; var n = num(km.value); if (n >= +slider.min && n <= +slider.max) slider.value = n; go(); });
  slider.addEventListener('input', function () { lane.value = ''; km.value = fmt(+slider.value, 0); go(); });
  lp.addEventListener('input', go); back.addEventListener('change', go); city.addEventListener('change', go);
  truck(); calc();
})();
