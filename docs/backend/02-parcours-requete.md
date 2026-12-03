# 02 — Parcours d'une requête

Ce document suit une requête du début à la fin dans le backend **tel qu'il est livré** (MySQL + Sequelize). Lisez d'abord [01 — Architecture](./01-architecture.md).

## 1. Exemple suivi : cocher une tâche

L'utilisateur coche la tâche n° 6 dans l'interface. Le frontend envoie :

```http
PATCH /api/todo/6
Authorization: Bearer eyJhbGciOi...
Content-Type: application/json

{ "completed": true }
```

```mermaid
sequenceDiagram
    participant F as Frontend
    participant R as routes/
    participant MW as middlewares/auth.js
    participant C as todo.controller.js
    participant MO as Modèle Todo
    participant DB as MySQL

    F->>R: PATCH /api/todo/6 + token
    R->>MW: authenticateToken
    MW->>MW: vérifie le token, req.sub = id utilisateur
    MW->>C: next() → editTodo
    C->>MO: Todo.findOne({ where: { id, user_id } })
    MO->>DB: SELECT ... WHERE id = 6 AND user_id = 1
    DB-->>MO: 1 ligne
    C->>MO: todo.save()
    MO->>DB: UPDATE todos SET completed = 1 WHERE id = 6
    C-->>F: 200 + JSON de la tâche
```

### Étape 1 — `app.js` : la requête entre

`express.json()` lit le corps et crée `req.body = { completed: true }`. Puis la requête arrive au routeur.

### Étape 2 — `routes/index.js` : aiguillage par préfixe

```js
router.use('/api/todo', todoApi);
```

L'adresse commence par `/api/todo`, donc la suite est confiée à `routes/todo.api.js`.

<div class="page"></div>

### Étape 3 — `routes/todo.api.js` : aiguillage par méthode

```js
router.patch('/:id', authenticateToken, editTodo);
```

Cette ligne se lit : « pour un `PATCH` sur `/quelque-chose`, exécuter d'abord `authenticateToken`, puis `editTodo` ».

`:id` est un paramètre d'URL. Ici `req.params.id` vaut `"6"`. Attention, c'est une **chaîne de caractères**, pas un nombre.

### Étape 4 — `middlewares/auth.js` : qui appelle ?

Le middleware :

1. lit l'en-tête `Authorization` et vérifie qu'il a la forme `Bearer <token>` ;
2. vérifie la signature et la date d'expiration du token avec `JWT_SECRET` ;
3. range l'identifiant de l'utilisateur dans `req.sub` ;
4. appelle `next()` pour passer à la fonction suivante.

Si le token manque ou n'est pas valide, il répond `401` et le contrôleur n'est **jamais** appelé.

`req.sub` est la seule source fiable pour savoir qui appelle. Il vient du token signé par le serveur, pas d'une valeur envoyée par le navigateur.

### Étape 5 — `controllers/todo.controller.js` : `editTodo`

```js
const { Todo } = req.app.locals.models;
const data = req.body;

const todo = await Todo.findOne({ where: { id: req.params.id, user_id: req.sub } });
if (!todo) {
  return res.status(404).json({ message: 'Tâche introuvable' });
}

if (data.completed !== undefined) todo.completed = Boolean(data.completed);
if (data.text) todo.text = data.text;
if (data.date) todo.date = data.date;

await todo.save();
return res.status(200).json(todo);
```

<div class="page"></div>

Ligne par ligne :

| Code | Ce qu'il fait |
| --- | --- |
| `req.app.locals.models` | Récupère le modèle `Todo` créé au démarrage. |
| `findOne({ where: { id, user_id } })` | Cherche **une** tâche qui a cet identifiant **et** qui appartient à l'utilisateur connecté. |
| `if (!todo)` | Rien trouvé : la tâche n'existe pas ou appartient à quelqu'un d'autre. Réponse `404`. |
| `if (data.completed !== undefined)` | Ne modifie que les champs réellement envoyés. |
| `todo.save()` | Écrit les changements dans la base. |
| `res.status(200).json(todo)` | Répond avec la tâche à jour. |

La condition `user_id: req.sub` dans le `where` est une règle de sécurité. Sans elle, n'importe quel utilisateur connecté pourrait modifier la tâche d'un autre en devinant son numéro.

### Étape 6 — le modèle et la base

`Todo.findOne(...)` et `todo.save()` ne contiennent pas de SQL. Sequelize le fabrique. Pour le voir, remplacez temporairement `logging: false` par `logging: console.log` dans `config/database.js`.

### Étape 7 — la réponse

```json
{ "id": 6, "text": "<p>...</p>", "date": "2026-11-20", "completed": true, "user_id": 1 }
```

Le frontend lit ce JSON et met à jour la ligne correspondante dans la liste, en la retrouvant par son champ `id`.

### Et si quelque chose se passe mal ?

Tout le contrôleur est dans un `try { ... } catch (error) { ... }`. Le `catch` regarde `error.name` pour choisir la réponse :

| Erreur | Réponse |
| --- | --- |
| `SequelizeValidationError`, `SequelizeDatabaseError` | `400` Données invalides |
| Toute autre erreur | `500` Erreur serveur |

Ces noms d'erreur appartiennent à Sequelize.

<div class="page"></div>

## 2. La connexion : d'où vient le token ?

