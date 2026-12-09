'use strict';
// Ponte mínima e fixa entre a página (isolada) e o processo principal. Nada de Node.js é exposto.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('mtDesktop', {
  info: () => ipcRenderer.invoke('mt:info'),
  saveFile: (filename, data) => ipcRenderer.invoke('mt:save', { filename: String(filename), data: String(data) }),
  getToken: (o) => ipcRenderer.invoke('mt:token', { interactive: !!(o && o.interactive), scopes: Array.isArray(o && o.scopes) ? o.scopes.map(String) : [] }),
  revoke: () => ipcRenderer.invoke('mt:revoke'),
  updateCheck: () => ipcRenderer.invoke('mt:update-check'),
  updateDownload: () => ipcRenderer.invoke('mt:update-download'),
  updateInstall: () => ipcRenderer.invoke('mt:update-install'),
  openRelease: (url) => ipcRenderer.invoke('mt:open-release', String(url || '')),
  onUpdate: (cb) => {
    const h = (_e, s) => { try { cb(s); } catch (e) { /* ignora */ } };
    ipcRenderer.on('mt:update-status', h);
    return () => ipcRenderer.removeListener('mt:update-status', h);
  }
});
