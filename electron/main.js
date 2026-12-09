'use strict';
/*
 * Minhas Tarefas — app de computador (Windows).
 * Segurança:
 *  - a página roda isolada (contextIsolation + sandbox, sem Node.js), servida por app://bundle com CSP rígida;
 *  - nenhuma navegação para fora do app; links externos só mailto: e páginas do GitHub do próprio projeto;
 *  - nenhuma permissão do navegador além de notificações;
 *  - login do Google com PKCE no navegador do sistema; o token fica criptografado pelo Windows (safeStorage);
 *  - atualizações pelo GitHub Releases com verificação de integridade (SHA-512) do electron-updater.
 */
const { app, BrowserWindow, protocol, ipcMain, dialog, shell, session, safeStorage, Menu, net } = require('electron');
const path = require('path');
const fs = require('fs');
const http = require('http');
const crypto = require('crypto');

let CFG = {};
try { CFG = require('./build-config.json'); } catch (e) { CFG = {}; }

const WWW = path.join(__dirname, '..', 'www');
const ORIGIN = 'app://bundle';
const IS_PORTABLE = !!process.env.PORTABLE_EXECUTABLE_FILE;
const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "connect-src 'self' https://www.googleapis.com https://oauth2.googleapis.com https://api.github.com",
  "object-src 'none'", "base-uri 'none'", "form-action 'none'", "frame-src 'none'", "frame-ancestors 'none'"
].join('; ');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json', '.ico': 'image/x-icon' };

protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true } }]);
app.setAppUserModelId('com.minhastarefas.app');

let win = null;

function fromApp(e) {
  try { const u = new URL(e.senderFrame.url); return u.protocol === 'app:' && u.host === 'bundle'; } catch (x) { return false; }
}
function openExternalSafe(url) {
  try {
    const u = new URL(url);
    if (u.protocol === 'mailto:') return shell.openExternal(url);
    if (u.protocol === 'https:' && u.hostname === 'github.com') return shell.openExternal(url);
  } catch (e) { /* ignora */ }
  return null;
}

/* ---------------- Atualizações ---------------- */
let autoUpdater = null;
function send(ch, payload) { if (win && !win.isDestroyed()) win.webContents.send(ch, payload); }
function setupUpdater() {
  if (!app.isPackaged || IS_PORTABLE) return;
  try { autoUpdater = require('electron-updater').autoUpdater; } catch (e) { autoUpdater = null; return; }
  autoUpdater.autoDownload = false;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.allowPrerelease = false;
  autoUpdater.allowDowngrade = false;
  autoUpdater.on('update-available', (i) => send('mt:update-status', { state: 'available', version: i.version }));
  autoUpdater.on('update-not-available', () => send('mt:update-status', { state: 'none' }));
  autoUpdater.on('download-progress', (p) => send('mt:update-status', { state: 'downloading', percent: p.percent }));
  autoUpdater.on('update-downloaded', (i) => send('mt:update-status', { state: 'ready', version: i.version }));
  autoUpdater.on('error', () => send('mt:update-status', { state: 'error' }));
}

/* ---------------- Google OAuth (app instalado + PKCE) ---------------- */
const ALLOWED_SCOPES = new Set([
  'https://www.googleapis.com/auth/drive.file',
  'https://www.googleapis.com/auth/drive.appdata',
  'https://www.googleapis.com/auth/drive'
]);
const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const authFile = () => path.join(app.getPath('userData'), 'google-auth.bin');
let tokenCache = null;
let authInFlight = null;
const b64u = (b) => b.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const err = (c) => { const e = new Error(c); e.code = c; return e; };

