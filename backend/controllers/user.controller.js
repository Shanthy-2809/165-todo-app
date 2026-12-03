const bcrypt = require('bcrypt');

const { cleanUser } = require('../utils/clean-user');

// Empty string or missing value becomes null
const orNull = (value) => (value ? value : null);

const UserController = {
  createUser: async (req, res) => {
    try {
      const { User } = req.app.locals.models;
      const { email, password } = req.body;

      // Only accept strings (also blocks operator injection such as {"$ne": null} with MongoDB)
      if (typeof email !== 'string' || typeof password !== 'string') {
        return res.status(400).json({ message: 'Email et mot de passe requis' });
      }
      if (password.length < 8) {
        return res
          .status(400)
          .json({ message: 'Le mot de passe doit contenir au moins 8 caractères' });
      }

      const user = await User.create({
        email: email.toLowerCase(),
        password: await bcrypt.hash(password, 10)
      });
      return res.status(201).json({ user: cleanUser(user) });
    } catch (error) {
      console.error('ADD USER: ', error);
      if (error.name === 'SequelizeUniqueConstraintError') {
        return res.status(409).json({ message: 'Un compte avec cet email existe déjà !' });
      }
      if (error.name === 'SequelizeValidationError') {
        return res.status(400).json({ message: 'Email invalide' });
      }
      return res.status(500).json({ message: "Erreur lors de l'inscription !" });
    }
  },
  getUser: async (req, res) => {
    try {
      const { User } = req.app.locals.models;

      const user = await User.findOne({
        where: { id: req.sub },
        attributes: { exclude: ['id', 'password'] }
      });
      if (!user) {
        return res.status(404).json({ message: 'Utilisateur introuvable' });
      }
      return res.status(200).json({ user: user });
    } catch (error) {
      console.error('GET USER: ', error);
      return res.status(500).json({ message: 'Erreur serveur' });
    }
  },
  editUser: async (req, res) => {
    try {
      const { User } = req.app.locals.models;
      const data = req.body;

      const user = await User.findOne({ where: { id: req.sub } });
      if (!user) {
        return res.status(404).json({ message: 'Utilisateur introuvable' });
      }

      // Only update the fields that are sent
      if (data.name !== undefined) user.name = orNull(data.name);
      if (data.address !== undefined) user.address = orNull(data.address);
      if (data.zip !== undefined) user.zip = orNull(data.zip);
      if (data.location !== undefined) user.location = orNull(data.location);

      await user.save();
      return res.status(200).json({ user: cleanUser(user) });
    } catch (error) {
      console.error('UPDATE USER: ', error);
      if (error.name === 'SequelizeValidationError' || error.name === 'SequelizeDatabaseError') {
        return res.status(400).json({ message: 'Données invalides' });
      }
      return res.status(500).json({ message: 'Erreur serveur' });
    }
  },
  deleteCurrentUser: async (req, res) => {
    try {
      const { User } = req.app.locals.models;

      await User.destroy({ where: { id: req.sub } });
      return res.status(200).json({ id: req.sub });
    } catch (error) {
      console.error('DELETE USER: ', error);
      return res.status(500).json({ message: 'Erreur serveur' });
    }
  }
};

module.exports = UserController;
