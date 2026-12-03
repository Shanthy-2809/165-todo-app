const bcrypt = require('bcrypt');
const jsonwebtoken = require('jsonwebtoken');

const { cleanUser } = require('../utils/clean-user');

const AuthController = {
  loginUser: async (req, res) => {
    try {
      const { User } = req.app.locals.models;
      const { email, password } = req.body;

      // Only accept strings (also blocks operator injection such as {"$ne": null} with MongoDB)
      if (typeof email !== 'string' || typeof password !== 'string') {
        return res.status(400).json({ message: 'Email et mot de passe requis' });
      }

      const user = await User.findOne({ where: { email: email.toLowerCase() } });

      // Same answer for an unknown email and a wrong password (do not reveal which accounts exist)
      if (!user || !(await bcrypt.compare(password, user.password))) {
        return res.status(401).json({ message: 'Email ou mot de passe incorrect' });
      }

      const token = jsonwebtoken.sign({}, process.env.JWT_SECRET, {
        subject: user.id.toString(),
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
