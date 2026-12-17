
const bcrypt = require('bcrypt');

const { cleanUser } = require('../utils/clean-user');

// Transforme une valeur vide en null
const orNull = (value) => (value ? value : null);

const UserController = {

  // Création d'un compte utilisateur
  createUser: async (req, res) => {
    try {
      const { User } = req.app.locals.models;
      const { email, password } = req.body;

      if (typeof email !== 'string' || typeof password !== 'string') {
        return res.status(400).json({
          message: 'Email et mot de passe requis'
        });
      }

      if (password.length < 8) {
        return res.status(400).json({
          message: 'Le mot de passe doit contenir au moins 8 caractères'
        });
      }

      // Création de l'utilisateur avec un mot de passe haché
      const user = await User.create({
        email: email.toLowerCase(),
        password: await bcrypt.hash(password, 10)
      });

      return res.status(201).json({ user: cleanUser(user) });

    } catch (error) {
      console.error('ADD USER: ', error);

      // Adresse email déjà utilisée
      if (error.code === 11000) {
        return res.status(409).json({
          message: 'Un compte avec cet email existe déjà !'
        });
      }

      if (error.name === 'ValidationError') {
        return res.status(400).json({
          message: 'Email invalide'
        });
      }

      return res.status(500).json({
        message: "Erreur lors de l'inscription !"
      });
    }
  },

  // Récupération de l'utilisateur connecté
  getUser: async (req, res) => {
    try {
      const { User } = req.app.locals.models;

      const user = await User.findById(req.sub)
        .select('-_id -password');

      if (!user) {
        return res.status(404).json({
          message: 'Utilisateur introuvable'
        });
      }

      return res.status(200).json({ user: user });

    } catch (error) {
      console.error('GET USER: ', error);

      return res.status(500).json({
        message: 'Erreur serveur'
      });
    }
  },

  // Modification des informations personnelles
  editUser: async (req, res) => {
    try {
      const { User } = req.app.locals.models;
      const data = req.body;

      const user = await User.findById(req.sub);

      if (!user) {
        return res.status(404).json({
          message: 'Utilisateur introuvable'
        });
      }

      // Modification uniquement des champs transmis
      if (data.name !== undefined) user.name = orNull(data.name);
      if (data.address !== undefined) user.address = orNull(data.address);
      if (data.zip !== undefined) user.zip = orNull(data.zip);
      if (data.location !== undefined) user.location = orNull(data.location);

      await user.save();

      return res.status(200).json({ user: cleanUser(user) });

    } catch (error) {
      console.error('UPDATE USER: ', error);

      if (
        error.name === 'ValidationError' ||
        error.name === 'CastError'
      ) {
        return res.status(400).json({
          message: 'Données invalides'
        });
      }

      return res.status(500).json({
        message: 'Erreur serveur'
      });
    }
  },

  // Suppression du compte et de ses tâches
  deleteCurrentUser: async (req, res) => {
    try {
      const { User, Todo } = req.app.locals.models;

      // Suppression des tâches appartenant à l'utilisateur
      await Todo.deleteMany({ user_id: req.sub });

      // Suppression du compte utilisateur
      await User.deleteOne({ _id: req.sub });

      return res.status(200).json({ id: req.sub });

    } catch (error) {
      console.error('DELETE USER: ', error);

      return res.status(500).json({
        message: 'Erreur serveur'
      });
    }
  }
};

module.exports = UserController;
