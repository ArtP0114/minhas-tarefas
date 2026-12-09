// Prepara uma versão: grava o número da versão, o endereço de atualizações (repositório do GitHub)
// e o ID de cliente do Google (para o app de computador). Roda no GitHub Actions.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const version = String(process.env.MT_VERSION || '').replace(/^v/, '');
const repo = String(process.env.GITHUB_REPOSITORY || '');
if (!/^\d+\.\d+\.\d+$/.test(version)) throw new Error('Versão inválida (use o formato 1.2.3): ' + version);
if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) throw new Error('GITHUB_REPOSITORY ausente');

const pkgFile = path.join(root, 'package.json');
const pkg = JSON.parse(fs.readFileSync(pkgFile, 'utf8'));
pkg.version = version;
pkg.repository = { type: 'git', url: 'https://github.com/' + repo + '.git' };
pkg.build.publish = [{ provider: 'github', owner: repo.split('/')[0], repo: repo.split('/')[1], releaseType: 'release' }];
fs.writeFileSync(pkgFile, JSON.stringify(pkg, null, 2) + '\n');

fs.writeFileSync(path.join(root, 'www', 'config.js'),
  '/* Gerado por scripts/prepare.mjs */\nwindow.MT_CONFIG = ' + JSON.stringify({ repo }) + ';\n');

fs.writeFileSync(path.join(root, 'electron', 'build-config.json'), JSON.stringify({
  repo,
  googleClientId: process.env.GOOGLE_DESKTOP_CLIENT_ID || '',
  googleClientSecret: process.env.GOOGLE_DESKTOP_CLIENT_SECRET || ''
}, null, 2) + '\n');

console.log('Versão', version, 'para', repo, process.env.GOOGLE_DESKTOP_CLIENT_ID ? '(Google configurado)' : '(sem ID do Google)');
