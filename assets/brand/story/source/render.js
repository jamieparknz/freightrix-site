// Draws the FREIGHTIX story illustrations: the picture a story carries when no real photo of its subject could be found.
// One line drawing per subject, in three colourways, at two sizes. Run it again only when a drawing changes:
//     node brand/web/story/source/render.js          (needs Playwright; writes the PNG files into brand/web/story/)
// The site build copies brand/web into assets/brand, so each file is served at /assets/brand/story/<name>-<a|b|c>.png
// (800 x 450: <name>-<a|b|c>-sm.png). network-watch/storyart.py decides which story gets which drawing.
const { chromium } = require('playwright');
const path = require('path');

// Each drawing sits in a 240 x 240 box, drawn with one round stroke. "S" is the main colour, "A" the accent.
const ICONS = {
  fuel: `<path d="M120 30 C120 30 60 104 60 146 a60 60 0 0 0 120 0 C180 104 120 30 120 30 Z"/><path class="a" d="M96 150 a26 26 0 0 0 26 26"/>`,
  road: `<path d="M84 20 L36 220"/><path d="M156 20 L204 220"/><path class="a" d="M120 30 V62 M120 92 V128 M120 160 V204"/>`,
  bridge: `<path d="M14 150 H226"/><path d="M34 150 C34 80 206 80 206 150"/><path d="M34 150 V200 M206 150 V200"/><path class="a" d="M76 150 V110 M120 150 V98 M164 150 V110"/>`,
  safety: `<path d="M120 22 L196 50 V112 C196 164 164 200 120 218 C76 200 44 164 44 112 V50 Z"/><path class="a" d="M88 118 L112 142 L156 96"/>`,
  rules: `<path d="M60 22 H152 L188 58 V218 H60 Z"/><path d="M152 22 V58 H188"/><path class="a" d="M84 104 H164 M84 136 H164 M84 168 H134"/>`,
  business: `<path d="M26 214 H214"/><path d="M48 214 V150 M96 214 V116 M144 214 V136 M192 214 V78"/><path class="a" d="M40 108 L96 62 L140 88 L204 30"/><path class="a" d="M170 30 H204 V64"/>`,
  truck: `<path d="M14 64 H138 V168 H14 Z"/><path d="M138 96 H190 L224 132 V168 H138"/><circle cx="56" cy="180" r="20"/><circle cx="182" cy="180" r="20"/><path class="a" d="M160 96 V130 H222"/>`,
  electric: `<path d="M14 64 H138 V168 H14 Z"/><path d="M138 96 H190 L224 132 V168 H138"/><circle cx="56" cy="180" r="20"/><circle cx="182" cy="180" r="20"/><path class="a" d="M84 78 L58 120 H88 L70 154"/>`,
  cyber: `<path d="M50 108 H190 V214 H50 Z"/><path d="M78 108 V76 a42 42 0 0 1 84 0 V108"/><circle class="a" cx="120" cy="150" r="12"/><path class="a" d="M120 162 V186"/>`,
  rail: `<path d="M70 20 L40 220"/><path d="M170 20 L200 220"/><path class="a" d="M62 60 H178 M56 104 H184 M50 148 H190 M44 192 H196"/>`,
  port: `<path d="M20 196 H220"/><path d="M52 196 V40 H196"/><path d="M52 40 L20 76 M52 84 L112 40"/><path d="M168 40 V96"/><path class="a" d="M140 96 H196 V138 H140 Z"/><path d="M96 196 V160 H220"/>`,
  weather: `<path d="M70 132 a38 38 0 0 1 6 -76 a52 52 0 0 1 100 12 a32 32 0 0 1 -4 64 Z"/><path class="a" d="M84 164 L70 196 M124 164 L110 196 M164 164 L150 196"/>`,
  workforce: `<circle cx="84" cy="74" r="30"/><path d="M26 208 C26 158 54 132 84 132 C114 132 142 158 142 208"/><circle class="a" cx="168" cy="88" r="24"/><path class="a" d="M156 136 C190 132 214 160 214 208"/>`,
  goodrun: `<path d="M120 208 C120 208 30 150 30 90 a46 46 0 0 1 90 -18 a46 46 0 0 1 90 18 C210 150 120 208 120 208 Z"/><path class="a" d="M86 112 L110 136 L154 90"/>`,
  parcel: `<path d="M120 24 L210 70 V170 L120 216 L30 170 V70 Z"/><path d="M30 70 L120 116 L210 70 M120 116 V216"/><path class="a" d="M75 47 L165 93 V128"/>`,
  funding: `<circle cx="120" cy="120" r="96"/><path class="a" d="M150 86 C150 70 136 62 120 62 C102 62 90 72 90 88 C90 124 152 108 152 148 C152 166 138 178 120 178 C102 178 88 168 88 152 M120 44 V62 M120 178 V196"/>`,
  court: `<path d="M120 26 V206 M70 206 H170"/><path d="M44 60 H196"/><path class="a" d="M44 60 L18 132 a26 20 0 0 0 52 0 Z"/><path class="a" d="M196 60 L170 132 a26 20 0 0 0 52 0 Z"/>`,
  freight: `<path d="M24 60 H216 V180 H24 Z"/><path d="M62 60 V180 M100 60 V180 M140 60 V180 M178 60 V180"/><path class="a" d="M24 100 H216"/>`,
};
// Colourways: background, main stroke, accent stroke, faint lane lines.
const WAYS = {
  a: ['#0A1630', '#FFFFFF', '#B9F23C', 'rgba(255,255,255,.06)'],
  b: ['#B9F23C', '#0A1630', '#075E69', 'rgba(10,22,48,.08)'],
  c: ['#F2EFE6', '#0A1630', '#0A7C8A', 'rgba(10,22,48,.06)'],
};

const page = (icon, [bg, s, a, faint], way) => `<!doctype html><html><body style="margin:0">
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" width="1600" height="900">
<rect width="1600" height="900" fill="${bg}"/>
<g stroke="${faint}" stroke-width="56" fill="none"><path d="M-80 980 L520 -80"/><path d="M320 980 L920 -80"/><path d="M720 980 L1320 -80"/><path d="M1120 980 L1720 -80"/></g>
<rect x="0" y="876" width="1600" height="24" fill="${way === 'b' ? s : a}"/>
<g transform="translate(455 105) scale(2.875)" fill="none" stroke="${s}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round">
<style>.a{stroke:${a}}</style>${icon}</g></svg></body></html>`;

(async () => {
  const out = path.join(__dirname, '..');
  const b = await chromium.launch();
  for (const [name, icon] of Object.entries(ICONS)) for (const [way, cols] of Object.entries(WAYS)) {
    for (const [w, suffix] of [[1600, ''], [800, '-sm']]) {
      const p = await b.newPage({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: w / 1600 });
      await p.setContent(page(icon, cols, way));
      await p.screenshot({ path: path.join(out, `${name}-${way}${suffix}.png`) });
      await p.close();
    }
  }
  await b.close();
})();
