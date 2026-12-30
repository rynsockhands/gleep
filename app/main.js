// gleep desktop: a small window around the editor, plus opening and saving files on this computer
const { app, BrowserWindow, dialog, ipcMain, Menu, protocol, session, net, shell } = require('electron');
const path = require('path'), fs = require('fs'), { pathToFileURL } = require('url'), update = require('./update');

const TYPES = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.bmp': 'image/bmp', '.gleep': 'application/json' };
const FILTER = { png: 'PNG picture', jpg: 'JPEG picture', webp: 'WebP picture', gleep: 'gleep project', pdf: 'PDF document', tif: 'TIFF picture', gif: 'GIF picture', bmp: 'BMP picture' };
const HEX = /^#[0-9a-f]{6}$/i, BAR = 48; // height of the window buttons, to match the top line of the page
let look = ['#ece6e4', '#211c28', '#ece6e4']; // behind the window buttons, their symbols, the page itself
let win = null, ready = false, closing = false, waiting = [];
const agreed = new Set(); // files the person has said may be replaced, this session

protocol.registerSchemesAsPrivileged([{ scheme: 'gleep', privileges: { standard: true, secure: true, supportFetchAPI: true } }]);
app.setAppUserModelId('app.gleep.desktop');
if (!app.requestSingleInstanceLock()) app.quit();

const filesIn = (argv, cwd) => argv.slice(1).filter(a => !a.startsWith('-')).map(a => path.resolve(cwd || process.cwd(), a)).filter(f => TYPES[path.extname(f).toLowerCase()] && fs.existsSync(f));
async function openFiles(list) {
  if (!ready) { waiting.push(...list); return; }
  const out = [];
  for (const f of list) try { out.push({ path: f, name: path.basename(f), type: TYPES[path.extname(f).toLowerCase()], data: await fs.promises.readFile(f) }); }
    catch { dialog.showMessageBox(win, { type: 'warning', message: 'gleep could not open ' + path.basename(f), detail: f }); }
  if (out.length) win.webContents.send('open', out);
}
app.on('second-instance', (_e, argv, cwd) => { if (!win) return; if (win.isMinimized()) win.restore(); win.focus(); openFiles(filesIn(argv, cwd)); });

// Windows draws the taskbar button with the icon of gleep's shortcut, which normally points into gleep.exe. An update removes that
// file for a moment, and Windows can remember a blank icon from then. So the shortcuts point to an icon file of their own instead,
// kept outside the program folder. A new design gets a new file name, so the old picture is never reused either.
async function ownIcon() {
  if (process.platform !== 'win32' || !app.isPackaged) return;
  try {
    const data = await fs.promises.readFile(path.join(__dirname, 'icon.ico')), file = path.join(app.getPath('userData'), 'gleep-' + require('crypto').createHash('sha256').update(data).digest('hex').slice(0, 8) + '.ico');
    if (!fs.existsSync(file)) await write(file, data);
    const roaming = path.join(app.getPath('appData'), 'Microsoft'), pins = path.join(roaming, 'Internet Explorer/Quick Launch/User Pinned/TaskBar');
    const links = [path.join(roaming, 'Windows/Start Menu/Programs/gleep.lnk'), path.join(app.getPath('desktop'), 'gleep.lnk'), ...(await fs.promises.readdir(pins).catch(() => [])).filter(f => /^gleep.*\.lnk$/i.test(f)).map(f => path.join(pins, f))];
    for (const f of links) try {
      if (!fs.existsSync(f)) continue; const l = shell.readShortcutLink(f);
      if (l.target.toLowerCase() === process.execPath.toLowerCase() && l.icon !== file) shell.writeShortcutLink(f, 'update', { target: l.target, icon: file, iconIndex: 0 });
    } catch {}
  } catch {}
}
const stateFile = () => path.join(app.getPath('userData'), 'window.json');
function create() {
  let st = {}; try { st = JSON.parse(fs.readFileSync(stateFile(), 'utf8')); } catch {}
  if (Array.isArray(st.look) && st.look.length === 3 && st.look.every(c => HEX.test(c))) look = st.look;
  win = new BrowserWindow({ width: st.width || 1500, height: st.height || 940, minWidth: 700, minHeight: 500, show: false, backgroundColor: look[2], titleBarStyle: 'hidden', titleBarOverlay: { color: look[2], symbolColor: look[1], height: BAR }, title: 'gleep', icon: path.join(__dirname, 'icon.png'),
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true, nodeIntegration: false } });
  if (st.max !== false) win.maximize();
  const icon = ownIcon(); // before the window shows, so the button never starts out wrong
  win.once('ready-to-show', () => icon.then(() => win?.show()));
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', e => e.preventDefault());
  win.on('close', e => {
    const b = win.getNormalBounds(); try { fs.writeFileSync(stateFile(), JSON.stringify({ width: b.width, height: b.height, max: win.isMaximized(), look })); } catch {}
    if (closing || !ready) return; e.preventDefault(); closing = true; win.webContents.send('flush'); setTimeout(() => win?.destroy(), 6000);
  });
  win.on('closed', () => { win = null; });
  win.loadURL('gleep://app/index.html');
}

