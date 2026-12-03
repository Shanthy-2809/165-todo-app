const jsonwebtoken = require('jsonwebtoken');

// Check the "Authorization: Bearer <token>" header and keep the user id in req.sub
const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'] || '';
  const [scheme, token] = authHeader.split(' ');

  if (scheme !== 'Bearer' || !token) {
    return res.status(401).json({ message: 'Authentification requise' });
  }

  try {
    const data = jsonwebtoken.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });
    req.sub = data.sub; // user id
    next();
  } catch {
    return res.status(401).json({ message: 'Token invalide ou expiré' });
  }
};

module.exports = authenticateToken;
