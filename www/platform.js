/*
 * Camada de plataforma do Minhas Tarefas.
 * Substitui os serviços que o app usava dentro do Claude por serviços próprios:
 *  - 'downloads' -> salvar arquivo pelo sistema (Windows: janela "Salvar"; Android: seletor de arquivos)
 *  - 'mcp'       -> Google Drive direto pela API oficial (só pastas/arquivos criados pelo app)
 *  - 'db'        -> sincronização entre aparelhos e listas compartilhadas, guardadas no Google Drive
 *  - 'user'      -> identificador local (os dados ficam na pasta privada do app no seu Drive)
 * Também desenha o cartão "⚙ Aplicativo" (atualizações + conexão com o Drive).
 */
(function () {
  'use strict';
  var CFG = window.MT_CONFIG || {};
  var D = window.mtDesktop || null;
  var CAP = (window.Capacitor && typeof window.Capacitor.nativePromise === 'function') ? window.Capacitor : null;
  var PLATFORM = D ? 'desktop' : CAP ? 'android' : 'web';
  function nat(plugin, method, opts) { return CAP.nativePromise(plugin, method, opts || {}); }
  function codeErr(c, m) { var e = new Error(m || c); e.code = c; return e; }
  var LS = {
    get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} },
    del: function (k) { try { localStorage.removeItem(k); } catch (e) {} }
  };
  function jget(k, d) { try { var v = JSON.parse(LS.get(k) || 'null'); return v == null ? d : v; } catch (e) { return d; } }

  /* ---------- Notificações no Android (o WebView não tem a API de notificações) ---------- */
  if (CAP) {
    var nperm = 'default';
    var mapP = function (r) { var d = r && r.display; return d === 'granted' ? 'granted' : d === 'denied' ? 'denied' : 'default'; };
    nat('LocalNotifications', 'checkPermissions').then(function (r) { nperm = mapP(r); }).catch(function () {});
    var N = function (title, opts) {
      nat('LocalNotifications', 'schedule', { notifications: [{ id: (Date.now() % 2147480000) | 0, title: String(title).slice(0, 200), body: String(opts && opts.body || '').slice(0, 500) }] }).catch(function () {});
    };
    Object.defineProperty(N, 'permission', { get: function () { return nperm; } });
    N.requestPermission = function () {
      return nat('LocalNotifications', 'requestPermissions').then(function (r) { nperm = mapP(r); return nperm; }).catch(function () { return nperm; });
    };
    window.Notification = N;
  }

  /* ---------- Google: token de acesso ---------- */
  var SC = {
    file: 'https://www.googleapis.com/auth/drive.file',
    appdata: 'https://www.googleapis.com/auth/drive.appdata',
    full: 'https://www.googleapis.com/auth/drive'
  };
  var BASE = [SC.file, SC.appdata];
  var tok = null;
  function isConn() { return LS.get('mt-gd-on') === '1'; }
  function hasFull() { return LS.get('mt-gd-full') === '1'; }
  async function getToken(interactive, full) {
    var wantFull = !!full || hasFull();
    if (tok && tok.exp > Date.now() + 60000 && (!wantFull || tok.full)) return tok.t;
    var scopes = BASE.concat(wantFull ? [SC.full] : []);
    var r;
    if (D) {
      r = await D.getToken({ interactive: !!interactive, scopes: scopes });
      if (r && r.error) throw codeErr(r.error);
    } else if (CAP) {
      try { r = await nat('MtNative', 'googleAuthorize', { scopes: scopes, interactive: !!interactive }); }
      catch (e) { throw codeErr((e && e.code) || 'auth_failed'); }
    } else throw codeErr('not_supported');
    if (!r || !r.accessToken) throw codeErr('auth_failed');
    tok = { t: r.accessToken, exp: Date.now() + 50 * 60000, full: wantFull };
    LS.set('mt-gd-on', '1');
    if (wantFull) LS.set('mt-gd-full', '1');
    return tok.t;
  }

  var API = 'https://www.googleapis.com/drive/v3', UP = 'https://www.googleapis.com/upload/drive/v3';
  async function g(method, url, opt) {
    opt = opt || {};
    for (var i = 0; i < 2; i++) {
      var t = await getToken(!!opt.interactive, !!opt.full);
      var h = Object.assign({ Authorization: 'Bearer ' + t }, opt.headers || {});
      var r = await fetch(url, { method: method, headers: h, body: opt.body, cache: 'no-store', referrerPolicy: 'no-referrer' });
      if (r.status === 401 && i === 0) { tok = null; continue; }
      if (r.status === 404 && opt.allow404) return null;
      if (!r.ok) {
        var m = ''; try { m = (await r.json()).error.message; } catch (e) {}
        var er = codeErr(r.status === 403 ? 'forbidden' : 'http_' + r.status, m); throw er;
      }
      if (r.status === 204) return {};
      var ct = r.headers.get('content-type') || '';
      return ct.indexOf('json') >= 0 ? r.json() : r.text();
    }
    throw codeErr('auth_failed');
  }
  function asObj(d) { return typeof d === 'string' ? JSON.parse(d) : d; }
  async function upload(meta, content, mime, fileId, opt) {
    var b = 'mtb' + Math.random().toString(36).slice(2);
    var body = '--' + b + '\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n' + JSON.stringify(meta) +
      '\r\n--' + b + '\r\nContent-Type: ' + mime + '; charset=UTF-8\r\n\r\n' + content + '\r\n--' + b + '--';
    var url = fileId ? UP + '/files/' + encodeURIComponent(fileId) + '?uploadType=multipart&fields=id,name,modifiedTime,version'
                     : UP + '/files?uploadType=multipart&fields=id,name,modifiedTime,version';
    return g(fileId ? 'PATCH' : 'POST', url, Object.assign({ headers: { 'Content-Type': 'multipart/related; boundary=' + b }, body: body }, opt || {}));
  }

  /* ---------- 'mcp': adaptador do Google Drive para as telas de backup ----------
     As consultas continuam passando pela trava gdGuard do app (só pastas e arquivos tarefas-backup-*). */
  function tq(q) {
    return String(q).replace(/\btitle contains\b/g, 'name contains')
      .replace(/parentId = '((?:[^'\\]|\\.)*)'/g, "'$1' in parents");
  }
  var mcp = {
    callTool: async function (server, tool, i) {
      i = i || {};
      if (tool === 'search_files') {
        var p = new URLSearchParams({ q: tq(i.query), orderBy: i.orderBy || 'modifiedTime desc', pageSize: String(Math.min(+i.pageSize || 10, 50)), fields: 'files(id,name,modifiedTime)', spaces: 'drive' });
        var r = await g('GET', API + '/files?' + p.toString(), { interactive: true });
        return { files: (r.files || []).map(function (f) { return { id: f.id, title: f.name, modifiedTime: f.modifiedTime }; }) };
      }
      if (tool === 'create_file') {
        if (i.mimeType === 'application/vnd.google-apps.folder') {
          var rf = await g('POST', API + '/files?fields=id,name', { interactive: true, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: String(i.title).slice(0, 200), mimeType: i.mimeType }) });
          return { id: rf.id };
        }
        var meta = { name: String(i.title).slice(0, 200) };
        if (i.parentId) meta.parents = [i.parentId];
        var ru = await upload(meta, i.textContent || '', i.contentMimeType === 'text/markdown' ? 'text/markdown' : 'text/plain', null, { interactive: true });
        return { id: ru.id };
      }
      if (tool === 'download_file_content') {
        var t = await g('GET', API + '/files/' + encodeURIComponent(i.fileId) + '?alt=media', { interactive: true });
        return { text: typeof t === 'string' ? t : JSON.stringify(t) };
      }
      throw codeErr('blocked');
    }
  };

  /* ---------- 'db': documentos guardados no Google Drive ----------
     data/users/<id>/<k>  -> pasta privada e oculta do app no seu Drive (appDataFolder)
     shared/<id>, groups/<id> -> arquivo JSON numa pasta "Minhas Tarefas - Compartilhadas";
                                o código de compartilhamento é o ID do arquivo no Drive. */
  var DMAP = jget('mt-dmap', {}), OWN = jget('mt-gd-own', {});
  function dmSave() { LS.set('mt-dmap', JSON.stringify(DMAP)); }
  function ownSave() { LS.set('mt-gd-own', JSON.stringify(OWN)); }
  function idLike(s) { return /^[A-Za-z0-9_-]{25,}$/.test(s); }
  function kindOf(path) {
    var a = String(path).split('/');
    if (a[0] === 'data' && a[1] === 'users' && a.length >= 4) return { k: 'u', name: 'u.' + a.slice(3).join('.').replace(/[^\w.-]/g, '_') + '.json' };
    if ((a[0] === 'shared' || a[0] === 'groups') && a.length === 2 && a[1]) return { k: a[0], seg: a[1] };
    throw codeErr('blocked');
  }
  function fid(path) {
    if (DMAP[path]) return DMAP[path];
    var o; try { o = kindOf(path); } catch (e) { return null; }
    if (o.k === 'u') return null;
    if (o.k === 'groups' && o.seg[0] === 'g' && idLike(o.seg.slice(1))) return o.seg.slice(1);
    if (o.k === 'shared' && idLike(o.seg)) return o.seg;
    return null;
  }
  function code(path) {
    var f = fid(path);
    if (!f) return 'gerando código…';
    return String(path).indexOf('groups/') === 0 ? 'g' + f : f;
  }
  function snap(d) { return { exists: d != null, data: function () { return d; } }; }
  var ul = null, ulAt = 0;
  async function ulist(force) {
    if (!force && ul && Date.now() - ulAt < 4000) return ul;
    var r = await g('GET', API + '/files?spaces=appDataFolder&pageSize=1000&fields=files(id,name,modifiedTime,version)');
    var m = {};
    (r.files || []).forEach(function (f) { if (!m[f.name] || m[f.name].modifiedTime < f.modifiedTime) m[f.name] = f; });
    ul = m; ulAt = Date.now(); return ul;
  }
  async function shareFolder() {
    var id = LS.get('mt-gd-shf');
    if (id) return id;
    var r = await g('POST', API + '/files?fields=id', { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: 'Minhas Tarefas - Compartilhadas', mimeType: 'application/vnd.google-apps.folder' }) });
    LS.set('mt-gd-shf', r.id); return r.id;
  }
  function remember(o, id, obj) {
    var ch = false;
    if (obj && obj.id) { var p = o.k + '/' + obj.id; if (DMAP[p] !== id) { DMAP[p] = id; ch = true; } }
    if (ch) dmSave();
  }
  async function dbGet(path) {
    var o = kindOf(path);
    if (o.k === 'u') {
      var L = await ulist(); var f = L[o.name];
      if (!f) return snap(null);
      return snap(asObj(await g('GET', API + '/files/' + encodeURIComponent(f.id) + '?alt=media')));
    }
    var id = fid(path);
    if (!id) return snap(null);
    var mine = !!OWN[id];
    var d = await g('GET', API + '/files/' + encodeURIComponent(id) + '?alt=media', { allow404: true, full: !mine, interactive: !mine });
    if (d == null) return snap(null);
    var obj = asObj(d);
    if (!obj || typeof obj !== 'object') return snap(null);
    if (!DMAP[path]) { DMAP[path] = id; dmSave(); }
    remember(o, id, obj);
    return snap(obj);
  }
  async function dbSet(path, obj) {
    var o = kindOf(path), body = JSON.stringify(obj);
    if (body.length > 5000000) throw codeErr('too_big');
    if (o.k === 'u') {
      var L = await ulist(); var f = L[o.name];
      var r = f ? await upload({}, body, 'application/json', f.id) : await upload({ name: o.name, parents: ['appDataFolder'] }, body, 'application/json');
      if (ul) ul[o.name] = { id: r.id, name: o.name, modifiedTime: r.modifiedTime, version: r.version };
      return;
    }
    var id = fid(path);
    if (!id) {
      var parent = await shareFolder();
      var nm = 'mt-' + (o.k === 'shared' ? 'lista' : 'grupo') + '-' + o.seg.replace(/[^\w-]/g, '_') + '.json';
      var rc = await upload({ name: nm, parents: [parent], description: 'Minhas Tarefas: ' + (o.k === 'shared' ? 'lista' : 'grupo') + ' compartilhada. Não edite à mão.' }, body, 'application/json');
      id = rc.id; DMAP[path] = id; dmSave(); OWN[id] = 1; ownSave();
      await g('POST', API + '/files/' + encodeURIComponent(id) + '/permissions', { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ type: 'anyone', role: 'writer', allowFileDiscovery: false }) });
      return;
    }
    await upload({}, body, 'application/json', id, { full: !OWN[id] });
  }
  async function dbDel(path) {
    var o = kindOf(path);
    if (o.k !== 'u') throw codeErr('blocked');
    var L = await ulist(true); var f = L[o.name];
    if (f) { await g('DELETE', API + '/files/' + encodeURIComponent(f.id)); delete ul[o.name]; }
  }
  var W = new Map(), wt = null;
  async function pollOne(w) {
    if (w.busy) return; w.busy = true;
    try {
      var o = kindOf(w.path), ver, d;
      if (o.k === 'u') {
        var L = await ulist(); var f = L[o.name];
        if (!f) { if (w.ver !== 'none') { w.ver = 'none'; w.cb(snap(null)); } return; }
        ver = f.version || f.modifiedTime; if (ver === w.ver) return;
        d = asObj(await g('GET', API + '/files/' + encodeURIComponent(f.id) + '?alt=media'));
        w.ver = ver; w.cb(snap(d)); return;
      }
      var id = fid(w.path); if (!id) return;
      var full = !OWN[id];
      var m = await g('GET', API + '/files/' + encodeURIComponent(id) + '?fields=version,modifiedTime,trashed', { allow404: true, full: full });
      if (!m || m.trashed) { if (w.ver !== 'none') { w.ver = 'none'; w.cb(snap(null)); } return; }
      if (m.version === w.ver) return;
      d = asObj(await g('GET', API + '/files/' + encodeURIComponent(id) + '?alt=media', { full: full }));
      remember(o, id, d);
      w.ver = m.version; w.cb(snap(d));
    } catch (e) {
      if (!w.failed) { w.failed = true; try { if (w.err) w.err(e); } catch (x) {} }
    } finally { w.busy = false; }
  }
  function pollAll() { if (document.hidden || navigator.onLine === false) return; ulAt = 0; W.forEach(function (w) { pollOne(w); }); }
  function startPoll() {
    if (wt) return;
    wt = setInterval(pollAll, 20000);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) pollAll(); });
    window.addEventListener('online', pollAll);
  }
  function dbWatch(path, cb, err) {
    kindOf(path);
    var w = { path: path, cb: cb, err: err, ver: null, failed: false, busy: false }, key = {};
    W.set(key, w); pollOne(w); startPoll();
    return function () { W.delete(key); };
  }
  var DBS = {
    doc: function (path) {
      return {
        get: function () { return dbGet(path); },
        set: function (o) { return dbSet(path, o); },
        delete: function () { return dbDel(path); },
        onSnapshot: function (cb, err) { return dbWatch(path, cb, err); }
      };
    }
  };

  /* ---------- 'downloads' ---------- */
  var dl = {
    save: async function (o) {
      var filename = String(o && o.filename || 'arquivo.json'), data = String(o && o.data || '');
      if (D) {
        var r = await D.saveFile(filename, data);
        if (r && r.canceled) throw codeErr('declined');
        if (!r || r.error) throw codeErr(r && r.error || 'failed');
        return;
      }
      if (CAP) {
        try { await nat('MtNative', 'saveText', { filename: filename, data: data, mime: /\.md$/i.test(filename) ? 'text/markdown' : 'application/json' }); }
        catch (e) { throw codeErr(e && e.code === 'canceled' ? 'declined' : 'failed'); }
        return;
      }
      var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data], { type: 'application/json' })); a.download = filename; a.click();
    }
  };

  /* ---------- API usada pelo app ---------- */
  window.APP = {
    platform: PLATFORM,
    use: async function (name) {
      if (name === 'db') return isConn() && PLATFORM !== 'web' ? DBS : null;
      if (name === 'mcp') return PLATFORM !== 'web' ? mcp : null;
      if (name === 'downloads') return dl;
      if (name === 'user') return { id: async function () { return 'me'; } };
      return null;
    },
    code: code,
    fid: fid
  };

  /* ---------- Cartão "⚙ Aplicativo": versão, atualizações e Google Drive ---------- */
  var U = { ver: '…', portable: false, state: 'idle', latest: null, msg: '', apk: null, sums: null, page: null };
  var G = { busy: false, msg: LS.get('mt-gd-msg') || '', email: LS.get('mt-gd-email') || '', configured: true };
  LS.del('mt-gd-msg');
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function cmpV(a, b) {
    var p = function (s) { return String(s).replace(/^v/, '').split(/[.+-]/).slice(0, 3).map(function (n) { return parseInt(n, 10) || 0; }); };
    var x = p(a), y = p(b);
    for (var i = 0; i < 3; i++) { if (x[i] !== y[i]) return x[i] > y[i] ? 1 : -1; }
    return 0;
  }
  function draw() {
    var el = document.getElementById('appc'); if (!el) return;
    var btn = 'style="font-size:12px;padding:4px 8px"';
    var h = '<h2 style="margin:0 0 8px">⚙ Aplicativo</h2>';
    h += '<div style="font-size:13px;display:grid;gap:8px">';
    h += '<div>Versão instalada: <b>' + esc(U.ver) + '</b>' + (PLATFORM === 'desktop' ? (U.portable ? ' · portátil' : ' · Windows') : PLATFORM === 'android' ? ' · Android' : '') + '</div>';
    var busyU = U.state === 'checking' || U.state === 'downloading';
    if (U.state === 'available') {
      h += '<div style="border:1px solid var(--ok);border-radius:10px;padding:10px;display:grid;gap:8px"><div>🎉 Nova versão disponível: <b>' + esc(U.latest) + '</b></div>' +
        '<button data-up="go">' + (PLATFORM === 'desktop' && U.portable ? 'Abrir página de download' : 'Atualizar agora') + '</button></div>';
    } else if (U.state === 'ready') {
      h += '<div style="border:1px solid var(--ok);border-radius:10px;padding:10px;display:grid;gap:8px"><div>Versão <b>' + esc(U.latest) + '</b> baixada e verificada.</div><button data-up="restart">Reiniciar e instalar</button></div>';
    } else {
      h += '<div class="row"><button class="g" data-up="check"' + (busyU ? ' disabled' : '') + ' ' + btn + '>' + (U.state === 'checking' ? 'Verificando…' : 'Verificar atualizações') + '</button></div>';
    }
    if (U.msg) h += '<div style="color:var(--mut)">' + esc(U.msg) + '</div>';

    h += '<div style="border-top:1px solid var(--line);padding-top:10px;display:grid;gap:8px"><b style="font-size:14px">☁ Google Drive</b>';
    if (PLATFORM === 'web') {
      h += '<div style="color:var(--mut)">Disponível no app instalado (Windows ou Android).</div>';
    } else if (!G.configured) {
      h += '<div style="color:#f5a623">Esta versão foi gerada sem o ID do Google. Veja o GUIA.md (passo do Google Cloud).</div>';
    } else if (isConn()) {
      h += '<div>Conectado' + (G.email ? ' como <b>' + esc(G.email) + '</b>' : '') + '.</div>';
      h += '<div style="color:var(--mut);font-size:12px">Sincronização automática entre seus aparelhos: ativa (pasta privada e oculta do app no seu Drive).</div>';
      if (hasFull()) h += '<div style="color:var(--mut);font-size:12px">Entrar em listas de outras pessoas: permitido.</div>';
      else h += '<div style="display:grid;gap:6px"><div style="color:var(--mut);font-size:12px">Para <b>entrar</b> numa lista que outra pessoa compartilhou, o Google exige uma permissão maior (ler arquivos compartilhados com você). Só é pedida se você quiser.</div><button class="g" data-gd="full" ' + btn + '>Permitir entrar em listas de outras pessoas</button></div>';
      h += '<div class="row"><button class="g del" data-gd="off" ' + btn + '>Desconectar</button></div>';
    } else {
      h += '<div style="color:var(--mut);font-size:12px">Conecte para ter backup, sincronização entre celular e computador e listas compartilhadas. O app só acessa o que ele mesmo cria no seu Drive.</div>';
      h += '<button data-gd="on"' + (G.busy ? ' disabled' : '') + '>Conectar Google Drive</button>';
    }
    if (G.busy) h += '<div style="color:var(--mut)">Aguarde… conclua o login do Google na janela que abriu.</div>';
    if (G.msg) h += '<div>' + esc(G.msg) + '</div>';
    h += '</div></div>';
    el.innerHTML = h;
  }
  function gdErrMsg(e) {
    var c = e && e.code || '';
    if (/declin|denied|cancel/i.test(c)) return 'Permissão do Google não concedida.';
    if (c === 'not_configured') { G.configured = false; return 'Esta versão foi gerada sem o ID do Google.'; }
    if (c === 'timeout') return 'O login do Google demorou demais. Tente de novo.';
    if (c === 'no_encryption') return 'O Windows não ofereceu armazenamento seguro para guardar o login.';
    return 'Não foi possível conectar ao Google agora.';
  }
  async function fetchEmail() {
    try { var r = await g('GET', API + '/about?fields=user(emailAddress)'); G.email = r && r.user && r.user.emailAddress || ''; LS.set('mt-gd-email', G.email); draw(); } catch (e) {}
  }
  async function connect(full) {
    if (G.busy) return; G.busy = true; G.msg = ''; draw();
    try {
      await getToken(true, full);
      await fetchEmail();
      LS.set('mt-gd-msg', full ? 'Pronto: agora você pode entrar em listas compartilhadas.' : 'Google Drive conectado. A sincronização começou.');
      setTimeout(function () { location.reload(); }, 300);
    } catch (e) { G.msg = gdErrMsg(e); }
    G.busy = false; draw();
  }
  async function disconnect() {
    try {
      if (D) await D.revoke();
      else if (tok) await fetch('https://oauth2.googleapis.com/revoke', { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'token=' + encodeURIComponent(tok.t) });
    } catch (e) {}
    tok = null;
    ['mt-gd-on', 'mt-gd-full', 'mt-gd-email'].forEach(LS.del);
    LS.set('mt-gd-msg', 'Google Drive desconectado. Seus dados continuam neste aparelho.');
    location.reload();
  }
  async function ghLatest() {
    if (!CFG.repo || !/^[\w.-]+\/[\w.-]+$/.test(CFG.repo)) throw codeErr('no_repo');
    var r = await fetch('https://api.github.com/repos/' + CFG.repo + '/releases/latest', { headers: { Accept: 'application/vnd.github+json' }, cache: 'no-store', referrerPolicy: 'no-referrer' });
    if (!r.ok) throw codeErr('gh_' + r.status);
    return r.json();
  }
  async function checkUpdate(silent) {
    if (U.state === 'checking' || U.state === 'downloading') return;
    var prev = U.state;
    U.state = 'checking'; U.msg = ''; U.silent = !!silent; if (!silent) draw();
    LS.set('mt-upd-at', String(Date.now()));
    try {
      if (D && !U.portable) {
        var rd = await D.updateCheck();
        if (rd && rd.error) throw codeErr(rd.error);
        return; /* o resultado chega por onUpdate */
      }
      var rel = await ghLatest();
      var v = String(rel.tag_name || '').replace(/^v/, '');
      if (cmpV(v, U.ver) <= 0) { U.state = 'none'; U.msg = silent ? '' : 'Você já está na versão mais recente.'; }
      else {
        var A = rel.assets || [];
        var apk = A.filter(function (a) { return /\.apk$/i.test(a.name); })[0];
        var sums = A.filter(function (a) { return a.name === 'SHA256SUMS.txt'; })[0];
        U.latest = v; U.page = rel.html_url; U.apk = apk ? { url: apk.browser_download_url, name: apk.name } : null; U.sums = sums ? sums.browser_download_url : null;
        U.state = 'available';
      }
    } catch (e) {
      U.state = prev === 'checking' ? 'idle' : prev;
      U.msg = silent ? '' : (e && e.code === 'dev' ? 'Atualizações só funcionam na versão instalada.' : e && e.code === 'no_repo' ? 'Esta versão foi gerada sem o endereço de atualizações.' : 'Não foi possível verificar atualizações agora.');
      if (U.state === 'checking') U.state = 'idle';
    }
    draw();
  }
  async function doUpdate() {
    if (D && !U.portable) {
      U.state = 'downloading'; U.msg = 'Baixando…'; draw();
      var r = await D.updateDownload();
      if (r && r.error) { U.state = 'available'; U.msg = 'Falha ao baixar a atualização. Tente de novo.'; draw(); }
      return;
    }
    if (D && U.portable) { D.openRelease(U.page); return; }
    if (CAP) {
      if (!U.apk || !U.sums) { U.msg = 'Esta versão ainda não tem o APK publicado. Tente mais tarde.'; draw(); return; }
      U.state = 'downloading'; U.msg = 'Baixando e verificando a atualização…'; draw();
      try {
        await nat('MtNative', 'installUpdate', { apkUrl: U.apk.url, apkName: U.apk.name, sumsUrl: U.sums });
        U.state = 'available'; U.msg = 'Confirme a instalação na tela do Android.';
      } catch (e) {
        var c = e && e.code;
        U.state = 'available';
        U.msg = c === 'need_permission' ? 'Na tela que abriu, permita "Instalar apps desconhecidos" para o Minhas Tarefas e toque em "Atualizar agora" de novo.'
          : c === 'bad_signature' ? 'Atualização recusada: a assinatura do arquivo não confere com a do app instalado. Nada foi instalado.'
          : c === 'bad_hash' ? 'Atualização recusada: o arquivo baixado está corrompido ou foi alterado. Nada foi instalado.'
          : c === 'not_newer' ? 'O arquivo publicado não é mais novo que o instalado.'
          : 'Não foi possível baixar a atualização. Verifique a internet e tente de novo.';
      }
      draw();
    }
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('#appc button'); if (!b) return;
    var q = b.dataset;
    if (q.up === 'check') checkUpdate(false);
    else if (q.up === 'go') doUpdate();
    else if (q.up === 'restart' && D) D.updateInstall();
    else if (q.gd === 'on') connect(false);
    else if (q.gd === 'full') connect(true);
    else if (q.gd === 'off') disconnect();
  });
  if (D) {
    D.onUpdate(function (s) {
      if (!s) return;
      if (s.state === 'available') { U.state = 'available'; U.latest = s.version; U.msg = ''; }
      else if (s.state === 'none') { U.state = 'none'; U.msg = U.silent ? '' : 'Você já está na versão mais recente.'; }
      else if (s.state === 'downloading') { U.state = 'downloading'; U.msg = 'Baixando… ' + Math.round(s.percent || 0) + '%'; }
      else if (s.state === 'ready') { U.state = 'ready'; U.latest = s.version; U.msg = ''; }
      else if (s.state === 'error') { var wasDl = U.state === 'downloading'; U.state = wasDl ? 'available' : 'idle'; U.msg = (U.silent && !wasDl) ? '' : 'Não foi possível atualizar agora.'; }
      if (s.state !== 'downloading') U.silent = false;
      draw();
    });
  }
  async function boot() {
    try {
      if (D) { var i = await D.info(); U.ver = i.version; U.portable = !!i.portable; G.configured = !!i.googleConfigured; }
      else if (CAP) { var n = await nat('MtNative', 'getInfo'); U.ver = n.version; }
      else U.ver = 'web';
    } catch (e) {}
    draw();
    if (isConn() && !G.email) fetchEmail();
    var last = +LS.get('mt-upd-at') || 0;
    if (PLATFORM !== 'web' && Date.now() - last > 6 * 3600000) setTimeout(function () { checkUpdate(true); }, 4000);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