```mermaid
sequenceDiagram
    participant F as Frontend
    participant C as auth.controller.js
    participant DB as MySQL

    F->>C: POST /api/auth { email, password }
    C->>DB: User.findOne({ where: { email } })
    DB-->>C: utilisateur avec hash du mot de passe
    C->>C: bcrypt.compare(password, hash)
    C->>C: jsonwebtoken.sign({}, JWT_SECRET, { subject: id })
    C-->>F: 200 { user, token }
    Note over F: le frontend garde le token et l'envoie<br/>dans l'en-tête Authorization des requêtes suivantes
```

Points à comprendre dans `auth.controller.js` et `user.controller.js` :

- Le mot de passe n'est jamais stocké en clair. À l'inscription, `bcrypt.hash()` produit un hash. À la connexion, `bcrypt.compare()` compare le mot de passe reçu avec ce hash.
- Le token contient l'identifiant de l'utilisateur dans le champ `sub` (*subject*), converti en chaîne avec `user.id.toString()`.
- E-mail inconnu et mot de passe faux donnent la **même** réponse `401`, pour ne pas révéler quels comptes existent.
- Avant d'envoyer un utilisateur au frontend, `cleanUser()` (fichier `utils/clean-user.js`) retire le champ `password`.
- Les contrôleurs vérifient que `email` et `password` sont bien des chaînes (`typeof ... !== 'string'`). Lisez le commentaire placé au-dessus de ce test dans le code.

<div class="page"></div>

## 3. Le contrat de l'API

Le frontend dépend de ce tableau. Si une adresse, un code ou la forme d'une réponse change, l'interface casse.

🔒 = token obligatoire (`Authorization: Bearer <token>`).

### Authentification et compte

| Méthode et adresse | 🔒 | Corps envoyé | Succès | Erreurs prévues |
| --- | --- | --- | --- | --- |
| `POST /api/auth` | | `{ email, password }` | `200` `{ user, token }` | `400` champs manquants, `401` identifiants faux |
| `POST /api/user` | | `{ email, password }` | `201` `{ user }` | `400` e-mail invalide ou mot de passe trop court, `409` e-mail déjà utilisé |
| `GET /api/user` | 🔒 | | `200` `{ user }` sans `id` ni `password` | `404` |
| `PATCH /api/user` | 🔒 | `{ name?, address?, zip?, location? }` | `200` `{ user }` | `400`, `404` |
| `DELETE /api/user` | 🔒 | | `200` `{ id }` | |

### Tâches

| Méthode et adresse | 🔒 | Corps envoyé | Succès | Erreurs prévues |
| --- | --- | --- | --- | --- |
| `POST /api/todo` | 🔒 | `{ text, date? }` | `201` la tâche créée | `400` texte vide |
| `GET /api/todo` | 🔒 | | `200` tableau de tâches, triées par date, sans `user_id` | |
| `GET /api/todo/search?q=mot` | 🔒 | | `200` tableau de tâches | `400` si `q` manque ou est vide |
| `PATCH /api/todo/:id` | 🔒 | `{ completed?, text?, date? }` | `200` la tâche modifiée | `400`, `404` |
| `DELETE /api/todo/:id` | 🔒 | | `200` `{ id }` | `404` |

Toute requête 🔒 sans token valide reçoit `401`. Toute adresse `/api/...` inconnue reçoit `404` en JSON.

### Forme d'une tâche dans les réponses

```json
{ "id": 6, "text": "<p>Acheter du pain</p>", "date": "2026-11-20", "completed": false }
```

Côté frontend, la forme attendue est décrite dans `frontend/src/shared/interfaces/todo.interface.ts`.

## 4. La recherche

`getSearchTodo` est le seul endroit du backend où du SQL est écrit à la main :

```js
Sequelize.literal('MATCH (text) AGAINST (:term IN BOOLEAN MODE)')
```

`MATCH ... AGAINST` est la recherche plein texte de MySQL. Elle utilise l'index `FULLTEXT` déclaré dans `todo.model.js`. La valeur cherchée est passée séparément (`replacements`), elle ne fait jamais partie du texte SQL.

Avant de toucher à cette fonction, testez la recherche actuelle dans l'interface et notez précisément ce qu'elle trouve et ce qu'elle ne trouve pas (début de mot, milieu de mot, mot de 2 lettres, majuscules, accents).

## 5. Pour vérifier votre compréhension

À faire sur papier, puis à vérifier avec le code.

1. Tracez `DELETE /api/todo/6` de la même manière que l'exemple du chapitre 1 : fichiers traversés, fonctions appelées, réponse.
2. Que répond le serveur à `PATCH /api/todo/6` si la tâche 6 appartient à un autre utilisateur ? Pourquoi ce code et pas `403` ?
3. Que répond le serveur à `PATCH /api/todo/abc` ? Testez. Expliquez le résultat.
4. Dans `getAllTodo`, à quoi sert `attributes: { exclude: ['user_id'] }` ?
5. `createTodo` renvoie-t-il le champ `user_id` ? Et `getAllTodo` ? Comparez.
6. Quand un utilisateur supprime son compte, que deviennent ses tâches ? Quelle ligne de quel fichier en est responsable ?
7. Listez tous les noms d'erreur commençant par `Sequelize` utilisés dans les contrôleurs, avec le code HTTP associé.
