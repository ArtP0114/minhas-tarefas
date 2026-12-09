# Minhas Tarefas — app Android e Windows

Este projeto transforma o artefato **Minhas Tarefas** em dois apps que funcionam **sem o Claude**:

| Aparelho | Arquivo | Como atualiza |
|---|---|---|
| Android | `MinhasTarefas-X.Y.Z.apk` | ⚙ Aplicativo › **Atualizar agora**: baixa do GitHub, confere e abre o instalador |
| Windows (recomendado) | `MinhasTarefas-Setup-X.Y.Z.exe` | ⚙ Aplicativo › **Atualizar agora** › **Reiniciar e instalar** |
| Windows (portátil, sem instalar) | `MinhasTarefas-Portatil-X.Y.Z.exe` | ⚙ Aplicativo abre a página para baixar o novo `.exe` |

O app também verifica sozinho, a cada 6 horas, se há versão nova.

---

## O que mudou em relação ao artefato

| No artefato (dentro do Claude) | No app |
|---|---|
| Backup no Drive pelo conector do Claude | Backup direto pela API oficial do Google Drive |
| "Salvo na sua conta" (servidores do Claude) | Sincronização automática numa **pasta privada e oculta** do app no seu Drive (`appDataFolder`) |
| Listas e grupos compartilhados por código | O código passa a ser o **ID de um arquivo** na pasta *Minhas Tarefas - Compartilhadas* do seu Drive |
| Download de exportações | Janela "Salvar como" do Windows / seletor de arquivos do Android |
| Notificações do navegador | Notificações do Windows / do Android |

Todo o resto (perfis com senha, listas, grupos, calendário, lembretes, lixeira, busca, e-mail de resumo, layout de celular com abas) é o mesmo código do artefato.

### Levar seus dados do artefato para o app
Os dados do artefato ficam guardados no Claude e não passam sozinhos para o app. No artefato, abra **💾 Exportar e importar › Exportar tudo (backup)** (ou faça backup no Drive). No app, em **💾 Exportar e importar**, importe o arquivo — ou, na tela de perfis, use **Criar a partir de um backup do Drive**.

> Por segurança o app só enxerga pastas que **ele mesmo** criou no Drive. Backups feitos pelo artefato numa pasta antiga não aparecem na busca de pastas do app: baixe o arquivo `tarefas-backup-….md` do Drive e importe por **Importar de um arquivo**.

---

## Segurança — o que está protegido

**Nos dois apps**
- Política de segurança de conteúdo (CSP): a página só conversa com o próprio app, `googleapis.com` (Drive) e `api.github.com` (verificar versão).
- O Drive usa o escopo **`drive.file`**: o app só acessa arquivos e pastas que ele criou. A permissão maior (`drive`) só é pedida se você quiser **entrar** em listas de outras pessoas.
- A trava original do artefato continua: o backup só lê/escreve arquivos `tarefas-backup-*` na pasta escolhida.
- Senhas de perfil continuam com PBKDF2-SHA256 (150 mil iterações).

**Windows**
- Página isolada (`contextIsolation`, `sandbox`, sem Node.js), sem navegação para fora do app, sem `webview`, sem permissões do navegador além de notificações.
- Login do Google no **navegador do sistema** com PKCE; o token fica criptografado pelo Windows (`safeStorage`). O app nunca vê sua senha do Google.
- Executável endurecido com *Electron Fuses* (sem modo Node, sem `NODE_OPTIONS`, sem depurador).
- Atualizações só do seu repositório no GitHub, com verificação de integridade SHA-512.

**Android**
- Sem tráfego HTTP sem criptografia, sem depuração do WebView, sem backup automático dos dados para outros lugares.
- Login do Google pelo próprio Android (nenhum token é gravado pelo app).
- Antes de instalar uma atualização o app confere: o download veio só de servidores do GitHub, o **SHA-256** bate com o publicado, o APK é do **mesmo app**, **assinado com a mesma chave** e **mais novo**. Se algo não bater, nada é instalado.
- Permissões: Internet, notificações e "instalar atualizações" (esta última o Android pede para você confirmar).

---

## Passo 1 — Guarde a chave do Android ⚠

A pasta `chaves/` tem a chave que assina o APK. **Se ela se perder, os celulares não conseguem mais atualizar o app** (teria que desinstalar e perder os dados locais). Faça uma cópia num pendrive ou no seu Drive pessoal. O arquivo `chaves/LEIA-ME-chave.txt` tem a senha e a impressão digital SHA-1.

## Passo 2 — Google Cloud (≈10 minutos, grátis)