function loadAuth() {
  try {
    if (!safeStorage.isEncryptionAvailable()) return null;
    return JSON.parse(safeStorage.decryptString(fs.readFileSync(authFile())));
  } catch (e) { return null; }
}
function saveAuth(o) {
  if (!safeStorage.isEncryptionAvailable()) throw err('no_encryption');
  fs.writeFileSync(authFile(), safeStorage.encryptString(JSON.stringify(o)), { mode: 0o600 });
}
async function postForm(url, params) {
  const r = await net.fetch(url, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(params).toString() });
  let j = {};
  try { j = await r.json(); } catch (e) { j = {}; }
  if (!r.ok) throw err(j.error || ('http_' + r.status));
  return j;
}
function donePage(ok) {
  return '<!doctype html><meta charset="utf-8"><title>Minhas Tarefas</title><body style="font:16px system-ui;background:#0b1733;color:#e8eefc;display:grid;place-items:center;height:100vh;margin:0"><div style="text-align:center"><h2>' +
    (ok ? 'Pronto! Pode fechar esta aba e voltar ao Minhas Tarefas.' : 'O login não foi concluído. Volte ao Minhas Tarefas e tente de novo.') + '</h2></div>';
}
function interactiveAuth(scopes) {
  return new Promise((resolve, reject) => {
    const verifier = b64u(crypto.randomBytes(48));
    const challenge = b64u(crypto.createHash('sha256').update(verifier).digest());
    const state = b64u(crypto.randomBytes(24));
    let done = false, redirect = '';
    const finish = (fn, v) => { if (done) return; done = true; clearTimeout(timer); try { server.close(); } catch (e) {} fn(v); };
    const server = http.createServer(async (req, res) => {
      const u = new URL(req.url, 'http://127.0.0.1');
      if (u.pathname !== '/') { res.writeHead(404); res.end(); return; }
      const code = u.searchParams.get('code'), st = u.searchParams.get('state'), e = u.searchParams.get('error');
      const ok = !!code && st === state && !e;
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' });
      res.end(donePage(ok));
      if (win && !win.isDestroyed()) { if (win.isMinimized()) win.restore(); win.focus(); }
      if (!ok) return finish(reject, err(e === 'access_denied' ? 'declined' : 'auth_failed'));
      try {
        const j = await postForm(TOKEN_URL, { code, client_id: CFG.googleClientId, client_secret: CFG.googleClientSecret || '', redirect_uri: redirect, grant_type: 'authorization_code', code_verifier: verifier });
        finish(resolve, j);
      } catch (x) { finish(reject, x); }
    });
    server.on('error', () => finish(reject, err('auth_failed')));
    server.listen(0, '127.0.0.1', () => {
      redirect = 'http://127.0.0.1:' + server.address().port;
      const p = new URLSearchParams({
        client_id: CFG.googleClientId, redirect_uri: redirect, response_type: 'code', scope: scopes.join(' '),
        code_challenge: challenge, code_challenge_method: 'S256', state, access_type: 'offline', prompt: 'consent', include_granted_scopes: 'true'
      });
      shell.openExternal('https://accounts.google.com/o/oauth2/v2/auth?' + p.toString());
    });
    const timer = setTimeout(() => finish(reject, err('timeout')), 5 * 60 * 1000);
  });
}
async function getToken(interactive, scopes) {
  if (!CFG.googleClientId) throw err('not_configured');
  const want = scopes.filter((s) => ALLOWED_SCOPES.has(s));
  if (!want.length || want.length !== scopes.length) throw err('blocked');
  const covers = (list) => want.every((s) => list.includes(s));
  if (tokenCache && covers(tokenCache.scopes) && tokenCache.exp > Date.now() + 60000) return tokenCache.token;
  const a = loadAuth();
  if (a && a.refresh && covers(a.scopes || [])) {
    try {
      const j = await postForm(TOKEN_URL, { client_id: CFG.googleClientId, client_secret: CFG.googleClientSecret || '', refresh_token: a.refresh, grant_type: 'refresh_token' });
      tokenCache = { token: j.access_token, exp: Date.now() + (j.expires_in || 3600) * 1000, scopes: a.scopes };
      return tokenCache.token;
    } catch (e) {
      if (e.code === 'invalid_grant') { try { fs.unlinkSync(authFile()); } catch (x) {} } else throw e;
    }
  }
  if (!interactive) throw err('need_consent');
  if (!authInFlight) {
    const all = Array.from(new Set([].concat((a && a.scopes) || [], want)));
    authInFlight = interactiveAuth(all).finally(() => { authInFlight = null; });
  }
  const j = await authInFlight;
  const granted = String(j.scope || '').split(' ').filter(Boolean);
  const refresh = j.refresh_token || (a && a.refresh);
  if (refresh) saveAuth({ refresh, scopes: granted });
  tokenCache = { token: j.access_token, exp: Date.now() + (j.expires_in || 3600) * 1000, scopes: granted };
  if (!covers(granted)) throw err('declined');
  return tokenCache.token;
}
async function revoke() {
  const a = loadAuth();
  tokenCache = null;
  try { fs.unlinkSync(authFile()); } catch (e) {}
  if (a && a.refresh) { try { await postForm('https://oauth2.googleapis.com/revoke', { token: a.refresh }); } catch (e) {} }
}

