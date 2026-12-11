# AGENTS.md

Consignes pour un agent de code (ou un nouveau développeur) qui travaille sur KickStore. Le README explique le projet, ce fichier explique comment y toucher sans rien casser.

## Le projet en bref

Mono-repo npm avec trois workspaces :

- `api/` : Express 5 + Prisma (PostgreSQL), en TypeScript, lancé avec tsx
- `client/` : Vue 3 + Vite, viewer 3D three.js dans `client/src/three`
- `shared/types/` : types générés depuis `openapi.yaml`, importés par l'api et le client via `@kickstore/shared/types`

`openapi.yaml` à la racine est le contrat entre le front et le back. Il est écrit avant le code et fait foi.

## Commandes

Tout se lance depuis la racine :

```bash
npm install
npm run dev:api              # api sur :3000 (copier api/.env.example en api/.env avant)
npm run dev:client           # front sur :5173
npm test                     # tests api + tests unitaires client
npm run coverage -w api      # échoue sous 80 %
npm run coverage -w client
npm run test:int -w client   # client contre le mock Prism
npm run test:e2e -w client   # Playwright, démarre l'api et le build du front tout seul
npm run lint
npm run format
npm run lint:contract
npm run types                # régénère shared/types depuis openapi.yaml
```

Base locale : un Postgres sur le port 5432 (`docker compose up -d db`), puis `npm run db:push -w api` et `npm run db:seed -w api`. Les tests utilisent les bases `kickstore_test` et `kickstore_e2e` sur le même serveur (le conteneur `db` les crée au premier démarrage), ou `TEST_DATABASE_URL` / `E2E_DATABASE_URL`. Le seed crée le compte `demo@kickstore.fr` / `kickstore` et les codes promo `KICK10` et `ETE20` (expiré).

## Façon de travailler

1. **Contrat d'abord.** Une route nouvelle ou modifiée se décrit d'abord dans `openapi.yaml`, puis `npm run types`. La CI échoue si `shared/types` n'est pas à jour avec le contrat. Ne jamais éditer `shared/types/api.d.ts` à la main.
2. **Tests avant le code** quand c'est possible : un test unitaire pour une fonction seule, un test d'intégration (supertest côté api, Prism côté client) pour une route, un e2e seulement pour un parcours utilisateur important.
3. **GitHub Flow.** Une branche `feature/...` ou `fix/...` par sujet, une pull request vers `main`, merge en squash quand la CI est verte. On garde les branches après le merge.
4. **Commits** courts, en français, qui disent ce qui a été fait (`api : comptes et sessions`, `client : page compte`). Pas de ligne `Co-Authored-By`.

## Conventions de code

- Prettier décide de la mise en forme (pas de point-virgule, guillemets simples, 120 colonnes) et ESLint doit passer sans avertissement.
- Peu de commentaires : seulement pour expliquer un choix qui ne se voit pas dans le code.
- Les montants sont toujours en centimes (entiers). Les prix et remises sont calculés par le serveur, le front ne fait qu'afficher.
- Côté api, une route valide son entrée avec un schéma zod de `api/src/schemas.ts` via `parse()`, la logique est dans `services/`, et les erreurs sont des `HttpError` qui donnent `{ code, message }` comme le décrit le contrat.
- Côté client, tous les appels passent par `client/src/api/client.ts`. Ne pas appeler `fetch` ailleurs : c'est lui qui envoie les cookies et le jeton CSRF.
- L'état partagé (panier, session) est dans des composables au niveau module (`useCart`, `useAuth`), pas de store externe.

## Sécurité, à ne pas casser

- Tout POST vers l'api exige l'en-tête `X-CSRF-Token` (middleware `csrfProtection` dans `api/src/session.ts`). Une nouvelle route POST n'a rien à faire de plus, mais doit déclarer `security: [csrf: []]` et la réponse 403 dans le contrat.
- L'utilisateur vient toujours de la session (`req.user`), jamais d'un id envoyé par le front. Une route réservée aux clients connectés utilise `requireUser`.
- Ne jamais renvoyer `passwordHash` : passer par `toUser()`.
- Pas de `v-html` (règle ESLint). Afficher les données avec `{{ }}`.
- La CSP est générée au build dans `client/vite.config.ts`. Un nouveau domaine externe (polices, images, api) doit y être ajouté, sinon les e2e échouent sur la violation de CSP.
- Ne pas commiter de `.env`.

## Pièges connus

- Les modèles 3D de `client/public/models` sont générés par `npm run model:add` (Draco + WebP) : ne pas les modifier à la main, et garder le crédit de l'auteur (licence CC-BY).
- Les e2e tournent sur les ports 3001 et 5174 avec leur propre base, pour ne pas tomber sur un serveur de dev déjà lancé.
- Prisma refuse `db push --force-reset` lancé par un agent. Inutile ici : `db push` crée ce qui manque, et le seed comme les tests vident eux-mêmes les tables.
- Si le chemin du dossier contient un `:`, `npm run` ne trouve plus les binaires (le `:` sépare les entrées du PATH) : appeler `node_modules/.bin/...` directement, ou travailler dans un dossier sans `:`.
