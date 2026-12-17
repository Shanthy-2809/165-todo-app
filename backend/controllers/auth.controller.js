const bcrypt = require('bcrypt');
const jsonwebtoken = require('jsonwebtoken');

const { cleanUser } = require('../utils/clean-user');

const AuthController = {
  loginUser: async (req, res) => {
    try {
      const { User } = req.app.locals.models;
      const { email, password } = req.body;

      // Vérification des données reçues
      if (typeof email !== 'string' || typeof password !== 'string') {
        return res.status(400).json({ message: 'Email et mot de passe requis' });
      }

      // Recherche de l'utilisateur avec Mongoose 
      const user = await User.findOne({ email: email.toLowerCase() });

      // Vérification du mot de passe
      if (!user || !(await bcrypt.compare(password, user.password))) {
        return res.status(401).json({ message: 'Email ou mot de passe incorrect' });
      }

      // Génération du jeton JWT avec l'identifiant MongoDB
      const token = jsonwebtoken.sign({}, process.env.JWT_SECRET, {
        subject: user._id.toString(),
        expiresIn: '7d',
        algorithm: 'HS256'
      });

      return res.status(200).json({ user: cleanUser(user), token: token });
    } catch (error) {
      console.error('LOGIN USER: ', error);
      return res.status(500).json({ message: 'Erreur serveur' });
    }
  }
};

module.exports = AuthController;