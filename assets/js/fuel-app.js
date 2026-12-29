/* FREIGHTIX fuel levy calculator: page code.
   Reads the price data the site build puts in the page (global F), keeps the
   user's answers in the address bar and on the device, and draws the result.
   All maths lives in levy-core.js (window.Levy). */
(function () {
  'use strict';
  if (typeof F === 'undefined' || !window.Levy) return;
  const L = window.Levy;
  const $ = id => document.getElementById(id);
  const $$ = sel => [...document.querySelectorAll(sel)];
  const STORE = 'fx_levy_v3';      /* v3 (29 Nov 2026): the calculator starts blank, so answers saved by the old pre-filled version are not read */
  /* pt = price type: 'tgp' (terminal gate price, the wholesale price AIP publishes daily) or 'retail' (the pump price the
     user pays; np is that price, typed in, because there is no national retail feed in the page yet). */
  /* Reader feedback, 29 Nov 2026: the calculator starts BLANK. Nothing is pre-filled or pre-selected for the five
     questions (price type, base price, fuel weighting, location, period) or the job price, so the first figure a
     person sees is worked out from their own numbers, never from ours. '' means "not answered yet". */
  const DEF = { city: '', base: '', bp: '', bpg: 'inc', w: '', freq: '', basis: 'ex', win: 'match', cd: '', rate: '', lp: '', range: 12, pt: '', np: '' };
  const W_PRESETS = [30, 25, 15];       /* FTL / linehaul, LTL / regional, local / metro */
  const BASIS = { ex: 'ex GST', net: 'after fuel tax credit', inc: 'inc GST' };
  const FREQ = { 7: 'weekly', 14: 'fortnightly', 30: 'monthly', 91: 'quarterly' };
  const PERIOD = { 7: 'week', 14: 'fortnight', 30: 'month', 91: 'quarter' };
  const CITY = c => (c === 'National' ? 'Australia-wide' : c);
  const track = (e, p) => { try { window.plausible && window.plausible(e, p ? { props: p } : undefined); } catch (_) {} };

  /* ---------- state: address bar first, then this device, then defaults ---------- */
  const S = Object.assign({}, DEF);
  const UI = { wCustom: false, baseDate: false };
  (function load() {
    let saved = {};
    try { saved = JSON.parse(localStorage.getItem(STORE) || '{}'); } catch (_) {}
    Object.assign(S, saved);
    const q = new URLSearchParams(location.search);
    Object.keys(DEF).forEach(k => { if (q.has(k)) S[k] = q.get(k); });
    S.w = S.w === '' || S.w == null || isNaN(+S.w) ? '' : +S.w;
    S.freq = FREQ[+S.freq] ? +S.freq : '';
    S.range = isNaN(+S.range) ? DEF.range : +S.range;
    if (!F.daily[S.city]) S.city = '';
    if (!BASIS[S.basis]) S.basis = DEF.basis;
    if (S.bpg !== 'ex') S.bpg = 'inc';
    if (S.pt !== 'retail' && S.pt !== 'tgp') S.pt = '';
    if (S.base && !/^(\d+m|fwc|\d{4}-\d{2}-\d{2})$/.test(S.base)) S.base = '';
    UI.wCustom = S.w !== '' && !W_PRESETS.includes(+S.w);
    UI.baseDate = /^\d{4}-/.test(S.base);
  })();
  function save() {
    const q = new URLSearchParams();
    Object.keys(DEF).forEach(k => { if (S[k] !== '' && S[k] === S[k] && String(S[k]) !== String(DEF[k])) q.set(k, S[k]); });   /* S[k] === S[k] skips NaN */
    try { history.replaceState(null, '', location.pathname + (q.toString() ? '?' + q : '') + location.hash); } catch (_) {}
    try { localStorage.setItem(STORE, JSON.stringify(S)); } catch (_) {}
  }
  const shareUrl = () => location.href.split('#')[0];

  /* ---------- data helpers ---------- */
  const series = () => F.daily[S.city || 'National'];      /* the charts show Australia-wide until a location is picked */
  const first = () => series()[0][0];
  const latest = () => series()[series().length - 1][0];
  const clampDate = d => (!d ? latest() : d < first() ? first() : d > latest() ? latest() : d);
  const calcDate = () => clampDate(S.cd);
  function baseDate() {
    const cd = calcDate();
    if (S.base === 'fwc') return L.FWC_BASE;
    const m = /^(\d+)m$/.exec(S.base);
    if (m) return clampDate(L.addMonths(cd, -m[1]));
    return /^\d{4}-\d{2}-\d{2}$/.test(S.base) ? clampDate(S.base) : clampDate(L.addMonths(cd, -12));
  }
  /* The base price people type: dollars a litre ($1.20) or cents a litre (120), with or without GST.
     Returned as cents a litre including GST, the unit the price data uses. */
  function cents(txt) {
    const v = parseFloat(String(txt).replace(/[$,\s]/g, '').replace(/c(\/?l)?$/i, ''));
    if (!(v > 0)) return null;
    const c = v < 10 ? v * 100 : v;
    return S.bpg === 'ex' ? c * (1 + L.GST) : c;
  }
  const bpCents = () => cents(S.bp);
  const npCents = () => cents(S.np);            /* the retail price paid now */
  const retail = () => S.pt === 'retail';
  const inputs = over => Object.assign({
    series: series(), calcDate: calcDate(), baseDate: baseDate(), basePrice: S.bp === '' ? '' : bpCents(), curPrice: retail() ? npCents() : '',
    days: S.freq, window: S.win, basis: S.basis, weight: S.w, rate: S.rate, lp100: S.lp
  }, over || {});

  /* ---------- formatting ---------- */
  const pct = (v, d = 2) => (v * 100).toFixed(d) + '%';
  const money = v => (v < 0 ? '-$' : '$') + Math.abs(v).toLocaleString('en-AU', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const cpl = v => v.toFixed(1) + ' c/L';
  const D = L.fmtDate;
  const monthYear = iso => D(iso).replace(/^\d+ /, '');

  /* ---------- controls: reflect state ---------- */
  function setVal(id, v) { const el = $(id); if (document.activeElement !== el) el.value = v; }
  function press(sel, fn) { $$(sel).forEach(b => b.setAttribute('aria-pressed', fn(b) ? 'true' : 'false')); }
  function syncControls() {
    $$('input[name=freq]').forEach(r => { r.checked = +r.value === +S.freq; });
    $$('input[name=bpg]').forEach(r => { r.checked = r.value === S.bpg; });
    $$('input[name=pt]').forEach(r => { r.checked = r.value === S.pt; });
    $('retailBox').hidden = !retail(); setVal('nowprice', S.np);
    $('baseOr').hidden = $('baseChips').hidden = retail();          /* the date shortcuts read the wholesale series */
    $('bpLbl').textContent = retail() ? 'Retail diesel fuel price in your rates, a litre' : 'Diesel fuel price in your rates, a litre';
    /* The weekly history needs an answer and the wholesale series. With neither, its card is put away and the price
       chart takes the full width, so a first visit never shows an empty box. */
    const noHist = retail() || !last;
    $('histBox').hidden = noHist; $('histBox').parentNode.classList.toggle('one', noHist);
    $('freqWarn').hidden = +S.freq !== 91;
    $$('input[name=basis]').forEach(r => { r.checked = r.value === S.basis; });
    $$('input[name=win]').forEach(r => { r.checked = r.value === S.win; });
    $('basedate').min = $('calcdate').min = first(); $('basedate').max = $('calcdate').max = latest();
    setVal('basedate', baseDate()); setVal('baseprice', S.bp); setVal('calcdate', calcDate());
    setVal('weight', isNaN(S.w) ? '' : S.w); setVal('rate', S.rate); setVal('lp100', S.lp);
    press('#baseChips [data-base]', b => !S.bp && (b.dataset.base === 'date' ? UI.baseDate : !UI.baseDate && b.dataset.base === S.base));
    press('#wChips [data-w]', b => (b.dataset.w === 'custom' ? UI.wCustom : !UI.wCustom && +b.dataset.w === +S.w));
    press('#cityChips [data-city]', b => b.dataset.city === S.city);
    press('#lpChips [data-lp]', b => String(b.dataset.lp) === String(S.lp));
    press('#rangeChips [data-r]', b => +b.dataset.r === +S.range);
    $('baseDateBox').hidden = retail() || !UI.baseDate || !!S.bp;
    $('wBox').hidden = !UI.wCustom;
    const adv = [BASIS[S.basis], S.win === 'day' ? 'exact day' : null, S.cd ? 'as at ' + D(calcDate()) : null].filter(Boolean);
    $('advSum').textContent = adv.join(', ');
  }

  /* ---------- the result ---------- */
  let last = null, lastShown = null;
  function render() {
    const cd = calcDate(), bd = baseDate();
    $('dataDate').textContent = D(latest());
    $('cityname').textContent = CITY(S.city || 'National');
    /* What is still to answer. Nothing is worked out until all five are in. */
    const todo = [];
    if (!S.pt) todo.push('price type');
    if (S.bp === '' && (retail() || !S.base)) todo.push('base price');
    if (S.w === '') todo.push('fuel weighting');
    if (!S.city) todo.push('location');
    if (!S.freq) todo.push('calculation period');
    const wBad = S.w !== '' && !(S.w >= 1 && S.w <= 80);
    $('wErr').textContent = wBad ? 'Enter a figure between 1% and 80%.' : '';
    const bc = bpCents(), nc = npCents();
    const bpBad = S.bp !== '' && !(bc >= 30 && bc <= 500);
    const npBad = retail() && !(nc >= 30 && nc <= 500);
    $('baseErr').textContent = bpBad ? 'Enter the price as dollars a litre ($1.20) or cents a litre (120).'
      : (!S.bp && S.base && bd >= cd ? 'That date is not before today’s prices. Pick an earlier date.' : '');
    $('npErr').textContent = npBad && S.np !== '' ? 'Enter the price as dollars a litre ($2.05) or cents a litre (205).' : '';
    const r = todo.length || wBad || bpBad || npBad ? null : L.compute(inputs());
    last = r;
    syncControls(); save();
    $$('[data-act]').forEach(b => { b.disabled = !r; });          /* nothing to send or print until there is a levy */
    $('answer').classList.toggle('empty', !r);
    if (!r) {
      const done = 5 - todo.length;
      $('levy').textContent = '%'; $('barLevy').textContent = '%';      /* blank: no figure until the five answers are in */ $('levy').classList.remove('neg'); lastShown = null;
      $('delta').textContent = todo.length === 5 ? 'Answer the five questions and your adjustment appears here.'
        : todo.length ? done + ' of 5 answered. Still to do: ' + todo.join(', ') + '.'
        : retail() && S.np === '' ? 'Enter the retail price you pay now.' : 'Check the figure marked in red.';
      $('jobOut').textContent = ''; $('kmOut').textContent = '';
      $('thenP').textContent = '\u00a0'; $('nowP').textContent = '\u00a0'; $('thenD').textContent = ''; $('nowD').textContent = '';
      $('thenLbl').textContent = 'When your rates were set';
      $('boardCap').textContent = 'Diesel, cents a litre inc GST';
      $('workings').innerHTML = ''; $('taxNote').textContent = '';
      drawPrice(null); $('hist').innerHTML = '';
      return;
    }

    const txt = pct(r.levy);
    const big = $('levy');
    if (lastShown !== null && lastShown !== txt) { big.classList.remove('flash'); void big.offsetWidth; big.classList.add('flash'); }
    lastShown = txt;
    big.textContent = txt; big.classList.toggle('neg', r.levy < 0);
    $('barLevy').textContent = txt;

    /* the same levy one review period earlier, so people can see the trend */
    const prevDate = L.addDays(cd, -S.freq);
    const prev = !retail() && prevDate >= first() ? L.compute(inputs({ calcDate: prevDate })) : null;
    if (prev) {
      const dv = (r.levy - prev.levy) * 100, up = dv > 0.005, down = dv < -0.005;
      $('delta').innerHTML = 'Last ' + PERIOD[S.freq] + ' it was ' + pct(prev.levy) +
        (up || down ? ' <b class="' + (up ? 'up' : 'down') + '">' + (up ? '▲ up ' : '▼ down ') + Math.abs(dv).toFixed(2) + '</b>' : ', no change');
    } else $('delta').textContent = '';

    /* then and now, like a fuel price board */
    $('thenP').textContent = r.baseInc.toFixed(1);
    $('nowP').textContent = r.curInc.toFixed(1);
    $('thenLbl').textContent = r.manual ? 'In your rates' : 'When your rates were set';
    $('thenD').textContent = r.manual ? (S.bpg === 'ex' ? 'your figure, plus GST' : 'your figure') : D(bd);
    $('nowD').textContent = retail() ? 'your pump price' : D(cd);
    $('boardCap').textContent = (retail() ? 'Retail diesel (the pump price), cents a litre inc GST, your own figures. '
      : 'Terminal gate price (wholesale diesel), cents a litre inc GST, ' + CITY(S.city) + (S.win === 'day' ? '' : ', ' + FREQ[S.freq] + ' average') + '. ') +
      (r.diff >= 0 ? 'Up ' : 'Down ') + Math.abs(r.curInc - r.baseInc).toFixed(1) + 'c.';

    const rate = +S.rate;
    $('jobOut').innerHTML = rate > 0
      ? (r.levy >= 0 ? 'add <b>' + money(rate * r.levy) + '</b> diesel fuel adjustment. Charge <b>' + money(rate * (1 + r.levy)) + '</b> in total, plus GST.'
        : 'take off <b>' + money(-rate * r.levy) + '</b>. Diesel is cheaper than when you set your rates.')
      : 'Type a job price to see the adjustment in dollars.';
    $('kmOut').innerHTML = r.cpk != null
      ? 'Add <b>' + r.cpk.toFixed(1) + ' cents per km</b>, or <b>' + money(r.cpk * 10) + '</b> per 1,000 km.'
      : 'Pick your truck or type its fuel use.';

    const win = S.win === 'day' ? 'price on the day' : FREQ[S.freq] + ' average';
    const rows = [
      [(retail() ? 'Retail diesel now, your figure' : 'Diesel now, terminal gate price, ' + win + ' to ' + D(cd)) + ', ' + BASIS[S.basis], cpl(r.cur)],
      ['Diesel in your rates, ' + (r.manual ? 'your figure' : win + ' to ' + D(bd)) + ', ' + BASIS[S.basis], cpl(r.base)],
      ['Change', (r.diff >= 0 ? '+' : '') + r.diff.toFixed(1) + ' c/L, which is ' + (r.pct >= 0 ? '+' : '') + (r.pct * 100).toFixed(2) + '%'],
      ['Fuel share of your costs', (r.weight * 100).toFixed(1) + '%'],
      ['Diesel fuel adjustment = ' + (r.pct * 100).toFixed(2) + '% × ' + (r.weight * 100).toFixed(1) + '%', txt]
    ];
    $('workings').innerHTML = rows.map((x, i) => '<li' + (i === rows.length - 1 ? ' class="total"' : '') + '><span>' + x[0] + '</span><b>' + x[1] + '</b></li>').join('');
    let note = retail() ? 'Prices are the retail (pump) prices you entered: the price in your rates and the price you pay now. Ex GST divides each price by 1.1.'
      : 'Prices are Australian Institute of Petroleum terminal gate prices, the wholesale price published every business day. Ex GST divides the published price by 1.1.';
    if (S.basis === 'net') {
      note += ' Fuel tax credit taken off: ' + r.ftcBase.ftc + ' c/L at the base date, ' + r.ftcCur.ftc + ' c/L now.';
      if (r.ftcBase.check || r.ftcCur.check) note += ' Rates before 3 Aug 2026 are excise less road user charge; confirm them with the ATO.';
    }
    $('taxNote').textContent = note;

    drawPrice(r); drawHist();
    if (!render.tracked) { render.tracked = true; track('Levy calculated', { city: S.city }); }
  }

  /* ---------- charts: SVG drawn at the box's real width, with a touch/mouse scrubber ---------- */
  /* The axis starts and ends on a labelled line, whatever the numbers are: the step is the first of 1, 2, 5, 10 (and 2.5
     where halves read well) times a power of ten that covers the figures in six gaps, seven once the ends are opened out. */
  function niceStep(lo, hi, steps) {
    const raw = Math.max(hi - lo, 1e-9) / 6, mag = Math.pow(10, Math.floor(Math.log10(raw)));
    return (steps || [1, 2, 2.5, 5, 10]).map(x => x * mag).find(x => x >= raw - 1e-9);
  }
  const INK = { tgp: '#C2410C', pump: '#1D4ED8' };      /* the same two colours as the price board at the top of the page */
  function plot(el, cfg) {
    const W = Math.max(el.clientWidth, 260), H = cfg.h, padL = 46, padB = 26, padT = 10, iw = W - padL - 6, ih = H - padB - padT;
    const pts = cfg.data, n = pts.length;
    const step = niceStep(cfg.min, cfg.max, cfg.steps), lo = Math.floor(cfg.min / step + 1e-9) * step, hi = Math.max(Math.ceil(cfg.max / step - 1e-9) * step, lo + step);
    const x = i => padL + (n === 1 ? iw / 2 : i / (n - 1) * iw);
    const y = v => padT + ih - (v - lo) / (hi - lo) * ih;
    let g = '<svg viewBox="0 0 ' + W + ' ' + H + '" height="' + H + '" role="img" aria-label="' + cfg.label + '">';
    for (let k = 0, t = lo; t <= hi + 1e-9; k++, t = +(lo + k * step).toFixed(6)) {
      g += '<line x1="' + padL + '" x2="' + (W - 6) + '" y1="' + y(t).toFixed(1) + '" y2="' + y(t).toFixed(1) + '" stroke="' + (t === 0 ? '#9AA9B5' : '#E4EAEE') + '"/>' +
        '<text class="yt" x="' + (padL - 7) + '" y="' + (y(t) + 5).toFixed(1) + '" font-size="14" text-anchor="end" fill="#5E7180">' + cfg.tick(t) + '</text>';
    }
    g += cfg.marks(x, y, iw / Math.max(n, 1), padL, W - 6);
    /* dates along the bottom: three on a phone, five on a wide chart, evenly spaced. The two ends carry the day; the ones
       between are a month and a year, so they never touch. */
    const m = Math.min(W < 520 ? 2 : 4, n - 1);
    for (let k = 0; k <= m && n; k++) {
      const i = m ? Math.round(k / m * (n - 1)) : 0;
      g += '<text class="xt" x="' + x(i).toFixed(1) + '" y="' + (H - 5) + '" font-size="14" fill="#5E7180" text-anchor="' + (k === 0 ? 'start' : k === m ? 'end' : 'middle') + '">' + (k === 0 || k === m ? D(pts[i][0]) : monthYear(pts[i][0])) + '</text>';
    }
    g += '<line class="g" x1="0" x2="0" y1="' + padT + '" y2="' + (padT + ih) + '" stroke="#0A1630" stroke-dasharray="3 3" opacity="0"/><circle class="d" r="5" fill="#0A1630" stroke="#fff" stroke-width="2" opacity="0"/></svg><div class="fl-tip"></div>';
    el.innerHTML = g;
    const svg = el.querySelector('svg'), gl = svg.querySelector('.g'), dot = svg.querySelector('.d'), tip = el.querySelector('.fl-tip');
    function at(clientX) {
      const r = svg.getBoundingClientRect(), px = (clientX - r.left) * (W / r.width);
      const i = Math.max(0, Math.min(n - 1, Math.round((px - padL) / iw * (n - 1))));
      const p = pts[i], cx = x(i), cy = y(p[1]);
      gl.setAttribute('x1', cx); gl.setAttribute('x2', cx); gl.setAttribute('opacity', 1);
      dot.setAttribute('cx', cx); dot.setAttribute('cy', cy); dot.setAttribute('opacity', 1);
      tip.innerHTML = (cfg.when || '') + D(p[0]) + '<br><b>' + cfg.fmt(p[1]) + '</b>';
      tip.style.left = Math.max(70, Math.min(r.width - 70, cx * r.width / W)) + 'px';
      tip.classList.add('on');
    }
    const off = () => { gl.setAttribute('opacity', 0); dot.setAttribute('opacity', 0); tip.classList.remove('on'); };
    el.onpointermove = e => at(e.clientX);
    el.onpointerdown = e => at(e.clientX);
    el.onpointerleave = off;
    el.onpointerup = e => { if (e.pointerType !== 'mouse') setTimeout(off, 2000); };
  }
  /* The pump price series for the chosen place, where the page holds one (const R, drawn by diesel-app.js too): a daily
     average where a state feed is on, otherwise AIP's weekly average. Darwin and Hobart may have none. */
  function pumpSeries() {
    if (typeof R === 'undefined' || !R || !R.cities) return null;
    const c = S.city || 'National', now = (R.now || R.latest || {})[c] || {};
    if (now.kind === 'daily' && R.daily && R.daily[c] && R.daily[c].length > 1) return { s: R.daily[c], weekly: false };
    const w = c === 'National' && now.method === 'weighted' && R.national_weekly ? R.national_weekly : R.weekly && R.weekly[c];
    return w && w.length > 1 ? { s: w, weekly: true } : null;
  }
  /* The price chart never mixes the two prices. Terminal gate answers: the terminal gate series and the base price.
     Retail answers: the pump series and the reader's retail base. Where no pump series is held for the place, the
     terminal gate series is shown for reference with no base line across it, and the caption says so. */
  function drawPrice(r) {
    const pump = retail() ? pumpSeries() : null, cityName = CITY(S.city || 'National');
    let s = pump ? pump.s : series();
    if (S.range > 0) { const from = L.addMonths(s[s.length - 1][0], -S.range); s = s.filter(p => p[0] >= from); }
    const baseOn = !!r && (!retail() || !!pump);
    const vals = s.map(p => p[1]), base = baseOn ? r.baseInc : vals[vals.length - 1];      /* no base line: the price line alone */
    const lo = Math.min(...vals, base), hi = Math.max(...vals, base);      /* plot() opens the axis out to the next labelled line */
    /* the words on the base line sit at whichever end the price line is further from it, so they are not drawn over it */
    const q = Math.max(1, Math.round(vals.length / 4)), far = a => a.reduce((t, v) => t + Math.abs(v - base), 0) / a.length, left = far(vals.slice(0, q)) >= far(vals.slice(-q));
    const what = pump ? 'Pump price' : 'Terminal gate price';
    $('chartH').textContent = what + ', ';
    $('chartHint').textContent = pump && pump.weekly ? 'Touch or hover the chart to read any week.' : 'Touch or hover the chart to read any day.';
    $('chartSrc').textContent = (pump
      ? 'Pump price (retail diesel), ' + (pump.weekly ? 'the average for the week ending on each date' : 'the average for each day') + ', cents a litre inc GST.'
      : 'Terminal gate price (wholesale diesel, AIP), cents a litre inc GST' + (retail() ? ', shown for reference: no pump price series is held for ' + cityName + '. Your retail figures are not on this chart.' : '.')) +
      (baseOn ? ' The dashed line is the price in your rates.' : '');
    plot($('chart'), {
      h: $('chart').clientWidth > 700 ? 300 : 240, data: s, min: lo, max: hi, steps: [1, 2, 5, 10], label: what + ' of diesel, ' + cityName,
      tick: t => t.toFixed(0) + 'c', fmt: v => v.toFixed(1) + 'c a litre', when: pump && pump.weekly ? 'Week ending ' : '',
      marks: (x, y, bw, x0, x1) => '<polyline fill="none" stroke="' + INK[pump ? 'pump' : 'tgp'] + '" stroke-width="2.5" stroke-linejoin="round" points="' + s.map((p, i) => x(i).toFixed(1) + ',' + y(p[1]).toFixed(1)).join(' ') + '"/>' +
        (!baseOn ? '' : '<line class="base" x1="' + x0 + '" x2="' + x1 + '" y1="' + y(base).toFixed(1) + '" y2="' + y(base).toFixed(1) + '" stroke="#5A8F00" stroke-width="2" stroke-dasharray="6 4"/>' +
        '<text x="' + (left ? x0 + 6 : x1 - 6) + '" y="' + (y(base) - 7).toFixed(1) + '" text-anchor="' + (left ? 'start' : 'end') + '" font-size="14" font-weight="700" fill="#3E6B00" stroke="#fff" stroke-width="4" paint-order="stroke">In your rates: ' + base.toFixed(1) + 'c</text>')
    });
  }
  function drawHist() {
    const h = retail() ? [] : L.history(inputs(), 52);
    if (!h.length) { $('hist').innerHTML = ''; return; }
    const vals = h.map(p => p[1]);
    const lo = Math.min(0, ...vals), hi = Math.max(1, ...vals);
    plot($('hist'), {
      h: 240, data: h, min: lo, max: hi, label: 'Your diesel fuel adjustment each week over the last year',
      tick: t => t + '%', fmt: v => 'adjustment ' + v.toFixed(2) + '%',
      marks: (x, y, bw) => h.map((p, i) => { const y0 = y(0), y1 = y(p[1]), w = Math.max(bw - 2, 1.5);
        return '<rect x="' + (x(i) - w / 2).toFixed(1) + '" y="' + Math.min(y0, y1).toFixed(1) + '" width="' + w.toFixed(1) + '" height="' + Math.max(Math.abs(y0 - y1), 0.5).toFixed(1) + '" rx="1.5" fill="' + (p[1] >= 0 ? '#0A1630' : '#6CB300') + '"/>'; }).join('')
    });
  }

  /* ---------- events ---------- */
  const on = (id, ev, fn) => $(id).addEventListener(ev, fn);
  let tmr; const soon = () => { clearTimeout(tmr); tmr = setTimeout(render, 150); };
  $$('#cityChips [data-city]').forEach(b => b.addEventListener('click', () => { S.city = b.dataset.city; render(); }));
  $$('#baseChips [data-base]').forEach(b => b.addEventListener('click', () => {
    S.bp = ''; $('baseprice').value = '';
    if (b.dataset.base === 'date') { UI.baseDate = true; S.base = /^\d{4}-/.test(S.base) ? S.base : ''; render(); $('basedate').focus(); }
    else { UI.baseDate = false; S.base = b.dataset.base; render(); }
  }));
  on('basedate', 'change', e => { if (e.target.value) { S.base = e.target.value; render(); } });
  on('baseprice', 'input', e => { S.bp = e.target.value; soon(); });
  on('nowprice', 'input', e => { S.np = e.target.value; soon(); });
  $$('input[name=pt]').forEach(r => r.addEventListener('change', e => { S.pt = e.target.value; render(); if (retail() && !S.np) $('nowprice').focus(); track('Price type', { type: S.pt }); }));
  $$('#wChips [data-w]').forEach(b => b.addEventListener('click', () => {
    if (b.dataset.w === 'custom') { UI.wCustom = true; render(); $('weight').focus(); }
    else { UI.wCustom = false; S.w = +b.dataset.w; render(); }
  }));
  on('weight', 'input', e => { S.w = e.target.value === '' ? NaN : +e.target.value; soon(); });
  on('wcalc', 'click', () => { const open = $('wbox2').hidden; $('wbox2').hidden = !open; $('wcalc').setAttribute('aria-expanded', open); if (open) $('fuelcost').focus(); });
  ['fuelcost', 'totcost'].forEach(id => on(id, 'input', () => {
    const f = +$('fuelcost').value, t = +$('totcost').value;
    if (f > 0 && t > 0 && f < t) { S.w = +(f / t * 100).toFixed(1); $('weight').value = S.w; soon(); }
  }));
  $$('input[name=freq]').forEach(r => r.addEventListener('change', e => { S.freq = +e.target.value; render(); }));
  $$('input[name=bpg]').forEach(r => r.addEventListener('change', e => { S.bpg = e.target.value; render(); }));
  $$('input[name=basis]').forEach(r => r.addEventListener('change', e => { S.basis = e.target.value; render(); }));
  $$('input[name=win]').forEach(r => r.addEventListener('change', e => { S.win = e.target.value; render(); }));
  on('calcdate', 'change', e => { S.cd = e.target.value && e.target.value !== latest() ? e.target.value : ''; render(); });
  on('rate', 'input', e => { S.rate = e.target.value; soon(); });
  on('lp100', 'input', e => { S.lp = e.target.value; soon(); });
  $$('#lpChips [data-lp]').forEach(b => b.addEventListener('click', () => { S.lp = b.dataset.lp; render(); }));
  $$('#rangeChips [data-r]').forEach(b => b.addEventListener('click', () => { S.range = +b.dataset.r; render(); }));
  on('reset', 'click', () => {
    Object.assign(S, DEF); UI.wCustom = UI.baseDate = false;
    ['baseprice', 'nowprice', 'rate', 'weight', 'lp100', 'fuelcost', 'totcost', 'basedate'].forEach(id => { $(id).value = ''; });
    render(); toast('Cleared. Fill in your numbers.');
  });
  if (S.lp) $('kmBox').open = true;

  /* ---------- send, copy, customer letter ---------- */
  function summary() {
    if (!last) return '';
    return 'Diesel fuel adjustment ' + pct(last.levy) + '. Diesel ' + last.curInc.toFixed(1) + 'c/L now vs ' + last.baseInc.toFixed(1) + 'c/L in our rates (' +
      (retail() ? 'retail price, ' + FREQ[S.freq] + ' review' : CITY(S.city) + ' terminal gate price, ' + FREQ[S.freq] + ' review to ' + D(calcDate())) + '), fuel ' + (last.weight * 100).toFixed(0) + '% of costs.';
  }
  let tt; function toast(m) { const t = $('toast'); t.textContent = m; t.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), 2400); }
  async function copy(text, msg) {
    try { await navigator.clipboard.writeText(text); toast(msg); }
    catch (_) { window.prompt('Copy this', text); }
  }
  async function share() {
    track('Levy share');
    const data = { title: 'Diesel fuel adjustment ' + (last ? pct(last.levy) : ''), text: summary() + ' Check the workings:', url: shareUrl() };
    if (navigator.share) { try { await navigator.share(data); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
    copy(summary() + ' Check the workings: ' + shareUrl(), 'Copied. Paste it into a text or email.');
  }
  function openNotice() {
    let n = {}; try { n = JSON.parse(localStorage.getItem('fx_levy_notice') || '{}'); } catch (_) {}
    $('nBiz').value = n.biz || ''; $('nCust').value = '';
    $('nFrom').value = L.addDays(new Date().toISOString().slice(0, 10), ((8 - new Date().getDay()) % 7) || 7);
    const d = $('noticeDlg');
    if (d.showModal) d.showModal(); else { buildNotice(); window.print(); }
  }
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  function buildNotice() {
    if (!last) return;
    const biz = $('nBiz').value.trim(), cust = $('nCust').value.trim(), from = $('nFrom').value;
    try { localStorage.setItem('fx_levy_notice', JSON.stringify({ biz })); } catch (_) {}
    let el = document.querySelector('.fl-notice');
    if (!el) { el = document.createElement('div'); el.className = 'fl-notice'; document.body.appendChild(el); }
    const rows = $$('#workings li').map(li => '<tr><td>' + esc(li.children[0].textContent) + '</td><td>' + esc(li.children[1].textContent) + '</td></tr>').join('');
    el.innerHTML =
      '<div class="nh"><div><h1>Diesel fuel adjustment notice</h1><div class="small">Issued ' + D(new Date().toISOString().slice(0, 10)) + '</div></div><div class="biz">' + esc(biz) + '</div></div>' +
      (cust ? '<p>To: <b>' + esc(cust) + '</b></p>' : '') +
      '<p>From <b>' + (from ? D(from) : 'the next invoice') + '</b> the diesel fuel adjustment on our base freight rates will be:</p>' +
      '<div class="lv">' + pct(last.levy) + '</div>' +
      '<p>' + (last.levy >= 0 ? 'It is added to the base rate on each invoice as a separate line. On a $1,000 job that is ' + money(1000 * last.levy) + ' plus GST.' : 'Diesel is below the price in our rates, so this is applied as a discount.') + '</p>' +
      '<p><b>Why</b><br>Wholesale diesel is ' + last.curInc.toFixed(1) + ' cents a litre now, against ' + last.baseInc.toFixed(1) + ' cents a litre when our rates were set. Fuel is ' + (last.weight * 100).toFixed(0) + '% of our running costs, so the adjustment recovers that share of the change.</p>' +
      '<table>' + rows + '</table>' +
      '<p class="small">' + esc($('taxNote').textContent) + ' Area: ' + CITY(S.city) + '.</p>' +
      '<p class="small">Worked out with the FREIGHTIX diesel fuel adjustment calculator. Check it yourself: ' + esc(shareUrl()) + '</p>';
  }
  $('doPrint').addEventListener('click', () => { buildNotice(); $('noticeDlg').close(); track('Levy notice'); setTimeout(() => window.print(), 50); });
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-act]'); if (!b) return;
    if (b.dataset.act === 'notice') openNotice();
    if (b.dataset.act === 'share') share();
    if (b.dataset.act === 'copy') { track('Levy link copied'); copy(shareUrl(), 'Link copied. It opens with your answers.'); }
  });
  window.addEventListener('beforeprint', () => { const n = document.querySelector('.fl-notice'); if (!n || !n.innerHTML) buildNotice(); });

  /* ---------- mobile bar: shows once the answer card scrolls out of view ---------- */
  const bar = $('flbar');
  new IntersectionObserver(es => es.forEach(e => {
    const show = !e.isIntersecting && e.boundingClientRect.top < 0;
    bar.classList.toggle('on', show); bar.setAttribute('aria-hidden', show ? 'false' : 'true');
    bar.querySelectorAll('button').forEach(b => { b.tabIndex = show ? 0 : -1; });
  }), { threshold: 0 }).observe($('levy'));

  /* stale data warning: AIP publishes each business day */
  const age = (Date.now() - Date.parse(latest() + 'T00:00:00Z')) / 864e5;
  if (age > 7) { $('stale').hidden = false; $('stale').textContent = 'Heads up: the latest prices are ' + Math.floor(age) + ' days old'; }

  let rw; if (window.ResizeObserver) new ResizeObserver(() => { clearTimeout(rw); rw = setTimeout(() => { drawPrice(last); if (last) drawHist(); }, 100); }).observe($('chart'));
  render();
})();
