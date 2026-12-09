# ModernIPTV

Appli de bureau pour Windows : **Tauri 2 + libmpv**. La fenêtre ouvre le site
ModernIPTV (celui de Vercel, ou `localhost` en développement) ; mpv lit tout
(HEVC, AC3, E-AC3, DTS, 4K, live) avec l'IP de l'utilisateur, ce que le
navigateur ne sait pas faire.

Le site (`apps/web`) utilise déjà la passerelle `window.iptvDesktop`
(voir plus bas). Quand elle est présente et qu'une adresse http ou https
du fournisseur est connue, le lecteur passe par mpv. Dans un navigateur,
la passerelle n'existe pas et le lecteur web reste utilisé.

## Quel site la fenêtre ouvre

`src-tauri/site.json` est la seule source :

```json
{ "development": "http://localhost:3001", "production": "https://moderniptvplayer-web.vercel.app" }
```

- Build de développement (`pnpm tauri dev`) : `development`. Lance d'abord le
  site (`pnpm dev` à la racine du dépôt, port 3001).
- Build de release : `production`. La valeur actuelle ouvre
  `https://moderniptvplayer-web.vercel.app`. Si `production` vaut `null`,
  est absente ou est vide, `build.rs` transmet une adresse vide et `main.rs`
  ouvre la page de test locale (le prototype d'origine, voir plus bas).
- `MODERNIPTV_BENCH=1` force la page de test locale, quel que soit le build.

Les adresses sont vérifiées à la compilation (`build.rs`) : `https`
obligatoire (`http` seulement pour `localhost`), l'adresse du site sans chemin,
sans identifiants. C'est aussi `build.rs` qui en déduit les droits donnés au
site : changer `site.json` suffit, rien d'autre à synchroniser.

## Essayer une branche sans la merger

Le site que l'appli ouvre en release est celui de la production : une
modification du site n'y arrive qu'après le merge. Pour l'essayer avant :

1. Prends l'installateur de la PR (artefact `moderniptv-windows` du run
   "Desktop" de la PR, sans merge) et lance-le. L'installation est pour
   l'utilisateur courant, dans `%LOCALAPPDATA%\ModernIPTV`, sans droits
   administrateur. Le runtime C++ est lié en statique. WebView2 reste le
   mode par défaut de Tauri.
2. Sur ta machine, mets la branche et lance le site comme d'habitude :
   `git fetch`, `git checkout <branche>`, `pnpm dev` (port 3001).
3. Lance l'appli installée avec `--dev` :

   ```powershell
   & "$env:LOCALAPPDATA\ModernIPTV\ModernIPTV.exe" --dev
   ```

   Un raccourci dont la cible se termine par ` --dev` fait la même chose, et
   `MODERNIPTV_SITE=dev` aussi. Le titre de la fenêtre dit "development site".

`--dev` ne fait que choisir, dans un build release, l'adresse `development`
de `site.json` au lieu de `production`. Ces deux adresses ont déjà leurs droits
: aucune autre adresse n'est acceptée, donc rien de plus n'est ouvert au site.
Un exe plus ancien que cette option l'ignore et ouvre la production.

## Sécurité

Le site a des droits natifs, donc la barrière est stricte :

- **Les droits sont attachés à l'origine du site**, pas à la fenêtre. Une autre
  origine chargée dans la même fenêtre (redirection de connexion, lien
  externe) n'a accès à rien : ses appels sont refusés par l'ACL de Tauri.
