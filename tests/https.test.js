/* Run with: node tests/https.test.js
 *
 * Guards the padlock. The site is served over HTTPS (GitHub Pages, "Enforce HTTPS" on),
 * so any image, script, stylesheet, iframe, font or form loaded over plain http:// would
 * be "mixed content" and make Chrome show "Not secure". This test fails if one slips in.
 * Plain outbound <a href="http://..."> links don't affect the padlock, but prefer https anyway.
 */
const assert = require('assert');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const SKIP = new Set(['.git', 'node_modules', 'tests']);
const EXT = /\.(html|js|css|webmanifest)$/i;

function walk(dir, out = []) {
  for (const name of fs.readdirSync(dir)) {
    if (SKIP.has(name)) continue;
    const p = path.join(dir, name);
    const st = fs.statSync(p);
    if (st.isDirectory()) walk(p, out);
    else if (EXT.test(name)) out.push(p);
  }
  return out;
}

// Attributes and CSS that make the browser load something.
const LOADERS = [
  /\b(?:src|srcset|poster|data|action|formaction)\s*=\s*["']\s*http:\/\//gi,
  /<link\b[^>]*\bhref\s*=\s*["']\s*http:\/\//gi,
  /url\(\s*["']?\s*http:\/\//gi,
  /@import\s+["']\s*http:\/\//gi,
  /\b(?:fetch|EventSource|WebSocket)\(\s*["'`]\s*http:\/\//gi,
];

const problems = [];
for (const file of walk(ROOT)) {
  const text = fs.readFileSync(file, 'utf8');
  for (const re of LOADERS) {
    re.lastIndex = 0;
    let m;
    while ((m = re.exec(text))) {
      const line = text.slice(0, m.index).split('\n').length;
      problems.push(`${path.relative(ROOT, file)}:${line}  ${m[0]}`);
    }
  }
}

const cname = fs.readFileSync(path.join(ROOT, 'CNAME'), 'utf8').trim();
assert.strictEqual(cname, 'freightix.co', 'CNAME must stay freightix.co or the HTTPS certificate breaks');
console.log('ok CNAME is freightix.co');

assert.deepStrictEqual(problems, [], 'Insecure (http://) resources found:\n' + problems.join('\n'));
console.log('ok no http:// resources loaded on any page');
