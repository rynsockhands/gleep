// Raises the version everywhere it is written down: npm run bump minor | medium | major
//   minor   1.4.0 -> 1.4.1   fixes and small changes
//   medium  1.4.1 -> 1.5.0   new features
//   major   1.5.0 -> 2.0.0   big, stable releases
const fs = require('fs'), path = require('path'), at = ['major', 'medium', 'minor'].indexOf(process.argv[2]);
if (at < 0) { console.error('Say which kind: npm run bump minor | medium | major'); process.exit(1); }
const file = f => path.join(__dirname, '..', f), read = f => JSON.parse(fs.readFileSync(file(f), 'utf8'));
const v = read('package.json').version.split('.').map((n, i) => (i < at ? +n : i === at ? +n + 1 : 0)).join('.');
for (const f of ['package.json', 'app/package.json', 'package-lock.json']) {
  const d = read(f); d.version = v; if (d.packages) d.packages[''].version = v;
  fs.writeFileSync(file(f), JSON.stringify(d, null, 2) + '\n');
}
console.log(v);