1. Acesse <https://console.cloud.google.com/> com sua conta Google e crie um projeto, por exemplo **Minhas Tarefas**.
2. Menu › **APIs e serviços › Biblioteca** › procure **Google Drive API** › **Ativar**.
3. **APIs e serviços › Tela de permissão OAuth** (ou *Google Auth Platform › Branding*):
   - Tipo de usuário: **Externo**. Nome do app: *Minhas Tarefas*. Coloque seu e-mail de suporte e de contato.
   - Em **Acesso a dados / Escopos**, adicione: `.../auth/drive.file`, `.../auth/drive.appdata` e (só se for usar listas de outras pessoas) `.../auth/drive`.
   - Em **Público**, clique em **Publicar app** (status *Em produção*). Sem isso o login expira a cada 7 dias.
   - O Google vai mostrar "app não verificado" no login. Para uso pessoal/família é normal: clique em **Avançado › Acessar Minhas Tarefas**. (Com o escopo `drive`, o limite é de 100 pessoas.)
4. **APIs e serviços › Credenciais › Criar credenciais › ID do cliente OAuth**:
   - **Tipo: App para computador** (Desktop app), nome *Minhas Tarefas Windows* › Criar. Anote o **ID do cliente** e a **Chave secreta do cliente**.
   - Crie outro: **Tipo: Android**, nome do pacote **`com.minhastarefas.app`**, impressão digital SHA-1 **a que está em `chaves/LEIA-ME-chave.txt`**.
   - Os dois **no mesmo projeto**: assim o celular e o computador enxergam os mesmos backups e a mesma sincronização.

## Passo 3 — GitHub

1. Crie uma conta em <https://github.com> (se ainda não tiver).
2. Crie um repositório **público** chamado `minhas-tarefas` (público para que os apps consigam baixar as atualizações sem senha; o código não contém nenhum segredo).
3. Envie esta pasta para o repositório (o `.gitignore` já impede que a pasta `chaves/` vá junto).
4. No repositório: **Settings › Secrets and variables › Actions › New repository secret** e crie:

| Segredo | Valor |
|---|---|
| `ANDROID_KEYSTORE_BASE64` | todo o conteúdo de `chaves/minhastarefas-android.p12.base64.txt` |
| `ANDROID_KEYSTORE_PASSWORD` | a senha em `chaves/LEIA-ME-chave.txt` |
| `GOOGLE_DESKTOP_CLIENT_ID` | ID do cliente "App para computador" |
| `GOOGLE_DESKTOP_CLIENT_SECRET` | chave secreta do mesmo cliente |

(Com o GitHub CLI instalado dá para fazer tudo pelo terminal; o Claude pode fazer isso para você.)

## Passo 4 — Publicar uma versão

No GitHub: **Actions › Publicar versão › Run workflow**, digite o número (ex.: `1.0.0`) e confirme. Em ~15 minutos a versão aparece em **Releases** com o APK e os `.exe`. Para cada melhoria futura, publique um número maior (`1.0.1`, `1.1.0`…): os apps instalados avisam e se atualizam.

## Passo 5 — Instalar

- **Android:** abra a página **Releases** no celular, baixe `MinhasTarefas-X.Y.Z.apk` e toque nele. O Android pede para permitir instalar deste navegador/Arquivos — permita só para isso.
- **Windows:** baixe `MinhasTarefas-Setup-X.Y.Z.exe` e execute. Como o executável não tem certificado pago de assinatura de código, o Windows SmartScreen pode avisar: **Mais informações › Executar assim mesmo**. A instalação é só para o seu usuário e não pede administrador.

Depois, em **⚙ Aplicativo › Conectar Google Drive**, faça o login. Pronto: backup, sincronização e compartilhamento funcionam sem o Claude.

---

## Como funcionam as listas compartilhadas agora
- Quem compartilha não precisa de nenhuma permissão extra. O app cria o arquivo da lista no Drive dessa pessoa (link "qualquer pessoa com o código pode editar", sem aparecer em buscas) e mostra o **código** (o ID do arquivo).
- Quem **entra** pela primeira vez precisa tocar em **⚙ Aplicativo › Permitir entrar em listas de outras pessoas** (o Google pede a permissão `drive`).
- As mudanças aparecem nos outros aparelhos em até ~20 segundos com o app aberto.
- Trate o código como uma senha: quem tiver o código pode editar a lista.

## Limitações conhecidas
- Lembretes disparam com o app aberto (igual ao artefato). No Android, deixe o app em segundo plano.
- O `.exe` não tem assinatura de código paga (por isso o aviso do SmartScreen). A integridade das atualizações é conferida mesmo assim.
- Em Android 8 ou anterior, a conferência de assinatura da atualização é feita pelo próprio sistema na hora de instalar.

## Estrutura do projeto
```
www/                 o app (index.html, app.js = código do artefato, platform.js = serviços sem Claude)
electron/            app de computador (main.js, preload.js, fuses.js)
android-src/         código nativo Android (login Google, salvar arquivo, atualizador seguro)
scripts/             preparação da versão e ajustes do projeto Android
.github/workflows/   compilação e publicação automáticas
chaves/              chave do Android — NÃO vai para o GitHub
```
