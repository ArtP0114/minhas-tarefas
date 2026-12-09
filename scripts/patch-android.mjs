// Ajusta o projeto Android gerado pelo Capacitor (roda no GitHub Actions depois de "npx cap add android").
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const A = (...p) => path.join(root, 'android', ...p);
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const [ma, mi, pa] = pkg.version.split('.').map((n) => parseInt(n, 10) || 0);
const versionCode = ma * 10000 + mi * 100 + pa;
if (versionCode < 1) throw new Error('Versão inválida: ' + pkg.version);

function edit(file, fn) {
  const before = fs.readFileSync(file, 'utf8');
  const after = fn(before);
  if (after === before) throw new Error('Nada mudou em ' + file);
  fs.writeFileSync(file, after);
}
function must(re, s, what) { if (!re.test(s)) throw new Error('Não encontrei ' + what); }

// 1) Manifesto: permissões mínimas, sem backup automático, sem tráfego sem criptografia.
edit(A('app', 'src', 'main', 'AndroidManifest.xml'), (s) => {
  must(/<application/, s, '<application>');
  s = s.replace(/android:allowBackup="true"/, 'android:allowBackup="false"');
  if (!/android:allowBackup=/.test(s)) s = s.replace('<application', '<application android:allowBackup="false"');
  s = s.replace('<application', '<application android:usesCleartextTraffic="false" android:fullBackupContent="false"');
  const perms = ['android.permission.REQUEST_INSTALL_PACKAGES', 'android.permission.POST_NOTIFICATIONS'];
  const add = perms.filter((p) => !s.includes('"' + p + '"')).map((p) => `    <uses-permission android:name="${p}" />\n`).join('');
  return s.replace(/(<\/manifest>)/, add + '$1');
});

// 2) Gradle: versão, assinatura (chave vinda dos segredos do GitHub) e biblioteca de login do Google.
edit(A('app', 'build.gradle'), (s) => {
  must(/versionCode\s+\d+/, s, 'versionCode');
  must(/buildTypes\s*\{\s*release\s*\{/, s, 'buildTypes.release');
  must(/dependencies\s*\{/, s, 'dependencies');
  s = s.replace(/versionCode\s+\d+/, 'versionCode ' + versionCode);
  s = s.replace(/versionName\s+"[^"]*"/, 'versionName "' + pkg.version + '"');
  s = s.replace(/buildTypes\s*\{/, `signingConfigs {
        release {
            storeFile file(System.getenv("MT_KEYSTORE") ?: "missing.p12")
            storePassword System.getenv("MT_KEYSTORE_PASSWORD")
            keyAlias System.getenv("MT_KEY_ALIAS")
            keyPassword System.getenv("MT_KEYSTORE_PASSWORD")
            storeType "pkcs12"
        }
    }
    buildTypes {`);
  s = s.replace(/buildTypes\s*\{\s*release\s*\{/, (m) => m + '\n            signingConfig signingConfigs.release');
  s = s.replace(/dependencies\s*\{/, (m) => m + '\n    implementation "com.google.android.gms:play-services-auth:21.3.0"');
  return s;
});

// 3) Código nativo próprio + arquivo de caminhos do FileProvider restrito à pasta de atualizações.
const javaDir = A('app', 'src', 'main', 'java', 'com', 'minhastarefas', 'app');
fs.mkdirSync(javaDir, { recursive: true });
fs.copyFileSync(path.join(root, 'android-src', 'MtNativePlugin.java'), path.join(javaDir, 'MtNativePlugin.java'));
fs.copyFileSync(path.join(root, 'android-src', 'MainActivity.java'), path.join(javaDir, 'MainActivity.java'));
const xmlDir = A('app', 'src', 'main', 'res', 'xml');
fs.mkdirSync(xmlDir, { recursive: true });
fs.copyFileSync(path.join(root, 'android-src', 'file_paths.xml'), path.join(xmlDir, 'file_paths.xml'));

console.log('Android ajustado: versão', pkg.version, '(' + versionCode + ')');
