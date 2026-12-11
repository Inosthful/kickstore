# KickStore

Projet du TP « Coordination Front / Back ». C'est un mini site de sneakers façon StockX : on choisit sa pointure, on remplit son panier et on valide sa commande, avec un stock vérifié par le serveur. Depuis la séquence 4, chaque paire est un vrai modèle 3D qu'on peut faire tourner (three.js), avec les prix et coloris relevés sur StockX.

Le site est en ligne sur **https://kickstore-ynov.vercel.app** (doc Swagger du contrat sur [/docs](https://kickstore-ynov.vercel.app/docs)).

Le compte-rendu (user stories, points de synchro, DoD, MoSCoW) est dans [docs/compte-rendu.md](docs/compte-rendu.md) et le board du sprint est ici : [KickStore · coordination Front / Back](https://github.com/users/Inosthful/projects/2).

## Organisation

C'est un mono-repo (workspaces npm) :

```
openapi.yaml         le contrat d'API, écrit avant le code
api/                 API Express en TypeScript, Prisma sur PostgreSQL
client/              front Vue 3 + Vite, viewer three.js dans client/src/three
client/public/models les 15 modèles 3D (glb compressés) et leurs vignettes
client/tools/        script d'ajout d'un modèle (optimisation + crédit)
shared/types/        types TypeScript générés depuis le contrat, utilisés par l'api et le client
.github/workflows/   CI (contrat, lint, tests, couverture, e2e) et CD (images Docker)
docker-compose.yml   api + client, et le mock Prism en option
docs/                compte-rendu du TP
AGENTS.md            consignes pour travailler sur le repo (agent de code ou nouveau développeur)
```

Le front et le back ne se parlent qu'à travers le contrat. `npm run types` régénère `shared/types` depuis `openapi.yaml`, et l'api comme le client typent leurs réponses avec ces types : si le contrat change sans qu'un des deux côtés suive, il ne compile plus. La CI vérifie aussi que les types partagés sont à jour avec le contrat.

## Lancer le projet

Le plus simple, avec Docker :

```bash
docker compose up --build
```

Le client est sur http://localhost:8080 et l'api sur http://localhost:3000 (la doc Swagger du contrat est sur `/docs`). Postgres tourne dans un conteneur à côté, et la base est remise aux données de démo à chaque démarrage de l'api.

Sans Docker pour l'api et le front, il faut quand même un Postgres sur le port 5432 (`docker compose up -d db` en lance un, avec les identifiants de `api/.env.example`). Puis on installe tout depuis la racine :

```bash
npm install
cp api/.env.example api/.env
cp client/.env.example client/.env
npm run db:push -w api
npm run db:seed -w api
```

Puis dans deux terminaux :

```bash
npm run dev:api
```

```bash
npm run dev:client
```

La base de démo contient un compte client : `demo@kickstore.fr`, mot de passe `kickstore`. On peut aussi en créer un sur `/inscription`.

## Mise en ligne

Le front et l'api sont déployés ensemble sur Vercel, dans un seul projet décrit par `vercel.json` :

- le front est le build Vite, servi en fichiers statiques ;
- l'api tourne comme une fonction Node (`api/src/index.ts` exporte l'app Express), et Vercel lui envoie `/api`, `/docs` et `/openapi.yaml` ;
- la base est un Postgres Neon ajouté depuis le Marketplace Vercel, qui fournit `DATABASE_URL`. Le build de l'api applique le schéma avec `prisma db push`.

Comme tout est servi depuis le même domaine, le front appelle l'api en relatif (`VITE_API_URL` vide) : pas de CORS en production, et le cookie de session reste un cookie du même site, sans avoir besoin de `SameSite=None`. Sur Vercel, `NODE_ENV=production` rend les cookies `Secure`, et l'api fait confiance au proxy pour lire l'IP du client (utile pour la limite de tentatives de connexion). Les en-têtes `X-Frame-Options`, `nosniff` et `Referrer-Policy` sont posés par `vercel.json`, la CSP est déjà dans le `index.html` du build.

