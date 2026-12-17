const mongoose = require('mongoose');

// Définition de la structure des documents de la collection users
const userSchema = new mongoose.Schema({
  email: {
    type: String,
    required: true,
    unique: true,
    // Vérification du format de l'adresse email
    match: /^[^\s@]+@[^\s@]+\.[^\s@]+$/
  },
  password: {
    type: String,
    required: true
  },

  // Informations personnelles facultatives
  name: {
    type: String,
    default: null
  },
  address: {
    type: String,
    default: null
  },
  zip: {
    type: Number,
    default: null,
    // Vérification que le code postal est un entier
    validate: {
      validator: (value) => value === null || Number.isInteger(value),
      message: 'Le code postal doit être un entier'
    }
  },
  location: {
    type: String,
    default: null
  }
}, {
  // Génération automatique de createdAt et updatedAt
  timestamps: false,

  // Désactivation du champ de version __v
  versionKey: false
});

// Création et exportation du modèle User
module.exports = mongoose.model('User', userSchema);