- **Seules les commandes de lecture sont accordées** au site : `mpv_init`,
  `mpv_load`, `mpv_pause`, `mpv_seek`, `mpv_stop`, `mpv_volume`,
  `mpv_audio_track`, `mpv_sub_track`, `mpv_video_margins`, plus
  `window_fullscreen` (le bouton plein écran du lecteur : la fenêtre passe en
  plein écran, rien d'autre) et l'écoute des événements du lecteur. Pas de
  diagnostics (`mpv_info`, `mpv_report`), pas
  d'accès au système de fichiers, pas de shell. **Il n'y a pas de canal de
  commandes mpv brutes** (mpv peut lancer des programmes).
- Toutes les commandes sont déclarées dans un manifeste d'appli (`build.rs`) :
  une commande est refusée tant qu'une capability ne l'accorde pas.
  `capabilities/default.json` les accorde à la page de test locale ;
  `capabilities/site.generated.json` (généré, non commité) en accorde un
  sous-ensemble au site.
- `Player::load` n'accepte que `http` et `https`. mpv est lancé sans
  configuration utilisateur, scripts ni youtube-dl, avec une liste blanche de
  protocoles : une playlist HLS ne peut pas lui faire lire un fichier local.
- La fenêtre n'accepte de naviguer que vers des adresses `http` et `https`.
- Une faille XSS du site donnerait les droits ci-dessus à l'attaquant : lire
  une URL via mpv, avec l'IP de l'utilisateur. C'est pourquoi la liste est
  aussi courte. Garde-la courte.

Vérifié sous Linux (écran virtuel, vrai libmpv, faux site local) : la
passerelle n'existe que sur l'origine autorisée, `mpv_info` et `mpv_report`
sont refusés au site même en appelant Tauri directement, `window_fullscreen`
est accepté sur l'origine du site et refusé ailleurs, et une autre origine
n'a aucun accès. **Non vérifié sous Windows** : l'effet réel de
`window_fullscreen` sur la fenêtre (pas de gestionnaire de fenêtres sous
l'écran virtuel), l'affichage de la vidéo sous un site distant transparent, la connexion par un fournisseur OAuth (certains
refusent les vues web intégrées, la connexion par e-mail n'a pas ce problème),
les liens `target="_blank"`.

## La passerelle `window.iptvDesktop`

Injectée avant le chargement de la page, **uniquement** sur les origines de
`site.json`. Le site ne dépend d'aucune API de Tauri :

```ts
type DesktopBridge = {
  version: 1;
  /** Une des commandes ci-dessus ; toute autre est rejetée. */
  invoke(command: string, args?: Record<string, unknown>): Promise<unknown>;
  /** Événements du lecteur : propriétés (time-pos, duration, pause),
   *  file-loaded (pistes), end-file, log. Renvoie la fonction qui arrête l'écoute. */
  onMpvEvent(listener: (event: MpvEvent) => void): () => void;
};
```

Les arguments et les événements sont ceux de `src-tauri/src/main.rs` (la page
de test de `src/main.ts` en est un exemple d'usage). Pour la vidéo intégrée,
la page garde un rectangle transparent et envoie ses marges à
`mpv_video_margins` ; la fenêtre est créée transparente.

## La page de test locale : ce qui est vérifié

- `mpv-engine/` (la couche Rust qui pilote libmpv) a une suite de tests qui
  tourne contre un vrai libmpv : codecs, redirections, reprise, seek, fermeture
  de la connexion, refus du fournisseur, HLS, playlist hostile. Voir
  `cargo test` plus bas.
- Le prototype a été testé sous Windows avec un vrai fournisseur : H.264,
  HEVC 10 bits en 4K, HLS live, E-AC3, reprise, changement de piste, décodage
  matériel et redimensionnement fonctionnent en mode intégré.

## Prérequis (Windows 10 ou 11)

1. **WebView2** : déjà présent sur Windows 11 et sur les Windows 10 à jour.
2. **Rust** : <https://rustup.rs>, toolchain `stable-x86_64-pc-windows-msvc`.
3. **Outils de build C++** : Visual Studio Build Tools 2022, charge de travail
   "Développement Desktop en C++".
4. **Node.js 20 ou plus**.
5. **libmpv-2.dll** (non commité), le même build épinglé que la CI
   ([zhongfly/mpv-winbuild `2026-11-03-46787be250`](https://github.com/zhongfly/mpv-winbuild/releases/tag/2026-11-03-46787be250),
   repris par la release miroir
   [`libmpv-2026-11-03-46787be250`](https://github.com/Temp-37538/moderniptvplayer/releases/tag/libmpv-2026-11-03-46787be250)) :
   - archive `mpv-dev-lgpl-x86_64-20261103-git-46787be250.7z` (variante LGPL, pas `v3`) ;
   - SHA256 `ce2563d352aac81c2e6e9b2b63e846ec847f4bdabdec74fb14c5b29049c161d7` ;
   - avec 7-Zip, copie `libmpv-2.dll` dans `desktop\src-tauri\lib\`.

   L'installateur NSIS embarque cette DLL : une appli installée n'a rien d'autre
   à copier à côté de l'exe. Ce téléchargement sert au développement local.

   Si Windows refuse de charger la DLL (message qui parle de `vulkan-1.dll`),
   c'est un problème connu de certains builds récents : mets à jour le pilote
   de ta carte graphique (il fournit le chargeur Vulkan). Pour changer de
   build : télécharge la nouvelle archive LGPL chez zhongfly/mpv-winbuild,
   vérifie son SHA256, publie une release miroir dans ce dépôt (prerelease,
   `--latest=false`, tag qui ne commence pas par `v`), puis change ensemble
   le tag, l'archive et le SHA256 dans l'action CI et dans ce fichier.

## Lancer

Page de test locale (`MODERNIPTV_BENCH=1`), ou le site si `site.json` le permet :

```powershell
cd desktop
pnpm install --ignore-workspace   # desktop/ n'est pas dans le workspace pnpm
pnpm run setup                    # génère les icônes (une fois)
pnpm tauri dev                    # la première compilation Rust est longue
```

## Tester

1. **Start (separate mpv window)** : mpv ouvre sa propre fenêtre. C'est le test
   le plus simple : il valide le décodage et le réseau même si l'intégration
   échoue.
2. **Start (embedded video)** : mpv dessine dans la fenêtre de l'appli, la page
   laisse un rectangle transparent. C'est ce qu'il faut valider.
3. Colle une URL de flux de ton fournisseur, **Load**. Essaie :
   - un film en H.264 + AC3 (ton Spider-Man, sans son dans le navigateur) ;
   - une série en HEVC + E-AC3 (ton Daredevil, illisible dans le navigateur) ;
   - une chaîne live (HLS ou `.ts`) ;
   - la reprise ("Start at" à 600 s), le seek, le changement de piste audio.
4. **Copy report**, colle le résultat dans la conversation. Il contient les
   versions, les codecs vus par mpv, le décodage matériel utilisé, les images
   perdues et les dernières lignes du journal. Les URL y sont réduites à leur
   hôte : ni identifiants ni chemin.

Si le mode intégré ne montre pas la vidéo ou cache l'interface, dis-le moi avec
le rapport : le mode "fenêtre séparée" continue de fonctionner.

## Tests de la couche moteur

```bash
cd desktop
bash scripts/make-fixtures.sh fixtures      # a besoin de ffmpeg
cd mpv-engine
MPV_LIB=/chemin/libmpv.so.2 MPV_FIXTURES=../fixtures cargo test -- --test-threads=1
cargo test -- --ignored                     # test lourd : 4K HEVC en logiciel
```

Sous Windows, les tests de la couche moteur ne sont pas nécessaires.

## Publier une version

La version de l'appli est le champ `version` de `[package]` dans
`src-tauri/Cargo.toml`. `tauri.conf.json` ne la répète pas : si ce champ
est absent, Tauri v2 prend la version de `Cargo.toml`.

1. Change cette version, puis fais arriver le commit sur `main`.
2. Pousse le tag `v` suivi de cette version (`v0.0.1` pour `0.0.1`) sur un
   commit de `main`. Le workflow refuse le tag si le commit n'est pas un
   ancêtre de `origin/main`, ou si le tag ne correspond pas à `Cargo.toml`.
3. Le workflow `.github/workflows/desktop-release.yml` construit
   l'installateur NSIS et ouvre la release. Les notes contiennent le nom
   du fichier et son SHA256. Un fichier `<installeur>.sha256` est aussi
   joint.

## Licence de libmpv

Livre une compilation **LGPL** de `libmpv-2.dll` dans `lib`, à côté de
l'exécutable (liaison dynamique, jamais statique), avec la mention de la
licence. L'installateur NSIS la place dans ce dossier, celui que l'appli
cherche au démarrage (`resource_dir()/lib`). Les builds "GPL" de mpv ne
conviennent pas à une distribution.
