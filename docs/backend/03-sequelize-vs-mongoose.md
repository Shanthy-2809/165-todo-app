# 03 — Sequelize et Mongoose : les correspondances

Ce document compare les deux bibliothèques **concept par concept**. Les exemples utilisent volontairement un autre domaine que l'application (des livres et des auteurs). À vous de transposer vers les utilisateurs et les tâches.

Lisez d'abord [01 — Architecture](./01-architecture.md) et [02 — Parcours d'une requête](./02-parcours-requete.md).

Versions de référence : Sequelize 6, Mongoose 9. Documentation officielle : <https://sequelize.org/docs/v6/> et <https://mongoosejs.com/docs/>.

## 1. Deux bibliothèques, le même rôle

| | Sequelize | Mongoose |
| --- | --- | --- |
| Type | ORM (*Object-Relational Mapper*) | ODM (*Object-Document Mapper*) |
| Base visée | Relationnelle (MySQL, SQLite, …) | MongoDB (documents) |
| Ce qu'il traduit | Objets JavaScript ↔ lignes de tables | Objets JavaScript ↔ documents de collections |
| Langage produit | SQL | Commandes MongoDB |

Dans les deux cas, le contrôleur manipule des objets JavaScript et la bibliothèque s'occupe de parler à la base. C'est pour cela que la structure du backend (routes, middlewares, contrôleurs) ne change pas quand on change de base : seuls la connexion, les modèles et les appels aux modèles changent.

## 2. Vocabulaire

