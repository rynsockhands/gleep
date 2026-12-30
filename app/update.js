// Looks for a newer gleep on GitHub, downloads its installer, checks it, and runs it once the app has closed.
const { app, net } = require('electron');
const path = require('path'), fs = require('fs'), crypto = require('crypto'), child = require('child_process');

const REPO = 'rynsockhands/gleep', FILE = 'gleep-setup.exe', LIMIT = 400e6;
const parts = v => /^v?(\d+)\.(\d+)\.(\d+)$/.exec(v || '')?.slice(1).map(Number);
const newer = (a, b) => { const x = parts(a), y = parts(b); if (!x || !y) return false; for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i]; return false; };

let found = null, stop = null, installer = null, agreed = false;
async function check() {
  const r = await net.fetch(`https://api.github.com/repos/${REPO}/releases/latest`, { headers: { Accept: 'application/vnd.github+json' }, cache: 'no-store', signal: AbortSignal.timeout(15000) });
  if (!r.ok) throw new Error('GitHub answered ' + r.status);
  const d = await r.json(), current = app.getVersion(), a = (d.assets || []).find(q => q.name === FILE && q.state === 'uploaded');
  // a new release has no installer for its first few minutes, while GitHub builds it
  const ok = newer(d.tag_name, current) && a && a.size < LIMIT && a.browser_download_url === `https://github.com/${REPO}/releases/download/${d.tag_name}/${FILE}` && /^sha256:[0-9a-f]{64}$/.test(a.digest || '');
  found = ok ? { version: d.tag_name.replace(/^v/, ''), url: a.browser_download_url, size: a.size, hash: a.digest.slice(7) } : null;
  return { current, version: found?.version || null, mb: found ? Math.round(found.size / 1e6) : 0, notes: found ? String(d.body || '').slice(0, 4000) : '' };
}
async function download(progress) {
  if (!found || stop) return false;
  const f = found, dir = await fs.promises.mkdtemp(path.join(app.getPath('temp'), 'gleep-update-')), file = path.join(dir, FILE), hash = crypto.createHash('sha256');
  stop = new AbortController(); let out = null;
  try {
    const r = await net.fetch(f.url, { signal: stop.signal }); if (!r.ok) throw new Error('GitHub answered ' + r.status);
    out = await fs.promises.open(file, 'w'); let got = 0;
    for await (const bit of r.body) { got += bit.length; if (got > f.size) break; hash.update(bit); await out.write(bit); progress(got / f.size); }
    await out.close(); out = null;
    // only run exactly the file that GitHub lists for this release
    if (got !== f.size || hash.digest('hex') !== f.hash) throw new Error('the download was damaged');
    installer = file; return true;
  } catch (e) { const quiet = stop.signal.aborted; await out?.close().catch(() => {}); fs.promises.rm(dir, { recursive: true, force: true }).catch(() => {}); if (quiet) return false; throw e; }
  finally { stop = null; }
}
const cancel = () => stop?.abort();
// The installer replaces gleep and opens it again
app.on('quit', () => { if (installer && agreed) child.spawn(installer, ['--updated'], { detached: true, stdio: 'ignore' }).unref(); });
module.exports = { check, download, cancel, newer, install: () => agreed = !!installer };
