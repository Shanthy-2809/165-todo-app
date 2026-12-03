# 01 — Architecture du backend

Ce document décrit le backend **tel qu'il est livré** (MySQL + Sequelize). Il explique où se trouve chaque chose et dans quel ordre le code s'exécute. Il ne contient pas la migration.

Ordre de lecture conseillé :

1. Ce document (vue d'ensemble, démarrage, connexion à la base)
2. [02 — Parcours d'une requête](./02-parcours-requete.md)
3. [03 — Sequelize et Mongoose](./03-sequelize-vs-mongoose.md)

## 1. Les trois morceaux de l'application

```mermaid
flowchart LR
    N["Navigateur<br/>Frontend Vue 3"] -- "HTTP + JSON<br/>/api/..." --> E["Backend<br/>Node.js + Express"]
    E -- "SQL via Sequelize" --> M[("MySQL<br/>db_todoapp")]
```

- Le **frontend** (dossier `frontend/`) affiche les pages. Il ne parle jamais à la base de données.
- Le **backend** (dossier `backend/`) reçoit des requêtes HTTP, vérifie qui appelle, lit ou écrit dans la base, puis répond en JSON.
- La **base de données** tourne dans un container Docker (voir `README-DOCKER.md`).

Le frontend ne connaît que les adresses de l'API (`/api/user`, `/api/auth`, `/api/todo`) et la forme des réponses JSON. Tant que ces deux choses ne changent pas, il ne voit pas quelle base de données est utilisée derrière.

## 2. MVC appliqué à une API

MVC signifie *Model – View – Controller*. C'est une façon de ranger le code selon son rôle.

| Rôle | Question à laquelle il répond | Dans ce projet |
| --- | --- | --- |
| **Model** | À quoi ressemblent les données et comment les lire/écrire ? | `backend/models/` |
| **View** | Que voit l'utilisateur ? | Le JSON renvoyé par l'API, affiché par le frontend Vue |
| **Controller** | Que faire quand telle requête arrive ? | `backend/controllers/` |

Dans une API, il n'y a pas de page HTML fabriquée par le backend. La « vue » est la réponse JSON. C'est le frontend qui la transforme en écran.

Deux rôles s'ajoutent au MVC dans une application Express :

| Rôle | Question | Dans ce projet |
| --- | --- | --- |
| **Route** | Quelle fonction appeler pour telle URL et telle méthode HTTP ? | `backend/routes/` |
| **Middleware** | Que vérifier avant d'arriver au contrôleur ? | `backend/middlewares/` |

## 3. Carte des dossiers

```text
backend/
├── app.js                  Point d'entrée : crée l'application et la démarre
├── .env                    Variables d'environnement (non versionné, à créer depuis .env.example)
├── config/
│   └── database.js         Connexion à la base de données
├── models/
│   ├── index.js            initModels() : crée tous les modèles
│   ├── user.model.js       Forme d'un utilisateur
│   └── todo.model.js       Forme d'une tâche
├── routes/
│   ├── index.js            Assemble les routes sous /api/...
│   ├── auth.api.js         POST /api/auth
│   ├── user.api.js         /api/user
│   ├── todo.api.js         /api/todo
│   └── test.api.js         Uniquement en mode test
├── middlewares/
│   ├── index.js
│   └── auth.js             Vérifie le token JWT
├── controllers/
│   ├── index.js
│   ├── auth.controller.js  Connexion
│   ├── user.controller.js  Compte utilisateur
│   └── todo.controller.js  Tâches
├── utils/
│   └── clean-user.js       Retire le mot de passe avant d'envoyer un utilisateur
└── tests/
    └── setup.js            Préparation de la base pour les tests
```

Les fichiers `index.js` ne contiennent pas de logique. Ils regroupent les fichiers du dossier pour qu'on puisse écrire `require('../controllers')` au lieu d'un chemin par fichier.

<div class="page"></div>

## 4. Ce qui se passe au démarrage

La commande `npm run dev` lance `node app.js`. Voici les étapes, dans l'ordre du fichier `backend/app.js`.

```mermaid
sequenceDiagram
    participant A as app.js
    participant C as config/database.js
    participant M as models/index.js
    participant DB as MySQL

    A->>A: process.loadEnvFile('.env')
    A->>A: JWT_SECRET présent ? sinon arrêt
    A->>C: require('./config/database')
    C->>C: new Sequelize(DB_URL)
    A->>A: createApp() : Express + middlewares + routes
    A->>DB: db.authenticate()
    A->>M: initModels(db)
    M-->>A: { User, Todo }
    A->>A: app.locals.models = { User, Todo }
    A->>DB: db.sync()
    A->>A: app.listen(PORT)
```

| Étape | Code | Rôle |
| --- | --- | --- |
| 1 | `process.loadEnvFile(...)` | Charge le fichier `backend/.env` dans `process.env`. Fonction intégrée à Node.js, d'où la version minimale demandée dans `package.json`. |
| 2 | Contrôle de `JWT_SECRET` | Sans secret, impossible de signer les tokens de connexion. L'application refuse de démarrer. |
| 3 | `require('./config/database')` | Crée l'objet de connexion (voir chapitre 5). |
| 4 | `createApp()` | Crée l'application Express et empile les middlewares globaux, puis les routes (voir chapitre 6). |
| 5 | `db.authenticate()` | Teste réellement la connexion. Si MySQL ne répond pas, l'erreur apparaît ici. |
| 6 | `initModels(db)` | Appelle chaque fichier de `models/` pour créer les modèles `User` et `Todo`. |
| 7 | `app.locals.models = models` | Range les modèles dans l'application. Les contrôleurs les récupèrent avec `req.app.locals.models`. |
| 8 | `db.sync()` | Crée les tables manquantes dans MySQL à partir des modèles. |
| 9 | `app.listen(port)` | Le serveur commence à écouter les requêtes. |

À retenir : les contrôleurs n'importent jamais les modèles directement. Ils passent toujours par `req.app.locals.models`. C'est le seul point de passage entre « la base » et « le code métier ».

## 5. La connexion à la base de données

Fichier : `backend/config/database.js`.

```js
sequelize = new Sequelize(process.env.DB_URL, {
  dialect: 'mysql',
  logging: false,
  pool: { max: 5, min: 0, acquire: 30000, idle: 10000 },
  define: { timestamps: false },
  retry: { ... }
});
```

| Élément | Explication |
| --- | --- |
| `DB_URL` | Adresse complète de la base, lue dans `backend/.env`. Forme : `mysql://utilisateur:motdepasse@hôte:port/base`. |
| `dialect` | Indique à Sequelize quel SQL produire (MySQL ici). |
| `logging: false` | N'affiche pas les requêtes SQL dans la console. Mettre `console.log` à la place permet de **voir le SQL généré**, très utile pour comprendre. |
| `pool` | Garde quelques connexions ouvertes et les réutilise, au lieu d'en ouvrir une par requête. |
| `define.timestamps: false` | N'ajoute pas les colonnes `createdAt` et `updatedAt`. |
| `retry` | Relance la requête en cas de blocage (*deadlock*) MySQL. |

Le fichier exporte un seul objet : `sequelize`. C'est lui que `app.js` reçoit sous le nom `db`.

### Le cas particulier du mode test

Quand `NODE_ENV` vaut `test`, le même fichier crée une base **SQLite en mémoire** au lieu de se connecter à MySQL. Elle est vide à chaque lancement et ne demande aucune installation. C'est aussi dans ce mode que la route `POST /test/reset` (fichier `routes/test.api.js`) est activée.

Les modèles tiennent compte de ce cas : `todo.model.js` vérifie `sequelize.getDialect()` avant de déclarer l'index `FULLTEXT`, qui n'existe que dans MySQL.


## 6. Ce que `createApp()` empile

Express traite une requête en la faisant passer dans une suite de fonctions, **dans l'ordre où elles ont été déclarées**. La première qui répond arrête la chaîne.

| Ordre | Déclaration | Effet |
| --- | --- | --- |
| 1 | `helmet(...)` | Ajoute des en-têtes HTTP de sécurité. |
| 2 | `express.static('../frontend/dist')` | Sert les fichiers du frontend compilé. |
| 3 | `express.json()` | Transforme le corps JSON de la requête en objet `req.body`. |
| 4 | `router` | Toutes les routes `/api/...` (voir document 02). |
| 5 | `/test` | Seulement si `NODE_ENV === 'test'`. |
| 6 | `app.use('/api', ...)` | Route `/api/...` inconnue : réponse `404` en JSON. |
| 7 | `app.get('/{*splat}', ...)` | Toute autre adresse : renvoie la page du frontend. |
| 8 | Gestionnaire d'erreurs (4 paramètres) | Reçoit les erreurs non attrapées et répond `400` ou `500`. |

<div class="page"></div>

## 7. Les modèles

Un modèle décrit une table : ses colonnes, leurs types, leurs contraintes.

### `user.model.js` → table `users`

| Champ | Type | Contrainte |
| --- | --- | --- |
| `id` | entier | Ajouté automatiquement par Sequelize, clé primaire auto-incrémentée |
| `email` | `STRING` | Obligatoire, unique, format e-mail validé |
| `password` | `STRING` | Obligatoire (contient le hash, jamais le mot de passe en clair) |
| `name`, `address`, `location` | `STRING` | Facultatifs |
| `zip` | `INTEGER` | Facultatif |

### `todo.model.js` → table `todos`

| Champ | Type | Contrainte |
| --- | --- | --- |
| `id` | entier | Ajouté automatiquement par Sequelize |
| `text` | `TEXT('long')` | Obligatoire. Contient du HTML produit par l'éditeur du frontend |
| `date` | `DATEONLY` | Facultatif. Une date sans heure |
| `completed` | `BOOLEAN` | Obligatoire |
| `user_id` | `INTEGER` | Obligatoire. Clé étrangère vers `users.id`, avec `onDelete: 'CASCADE'` |

Deux éléments du modèle `Todo` méritent une attention particulière, parce qu'ils reposent sur des mécanismes de MySQL :

- la **clé étrangère** `user_id` avec suppression en cascade ;
- l'**index `FULLTEXT`** nommé `text_idx` sur le champ `text`, utilisé par la recherche.

<div class="page"></div>

## 8. Pour vérifier votre compréhension

Répondez sans exécuter le code, puis vérifiez.

1. Dans quel fichier faut-il regarder pour savoir quelle fonction traite `DELETE /api/user` ?
2. Que se passe-t-il au démarrage si le container MySQL est arrêté ? À quelle étape du tableau du chapitre 4 ?
3. Pourquoi les contrôleurs écrivent-ils `req.app.locals.models` plutôt que `require('../models/todo.model')` ?
4. Quelle table et quelles colonnes `db.sync()` crée-t-il pour le modèle `Todo` ? Vérifiez avec un client MySQL.
5. Listez tous les fichiers du backend qui contiennent le mot `sequelize` (majuscule ou minuscule). Pour chacun, dites en une phrase à quoi il sert.
