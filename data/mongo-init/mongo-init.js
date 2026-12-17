db = db.getSiblingDB("db_todoapp");

// Utilisateur du backend
db.createUser({
  user: "app_backend",
  pwd: process.env.MONGO_APP_BACKEND_PASSWORD,
  roles: [
    { role: "readWrite", db: "db_todoapp" }
  ]
});

// Administrateur de la base applicative
db.createUser({
  user: "admin_app",
  pwd: process.env.MONGO_ADMIN_APP_PASSWORD,
  roles: [
    { role: "dbAdmin", db: "db_todoapp" },
    { role: "userAdmin", db: "db_todoapp" }
  ]
});

// Changement de base d'authentification
db = db.getSiblingDB("admin");

// Utilisateur chargé des sauvegardes
db.createUser({
  user: "backup_user",
  pwd: process.env.MONGO_BACKUP_PASSWORD,
  roles: [
    { role: "readAnyDatabase", db: "admin" },
    { role: "read", db: "local" },
    { role: "read", db: "config" }
  ]
});