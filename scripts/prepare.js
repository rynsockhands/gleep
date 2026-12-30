// Copies src/index.html into app/web, swapping the online interface fonts for bundled ones so the app works offline.
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), out = path.join(root, 'app/web');
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(path.join(out, 'fonts'), { recursive: true });
let css = '';
for (const [family, slug, weights] of [['Figtree', 'figtree', [400, 500, 600, 700]], ['Fredoka', 'fredoka', [600]]]) {
  const pkg = path.join(root, 'node_modules/@fontsource', slug);
  fs.copyFileSync(path.join(pkg, 'LICENSE'), path.join(out, 'fonts', `${slug}-LICENSE.txt`));
  for (const w of weights) {
    const name = `${slug}-latin-${w}-normal.woff2`;
    fs.copyFileSync(path.join(pkg, 'files', name), path.join(out, 'fonts', name));
    css += `@font-face{font-family:'${family}';font-weight:${w};font-display:swap;src:url(fonts/${name}) format('woff2')}`;
  }
}
const csp = `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' data: https://fonts.gstatic.com; img-src 'self' data: blob:; connect-src 'self' blob: data:">`;
const page = fs.readFileSync(path.join(root, 'src/index.html'), 'utf8');
const link = /<link rel="stylesheet" href="https:\/\/fonts\.googleapis\.com\/css2\?family=Figtree[^>]*>/;
if (!link.test(page)) throw new Error('Could not find the font link in src/index.html');
if (!page.includes('<html lang="en">')) throw new Error('Could not find the html tag in src/index.html');
const { version } = require('../package.json'); // shown in the gleep menu and under About
fs.writeFileSync(path.join(out, 'index.html'), page.replace(link, () => `${csp}<style>${css}</style>`).replace('<html lang="en">', `<html lang="en" data-version="${version}">`));
