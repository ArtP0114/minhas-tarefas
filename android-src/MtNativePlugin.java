package com.minhastarefas.app;

import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.pm.Signature;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;

import androidx.activity.result.ActivityResult;
import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.IntentSenderRequest;
import androidx.activity.result.contract.ActivityResultContracts;
import androidx.core.content.FileProvider;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.gms.auth.api.identity.AuthorizationRequest;
import com.google.android.gms.auth.api.identity.AuthorizationResult;
import com.google.android.gms.auth.api.identity.Identity;
import com.google.android.gms.common.api.Scope;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

/**
 * Funções nativas do Minhas Tarefas no Android:
 *  - googleAuthorize: login do Google pelo próprio Android (nenhuma senha passa pelo app; nenhum token é gravado);
 *  - saveText: salvar exportações onde o usuário escolher (sem permissão de armazenamento);
 *  - installUpdate: baixa a nova versão só do GitHub, confere o SHA-256 publicado e a assinatura
 *    (tem que ser a MESMA chave do app instalado) e só então abre o instalador do Android;
 *  - getInfo: versão instalada.
 */
@CapacitorPlugin(name = "MtNative")
public class MtNativePlugin extends Plugin {

    private static final Set<String> ALLOWED_SCOPES = new HashSet<>(Arrays.asList(
            "https://www.googleapis.com/auth/drive.file",
            "https://www.googleapis.com/auth/drive.appdata",
            "https://www.googleapis.com/auth/drive"));
    private static final Set<String> UPDATE_HOSTS = new HashSet<>(Arrays.asList(
            "github.com", "objects.githubusercontent.com", "release-assets.githubusercontent.com"));
    private static final long MAX_APK = 300L * 1024 * 1024;

    private ActivityResultLauncher<IntentSenderRequest> authLauncher;
    private PluginCall pendingAuth;
    private volatile boolean updating = false;

    private static class UpdErr extends Exception {
        UpdErr(String code) { super(code); }
    }

    @Override
    public void load() {
        authLauncher = getActivity().registerForActivityResult(
                new ActivityResultContracts.StartIntentSenderForResult(), this::onAuthResult);
    }

    /* ---------------- Google ---------------- */

    private void onAuthResult(ActivityResult res) {
        PluginCall call = pendingAuth;
        pendingAuth = null;
        if (call == null) return;
        if (res.getResultCode() != Activity.RESULT_OK || res.getData() == null) {
            call.reject("Permissão não concedida", "declined");
            return;
        }
        try {
            AuthorizationResult ar = Identity.getAuthorizationClient(getActivity()).getAuthorizationResultFromIntent(res.getData());
            resolveToken(call, ar);
        } catch (Exception e) {
            call.reject("Falha na autorização", "auth_failed");
        }
    }

    private void resolveToken(PluginCall call, AuthorizationResult ar) {
        String t = ar.getAccessToken();
        if (t == null) { call.reject("Sem token", "auth_failed"); return; }
        JSObject o = new JSObject();
        o.put("accessToken", t);
        JSArray g = new JSArray();
        for (String s : ar.getGrantedScopes()) g.put(s);
        o.put("scopes", g);
        call.resolve(o);
    }

    @PluginMethod
    public void googleAuthorize(PluginCall call) {
        final boolean interactive = Boolean.TRUE.equals(call.getBoolean("interactive", false));
        List<Scope> scopes = new ArrayList<>();
        try {
            JSArray arr = call.getArray("scopes");
            for (int i = 0; i < arr.length(); i++) {
                String s = arr.getString(i);
                if (!ALLOWED_SCOPES.contains(s)) { call.reject("Escopo não permitido", "blocked"); return; }
                scopes.add(new Scope(s));
            }
        } catch (Exception e) {
            call.reject("Escopos inválidos", "blocked");
            return;
        }
        if (scopes.isEmpty()) { call.reject("Sem escopos", "blocked"); return; }
        AuthorizationRequest req = AuthorizationRequest.builder().setRequestedScopes(scopes).build();
        Identity.getAuthorizationClient(getActivity()).authorize(req)
                .addOnSuccessListener(r -> {
                    if (r.hasResolution()) {
                        if (!interactive) { call.reject("Precisa de consentimento", "need_consent"); return; }
                        if (pendingAuth != null) { call.reject("Autorização em andamento", "busy"); return; }
                        if (r.getPendingIntent() == null) { call.reject("Falha na autorização", "auth_failed"); return; }
                        pendingAuth = call;
                        try {
                            authLauncher.launch(new IntentSenderRequest.Builder(r.getPendingIntent().getIntentSender()).build());
                        } catch (Exception e) {
                            pendingAuth = null;
                            call.reject("Falha ao abrir a tela do Google", "auth_failed");
                        }
                    } else {
                        resolveToken(call, r);
                    }
                })
                .addOnFailureListener(e -> call.reject("Falha na autorização", "auth_failed"));
    }