Le projet Vercel est relié au repo : chaque merge sur `main` (donc après une CI verte, la branche est protégée) part en production, et chaque pull request a sa preview.

Pour remettre les données de démo en ligne : `vercel env pull`, puis `npm run db:seed -w api` avec cette `DATABASE_URL`.

## Travailler sans le back (mock Prism)

Le front peut tourner sur un mock généré depuis le contrat, sans lancer le back. Dans deux terminaux :

```bash
npm run mock
```

```bash
npm run dev:mock -w client
```

Sur le mock, ajouter `?prefer=409` (ou `?prefer=400`) à l'URL de la page de commande force la réponse d'erreur correspondante. Pour revenir sur le vrai back, il suffit de relancer `npm run dev:client`. Codes promo de la base de démo : `KICK10` (-10 %) et `ETE20` (expiré). Le détail de la bascule est dans la section 8 du compte-rendu.

## Modèles 3D

Les paires viennent de Sketchfab, en licence Creative Commons Attribution (l'auteur est cité sur la fiche de chaque paire et dans la réponse de l'API, champ `model`). Pour ajouter une paire :

1. télécharger le modèle sur Sketchfab au format glTF (il faut un compte) et dézipper ;
2. `npm run model:add <dossier> <slug>` : conversion des matériaux en metal/roughness (three.js ne lit plus l'extension specular/glossiness de Sketchfab), compression Draco, textures WebP 2048, écriture de `client/public/models/<slug>.glb` et du crédit dans `credits.json` ;
3. en dev, ouvrir `http://localhost:5173/lab?model=<slug>` pour vérifier le cadrage, puis `/lab?thumbs=1` pour rendre les vignettes WebP (une scène WebGL rend chaque paire, le serveur Vite écrit les fichiers) ;
4. ajouter la paire dans `api/prisma/seed.ts` avec ses infos StockX.

Le viewer oriente chaque modèle tout seul (axe long sur X, col à l'arrière, posé au sol) parce que les fichiers Sketchfab arrivent dans tous les sens, parfois avec les deux chaussures de la paire.

## Sécurité

**Comptes.** Le mot de passe est hashé avec scrypt (sel aléatoire, module `crypto` de Node) et n'est jamais renvoyé par l'api. Une connexion ratée renvoie le même message et prend le même temps, que l'email existe ou pas, pour ne pas révéler qui a un compte. Après 5 essais ratés en 15 minutes depuis la même IP, l'api répond 429.

**Session.** À la connexion, le serveur tire un jeton aléatoire et le pose dans un cookie `httpOnly` (le JavaScript de la page ne peut pas le lire, donc une faille XSS ne peut pas le voler), `SameSite=Lax`, `Secure` en production, valable 7 jours. En base on ne garde que son hash SHA-256 : une fuite de la table ne donne pas de sessions utilisables. La déconnexion supprime la session côté serveur. La page « Mon compte » affiche les infos du client et ses commandes, qui sont rattachées au compte par le serveur à partir de la session, jamais à partir de ce qu'envoie le front.

**SOP et CORS.** Par défaut le navigateur empêche une page de lire une réponse venant d'une autre origine (Same-Origin Policy). En local le front (5173) et l'api (3000) sont deux origines, donc l'api autorise en CORS uniquement l'URL du front (`FRONT_URL`), avec `credentials` pour que le cookie passe. Une page d'un autre site n'est pas autorisée et ne peut pas lire les réponses.

**CSRF.** `SameSite=Lax` empêche déjà le navigateur d'envoyer le cookie sur un POST lancé depuis un autre site. En plus, toutes les requêtes POST demandent un jeton (double submit) : `GET /api/auth/csrf` pose un cookie `httpOnly` et renvoie la même valeur, le client la remet dans l'en-tête `X-CSRF-Token`, et l'api répond 403 si les deux ne correspondent pas. Un site pirate peut faire envoyer le cookie mais ne peut pas lire la valeur pour construire l'en-tête.

**XSS.** Vue échappe tout ce qui est affiché avec `{{ }}`, `v-html` est interdit par ESLint et les entrées sont validées par zod côté api. Un test e2e s'inscrit avec un prénom qui contient `<img src=x onerror=...>` et vérifie qu'il s'affiche comme du texte, sans exécuter le script.

**CSP.** La Content-Security-Policy est ajoutée dans `index.html` au moment du build (plugin dans `client/vite.config.ts`), comme ça elle suit le front partout (nginx, Vercel) et contient l'URL de l'api connue à ce moment-là. Seuls les scripts du site sont autorisés, plus `'wasm-unsafe-eval'` parce que le décodeur Draco des modèles 3D est du WebAssembly lancé dans un worker `blob:`. Les tests e2e tournent sur le build de prod et échouent si la console signale une violation de CSP.

**En-têtes.** Côté api, helmet ajoute sa propre CSP, `X-Content-Type-Options`, HSTS et retire `X-Powered-By`. Côté client, nginx ajoute `X-Frame-Options: DENY` (pas d'affichage du site dans une iframe), `nosniff` et une `Referrer-Policy`.

**Où sont les tests.**

| Sujet | Test |
| --- | --- |
| Mot de passe, session, limite de tentatives | `api/tests/integration/auth.test.ts` (blocs `inscription`, `connexion`, `session`) |
| CSRF | `api/tests/integration/auth.test.ts` (bloc `protection CSRF`) et `client/tests/unit/client.test.ts` |
| CORS et en-têtes | `api/tests/integration/auth.test.ts` (bloc `en-têtes de sécurité`) |
| Commandes visibles seulement par leur client | `api/tests/integration/auth.test.ts` (bloc `commandes du compte`) |
| XSS | `client/tests/e2e/compte.spec.ts` (test « prénom piégé ») et la règle `vue/no-v-html` de `eslint.config.mjs` |
| CSP | `client/tests/e2e/helpers.ts` : tous les e2e échouent sur une violation de CSP |

Reste à faire : `npm audit` signale des failles dans le CLI Prisma (dépendances de `@prisma/config`), qui ne sert qu'à préparer la base. La correction demande de passer à Prisma 7.

## Tests et qualité

```bash
npm test                    # tests unitaires et d'intégration de l'api, tests unitaires du client
npm run coverage -w api     # avec la couverture (80 % minimum, sinon ça échoue)
npm run coverage -w client
npm run test:int -w client  # client contre le mock Prism, lancé tout seul
npm run test:e2e -w client  # parcours d'achat dans Chromium (Playwright)
npm run lint
npm run format
```

Côté api, `tests/unit` teste les fonctions seules (fusion des lignes du panier, calcul de la remise, validation zod, mise en forme d'un produit) et `tests/integration` passe par les routes avec supertest sur une base Postgres à part (`kickstore_test`, ou `TEST_DATABASE_URL`) : réponses 201 / 400 / 409, transaction annulée si une seule paire manque, trois commandes simultanées sur la dernière paire dont une seule passe, codes promo.

Côté client, `tests/unit` couvre le panier (`useCart`), la session (`useAuth`), le client HTTP (cookies, jeton CSRF) et les composants avec Vue Test Utils. `tests/integration` appelle le mock Prism généré depuis le contrat, donc si le front attend autre chose que ce que décrit `openapi.yaml`, ça casse. Les tests e2e (`tests/e2e`) démarrent la vraie api sur la base `kickstore_e2e` (ou `E2E_DATABASE_URL`) remise à zéro par le seed et le build de prod du front, puis font les parcours complets : choix de la pointure, panier, code promo, commande, inscription, connexion, commandes du compte et déconnexion. Les vues et le rendu 3D sont exclus de la couverture unitaire puisque ce sont eux que les e2e vérifient.

La CI (`.github/workflows/ci.yml`) lance pour l'api et pour le client le lint, Prettier, les types, les tests avec la couverture, puis le job E2E une fois les deux verts.

On travaille en GitHub Flow : une branche `feature/...` par US, une pull request vers `main`, et on merge en squash seulement quand la CI est verte. Une fois sur `main`, la CD construit les images Docker de l'api et du client et les publie sur le registre GitHub (`ghcr.io/inosthful/kickstore-api` et `kickstore-client`).
