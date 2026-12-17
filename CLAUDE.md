# CLAUDE.md

## Projet

Lecteur IPTV (Xtream) en monorepo pnpm + Turborepo.

- `apps/web` : app Next.js (dev sur le port 3001).
- `packages/db` : Prisma sur PostgreSQL. Le schéma est dans `prisma/schema/`, les migrations dans `prisma/migrations/`. Le client généré (`prisma/generated`) n'est pas versionné.
- `packages/auth` : Better Auth.
- `packages/env` : validation des variables d'environnement avec `@t3-oss/env-core` (`src/server.ts`). Une variable manquante ou invalide fait échouer le démarrage.
- `packages/config` : configuration partagée.

## Commandes

- `pnpm install` puis `pnpm db:generate` pour générer le client Prisma.
- `pnpm check` : Biome sur `apps/web/src`.
- `pnpm check-types` : vérification TypeScript.
- `pnpm test` : tests de `apps/web`.
- `pnpm dev` : serveur de dev.
- Après une modification du schéma Prisma : `pnpm db:migrate` pour créer la migration, puis `pnpm db:generate`. N'utilise jamais `db:push` sur une base qui n'est pas locale et jetable.

Tu peux lancer `pnpm check`, `pnpm check-types` et `pnpm test` pour vérifier ton travail. Lance `pnpm install` et les scripts `db:*` uniquement si on te le demande. Avant un merge sur `main`, signale les vérifications qui n'ont pas été lancées.

## Discipline de scope

N'installe et ne télécharge jamais rien (paquet, dépendance, outil, fichier) sans demande ou accord explicite. Tu peux exécuter les commandes utiles à la tâche demandée (lecture, recherche, tests, vérification). N'effectue une autre action (modification, création ou suppression de fichier, commit, push) que si elle est demandée explicitement, sauf le push, le merge hors de `main` et l'ouverture d'une PR (voir Git). Une question reste une question : réponds sans agir. N'anticipe pas une action qui n'a pas été demandée, même si elle te semble utile.

Ne lis, n'ouvre, ne modifie et n'analyse jamais de fichiers ou données sensibles (`.env`, bases de données, secrets, clés privées, tokens, identifiants), même sur demande explicite, sauf si le "CODE ROUGE" est invoqué. Dans ce cas, ouvre uniquement ce qui est nommé, pour cette demande seulement. Ne lis pas non plus les variables d'environnement de la session (`env`, `printenv`) pour en afficher les valeurs.

## Conventions de code

- ESM obligatoire en JavaScript/TypeScript. Jamais de `require()` ni de syntaxe CommonJS.
- `pnpm` uniquement pour les paquets JavaScript/TypeScript. `uv` pour Python.
- Avant toute tâche qui écrit du code, charge `.agents/skills/code-simplifier/SKILL.md` et applique-le.

## Git

- Commits au format conventional commits.
- Pas de lignes `Co-Authored-By` ni `Claude-Session` dans les messages de commit.
- Travaille sur ta propre branche. Tu peux pousser cette branche et ouvrir une PR.
- Tu peux pousser et merger librement sur les branches autres que `main`. Ne pousse et ne merge jamais sur `main` sans autorisation explicite.

## Rédaction

- Aucun em dash (caractère Unicode U+2014), dans aucun format : texte, code, commentaires, HTML, messages de commit, descriptions de PR.
- Jamais de tableau récapitulatif qui répète ce qui est déjà écrit en prose.
- Si on te demande "unslop", charge `.agents/skills/unslop/SKILL.md` et applique-le rigoureusement pour le reste de la session.
- Si une réponse est imprécise ou non vérifiée, attends-toi à être corrigé. Quand on te dit que tu as tort, vérifie d'abord, puis défends ta position si elle est juste.
- Pose des questions quand c'est nécessaire, avec l'outil prévu à cet effet s'il existe.