    /* ---------------- Salvar arquivo ---------------- */

    @PluginMethod
    public void saveText(PluginCall call) {
        String name = call.getString("filename", "arquivo.json");
        String data = call.getString("data");
        String mime = call.getString("mime", "application/json");
        if (data == null || data.length() > 20_000_000) { call.reject("Dados inválidos", "invalid"); return; }
        if (!"application/json".equals(mime) && !"text/markdown".equals(mime)) mime = "application/json";
        if (name == null) name = "arquivo.json";
        name = name.replaceAll("[\\\\/:*?\"<>|]", "_");
        if (name.length() > 120) name = name.substring(0, 120);
        Intent i = new Intent(Intent.ACTION_CREATE_DOCUMENT);
        i.addCategory(Intent.CATEGORY_OPENABLE);
        i.setType(mime);
        i.putExtra(Intent.EXTRA_TITLE, name);
        startActivityForResult(call, i, "saveTextResult");
    }

    @ActivityCallback
    private void saveTextResult(PluginCall call, ActivityResult result) {
        if (call == null) return;
        if (result.getResultCode() != Activity.RESULT_OK || result.getData() == null || result.getData().getData() == null) {
            call.reject("Cancelado", "canceled");
            return;
        }
        Uri uri = result.getData().getData();
        try (OutputStream os = getContext().getContentResolver().openOutputStream(uri, "wt")) {
            if (os == null) throw new IOException("sem saída");
            os.write(call.getString("data", "").getBytes(StandardCharsets.UTF_8));
            call.resolve();
        } catch (Exception e) {
            call.reject("Não foi possível salvar", "failed");
        }
    }

    /* ---------------- Informações ---------------- */

    @SuppressWarnings("deprecation")
    private long versionCodeOf(PackageInfo p) {
        return Build.VERSION.SDK_INT >= 28 ? p.getLongVersionCode() : p.versionCode;
    }

    @PluginMethod
    public void getInfo(PluginCall call) {
        try {
            PackageInfo p = getContext().getPackageManager().getPackageInfo(getContext().getPackageName(), 0);
            JSObject o = new JSObject();
            o.put("version", p.versionName);
            o.put("build", versionCodeOf(p));
            call.resolve(o);
        } catch (Exception e) {
            call.reject("erro", "failed");
        }
    }

    /* ---------------- Atualização ---------------- */