const mine = e => win && e.sender === win.webContents;
ipcMain.on('ready', e => { if (!mine(e)) return; ready = true; const w = waiting; waiting = []; openFiles(w); });
ipcMain.on('titlebar', (e, color, symbols, page) => { if (!mine(e) || ![color, symbols, page].every(c => typeof c === 'string' && HEX.test(c))) return; if (!win.isDestroyed()) { win.setTitleBarOverlay({ color, symbolColor: symbols, height: BAR }); win.setBackgroundColor(page); } if (color === page) look = [color, symbols, page]; });
ipcMain.on('flushed', e => { if (mine(e) && closing) win.destroy(); });
// Updates are for the installed Windows app
const canUpdate = () => process.platform === 'win32';
ipcMain.handle('updateCheck', async e => { if (!mine(e) || !canUpdate()) return null; try { return await update.check(); } catch (x) { return { error: x.message }; } });
ipcMain.handle('updateGet', async e => { if (!mine(e) || !canUpdate()) return null; let at = 0; try { return { ok: await update.download(p => { if (p - at > .005 || p >= 1) { at = p; win?.webContents.send('updateProgress', p); } }) }; } catch (x) { return { error: x.message }; } });
ipcMain.on('updateCancel', e => { if (mine(e)) update.cancel(); });
ipcMain.on('updateInstall', e => { if (mine(e) && update.install()) win.close(); }); // closing saves the open pictures first
async function write(file, data) { const tmp = file + '.gleep-tmp'; await fs.promises.writeFile(tmp, data); try { await fs.promises.rename(tmp, file); } catch (x) { await fs.promises.rm(tmp, { force: true }); throw x; } }
ipcMain.handle('saveAs', async (e, name, data) => {
  if (!mine(e)) return null;
  const ext = path.extname(String(name)).slice(1).toLowerCase(); if (!FILTER[ext]) throw new Error('type');
  const r = await dialog.showSaveDialog(win, { defaultPath: path.join(app.getPath('pictures'), path.basename(String(name))), filters: [{ name: FILTER[ext], extensions: ext === 'jpg' ? ['jpg', 'jpeg'] : [ext] }] });
  if (r.canceled || !r.filePath) return null;
  let f = r.filePath; const got = path.extname(f).slice(1).toLowerCase();
  if (got !== ext && !(ext === 'jpg' && got === 'jpeg')) { f += '.' + ext; if (fs.existsSync(f) && (await ask(f)) !== 0) return null; }
  await write(f, data); agreed.add(f); return f;
});
// Prints one ready-made page through the Windows print dialog. Sizes are in inches.
ipcMain.handle('print', async (e, jpeg, w, h) => {
  if (!mine(e) || !(w > 0 && w < 100 && h > 0 && h < 100)) return 'bad request';
  const dir = await fs.promises.mkdtemp(path.join(app.getPath('temp'), 'gleep-')), land = w > h;
  await fs.promises.writeFile(path.join(dir, 'page.jpg'), jpeg);
  await fs.promises.writeFile(path.join(dir, 'page.html'), `<!doctype html><title>gleep</title><style>@page{size:${w}in ${h}in;margin:0}body{margin:0}img{display:block;width:${w}in;height:${h - .02}in}</style><img src="page.jpg">`);
  const p = new BrowserWindow({ show: false, parent: win, webPreferences: { sandbox: true, javascript: false } });
  try {
    await p.loadFile(path.join(dir, 'page.html'));
    return await new Promise(done => p.webContents.print({ silent: false, printBackground: true, landscape: land, margins: { marginType: 'none' }, pageSize: { width: Math.round(Math.min(w, h) * 25400), height: Math.round(Math.max(w, h) * 25400) } }, (ok, why) => done(ok ? 'ok' : /cancel/i.test(why || '') ? 'cancelled' : why || 'unknown problem')));
  } finally { p.destroy(); fs.promises.rm(dir, { recursive: true, force: true }).catch(() => {}); }
});
const ask = f => dialog.showMessageBox(win, { type: 'question', buttons: ['Replace', 'Cancel'], defaultId: 0, cancelId: 1, noLink: true, message: 'Replace ' + path.basename(f) + '?', detail: /\.gleep$/i.test(f) ? 'The project file will be updated.' : 'The original picture will be replaced. In the saved picture, text and layers become part of the image.' }).then(r => r.response);
ipcMain.handle('saveOver', async (e, file, data) => {
  if (!mine(e) || typeof file !== 'string' || !path.isAbsolute(file) || !(TYPES[path.extname(file).toLowerCase()] || /\.json$/i.test(file))) return null;
  if (!agreed.has(file)) { if ((await ask(file)) !== 0) return null; agreed.add(file); }
  await write(file, data); return file;
});

app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  const root = path.join(__dirname, 'web');
  protocol.handle('gleep', q => { const f = path.normalize(path.join(root, decodeURIComponent(new URL(q.url).pathname))); return f.startsWith(root + path.sep) ? net.fetch(pathToFileURL(f).toString()) : new Response('', { status: 404 }); });
  const ok = p => p === 'clipboard-sanitized-write' || p === 'fullscreen';
  session.defaultSession.setPermissionRequestHandler((_w, p, cb) => cb(ok(p)));
  session.defaultSession.setPermissionCheckHandler((_w, p) => ok(p));
  waiting = filesIn(process.argv.slice(app.isPackaged ? 0 : 1)); create();
});
app.on('window-all-closed', () => app.quit());
