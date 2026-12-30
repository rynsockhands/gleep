const { contextBridge, ipcRenderer, webUtils } = require('electron');
contextBridge.exposeInMainWorld('gleepDesktop', {
  pathOf: f => { try { return webUtils.getPathForFile(f) || ''; } catch { return ''; } },
  saveAs: (name, data) => ipcRenderer.invoke('saveAs', name, data),
  saveOver: (file, data) => ipcRenderer.invoke('saveOver', file, data),
  print: (jpeg, w, h) => ipcRenderer.invoke('print', jpeg, w, h),
  onOpen: fn => ipcRenderer.on('open', (_e, list) => fn(list)),
  onFlush: fn => ipcRenderer.on('flush', () => fn()),
  titlebar: (color, symbols, page) => ipcRenderer.send('titlebar', color, symbols, page),
  updates: process.platform !== 'win32' ? null : { check: () => ipcRenderer.invoke('updateCheck'), get: () => ipcRenderer.invoke('updateGet'), cancel: () => ipcRenderer.send('updateCancel'), install: () => ipcRenderer.send('updateInstall'), onProgress: fn => ipcRenderer.on('updateProgress', (_e, p) => fn(p)) },
  ready: () => ipcRenderer.send('ready'), flushed: () => ipcRenderer.send('flushed'),
});