    @PluginMethod
    public void installUpdate(PluginCall call) {
        if (updating) { call.reject("Atualização em andamento", "busy"); return; }
        final String apkUrl = call.getString("apkUrl");
        final String sumsUrl = call.getString("sumsUrl");
        final String apkName = call.getString("apkName");
        if (apkUrl == null || sumsUrl == null || apkName == null || !apkName.matches("[A-Za-z0-9._-]{1,100}\\.apk")) {
            call.reject("Parâmetros inválidos", "invalid");
            return;
        }
        PackageManager pm = getContext().getPackageManager();
        if (Build.VERSION.SDK_INT >= 26 && !pm.canRequestPackageInstalls()) {
            Intent s = new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + getContext().getPackageName()));
            s.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            try { getContext().startActivity(s); } catch (Exception ignored) { }
            call.reject("Permissão necessária", "need_permission");
            return;
        }
        updating = true;
        new Thread(() -> {
            try {
                String sums = new String(downloadSmall(sumsUrl, 64 * 1024), StandardCharsets.UTF_8);
                String expected = null;
                for (String line : sums.split("\\r?\\n")) {
                    String l = line.trim();
                    int sp = l.indexOf(' ');
                    if (sp < 0) continue;
                    String h = l.substring(0, sp);
                    String n = l.substring(sp).trim();
                    if (n.startsWith("*")) n = n.substring(1);
                    if (n.equals(apkName) && h.matches("[0-9a-fA-F]{64}")) expected = h.toLowerCase();
                }
                if (expected == null) throw new UpdErr("bad_hash");

                File dir = new File(getContext().getCacheDir(), "updates");
                if (!dir.exists() && !dir.mkdirs()) throw new IOException("sem pasta");
                File[] old = dir.listFiles();
                if (old != null) for (File f : old) //noinspection ResultOfMethodCallIgnored
                    f.delete();
                File apk = new File(dir, "update.apk");
                String got = downloadToFile(apkUrl, apk);
                if (!got.equals(expected)) { apk.delete(); throw new UpdErr("bad_hash"); }
                verifyApk(apk);

                Uri uri = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", apk);
                Intent i = new Intent(Intent.ACTION_VIEW);
                i.setDataAndType(uri, "application/vnd.android.package-archive");
                i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
                getActivity().runOnUiThread(() -> {
                    try { getContext().startActivity(i); call.resolve(); }
                    catch (Exception e) { call.reject("Falha ao abrir o instalador", "failed"); }
                });
            } catch (UpdErr e) {
                call.reject(e.getMessage(), e.getMessage());
            } catch (Exception e) {
                call.reject("Falha no download", "download_failed");
            } finally {
                updating = false;
            }
        }).start();
    }

    /** Abre a conexão seguindo redirecionamentos manualmente: só HTTPS e só servidores do GitHub. */
    private HttpURLConnection openChecked(String url) throws Exception {
        String u = url;
        for (int i = 0; i < 6; i++) {
            URL parsed = new URL(u);
            if (!"https".equals(parsed.getProtocol()) || !UPDATE_HOSTS.contains(parsed.getHost().toLowerCase())) throw new UpdErr("blocked_host");
            HttpURLConnection c = (HttpURLConnection) parsed.openConnection();
            c.setInstanceFollowRedirects(false);
            c.setConnectTimeout(20000);
            c.setReadTimeout(60000);
            c.setRequestProperty("User-Agent", "MinhasTarefas-Updater");
            int code = c.getResponseCode();
            if (code >= 300 && code < 400) {
                String loc = c.getHeaderField("Location");
                c.disconnect();
                if (loc == null) throw new IOException("redirect sem destino");
                u = new URL(parsed, loc).toString();
                continue;
            }
            if (code != 200) { c.disconnect(); throw new IOException("HTTP " + code); }
            return c;
        }
        throw new IOException("redirecionamentos demais");
    }

    private byte[] downloadSmall(String url, int max) throws Exception {
        HttpURLConnection c = openChecked(url);
        try (InputStream in = c.getInputStream(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            byte[] b = new byte[8192];
            int n, total = 0;
            while ((n = in.read(b)) > 0) {
                total += n;
                if (total > max) throw new IOException("grande demais");
                out.write(b, 0, n);
            }
            return out.toByteArray();
        } finally { c.disconnect(); }
    }

    private String downloadToFile(String url, File dest) throws Exception {
        HttpURLConnection c = openChecked(url);
        MessageDigest md = MessageDigest.getInstance("SHA-256");
        try (InputStream in = c.getInputStream(); FileOutputStream out = new FileOutputStream(dest)) {
            byte[] b = new byte[65536];
            int n;
            long total = 0;
            while ((n = in.read(b)) > 0) {
                total += n;
                if (total > MAX_APK) throw new IOException("grande demais");
                md.update(b, 0, n);
                out.write(b, 0, n);
            }
        } finally { c.disconnect(); }
        return hex(md.digest());
    }

    /** O APK novo tem que ser deste mesmo app, assinado com a mesma chave e mais novo que o instalado. */
    @SuppressWarnings("deprecation")
    private void verifyApk(File apk) throws Exception {
        PackageManager pm = getContext().getPackageManager();
        String me = getContext().getPackageName();
        int flags = Build.VERSION.SDK_INT >= 28 ? PackageManager.GET_SIGNING_CERTIFICATES : PackageManager.GET_SIGNATURES;
        PackageInfo nu = pm.getPackageArchiveInfo(apk.getAbsolutePath(), flags);
        PackageInfo cur = pm.getPackageInfo(me, flags);
        if (nu == null || !me.equals(nu.packageName)) { apk.delete(); throw new UpdErr("bad_signature"); }
        if (Build.VERSION.SDK_INT >= 28) {
            Set<String> a = signers(nu), b = signers(cur);
            if (a.isEmpty() || !a.equals(b)) { apk.delete(); throw new UpdErr("bad_signature"); }
        }
        // Em Android < 9 a conferência de assinatura é feita pelo próprio sistema na instalação.
        if (versionCodeOf(nu) <= versionCodeOf(cur)) { apk.delete(); throw new UpdErr("not_newer"); }
    }

    private Set<String> signers(PackageInfo p) throws Exception {
        Set<String> out = new HashSet<>();
        if (Build.VERSION.SDK_INT < 28 || p.signingInfo == null) return out;
        Signature[] s = p.signingInfo.getApkContentsSigners();
        if (s == null) return out;
        MessageDigest md = MessageDigest.getInstance("SHA-256");
        for (Signature x : s) out.add(hex(md.digest(x.toByteArray())));
        return out;
    }

    private static String hex(byte[] b) {
        StringBuilder sb = new StringBuilder();
        for (byte x : b) sb.append(String.format("%02x", x));
        return sb.toString();
    }
}