/* ---------------- IPC (só aceita chamadas vindas da página do app) ---------------- */
function handle(ch, fn) {
  ipcMain.handle(ch, async (e, arg) => {
    if (!fromApp(e)) return { error: 'blocked' };
    try { return await fn(arg); } catch (x) { return { error: (x && x.code) || 'failed' }; }
  });
}
handle('mt:info', async () => ({ version: app.getVersion(), portable: IS_PORTABLE, googleConfigured: !!CFG.googleClientId }));
handle('mt:save', async (a) => {
  if (!a || typeof a.filename !== 'string' || typeof a.data !== 'string' || a.data.length > 20e6) return { error: 'invalid' };
  const name = path.basename(a.filename).replace(/[\\/:*?"<>|]/g, '_').slice(0, 120) || 'arquivo.json';
  const ext = path.extname(name).toLowerCase() === '.md' ? 'md' : 'json';
  const r = await dialog.showSaveDialog(win, {
    title: 'Salvar arquivo', defaultPath: path.join(app.getPath('documents'), name),
    filters: [{ name: ext === 'md' ? 'Markdown' : 'JSON', extensions: [ext] }]
  });
  if (r.canceled || !r.filePath) return { canceled: true };
  await fs.promises.writeFile(r.filePath, a.data, 'utf8');
  return { saved: true };
});
handle('mt:token', async (a) => {
  if (!a || !Array.isArray(a.scopes) || a.scopes.some((s) => typeof s !== 'string')) return { error: 'invalid' };
  return { accessToken: await getToken(!!a.interactive, a.scopes) };
});
handle('mt:revoke', async () => { await revoke(); return { ok: true }; });
handle('mt:update-check', async () => {
  if (!autoUpdater) return { error: app.isPackaged ? 'portable' : 'dev' };
  await autoUpdater.checkForUpdates();
  return { ok: true };
});
handle('mt:update-download', async () => {
  if (!autoUpdater) return { error: 'unavailable' };
  await autoUpdater.downloadUpdate();
  return { ok: true };
});
handle('mt:update-install', async () => {
  if (!autoUpdater) return { error: 'unavailable' };
  setImmediate(() => autoUpdater.quitAndInstall(false, true));
  return { ok: true };
});
handle('mt:open-release', async (url) => {
  const repo = String(CFG.repo || '');
  if (typeof url === 'string' && repo && url.indexOf('https://github.com/' + repo + '/') === 0) openExternalSafe(url);
  return { ok: true };
});

/* ---------------- Janela ---------------- */
function createWindow() {
  win = new BrowserWindow({
    width: 1120, height: 820, minWidth: 360, minHeight: 520,
    backgroundColor: '#0b1733', title: 'Minhas Tarefas', autoHideMenuBar: true, show: false,
    icon: path.join(__dirname, '..', 'build', 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true, sandbox: true, nodeIntegration: false, nodeIntegrationInWorker: false,
      webSecurity: true, allowRunningInsecureContent: false, webviewTag: false, spellcheck: true,
      devTools: !app.isPackaged
    }
  });
  win.once('ready-to-show', () => win.show());
  win.webContents.setWindowOpenHandler(({ url }) => { openExternalSafe(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { if (url.indexOf(ORIGIN + '/') !== 0) { e.preventDefault(); openExternalSafe(url); } });
  win.webContents.on('will-redirect', (e, url) => { if (url.indexOf(ORIGIN + '/') !== 0) e.preventDefault(); });
  win.webContents.on('will-attach-webview', (e) => e.preventDefault());
  win.loadURL(ORIGIN + '/index.html');
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
  app.on('web-contents-created', (_e, wc) => {
    wc.on('will-attach-webview', (e) => e.preventDefault());
    wc.setWindowOpenHandler(({ url }) => { openExternalSafe(url); return { action: 'deny' }; });
  });
  app.whenReady().then(() => {
    Menu.setApplicationMenu(null);
    const ses = session.defaultSession;
    ses.setPermissionRequestHandler((_wc, perm, cb) => cb(perm === 'notifications'));
    ses.setPermissionCheckHandler((_wc, perm) => perm === 'notifications');
    // A página só pode falar com o próprio app, o Google Drive e o GitHub (verificação de versão).
    // Requisições do processo principal (atualizador, login) não passam por aqui como página.
    ses.webRequest.onBeforeRequest((d, cb) => {
      if (d.webContentsId === undefined || d.webContentsId === null) return cb({});
      const u = d.url;
      const ok = u.startsWith(ORIGIN + '/') || u.startsWith('https://www.googleapis.com/') || u.startsWith('https://oauth2.googleapis.com/') ||
        u.startsWith('https://api.github.com/') || u.startsWith('devtools:') || u.startsWith('data:') || u.startsWith('blob:');
      cb({ cancel: !ok });
    });
    protocol.handle('app', async (req) => {
      const u = new URL(req.url);
      if (u.host !== 'bundle') return new Response('Not found', { status: 404 });
      let p = decodeURIComponent(u.pathname);
      if (p === '/' || p === '') p = '/index.html';
      const full = path.normalize(path.join(WWW, p));
      if (!full.startsWith(WWW + path.sep)) return new Response('Forbidden', { status: 403 });
      try {
        const data = await fs.promises.readFile(full);
        return new Response(data, { headers: { 'content-type': MIME[path.extname(full).toLowerCase()] || 'application/octet-stream', 'content-security-policy': CSP, 'x-content-type-options': 'nosniff', 'cache-control': 'no-store' } });
      } catch (e) { return new Response('Not found', { status: 404 }); }
    });
    setupUpdater();
    createWindow();
  });
  app.on('window-all-closed', () => app.quit());
}
