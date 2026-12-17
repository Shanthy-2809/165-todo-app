// Préparation des données utilisateur avant leur envoi au frontend
const cleanUser = (user) => {
  // Conversion du document Mongoose en objet JavaScript
  const cleanedUser = user.toObject();

  // Conservation du champ id attendu par le frontend
  cleanedUser.id = cleanedUser._id.toString();

  // Suppression des champs sensibles et techniques
  delete cleanedUser.password;
  delete cleanedUser._id;
  delete cleanedUser.__v;

  return cleanedUser;
};

module.exports = { cleanUser };