| Relationnel (MySQL) | Document (MongoDB) |
| --- | --- |
| Base de données | Base de données |
| Table | Collection |
| Ligne | Document |
| Colonne | Champ |
| Clé primaire `id` (entier auto-incrémenté) | `_id` (par défaut un `ObjectId`) |
| Clé étrangère | Référence (`ObjectId` d'un autre document) **ou** document imbriqué |
| `JOIN` | `populate()` côté Mongoose, `$lookup` côté MongoDB, ou pas besoin si les données sont imbriquées |
| Schéma imposé par la base | Schéma imposé par l'application (Mongoose) |
| `CREATE TABLE` obligatoire | La collection est créée au premier document inséré |

## 3. Connexion

```js
// Sequelize
const { Sequelize } = require('sequelize');
const sequelize = new Sequelize(process.env.DB_URL, { dialect: 'mysql' });
await sequelize.authenticate();
```

```js
// Mongoose
const mongoose = require('mongoose');
await mongoose.connect(process.env.MONGO_URL);
```

L'adresse MongoDB a la forme `mongodb://utilisateur:motdepasse@hôte:port/base`. Selon la base dans laquelle l'utilisateur MongoDB a été créé, il faut parfois préciser `?authSource=...`. Cherchez ce que signifie « base d'authentification » dans la documentation MongoDB.

## 4. Définir un modèle

```js
// Sequelize → table "books"
const Book = sequelize.define('book', {
  title: { type: DataTypes.STRING, allowNull: false },
  isbn: { type: DataTypes.STRING, unique: true },
  pages: { type: DataTypes.INTEGER },
  published: { type: DataTypes.DATEONLY },
  available: { type: DataTypes.BOOLEAN, allowNull: false },
  author_id: {
    type: DataTypes.INTEGER,
    allowNull: false,
    references: { model: 'authors', key: 'id' },
    onDelete: 'CASCADE'
  }
});
```

<div class="page"></div>

```js
// Mongoose → collection "books"
const bookSchema = new mongoose.Schema({
  title: { type: String, required: true },
  isbn: { type: String, unique: true },
  pages: { type: Number },
  published: { type: Date },
  available: { type: Boolean, required: true },
  author: { type: mongoose.Schema.Types.ObjectId, ref: 'Author', required: true }
});
const Book = mongoose.model('Book', bookSchema);
```

| Sequelize | Mongoose | Remarque |
| --- | --- | --- |
| `DataTypes.STRING`, `DataTypes.TEXT` | `String` | MongoDB n'a pas de limite de longueur par type |
| `DataTypes.INTEGER` | `Number` | |
| `DataTypes.BOOLEAN` | `Boolean` | |
| `DataTypes.DATEONLY` | `Date` | Un `Date` MongoDB contient toujours une heure |
| `allowNull: false` | `required: true` | |
| `unique: true` | `unique: true` | Dans Mongoose, ce n'est **pas** une validation : c'est la création d'un index unique |
| `validate: { isEmail: true }` | `match: /.../` ou `validate: { validator: fn }` | |
| `references` + `onDelete: 'CASCADE'` | `type: ObjectId, ref: '...'` | MongoDB ne vérifie pas la référence et ne supprime rien en cascade |
| `indexes: [...]` dans les options | `schema.index({ champ: 1 })` | |

<div class="page"></div>

## 5. Créer les tables / collections

| | Sequelize | Mongoose |
| --- | --- | --- |
| Structure | `sequelize.sync()` crée les tables manquantes | Rien à faire : la collection apparaît au premier `create()` |
| Index | Créés avec la table | Créés automatiquement par Mongoose après la connexion (option `autoIndex`) |

## 6. Les opérations courantes

### Créer

```js
const book = await Book.create({ title: 'Dune', available: true, author_id: 3 });   // Sequelize
const book = await Book.create({ title: 'Dune', available: true, author: authorId }); // Mongoose
```

### Lire plusieurs

```js
// Sequelize
const books = await Book.findAll({
  where: { author_id: 3 },
  order: [['published', 'ASC']],
  attributes: { exclude: ['author_id'] }
});
```

```js
// Mongoose
const books = await Book.find({ author: authorId })
  .sort({ published: 1 })
  .select('-author');
```

| Besoin | Sequelize | Mongoose |
| --- | --- | --- |
| Filtrer | `where: { ... }` | premier argument de `find({ ... })` |
| Trier | `order: [['champ', 'ASC']]` | `.sort({ champ: 1 })` (`-1` pour décroissant) |
| Exclure un champ | `attributes: { exclude: ['x'] }` | `.select('-x')` |
| Ne garder que certains champs | `attributes: ['a', 'b']` | `.select('a b')` |

### Lire un seul

```js
const book = await Book.findOne({ where: { id: 12, author_id: 3 } }); // Sequelize
const book = await Book.findByPk(12);                                 // Sequelize, par clé primaire
```

```js
const book = await Book.findOne({ _id: bookId, author: authorId }); // Mongoose
const book = await Book.findById(bookId);                           // Mongoose, par _id
```

Dans les deux cas, le résultat vaut `null` si rien n'est trouvé.

### Modifier

Les deux bibliothèques permettent de modifier l'objet chargé puis de l'enregistrer :

```js
book.available = false;
await book.save(); // identique en Sequelize et en Mongoose
```

Mongoose propose aussi de chercher et modifier en une seule opération :

```js
const updated = await Book.findOneAndUpdate(
  { _id: bookId, author: authorId },
  { available: false },
  { returnDocument: 'after' }
);
```

Sans l'option `returnDocument: 'after'`, `findOneAndUpdate()` renvoie le document **tel qu'il était avant** la modification.

### Supprimer

```js
const count = await Book.destroy({ where: { id: 12, author_id: 3 } }); // Sequelize : un nombre
```

```js
const result = await Book.deleteOne({ _id: bookId, author: authorId }); // Mongoose : un objet
// result.deletedCount contient le nombre de documents supprimés
```

### Obtenir un objet JavaScript simple

```js
const plain = book.get({ plain: true }); // Sequelize
const plain = book.toObject();           // Mongoose
```

## 7. Les identifiants

| | MySQL + Sequelize | MongoDB + Mongoose |
| --- | --- | --- |
| Nom du champ | `id` | `_id` |
| Type | Entier (`1`, `2`, `3`, …) | `ObjectId`, affiché comme 24 caractères hexadécimaux |
| Qui le génère | La base (auto-incrément) | Le pilote, côté application |
| Dans le JSON | `"id": 12` | `"_id": "675a1b2c3d4e5f6a7b8c9d0e"` |

Mongoose ajoute à chaque document une propriété virtuelle `id` (le `_id` converti en chaîne). Mais les propriétés virtuelles **ne sont pas incluses** par défaut quand le document est converti en JSON.

Autre différence : une chaîne qui n'a pas la forme d'un `ObjectId` (par exemple `"abc"`) ne peut pas être convertie. Mongoose lève alors une erreur nommée `CastError`.

## 8. Les erreurs

| Situation | Sequelize | Mongoose / MongoDB |
| --- | --- | --- |
| Champ obligatoire manquant, format invalide | `error.name === 'SequelizeValidationError'` | `error.name === 'ValidationError'` |
| Valeur en double sur un champ unique | `error.name === 'SequelizeUniqueConstraintError'` | Erreur du serveur MongoDB avec `error.code === 11000` (ce n'est pas une `ValidationError`) |
| Valeur impossible à convertir dans le type attendu | `error.name === 'SequelizeDatabaseError'` | `error.name === 'CastError'` |

<div class="page"></div>

## 9. Les relations

En relationnel, il n'y a qu'une façon de relier deux tables : la clé étrangère. En MongoDB, il y a un choix à faire.

| | Référence | Imbrication (*embedding*) |
| --- | --- | --- |
| Principe | Le livre contient l'`_id` de son auteur | L'auteur contient un tableau de ses livres |
| Lecture | Deux requêtes, ou `populate()` | Une seule requête |
| Modifier un seul élément | Simple | Demande des opérateurs de tableau |
| Taille | Pas de limite pratique | Un document est limité à 16 Mo |
| Quand | Données nombreuses, consultées séparément | Données peu nombreuses, toujours lues avec le parent |

Ce choix fait partie de la conception. Il n'y a pas une seule bonne réponse, mais il faut savoir justifier la sienne.

Rappel : MongoDB ne connaît ni contrainte de clé étrangère, ni suppression en cascade. Ce que MySQL faisait tout seul doit être fait par l'application.

## 10. La recherche plein texte

| | MySQL | MongoDB |
| --- | --- | --- |
| Index | `FULLTEXT` | Index de type `text` (un seul par collection) |
| Requête | `MATCH (...) AGAINST (...)` | Opérateur `$text` avec `$search` |
| Autre approche | `LIKE '%mot%'` | Opérateur `$regex` |

`$text` cherche des **mots entiers** (après réduction à leur racine selon la langue de l'index). `$regex` cherche n'importe quelle suite de caractères. Les deux approches n'ont ni le même comportement, ni les mêmes performances, ni les mêmes risques. Documentation : <https://www.mongodb.com/docs/manual/core/indexes/index-types/index-text/> et <https://www.mongodb.com/docs/manual/reference/operator/query/regex/>.

<div class="page"></div>

## 11. Questions à se poser avant de migrer

Ce document ne donne pas les réponses. Elles dépendent de vos choix et vous devrez savoir les expliquer.

1. Quels fichiers du backend dépendent de Sequelize ? (Voir la question 5 du document 01.)
2. Le frontend lit le champ `id` de chaque tâche. Que renverra votre API après migration ?
3. Dans le token JWT, `sub` contient l'identifiant de l'utilisateur sous forme de chaîne. Qu'est-ce que cela change pour vos filtres ?
4. Que doit-il se passer pour les tâches quand un utilisateur supprime son compte ? Qui s'en occupe maintenant ?
5. Que répond votre API si on appelle `PATCH /api/todo/abc` ?
6. Comment garantissez-vous que deux comptes ne peuvent pas avoir le même e-mail ? Comment le vérifiez-vous dans MongoDB Compass ?
7. Référence ou imbrication pour les tâches ? Quels arguments ?
8. Que trouve la recherche actuelle, et que trouvera la vôtre ? Mêmes résultats ?
9. Quels index créez-vous, et comment prouvez-vous qu'ils sont utilisés ?
10. Le fichier de test et la route `/test/reset` utilisent aussi Sequelize. Qu'en faites-vous ?
